import {
  collection,
  getDocs,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  getFirestoreUserProfile,
  markFirestoreMessagesRead,
  sendFirestoreMessage,
} from "@/services/firestoreService";

export type ChatMessage = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export type Conversation = {
  partnerId: string;
  partnerName: string;
  lastMessage: string;
  lastAt: string;
  unread: number;
};

const LOCAL_MESSAGES_KEY = "sot_local_desk_messages_v1";

export function isVirtualDeskPartner(partnerId: string): boolean {
  return partnerId === "sot-community-desk" || partnerId.startsWith("brand-");
}

function readLocalMessages(userId: string): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${LOCAL_MESSAGES_KEY}:${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function writeLocalMessages(userId: string, messages: ChatMessage[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${LOCAL_MESSAGES_KEY}:${userId}`,
      JSON.stringify(messages.slice(-250)),
    );
  } catch {
    // ignore quota errors
  }
}

function appendLocalMessage(userId: string, msg: ChatMessage) {
  if (typeof window === "undefined") return;
  const current = readLocalMessages(userId);
  if (current.some((m) => m.id === msg.id)) {
    window.dispatchEvent(new CustomEvent("sot-messages-updated"));
    return;
  }
  writeLocalMessages(userId, [...current, msg]);
  window.dispatchEvent(new CustomEvent("sot-messages-updated"));
}

function mergeUniqueMessages(lists: ChatMessage[][]): ChatMessage[] {
  const map = new Map<string, ChatMessage>();
  for (const list of lists) {
    for (const m of list) {
      if (!m || !m.id || !m.body) continue;
      const existing = map.get(m.id);
      if (!existing) {
        map.set(m.id, m);
      } else if (!existing.read_at && m.read_at) {
        map.set(m.id, { ...existing, read_at: m.read_at });
      }
    }
  }
  return [...map.values()];
}

function getLocalFallbackProfileName(userId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("sot_users_v1");
    if (!raw) return null;
    const users = JSON.parse(raw) as Array<{
      id?: string;
      email?: string;
      user_metadata?: { display_name?: string; full_name?: string };
    }>;
    const match = users.find((u) => u.id === userId);
    if (!match) return null;
    return (
      match.user_metadata?.display_name ||
      match.user_metadata?.full_name ||
      match.email?.split("@")[0] ||
      null
    );
  } catch {
    return null;
  }
}

async function fetchRelayMessages(userId: string, partnerId?: string): Promise<ChatMessage[]> {
  if (typeof window === "undefined") return [];
  try {
    const params = new URLSearchParams({ userId });
    if (partnerId) params.set("partnerId", partnerId);
    const res = await fetch(`/api/rtc-signal?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { messages?: ChatMessage[] };
    return Array.isArray(data.messages) ? data.messages : [];
  } catch {
    return [];
  }
}

export async function fetchInbox(userId: string): Promise<Conversation[]> {
  const localRows = readLocalMessages(userId);
  const relayRows = await fetchRelayMessages(userId);
  const firestoreRows: ChatMessage[] = [];

  if (auth.currentUser?.uid === userId) {
    try {
      const q1 = query(collection(db, "messages"), where("senderId", "==", userId));
      const q2 = query(collection(db, "messages"), where("receiverId", "==", userId));
      const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      [...snap1.docs, ...snap2.docs].forEach((d) => {
        const data = d.data();
        firestoreRows.push({
          id: d.id,
          sender_id: String(data.senderId || ""),
          recipient_id: String(data.receiverId || ""),
          body: String(data.content || ""),
          read_at: data.readAt ? String(data.readAt) : null,
          created_at: String(data.createdAt || new Date().toISOString()),
        });
      });
    } catch {
      // Firestore offline / permissions non-blocking
    }
  }

  const rows = mergeUniqueMessages([firestoreRows, relayRows, localRows]);

  const byPartner = new Map<string, ChatMessage[]>();
  for (const m of rows) {
    const partner =
      m.recipient_id === "sot-community-desk"
        ? "sot-community-desk"
        : m.sender_id === userId
          ? m.recipient_id
          : m.sender_id;
    if (!partner) continue;
    if (!byPartner.has(partner)) byPartner.set(partner, []);
    byPartner.get(partner)!.push(m);
  }

  const directPartnerIds = [...byPartner.keys()].filter((id) => !isVirtualDeskPartner(id));
  const nameById = new Map<string, string>();
  await Promise.all(
    directPartnerIds.map(async (pid) => {
      const resolved = await partnerName(pid);
      if (resolved && resolved !== "User") {
        nameById.set(pid, resolved);
      }
    }),
  );

  return [...byPartner.entries()]
    .map(([partnerId, msgs]) => {
      const sorted = [...msgs].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
      const last = sorted[0];
      const fallbackName =
        partnerId === "sot-community-desk"
          ? "SOT Calling & Resolution Desk"
          : partnerId.startsWith("brand-")
            ? partnerId
                .replace(/^brand-/, "")
                .replace(/-/g, " ")
                .replace(/\b\w/g, (c) => c.toUpperCase())
            : getLocalFallbackProfileName(partnerId) || `Member ${partnerId.slice(0, 6)}`;
      return {
        partnerId,
        partnerName: nameById.get(partnerId) ?? fallbackName,
        lastMessage: last.body,
        lastAt: last.created_at,
        unread: msgs.filter(
          (m) => m.recipient_id === userId && m.sender_id !== userId && !m.read_at,
        ).length,
      };
    })
    .sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
}

export async function fetchThread(userId: string, partnerId: string): Promise<ChatMessage[]> {
  const localMatches = readLocalMessages(userId).filter((m) => {
    if (partnerId === "sot-community-desk") {
      return m.recipient_id === "sot-community-desk";
    }
    return (
      (m.sender_id === userId && m.recipient_id === partnerId) ||
      (m.sender_id === partnerId && m.recipient_id === userId)
    );
  });

  const relayMatches = await fetchRelayMessages(userId, partnerId);
  const firestoreMatches: ChatMessage[] = [];

  if (auth.currentUser?.uid === userId) {
    try {
      if (partnerId === "sot-community-desk") {
        const snap = await getDocs(
          query(collection(db, "messages"), where("receiverId", "==", "sot-community-desk")),
        );
        snap.docs.forEach((d) => {
          const data = d.data();
          firestoreMatches.push({
            id: d.id,
            sender_id: String(data.senderId || ""),
            recipient_id: String(data.receiverId || ""),
            body: String(data.content || ""),
            read_at: data.readAt ? String(data.readAt) : null,
            created_at: String(data.createdAt || new Date().toISOString()),
          });
        });
      } else {
        const q1 = query(
          collection(db, "messages"),
          where("senderId", "==", userId),
          where("receiverId", "==", partnerId),
        );
        const q2 = query(
          collection(db, "messages"),
          where("senderId", "==", partnerId),
          where("receiverId", "==", userId),
        );
        const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
        [...snap1.docs, ...snap2.docs].forEach((d) => {
          const data = d.data();
          firestoreMatches.push({
            id: d.id,
            sender_id: String(data.senderId || ""),
            recipient_id: String(data.receiverId || ""),
            body: String(data.content || ""),
            read_at: data.readAt ? String(data.readAt) : null,
            created_at: String(data.createdAt || new Date().toISOString()),
          });
        });
      }
    } catch {
      // Non-blocking fallback
    }
  }

  return mergeUniqueMessages([firestoreMatches, relayMatches, localMatches]).sort((a, b) =>
    a.created_at > b.created_at ? 1 : -1,
  );
}

export async function sendMessage(input: {
  senderId: string;
  recipientId: string;
  body: string;
  roomChannel?: string;
  messageType?: "text" | "call_invite" | "call_request" | "call_log";
}) {
  const trimmed = input.body.trim();
  if (!trimmed) return;

  const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const messageRecord: ChatMessage = {
    id: messageId,
    sender_id: input.senderId,
    recipient_id: input.recipientId,
    body: trimmed.slice(0, 3000),
    read_at: isVirtualDeskPartner(input.recipientId) ? nowIso : null,
    created_at: nowIso,
  };

  // Optimistic local write for instant UI responsiveness
  appendLocalMessage(input.senderId, messageRecord);

  // Real-time cross-device server relay (works for direct chats, community desk, brands, and fallback users)
  if (typeof window !== "undefined") {
    try {
      await fetch("/api/rtc-signal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "chat-send",
          message: messageRecord,
        }),
      });
    } catch {
      // Non-blocking relay notice
    }
  }

  // Persist permanently to Firestore when Firebase Auth matches sender
  if (auth.currentUser?.uid === input.senderId) {
    try {
      await sendFirestoreMessage(input.senderId, input.recipientId, trimmed, {
        id: messageId,
        roomChannel: input.roomChannel,
        messageType: input.messageType,
      });
    } catch {
      // Local + relay already persisted message
    }
  }
}

