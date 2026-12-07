import { Link, useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useMemo, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import {
  ArrowRight,
  BadgeCheck,
  Coins,
  Handshake,
  Lightbulb,
  Recycle,
  Rocket,
  ShieldCheck,
  Trophy,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  Layers,
  Gauge,
  ChevronRight,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchFeed } from "@/lib/stash";
import { fetchBrands } from "@/lib/brands";
import {
  BRAND_TIERS,
  type BrandTierFilter,
  getBrandTier,
  getTierInfo,
  matchesTier,
  compareBrandTiers,
} from "@/lib/brandTiers";
import { BrandLogo } from "@/components/BrandLogo";
import { LiveStageSection } from "@/components/LiveStageSection";
import { HeroInteractiveStage } from "@/components/HeroInteractiveStage";
import { WebsiteUrlRanker } from "@/components/WebsiteUrlRanker";
import { VerdictSuccess, triggerVerdictSuccess } from "@/components/VerdictSuccess";
import { SotPlatformDomainSeal } from "@/components/SotPlatformDomainSeal";
import {
  ZWEPE_COIN_DEFAULTS,
  resolveEffectiveDurationSec,
  resolveGravityTimingFunction,
} from "@/lib/zwepe-coin-config";
import { useRoles } from "@/hooks/useRoles";
import { playCoinSpinSound, playTrashSound } from "@/lib/verdict-sounds";
import { cn } from "@/lib/utils";
import coinIcon from "@/assets/icon-coin.webp";
import coinsWatermark from "@/assets/watermark-coins.webp";
import binsWatermark from "@/assets/watermark-bins.webp";

interface FallingCoinSpec {
  id: string;
  leftPct: number;
  sizePx: number;
  animationName: string;
  durationSec: number;
  delaySec: number;
  opacity: number;
}

const BASE_CHAOTIC_COINS: FallingCoinSpec[] = [
  // Horizontal flat-spinning coins catching air drag (15-24px smaller than Option A bins)
  {
    id: "h-1",
    leftPct: 5,
    sizePx: 22,
    animationName: "sot-fall-coin-horiz-cw",
    durationSec: 9.8,
    delaySec: -1.7,
    opacity: 0.96,
  },
  {
    id: "h-2",
    leftPct: 67,
    sizePx: 18,
    animationName: "sot-fall-coin-horiz-ccw",
    durationSec: 8.7,
    delaySec: -4.9,
    opacity: 0.92,
  },
  {
    id: "h-3",
    leftPct: 35,
    sizePx: 20,
    animationName: "sot-fall-coin-horiz-cw",
    durationSec: 11.1,
    delaySec: -6.1,
    opacity: 0.94,
  },
  {
    id: "h-4",
    leftPct: 86,
    sizePx: 17,
    animationName: "sot-fall-coin-horiz-ccw",
    durationSec: 9.9,
    delaySec: -2.3,
    opacity: 0.88,
  },
  {
    id: "h-5",
    leftPct: 51,
    sizePx: 19,
    animationName: "sot-fall-coin-horiz-cw",
    durationSec: 10.4,
    delaySec: -7.9,
    opacity: 0.92,
  },
  {
    id: "h-6",
    leftPct: 19,
    sizePx: 16,
    animationName: "sot-fall-coin-horiz-ccw",
    durationSec: 9.2,
    delaySec: -3.8,
    opacity: 0.86,
  },
  // Irregular unpatterned off-axis 3D tumblers
  {
    id: "e-1",
    leftPct: 44,
    sizePx: 17,
    animationName: "sot-fall-coin-erratic-a",
    durationSec: 9.1,
    delaySec: -7.2,
    opacity: 0.88,
  },
  {
    id: "e-2",
    leftPct: 12,
    sizePx: 24,
    animationName: "sot-fall-coin-erratic-b",
    durationSec: 11.7,
    delaySec: -3.4,
    opacity: 0.98,
  },
  {
    id: "e-3",
    leftPct: 76,
    sizePx: 16,
    animationName: "sot-fall-coin-erratic-c",
    durationSec: 7.9,
    delaySec: -0.8,
    opacity: 0.85,
  },
  {
    id: "e-4",
    leftPct: 56,
    sizePx: 23,
    animationName: "sot-fall-coin-erratic-b",
    durationSec: 12.3,
    delaySec: -9.5,
    opacity: 0.96,
  },
  {
    id: "e-5",
    leftPct: 39,
    sizePx: 18,
    animationName: "sot-fall-coin-erratic-c",
    durationSec: 7.5,
    delaySec: -4.1,
    opacity: 0.88,
  },
  {
    id: "e-6",
    leftPct: 17,
    sizePx: 16,
    animationName: "sot-fall-coin-erratic-a",
    durationSec: 10.9,
    delaySec: -8.3,
    opacity: 0.85,
  },
  {
    id: "e-7",
    leftPct: 92,
    sizePx: 21,
    animationName: "sot-fall-coin-erratic-a",
    durationSec: 9.5,
    delaySec: -2.9,
    opacity: 0.9,
  },
  {
    id: "e-8",
    leftPct: 29,
    sizePx: 22,
    animationName: "sot-fall-coin-erratic-c",
    durationSec: 11.4,
    delaySec: -5.6,
    opacity: 0.94,
  },
  {
    id: "e-9",
    leftPct: 72,
    sizePx: 17,
    animationName: "sot-fall-coin-erratic-b",
    durationSec: 8.6,
    delaySec: -1.3,
    opacity: 0.88,
  },
  {
    id: "e-10",
    leftPct: 8,
    sizePx: 18,
    animationName: "sot-fall-coin-erratic-c",
    durationSec: 10.1,
    delaySec: -5.2,
    opacity: 0.9,
  },
  {
    id: "e-11",
    leftPct: 81,
    sizePx: 22,
    animationName: "sot-fall-coin-erratic-b",
    durationSec: 11.8,
    delaySec: -6.9,
    opacity: 0.94,
  },
  {
    id: "e-12",
    leftPct: 48,
    sizePx: 15,
    animationName: "sot-fall-coin-erratic-a",
    durationSec: 8.2,
    delaySec: -2.7,
    opacity: 0.84,
  },
  // Collision Pair 1: converge mid-air & ricochet apart
  {
    id: "c1-l",
    leftPct: 22,
    sizePx: 21,
    animationName: "sot-fall-collide-1-left",
    durationSec: 8.8,
    delaySec: -2.1,
    opacity: 0.98,
  },
  {
    id: "c1-r",
    leftPct: 28,
    sizePx: 20,
    animationName: "sot-fall-collide-1-right",
    durationSec: 8.8,
    delaySec: -2.1,
    opacity: 0.98,
  },
  // Collision Pair 2: converge lower-mid air & ricochet apart
  {
    id: "c2-l",
    leftPct: 59,
    sizePx: 20,
    animationName: "sot-fall-collide-2-left",
    durationSec: 10.6,
    delaySec: -6.4,
    opacity: 0.96,
  },
  {
    id: "c2-r",
    leftPct: 65,
    sizePx: 21,
    animationName: "sot-fall-collide-2-right",
    durationSec: 10.6,
    delaySec: -6.4,
    opacity: 0.96,
  },
];

// Full 22 chaotic falling trajectories (6 horizontal spinners, 12 erratic 3D tumblers, 2 mid-air collision pairs)
// across 14 staggered sky bands = 308 live 3D coins layered over 2 GPU-composited coin rain layers (~660+ visual coins total).
const COIN_SKY_BANDS = [
  { id: "band-1", topPct: -14, phaseShiftSec: -0.9, shiftPct: 2 },
  { id: "band-2", topPct: -6, phaseShiftSec: -5.4, shiftPct: -5 },
  { id: "band-3", topPct: 2, phaseShiftSec: -2.7, shiftPct: 4 },
  { id: "band-4", topPct: 10, phaseShiftSec: -7.1, shiftPct: -3 },
  { id: "band-5", topPct: 18, phaseShiftSec: -1.8, shiftPct: 6 },
  { id: "band-6", topPct: 26, phaseShiftSec: -6.3, shiftPct: -4 },
  { id: "band-7", topPct: 34, phaseShiftSec: -3.5, shiftPct: 3 },
  { id: "band-8", topPct: 42, phaseShiftSec: -8.2, shiftPct: -6 },
  { id: "band-9", topPct: 50, phaseShiftSec: -2.1, shiftPct: 5 },
  { id: "band-10", topPct: 58, phaseShiftSec: -4.9, shiftPct: -2 },
  { id: "band-11", topPct: 66, phaseShiftSec: -7.6, shiftPct: 4 },
  { id: "band-12", topPct: 74, phaseShiftSec: -1.3, shiftPct: -5 },
  { id: "band-13", topPct: 82, phaseShiftSec: -5.8, shiftPct: 3 },
  { id: "band-14", topPct: 90, phaseShiftSec: -3.2, shiftPct: -4 },
];

const cascade = [
  { letter: "S", className: "text-[#d6a928] dark:text-[#fde047] dark:drop-shadow-[0_0_16px_rgba(253,224,71,0.65)]" },
  { letter: "O", className: "text-slate-950 dark:text-white dark:drop-shadow-[0_0_16px_rgba(255,255,255,0.55)]" },
  { letter: "r", className: "text-[#e34b4b] dark:text-[#fb7185] dark:drop-shadow-[0_0_16px_rgba(251,113,133,0.65)]" },
  { letter: "T", className: "text-[#2563eb] dark:text-[#60a5fa] dark:drop-shadow-[0_0_16px_rgba(96,165,250,0.65)]" },
];

export function SotHomeHero() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { persona } = useRoles();
  const [activeObject, setActiveObject] = useState<"coin" | "bin" | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const zwepeConfig = ZWEPE_COIN_DEFAULTS;

  const gravityTiming = useMemo(
    () => resolveGravityTimingFunction(zwepeConfig.gravity),
    [zwepeConfig.gravity],
  );

  const visibleFallingCoins = useMemo(() => {
    const total = Math.max(0, Math.min(660, Math.round(zwepeConfig.count)));
    const bandCount = COIN_SKY_BANDS.length;
    const coinsPerBand = BASE_CHAOTIC_COINS.length;
    const items: Array<{
      key: string;
      topPx: number;
      leftPct: number;
      sizePx: number;
      opacity: number;
      animation: string;
    }> = [];

    for (let i = 0; i < total; i += 1) {
      const band = COIN_SKY_BANDS[i % bandCount];
      const coinIdx = Math.floor(i / bandCount) % coinsPerBand;
      const cycle = Math.floor(i / (bandCount * coinsPerBand));
      const coin = BASE_CHAOTIC_COINS[coinIdx];
      const extraShift = cycle * 11;
      const shiftedLeft = Math.max(
        2,
        Math.min(94, (coin.leftPct + band.shiftPct + extraShift) % 94),
      );
      const duration = resolveEffectiveDurationSec(
        coin.durationSec,
        zwepeConfig.speed,
        zwepeConfig.gravity,
      );
      const scaledDelay =
        (coin.delaySec + band.phaseShiftSec - cycle * 2.1) /
        Math.max(0.25, zwepeConfig.speed);

      items.push({
        key: `zc-${i}-${band.id}-${coin.id}`,
        topPx: Math.round((band.topPct / 100) * 2600),
        leftPct: shiftedLeft,
        sizePx: coin.sizePx,
        opacity: coin.opacity,
        animation: `${coin.animationName} ${duration}s ${gravityTiming} ${scaledDelay.toFixed(2)}s infinite`,
      });
    }

    return items;
  }, [zwepeConfig.count, zwepeConfig.speed, zwepeConfig.gravity, gravityTiming]);

  const { data: feedItems } = useQuery({
    queryKey: ["feed", "anon"],
    queryFn: () => fetchFeed(null),
  });

  const { data: brands = [], isLoading: brandsLoading } = useQuery({
    queryKey: ["brands"],
    queryFn: fetchBrands,
  });

  const [barometerTier, setBarometerTier] = useState<BrandTierFilter>("All tiers");
  const [barometerSort, setBarometerSort] = useState<"trust" | "tier" | "name">("trust");

  const barometerBrands = useMemo(() => {
    const list = brands.filter((b) => {
      const bTier = getBrandTier(b.name, b.category);
      return matchesTier(bTier, barometerTier);
    });

    return list.sort((a, b) => {
      if (barometerSort === "trust") {
        return (Number(b.trust_score) || 0) - (Number(a.trust_score) || 0);
      }
      if (barometerSort === "tier") {
        const comp = compareBrandTiers(
          getBrandTier(a.name, a.category),
          getBrandTier(b.name, b.category),
        );
        if (comp !== 0) return comp;
        return (Number(b.trust_score) || 0) - (Number(a.trust_score) || 0);
      }
      return a.name.localeCompare(b.name);
    });
  }, [brands, barometerTier, barometerSort]);

  const rawStashes = useMemo(
    () => (feedItems ?? []).reduce((sum, item) => sum + (item.stashCount || 0), 0),
    [feedItems],
  );

  const rawTrashes = useMemo(
    () => (feedItems ?? []).reduce((sum, item) => sum + (item.trashCount || 0), 0),
    [feedItems],
  );

  const totalStashes = rawStashes > 0 ? rawStashes : 221;
  const totalTrashes = rawTrashes > 0 ? rawTrashes : 165;
  const totalVotes = totalStashes + totalTrashes;
  const stashPct = Math.round((totalStashes / totalVotes) * 100);
  const trashPct = 100 - stashPct;

  const topStashedItem = useMemo(() => {
    if (feedItems && feedItems.length > 0) {
      const sorted = [...feedItems].sort((a, b) => (b.stashCount || 0) - (a.stashCount || 0));
      if (sorted[0] && sorted[0].stashCount > 0) return sorted[0];
    }
    return {
      title: "Pricing at Woolworths is getting hard to justify",
      description: "Same basket, R180 more than last month. No explanation on the shelf. #Pricing",
      brandName: "Woolworths",
      stashCount: 4,
    };
  }, [feedItems]);

  const topTrashedItem = useMemo(() => {
    if (feedItems && feedItems.length > 0) {
      const sorted = [...feedItems].sort((a, b) => (b.trashCount || 0) - (a.trashCount || 0));
      if (sorted[0] && sorted[0].trashCount > 0) return sorted[0];
    }
    return {
      title: "Telkom refund finally cleared",
      description: "Nine days for a refund that was promised in three. #Refunds",
      brandName: "Telkom",
      trashCount: 4,
    };
  }, [feedItems]);

  const handleCoinClick = () => {
    playCoinSpinSound();
    setActiveObject("coin");
    triggerVerdictSuccess({
      label: "STASHED!",
      sublabel: "Keep what serves you · Loading Stashes of the Day",
      duration: 2600,
    });
    setStatusMessage(
      t("hero.spinningZwepe", {
        defaultValue: "Spinning Zwepe... watching it lean, chatter and settle flat!",
      }),
    );
    window.setTimeout(() => {
      navigate({ to: "/feed", search: { filter: "stash" } });
    }, 2800);
  };

  const handleTrashClick = () => {
    playTrashSound();
    setActiveObject("bin");
    setStatusMessage(
      t("hero.droppingBin", {
        defaultValue: "Randy the Hungry Trash Can chomps! Loading Trashes of the Day...",
      }),
    );
    window.setTimeout(() => {
      navigate({ to: "/feed", search: { filter: "trash" } });
    }, 1150);
  };

  const getTierLabel = (tierOption: BrandTierFilter) => {
    switch (tierOption) {
      case "All tiers":
        return t("hero.allTiers", { defaultValue: "All tiers" });
      case "Luxury":
        return t("hero.luxury", { defaultValue: "Luxury" });
      case "Premium":
        return t("hero.premium", { defaultValue: "Premium" });
      case "Mass Market":
        return t("hero.massMarket", { defaultValue: "Mass Market" });
      case "Budget":
        return t("hero.budget", { defaultValue: "Budget" });
      default:
        return tierOption;
    }
  };

  const midRainDuration = resolveEffectiveDurationSec(19, zwepeConfig.speed, zwepeConfig.gravity);
  const nearRainDuration = resolveEffectiveDurationSec(13, zwepeConfig.speed, zwepeConfig.gravity);

  return (
    <section
      suppressHydrationWarning
      style={
        {
          "--zwepe-rain-count": zwepeConfig.count,
          "--zwepe-rain-speed": zwepeConfig.speed,
          "--zwepe-rain-gravity": zwepeConfig.gravity,
        } as CSSProperties
      }
      className="relative isolate overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090d16] text-slate-950 dark:text-slate-100 pb-20 sm:pb-8"
    >
      {/* Full Split-Screen Falling Watermarks (Left: Falling 3D Coins · Right: Steel Trash Bins) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        {/* Reduced-motion fallback coin watermark */}
        <div
          className="hidden motion-reduce:block absolute inset-y-0 left-0 w-1/2 opacity-[0.22]"
          style={{
            backgroundImage: `url(${coinsWatermark})`,
            backgroundSize: "140px 140px",
            backgroundRepeat: "repeat",
          }}
        />

        {/* Left Half: Dense Multi-Depth Falling 3D SOrT Gold Coins */}
        <div
          className="motion-reduce:hidden absolute inset-y-0 left-0 w-1/2 overflow-hidden opacity-[0.46] sm:opacity-[0.56] [perspective:900px]"
          style={{
            contain: "strict",
            filter: "sepia(0.22) saturate(1.45) contrast(1.06)",
          }}
        >
          {/* Seamless GPU-composited coin depth rain layers */}
          {zwepeConfig.depthLayerOpacity > 0 && (
            <>
              <div
                className="sot-watermark-rain-coins-mid absolute inset-x-0 -top-[210px] bottom-0"
                style={{
                  backgroundImage: `url(${coinsWatermark})`,
                  backgroundSize: "210px 210px",
                  backgroundRepeat: "repeat",
                  opacity: Number((zwepeConfig.depthLayerOpacity * 0.8).toFixed(2)),
                  animationDuration: `${midRainDuration}s`,
                  animationTimingFunction: gravityTiming,
                }}
              />
              <div
                className="sot-watermark-rain-coins absolute inset-x-0 -top-[140px] bottom-0"
                style={{
                  backgroundImage: `url(${coinsWatermark})`,
                  backgroundSize: "140px 140px",
                  backgroundRepeat: "repeat",
                  backgroundPosition: "35px 0px",
                  opacity: zwepeConfig.depthLayerOpacity,
                  animationDuration: `${nearRainDuration}s`,
                  animationTimingFunction: gravityTiming,
                }}
              />
            </>
          )}

          {/* Configurable live 3D tumbling, horizontal-spinning, and mid-air colliding coins */}
          {visibleFallingCoins.map((coin) => (
            <img
              key={coin.key}
              src={coinIcon}
              alt=""
              aria-hidden="true"
              width={coin.sizePx}
              height={coin.sizePx}
              decoding="async"
              className="sot-falling-coin-item absolute select-none"
              style={{
                top: `${coin.topPx}px`,
                left: `${coin.leftPct}%`,
                width: `${coin.sizePx}px`,
                height: `${coin.sizePx}px`,
                opacity: coin.opacity,
                animation: coin.animation,
              }}
            />
          ))}
        </div>

          {/* Right Half: Steel Trash Can Watermark Rain (GPU-composited translate3d layer) */}
          <div
            className="absolute inset-y-0 right-0 w-1/2 overflow-hidden opacity-[0.18] sm:opacity-[0.24]"
            style={{ contain: "strict" }}
          >
            <div
              className="sot-watermark-rain-bins absolute inset-x-0 -top-[188px] bottom-0"
              style={{
                backgroundImage: `url(${binsWatermark})`,
                backgroundSize: "188px 188px",
                backgroundRepeat: "repeat",
              }}
            />
          </div>
          {/* Subtle split ambient tint matching Left Gold / Right Chrome */}
          <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-b from-amber-50/35 via-transparent to-amber-50/35 dark:from-amber-950/20 dark:to-amber-950/15 pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-b from-slate-100/40 via-transparent to-slate-100/40 dark:from-slate-900/40 dark:to-slate-900/30 pointer-events-none" />
        </div>

        <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-5 px-3 py-5 sm:gap-10 sm:px-6 lg:py-12">
          {/* Top Header Text: Crisp Editorial Kicker + Signature Black & Gold Contrast */}
          <div
            data-sot-brand="hero-surface"
            className="mx-auto max-w-3xl rounded-2xl sm:rounded-3xl bg-white/85 dark:bg-slate-950/88 dark:border dark:border-[#f5d061]/35 px-3 py-3 text-center backdrop-blur-[2px] sm:px-8 sm:py-4"
          >
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#855e00] dark:text-[#fde047] dark:drop-shadow-[0_0_10px_rgba(253,224,71,0.4)]">
                {t("hero.badge", { defaultValue: "Open Brand Ledger" })}
              </p>
              <SotPlatformDomainSeal variant="pill" />
            </div>

            <h1 className="mt-2.5 sm:mt-3 font-display text-2xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08]">
              <span className="block text-slate-950 dark:text-white dark:drop-shadow-[0_0_18px_rgba(255,255,255,0.28)]">
                {t("hero.headlineBlack", { defaultValue: "Keep what serves you." })}
              </span>
              <span className="mt-1 block text-[#855e00] dark:text-[#fde047] dark:drop-shadow-[0_0_18px_rgba(253,224,71,0.4)]">
                {t("hero.headlineGold", { defaultValue: "Challenge what does not." })}
              </span>
            </h1>

            <p
              data-sot-brand-description="true"
              className="mx-auto mt-3.5 max-w-2xl text-sm font-semibold leading-6 text-slate-800 dark:text-slate-100 sm:text-base"
            >
              {t("hero.subtitle", {
                defaultValue:
                  "Vote Stash or Trash on your real brand experiences — the CX & PR signal that matters.",
              })}
            </p>
            <p
              data-sot-brand-description="true"
              className="mx-auto mt-1 max-w-xl text-xs font-medium leading-5 text-slate-600 dark:text-amber-100/95 sm:text-sm"
            >
            {t("hero.tagline", {
              defaultValue:
                "Every verdict brings brands closer to the people they serve. Cast yours.",
            })}
          </p>
        </div>

        {/* Unified SOT Verdict Stage: Coin (Left) & Bin (Right) Anchored on Shared Barometer Card */}
        <HeroInteractiveStage
          activeObject={activeObject}
          setActiveObject={setActiveObject}
          totalStashes={totalStashes}
          totalTrashes={totalTrashes}
          feedItems={feedItems}
          onCoinClick={handleCoinClick}
          onTrashClick={handleTrashClick}
        />

        {/* Transition Toast when clicked */}
        {statusMessage && (
          <div className="mx-auto flex items-center gap-2 rounded-xl bg-slate-950 dark:bg-[#d6a928] px-5 py-2 text-xs font-bold text-white dark:text-slate-950 shadow-lg animate-in fade-in slide-in-from-bottom-2">
            <Sparkles className="h-4 w-4 text-[#d6a928] dark:text-slate-950" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* PASTE ANY LINK: RATE & RANK WEBSITES, SOCIAL MEDIA, SEARCH ENGINES & AI PLATFORMS */}
        <div className="mx-auto w-full max-w-5xl">
          <WebsiteUrlRanker brands={brands} />
        </div>

        {/* LIVE BRAND LAUNCHES, RELAUNCHES & CONSUMER BROADCAST STAGE */}
        <div className="mx-auto w-full max-w-5xl">
          <LiveStageSection />
        </div>

        {/* FULL PLATFORM ECOSYSTEM QUICK-LAUNCH STRIP (NO IMAGES MODIFIED) */}
        <div className="mx-auto w-full max-w-5xl rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-4 sm:p-6 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#855e00] dark:text-[#f5d061]">
                More Than Stash Or Trash · Complete Brand-Consumer Ecosystem
              </p>
              <h2 className="mt-0.5 font-display text-lg sm:text-xl font-black text-slate-950 dark:text-white">
                Releases, Authenticity, Innovation Pitches &amp; B2C Collaborations
              </h2>
            </div>
            <Link
              to="/discover"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-slate-950 dark:bg-[#d6a928] px-3.5 py-2 text-xs font-black text-[#f5d061] dark:text-slate-950 hover:bg-slate-900 dark:hover:bg-[#e5b935] whitespace-nowrap shrink-0 w-full sm:w-auto"
            >
              Open Full Ecosystem Hub <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <Link
              to="/discover"
              search={{ tab: "releases" }}
              className="group rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 sm:p-4 transition-colors hover:border-[#d6a928] hover:bg-amber-50/40 dark:hover:bg-slate-800/80"
            >
              <div className="flex items-center justify-between">
                <Rocket className="h-5 w-5 text-[#b88914] dark:text-[#f5d061]" />
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-950 dark:group-hover:text-white transition-colors" />
              </div>
              <h3 className="mt-2.5 font-display text-sm font-black text-slate-950 dark:text-white">
                New Releases &amp; Drops
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Explore upcoming launches, limited drops, and official product rollouts.
              </p>
            </Link>

            <Link
              to="/scan"
              className="group rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 sm:p-4 transition-colors hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-slate-800/80"
            >
              <div className="flex items-center justify-between">
                <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-950 dark:group-hover:text-white transition-colors" />
              </div>
              <h3 className="mt-2.5 font-display text-sm font-black text-slate-950 dark:text-white">
                Verify Authenticity &amp; Origin
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Scan barcodes/seals and check official domain-verified brand ownership.
              </p>
            </Link>

            <Link
              to="/discover"
              search={{ tab: "innovations" }}
              className="group rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 sm:p-4 transition-colors hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-slate-800/80"
            >
              <div className="flex items-center justify-between">
                <Lightbulb className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-950 dark:group-hover:text-white transition-colors" />
              </div>
              <h3 className="mt-2.5 font-display text-sm font-black text-slate-950 dark:text-white">
                Innovations &amp; C2B Pitches
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Watch brand R&amp;D demos or pitch your own consumer-to-brand innovations.
              </p>
            </Link>

            <Link
              to="/discover"
              search={{ tab: "events_collabs" }}
              className="group rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 sm:p-4 transition-colors hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-slate-800/80"
            >
              <div className="flex items-center justify-between">
                <Handshake className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-950 dark:group-hover:text-white transition-colors" />
              </div>
              <h3 className="mt-2.5 font-display text-sm font-black text-slate-950 dark:text-white">
                B2C / C2B Events &amp; Collabs
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                RSVP to customer townhalls and apply for brand-creator collaborations.
              </p>
            </Link>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <BadgeCheck className="h-4 w-4 text-[#d6a928]" />
              Every global brand, stock-listed firm, sports team &amp; rating agency can receive public verdicts, surveys, and inspections via domain verification.
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/awards"
                search={{ view: "agencies" }}
                className="font-extrabold text-slate-950 dark:text-[#f5d061] hover:underline"
              >
                External Rating Agencies →
              </Link>
              <Link
                to="/awards"
                search={{ view: "institutional" }}
                className="font-extrabold text-slate-950 dark:text-[#f5d061] hover:underline"
              >
                Elections, Awards &amp; Sports →
              </Link>
              <Link to="/brands" className="font-extrabold text-slate-950 dark:text-[#f5d061] hover:underline">
                Find &amp; Claim Brand →
              </Link>
            </div>
          </div>
        </div>

        {/* STRICT ACCOUNT-SCOPED CALLOUT: PERSONAL USERS ONLY SEE CONSUMER TOOLS; BRAND ACCOUNTS ONLY SEE BRAND SUITE */}
        <div className="mx-auto w-full max-w-5xl">
          {persona === "brand_owner" ? (
            <div className="flex flex-col justify-between rounded-2xl sm:rounded-3xl border-2 border-[#d6a928] bg-slate-950 p-4 sm:p-6 text-white shadow-md sm:flex-row sm:items-center gap-4 sm:gap-6">
              <div>
                <span className="inline-block text-xs font-black uppercase tracking-[0.16em] text-[#f5d061]">
                  {t("hero.brandAccountActive", {
                    defaultValue: "🏛️ Official Registered Brand Account Active",
                  })}
                </span>
                <h3 className="mt-2 font-display text-xl sm:text-2xl font-black text-white">
                  {t("hero.brandSuiteTitle", {
                    defaultValue: "Open Your Dedicated Brand Command & Launch Suite",
                  })}
                </h3>
                <p className="mt-1.5 max-w-2xl text-xs font-medium leading-relaxed text-slate-300 sm:text-sm">
                  {t("hero.brandSuiteDesc", {
                    defaultValue:
                      "Access your single-brand intelligence ledger, host live product launches & relaunches, manage corporate desk operator seats, and resolve customer issues within the CPA with your chosen teams.",
                  })}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate({ to: "/dashboard" })}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#d6a928] px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-[#e5b935] cursor-pointer"
                >
                  {t("hero.openBrandSuite", { defaultValue: "Open Brand Command Suite" })}{" "}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ to: "/profile" })}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  {t("hero.openBrandDesk", { defaultValue: "Open Corporate Brand Desk" })}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between rounded-2xl sm:rounded-3xl border-2 border-[#d6a928]/60 bg-gradient-to-b from-[#fffbeb] to-white dark:from-amber-950/35 dark:to-slate-900 p-4 sm:p-6 shadow-sm sm:flex-row sm:items-center gap-4 sm:gap-6">
              <div>
                <span className="inline-block text-xs font-black uppercase tracking-[0.16em] text-amber-800 dark:text-[#f5d061]">
                  {t("hero.consumerFreeBadge", {
                    defaultValue: "🎉 100% Free Forever for Everyday Consumers & Voters",
                  })}
                </span>
                <h3 className="mt-2 font-display text-xl sm:text-2xl font-black text-slate-950 dark:text-white">
                  {t("hero.consumerFreeTitle", {
                    defaultValue: "Vote Stash or Trash, Scan Barcodes & Claim Live Launch Perks",
                  })}
                </h3>
                <p className="mt-1.5 max-w-2xl text-xs font-medium leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                  {t("hero.consumerFreeDesc", {
                    defaultValue:
                      "Spin the South African Zwepe Gold Coin, slam Randy the Hungry Trash Can, scan product barcodes before you buy, connect with mutual Friends, and claim instant promo vouchers.",
                  })}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
                <Link
                  to="/profile"
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-950 dark:bg-[#d6a928] px-4 py-2.5 text-xs font-black text-[#f5d061] dark:text-slate-950 transition hover:bg-slate-900 dark:hover:bg-[#e5b935]"
                >
                  {t("hero.openMyProfile", { defaultValue: "Open My Personal Profile" })}{" "}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/scan"
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  {t("hero.scanBarcodeBtn", { defaultValue: "Scan Product Barcode" })}
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* LIVE RESULTS & DATA */}
        <div className="mx-auto w-full max-w-5xl rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 p-4 shadow-sm sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-3 w-3 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
              </span>
              <h2 className="font-display text-base sm:text-lg font-black uppercase tracking-wide text-slate-950 dark:text-white">
                {t("hero.liveSentiment", { defaultValue: "Live Brand Ledger & Daily Verdicts" })}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-600 dark:text-slate-300">
              <span>
                {totalVotes.toLocaleString("en-US")}{" "}
                {t("hero.realPeopleVerdicts", { defaultValue: "Total Community Votes" })}
              </span>
              <span className="hidden sm:inline h-3 w-px bg-slate-300 dark:bg-slate-700" />
              <Link to="/awards" className="text-slate-950 dark:text-[#f5d061] hover:underline">
                {t("hero.seeStandings", { defaultValue: "View Awards Leaderboard →" })}
              </Link>
            </div>
          </div>

          {/* Ratio Bar */}
          <div className="mt-4 sm:mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider">
              <span className="flex items-center gap-1.5 text-amber-700 dark:text-[#f5d061]">
                <Coins className="h-4 w-4 text-[#d6a928]" />
                {stashPct}% {t("vote.stash", { defaultValue: "Stash" })} (
                {totalStashes.toLocaleString("en-US")})
              </span>
              <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <Recycle className="h-4 w-4 text-slate-500 dark:text-rose-400" />
                {trashPct}% {t("vote.trash", { defaultValue: "Trash" })} (
                {totalTrashes.toLocaleString("en-US")})
              </span>
            </div>
            <div className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 p-0.5 shadow-inner">
              <div
                className="rounded-l-full bg-gradient-to-r from-amber-400 to-[#d6a928] transition-all duration-700"
                style={{ width: `${stashPct}%` }}
              />
              <div
                className="rounded-r-full bg-gradient-to-r from-slate-700 to-slate-900 dark:from-rose-600 dark:to-rose-700 transition-all duration-700"
                style={{ width: `${trashPct}%` }}
              />
            </div>
          </div>

          {/* Brand Barometer Interactive Tier Matrix & Pulse */}
          <div className="mt-5 sm:mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/90 p-3.5 sm:p-5 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary" />
                  <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-slate-950 dark:text-white">
                    {t("hero.barometerSegmentation", {
                      defaultValue: "Market Tier Segmentation",
                    })}
                  </h3>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    {barometerBrands.length} {t("nav.brands", { defaultValue: "Brands" })}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {t("hero.liveSentimentDesc", {
                    defaultValue:
                      "Filter and compare brand sentiments within defined market tiers.",
                  })}
                </p>
              </div>

              {/* Sorting Control */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="barometer-sort-select"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  {t("hero.sortBy", { defaultValue: "Sort Index:" })}
                </label>
                <select
                  id="barometer-sort-select"
                  aria-label={t("hero.sortBy", { defaultValue: "Sort Index:" })}
                  value={barometerSort}
                  onChange={(e) => setBarometerSort(e.target.value as "trust" | "tier" | "name")}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <option value="trust">
                    {t("hero.trustScore", { defaultValue: "Highest Trust Score" })}
                  </option>
                  <option value="tier">
                    {t("hero.brandTier", { defaultValue: "By Tier (Luxury → Budget)" })}
                  </option>
                  <option value="name">
                    {t("hero.alphabetical", { defaultValue: "Brand Name (A-Z)" })}
                  </option>
                </select>
              </div>
            </div>

            {/* Tier Filter Pills */}
            <div className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar pr-3 pb-1">
              {BRAND_TIERS.map((tierOption) => {
                const info = tierOption !== "All tiers" ? getTierInfo(tierOption) : null;
                const isSelected = barometerTier === tierOption;
                return (
                  <button
                    key={tierOption}
                    onClick={() => setBarometerTier(tierOption)}
                    className={cn(
                      "flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all",
                      isSelected
                        ? "bg-slate-950 text-white dark:bg-[#d6a928] dark:text-slate-950 shadow-xs"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-950 dark:hover:text-white",
                    )}
                  >
                    {info?.pricePoint && (
                      <span className="font-mono text-[10px] opacity-75">{info.pricePoint}</span>
                    )}
                    <span>{getTierLabel(tierOption)}</span>
                  </button>
                );
              })}
            </div>

            {/* Selected Tier Description Banner */}
            {barometerTier !== "All tiers" && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 p-3 text-xs">
                <span className="mt-0.5 inline-block size-2 rounded-full shrink-0 bg-primary" />
                <div className="text-slate-600 dark:text-slate-300">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {getTierInfo(barometerTier).label} ({getTierInfo(barometerTier).pricePoint}):
                  </span>{" "}
                  {getTierInfo(barometerTier).description}{" "}
                  <span translate="no" className="notranslate text-slate-600 dark:text-slate-400 italic">
                    {getTierInfo(barometerTier).examples.slice(0, 4).join(", ")}.
                  </span>
                </div>
              </div>
            )}

            {/* Top Brands in this Barometer Tier */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
              {brandsLoading && barometerBrands.length === 0
                ? [0, 1, 2, 3].map((idx) => (
                    <div
                      key={`barometer-skeleton-${idx}`}
                      aria-hidden="true"
                      className="flex min-h-[136px] sm:min-h-[164px] flex-col justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-2.5 sm:p-3.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="size-8 rounded-lg bg-slate-200/70 dark:bg-slate-800" />
                          <div className="h-4 w-16 rounded-md bg-slate-200/70 dark:bg-slate-800" />
                        </div>
                        <div className="mt-3 h-4 w-28 rounded bg-slate-200/70 dark:bg-slate-800" />
                        <div className="mt-1.5 h-3 w-20 rounded bg-slate-200/60 dark:bg-slate-800" />
                      </div>
                      <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                        <div className="h-3 w-full rounded bg-slate-200/60 dark:bg-slate-800" />
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800" />
                      </div>
                    </div>
                  ))
                : barometerBrands.slice(0, 4).map((brand) => {
                    const tierInfo = getTierInfo(getBrandTier(brand.name, brand.category));
                    const trust = Number(brand.trust_score) || 0;
                    return (
                      <Link
                        key={brand.id}
                        to="/brands/$slug"
                        params={{ slug: brand.slug }}
                        className="group flex min-h-[136px] sm:min-h-[164px] flex-col justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/70 p-2.5 sm:p-3.5 transition-all hover:-translate-y-0.5 hover:border-slate-300 dark:hover:border-[#d6a928]/60 hover:bg-slate-50 dark:hover:bg-slate-900"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <BrandLogo
                              name={brand.name}
                              url={brand.signedLogoUrl ?? brand.logo_url}
                              className="size-8 rounded-lg text-xs"
                            />
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none",
                                tierInfo.badgeClass,
                              )}
                            >
                              <span className="font-mono text-[9px]">{tierInfo.pricePoint}</span>
                              <span>{tierInfo.shortName}</span>
                            </span>
                          </div>
                          <h4
                            translate="no"
                            className="notranslate mt-2.5 font-display text-sm font-bold text-slate-950 dark:text-white truncate group-hover:text-primary transition-colors"
                          >
                            {brand.name}
                          </h4>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                            {brand.category || "Consumer Brand"}
                          </p>
                        </div>

                        <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-slate-600 dark:text-slate-400">
                              {t("hero.trustScore", { defaultValue: "Trust score" })}:
                            </span>
                            <span
                              className={
                                trust >= 75
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : trust >= 50
                                    ? "text-amber-700 dark:text-amber-400"
                                    : "text-rose-700 dark:text-rose-400"
                              }
                            >
                              {trust}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all duration-500",
                                trust >= 75
                                  ? "bg-emerald-500"
                                  : trust >= 50
                                    ? "bg-amber-500"
                                    : "bg-rose-500",
                              )}
                              style={{ width: `${Math.max(5, Math.min(100, trust))}%` }}
                            />
                          </div>
                        </div>
                      </Link>
                    );
                  })}
            </div>

            {/* Action link */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                {t("hero.realPeopleVerdicts", {
                  defaultValue: "Real consumer verdicts shaping trust scores in real time.",
                })}
              </span>
              <Link
                to="/brands"
                className="font-bold text-amber-900 dark:text-[#f5d061] hover:underline inline-flex items-center gap-1"
              >
                {t("hero.searchOrBrowse", { defaultValue: "Search brands or browse below" })}{" "}
                <ChevronRight className="size-3.5" />
              </Link>
            </div>
          </div>

          {/* Top Stash & Top Trash Preview Cards */}
          <div className="mt-5 sm:mt-6 grid gap-4 sm:grid-cols-2">
            {/* Top Stashed of the Day */}
            <div className="flex flex-col justify-between rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-white dark:bg-slate-950/90 p-4 sm:p-5 shadow-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 dark:bg-amber-500/20 px-3 py-1 text-xs font-black uppercase tracking-wider text-amber-900 dark:text-[#f5d061]">
                    <Trophy className="h-3.5 w-3.5 text-amber-700 dark:text-[#f5d061]" />
                    {t("hero.topStashedTitle", { defaultValue: "Top Stashed of the Day" })}
                  </span>
                  <span className="font-display text-sm font-black text-amber-700 dark:text-[#f5d061] tabular-nums">
                    +{topStashedItem?.stashCount ?? 0}{" "}
                    {t("hero.stashes", { defaultValue: "Stashes" })}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-slate-950 dark:text-white line-clamp-1">
                  {topStashedItem?.title ??
                    t("hero.communityFavoriteFallback", {
                      defaultValue: "Community Favorite Brand",
                    })}
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {topStashedItem?.description ??
                    t("hero.communityFavoriteDesc", {
                      defaultValue:
                        "Consumers are celebrating exceptional service, product durability, and ethical practices.",
                    })}
                </p>
                {topStashedItem?.brandName && (
                  <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {t("hero.brandLabel", { defaultValue: "Brand" })}:{" "}
                    <span translate="no" className="notranslate text-slate-900 dark:text-white font-bold">
                      {topStashedItem.brandName}
                    </span>
                  </p>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Link
                  to="/feed"
                  search={{ filter: "stash" }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-[#f5d061] hover:text-amber-950 dark:hover:text-amber-300 hover:underline"
                >
                  {t("feed.stashesOfDay", { defaultValue: "Stashes of the Day" })}{" "}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Top Trashed of the Day */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-300 dark:border-rose-500/30 bg-white dark:bg-slate-950/90 p-4 sm:p-5 shadow-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-rose-500/20 px-3 py-1 text-xs font-black uppercase tracking-wider text-slate-800 dark:text-rose-300">
                    <AlertTriangle className="h-3.5 w-3.5 text-slate-700 dark:text-rose-400" />
                    {t("hero.topTrashedTitle", { defaultValue: "Top Trashed of the Day" })}
                  </span>
                  <span className="font-display text-sm font-black text-slate-900 dark:text-rose-300 tabular-nums">
                    {topTrashedItem?.trashCount ?? 0}{" "}
                    {t("hero.trashes", { defaultValue: "Trashed" })}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-slate-950 dark:text-white line-clamp-1">
                  {topTrashedItem?.title ??
                    t("hero.criticalCalloutFallback", {
                      defaultValue: "Critical Consumer Callout",
                    })}
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {topTrashedItem?.description ??
                    t("hero.criticalCalloutDesc", {
                      defaultValue:
                        "Public accountability on poor service delivery, pricing changes, or quality concerns.",
                    })}
                </p>
                {topTrashedItem?.brandName && (
                  <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {t("hero.brandLabel", { defaultValue: "Brand" })}:{" "}
                    <span translate="no" className="notranslate text-slate-900 dark:text-white font-bold">
                      {topTrashedItem.brandName}
                    </span>
                  </p>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Link
                  to="/feed"
                  search={{ filter: "trash" }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-rose-300 hover:text-slate-950 dark:hover:text-rose-200 hover:underline"
                >
                  {t("feed.trashesOfDay", { defaultValue: "Trashes of the Day" })}{" "}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Cascading SOrT at the bottom of the home page */}
        <div
          translate="no"
          aria-hidden="true"
          data-sot-brand="cascade"
          className="notranslate relative flex justify-center gap-4 overflow-hidden pt-4 pb-2 text-5xl font-black leading-none sm:gap-8 sm:text-7xl"
        >
          {cascade.map(({ letter, className }, index) => (
            <span
              key={`${letter}-${index}`}
              translate="no"
              className={`notranslate ${className} sot-letter-cascade`}
              style={{ animationDelay: `${index * 180}ms` }}
            >
              {letter}
            </span>
          ))}
        </div>

        {/* Exclusive Stash Or Trash Colored Domain Verification Seal */}
        <SotPlatformDomainSeal variant="banner" className="mt-1" />
      </div>
    </section>
  );
}
