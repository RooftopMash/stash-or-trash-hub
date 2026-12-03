"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  IAgoraRTCClient,
  ICameraVideoTrack,
  ILocalVideoTrack,
  IMicrophoneAudioTrack,
} from "agora-rtc-sdk-ng";
import { useAuth } from "@/hooks/useAuth";
import {
  Camera,
  Copy,
  Mic,
  MicOff,
  MonitorUp,
  Phone,
  PhoneCall,
  PhoneOff,
  Radio,
  ShieldCheck,
  Video,
  VideoOff,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendMessage } from "@/lib/messages";
import type { IncomingSotCallPayload } from "@/components/LiveBroadcastModal";
import {
  FALLBACK_ICE_SERVERS,
  acquireCallMediaStream,
  attachUnifiedRtcSignaling,
  broadcastCallStatus,
  createPoliteWebRtcController,
  createStablePeerId,
  publishCallInvite,
  samplePeerConnectionQuality,
  type RtcNetworkQuality,
} from "@/lib/rtc-signaling";
import { toast } from "sonner";

type LiveCollaborationPanelProps = {
  partnerName: string;
  isBrandWorkspace: boolean;
  partnerId: string;
  initialCallMode?: "voice" | "video" | null;
  customRoom?: string;
  canDirectRing?: boolean;
  requiresCallRequest?: boolean;
  permissionReason?: string;
  onSendCallRequest?: () => void;
  onOpenFullDialer?: (mode: "voice_call" | "video_call") => void;
};

