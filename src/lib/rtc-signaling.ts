import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

export type RtcSignalMessage = {
  type:
    | "ready"
    | "join"
    | "offer"
    | "answer"
    | "candidate"
    | "call-declined"
    | "call-ended"
    | "chat"
    | "reaction"
    | "live-vote";
  sender: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  reason?: string;
  verdict?: "stash" | "trash";
  message?: {
    id?: string;
    sender: string;
    text: string;
    time: string;
    isHost?: boolean;
    isPerkDrop?: boolean;
  };
  emoji?: string;
  sentAt?: number;
  _mid?: string;
};

export type CallInviteEnvelope = {
  callId: string;
  callerId: string;
  callerName: string;
  callDirection: "brand_to_user" | "user_to_user" | "user_to_brand";
  recipientId: string;
  recipientName: string;
  brandName: string;
  topic: string;
  mode: "voice_call" | "video_call" | "broadcast";
  roomChannel: string;
  timestamp: string;
  status?: "ringing" | "answered" | "declined" | "ended";
};

export type RtcNetworkQuality = {
  label: "HD" | "Good" | "Fair" | "Weak" | "Connecting";
  rttMs: number | null;
  kbps: number | null;
};

export const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun3.l.google.com:19302" },
  { urls: "stun:stun4.l.google.com:19302" },
];

export function sanitizeRoomChannel(raw: string): string {
  return (raw || "sot-live-room").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 63) || "sot-live-room";
}

export function createStablePeerId(userId?: string | null): string {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `${userId || "sot-peer"}-${randomSuffix}`;
}

/**
 * Progressive local media acquisition so calls work cleanly even when a device lacks
 * a webcam or camera permissions are restricted.
 */
export async function acquireCallMediaStream(
  mode: "voice" | "video" | "broadcast",
): Promise<{
  stream: MediaStream | null;
  hasAudio: boolean;
  hasVideo: boolean;
  downgradedToAudio: boolean;
  mediaNotice?: string;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      hasAudio: false,
      hasVideo: false,
      downgradedToAudio: mode !== "voice",
      mediaNotice: "Connected in listen & chat mode (camera/mic API unavailable in this browser).",
    };
  }

  if (mode !== "voice") {
    try {
      const av = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      return {
        stream: av,
        hasAudio: av.getAudioTracks().length > 0,
        hasVideo: av.getVideoTracks().length > 0,
        downgradedToAudio: false,
      };
    } catch {
      // Fall through to audio-only attempt
    }
  }

  try {
    const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    return {
      stream: audioOnly,
      hasAudio: audioOnly.getAudioTracks().length > 0,
      hasVideo: false,
      downgradedToAudio: mode !== "voice",
      mediaNotice:
        mode !== "voice"
          ? "Camera unavailable — connected with microphone audio & live screen/chat."
          : undefined,
    };
  } catch {
    return {
      stream: null,
      hasAudio: false,
      hasVideo: false,
      downgradedToAudio: mode !== "voice",
      mediaNotice: "No camera or microphone detected — connected in receive & live chat mode.",
    };
  }
}

/**
 * Triple-transport signaling bridge:
 * 1. BroadcastChannel (<1ms local cross-tab signaling)
 * 2. Server SSE + REST (/api/rtc-signal) for cross-device / cross-browser WebRTC
 * 3. Firestore `rtc_signals` onSnapshot (when signed into Firebase Auth)
 */
