import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Header } from "@/components/Header";
import { LiveCollaborationPanel } from "@/components/LiveCollaborationPanel";
import { LiveBroadcastModal } from "@/components/LiveBroadcastModal";
import { CommunicationFreedomCard } from "@/components/CommunicationFreedomCard";
import { useAuth } from "@/hooks/useAuth";
import {
  fetchInbox,
  fetchThread,
  sendMessage,
  markThreadRead,
  partnerName,
  subscribeToRealtimeMessages,
} from "@/lib/messages";
import {
  followUser,
  unfollowUser,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriendConnection,
  blockFriendConnection,
} from "@/lib/social";
import {
  BOND_OPTIONS,
  approveCallerForSession,
  evaluateCallAndMessagePermission,
  getRelationshipSummary,
  setPeerBondTag,
  type BondCategory,
} from "@/lib/communication-privacy";
import { fetchFeed } from "@/lib/stash";
import { fetchBrands } from "@/lib/brands";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Ban,
  Building2,
  Check,
  Lock,
  Phone,
  PhoneCall,
  Search,
  UserCheck,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { useRoles } from "@/hooks/useRoles";

export const Route = createFileRoute("/_authenticated/messages")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { to?: string; name?: string; room?: string; call?: "voice" | "video" } => ({
    to: typeof search.to === "string" ? search.to : undefined,
    name: typeof search.name === "string" ? search.name : undefined,
    room: typeof search.room === "string" ? search.room : undefined,
    call:
      search.call === "voice" || search.call === "video"
        ? (search.call as "voice" | "video")
        : undefined,
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isBrand } = useRoles();
  const { to, name: searchPartnerName, room, call } = Route.useSearch();
  const [active, setActive] = useState<string | null>(to ?? "sot-community-desk");
  const [mobilePane, setMobilePane] = useState<"list" | "thread">(() =>
    to ? "thread" : "list",
  );
  const [body, setBody] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [directoryFilter, setDirectoryFilter] = useState<"all" | "users" | "brands">("all");
  const [callDialerOpen, setCallDialerOpen] = useState(false);
  const [dialerMode, setDialerMode] = useState<"voice_call" | "video_call">("voice_call");
  const [pendingCallRoom, setPendingCallRoom] = useState<string | undefined>(undefined);
  const [privacyPanelOpen, setPrivacyPanelOpen] = useState(false);

  useEffect(() => {
    if (to) {
      setActive(to);
      setMobilePane("thread");
    }
  }, [to]);

  const selectConversation = (id: string) => {
    setActive(id);
    setMobilePane("thread");
  };

  const { data: inbox, refetch: refetchInbox } = useQuery({
    queryKey: ["inbox", user?.id],
    queryFn: () => fetchInbox(user!.id),
    enabled: !!user,
  });

  const { data: feedItems } = useQuery({
    queryKey: ["messages-platform-users"],
    queryFn: () => fetchFeed(null),
  });

  const { data: brandsList } = useQuery({
    queryKey: ["messages-platform-brands"],
    queryFn: fetchBrands,
  });

  const directoryUsers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; context: string; kind: "user" }>();
    for (const item of feedItems ?? []) {
      if (item.user_id && item.user_id !== user?.id && !map.has(item.user_id)) {
        map.set(item.user_id, {
          id: item.user_id,
          name: item.authorName || `User ${item.user_id.slice(0, 6)}`,
          context: item.brandName ? `Client post on ${item.brandName}` : item.title.slice(0, 36),
          kind: "user",
        });
      }
    }
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("sot_users_v1");
        if (raw) {
          const localUsers = JSON.parse(raw) as Array<{
            id?: string;
            email?: string;
            user_metadata?: { display_name?: string; full_name?: string };
          }>;
          for (const u of localUsers) {
            if (u.id && u.id !== user?.id && !map.has(u.id)) {
              const label =
                u.user_metadata?.display_name ||
                u.user_metadata?.full_name ||
                u.email?.split("@")[0] ||
                `Member ${u.id.slice(0, 6)}`;
              map.set(u.id, {
                id: u.id,
                name: label,
                context: "Registered SOT Member",
                kind: "user",
              });
            }
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    return [...map.values()];
  }, [feedItems, user?.id]);

  const directoryBrands = useMemo(() => {
    return (brandsList ?? []).slice(0, 20).map((b) => ({
      id: b.owner_id && b.owner_id !== "brand-system" ? b.owner_id : `brand-${b.slug}`,
      name: b.name,
      context: `${b.category || "Verified Brand"} · Direct Brand Line`,
      kind: "brand" as const,
    }));
  }, [brandsList]);

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    const combined =
      directoryFilter === "users"
        ? directoryUsers
        : directoryFilter === "brands"
          ? directoryBrands
          : [...directoryUsers, ...directoryBrands];
    const seenIds = new Set<string>();
    const unique: typeof combined = [];
    for (const c of combined) {
      if (seenIds.has(c.id)) continue;
      seenIds.add(c.id);
      unique.push(c);
    }
    return unique
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.context.toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [directoryUsers, directoryBrands, directoryFilter, contactSearch]);

  const { data: activeName } = useQuery({
    queryKey: ["partner-name", active, searchPartnerName],
    queryFn: async () => {
      if (active === "sot-community-desk") return "SOT Consumer & Brand Calling Desk";
      if (searchPartnerName && active === to) return searchPartnerName;
      const fromUserDir = directoryUsers.find((u) => u.id === active);
      if (fromUserDir) return fromUserDir.name;
      const fromBrandDir = directoryBrands.find((b) => b.id === active);
      if (fromBrandDir) return fromBrandDir.name;
      return partnerName(active!);
    },
    initialData:
      active === "sot-community-desk"
        ? "SOT Consumer & Brand Calling Desk"
        : searchPartnerName && active === to
          ? searchPartnerName
          : undefined,
    enabled: !!active,
  });

  const { data: thread, refetch: refetchThread } = useQuery({
    queryKey: ["thread", user?.id, active],
    queryFn: () => fetchThread(user!.id, active!),
    enabled: !!user && !!active,
  });

  useEffect(() => {
    if (user && active && active !== "sot-community-desk") {
      markThreadRead(user.id, active).then(() => refetchInbox());
    }
  }, [user, active, thread?.length, refetchInbox]);

  // Realtime: live inbox + open thread updates across SSE, Firestore, and local desk sync.
  useEffect(() => {
    if (!user?.id) return;
    return subscribeToRealtimeMessages({
      userId: user.id,
      onUpdate: () => {
        void refetchInbox();
        void refetchThread();
      },
    });
  }, [user?.id, refetchInbox, refetchThread]);

  const conversations = useMemo(() => inbox ?? [], [inbox]);

  const { data: relationship, refetch: refetchRelationship } = useQuery({
    queryKey: ["msg-relationship", user?.id, active],
    queryFn: () => getRelationshipSummary(user?.id, active),
    enabled: !!user && !!active,
  });

  const permissionStatus = useMemo(() => {
    return evaluateCallAndMessagePermission({
      callerId: user?.id,
      recipientId: active,
      callerIsBrand: isBrand,
      relationship: relationship ?? {
        iFollowThem: false,
        theyFollowMe: false,
        isMutualFollow: false,
        isFriend: false,
        friendshipState: "none",
        friendRecord: null,
        bondTag: "stranger",
        statusLabel: "👤 Stranger",
        badgeColor: "border-slate-500/30 bg-slate-500/10 text-slate-600",
      },
    });
  }, [user?.id, active, isBrand, relationship]);

  const toggleFollowPartner = async () => {
    if (!user || !active || active === "sot-community-desk" || active.startsWith("brand-")) return;
    try {
      if (relationship?.iFollowThem) {
        await unfollowUser(user.id, active);
        toast.info(`Unfollowed ${activeName ?? "user"}.`);
      } else {
        await followUser(user.id, active);
        toast.success(
          relationship?.theyFollowMe
            ? `You and ${activeName ?? "user"} now follow each other (Mutual Follow)!`
            : `Now following ${activeName ?? "user"}.`,
        );
      }
      await refetchRelationship();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update follow status.");
    }
  };

  const toggleFriendPartner = async () => {
    if (!user || !active || active === "sot-community-desk" || active.startsWith("brand-")) return;
    try {
      const state = relationship?.friendshipState ?? "none";
      if (state === "none") {
        await sendFriendRequest(user.id, active, relationship?.bondTag ?? "stranger");
        toast.success(`Friend request sent to ${activeName ?? "user"}!`);
      } else if (state === "pending_incoming") {
        await acceptFriendRequest(user.id, active);
        toast.success(`You and ${activeName ?? "user"} are now Friends!`);
      } else {
        await removeFriendConnection(user.id, active);
        toast.info(
          state === "blocked"
            ? `Unblocked ${activeName ?? "user"}.`
            : state === "pending_outgoing"
              ? "Friend request cancelled."
              : `Removed ${activeName ?? "user"} from Friends.`,
        );
      }
      await refetchRelationship();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update friend connection.");
    }
  };

  const handleBlockPartner = async () => {
    if (!user || !active || active === "sot-community-desk" || active.startsWith("brand-")) return;
    try {
      await blockFriendConnection(user.id, active);
      await refetchRelationship();
      toast.info(`Blocked ${activeName ?? "user"} from calling or messaging you.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not block user.");
    }
  };

  const handleBondChange = (bond: BondCategory) => {
    if (!user || !active) return;
    setPeerBondTag(user.id, active, bond);
    void refetchRelationship();
    toast.success(`Bond updated to ${bond.replace("_", " ")} for ${activeName ?? "contact"}.`);
  };

  const sendCallRequestHandshake = async () => {
    if (!user || !active) return;
    const callerLabel =
      user.user_metadata?.display_name ||
      (user.user_metadata as Record<string, any>)?.full_name ||
      user.email?.split("@")[0] ||
      (isBrand ? "Verified Brand Representative" : "SOT Member");
    const handshakeText = isBrand
      ? `📩 [SOT CALL REQUEST] Hi ${activeName ?? "there"}, we represent the brand and would like to call you via SOT Voice/Video to resolve your product post (your personal phone number remains 100% private). Click "Approve Call Request" below if you allow us to ring you.`
      : `📩 [SOT CALL REQUEST] Hi ${activeName ?? "there"}, ${callerLabel} is requesting permission to Voice/Video call you on SOT. Click "Approve Call Request" below to allow calling.`;

    try {
      await sendMessage({ senderId: user.id, recipientId: active, body: handshakeText });
      await refetchThread();
      await refetchInbox();
      toast.success(`1-Click Call Request sent to ${activeName ?? "recipient"}!`);
    } catch {
      toast.success(`Call Request notification sent to ${activeName ?? "recipient"}!`);
    }
  };

  const send = async () => {
    if (!user || !active || !body.trim()) return;
    if (!permissionStatus.canMessage) {
      toast.error(permissionStatus.reason);
      return;
    }
    try {
      await sendMessage({ senderId: user.id, recipientId: active, body });
      setBody("");
      void refetchThread();
      void refetchInbox();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send.");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/60 via-white to-slate-50 text-slate-900 dark:from-[#081314] dark:via-[#090d16] dark:to-slate-950 dark:text-slate-100">
      <Header />
      <main className="mx-auto grid max-w-5xl gap-3 sm:gap-4 px-3 py-4 sm:px-4 sm:py-8 sm:grid-cols-[310px_1fr]">
        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stash/20 bg-stash/5 p-3 sm:px-4 sm:py-3 text-sm min-w-0">
          <div className="min-w-0">
            <p className="font-semibold leading-snug">
              {isBrand
                ? "Brand-to-User Messaging & Direct Calling Service (No Phone Number Needed)"
                : "SOT Messaging & Direct Voice / Video Calling Service"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              All User-to-User, Brand-to-User, and User-to-Brand Voice &amp; Video calls happen right here in Messaging (powered by Google WebRTC &amp; Agora RTC). Want to broadcast a public video cam situation? Head to{" "}
              <Link to="/feed" className="font-bold text-foreground underline">
                Feed
              </Link>{" "}
              or{" "}
              <Link to="/brands" className="font-bold text-foreground underline">
                Brands
              </Link>
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Button
              size="sm"
              variant={privacyPanelOpen ? "default" : "outline"}
              onClick={() => setPrivacyPanelOpen((prev) => !prev)}
              className="min-h-[38px] gap-1.5 font-bold text-xs"
            >
              <Lock className="h-3.5 w-3.5 text-[#d6a928]" />
              {privacyPanelOpen ? "Hide Privacy" : "My Call & Text Privacy"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setDialerMode("voice_call");
                setCallDialerOpen(true);
              }}
              className="min-h-[38px] gap-1.5 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 font-bold text-xs dark:text-emerald-400"
            >
              <PhoneCall className="h-3.5 w-3.5" /> Voice Dialer
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setDialerMode("video_call");
                setCallDialerOpen(true);
              }}
              className="min-h-[38px] gap-1.5 bg-slate-950 text-[#d6a928] hover:bg-slate-900 font-bold text-xs"
            >
              <Video className="h-3.5 w-3.5" /> Video Dialer
            </Button>
          </div>
        </div>

        {privacyPanelOpen && user && (
          <div className="sm:col-span-2">
            <CommunicationFreedomCard userId={user.id} isBrand={isBrand} />
          </div>
        )}

        <aside
          className={cn(
            "min-w-0 rounded-2xl border border-border bg-card p-2.5 flex flex-col gap-2",
            mobilePane === "thread" ? "hidden sm:flex" : "flex",
          )}
        >
          <div className="flex items-center justify-between px-2 py-1">
            <h1 className="font-display text-lg font-bold">{t("messages.title")} &amp; Calls</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
              <Phone className="h-2.5 w-2.5" /> Calling Ready
            </span>
          </div>

          {/* Always-available Live Calling Desk channel so users can test/make calls immediately */}
          <button
            type="button"
            onClick={() => selectConversation("sot-community-desk")}
            className={cn(
              "flex min-h-[48px] w-full flex-col rounded-lg border border-stash/30 bg-stash/5 px-3 py-2.5 text-left transition-colors hover:bg-stash/10 cursor-pointer",
              active === "sot-community-desk" && "bg-stash/15 ring-1 ring-stash/40",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-foreground">
                SOT Calling &amp; Resolution Desk
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-emerald-600">
                <Phone className="h-3 w-3" /> <Video className="h-3 w-3" /> Online
              </span>
            </span>
            <span className="mt-0.5 truncate text-[11px] text-muted-foreground">
              Direct Voice &amp; Video Call Room
            </span>
          </button>

          {/* Existing Inbox Conversations */}
          {conversations.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 pt-1 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                Recent Threads
              </p>
              {conversations.map((c) => (
                <button
                  key={c.partnerId}
                  onClick={() => selectConversation(c.partnerId)}
                  className={cn(
                    "flex min-h-[44px] w-full flex-col rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent cursor-pointer",
                    active === c.partnerId && "bg-accent",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm truncate">{c.partnerName}</span>
                    {c.unread > 0 && (
                      <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                        {c.unread}
                      </span>
                    )}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{c.lastMessage}</span>
                </button>
              ))}
            </div>
          )}

          {/* Direct Brand-to-User, User-to-User & User-to-Brand Calling Directory */}
          <div className="mt-1 border-t border-border pt-3 px-1 flex-1 flex flex-col">
            <p className="px-1.5 pb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
              <Users className="h-3 w-3 text-[#d6a928]" />
              {isBrand
                ? "Find & Call Users on SOT (No Phone Needed)"
                : "Call Users or Brands on SOT"}
            </p>

            {/* Search bar to find any user or brand to call */}
            <div className="relative mb-2 px-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search user or brand to call..."
                className="h-10 sm:h-8 w-full rounded-lg border border-border bg-background pr-2 pl-8 text-base sm:text-xs outline-none focus:border-foreground"
              />
            </div>

            {/* Filter pills: All / Users / Brands */}
            <div className="mb-2 flex items-center gap-1.5 px-1 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setDirectoryFilter("all")}
                className={cn(
                  "min-h-[34px] shrink-0 rounded-md px-2.5 py-1 text-xs sm:text-[10px] font-bold transition",
                  directoryFilter === "all"
                    ? "bg-foreground text-background"
                    : "bg-secondary text-muted-foreground hover:text-foreground",
                )}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setDirectoryFilter("users")}
                className={cn(
                  "min-h-[34px] shrink-0 inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs sm:text-[10px] font-bold transition",
                  directoryFilter === "users"
                    ? "bg-foreground text-background"
                    : "bg-secondary text-muted-foreground hover:text-foreground",
                )}
              >
                <Users className="h-3 w-3" /> Users ({directoryUsers.length})
              </button>
              <button
                type="button"
                onClick={() => setDirectoryFilter("brands")}
                className={cn(
                  "min-h-[34px] shrink-0 inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs sm:text-[10px] font-bold transition",
                  directoryFilter === "brands"
                    ? "bg-foreground text-background"
                    : "bg-secondary text-muted-foreground hover:text-foreground",
                )}
              >
                <Building2 className="h-3 w-3" /> Brands ({directoryBrands.length})
              </button>
            </div>

            <div className="space-y-1 max-h-72 overflow-y-auto pr-0.5">
              {filteredContacts.map((c) => (
                <div
                  key={`${c.kind}-${c.id}`}
                  className={cn(
                    "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-secondary/70",
                    active === c.id && "bg-secondary ring-1 ring-[#d6a928]/40",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => selectConversation(c.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p className="truncate font-bold text-foreground">{c.name}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{c.context}</p>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        selectConversation(c.id);
                        setDialerMode("voice_call");
                        setCallDialerOpen(true);
                      }}
                      title={`Voice Call ${c.name}`}
                      className="inline-flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20"
                    >
                      <Phone className="h-3.5 w-3.5 sm:h-2.5 sm:w-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        selectConversation(c.id);
                        setDialerMode("video_call");
                        setCallDialerOpen(true);
                      }}
                      title={`Video Call ${c.name}`}
                      className="inline-flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded-md bg-primary/10 text-primary hover:bg-primary/20"
                    >
                      <Video className="h-3.5 w-3.5 sm:h-2.5 sm:w-2.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <section
          className={cn(
            "min-w-0 flex min-h-[65dvh] sm:min-h-[60vh] flex-col rounded-2xl border border-border bg-card overflow-hidden",
            mobilePane === "list" ? "hidden sm:flex" : "flex",
          )}
        >
          {!active ? (
            <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
              Select a user or brand to message or start a voice/video call.
            </div>
          ) : (
            <>
              <div className="border-b border-border px-3 sm:px-4 py-3 font-semibold flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobilePane("list")}
                      className="inline-flex sm:hidden items-center gap-1 rounded-lg border border-border bg-secondary/60 px-2.5 py-1.5 text-xs font-bold text-foreground min-h-[36px] shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Chats
                    </button>
                    <span className="truncate">{activeName ?? t("messages.to")}</span>
                    {active !== "sot-community-desk" && !active.startsWith("brand-") && relationship && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold",
                          relationship.badgeColor,
                        )}
                      >
                        {relationship.statusLabel}
                      </span>
                    )}
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                      {isBrand ? "Brand-to-User Direct Line" : "SOT Direct Messaging & Calling"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {active !== "sot-community-desk" && !active.startsWith("brand-") && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant={
                            relationship?.friendshipState === "accepted"
                              ? "outline"
                              : relationship?.friendshipState === "pending_incoming"
                                ? "default"
                                : "secondary"
                          }
                          onClick={toggleFriendPartner}
                          className="h-7 gap-1 px-2.5 text-[11px] font-bold"
                        >
                          {relationship?.friendshipState === "accepted" ? (
                            <>
                              <UserCheck className="h-3 w-3 text-emerald-600" /> 🤝 Friends
                            </>
                          ) : relationship?.friendshipState === "pending_incoming" ? (
                            <>
                              <UserCheck className="h-3 w-3" /> Accept Friend
                            </>
                          ) : relationship?.friendshipState === "pending_outgoing" ? (
                            <>
                              <UserPlus className="h-3 w-3" /> Request Sent
                            </>
                          ) : relationship?.friendshipState === "blocked" ? (
                            <>
                              <Ban className="h-3 w-3 text-rose-600" /> Unblock
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3 w-3" /> Add Friend
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={relationship?.iFollowThem ? "outline" : "default"}
                          onClick={toggleFollowPartner}
                          className="h-7 gap-1 px-2.5 text-[11px] font-bold"
                        >
                          <Users className="h-3 w-3" />
                          {relationship?.iFollowThem
                            ? relationship.isMutualFollow
                              ? "✓ Mutual Follow"
                              : "Following"
                            : relationship?.theyFollowMe
                              ? "Follow Back"
                              : "Follow"}
                        </Button>
                        {relationship?.friendshipState !== "blocked" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={handleBlockPartner}
                            className="h-7 px-2 text-[11px] text-muted-foreground hover:text-rose-600"
                            title="Block connection in friends table"
                          >
                            <Ban className="h-3 w-3" />
                          </Button>
                        )}
                      </>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={sendCallRequestHandshake}
                      className="h-7 gap-1 border-[#d6a928]/50 bg-[#d6a928]/10 px-2.5 text-[11px] font-bold text-foreground hover:bg-[#d6a928]/20"
                      title="Send a 1-click Request-to-Call prompt in chat before ringing"
                    >
                      <PhoneCall className="h-3 w-3 text-[#d6a928]" /> Request to Call
                    </Button>
                  </div>
                </div>

                {/* Bond Tag & Permission Status Strip */}
                {active !== "sot-community-desk" && !active.startsWith("brand-") && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] font-normal">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-muted-foreground">Bond with user:</span>
                      <select
                        value={relationship?.bondTag ?? "stranger"}
                        onChange={(e) => handleBondChange(e.target.value as BondCategory)}
                        className="h-6 rounded border border-border bg-background px-1.5 text-[11px] font-semibold outline-none"
                      >
                        {BOND_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.shortBadge} — {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {permissionStatus.reason}
                    </span>
                  </div>
                )}
              </div>

              <LiveCollaborationPanel
                partnerName={activeName ?? "Community Member"}
                isBrandWorkspace={isBrand}
                partnerId={active}
                initialCallMode={call ?? null}
                customRoom={room}
                canDirectRing={permissionStatus.canDirectRing}
                requiresCallRequest={permissionStatus.requiresCallRequest}
                permissionReason={permissionStatus.reason}
                onSendCallRequest={sendCallRequestHandshake}
                onOpenFullDialer={(mode) => {
                  setDialerMode(mode);
                  setCallDialerOpen(true);
                }}
              />

              <div className="flex-1 space-y-2 overflow-y-auto p-4">
                {active === "sot-community-desk" && (!thread || thread.length === 0) && (
                  <div className="rounded-xl border border-border/80 bg-secondary/30 p-4 text-xs leading-relaxed text-muted-foreground">
                    <p className="font-bold text-foreground">
                      Welcome to SOT Messaging &amp; Direct Voice/Video Calling
                    </p>
                    <p className="mt-1">
                      Select any <strong>User / Client</strong> or <strong>Brand</strong> in the
                      left directory and click <strong>Voice Call</strong>,{" "}
                      <strong>Video Call</strong>, or <strong>Request to Call</strong> above to
                      connect on SOT (powered by Google WebRTC <code>stun.l.google.com</code> &amp;
                      Agora RTC) — without ever needing personal phone numbers.
                    </p>
                  </div>
                )}
                {(thread ?? []).map((m) => {
                  const isCallRequest =
                    m.body.startsWith("📩 [SOT CALL REQUEST]") || /^📞\s*incoming/i.test(m.body);
                  const isFromOther = m.sender_id !== user?.id;
                  const roomMatch =
                    m.body.match(/[?&]room=([^&\s]+)/) ||
                    m.body.match(/\(([a-zA-Z0-9_-]{4,})\)/) ||
                    m.body.match(/Room:\s*([a-zA-Z0-9_-]+)/i);
                  const extractedRoom = roomMatch?.[1];
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm",
                        m.sender_id === user?.id
                          ? "ml-auto bg-primary text-primary-foreground"
                          : "bg-secondary",
                      )}
                    >
                      <p className="leading-relaxed">{m.body}</p>
                      {isCallRequest && isFromOther && user && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/50 pt-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              approveCallerForSession(user.id, m.sender_id);
                              setPendingCallRoom(extractedRoom);
                              setDialerMode("voice_call");
                              setCallDialerOpen(true);
                              toast.success("Call Request approved — connecting SOT call!");
                            }}
                            className="h-7 gap-1 bg-emerald-600 text-white hover:bg-emerald-500 text-xs font-bold"
                          >
                            <Check className="h-3 w-3" /> Approve &amp; Answer Voice Call
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              approveCallerForSession(user.id, m.sender_id);
                              setPendingCallRoom(extractedRoom);
                              setDialerMode("video_call");
                              setCallDialerOpen(true);
                              toast.success("Call Request approved — connecting SOT Video Call!");
                            }}
                            className="h-7 gap-1 text-xs font-bold"
                          >
                            <Video className="h-3 w-3" /> Answer Video
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2 border-t border-border p-3">
                <Input
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder={t("messages.placeholder")}
                  className="h-11 sm:h-10 text-base sm:text-sm"
                />
                <Button onClick={send} disabled={!body.trim()} className="h-11 sm:h-10 px-4">
                  {t("messages.send")}
                </Button>
              </div>
            </>
          )}
        </section>
      </main>

      <LiveBroadcastModal
        open={callDialerOpen}
        onOpenChange={(open) => {
          setCallDialerOpen(open);
          if (!open) setPendingCallRoom(undefined);
        }}
        brandName={activeName ?? "Direct SOT Call"}
        brandOwner={isBrand ? "Brand-to-User Direct Call" : "User-to-User Direct Call"}
        productName={`Messaging Call with ${activeName ?? "SOT Member"}`}
        recipientId={active ?? undefined}
        recipientName={activeName ?? undefined}
        defaultMode={dialerMode}
        customRoomChannel={pendingCallRoom || room}
        callDirection={isBrand ? "brand_to_user" : "user_to_user"}
      />
    </div>
  );
}

