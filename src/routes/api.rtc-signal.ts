import { createFileRoute } from "@tanstack/react-router";

interface StoredSignal {
  seq: number;
  roomChannel: string;
  payload: Record<string, unknown>;
  ts: number;
}

interface StoredInvite {
  callId: string;
  callerId: string;
  callerName: string;
  callerDisplay?: string;
  callDirection: "brand_to_user" | "user_to_user" | "user_to_brand";
  recipientId: string;
  recipientName: string;
  brandName: string;
  topic: string;
  mode: "voice_call" | "video_call" | "broadcast";
  roomChannel: string;
  timestamp: string;
  status: "ringing" | "answered" | "declined" | "ended";
  updatedAt: number;
}

export interface StoredRelayMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
  sender_name?: string;
  recipient_name?: string;
  ts: number;
}

interface StreamSubscriber {
  id: string;
  roomChannel?: string;
  userId?: string;
  isBrand?: boolean;
  send: (event: string, data: unknown) => void;
}

const MAX_ROOMS = 250;
const MAX_SIGNALS_PER_ROOM = 80;
const MAX_INVITES = 200;
const MAX_MESSAGES = 600;
const SIGNAL_TTL_MS = 10 * 60 * 1000;
const INVITE_TTL_MS = 2 * 60 * 1000;

let globalSeq = 1;
const roomSignals = new Map<string, StoredSignal[]>();
const activeInvites = new Map<string, StoredInvite>();
const relayMessages: StoredRelayMessage[] = [];
const subscribers = new Set<StreamSubscriber>();

function cleanRoom(raw: unknown): string {
  const s = typeof raw === "string" ? raw : "";
  return s.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 80) || "sot-live-room";
}

function cleanStr(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, maxLen);
}

function pruneExpired() {
  const now = Date.now();
  for (const [room, list] of roomSignals.entries()) {
    const fresh = list.filter((s) => now - s.ts < SIGNAL_TTL_MS);
    if (fresh.length === 0) roomSignals.delete(room);
    else roomSignals.set(room, fresh.slice(-MAX_SIGNALS_PER_ROOM));
  }
  while (roomSignals.size > MAX_ROOMS) {
    const firstKey = roomSignals.keys().next().value;
    if (!firstKey) break;
    roomSignals.delete(firstKey);
  }
  for (const [id, inv] of activeInvites.entries()) {
    if (now - inv.updatedAt > INVITE_TTL_MS) {
      activeInvites.delete(id);
    }
  }
  while (activeInvites.size > MAX_INVITES) {
    const firstKey = activeInvites.keys().next().value;
    if (!firstKey) break;
    activeInvites.delete(firstKey);
  }
  if (relayMessages.length > MAX_MESSAGES) {
    relayMessages.splice(0, relayMessages.length - MAX_MESSAGES);
  }
}

function inviteMatchesUser(inv: StoredInvite, userId?: string, isBrand?: boolean): boolean {
  if (inv.status !== "ringing") return false;
  if (userId && inv.callerId === userId) return false;
  if (userId && inv.recipientId === userId) return true;
  if (
    !inv.recipientId ||
    inv.recipientId === "community" ||
    inv.recipientId === "sot-community-desk"
  ) {
    return true;
  }
  if (isBrand && inv.recipientId.startsWith("brand-")) return true;
  return false;
}

function messageInvolvesUser(msg: StoredRelayMessage, userId?: string): boolean {
  if (!userId) return false;
  if (msg.sender_id === userId || msg.recipient_id === userId) return true;
  if (msg.recipient_id === "sot-community-desk") return true;
  return false;
}

function notifyRoom(roomChannel: string, signal: StoredSignal) {
  for (const sub of subscribers) {
    if (sub.roomChannel && sub.roomChannel === roomChannel) {
      sub.send("signal", signal);
    }
  }
}

function notifyUserInvite(inv: StoredInvite, eventName: "invite" | "invite-status") {
  for (const sub of subscribers) {
    if (!sub.userId) continue;
    if (eventName === "invite") {
      if (inviteMatchesUser(inv, sub.userId, sub.isBrand)) {
        sub.send("invite", inv);
      }
    } else if (
      sub.userId === inv.callerId ||
      sub.userId === inv.recipientId ||
      inv.recipientId === "sot-community-desk" ||
      inv.recipientId === "community" ||
      (sub.isBrand && inv.recipientId.startsWith("brand-"))
    ) {
      sub.send("invite-status", inv);
    }
  }
}

function notifyChatParticipants(msg: StoredRelayMessage) {
  for (const sub of subscribers) {
    if (
      sub.userId &&
      (sub.userId === msg.sender_id ||
        sub.userId === msg.recipient_id ||
        msg.recipient_id === "sot-community-desk" ||
        msg.recipient_id.startsWith("brand-"))
    ) {
      sub.send("chat", msg);
    }
  }
}