export function attachUnifiedRtcSignaling(options: {
  roomChannel: string;
  peerId: string;
  onSignal: (msg: RtcSignalMessage) => void | Promise<void>;
  onSubscribed?: () => void;
}) {
  const room = sanitizeRoomChannel(options.roomChannel);
  let bc: BroadcastChannel | null = null;
  let es: EventSource | null = null;
  let unsubFs: (() => void) | null = null;
  let pollTimer: number | null = null;
  let lastSeq = 0;
  let closed = false;
  const seenIds = new Set<string>();

  const dispatchIfNew = (raw: unknown) => {
    if (closed || !raw || typeof raw !== "object") return;
    const msg = raw as RtcSignalMessage;
    if (!msg.type || msg.sender === options.peerId) return;
    if (msg._mid) {
      if (seenIds.has(msg._mid)) return;
      seenIds.add(msg._mid);
      if (seenIds.size > 250) {
        const first = seenIds.values().next().value;
        if (first) seenIds.delete(first);
      }
    }
    void options.onSignal(msg);
  };

  if (typeof BroadcastChannel !== "undefined") {
    try {
      bc = new BroadcastChannel(`sot-rtc-${room}`);
      bc.onmessage = (ev) => dispatchIfNew(ev.data);
    } catch {
      bc = null;
    }
  }

  // Server SSE real-time stream
  if (typeof window !== "undefined" && typeof EventSource !== "undefined") {
    try {
      es = new EventSource(`/api/rtc-signal?stream=1&room=${encodeURIComponent(room)}&sinceSeq=0`);
      es.addEventListener("signal", (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as {
            seq?: number;
            payload?: RtcSignalMessage;
          };
          if (typeof parsed.seq === "number" && parsed.seq > lastSeq) lastSeq = parsed.seq;
          if (parsed.payload) dispatchIfNew(parsed.payload);
        } catch {
          // ignore malformed SSE event
        }
      });
      es.addEventListener("signals", (ev) => {
        try {
          const list = JSON.parse((ev as MessageEvent).data) as Array<{
            seq?: number;
            payload?: RtcSignalMessage;
          }>;
          for (const item of list) {
            if (typeof item.seq === "number" && item.seq > lastSeq) lastSeq = item.seq;
            if (item.payload) dispatchIfNew(item.payload);
          }
        } catch {
          // ignore
        }
      });
      es.onopen = () => {
        if (!closed) options.onSubscribed?.();
      };
    } catch {
      es = null;
    }
  }

  // Lightweight polling safety net (covers SSE reconnect gaps)
  if (typeof window !== "undefined") {
    pollTimer = window.setInterval(async () => {
      if (closed) return;
      try {
        const res = await fetch(
          `/api/rtc-signal?room=${encodeURIComponent(room)}&sinceSeq=${lastSeq}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          signals?: Array<{ seq?: number; payload?: RtcSignalMessage }>;
        };
        for (const item of data.signals ?? []) {
          if (typeof item.seq === "number" && item.seq > lastSeq) lastSeq = item.seq;
          if (item.payload) dispatchIfNew(item.payload);
        }
      } catch {
        // non-blocking network poll
      }
    }, 2500);
  }

  // Firestore real-time signaling listener (for authenticated Firebase sessions)
  if (auth.currentUser) {
    try {
      const q = query(collection(db, "rtc_signals"), where("roomChannel", "==", room));
      unsubFs = onSnapshot(
        q,
        (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type !== "added") return;
            const d = change.doc.data();
            if (!d?.payloadJson) return;
            try {
              const parsed = JSON.parse(String(d.payloadJson)) as RtcSignalMessage;
              dispatchIfNew(parsed);
            } catch {
              // ignore malformed payload
            }
          });
        },
        () => {
          // Non-fatal fallback to SSE/BroadcastChannel
        },
      );
    } catch {
      unsubFs = null;
    }
  }

  const emit = (payload: Omit<RtcSignalMessage, "sender" | "sentAt">) => {
    if (closed) return;
    const mid = `${options.peerId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const envelope: RtcSignalMessage = {
      ...payload,
      sender: options.peerId,
      sentAt: Date.now(),
      _mid: mid,
    };

    try {
      bc?.postMessage(envelope);
    } catch {
      // ignore closed BC
    }

    if (typeof window !== "undefined") {
      void fetch("/api/rtc-signal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "signal",
          roomChannel: room,
          signal: envelope,
        }),
      }).catch(() => {});
    }

    // Write to Firestore if Firebase user is authenticated and payload fits rule limits
    const fbUid = auth.currentUser?.uid;
    if (fbUid) {
      try {
        const payloadJson = JSON.stringify(envelope);
        if (payloadJson.length <= 7800) {
          const sigId = `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          void setDoc(doc(db, "rtc_signals", sigId), {
            id: sigId,
            roomChannel: room,
            senderId: fbUid,
            signalType: payload.type,
            payloadJson,
            createdAt: new Date().toISOString(),
          }).catch(() => {});
        }
      } catch {
        // non-blocking
      }
    }
  };

  if (typeof window !== "undefined") {
    window.setTimeout(() => {
      if (!closed) options.onSubscribed?.();
    }, 60);
  }

  const cleanup = () => {
    if (closed) return;
    closed = true;
    try {
      bc?.close();
    } catch {
      // ignore
    }
    bc = null;
    try {
      es?.close();
    } catch {
      // ignore
    }
    es = null;
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    unsubFs?.();
    unsubFs = null;
  };

  return { emit, cleanup };
}

/**
 * Publish an incoming call ring invitation across BroadcastChannel, server SSE/REST,
 * and Firestore `call_invites` so any recipient device rings immediately.
 */
export async function publishCallInvite(invite: CallInviteEnvelope): Promise<void> {
  const normalized: CallInviteEnvelope = {
    ...invite,
    roomChannel: sanitizeRoomChannel(invite.roomChannel),
    status: "ringing",
  };

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ringBc = new BroadcastChannel("sot-call-ring");
      ringBc.postMessage(normalized);
      ringBc.close();
    } catch {
      // ignore
    }
  }

  try {
    await fetch("/api/rtc-signal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "ring",
        invite: normalized,
      }),
    });
  } catch {
    // non-blocking
  }

  const fbUid = auth.currentUser?.uid;
  if (fbUid && fbUid === normalized.callerId) {
    try {
      const inviteId = sanitizeRoomChannel(normalized.callId);
      await setDoc(doc(db, "call_invites", inviteId), {
        id: inviteId,
        callerId: fbUid,
        callerName: normalized.callerName.slice(0, 120),
        recipientId: normalized.recipientId.slice(0, 128),
        recipientName: normalized.recipientName.slice(0, 120),
        brandName: normalized.brandName.slice(0, 160),
        topic: normalized.topic.slice(0, 300),
        mode: normalized.mode,
        callDirection: normalized.callDirection,
        roomChannel: normalized.roomChannel,
        status: "ringing",
        createdAt: normalized.timestamp || new Date().toISOString(),
      });
    } catch {
      // non-blocking
    }
  }
}

/**
 * Subscribe to real-time incoming calls targeting the signed-in user (or open brand/community desk).
 */
export function subscribeCallInvites(options: {
  userId?: string | null;
  isBrand?: boolean;
  onInvite: (invite: CallInviteEnvelope, fromLocalTab: boolean) => void;
  onStatus?: (status: { callId?: string; roomChannel: string; status: string }) => void;
}): () => void {
  if (typeof window === "undefined") return () => {};
  let closed = false;
  const seenCalls = new Set<string>();

  const deliver = (inv: CallInviteEnvelope | null | undefined, fromLocalTab: boolean) => {
    if (closed || !inv?.roomChannel) return;
    if (inv.status && inv.status !== "ringing") return;
    if (inv.callId) {
      if (seenCalls.has(inv.callId)) return;
      seenCalls.add(inv.callId);
      if (seenCalls.size > 100) {
        const first = seenCalls.values().next().value;
        if (first) seenCalls.delete(first);
      }
    }
    options.onInvite(inv, fromLocalTab);
  };

  let bc: BroadcastChannel | null = null;
  let statusBc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      bc = new BroadcastChannel("sot-call-ring");
      bc.onmessage = (ev) => deliver(ev.data as CallInviteEnvelope, true);
      statusBc = new BroadcastChannel("sot-call-ring-status");
      statusBc.onmessage = (ev) => {
        if (!closed && ev.data) {
          options.onStatus?.({
            callId: ev.data.callId,
            roomChannel: ev.data.roomChannel,
            status: ev.data.status || ev.data.type,
          });
        }
      };
    } catch {
      bc = null;
      statusBc = null;
    }
  }

  let es: EventSource | null = null;
  let pollTimer: number | null = null;
  const effectiveUid = options.userId || "guest-listener";
  if (typeof EventSource !== "undefined") {
    try {
      es = new EventSource(
        `/api/rtc-signal?stream=1&userId=${encodeURIComponent(effectiveUid)}&isBrand=${options.isBrand ? "1" : "0"}`,
      );
      es.addEventListener("invite", (ev) => {
        try {
          deliver(JSON.parse((ev as MessageEvent).data) as CallInviteEnvelope, false);
        } catch {
          // ignore
        }
      });
      es.addEventListener("invite-status", (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data) as CallInviteEnvelope;
          options.onStatus?.({
            callId: data.callId,
            roomChannel: data.roomChannel,
            status: data.status || "ended",
          });
        } catch {
          // ignore
        }
      });
    } catch {
      es = null;
    }
  }

  pollTimer = window.setInterval(async () => {
    if (closed) return;
    try {
      const res = await fetch(
        `/api/rtc-signal?userId=${encodeURIComponent(effectiveUid)}&isBrand=${options.isBrand ? "1" : "0"}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json()) as { invites?: CallInviteEnvelope[] };
      for (const inv of data.invites ?? []) {
        deliver(inv, false);
      }
    } catch {
      // ignore
    }
  }, 3000);

  let unsubFs: (() => void) | null = null;
  if (auth.currentUser?.uid) {
    try {
      const q = query(
        collection(db, "call_invites"),
        where("recipientId", "in", [auth.currentUser.uid, "sot-community-desk", "community"]),
        where("status", "==", "ringing"),
      );
      unsubFs = onSnapshot(
        q,
        (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type === "removed") return;
            const d = change.doc.data();
            deliver(
              {
                callId: d.id,
                callerId: d.callerId,
                callerName: d.callerName,
                callDirection: d.callDirection,
                recipientId: d.recipientId,
                recipientName: d.recipientName,
                brandName: d.brandName,
                topic: d.topic,
                mode: d.mode,
                roomChannel: d.roomChannel,
                timestamp: d.createdAt,
                status: d.status,
              },
              false,
            );
          });
        },
        () => {
          // Non-fatal fallback
        },
      );
    } catch {
      unsubFs = null;
    }
  }

  return () => {
    closed = true;
    try {
      bc?.close();
      statusBc?.close();
    } catch {
      // ignore
    }
    try {
      es?.close();
    } catch {
      // ignore
    }
    if (pollTimer !== null) window.clearInterval(pollTimer);
    unsubFs?.();
  };
}

