import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { useRoles } from "@/hooks/useRoles";
import { useUnreadCount } from "@/hooks/useUnreadCount";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { Button } from "@/components/ui/button";
import type { IncomingSotCallPayload } from "@/components/LiveBroadcastModal";
import type { MessengerCallSession } from "@/components/MessengerPrivateCallModal";
import { LanguageCornerDropdown, LocalCountryLanguageBar } from "@/components/LanguageSwitcher";
import { ThemeModeToggle } from "@/components/ThemeModeToggle";
import { UserProfile, getAccountPreferences } from "@/components/UserProfile";
import { PWAInstallButton } from "@/components/PWAInstallButton";
import { Bell, Bot, Building2, Compass, Flame, Globe2, Home, LayoutDashboard, Lightbulb, Menu, MessageCircle, PhoneCall, Plus, Shield, Scan, PhoneIncoming, PhoneOff, Trophy, User, X } from "lucide-react";
import { SotWordmark } from "@/components/SotWordmark";
import { DeveloperViewSwitch } from "@/components/DeveloperViewSwitch";
import { broadcastCallStatus, subscribeCallInvites } from "@/lib/rtc-signaling";
import { usePageTheme } from "@/lib/page-theme";
import type { AiScanResult } from "@/lib/ai-scanner";
import { cn } from "@/lib/utils";

const SubmitDialog = lazy(() =>
  import("@/components/SubmitDialog").then((m) => ({ default: m.SubmitDialog })),
);
const ProductScannerModal = lazy(() =>
  import("@/components/ProductScannerModal").then((m) => ({ default: m.ProductScannerModal })),
);
const LiveBroadcastModal = lazy(() =>
  import("@/components/LiveBroadcastModal").then((m) => ({ default: m.LiveBroadcastModal })),
);
const MessengerPrivateCallModal = lazy(() =>
  import("@/components/MessengerPrivateCallModal").then((m) => ({
    default: m.MessengerPrivateCallModal,
  })),
);