export const Route = (createFileRoute("/api/rtc-signal") as any)({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        pruneExpired();
        const url = new URL(request.url);
        const streamMode = url.searchParams.get("stream") === "1";
        const roomChannel = url.searchParams.get("room")
          ? cleanRoom(url.searchParams.get("room"))
          : undefined;
        const userId = cleanStr(url.searchParams.get("userId"), 128) || undefined;
        const partnerId = cleanStr(url.searchParams.get("partnerId"), 128) || undefined;
        const isBrand = url.searchParams.get("isBrand") === "1";
        const sinceSeq = Number(url.searchParams.get("sinceSeq") || "0") || 0;

        if (streamMode) {
          const encoder = new TextEncoder();
          let sub: StreamSubscriber | null = null;
          let heartbeat: ReturnType<typeof setInterval> | null = null;

          const stream = new ReadableStream({
            start(controller) {
              const sendEvent = (event: string, data: unknown) => {
                try {
                  controller.enqueue(
                    encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
                  );
                } catch {
                  // stream closed
                }
              };

              sub = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                roomChannel,
                userId,
                isBrand,
                send: sendEvent,
              };
              subscribers.add(sub);

              // Replay unseen room signals
              if (roomChannel) {
                const list = (roomSignals.get(roomChannel) ?? []).filter(
                  (s) => s.seq > sinceSeq,
                );
                if (list.length > 0) {
                  sendEvent("signals", list);
                }
              }

              // Replay active invites for this user
              if (userId) {
                const invites = [...activeInvites.values()].filter((inv) =>
                  inviteMatchesUser(inv, userId, isBrand),
                );
                for (const inv of invites) {
                  sendEvent("invite", inv);
                }
              }

              heartbeat = setInterval(() => {
                try {
                  controller.enqueue(encoder.encode(": ping\n\n"));
                } catch {
                  if (heartbeat) clearInterval(heartbeat);
                }
              }, 15000);
            },
            cancel() {
              if (heartbeat) clearInterval(heartbeat);
              if (sub) subscribers.delete(sub);
            },
          });

          return new Response(stream, {
            headers: {
              "content-type": "text/event-stream; charset=utf-8",
              "cache-control": "no-cache, no-transform",
              connection: "keep-alive",
            },
          });
        }

        const signals = roomChannel
          ? (roomSignals.get(roomChannel) ?? []).filter((s) => s.seq > sinceSeq)
          : [];
        const invites = userId
          ? [...activeInvites.values()].filter((inv) =>
              inviteMatchesUser(inv, userId, isBrand),
            )
          : [];
        const messages = userId
          ? relayMessages.filter((m) => {
              if (partnerId) {
                if (partnerId === "sot-community-desk") {
                  return m.recipient_id === "sot-community-desk";
                }
                if (partnerId.startsWith("brand-")) {
                  return (
                    (m.sender_id === userId && m.recipient_id === partnerId) ||
                    (m.sender_id === partnerId && m.recipient_id === userId) ||
                    m.recipient_id === partnerId
                  );
                }
                return (
                  (m.sender_id === userId && m.recipient_id === partnerId) ||
                  (m.sender_id === partnerId && m.recipient_id === userId)
                );
              }
              return messageInvolvesUser(m, userId);
            })
          : [];

        const unreadCount = userId
          ? relayMessages.filter((m) => m.recipient_id === userId && !m.read_at).length
          : 0;

        return Response.json(
          {
            signals,
            invites,
            messages,
            unreadCount,
            latestSeq: globalSeq - 1,
          },
          { headers: { "cache-control": "no-store" } },
        );
      },

      POST: async ({ request }: { request: Request }) => {
        pruneExpired();
        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body || typeof body !== "object") {
          return Response.json({ error: "Invalid JSON payload" }, { status: 400 });
        }

        const action = cleanStr(body.action, 32);

        if (action === "signal") {
          const roomChannel = cleanRoom(body.roomChannel);
          const payload = body.signal;
          if (!payload || typeof payload !== "object") {
            return Response.json({ error: "Missing signal payload" }, { status: 400 });
          }
          const rawJson = JSON.stringify(payload);
          if (rawJson.length > 24000) {
            return Response.json({ error: "Signal payload too large" }, { status: 413 });
          }
          const stored: StoredSignal = {
            seq: globalSeq++,
            roomChannel,
            payload: payload as Record<string, unknown>,
            ts: Date.now(),
          };
          const list = roomSignals.get(roomChannel) ?? [];
          list.push(stored);
          roomSignals.set(roomChannel, list.slice(-MAX_SIGNALS_PER_ROOM));
          notifyRoom(roomChannel, stored);
          return Response.json({ ok: true, seq: stored.seq }, { headers: { "cache-control": "no-store" } });
        }

        if (action === "ring") {
          const inv = body.invite as Record<string, unknown> | undefined;
          if (!inv || typeof inv !== "object") {
            return Response.json({ error: "Missing invite" }, { status: 400 });
          }
          const callId = cleanStr(inv.callId, 128) || `call-${Date.now()}`;
          const roomChannel = cleanRoom(inv.roomChannel);
          const modeRaw = cleanStr(inv.mode, 32);
          const mode =
            modeRaw === "voice_call" || modeRaw === "video_call" || modeRaw === "broadcast"
              ? modeRaw
              : "video_call";
          const dirRaw = cleanStr(inv.callDirection, 32);
          const callDirection =
            dirRaw === "brand_to_user" || dirRaw === "user_to_user" || dirRaw === "user_to_brand"
              ? dirRaw
              : "user_to_user";

          const stored: StoredInvite = {
            callId,
            callerId: cleanStr(inv.callerId, 128) || "sot-caller",
            callerName: cleanStr(inv.callerName, 120) || "SOT Member",
            callDirection,
            recipientId: cleanStr(inv.recipientId, 128) || "community",
            recipientName: cleanStr(inv.recipientName, 120) || "SOT User",
            brandName: cleanStr(inv.brandName, 160) || "SOT",
            topic: cleanStr(inv.topic, 300) || "Direct Call on SOT",
            mode,
            roomChannel,
            timestamp: cleanStr(inv.timestamp, 64) || new Date().toISOString(),
            status: "ringing",
            updatedAt: Date.now(),
          };
          activeInvites.set(callId, stored);
          notifyUserInvite(stored, "invite");
          return Response.json({ ok: true, callId }, { headers: { "cache-control": "no-store" } });
        }

        if (action === "dismiss-ring") {
          const callId = cleanStr(body.callId, 128);
          const roomChannel = cleanRoom(body.roomChannel);
          const statusRaw = cleanStr(body.status, 32);
          const status =
            statusRaw === "answered" || statusRaw === "declined" || statusRaw === "ended"
              ? statusRaw
              : "ended";
          const senderId = cleanStr(body.senderId, 128) || "peer";
          const reason = cleanStr(body.reason, 240);

          const matched = callId
            ? activeInvites.get(callId)
            : [...activeInvites.values()].find((i) => i.roomChannel === roomChannel);

          if (matched) {
            matched.status = status;
            matched.updatedAt = Date.now();
            activeInvites.set(matched.callId, matched);
            notifyUserInvite(matched, "invite-status");
          }

          if (status === "declined" || status === "ended") {
            const signalPayload: Record<string, unknown> = {
              type: status === "declined" ? "call-declined" : "call-ended",
              sender: senderId,
              roomChannel,
              reason: reason || undefined,
              sentAt: Date.now(),
              _mid: `status-${senderId}-${Date.now()}`,
            };
            const stored: StoredSignal = {
              seq: globalSeq++,
              roomChannel,
              payload: signalPayload,
              ts: Date.now(),
            };
            const list = roomSignals.get(roomChannel) ?? [];
            list.push(stored);
            roomSignals.set(roomChannel, list.slice(-MAX_SIGNALS_PER_ROOM));
            notifyRoom(roomChannel, stored);
          }

          return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
        }

        if (action === "chat-send") {
          const raw = body.message as Record<string, unknown> | undefined;
          if (!raw || typeof raw !== "object") {
            return Response.json({ error: "Missing chat message" }, { status: 400 });
          }
          const senderId = cleanStr(raw.sender_id, 128);
          const recipientId = cleanStr(raw.recipient_id, 128);
          const msgBody = cleanStr(raw.body, 3000);
          if (!senderId || !recipientId || !msgBody) {
            return Response.json({ error: "sender_id, recipient_id and body are required" }, { status: 400 });
          }
          const id = cleanStr(raw.id, 128) || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const existingIdx = relayMessages.findIndex((m) => m.id === id);
          const stored: StoredRelayMessage = {
            id,
            sender_id: senderId,
            recipient_id: recipientId,
            body: msgBody,
            read_at: typeof raw.read_at === "string" ? raw.read_at.slice(0, 64) : null,
            created_at: cleanStr(raw.created_at, 64) || new Date().toISOString(),
            sender_name: cleanStr(raw.sender_name, 120) || undefined,
            recipient_name: cleanStr(raw.recipient_name, 120) || undefined,
            ts: Date.now(),
          };
          if (existingIdx >= 0) {
            relayMessages[existingIdx] = stored;
          } else {
            relayMessages.push(stored);
          }
          notifyChatParticipants(stored);
          return Response.json({ ok: true, message: stored }, { headers: { "cache-control": "no-store" } });
        }

        if (action === "chat-mark-read") {
          const userId = cleanStr(body.userId, 128);
          const partnerId = cleanStr(body.partnerId, 128);
          const nowIso = new Date().toISOString();
          let updated = 0;
          for (const msg of relayMessages) {
            if (msg.recipient_id === userId && msg.sender_id === partnerId && !msg.read_at) {
              msg.read_at = nowIso;
              updated += 1;
            }
          }
          return Response.json({ ok: true, updated }, { headers: { "cache-control": "no-store" } });
        }

        return Response.json({ error: "Unsupported action" }, { status: 400 });
      },
    },
  },
});