/**
 * WebRTC polite-peer glare controller to prevent offer collisions when both peers
 * subscribe at the exact same millisecond.
 */
export function createPoliteWebRtcController(options: {
  pc: RTCPeerConnection;
  peerId: string;
  emit: (payload: Omit<RtcSignalMessage, "sender" | "sentAt">) => void;
  onRemoteJoined?: () => void;
  onCallDeclined?: (reason?: string) => void;
  onCallEnded?: () => void;
  onChatMessage?: (msg: NonNullable<RtcSignalMessage["message"]>) => void;
  onReaction?: (emoji: string, sender: string) => void;
  onLiveVote?: (verdict: "stash" | "trash") => void;
}) {
  let makingOffer = false;
  let ignoreOffer = false;
  let remotePeerId: string | null = null;
  let queuedCandidates: RTCIceCandidateInit[] = [];

  const isPoliteFor = (otherSender: string) => options.peerId.localeCompare(otherSender) > 0;

  const sendOffer = async () => {
    if (makingOffer || options.pc.signalingState === "closed") return;
    try {
      makingOffer = true;
      await options.pc.setLocalDescription();
      if (options.pc.localDescription) {
        options.emit({
          type: "offer",
          sdp: options.pc.localDescription.toJSON(),
        });
      }
    } catch {
      // ignore transient state errors during renegotiation
    } finally {
      makingOffer = false;
    }
  };

  const flushCandidates = async () => {
    if (!options.pc.remoteDescription || queuedCandidates.length === 0) return;
    const pending = [...queuedCandidates];
    queuedCandidates = [];
    for (const candidate of pending) {
      try {
        await options.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale ICE candidates
      }
    }
  };

  const handleSignal = async (msg: RtcSignalMessage) => {
    if (options.pc.signalingState === "closed") return;
    if (msg.type === "call-declined") {
      options.onCallDeclined?.(msg.reason);
      return;
    }
    if (msg.type === "call-ended") {
      options.onCallEnded?.();
      return;
    }
    if (msg.type === "chat" && msg.message) {
      options.onChatMessage?.(msg.message);
      return;
    }
    if (msg.type === "reaction" && msg.emoji) {
      options.onReaction?.(msg.emoji, msg.sender);
      return;
    }
    if (msg.type === "live-vote" && (msg.verdict === "stash" || msg.verdict === "trash")) {
      options.onLiveVote?.(msg.verdict);
      return;
    }

    if (msg.type === "ready" || msg.type === "join") {
      remotePeerId = msg.sender;
      if (!isPoliteFor(msg.sender) || options.pc.signalingState === "stable") {
        await sendOffer();
      }
      return;
    }

    if (msg.type === "offer" && msg.sdp) {
      remotePeerId = msg.sender;
      const polite = isPoliteFor(msg.sender);
      const offerCollision = makingOffer || options.pc.signalingState !== "stable";
      ignoreOffer = !polite && offerCollision;
      if (ignoreOffer) return;

      await options.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      await flushCandidates();
      await options.pc.setLocalDescription();
      if (options.pc.localDescription) {
        options.emit({
          type: "answer",
          sdp: options.pc.localDescription.toJSON(),
        });
      }
      options.onRemoteJoined?.();
      return;
    }

    if (msg.type === "answer" && msg.sdp) {
      remotePeerId = msg.sender;
      if (options.pc.signalingState === "have-local-offer") {
        await options.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        await flushCandidates();
        options.onRemoteJoined?.();
      }
      return;
    }

    if (msg.type === "candidate" && msg.candidate) {
      if (!options.pc.remoteDescription) {
        queuedCandidates.push(msg.candidate);
        return;
      }
      try {
        await options.pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
      } catch {
        if (!ignoreOffer) {
          // non-fatal ICE mismatch
        }
      }
    }
  };

  return {
    sendOffer,
    handleSignal,
    getRemotePeerId: () => remotePeerId,
  };
}