export async function markThreadRead(userId: string, partnerId: string) {
  if (!userId || !partnerId || isVirtualDeskPartner(partnerId)) return;

  const nowIso = new Date().toISOString();
  const local = readLocalMessages(userId);
  let changed = false;
  const nextLocal = local.map((m) => {
    if (m.recipient_id === userId && m.sender_id === partnerId && !m.read_at) {
      changed = true;
      return { ...m, read_at: nowIso };
    }
    return m;
  });
  if (changed) {
    writeLocalMessages(userId, nextLocal);
    window.dispatchEvent(new CustomEvent("sot-messages-updated"));
  }

  if (typeof window !== "undefined") {
    void fetch("/api/rtc-signal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "chat-mark-read",
        userId,
        partnerId,
      }),
    }).catch(() => {});
  }

  if (auth.currentUser?.uid === userId) {
    await markFirestoreMessagesRead(userId, partnerId);
  }
}

export async function partnerName(partnerId: string): Promise<string> {
  if (partnerId === "sot-community-desk") return "SOT Consumer & Brand Calling Desk";
  if (partnerId.startsWith("brand-")) {
    return partnerId
      .replace(/^brand-/, "")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  const localName = getLocalFallbackProfileName(partnerId);
  if (localName) return localName;

  if (auth.currentUser) {
    try {
      const userDoc = await getFirestoreUserProfile(partnerId);
      if (userDoc?.displayName) return String(userDoc.displayName);
      if (userDoc?.username) return String(userDoc.username);
    } catch {
      // ignore unavailable user doc
    }
  }

  return `Member ${partnerId.slice(0, 6)}`;
}

/**
 * Subscribe to real-time incoming/outgoing chat messages over SSE, Firestore onSnapshot,
 * and local custom events.
 */
export function subscribeToRealtimeMessages(options: {
  userId?: string | null;
  onUpdate: () => void;
}): () => void {
  if (typeof window === "undefined" || !options.userId) return () => {};
  const userId = options.userId;
  let closed = false;

  const trigger = () => {
    if (!closed) options.onUpdate();
  };

  window.addEventListener("sot-messages-updated", trigger);

  let es: EventSource | null = null;
  if (typeof EventSource !== "undefined") {
    try {
      es = new EventSource(`/api/rtc-signal?stream=1&userId=${encodeURIComponent(userId)}`);
      es.addEventListener("chat", trigger);
    } catch {
      es = null;
    }
  }

  const pollTimer = window.setInterval(trigger, 5000);

  const fsUnsubs: Array<() => void> = [];
  if (auth.currentUser?.uid === userId) {
    try {
      const qRecv = query(collection(db, "messages"), where("receiverId", "==", userId));
      const qDesk = query(
        collection(db, "messages"),
        where("receiverId", "==", "sot-community-desk"),
      );
      fsUnsubs.push(onSnapshot(qRecv, trigger, () => {}));
      fsUnsubs.push(onSnapshot(qDesk, trigger, () => {}));
    } catch {
      // ignore
    }
  }

  return () => {
    closed = true;
    window.removeEventListener("sot-messages-updated", trigger);
    try {
      es?.close();
    } catch {
      // ignore
    }
    window.clearInterval(pollTimer);
    fsUnsubs.forEach((u) => u());
  };
}
