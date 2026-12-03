import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  deleteDoc,
  type DocumentData,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "@/lib/firebase";

export interface FirestoreBrand {
  id: string;
  name: string;
  slug: string;
  category?: string;
  country?: string;
  description?: string;
  logoUrl?: string;
  website?: string;
  trustScore?: number;
  riskScore?: number;
  status?: "active" | "pending" | "flagged";
  isVerified?: boolean;
  isAutoSourced?: boolean;
  claimStatus?: "unclaimed" | "claimed";
  ownerEmail?: string;
  verifiedDomain?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FirestoreBrandClaim {
  id: string;
  brandId: string;
  brandSlug: string;
  brandName: string;
  brandWebsite?: string;
  officialDomain?: string;
  claimantUid: string;
  claimantEmail: string;
  emailDomain: string;
  roleTitle?: string;
  domainMatchStatus: "matched" | "subdomain_match" | "mismatch" | "free_provider" | "no_website" | "invalid_email";
  verificationCode?: string;
  status: "code_sent" | "verified_domain" | "pending_review" | "approved" | "rejected";
  message?: string;
  reviewedBy?: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type EcosystemItemType =
  | "release"
  | "innovation_presentation"
  | "innovation_submission"
  | "event"
  | "collab";

export interface FirestoreEcosystemItem {
  id: string;
  brandId: string;
  brandSlug: string;
  brandName: string;
  itemType: EcosystemItemType;
  title: string;
  summary: string;
  category: string;
  status: string;
  eventDate?: string;
  location?: string;
  compensation?: string;
  externalUrl?: string;
  authorUid: string;
  authorName: string;
  upvotes: number;
  rsvpCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface FirestoreBrandCollabApplication {
  id: string;
  itemId: string;
  itemTitle: string;
  brandId: string;
  brandSlug: string;
  brandName: string;
  brandOwnerUid: string;
  applicantUid: string;
  applicantName: string;
  applicantEmail?: string;
  kind: "rsvp" | "collab_application";
  pitch: string;
  portfolioUrl?: string;
  status: "submitted" | "shortlisted" | "accepted" | "declined";
  brandReply?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FirestoreBrandVote {
  id: string;
  brandId: string;
  userId: string;
  voteType: "stash" | "trash";
  createdAt: string;
}

export interface FirestoreCrisisAlert {
  id: string;
  brandId: string;
  title: string;
  description?: string;
  severity: "low" | "medium" | "high" | "critical";
  status: "active" | "resolved" | "investigating";
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FirestoreIncident {
  id: string;
  brandId: string;
  title: string;
  details?: string;
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "investigating" | "resolved" | "dismissed";
  reportedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FirestoreChatMessage {
  id: string;
  senderId: string;
  receiverId?: string;
  content: string;
  readAt?: string;
  roomChannel?: string;
  messageType?: "text" | "call_invite" | "call_request" | "call_log";
  createdAt: string;
}

export interface FirestoreNotification {
  id: string;
  userId: string;
  title: string;
  body?: string;
  read: boolean;
  createdAt: string;
}

export interface FirestoreFriend {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: "pending" | "accepted" | "blocked";
  bondTag?: string;
  createdAt: string;
  updatedAt?: string;
}

// ----------------------------------------------------
// BRANDS
// ----------------------------------------------------
export async function getFirestoreBrands(): Promise<FirestoreBrand[]> {
  const collectionPath = "brands";
  try {
    const q = query(collection(db, collectionPath), limit(200));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    })) as FirestoreBrand[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function getFirestoreBrandBySlug(slug: string): Promise<FirestoreBrand | null> {
  const collectionPath = "brands";
  try {
    const q = query(collection(db, collectionPath), where("slug", "==", slug), limit(1));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const docSnap = snapshot.docs[0];
    return { id: docSnap.id, ...docSnap.data() } as FirestoreBrand;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${collectionPath}/slug/${slug}`);
  }
}

export async function createFirestoreBrand(data: Omit<FirestoreBrand, "id">, customId?: string): Promise<FirestoreBrand> {
  const collectionPath = "brands";
  const brandId = customId || (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `brand_${Date.now()}`);
  const docRef = doc(db, collectionPath, brandId);
  try {
    const payload = {
      ...data,
      id: brandId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(docRef, payload);
    return payload as FirestoreBrand;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${collectionPath}/${brandId}`);
  }
}

// ----------------------------------------------------
// BRAND VOTES
// ----------------------------------------------------
export async function castFirestoreBrandVote(brandId: string, userId: string, voteType: "stash" | "trash"): Promise<FirestoreBrandVote> {
  const votePath = `brands/${brandId}/votes/${userId}`;
  const docRef = doc(db, "brands", brandId, "votes", userId);
  try {
    const payload: FirestoreBrandVote = {
      id: userId,
      brandId,
      userId,
      voteType,
      createdAt: new Date().toISOString(),
    };
    await setDoc(docRef, payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, votePath);
  }
}

export async function getFirestoreBrandVotes(brandId: string): Promise<FirestoreBrandVote[]> {
  const collectionPath = `brands/${brandId}/votes`;
  try {
    const snapshot = await getDocs(collection(db, "brands", brandId, "votes"));
    return snapshot.docs.map((docSnap) => docSnap.data() as FirestoreBrandVote);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

// ----------------------------------------------------
// CRISIS ALERTS
// ----------------------------------------------------
export async function getFirestoreCrisisAlerts(): Promise<FirestoreCrisisAlert[]> {
  const collectionPath = "brand_crisis_alerts";
  try {
    const snapshot = await getDocs(collection(db, collectionPath));
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as FirestoreCrisisAlert[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function createFirestoreCrisisAlert(alert: Omit<FirestoreCrisisAlert, "id">): Promise<FirestoreCrisisAlert> {
  const id = `alert_${Date.now()}`;
  const docPath = `brand_crisis_alerts/${id}`;
  try {
    const payload: FirestoreCrisisAlert = {
      ...alert,
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "brand_crisis_alerts", id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

// ----------------------------------------------------
// INCIDENTS
// ----------------------------------------------------
export async function getFirestoreIncidents(): Promise<FirestoreIncident[]> {
  const collectionPath = "incidents";
  try {
    const snapshot = await getDocs(collection(db, collectionPath));
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as FirestoreIncident[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function createFirestoreIncident(incident: Omit<FirestoreIncident, "id">): Promise<FirestoreIncident> {
  const id = `inc_${Date.now()}`;
  const docPath = `incidents/${id}`;
  try {
    const payload: FirestoreIncident = {
      ...incident,
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "incidents", id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

// ----------------------------------------------------
// CHAT MESSAGES
// ----------------------------------------------------
export async function getFirestoreMessages(userId: string): Promise<FirestoreChatMessage[]> {
  const collectionPath = "messages";
  try {
    const [sentSnap, recvSnap] = await Promise.all([
      getDocs(query(collection(db, collectionPath), where("senderId", "==", userId), limit(50))),
      getDocs(query(collection(db, collectionPath), where("receiverId", "==", userId), limit(50))),
    ]);
    const byId = new Map<string, FirestoreChatMessage>();
    for (const d of sentSnap.docs) {
      byId.set(d.id, { id: d.id, ...d.data() } as FirestoreChatMessage);
    }
    for (const d of recvSnap.docs) {
      byId.set(d.id, { id: d.id, ...d.data() } as FirestoreChatMessage);
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function sendFirestoreMessage(
  senderId: string,
  receiverId: string | undefined,
  content: string,
  extra?: { roomChannel?: string; messageType?: "text" | "call_invite" | "call_request" | "call_log"; id?: string },
): Promise<FirestoreChatMessage> {
  const id = extra?.id || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const docPath = `messages/${id}`;
  try {
    const payload: FirestoreChatMessage = {
      id,
      senderId,
      ...(receiverId ? { receiverId } : {}),
      content: content.slice(0, 3000),
      ...(extra?.roomChannel ? { roomChannel: extra.roomChannel.slice(0, 128) } : {}),
      ...(extra?.messageType ? { messageType: extra.messageType } : {}),
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "messages", id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function markFirestoreMessagesRead(userId: string, partnerId: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== userId) return;
  try {
    const snap = await getDocs(
      query(
        collection(db, "messages"),
        where("receiverId", "==", userId),
        where("senderId", "==", partnerId),
        limit(50),
      ),
    );
    const nowIso = new Date().toISOString();
    const updates = snap.docs
      .filter((d) => !d.data().readAt)
      .map((d) => updateDoc(doc(db, "messages", d.id), { readAt: nowIso }));
    if (updates.length > 0) {
      await Promise.allSettled(updates);
    }
  } catch {
    // Non-blocking read receipt sync
  }
}

// ----------------------------------------------------
// NOTIFICATIONS
// ----------------------------------------------------
export async function getFirestoreNotifications(userId: string): Promise<FirestoreNotification[]> {
  const collectionPath = "notifications";
  try {
    const snapshot = await getDocs(query(collection(db, collectionPath), where("userId", "==", userId), limit(50)));
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as FirestoreNotification[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function markFirestoreNotificationRead(id: string): Promise<void> {
  const docPath = `notifications/${id}`;
  try {
    await updateDoc(doc(db, "notifications", id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

// ----------------------------------------------------
// USER PROFILES
// ----------------------------------------------------
export async function getFirestoreUserProfile(userId: string): Promise<DocumentData | null> {
  const docPath = `users/${userId}`;
  try {
    const snap = await getDoc(doc(db, "users", userId));
    return snap.exists() ? snap.data() : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function updateFirestoreUserProfile(
  userId: string,
  data: {
    email?: string;
    username?: string;
    displayName?: string;
    avatarUrl?: string;
    bio?: string;
  },
): Promise<void> {
  const docPath = `users/${userId}`;
  try {
    const payload: Record<string, unknown> = {
      id: userId,
      updatedAt: serverTimestamp(),
    };
    if (typeof data.email === "string" && data.email.trim()) {
      payload.email = data.email.trim();
    }
    if (typeof data.username === "string") {
      payload.username = data.username.trim().slice(0, 50);
    }
    if (typeof data.displayName === "string") {
      payload.displayName = data.displayName.trim().slice(0, 100);
    }
    if (typeof data.avatarUrl === "string") {
      payload.avatarUrl = data.avatarUrl.trim().slice(0, 500);
    }
    if (typeof data.bio === "string") {
      payload.bio = data.bio.trim().slice(0, 500);
    }
    await setDoc(doc(db, "users", userId), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

// ----------------------------------------------------
// FRIENDS (MUTUAL CONNECTION REQUESTS)
// ----------------------------------------------------
export function getCanonicalFriendId(userA: string, userB: string): string {
  const [low, high] = [userA, userB].sort();
  return `friend_${low}_${high}`;
}

export async function getFirestoreFriendshipBetween(
  userA: string,
  userB: string,
): Promise<FirestoreFriend | null> {
  if (!userA || !userB || userA === userB) return null;
  const id = getCanonicalFriendId(userA, userB);
  const docPath = `friends/${id}`;
  try {
    const snap = await getDoc(doc(db, "friends", id));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as FirestoreFriend) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function getFirestoreFriends(userId: string): Promise<FirestoreFriend[]> {
  const collectionPath = "friends";
  try {
    const [reqSnap, addSnap] = await Promise.all([
      getDocs(query(collection(db, collectionPath), where("requesterId", "==", userId), limit(100))),
      getDocs(query(collection(db, collectionPath), where("addresseeId", "==", userId), limit(100))),
    ]);
    const map = new Map<string, FirestoreFriend>();
    for (const d of reqSnap.docs) {
      map.set(d.id, { id: d.id, ...d.data() } as FirestoreFriend);
    }
    for (const d of addSnap.docs) {
      map.set(d.id, { id: d.id, ...d.data() } as FirestoreFriend);
    }
    return Array.from(map.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function sendFirestoreFriendRequest(
  requesterId: string,
  addresseeId: string,
  bondTag = "stranger",
  status: "pending" | "accepted" | "blocked" = "pending",
): Promise<FirestoreFriend> {
  const id = getCanonicalFriendId(requesterId, addresseeId);
  const docPath = `friends/${id}`;
  try {
    const now = new Date().toISOString();
    const payload: FirestoreFriend = {
      id,
      requesterId,
      addresseeId,
      status,
      bondTag,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(db, "friends", id), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateFirestoreFriendStatus(
  friendId: string,
  status: "pending" | "accepted" | "blocked",
  bondTag?: string,
): Promise<void> {
  const docPath = `friends/${friendId}`;
  try {
    await updateDoc(doc(db, "friends", friendId), {
      status,
      ...(bondTag ? { bondTag } : {}),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteFirestoreFriend(friendId: string): Promise<void> {
  const docPath = `friends/${friendId}`;
  try {
    await deleteDoc(doc(db, "friends", friendId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// ----------------------------------------------------
// BRAND OWNERSHIP CLAIMS (DOMAIN EMAIL VERIFICATION)
// ----------------------------------------------------
export async function getFirestoreBrandClaims(options?: {
  claimantUid?: string;
  isAdmin?: boolean;
}): Promise<FirestoreBrandClaim[]> {
  const collectionPath = "brand_claims";
  try {
    const q =
      options?.claimantUid && !options?.isAdmin
        ? query(
            collection(db, collectionPath),
            where("claimantUid", "==", options.claimantUid),
            limit(150),
          )
        : query(collection(db, collectionPath), orderBy("createdAt", "desc"), limit(150));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as FirestoreBrandClaim[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function createFirestoreBrandClaim(claim: FirestoreBrandClaim): Promise<FirestoreBrandClaim> {
  const docPath = `brand_claims/${claim.id}`;
  try {
    await setDoc(doc(db, "brand_claims", claim.id), claim);
    return claim;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateFirestoreBrandClaim(
  claimId: string,
  patch: Partial<FirestoreBrandClaim>,
): Promise<void> {
  const docPath = `brand_claims/${claimId}`;
  try {
    await updateDoc(doc(db, "brand_claims", claimId), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

// ----------------------------------------------------
// BRAND ECOSYSTEM (RELEASES, INNOVATIONS, EVENTS & COLLABS)
// ----------------------------------------------------
export async function getFirestoreEcosystemItems(): Promise<FirestoreEcosystemItem[]> {
  const collectionPath = "brand_ecosystem_items";
  try {
    const q = query(collection(db, collectionPath), orderBy("createdAt", "desc"), limit(200));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as FirestoreEcosystemItem[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function createFirestoreEcosystemItem(
  item: FirestoreEcosystemItem,
): Promise<FirestoreEcosystemItem> {
  const docPath = `brand_ecosystem_items/${item.id}`;
  try {
    await setDoc(doc(db, "brand_ecosystem_items", item.id), item);
    return item;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateFirestoreEcosystemItemCounts(
  itemId: string,
  patch: { upvotes?: number; rsvpCount?: number },
): Promise<void> {
  const docPath = `brand_ecosystem_items/${itemId}`;
  try {
    await updateDoc(doc(db, "brand_ecosystem_items", itemId), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function createFirestoreCollabApplication(
  application: FirestoreBrandCollabApplication,
): Promise<FirestoreBrandCollabApplication> {
  const docPath = `brand_collab_applications/${application.id}`;
  try {
    await setDoc(doc(db, "brand_collab_applications", application.id), application);
    return application;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function getFirestoreCollabApplications(
  userId: string,
): Promise<FirestoreBrandCollabApplication[]> {
  const collectionPath = "brand_collab_applications";
  try {
    const [asApplicant, asBrand] = await Promise.all([
      getDocs(query(collection(db, collectionPath), where("applicantUid", "==", userId), limit(100))),
      getDocs(query(collection(db, collectionPath), where("brandOwnerUid", "==", userId), limit(100))),
    ]);
    const map = new Map<string, FirestoreBrandCollabApplication>();
    for (const d of asApplicant.docs) {
      map.set(d.id, { id: d.id, ...d.data() } as FirestoreBrandCollabApplication);
    }
    for (const d of asBrand.docs) {
      map.set(d.id, { id: d.id, ...d.data() } as FirestoreBrandCollabApplication);
    }
    return Array.from(map.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

// ----------------------------------------------------
// INSTITUTIONAL BALLOTS & EVIDENCE-BACKED TRIBUNAL AUDITS
// ----------------------------------------------------
export interface FirestoreInstitutionalBallotDoc {
  id: string;
  category: string;
  organization: string;
  title: string;
  description: string;
  verificationStandard: string;
  closingDate: string;
  totalVerifiedVotes: number;
  passportVerifiedVotes: number;
  options: Array<{
    id: string;
    label: string;
    subtitle: string;
    votes: number;
  }>;
  createdByUid?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FirestoreTribunalAuditDoc {
  id: string;
  agencyId: string;
  countryCode: string;
  note: string;
  evidenceUrl?: string;
  verificationTier: "open_community" | "passport_verified";
  rightOfReply?: string;
  authorUid: string;
  createdAt: string;
}

export async function getFirestoreInstitutionalBallots(): Promise<FirestoreInstitutionalBallotDoc[]> {
  const collectionPath = "institutional_ballots";
  try {
    const q = query(collection(db, collectionPath), orderBy("createdAt", "desc"), limit(50));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as FirestoreInstitutionalBallotDoc[];
  } catch {
    return [];
  }
}

export async function saveFirestoreInstitutionalBallot(
  ballot: FirestoreInstitutionalBallotDoc,
): Promise<void> {
  const docPath = `institutional_ballots/${ballot.id}`;
  try {
    await setDoc(doc(db, "institutional_ballots", ballot.id), ballot, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function getFirestoreTribunalAudits(): Promise<FirestoreTribunalAuditDoc[]> {
  const collectionPath = "tribunal_audits";
  try {
    const q = query(collection(db, collectionPath), orderBy("createdAt", "desc"), limit(60));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as FirestoreTribunalAuditDoc[];
  } catch {
    return [];
  }
}

export async function createFirestoreTribunalAudit(
  entry: FirestoreTribunalAuditDoc,
): Promise<void> {
  const docPath = `tribunal_audits/${entry.id}`;
  try {
    await setDoc(doc(db, "tribunal_audits", entry.id), entry);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