/**
 * Sample WebRTC connection health telemetry (RTT latency & active bitrate).
 */
export async function samplePeerConnectionQuality(
  pc: RTCPeerConnection | null,
  prevBytesSent?: number,
  elapsedSec = 2,
): Promise<{ quality: RtcNetworkQuality; bytesSent: number }> {
  if (!pc || pc.connectionState === "closed") {
    return { quality: { label: "Connecting", rttMs: null, kbps: null }, bytesSent: prevBytesSent ?? 0 };
  }
  try {
    const stats = await pc.getStats();
    let rttMs: number | null = null;
    let totalBytesSent = 0;

    stats.forEach((report) => {
      if (report.type === "candidate-pair" && report.state === "succeeded" && report.nominated) {
        if (typeof report.currentRoundTripTime === "number") {
          rttMs = Math.round(report.currentRoundTripTime * 1000);
        }
      }
      if (report.type === "outbound-rtp" && typeof report.bytesSent === "number") {
        totalBytesSent += report.bytesSent;
      }
    });

    const kbps =
      typeof prevBytesSent === "number" && totalBytesSent >= prevBytesSent
        ? Math.round(((totalBytesSent - prevBytesSent) * 8) / (Math.max(1, elapsedSec) * 1000))
        : null;

    let label: RtcNetworkQuality["label"] = "Connecting";
    if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
      if (rttMs === null || rttMs < 110) label = "HD";
      else if (rttMs < 240) label = "Good";
      else if (rttMs < 420) label = "Fair";
      else label = "Weak";
    }

    return { quality: { label, rttMs, kbps }, bytesSent: totalBytesSent };
  } catch {
    return { quality: { label: "Good", rttMs: null, kbps: null }, bytesSent: prevBytesSent ?? 0 };
  }
}