export function Header({ onPosted }: { onPosted?: () => void }) {
  const { user, loading } = useAuth();
  const theme = usePageTheme();
  const { isAdmin, isDeveloper, isBrand, persona } = useRoles();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const unread = useUnreadCount(user?.id);
  const unreadNotifs = useUnreadNotifications(user?.id);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [liveStudioOpen, setLiveStudioOpen] = useState(false);
  const [incomingCall, setIncomingCall] = useState<IncomingSotCallPayload | null>(null);
  const [activeCallRoom] = useState<string | undefined>(undefined);
  const [activeCallMode] = useState<"broadcast" | "video_call" | "voice_call">("video_call");
  const [activeCallPartner] = useState<string | undefined>(undefined);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Private 1-on-1 Messenger Call states
  const [messengerCallOpen, setMessengerCallOpen] = useState(false);
  const [messengerCallSession, setMessengerCallSession] = useState<MessengerCallSession | null>(null);

  // Listen for real-time Brand-to-User and User-to-User incoming calls on SOT
  useEffect(() => {
    if (typeof window === "undefined") return;

    return subscribeCallInvites({
      userId: user?.id,
      isBrand,
      onInvite: (payload, fromLocalTab) => {
        if (!payload || !payload.roomChannel) return;
        if (!getAccountPreferences().callRingAlerts) return;
        if (user?.id && payload.callerId === user.id && !fromLocalTab) return;

        const isDirectTarget = Boolean(user?.id && payload.recipientId === user.id);
        const isOpenDeskTarget =
          !payload.recipientId ||
          payload.recipientId === "community" ||
          payload.recipientId === "sot-community-desk" ||
          (payload.recipientId.startsWith("brand-") && isBrand);
        const isSameBrowserTabPreview = fromLocalTab && payload.callerId !== user?.id;

        if (isDirectTarget || isOpenDeskTarget || isSameBrowserTabPreview) {
          setIncomingCall(payload);
        }
      },
      onStatus: (ev) => {
        setIncomingCall((current) => {
          if (!current) return null;
          if (
            (ev.callId && ev.callId === current.callId) ||
            ev.roomChannel === current.roomChannel
          ) {
            return null;
          }
          return current;
        });
      },
    });
  }, [user?.id, isBrand]);

  // Play & dispose subtle Web Audio ringtone while incoming call banner is active
  useEffect(() => {
    if (!incomingCall) return;
    let cancelled = false;
    let stopRing: (() => void) | null = null;
    void import("@/lib/rtc-signaling").then(({ startIncomingRingtone }) => {
      if (!cancelled) {
        stopRing = startIncomingRingtone();
      }
    });
    return () => {
      cancelled = true;
      stopRing?.();
    };
  }, [incomingCall]);
  const [prefilledPost, setPrefilledPost] = useState<{
    brandName: string;
    brandOwner: string;
    productName: string;
    category: string;
    matchedBrandId?: string;
    file?: File | null;
    scanResult: AiScanResult;
  } | null>(null);

  const handleApplyFromScanner = (params: {
    brandName: string;
    brandOwner: string;
    productName: string;
    category: string;
    matchedBrandId?: string;
    file?: File | null;
    scanResult: AiScanResult;
  }) => {
    setPrefilledPost(params);
    setSubmitDialogOpen(true);
  };

  return (
    <>
      <header
        suppressHydrationWarning
        className={cn(
          "sticky top-0 z-40 w-full border-b backdrop-blur-xl transition-colors duration-300",
          theme.headerBorderClass,
          theme.headerBgClass,
        )}
      >
        {/* Dynamic Page Theme Top Accent Strip */}
        <div
          className={cn(
            "h-[2px] w-full transition-all duration-300",
            theme.topBarGlow,
          )}
        />

        {/* Single-Row Inclusive Header */}
        <div className="mx-auto flex h-12 md:h-14 w-full max-w-[1440px] items-center justify-between gap-2 px-2.5 sm:px-5 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 lg:gap-4">
            <Link
              to="/"
              translate="no"
              onClick={() => setMobileMenuOpen(false)}
              className="notranslate group flex shrink-0 items-center gap-1.5 sm:gap-2 whitespace-nowrap"
            >
              <span
                translate="no"
                aria-label="SOrT — Stash Or Trash logo"
                data-sot-brand="logo"
                className="notranslate flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full border-2 border-slate-950 dark:border-[#f5d061] bg-white dark:bg-slate-950 text-xs sm:text-sm font-black tracking-[-0.08em] shadow-xs transition-transform group-hover:scale-105 select-none"
              >
                <span translate="no" className="notranslate text-[#d6a928] dark:text-[#fde047]">S</span>
                <span translate="no" className="notranslate text-slate-950 dark:text-white">O</span>
                <span translate="no" className="notranslate text-[#e34b4b] dark:text-[#fb7185]">r</span>
                <span translate="no" className="notranslate text-[#2563eb] dark:text-[#60a5fa]">T</span>
              </span>
              <SotWordmark className="inline-flex text-sm sm:text-base md:hidden xl:inline-flex whitespace-nowrap" />
            </Link>

            <nav
              aria-label="Main navigation"
              className="hidden md:flex min-w-0 items-center gap-0.5 overflow-x-auto text-xs font-semibold no-scrollbar lg:gap-1"
            >
              <Link
                to="/"
                className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground [&.active]:bg-slate-900 [&.active]:text-white dark:[&.active]:bg-[#d6a928] dark:[&.active]:text-slate-950 font-bold"
              >
                {t("nav.home", { defaultValue: "Home" })}
              </Link>
              <Link
                to="/feed"
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground font-bold",
                  theme.key === "feed-trash"
                    ? "[&.active]:bg-red-600 [&.active]:text-white"
                    : "[&.active]:bg-[#d6a928] [&.active]:text-slate-950",
                )}
              >
                {t("nav.feed", { defaultValue: "Feed" })}
              </Link>
              <Link
                to="/brands"
                className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground [&.active]:bg-[#2563eb] [&.active]:text-white font-bold"
              >
                {t("nav.brandsWeb", { defaultValue: "Brands & Web" })}
              </Link>
              <Link
                to="/discover"
                search={{ tab: "innovations" }}
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground [&.active]:bg-slate-950 [&.active]:text-[#f5d061] dark:[&.active]:bg-[#d6a928] dark:[&.active]:text-slate-950 font-bold"
              >
                <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#d6a928]" />
                <span>{t("nav.innovate", { defaultValue: "Innovate" })}</span>
              </Link>
              <Link
                to="/messages"
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground [&.active]:bg-teal-600 [&.active]:text-white font-bold"
              >
                <PhoneCall className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>{t("nav.callsChat", { defaultValue: "Calls & Chat" })}</span>
              </Link>
              {persona !== "brand_owner" && (
                <Link
                  to="/scan"
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground [&.active]:bg-emerald-600 [&.active]:text-white font-bold"
                >
                  <Scan className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>{t("nav.scan", { defaultValue: "Scan" })}</span>
                </Link>
              )}
              <Link
                to="/awards"
                className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground [&.active]:bg-amber-500 [&.active]:text-slate-950 font-bold"
              >
                {t("nav.awards", { defaultValue: "Awards" })}
              </Link>
              {user && (
                <Link
                  to="/dashboard"
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground [&.active]:bg-slate-900 [&.active]:text-[#f5d061] font-bold"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-[#d6a928]" />
                  <span>
                    {persona === "brand_owner"
                      ? "Brand Suite"
                      : t("nav.dashboard", { defaultValue: "My Hub" })}
                  </span>
                </Link>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {/* DEVELOPER-ONLY USER vs BRAND VIEW SWITCHER (visible sm+ across all tablet/laptop/desktop widths) */}
            {isDeveloper && <DeveloperViewSwitch variant="header" />}

            {/* Top-Corner Compact Language / Country Dropdown + Light/Dark Mode Switcher */}
            <LanguageCornerDropdown />
            <ThemeModeToggle variant="icon" />

            {!loading && user ? (
              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="hidden sm:inline-flex relative h-8 w-8 shrink-0"
                  onClick={() => navigate({ to: "/notifications" })}
                  aria-label={t("social.notifications", { defaultValue: "Notifications" })}
                  title={t("social.notifications", { defaultValue: "Notifications" })}
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifs > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-trash px-1 text-[10px] font-bold text-trash-foreground">
                      {unreadNotifs > 99 ? "99+" : unreadNotifs}
                    </span>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="hidden sm:inline-flex relative h-8 w-8 shrink-0"
                  onClick={() => navigate({ to: "/messages" })}
                  aria-label={t("nav.messages", { defaultValue: "Calls & Messages" })}
                  title={t("nav.messages", { defaultValue: "Calls & Messages" })}
                >
                  <MessageCircle className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-trash px-1 text-[10px] font-bold text-white">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                </Button>
                {persona !== "brand_owner" && (
                  <Button
                    size="sm"
                    aria-label={t("submit.trigger")}
                    className="h-8 w-8 p-0 sm:w-auto sm:px-3 gap-1.5 font-semibold shrink-0"
                    onClick={() => {
                      setPrefilledPost(null);
                      setSubmitDialogOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    <span className="hidden sm:inline">{t("submit.trigger")}</span>
                  </Button>
                )}
                <UserProfile variant="navbar" />
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden sm:inline-flex h-8 shrink-0 whitespace-nowrap px-2.5 text-xs font-semibold"
                  onClick={() => navigate({ to: "/auth" })}
                >
                  {t("nav.signIn", { defaultValue: "Sign in" })}
                </Button>
                <Button
                  size="sm"
                  className="h-8 shrink-0 whitespace-nowrap bg-slate-950 dark:bg-[#d6a928] px-2.5 text-xs font-bold text-[#d6a928] dark:text-slate-950 hover:bg-slate-900 dark:hover:bg-[#e5b935]"
                  onClick={() => navigate({ to: "/auth", search: { tab: "signup" } })}
                >
                  <span className="sm:hidden">{t("nav.join", { defaultValue: "Join" })}</span>
                  <span className="hidden sm:inline">{t("nav.signUp", { defaultValue: "Sign up" })}</span>
                </Button>
              </div>
            )}

            {/* Mobile Drawer Trigger */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden h-8 w-8 shrink-0 text-foreground"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <LocalCountryLanguageBar />

        {/* Friendly, Inclusive Mobile Navigation & VAS Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-border bg-background/98 backdrop-blur-xl px-3 py-3 shadow-xl max-h-[calc(100dvh-4rem)] overflow-y-auto space-y-3">
            {isDeveloper && (
              <DeveloperViewSwitch
                variant="mobile"
                onAction={() => setMobileMenuOpen(false)}
              />
            )}
            <div>
              <p className="px-1 pb-1.5 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                Explore &amp; Rate
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-foreground hover:bg-secondary [&.active]:border-slate-900 [&.active]:bg-slate-900 [&.active]:text-white dark:[&.active]:bg-[#d6a928] dark:[&.active]:text-slate-950"
                >
                  <Home className="h-4 w-4 shrink-0" />
                  <span>{t("nav.home", { defaultValue: "Home" })}</span>
                </Link>
                <Link
                  to="/feed"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-foreground hover:bg-secondary [&.active]:border-[#d6a928] [&.active]:bg-[#d6a928] [&.active]:text-slate-950"
                >
                  <Flame className="h-4 w-4 shrink-0 text-[#d6a928]" />
                  <span>{t("nav.feed", { defaultValue: "Rate Feed" })}</span>
                </Link>
                <Link
                  to="/brands"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-foreground hover:bg-secondary [&.active]:bg-[#2563eb] [&.active]:text-white"
                >
                  <Building2 className="h-4 w-4 shrink-0 text-[#2563eb]" />
                  <span>{t("nav.brandsWeb", { defaultValue: "Brands & Web" })}</span>
                </Link>
                <Link
                  to="/scan"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-foreground hover:bg-secondary [&.active]:bg-emerald-600 [&.active]:text-white"
                >
                  <Scan className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span>{t("nav.scan", { defaultValue: "Scan & QR" })}</span>
                </Link>
                <Link
                  to="/awards"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-foreground hover:bg-secondary [&.active]:bg-amber-500 [&.active]:text-slate-950"
                >
                  <Trophy className="h-4 w-4 shrink-0 text-amber-500" />
                  <span>{t("nav.awards", { defaultValue: "Rankings" })}</span>
                </Link>
                {user ? (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-foreground hover:bg-secondary [&.active]:bg-slate-900 [&.active]:text-[#f5d061]"
                  >
                    <LayoutDashboard className="h-4 w-4 shrink-0 text-[#d6a928]" />
                    <span>{persona === "brand_owner" ? "Brand Suite" : "My Hub"}</span>
                  </Link>
                ) : (
                  <Link
                    to="/auth"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-foreground hover:bg-secondary"
                  >
                    <User className="h-4 w-4 shrink-0 text-[#d6a928]" />
                    <span>Sign In / Account</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Everyday Value-Added Services (Plain-Language Descriptions) */}
            <div>
              <p className="px-1 pb-1.5 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                Everyday Services · Talk, Pitch &amp; Connect
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                <Link
                  to="/messages"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[48px] items-center justify-between gap-2.5 rounded-xl border border-border bg-card px-3 py-2 hover:bg-secondary"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                      <PhoneCall className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-foreground">
                        Calls &amp; Direct Chat
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        Text, voice &amp; video call friends or brands directly
                      </p>
                    </div>
                  </div>
                  {unread > 0 && (
                    <span className="rounded-full bg-trash px-2 py-0.5 text-[10px] font-black text-white">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                </Link>

                <Link
                  to="/discover"
                  search={{ tab: "innovations" }}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 hover:bg-secondary"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d6a928]/15 text-[#b88914] dark:text-[#f5d061]">
                    <Lightbulb className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-foreground">
                      Pitch Your Inventions &amp; Ideas
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      Present C2B innovations &amp; proposals straight to brands
                    </p>
                  </div>
                </Link>

                <Link
                  to="/discover"
                  search={{ tab: "releases" }}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 hover:bg-secondary"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                    <Compass className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-foreground">
                      New Drops, Events &amp; Collabs
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      Discover brand releases &amp; townhalls near you
                    </p>
                  </div>
                </Link>

                <Link
                  to="/robots"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 hover:bg-secondary"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <Bot className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-foreground">
                      Global Robotics Registry
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      Home Affairs for machines · OEM serials &amp; safety verdicts
                    </p>
                  </div>
                </Link>

                <Link
                  to="/brands"
                  hash="web-authority-index"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 hover:bg-secondary"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400">
                    <Globe2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-foreground">
                      Web &amp; AI Authority Index
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      Global + country ranks for IG, TikTok, X, Google &amp; ChatGPT
                    </p>
                  </div>
                </Link>

                {user && (
                  <Link
                    to="/notifications"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground hover:bg-secondary"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Bell className="h-4 w-4 shrink-0" />
                      <span>Notifications &amp; Alerts</span>
                    </span>
                    {unreadNotifs > 0 && (
                      <span className="rounded-full bg-trash px-1.5 py-0.5 text-[10px] font-black text-white">
                        {unreadNotifs > 99 ? "99+" : unreadNotifs}
                      </span>
                    )}
                  </Link>
                )}
              </div>
            </div>

            {/* Display Theme Preference (Light / Dark / Auto) */}
            <div className="border-t border-border/70 pt-2.5 space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Display Theme
                </span>
                <span className="text-[11px] text-muted-foreground">Light / Dark / Auto</span>
              </div>
              <ThemeModeToggle variant="segmented" />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[40px] flex-1 gap-1.5 text-xs font-bold"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (isAdmin) {
                    navigate({ to: "/admin" });
                  } else if (isBrand) {
                    navigate({ to: "/dashboard" });
                  } else {
                    navigate({ to: "/scan" });
                  }
                }}
              >
                <Shield className="h-3.5 w-3.5 text-[#d6a928]" />
                <span>Safety &amp; Brand Shield</span>
              </Button>

              {user && persona !== "brand_owner" && (
                <Button
                  type="button"
                  size="sm"
                  className="min-h-[40px] flex-1 gap-1.5 bg-[#d6a928] text-xs font-black text-slate-950 hover:bg-[#e5b935]"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPrefilledPost(null);
                    setSubmitDialogOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("submit.trigger")}</span>
                </Button>
              )}

            </div>

            <PWAInstallButton variant="menu" />
          </div>
        )}

      {/* Real-Time Incoming Brand-to-User / User-to-User Call Alert Banner */}
      {incomingCall && (
        <div className="bg-emerald-950 text-white border-b border-emerald-500/40 px-4 py-2.5 shadow-lg">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-slate-950 animate-bounce">
                <PhoneIncoming className="h-4 w-4" />
              </span>
              <div>
                <p className="font-display font-extrabold">
                  Incoming {incomingCall.mode === "voice_call" ? "Voice Call" : "Video Call"} from{" "}
                  <span className="text-[#f5d061]">{incomingCall.callerName}</span>
                </p>
                <p className="text-[11px] text-emerald-200">
                  {incomingCall.callDirection === "brand_to_user" ? (
                    <>
                      Brand Owner reaching out on <span translate="no" className="notranslate">SOT</span> regarding{" "}
                      <span translate="no" className="notranslate">{incomingCall.brandName}</span> ({incomingCall.topic})
                    </>
                  ) : (
                    `Direct SOT User-to-User Call · Room: ${incomingCall.roomChannel}`
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={() => {
                  broadcastCallStatus({
                    callId: incomingCall.callId,
                    roomChannel: incomingCall.roomChannel,
                    senderId: user?.id || "recipient",
                    type: "answered",
                  });
                  setMessengerCallSession({
                    roomChannel: incomingCall.roomChannel,
                    partnerId: incomingCall.callerId,
                    partnerName: incomingCall.callerName,
                    isBrandCall: incomingCall.callDirection === "brand_to_user" || incomingCall.callDirection === "user_to_brand",
                    isIncoming: true,
                    brandName: incomingCall.brandName,
                    mode: incomingCall.mode === "video_call" ? "video" : "voice",
                    callDirection: incomingCall.callDirection,
                  });
                  setIncomingCall(null);
                  setMessengerCallOpen(true);
                }}
                className="h-8 gap-1.5 bg-emerald-500 text-slate-950 hover:bg-emerald-400 font-extrabold text-xs"
              >
                <PhoneIncoming className="h-3.5 w-3.5" /> Answer Private Call
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  broadcastCallStatus({
                    callId: incomingCall.callId,
                    roomChannel: incomingCall.roomChannel,
                    senderId: user?.id || "recipient",
                    type: "call-declined",
                    reason: `${user?.email?.split("@")[0] || "Recipient"} declined the call.`,
                  });
                  setIncomingCall(null);
                }}
                className="h-8 gap-1 border-white/30 bg-transparent text-white hover:bg-white/10 text-xs"
              >
                <PhoneOff className="h-3.5 w-3.5" /> Decline
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Global Product Scanner Modal (Lazy-loaded on demand) */}
      {scannerOpen && (
        <Suspense fallback={null}>
          <ProductScannerModal
            open={scannerOpen}
            onOpenChange={setScannerOpen}
            onApplyToPost={handleApplyFromScanner}
          />
        </Suspense>
      )}

      {/* Messenger-Style Private 1-on-1 Call Window (Lazy-loaded on demand) */}
      {messengerCallOpen && (
        <Suspense fallback={null}>
          <MessengerPrivateCallModal
            open={messengerCallOpen}
            onOpenChange={setMessengerCallOpen}
            session={messengerCallSession}
            onCallEnded={() => setMessengerCallSession(null)}
          />
        </Suspense>
      )}

      {/* Global Voice / Video Call & Live Situation Broadcast Modal (Lazy-loaded on demand) */}
      {liveStudioOpen && (
        <Suspense fallback={null}>
          <LiveBroadcastModal
            open={liveStudioOpen}
            onOpenChange={setLiveStudioOpen}
            brandName={activeCallPartner || "Direct User / Brand Call"}
            defaultMode={activeCallMode}
            customRoomChannel={activeCallRoom}
            callDirection={isBrand ? "brand_to_user" : "user_to_user"}
          />
        </Suspense>
      )}

      {/* Submit Dialog (Lazy-loaded when opened directly or via scanner) */}
      {submitDialogOpen && (
        <Suspense fallback={null}>
          <SubmitDialog
            open={submitDialogOpen}
            onOpenChange={(nextOpen) => {
              setSubmitDialogOpen(nextOpen);
              if (!nextOpen) setPrefilledPost(null);
            }}
            defaultBrandId={prefilledPost?.matchedBrandId}
            initialValues={
              prefilledPost
                ? {
                    title: `${prefilledPost.brandName} ${prefilledPost.productName || ""}`.trim(),
                    description: `Brand: ${prefilledPost.brandName} | Corporate Owner: ${prefilledPost.brandOwner}\n${prefilledPost.scanResult.brandInfo.parentCompanyContext}\n[Forensic Authenticity Score: ${prefilledPost.scanResult.authenticity.score}% - ${prefilledPost.scanResult.authenticity.badgeLabel}]`,
                    category: prefilledPost.category,
                    file: prefilledPost.file || null,
                    aiScanResult: prefilledPost.scanResult,
                  }
                : undefined
            }
            onPosted={onPosted}
          />
        </Suspense>
      )}
    </header>
    </>
  );
}
