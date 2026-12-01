import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Coins, Globe2, Recycle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useCountry } from "@/hooks/useCountry";
import type { Brand } from "@/lib/brands";
import { countryFlag, countryName } from "@/lib/geo";
import { voteOnInspectedSite } from "@/lib/site-rater";
import {
  buildShareableRankCardCopy,
  buildWebAuthorityLeaderboard,
  type WebAuthorityEntry,
  type WebPlatformCategory,
} from "@/lib/web-authority";
import { playCoinSpinSound, playTrashSound } from "@/lib/verdict-sounds";
import { cn } from "@/lib/utils";

const CATEGORIES: WebPlatformCategory[] = [
  "All",
  "Social Media",
  "Search Engines",
  "AI Platforms",
  "Media & Commerce",
];

const COUNTRY_FILTERS = ["ZA", "US", "GB", "NG", "KE", "BR", "IN", "DE"];

export function WebAuthorityLeaderboard({
  brands,
  limitRows = 10,
}: {
  brands: Brand[];
  limitRows?: number;
}) {
  const { user } = useAuth();
  const visitorCountry = useCountry();
  const [mounted, setMounted] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<string>("ZA");
  const [categoryFilter, setCategoryFilter] = useState<WebPlatformCategory>("All");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setMounted(true);
    if (visitorCountry) {
      setSelectedCountry(visitorCountry.toUpperCase());
    }
  }, [visitorCountry]);

  const entries = useMemo(() => {
    void tick;
    const all = buildWebAuthorityLeaderboard(brands, selectedCountry, mounted);
    return categoryFilter === "All"
      ? all
      : all.filter((e) => e.category === categoryFilter);
  }, [brands, selectedCountry, categoryFilter, tick, mounted]);

  const visible = entries.slice(0, limitRows);

  const handleQuickVote = async (entry: WebAuthorityEntry, verdict: "stash" | "trash") => {
    const matchedBrand = brands.find((b) => b.id === entry.id || b.slug === entry.slug);
    const targetBrand: Brand = matchedBrand || {
      id: entry.id,
      owner_id: "system",
      name: entry.name,
      slug: entry.slug,
      description: `${entry.name} (${entry.domain})`,
      logo_url: null,
      website: `https://${entry.domain}`,
      category: entry.category,
      country: entry.originCountry,
      verified: true,
      trust_score: entry.trustBaseline,
      created_at: new Date().toISOString(),
      signedLogoUrl: null,
    };

    try {
      await voteOnInspectedSite({
        brand: targetBrand,
        verdict,
        countryCode: selectedCountry,
        userId: user?.id,
      });
      if (verdict === "stash") playCoinSpinSound();
      else playTrashSound();
      setTick((v) => v + 1);
      toast.success(
        `${verdict === "stash" ? "Stashed" : "Trashed"} ${entry.name} for ${countryName(selectedCountry) || selectedCountry}.`,
      );
    } catch {
      toast.error("Could not record rating.");
    }
  };

  const handleShareEntry = async (entry: WebAuthorityEntry) => {
    const text = buildShareableRankCardCopy({
      siteName: entry.name,
      domain: entry.domain,
      globalRank: entry.globalRank,
      localRank: entry.countryRank,
      countryLabel: countryName(selectedCountry) || selectedCountry,
      trustScore: entry.trustBaseline,
      authorityScore: entry.authorityScore,
      platformType: entry.category,
    });
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: `${entry.name} — SOrT Web Authority Rank`,
          text,
        });
        return;
      }
      await navigator.clipboard?.writeText(text);
      toast.success(`Copied ${entry.name} rank card for IG, TikTok & WhatsApp!`);
    } catch {
      /* user cancelled native share */
    }
  };

  return (
    <section
      id="web-authority-index"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-[#b88914] dark:text-[#f5d061] flex items-center gap-1.5">
            <Globe2 className="h-3.5 w-3.5" />
            SOrT Web Authority Index · Closing the Alexa.com Gap
          </p>
          <h3 className="mt-0.5 font-display text-lg sm:text-xl font-black text-foreground">
            Social Media, Search Engines &amp; AI Platforms Leaderboard
          </h3>
          <p className="text-xs text-muted-foreground">
            Combines Web Reach &amp; Traffic Tier (40%) · Citizen Trust Sentiment (40%) · Brand Accountability (20%).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="sr-only" htmlFor="web-auth-country">
            Select country leaderboard
          </label>
          <select
            id="web-auth-country"
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
            className="h-9 rounded-xl border border-border bg-background px-2.5 text-xs font-bold text-foreground outline-none"
          >
            {Array.from(new Set([selectedCountry, ...COUNTRY_FILTERS])).map((code) => (
              <option key={code} value={code}>
                {countryFlag(code)} {countryName(code) || code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={cn(
              "min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-bold transition cursor-pointer",
              categoryFilter === cat
                ? "border-slate-950 bg-slate-950 text-[#f5d061] dark:border-[#d6a928] dark:bg-[#d6a928] dark:text-slate-950"
                : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground",
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Ranked Leaderboard Rows */}
      <div className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">
        {visible.map((entry) => (
          <div
            key={entry.domain}
            className="flex flex-col gap-3 bg-card px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-secondary/70 px-1.5 py-1 text-center font-mono tabular-nums">
                <span className="text-xs font-black text-foreground">#{entry.globalRank}</span>
                <span className="text-[10px] text-muted-foreground">
                  {countryFlag(selectedCountry)} #{entry.countryRank}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    to="/brands/$slug"
                    params={{ slug: entry.slug }}
                    translate="no"
                    className="notranslate truncate font-display text-sm font-black text-foreground hover:underline"
                  >
                    {entry.name}
                  </Link>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    · {entry.domain}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {entry.category} · {entry.dailyReachLabel} ·{" "}
                  <strong className="font-mono text-foreground tabular-nums">
                    Authority {entry.authorityScore}/100
                  </strong>{" "}
                  ·{" "}
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {entry.trustBaseline}% Trust
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="sm"
                onClick={() => void handleQuickVote(entry, "stash")}
                className={cn(
                  "min-h-[34px] gap-1 px-2.5 text-xs font-black",
                  entry.myVerdict === "stash"
                    ? "bg-[#d6a928] text-slate-950 ring-2 ring-[#d6a928]/40"
                    : "bg-[#d6a928]/90 text-slate-950 hover:bg-[#e5b935]",
                )}
              >
                <Coins className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">{entry.stashCount}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleQuickVote(entry, "trash")}
                className={cn(
                  "min-h-[34px] gap-1 px-2.5 text-xs font-black border-rose-500/40 text-rose-600 dark:text-rose-400",
                  entry.myVerdict === "trash" && "bg-rose-600 text-white dark:text-white",
                )}
              >
                <Recycle className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">{entry.trashCount}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={`Share ${entry.name} rank card`}
                onClick={() => void handleShareEntry(entry)}
                className="min-h-[34px] px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <Share2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
