import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Coins,
  Globe2,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Recycle,
  Search,
  Share2,
  Sparkles,
  Trophy,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";
import { WebAuthorityLeaderboard } from "@/components/WebAuthorityLeaderboard";
import { useAuth } from "@/hooks/useAuth";
import { useCountry } from "@/hooks/useCountry";
import { countryFlag, countryName } from "@/lib/geo";
import {
  computeLocalizedSiteRanking,
  inspectAndAutoIndexWebsite,
  voteOnInspectedSite,
  type InspectedBrandResult,
} from "@/lib/site-rater";
import { buildShareableRankCardCopy, computeWebAuthorityScore } from "@/lib/web-authority";
import type { Brand } from "@/lib/brands";
import { playCoinSpinSound, playTrashSound } from "@/lib/verdict-sounds";
import { cn } from "@/lib/utils";

const QUICK_PLATFORM_EXAMPLES = [
  { label: "Facebook", url: "facebook.com", kind: "Social" },
  { label: "Instagram", url: "instagram.com", kind: "Social" },
  { label: "TikTok", url: "tiktok.com", kind: "Social" },
  { label: "X", url: "x.com", kind: "Social" },
  { label: "LinkedIn", url: "linkedin.com", kind: "Social" },
  { label: "ChatGPT", url: "chatgpt.com", kind: "AI" },
  { label: "Gemini", url: "gemini.google.com", kind: "AI" },
  { label: "Claude", url: "claude.ai", kind: "AI" },
  { label: "Google", url: "google.com", kind: "Search" },
  { label: "DuckDuckGo", url: "duckduckgo.com", kind: "Search" },
];