/**
 * Synthesized soft dual-tone telephone ringtone using Web Audio API.
 * Cleanly stops and closes AudioContext when answered, declined, or unmounted.
 */
export function startIncomingRingtone(): () => void {
  if (typeof window === "undefined") return () => {};
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};

  let ctx: AudioContext | null = null;
  let timer: number | null = null;
  let stopped = false;

  const playBurst = () => {
    if (stopped) return;
    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.04);
      gain.gain.setValueAtTime(0.045, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      gain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = "sine";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(440, now);
      osc2.frequency.setValueAtTime(480, now);
      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.46);
      osc2.stop(now + 0.46);
    } catch {
      // Browser autoplay restriction before user gesture — harmless no-op
    }
  };

  playBurst();
  timer = window.setInterval(playBurst, 2400);

  return () => {
    stopped = true;
    if (timer !== null) window.clearInterval(timer);
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = null;
    }
  };
}

/**
 * Broadcast call answer / decline / ended status across BroadcastChannel,
 * /api/rtc-signal relay, and Firestore `call_invites`.
 */
export function broadcastCallStatus(options: {
  callId?: string;
  roomChannel: string;
  senderId: string;
  type: "answered" | "call-declined" | "call-ended";
  reason?: string;
}) {
  const room = sanitizeRoomChannel(options.roomChannel);
  const status =
    options.type === "answered"
      ? "answered"
      : options.type === "call-declined"
        ? "declined"
        : "ended";

  const payload = {
    type: options.type,
    status,
    callId: options.callId,
    sender: options.senderId,
    roomChannel: room,
    reason: options.reason,
    sentAt: Date.now(),
  };

  if (typeof BroadcastChannel !== "undefined") {
    try {
      if (options.type !== "answered") {
        const rtcBc = new BroadcastChannel(`sot-rtc-${room}`);
        rtcBc.postMessage(payload);
        rtcBc.close();
      }
      const ringBc = new BroadcastChannel("sot-call-ring-status");
      ringBc.postMessage(payload);
      ringBc.close();
    } catch {
      // ignore
    }
  }

  if (typeof window !== "undefined") {
    void fetch("/api/rtc-signal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "dismiss-ring",
        callId: options.callId,
        roomChannel: room,
        status,
        senderId: options.senderId,
        reason: options.reason,
      }),
    }).catch(() => {});
  }

  if (auth.currentUser && options.callId) {
    try {
      void updateDoc(doc(db, "call_invites", sanitizeRoomChannel(options.callId)), {
        status,
      }).catch(() => {});
    } catch {
      // ignore
    }
  }
}