export function LiveCollaborationPanel({
  partnerName,
  isBrandWorkspace,
  partnerId,
  initialCallMode,
  customRoom,
  canDirectRing = true,
  requiresCallRequest = false,
  permissionReason,
  onSendCallRequest,
  onOpenFullDialer,
}: LiveCollaborationPanelProps) {
  const { user, session } = useAuth();
  const [requestedMode, setRequestedMode] = useState<"voice" | "video" | "broadcast" | null>(null);
  const [connected, setConnected] = useState(false);
  const [engineLabel, setEngineLabel] = useState<string>("WebRTC + Agora Hybrid");
  const [channelName, setChannelName] = useState<string>("");
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [microphoneOn, setMicrophoneOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [networkQuality, setNetworkQuality] = useState<RtcNetworkQuality>({
    label: "Connecting",
    rttMs: null,
    kbps: null,
  });

  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const audioRef = useRef<IMicrophoneAudioTrack | null>(null);
  const videoRef = useRef<ICameraVideoTrack | null>(null);
  const screenAgoraRef = useRef<ILocalVideoTrack | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const localVideoElRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoElRef = useRef<HTMLVideoElement | null>(null);
  const signalingCleanupRef = useRef<(() => void) | null>(null);
  const emitSignalRef = useRef<ReturnType<typeof attachUnifiedRtcSignaling>["emit"] | null>(null);
  const statsIntervalRef = useRef<number | null>(null);
  const prevBytesSentRef = useRef<number | undefined>(undefined);
  const channelNameRef = useRef<string>("");
  const remoteConnectedRef = useRef<boolean>(false);
  const callSecondsRef = useRef<number>(0);

  useEffect(() => {
    channelNameRef.current = channelName;
  }, [channelName]);

  useEffect(() => {
    remoteConnectedRef.current = remoteConnected;
  }, [remoteConnected]);

  useEffect(() => {
    callSecondsRef.current = callSeconds;
  }, [callSeconds]);

  useEffect(() => {
    if (!connected || !remoteConnected) {
      setCallSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [connected, remoteConnected]);

  const leaveCall = useCallback(
    async (options?: { reason?: string; skipStatusBroadcast?: boolean }) => {
      const room = channelNameRef.current;
      const hadRemote = remoteConnectedRef.current;
      const secs = callSecondsRef.current;

      if (room && !options?.skipStatusBroadcast) {
        if (emitSignalRef.current) {
          emitSignalRef.current({ type: "call-ended" });
        } else {
          broadcastCallStatus({
            roomChannel: room,
            senderId: user?.id || "sot-peer",
            type: "call-ended",
          });
        }
      }

      if (statsIntervalRef.current !== null) {
        window.clearInterval(statsIntervalRef.current);
        statsIntervalRef.current = null;
      }
      prevBytesSentRef.current = undefined;

      if (signalingCleanupRef.current) {
        signalingCleanupRef.current();
        signalingCleanupRef.current = null;
      }
      emitSignalRef.current = null;

      try {
        audioRef.current?.close();
        videoRef.current?.close();
        screenAgoraRef.current?.close();
        audioRef.current = null;
        videoRef.current = null;
        screenAgoraRef.current = null;
        if (clientRef.current) {
          await clientRef.current.leave();
          clientRef.current = null;
        }
      } catch {
        // ignore Agora cleanup errors
      }

      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      if (localVideoElRef.current) localVideoElRef.current.srcObject = null;
      if (remoteVideoElRef.current) remoteVideoElRef.current.srcObject = null;

      if (user?.id && partnerId && partnerId !== user.id && room) {
        const mins = String(Math.floor(secs / 60)).padStart(2, "0");
        const rem = String(secs % 60).padStart(2, "0");
        void sendMessage({
          senderId: user.id,
          recipientId: partnerId,
          body: options?.reason
            ? `📵 Call to ${partnerName}: ${options.reason}`
            : hadRemote
              ? `📞 Call with ${partnerName} completed (${mins}:${rem}).`
              : `📞 Call attempt in room ${room} ended.`,
        });
      }

      setConnected(false);
      setRemoteConnected(false);
      setScreenSharing(false);
      setRequestedMode(null);
      setNetworkQuality({ label: "Connecting", rttMs: null, kbps: null });

      if (options?.reason) {
        toast.info(options.reason);
      }
    },
    [partnerId, partnerName, user?.id],
  );

  useEffect(
    () => () => {
      void leaveCall({ skipStatusBroadcast: true });
    },
    [leaveCall],
  );

  const setupGoogleWebRtcCall = async (
    room: string,
    mode: "voice" | "video" | "broadcast",
    iceServers: RTCIceServer[],
  ) => {
    const acquired = await acquireCallMediaStream(mode);
    const stream = acquired.stream;
    localStreamRef.current = stream;
    setCameraOn(acquired.hasVideo);
    setMicrophoneOn(acquired.hasAudio);
    if (acquired.mediaNotice) {
      toast.info(acquired.mediaNotice);
    }

    if (localVideoElRef.current && stream && acquired.hasVideo) {
      localVideoElRef.current.srcObject = stream;
    }

    const pc = new RTCPeerConnection({
      iceServers: iceServers.length > 0 ? iceServers : FALLBACK_ICE_SERVERS,
    });
    pcRef.current = pc;

    if (stream && stream.getTracks().length > 0) {
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    } else {
      pc.addTransceiver("audio", { direction: "recvonly" });
      if (mode !== "voice") {
        pc.addTransceiver("video", { direction: "recvonly" });
      }
    }

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteStream && remoteVideoElRef.current) {
        remoteVideoElRef.current.srcObject = remoteStream;
      }
      setRemoteConnected(true);
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
        setRemoteConnected(true);
      }
    };

    const peerId = createStablePeerId(user?.id);
    let controller: ReturnType<typeof createPoliteWebRtcController> | null = null;

    const bridge = attachUnifiedRtcSignaling({
      roomChannel: room,
      peerId,
      onSignal: (msg) => controller?.handleSignal(msg),
      onSubscribed: () => {
        bridge.emit({ type: "ready" });
      },
    });
    signalingCleanupRef.current = bridge.cleanup;
    emitSignalRef.current = bridge.emit;

    controller = createPoliteWebRtcController({
      pc,
      peerId,
      emit: bridge.emit,
      onRemoteJoined: () => setRemoteConnected(true),
      onCallDeclined: (reason) => {
        void leaveCall({
          reason: reason || `${partnerName} declined the call.`,
          skipStatusBroadcast: true,
        });
      },
      onCallEnded: () => {
        void leaveCall({
          reason: `${partnerName} ended the call.`,
          skipStatusBroadcast: true,
        });
      },
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        bridge.emit({
          type: "candidate",
          candidate: event.candidate.toJSON(),
        });
      }
    };

    bridge.emit({ type: "ready" });

    statsIntervalRef.current = window.setInterval(async () => {
      if (!pcRef.current) return;
      const { quality, bytesSent } = await samplePeerConnectionQuality(
        pcRef.current,
        prevBytesSentRef.current,
        2,
      );
      prevBytesSentRef.current = bytesSent;
      setNetworkQuality(quality);
    }, 2000);
  };

  const ringRecipientOnSot = useCallback(
    async (room: string, mode: "voice" | "video" | "broadcast") => {
      const callerDisplayName =
        user?.user_metadata?.display_name ||
        (user?.user_metadata as Record<string, any>)?.full_name ||
        user?.email?.split("@")[0] ||
        (isBrandWorkspace ? "Verified Brand Representative" : "SOT Community Member");

      const ringPayload: IncomingSotCallPayload = {
        callId: `call-${Date.now()}`,
        callerId: user?.id || "sot-caller",
        callerName: callerDisplayName,
        recipientId: partnerId || "community",
        recipientName: partnerName || "SOT Member",
        brandName: isBrandWorkspace ? callerDisplayName : partnerName,
        topic: isBrandWorkspace
          ? "Brand Owner reaching out via SOT Messaging (No Phone Number Needed)"
          : "Direct User-to-User Call via SOT Messaging",
        roomChannel: room,
        mode: mode === "voice" ? "voice_call" : "video_call",
        callDirection: isBrandWorkspace ? "brand_to_user" : "user_to_user",
        timestamp: new Date().toISOString(),
      };

      await publishCallInvite(ringPayload);

      if (user?.id && partnerId && partnerId !== user.id) {
        try {
          await sendMessage({
            senderId: user.id,
            recipientId: partnerId,
            roomChannel: room,
            messageType: "call_invite",
            body: `📞 Incoming ${mode === "voice" ? "Voice Call" : "Video Call"} on SOT from ${callerDisplayName} — Room: ${room}.`,
          });
        } catch {
          // Non-blocking
        }
      }
    },
    [user, isBrandWorkspace, partnerId, partnerName],
  );

  const requestCall = async (mode: "voice" | "video" | "broadcast") => {
    if (!canDirectRing) {
      if (requiresCallRequest && onSendCallRequest) {
        onSendCallRequest();
        toast.info(
          permissionReason ||
            "Sent a 1-click Call Request first based on this user's calling privacy settings.",
        );
      } else {
        toast.error(permissionReason || "This user has disabled direct incoming calls.");
      }
      return;
    }

    setRequestedMode(mode);
    setCameraOn(mode !== "voice");
    setMicrophoneOn(true);

    try {
      const response = await fetch("/api/agora-token", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...((session as any)?.access_token
            ? { authorization: `Bearer ${(session as any).access_token}` }
            : {}),
        },
        body: JSON.stringify({
          partnerId: customRoom || partnerId || "community-room",
          callerId: user?.id || "sot-client",
          channelName: customRoom || undefined,
          mode,
        }),
      });

      const payload = (await response.json()) as {
        provider?: "agora" | "google-webrtc";
        error?: string;
        appId?: string | null;
        channelName?: string;
        token?: string | null;
        uid?: number;
        iceServers?: RTCIceServer[];
        turnConfigured?: boolean;
      };

      const resolvedChannel = customRoom || payload.channelName || `sot-${partnerId || "live"}`;
      setChannelName(resolvedChannel);

      // Ring recipient over global SOT ring channel
      void ringRecipientOnSot(resolvedChannel, mode);

      if (payload.provider === "agora" && payload.appId && payload.token && payload.uid) {
        try {
          setEngineLabel("Agora Global RTC");
          const { default: AgoraRTC } = await import("agora-rtc-sdk-ng");
          const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
          clientRef.current = client;

          // Subscribe to decline / end events in case callee rejects via Header banner
          const controlBridge = attachUnifiedRtcSignaling({
            roomChannel: resolvedChannel,
            peerId: createStablePeerId(user?.id),
            onSignal: (msg) => {
              if (msg.type === "call-declined") {
                void leaveCall({
                  reason: msg.reason || `${partnerName} declined the call.`,
                  skipStatusBroadcast: true,
                });
              }
            },
          });
          signalingCleanupRef.current = controlBridge.cleanup;
          emitSignalRef.current = controlBridge.emit;

          client.on("user-joined", () => setRemoteConnected(true));
          client.on("user-published", async (remoteUser, mediaType) => {
            await client.subscribe(remoteUser, mediaType);
            if (mediaType === "audio") remoteUser.audioTrack?.play();
            if (mediaType === "video" && remoteVideoElRef.current) {
              remoteUser.videoTrack?.play(remoteVideoElRef.current);
            }
            setRemoteConnected(true);
          });
          client.on("user-left", () => {
            void leaveCall({ reason: `${partnerName} left the call.`, skipStatusBroadcast: true });
          });
          client.on("network-quality", (stats) => {
            const worst = Math.max(stats.uplinkNetworkQuality, stats.downlinkNetworkQuality);
            const label: RtcNetworkQuality["label"] =
              worst === 0 ? "Connecting" : worst <= 2 ? "HD" : worst === 3 ? "Good" : worst === 4 ? "Fair" : "Weak";
            setNetworkQuality((prev) => ({ ...prev, label }));
          });

          await client.join(payload.appId, resolvedChannel, payload.token, payload.uid);
          audioRef.current = await AgoraRTC.createMicrophoneAudioTrack();
          await client.publish(audioRef.current);
          if (mode !== "voice") {
            videoRef.current = await AgoraRTC.createCameraVideoTrack();
            await client.publish(videoRef.current);
            if (localVideoElRef.current) {
              videoRef.current.play(localVideoElRef.current);
            }
          }
          setConnected(true);
          toast.success(`Ringing ${partnerName} via Agora RTC...`);
          return;
        } catch (agoraErr) {
          console.warn("Agora setup failed cleanly; falling back to Google WebRTC:", agoraErr);
          try {
            audioRef.current?.close();
            videoRef.current?.close();
            audioRef.current = null;
            videoRef.current = null;
            if (clientRef.current) {
              await clientRef.current.leave();
              clientRef.current = null;
            }
          } catch {
            // ignore cleanup errors
          }
          if (signalingCleanupRef.current) {
            signalingCleanupRef.current();
            signalingCleanupRef.current = null;
          }
          emitSignalRef.current = null;
        }
      }

      setEngineLabel(
        payload.turnConfigured ? "Google WebRTC + TURN Relay" : "Google WebRTC P2P (STUN)",
      );
      await setupGoogleWebRtcCall(
        resolvedChannel,
        mode,
        payload.iceServers ?? FALLBACK_ICE_SERVERS,
      );
      setConnected(true);
      toast.success(`Ringing ${partnerName} — waiting for peer to answer.`);
    } catch (error) {
      console.error("Call initialization failed:", error);
      const msg = error instanceof Error ? error.message : "Could not access microphone/camera";
      toast.error(
        msg.includes("Permission") || msg.includes("NotAllowedError")
          ? "Please allow microphone/camera access in your browser to start the call."
          : `Call notice: ${msg}`,
      );
      setRequestedMode(null);
    }
  };

  const toggleMic = () => {
    const next = !microphoneOn;
    setMicrophoneOn(next);
    if (audioRef.current) {
      void audioRef.current.setEnabled(next);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
    }
  };

  const toggleCam = () => {
    const next = !cameraOn;
    setCameraOn(next);
    if (videoRef.current) {
      void videoRef.current.setEnabled(next);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
    }
  };

  const stopScreenShare = async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (clientRef.current && screenAgoraRef.current) {
      try {
        await clientRef.current.unpublish(screenAgoraRef.current);
        screenAgoraRef.current.close();
        screenAgoraRef.current = null;
        if (videoRef.current && cameraOn) {
          await clientRef.current.publish(videoRef.current);
          if (localVideoElRef.current) videoRef.current.play(localVideoElRef.current);
        }
      } catch {
        // non-fatal
      }
    } else if (pcRef.current && localStreamRef.current) {
      const camTrack = localStreamRef.current.getVideoTracks()[0];
      if (camTrack) {
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "video");
        if (sender) await sender.replaceTrack(camTrack);
      }
      if (localVideoElRef.current) localVideoElRef.current.srcObject = localStreamRef.current;
    }
    setScreenSharing(false);
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast.error("Screen sharing is not supported on this device.");
      return;
    }
    try {
      if (clientRef.current) {
        const { default: AgoraRTC } = await import("agora-rtc-sdk-ng");
        const screenRes = await AgoraRTC.createScreenVideoTrack({ encoderConfig: "1080p_1" }, "disable");
        const screenTrack = Array.isArray(screenRes) ? screenRes[0] : screenRes;
        screenAgoraRef.current = screenTrack;
        if (videoRef.current) await clientRef.current.unpublish(videoRef.current);
        await clientRef.current.publish(screenTrack);
        if (localVideoElRef.current) screenTrack.play(localVideoElRef.current);
        screenTrack.on("track-ended", () => void stopScreenShare());
        setScreenSharing(true);
        toast.success("Sharing your screen / evidence live");
        return;
      }

      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenStreamRef.current = displayStream;

      if (pcRef.current) {
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "video");
        if (sender) await sender.replaceTrack(screenTrack);
        else pcRef.current.addTrack(screenTrack, displayStream);
      }
      if (localVideoElRef.current) {
        localVideoElRef.current.srcObject = displayStream;
      }
      setScreenSharing(true);
      toast.success("Sharing your screen / evidence live");

      screenTrack.onended = () => {
        void stopScreenShare();
      };
    } catch {
      toast.info("Screen share cancelled.");
    }
  };

  const copyRoomLink = async () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/messages?to=${encodeURIComponent(partnerId)}&room=${encodeURIComponent(channelName)}`
        : channelName;
    await navigator.clipboard?.writeText(url);
    toast.success("Direct call link copied — share with your client or brand representative!");
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="border-b border-border bg-secondary/40 px-4 py-3">
      {initialCallMode && !requestedMode && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
          <div>
            <p className="font-bold text-foreground">
              Ready to place {initialCallMode === "voice" ? "Voice Call" : "Video Call"} to{" "}
              <span className="text-emerald-600">{partnerName}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              Rings {partnerName} directly on SOT (no personal phone number required).
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => void requestCall(initialCallMode)}
            className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700 font-bold"
          >
            {initialCallMode === "voice" ? (
              <PhoneCall className="h-3.5 w-3.5" />
            ) : (
              <Video className="h-3.5 w-3.5" />
            )}
            Dial {partnerName} Now
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">
            Direct Voice &amp; Video Calling · {partnerName}
          </p>
          <p className="text-xs text-muted-foreground">
            {isBrandWorkspace
              ? "Call your client directly on SOT when you cannot reach their phone number."
              : "User-to-User & User-to-Brand Voice and Video Calling inside SOT Messaging."}
          </p>
        </div>
        {!requestedMode ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void requestCall("voice")}
              className="gap-1.5 border-emerald-500/40 bg-emerald-500/10 font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
            >
              <Phone className="h-3.5 w-3.5" /> Voice Call
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void requestCall("video")}
              className="gap-1.5 font-semibold"
            >
              <Video className="h-3.5 w-3.5" /> Video Call
            </Button>
            {onOpenFullDialer && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOpenFullDialer("voice_call")}
                className="gap-1.5 font-semibold"
              >
                <PhoneCall className="h-3.5 w-3.5 text-[#d6a928]" /> Call Studio
              </Button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                void ringRecipientOnSot(channelName, requestedMode);
                toast.success(`Ringing ${partnerName} on SOT...`);
              }}
              className="gap-1.5 border-emerald-500/40 text-xs font-semibold text-emerald-600"
            >
              <PhoneCall className="h-3.5 w-3.5" /> Ring Again
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => void leaveCall()}
              className="gap-1.5 font-semibold tabular-nums"
            >
              <PhoneOff className="h-3.5 w-3.5" /> End ({formatDuration(callSeconds)})
            </Button>
          </div>
        )}
      </div>

      {requestedMode && (
        <div className="mt-3 rounded-xl border border-stash/30 bg-background p-3.5 text-sm shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-stash" aria-hidden="true" />
              <span className="font-bold text-xs">
                {requestedMode === "voice"
                  ? "Encrypted Voice Call"
                  : requestedMode === "broadcast"
                    ? "Live Consumer Situation Broadcast"
                    : "Two-Way Video Call"}
              </span>
              <span className="text-xs text-muted-foreground">· {engineLabel}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-muted-foreground">
              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                <Wifi className="h-3 w-3" /> {networkQuality.label}
                {networkQuality.rttMs !== null ? ` (${networkQuality.rttMs}ms)` : ""}
              </span>
              <span>·</span>
              <span>{remoteConnected ? "Peer Connected" : "Ringing / waiting for peer"}</span>
              <span>·</span>
              <span>{formatDuration(callSeconds)}</span>
            </div>
          </div>

          {(requestedMode !== "voice" || screenSharing) && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-slate-950">
                <video
                  ref={localVideoElRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${!cameraOn && !screenSharing ? "hidden" : ""}`}
                />
                {!cameraOn && !screenSharing && (
                  <div className="flex h-full flex-col items-center justify-center text-xs text-slate-400">
                    <VideoOff className="mb-1 h-6 w-6 opacity-60" />
                    <span>Camera Off (Audio Active)</span>
                  </div>
                )}
                <div className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white">
                  You ({screenSharing ? "Screen Evidence" : "Camera"})
                </div>
              </div>

              <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-slate-900">
                <video
                  ref={remoteVideoElRef}
                  autoPlay
                  playsInline
                  className="h-full w-full object-cover"
                />
                {!remoteConnected && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-xs text-slate-300">
                    <Radio className="mb-1.5 h-6 w-6 animate-pulse text-[#d6a928]" />
                    <p className="font-semibold">Channel Ready: {channelName}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Waiting for {partnerName} to answer or click your shared call link.
                    </p>
                  </div>
                )}
                <div className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white">
                  {partnerName}
                </div>
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={microphoneOn ? "secondary" : "outline"}
                onClick={toggleMic}
                className="gap-1.5 text-xs"
              >
                {microphoneOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                {microphoneOn ? "Mic On" : "Muted"}
              </Button>

              {requestedMode !== "voice" && (
                <Button
                  type="button"
                  size="sm"
                  variant={cameraOn ? "secondary" : "outline"}
                  onClick={toggleCam}
                  className="gap-1.5 text-xs"
                >
                  {cameraOn ? (
                    <Camera className="h-3.5 w-3.5" />
                  ) : (
                    <VideoOff className="h-3.5 w-3.5" />
                  )}
                  {cameraOn ? "Camera On" : "Camera Off"}
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                variant={screenSharing ? "default" : "outline"}
                onClick={() => void toggleScreenShare()}
                className="gap-1.5 text-xs"
              >
                <MonitorUp className="h-3.5 w-3.5" />
                {screenSharing ? "Stop Screen Share" : "Share Screen / Receipt"}
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void copyRoomLink()}
                className="gap-1.5 text-xs"
              >
                <Copy className="h-3.5 w-3.5" /> Copy Call Link
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => void leaveCall()}
                className="gap-1.5 text-xs"
              >
                <PhoneOff className="h-3.5 w-3.5" /> Leave Call
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