export function WebsiteUrlRanker({
  brands,
  compact = false,
}: {
  brands: Brand[];
  compact?: boolean;
}) {
  const { user } = useAuth();
  const visitorCountry = useCountry();
  const queryClient = useQueryClient();
  const activeCountry = (visitorCountry || "ZA").toUpperCase();

  const [urlInput, setUrlInput] = useState("");
  const [inspecting, setInspecting] = useState(false);
  const [result, setResult] = useState<InspectedBrandResult | null>(null);
  const [voting, setVoting] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(!compact);
  const [, setTick] = useState(0);

  const handleInspect = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) {
      toast.error("Paste any website URL or platform address first (e.g. chatgpt.com).");
      return;
    }
    if (overrideUrl) setUrlInput(overrideUrl);

    setInspecting(true);
    try {
      const inspected = await inspectAndAutoIndexWebsite({
        rawUrlOrName: target,
        countryCode: activeCountry,
        userId: user?.id,
      });
      setResult(inspected);
      await queryClient.invalidateQueries({ queryKey: ["brands"] });
      await queryClient.invalidateQueries({ queryKey: ["local-brands"] });
      toast.success(
        inspected.newlyIndexed
          ? `Crawled & indexed ${inspected.brand.name} — ready to rate and rank internationally.`
          : `Loaded ${inspected.brand.name} with live website verification.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not crawl that web address.");
    } finally {
      setInspecting(false);
    }
  };

  const handleVote = async (verdict: "stash" | "trash") => {
    if (!result) return;
    setVoting(true);
    try {
      await voteOnInspectedSite({
        brand: result.brand,
        verdict,
        countryCode: activeCountry,
        userId: user?.id,
      });
      if (verdict === "stash") {
        playCoinSpinSound();
      } else {
        playTrashSound();
      }
      setTick((v) => v + 1);
      await queryClient.invalidateQueries({ queryKey: ["brands"] });
      toast.success(
        verdict === "stash"
          ? `Stashed ${result.brand.name} — Global & ${countryName(activeCountry)} ranks updated.`
          : `Trashed ${result.brand.name} — public accountability score updated.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit verdict.");
    } finally {
      setVoting(false);
    }
  };

  const ranking = result
    ? computeLocalizedSiteRanking(
        result.brand,
        brands.some((b) => b.id === result.brand.id || b.slug === result.brand.slug)
          ? brands
          : [result.brand, ...brands],
        activeCountry,
      )
    : null;

  const authorityScore =
    result && ranking
      ? computeWebAuthorityScore({
          reach: result.inspection.webReachScore || 70,
          trust: ranking.trustScore,
          accountability: result.brand.claimStatus === "claimed" ? 88 : result.inspection.securityScore || 75,
        })
      : null;

  const handleShareVerdict = async () => {
    if (!result || !ranking) return;
    const text = buildShareableRankCardCopy({
      siteName: result.brand.name,
      domain: result.inspection.hostname,
      globalRank: ranking.globalRank,
      localRank: ranking.localRank,
      countryLabel: ranking.countryLabel,
      trustScore: ranking.trustScore,
      authorityScore: authorityScore ?? undefined,
      platformType: result.inspection.platformType,
    });
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: `${result.brand.name} — SOrT Web Authority Verdict`,
          text,
        });
        return;
      }
      await navigator.clipboard?.writeText(text);
      toast.success("Copied shareable SOrT Rank Card for IG Stories, TikTok & WhatsApp!");
    } catch {
      /* ignore native share cancel */
    }
  };

  return (
    <section
      aria-label="Rate and rank any website, AI platform, search engine or social network"
      className={cn(
        "rounded-2xl sm:rounded-3xl border border-border bg-card text-card-foreground shadow-sm space-y-4",
        compact ? "p-4 sm:p-5" : "p-4 sm:p-7",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.15em] text-[#b88914] dark:text-[#f5d061]">
            <Globe2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              Universal Link Rater &amp; Web Authority · {countryFlag(activeCountry)}{" "}
              {countryName(activeCountry) || activeCountry}
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg sm:text-2xl font-black text-foreground">
            Paste Any Link to Rate &amp; Rank Websites, Social Media, Search &amp; AI
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Paste any web address and SOrT crawls it live, adds it if missing, and ranks it globally and in your country — replacing legacy Alexa.com ranks with real citizen trust.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowLeaderboard((v) => !v)}
            className="min-h-[38px] gap-1.5 text-xs font-bold whitespace-nowrap"
          >
            {showLeaderboard ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{showLeaderboard ? "Hide Web Rankings" : "Social, Search & AI Index"}</span>
          </Button>
          <Link
            to="/brands"
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 py-1.5 text-xs font-bold text-foreground hover:bg-secondary whitespace-nowrap"
          >
            <span>Full Directory</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* URL Paste Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleInspect();
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label className="flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-input bg-background px-3 focus-within:border-[#d6a928] focus-within:ring-2 focus-within:ring-[#d6a928]/20">
          <Link2 className="h-4 w-4 shrink-0 text-[#d6a928]" />
          <span className="sr-only">Paste website URL or platform domain</span>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Paste link or domain (e.g. https://chatgpt.com, tiktok.com, google.com)..."
            className="min-w-0 flex-1 bg-transparent text-base sm:text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
        <Button
          type="submit"
          disabled={inspecting}
          className="min-h-[44px] shrink-0 gap-1.5 bg-[#d6a928] px-5 text-xs sm:text-sm font-black text-slate-950 hover:bg-[#e5b935]"
        >
          {inspecting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Crawling Site...</span>
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              <span>Crawl &amp; Rate Site</span>
            </>
          )}
        </Button>
      </form>

      {/* Quick-Test Digital Platform Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <span className="shrink-0 text-[11px] font-bold text-muted-foreground mr-1">
          Popular daily sites:
        </span>
        {QUICK_PLATFORM_EXAMPLES.map((item) => (
          <button
            key={item.url}
            type="button"
            disabled={inspecting}
            onClick={() => void handleInspect(item.url)}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-border bg-secondary/50 px-2.5 py-1 text-[11px] font-bold text-foreground transition-colors hover:border-[#d6a928] hover:bg-secondary cursor-pointer whitespace-nowrap"
          >
            {item.kind === "AI" ? (
              <Bot className="h-3 w-3 text-violet-500" />
            ) : item.kind === "Search" ? (
              <Search className="h-3 w-3 text-blue-500" />
            ) : (
              <MessageSquare className="h-3 w-3 text-sky-500" />
            )}
            <span translate="no" className="notranslate">{item.label}</span>
          </button>
        ))}
      </div>

      {/* Live Crawled Result + Localized International Ranking Card */}
      {result && ranking && (
        <div className="rounded-2xl border border-[#d6a928]/50 bg-secondary/30 p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <BrandLogo
                name={result.brand.name}
                url={result.inspection.faviconUrl || result.brand.signedLogoUrl}
                className="size-12 sm:size-14 shrink-0 rounded-2xl"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 translate="no" className="notranslate font-display text-base sm:text-lg font-black text-foreground">
                    {result.brand.name}
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-md border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[10px] font-extrabold text-blue-700 dark:text-blue-300">
                    {result.inspection.platformType}
                  </span>
                  {result.newlyIndexed && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      <Sparkles className="h-3 w-3" /> Newly Crawled &amp; Indexed
                    </span>
                  )}
                </div>

                <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                  {result.inspection.hostname}
                  {result.inspection.httpsEnforced ? " · HTTPS Secure" : ""}
                  {result.inspection.responseTimeMs ? ` · ${result.inspection.responseTimeMs}ms (${result.inspection.latencyGrade})` : ""}
                </p>

                <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">
                  {result.inspection.description}
                </p>
              </div>
            </div>

            {/* Instant Stash / Trash + Share Rank Card Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                disabled={voting}
                onClick={() => void handleVote("stash")}
                className={cn(
                  "min-h-[42px] flex-1 sm:flex-initial gap-1.5 font-black text-xs",
                  ranking.myVerdict === "stash"
                    ? "bg-[#d6a928] text-slate-950 ring-2 ring-[#d6a928]/40"
                    : "bg-[#d6a928]/90 text-slate-950 hover:bg-[#e5b935]",
                )}
              >
                <Coins className="h-4 w-4" />
                <span>Stash ({ranking.stashCount})</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={voting}
                onClick={() => void handleVote("trash")}
                className={cn(
                  "min-h-[42px] flex-1 sm:flex-initial gap-1.5 font-black text-xs border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10",
                  ranking.myVerdict === "trash" && "bg-rose-600 text-white hover:bg-rose-700 dark:text-white",
                )}
              >
                <Recycle className="h-4 w-4" />
                <span>Trash ({ranking.trashCount})</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleShareVerdict()}
                className="min-h-[42px] gap-1.5 text-xs font-bold"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share Rank Card</span>
              </Button>
              <Button asChild variant="outline" size="sm" className="min-h-[42px] text-xs font-bold">
                <Link to="/brands/$slug" params={{ slug: result.brand.slug }}>
                  Open Hub →
                </Link>
              </Button>
            </div>
          </div>

          {/* 3-Signal SOrT Web Authority + Localized Rank Strip */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5 border-t border-border/70 pt-3">
            <div className="rounded-xl border border-border bg-card p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                SOrT Web Authority
              </p>
              <p className="mt-0.5 font-mono text-base font-black text-[#b88914] dark:text-[#f5d061] tabular-nums">
                {authorityScore ?? 75} / 100
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                International Rank
              </p>
              <p className="mt-0.5 font-mono text-base font-black text-foreground tabular-nums">
                #{ranking.globalRank}{" "}
                <span className="text-[11px] font-normal text-muted-foreground">
                  / {ranking.globalTotal}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {countryFlag(ranking.countryCode)} {ranking.countryLabel} Rank
              </p>
              <p className="mt-0.5 font-mono text-base font-black text-[#b88914] dark:text-[#f5d061] tabular-nums">
                #{ranking.localRank}{" "}
                <span className="text-[11px] font-normal text-muted-foreground">
                  / {ranking.localTotal}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Category Standing
              </p>
              <p className="mt-0.5 font-mono text-base font-black text-foreground tabular-nums">
                <Trophy className="mr-1 inline h-3.5 w-3.5 text-[#d6a928]" />#
                {ranking.categoryRank}{" "}
                <span className="text-[11px] font-normal text-muted-foreground">
                  / {ranking.categoryTotal}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-2.5 col-span-2 sm:col-span-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Citizen Trust &amp; Security
              </p>
              <p className="mt-0.5 flex items-center gap-1 font-mono text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {result.inspection.httpsEnforced ? (
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{ranking.trustScore}% Trust</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Expandable Alexa Replacement Leaderboard */}
      {showLeaderboard && (
        <div className="pt-1">
          <WebAuthorityLeaderboard brands={brands} limitRows={compact ? 6 : 14} />
        </div>
      )}
    </section>
  );
}
