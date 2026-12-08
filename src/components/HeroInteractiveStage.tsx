import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Coins, Recycle } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { VerdictSuccess, triggerVerdictSuccess } from "@/components/VerdictSuccess";
import { cn } from "@/lib/utils";
import coinIcon from "@/assets/icon-coin.webp";
import type { FeedItem } from "@/lib/stash";

export type HeroTrashWindow = "hour" | "day" | "week";

const TRASH_WINDOW_META: Record<HeroTrashWindow, { shortLabel: string; capacity: number }> = {
  hour: { shortLabel: "Hour", capacity: 16 },
  day: { shortLabel: "Day", capacity: 80 },
  week: { shortLabel: "Week", capacity: 240 },
};

interface HeroInteractiveStageProps {
  activeObject: "coin" | "bin" | null;
  setActiveObject: (obj: "coin" | "bin" | null) => void;
  totalStashes: number;
  totalTrashes: number;
  feedItems?: FeedItem[];
  onCoinClick: () => void;
  onTrashClick: () => void;
}

/**
 * Crisp 2D cel-shaded cartoon crumpled paper ball / wrapper used on the Trash Can stage.
 */
function CartoonCrumpledPaper({
  fill,
  shade,
  size = 28,
}: {
  fill: string;
  shade: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="select-none drop-shadow-[0_3px_4px_rgba(15,23,42,0.22)]"
    >
      <path
        d="M11 8 L20 5 L29 9 L35 17 L32 28 L24 34 L13 33 L6 24 L7 14 Z"
        fill={fill}
        stroke="#1e293b"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M14 32 L24 33 L31 27 L34 18 L27 22 L19 25 Z"
        fill={shade}
        opacity="0.7"
      />
      <path
        d="M12 14 L18 19 L14 26 M27 12 L21 18 L26 26 M17 10 L23 14"
        stroke="#1e293b"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Golden comic sparkle burst around the leather pouch rim when a SOrT coin lands inside.
 */
function CartoonGoldSparkle({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="select-none"
    >
      <path
        d="M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z"
        fill="#fde047"
        stroke="#92400e"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeroInteractiveStage({
  activeObject,
  setActiveObject,
  totalStashes,
  totalTrashes,
  feedItems = [],
  onCoinClick,
  onTrashClick,
}: HeroInteractiveStageProps) {
  const { t } = useTranslation();

  // Live Barometer Split connecting Coin-in-Pouch (Stash) & Paper-in-Can (Trash)
  const totalVotes = Math.max(1, totalStashes + totalTrashes);
  const stashPct = Math.round((totalStashes / totalVotes) * 100);
  const trashPct = 100 - stashPct;

  // =========================================================================
  // 1. CARTOON STASH POUCH: SOrT Krugerrand Coin Dropping into Leather Pouch
  // =========================================================================
  const [pouchHovered, setPouchHovered] = useState(false);
  const [coinBurst, setCoinBurst] = useState(false);
  const pouchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pouchTimerRef.current !== null) {
        window.clearTimeout(pouchTimerRef.current);
      }
    };
  }, []);

  const handlePouchTrigger = () => {
    if (pouchTimerRef.current !== null) {
      window.clearTimeout(pouchTimerRef.current);
    }
    setCoinBurst(true);
    pouchTimerRef.current = window.setTimeout(() => {
      setCoinBurst(false);
    }, 2200);
    onCoinClick();
  };

  // =========================================================================
  // 2. CARTOON TRASH CAN: Open Lid + Thrown Crumpled Papers + Live Volume Fill
  // =========================================================================
  const [trashWindow, setTrashWindow] = useState<HeroTrashWindow>("day");
  const [lidHovered, setLidHovered] = useState(false);
  const [trashBurst, setTrashBurst] = useState(false);
  const [binSlamming, setBinSlamming] = useState(false);
  const trashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (trashTimerRef.current !== null) {
        window.clearTimeout(trashTimerRef.current);
      }
    };
  }, []);

  const liveWindowCounts = useMemo(() => {
    const nowMs = Date.now();
    const hourMs = 60 * 60 * 1000;
    const dayMs = 24 * hourMs;
    const weekMs = 7 * dayMs;
    let hour = 0;
    let day = 0;
    let week = 0;

    for (const item of feedItems) {
      const c = Number(item.trashCount) || 0;
      if (c <= 0) continue;
      const age = nowMs - new Date(item.created_at).getTime();
      if (age <= hourMs) hour += c;
      if (age <= dayMs) day += c;
      if (age <= weekMs) week += c;
    }

    return {
      hour: hour > 0 ? hour : Math.max(2, Math.round(totalTrashes * 0.04)),
      day: day > 0 ? day : Math.max(12, Math.round(totalTrashes * 0.28)),
      week: week > 0 ? week : totalTrashes,
    };
  }, [feedItems, totalTrashes]);

  const activeWindowMeta = TRASH_WINDOW_META[trashWindow];
  const windowTrashCount = liveWindowCounts[trashWindow];
  const fillRatio = Math.max(0, Math.min(1.25, windowTrashCount / activeWindowMeta.capacity));
  const fillPct = Math.round((windowTrashCount / activeWindowMeta.capacity) * 100);
  const isOverflowing = fillRatio >= 1;

  // Lid pops open tilted back whenever hovered, active, throwing burst, or overflowing
  const lidOpenState = activeObject === "bin" || lidHovered || trashBurst;
  const lidLiftY = trashBurst ? -22 : lidOpenState ? -18 : isOverflowing ? -6 : 0;
  const lidShiftX = trashBurst ? 14 : lidOpenState ? 11 : isOverflowing ? 3 : 0;
  const lidTiltDeg = trashBurst ? 28 : lidOpenState ? 22 : isOverflowing ? 6 : 0;

  const handleTrashTrigger = () => {
    if (trashTimerRef.current !== null) {
      window.clearTimeout(trashTimerRef.current);
    }
    setTrashBurst(true);
    setBinSlamming(false);
    trashTimerRef.current = window.setTimeout(() => {
      setTrashBurst(false);
      setBinSlamming(true);
      window.setTimeout(() => setBinSlamming(false), 450);
    }, 680);
    onTrashClick();
  };

  return (
    <div
      data-testid="sot-verdict-stage"
      className="mx-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm"
    >
      {/* Unified Barometer Scale Bridge directly linking Stash Pouch and Trash Can */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold sm:text-xs">
          <div className="flex items-center gap-2 text-amber-900 dark:text-[#f5d061]">
            <Coins className="h-3.5 w-3.5 text-[#d6a928]" aria-hidden="true" />
            <span className="tabular-nums">
              {stashPct}% {t("vote.stash", { defaultValue: "Stash" })}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="font-medium text-slate-600 dark:text-slate-300 hidden sm:inline">
              {t("hero.stashScaleLabel", { defaultValue: "Keep what serves you" })}
            </span>
          </div>

          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 tabular-nums hidden md:inline">
            {totalVotes.toLocaleString("en-US")}{" "}
            {t("hero.realPeopleVerdicts", { defaultValue: "Community Verdicts" })}
          </span>

          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <span className="font-medium text-slate-600 dark:text-slate-300 hidden sm:inline">
              {t("hero.trashScaleLabel", { defaultValue: "Challenge what fails" })}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600 hidden sm:inline">
              ·
            </span>
            <span className="tabular-nums">
              {trashPct}% {t("vote.trash", { defaultValue: "Trash" })}
            </span>
            <Recycle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="bg-gradient-to-r from-[#f5d061] to-[#d6a928] transition-all duration-700"
            style={{ width: `${stashPct}%` }}
          />
          <div
            className="bg-gradient-to-r from-slate-700 to-slate-950 dark:from-rose-600 dark:to-rose-700 transition-all duration-700"
            style={{ width: `${trashPct}%` }}
          />
        </div>
      </div>

      {/* Symmetrical Split Stage: Cartoon Coin-in-Pouch (Left) & Paper-in-Can (Right) */}
      <div className="grid grid-cols-2 items-stretch divide-x divide-slate-200/80 dark:divide-slate-800">
        {/* LEFT HALF: Cartoon Leather Pouch Catching SOrT Krugerrand Gold Coins */}
        <div className="group relative flex flex-col justify-between bg-gradient-to-b from-[#fffdf7] via-white to-[#fdf5dc]/60 dark:from-amber-950/20 dark:via-slate-950 dark:to-amber-950/30">
          <VerdictSuccess
            active={activeObject === "coin" || coinBurst}
            inline
            label={t("hero.stashedSuccessLabel", { defaultValue: "STASHED!" })}
            sublabel={t("hero.stashedSuccessSub", {
              defaultValue: "Keep what serves you · Gold standard",
            })}
          />

          <div className="px-2 pt-3 text-center sm:px-6 sm:pt-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900 dark:text-[#f5d061] whitespace-nowrap sm:text-xs">
              {t("hero.stashSideTitle", { defaultValue: "Stash · Gold Pouch" })}
            </p>
          </div>

          <button
            type="button"
            aria-label={t("feed.stashesOfDay", { defaultValue: "Stashes of the Day" })}
            onClick={handlePouchTrigger}
            onMouseEnter={() => {
              setPouchHovered(true);
              if (activeObject !== "coin") {
                setActiveObject("coin");
              }
            }}
            onMouseLeave={() => {
              setPouchHovered(false);
              if (!coinBurst && activeObject === "coin") {
                setActiveObject(null);
              }
            }}
            className="relative flex w-full cursor-pointer flex-col items-center justify-end px-2 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d6a928]"
          >
            <div className="relative flex h-40 w-full items-end justify-center pb-2 sm:h-60 sm:pb-3">
              {/* Grounded elliptical shadow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 sm:bottom-3 h-4 sm:h-5 w-24 sm:w-44 rounded-full bg-amber-950/25 dark:bg-black/50 blur-md"
              />

              {/* Layered Cel-Shaded Cartoon Leather Pouch + Dropping SOrT Krugerrand Coin */}
              <div
                className={cn(
                  "relative h-36 w-40 sm:h-56 sm:w-60 origin-bottom transition-transform duration-200",
                  (pouchHovered || coinBurst) && "scale-[1.03]",
                )}
                style={{
                  animation: coinBurst
                    ? "sot-pouch-catch-loop 0.85s cubic-bezier(0.34,1.56,0.64,1) infinite"
                    : "sot-pouch-catch-loop 3.6s ease-in-out infinite",
                }}
              >
                {/* LAYER 1A (z-10): Left Side Drawstring + Toggle Bead (pulls outward as pouch closes) */}
                <svg
                  viewBox="0 0 260 240"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none"
                  style={{
                    transformOrigin: "36% 42%",
                    animation: coinBurst
                      ? "sot-pouch-cord-left-fast 0.85s ease-in-out infinite"
                      : "sot-pouch-cord-left 3.6s ease-in-out infinite",
                  }}
                >
                  <defs>
                    <linearGradient id="sotCordLeftGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#d89c62" />
                      <stop offset="100%" stopColor="#8b5126" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M126 104 C82 108 32 138 34 182"
                    stroke="#2b170b"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M126 104 C82 108 32 138 34 182"
                    stroke="url(#sotCordLeftGrad)"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M126 104 C88 118 48 148 48 186"
                    stroke="#2b170b"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M126 104 C88 118 48 148 48 186"
                    stroke="url(#sotCordLeftGrad)"
                    strokeWidth="3.8"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="40"
                    cy="188"
                    r="9.5"
                    fill="#b86b2b"
                    stroke="#2b170b"
                    strokeWidth="3"
                  />
                  <circle cx="37.5" cy="185" r="3" fill="#eab37a" opacity="0.85" />
                </svg>

                {/* LAYER 1B (z-10): Right Side Drawstring + Toggle Bead (pulls outward as pouch closes) */}
                <svg
                  viewBox="0 0 260 240"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none"
                  style={{
                    transformOrigin: "64% 42%",
                    animation: coinBurst
                      ? "sot-pouch-cord-right-fast 0.85s ease-in-out infinite"
                      : "sot-pouch-cord-right 3.6s ease-in-out infinite",
                  }}
                >
                  <defs>
                    <linearGradient id="sotCordRightGrad" x1="1" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#d89c62" />
                      <stop offset="100%" stopColor="#8b5126" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M134 104 C178 108 228 138 226 182"
                    stroke="#2b170b"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M134 104 C178 108 228 138 226 182"
                    stroke="url(#sotCordRightGrad)"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M134 104 C172 118 212 148 212 186"
                    stroke="#2b170b"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M134 104 C172 118 212 148 212 186"
                    stroke="url(#sotCordRightGrad)"
                    strokeWidth="3.8"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="220"
                    cy="188"
                    r="9.5"
                    fill="#b86b2b"
                    stroke="#2b170b"
                    strokeWidth="3"
                  />
                  <circle cx="217.5" cy="187" r="3" fill="#eab37a" opacity="0.85" />
                </svg>

                {/* LAYER 1C (z-10): Back Leather Ruffled Collar & Dark Interior Opening (cinches closed after drop) */}
                <svg
                  viewBox="0 0 260 240"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none"
                  style={{
                    transformOrigin: "50% 43%",
                    animation: coinBurst
                      ? "sot-pouch-collar-close-fast 0.85s ease-in-out infinite"
                      : "sot-pouch-collar-close 3.6s ease-in-out infinite",
                  }}
                >
                  <defs>
                    <linearGradient id="sotPouchInside" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3c1d0d" />
                      <stop offset="100%" stopColor="#1e0d05" />
                    </linearGradient>
                  </defs>

                  <path
                    d="M72 80 Q90 60 110 70 Q130 56 150 70 Q170 60 188 80 L182 114 L78 114 Z"
                    fill="#7c421d"
                    stroke="#2b170b"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  />
                  <ellipse cx="130" cy="84" rx="50" ry="15" fill="url(#sotPouchInside)" />
                </svg>

                {/* LAYER 2 (z-15): Genuine SOrT 22k Gold Krugerrand Coin Dropping INTO Pouch */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[2%] z-15 -translate-x-1/2"
                >
                  <img
                    src={coinIcon}
                    alt="SOrT 22k Gold Krugerrand Coin"
                    translate="no"
                    width={84}
                    height={84}
                    fetchPriority="high"
                    className="h-14 w-14 sm:h-20 sm:w-20 object-contain drop-shadow-[0_6px_12px_rgba(120,53,15,0.45)] select-none"
                    style={{
                      animation: coinBurst
                        ? "sot-pouch-coin-burst 0.85s cubic-bezier(0.32,0.08,0.72,1) infinite"
                        : "sot-pouch-coin-loop 3.6s ease-in-out infinite",
                    }}
                  />
                </div>

                {/* LAYER 3A (z-20): Plump Leather Belly Body */}
                <svg
                  viewBox="0 0 260 240"
                  fill="none"
                  role="img"
                  aria-label="Cartoon SOrT leather gold pouch"
                  className="pointer-events-none relative z-20 h-full w-full select-none drop-shadow-[0_10px_16px_rgba(68,32,4,0.22)]"
                >
                  <defs>
                    <radialGradient id="sotPouchGrad" cx="38%" cy="38%" r="68%">
                      <stop offset="0%" stopColor="#c5814b" />
                      <stop offset="52%" stopColor="#945328" />
                      <stop offset="100%" stopColor="#633214" />
                    </radialGradient>
                  </defs>

                  {/* Sculpted Plump Belly joining cleanly under the cinched collar */}
                  <path
                    d="M96 102 C74 124 46 146 50 176 C54 208 86 222 130 222 C174 222 206 208 210 176 C214 146 186 124 164 102 Q130 112 96 102 Z"
                    fill="url(#sotPouchGrad)"
                    stroke="#2b170b"
                    strokeWidth="3.8"
                    strokeLinejoin="round"
                  />

                  {/* Cel-Shaded Left Specular Leather Highlight */}
                  <path
                    d="M72 132 C60 156 62 186 80 202 C68 182 68 154 80 130 Z"
                    fill="#dfa470"
                    opacity="0.45"
                  />

                  {/* Cel-Shaded Right/Bottom Shadow Crescent */}
                  <path
                    d="M196 140 C206 168 198 198 166 213 C142 220 112 219 92 213 C128 216 178 206 196 140 Z"
                    fill="#48210b"
                    opacity="0.38"
                  />

                  {/* Soft Belly Leather Fold Creases */}
                  <path
                    d="M94 114 C86 130 82 144 84 158 M116 116 C114 132 112 148 113 162 M144 116 C146 132 148 148 147 162 M166 114 C174 130 178 144 176 158"
                    stroke="#3b1d0d"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    opacity="0.65"
                  />
                </svg>

                {/* LAYER 3B (z-25): Front Ruffled Collar Lip + Cinched Neck Cord (gathers shut after coin drop) */}
                <svg
                  viewBox="0 0 260 240"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-25 h-full w-full select-none"
                  style={{
                    transformOrigin: "50% 43%",
                    animation: coinBurst
                      ? "sot-pouch-collar-close-fast 0.85s ease-in-out infinite"
                      : "sot-pouch-collar-close 3.6s ease-in-out infinite",
                  }}
                >
                  <defs>
                    <linearGradient id="sotPouchCollarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#c5814b" />
                      <stop offset="100%" stopColor="#894921" />
                    </linearGradient>
                  </defs>

                  {/* Front Ruffled Collar that pinches closed neatly onto the belly neck */}
                  <path
                    d="M72 82 Q90 96 110 83 Q130 98 150 83 Q170 96 188 82 L180 107 Q130 119 80 107 Z"
                    fill="url(#sotPouchCollarGrad)"
                    stroke="#2b170b"
                    strokeWidth="3.6"
                    strokeLinejoin="round"
                  />

                  {/* Gathered Collar Pleats */}
                  <path
                    d="M96 89 L98 106 M114 86 L114 108 M130 92 L130 109 M146 86 L146 108 M164 89 L162 106"
                    stroke="#3b170b"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    opacity="0.72"
                  />

                  {/* Cinched Leather Neck Band + Eyelet Cords */}
                  <path
                    d="M78 103 Q130 116 182 103"
                    stroke="#2b170b"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M78 103 Q130 116 182 103"
                    stroke="#d49357"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  <rect
                    x="99"
                    y="98"
                    width="9"
                    height="12"
                    rx="3"
                    fill="#7c421d"
                    stroke="#2b170b"
                    strokeWidth="2.2"
                  />
                  <rect
                    x="152"
                    y="98"
                    width="9"
                    height="12"
                    rx="3"
                    fill="#7c421d"
                    stroke="#2b170b"
                    strokeWidth="2.2"
                  />

                  {/* Upper Rim Lip Highlight */}
                  <path
                    d="M76 84 Q90 96 110 84 Q130 98 150 84 Q170 96 184 84"
                    stroke="#e3ab79"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    opacity="0.7"
                  />
                </svg>

                {/* LAYER 4 (z-30): Golden Sparkles Popping When Coin Catches & Pouch Closes */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[18%] top-[24%] z-30"
                  style={{
                    animation: coinBurst
                      ? "sot-pouch-sparkle-loop 0.75s ease-out infinite"
                      : "sot-pouch-sparkle-loop 3.6s ease-out infinite",
                  }}
                >
                  <CartoonGoldSparkle size={16} />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[16%] top-[20%] z-30"
                  style={{
                    animation: coinBurst
                      ? "sot-pouch-sparkle-loop 0.75s ease-out 0.14s infinite"
                      : "sot-pouch-sparkle-loop 3.6s ease-out 0.12s infinite",
                  }}
                >
                  <CartoonGoldSparkle size={19} />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[46%] top-[14%] z-30"
                  style={{
                    animation: coinBurst
                      ? "sot-pouch-sparkle-loop 0.75s ease-out 0.08s infinite"
                      : "sot-pouch-sparkle-loop 3.6s ease-out 0.06s infinite",
                  }}
                >
                  <CartoonGoldSparkle size={13} />
                </div>
              </div>
            </div>
            <span className="sr-only">
              {t("feed.stashesOfDay", { defaultValue: "Stashes of the Day" })}
            </span>
          </button>

          <div className="border-t border-amber-200/80 dark:border-amber-500/20 bg-gradient-to-b from-amber-50/75 to-white dark:from-amber-950/20 dark:to-slate-950 px-2 py-2.5 sm:px-6 sm:py-4">
            <div className="flex min-h-[28px] items-center justify-center text-center">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 sm:text-xs">
                {t("hero.tapCoin", { defaultValue: "Tap pouch to stash SOrT coins" })}
              </p>
            </div>
            <div className="mt-2">
              <Link
                to="/feed"
                search={{ filter: "stash" }}
                onClick={() =>
                  triggerVerdictSuccess({
                    label: t("feed.stashesOfDay", { defaultValue: "STASHES OF THE DAY" }),
                    sublabel: t("hero.stashesOfDaySub", {
                      defaultValue: "Keep what serves you · Community Gold Standard",
                    }),
                  })
                }
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-950 dark:border-[#f5d061]/40 bg-[#d6a928] px-2.5 py-2.5 text-xs font-extrabold text-slate-950 shadow-xs transition hover:brightness-105 whitespace-nowrap sm:px-5 sm:text-sm"
              >
                <Coins className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="tabular-nums">
                  {t("vote.stash", { defaultValue: "Stash" })} ({totalStashes})
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 hidden sm:inline" />
              </Link>
            </div>
          </div>
        </div>

        {/* RIGHT HALF: Cartoon Steel Trash Can Catching Thrown Crumpled Papers */}
        <div className="group relative flex flex-col justify-between bg-gradient-to-b from-slate-50/50 via-white to-slate-100/75 dark:from-slate-900/50 dark:via-slate-950 dark:to-slate-900/80">
          <div className="px-2 pt-3 text-center sm:px-6 sm:pt-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 whitespace-nowrap sm:text-xs">
              {t("hero.trashSideTitle", { defaultValue: "Trash · Callout Bin" })}
            </p>
          </div>

          <button
            type="button"
            aria-label={t("hero.slamTrashAria", {
              defaultValue: "Throw trash into bin for Trashes of the Day",
            })}
            onClick={handleTrashTrigger}
            onMouseEnter={() => {
              setLidHovered(true);
              if (activeObject !== "bin") {
                setActiveObject("bin");
              }
            }}
            onMouseLeave={() => {
              setLidHovered(false);
              if (!trashBurst && activeObject === "bin") {
                setActiveObject(null);
              }
            }}
            className="relative flex w-full cursor-pointer flex-col items-center justify-end px-2 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900"
          >
            <div className="relative flex h-40 w-full items-end justify-center pb-2 sm:h-60 sm:pb-3">
              {/* Grounded elliptical shadow */}
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute bottom-2 sm:bottom-3 h-4 sm:h-5 w-24 sm:w-44 rounded-full bg-slate-950/30 dark:bg-black/55 blur-md transition-transform duration-200",
                  (lidOpenState || binSlamming) && "scale-x-110 opacity-45",
                )}
              />

              {/* Layered Cel-Shaded Cartoon Ribbed Trash Can + Thrown Papers */}
              <div
                className="relative h-36 w-40 sm:h-56 sm:w-60 origin-bottom"
                style={{
                  animation: trashBurst
                    ? "sot-cartoon-can-wobble 0.65s ease-in-out infinite"
                    : binSlamming
                      ? "sot-cartoon-can-wobble 0.45s ease-out 1"
                      : undefined,
                }}
              >
                {/* LAYER 1 (z-10): Back Barrel Rim & Deep Charcoal Interior + Live Trash Mound */}
                <svg
                  viewBox="0 0 260 240"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none"
                >
                  <defs>
                    <linearGradient id="sotCanInsideGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0f172a" />
                      <stop offset="100%" stopColor="#1e293b" />
                    </linearGradient>
                  </defs>

                  {/* Back curved steel lip & hollow dark opening */}
                  <ellipse
                    cx="130"
                    cy="76"
                    rx="58"
                    ry="14"
                    fill="url(#sotCanInsideGrad)"
                    stroke="#1e293b"
                    strokeWidth="3.8"
                  />

                  {/* Subtle inner trash mound scaling with Hour / Day / Week volume */}
                  {windowTrashCount > 0 && (
                    <g
                      style={{
                        opacity: Math.min(1, 0.45 + fillRatio * 0.55),
                        transform: `translateY(${Math.max(-4, 8 - fillRatio * 10)}px)`,
                      }}
                    >
                      <path
                        d="M92 78 L104 68 L118 72 L130 64 L144 70 L160 67 L170 78 Z"
                        fill="#e2e8f0"
                        stroke="#1e293b"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                      />
                      <circle cx="116" cy="74" r="5" fill="#fbbf24" stroke="#1e293b" strokeWidth="1.8" />
                      <circle cx="144" cy="74" r="5.5" fill="#f87171" stroke="#1e293b" strokeWidth="1.8" />
                    </g>
                  )}
                </svg>

                {/* LAYER 2 (z-15): Thrown Cartoon Crumpled Papers Arcing Directly Into the Can */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[15%] z-15 -translate-x-1/2"
                  style={{
                    animation: trashBurst
                      ? "sot-paper-throw-left 0.65s cubic-bezier(0.25,0.46,0.45,0.94) infinite"
                      : "sot-paper-throw-left 2.9s cubic-bezier(0.25,0.46,0.45,0.94) infinite",
                  }}
                >
                  <CartoonCrumpledPaper fill="#f8fafc" shade="#cbd5e1" size={26} />
                </div>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[16%] z-15 -translate-x-1/2"
                  style={{
                    animation: trashBurst
                      ? "sot-paper-throw-right 0.65s cubic-bezier(0.25,0.46,0.45,0.94) 0.18s infinite"
                      : "sot-paper-throw-right 2.9s cubic-bezier(0.25,0.46,0.45,0.94) 1.05s infinite",
                  }}
                >
                  <CartoonCrumpledPaper fill="#fde68a" shade="#f59e0b" size={24} />
                </div>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[14%] z-15 -translate-x-1/2"
                  style={{
                    animation: trashBurst
                      ? "sot-paper-throw-center 0.65s cubic-bezier(0.25,0.46,0.45,0.94) 0.34s infinite"
                      : "sot-paper-throw-center 2.9s cubic-bezier(0.25,0.46,0.45,0.94) 1.95s infinite",
                  }}
                >
                  <CartoonCrumpledPaper fill="#fecaca" shade="#f87171" size={23} />
                </div>

                {/* LAYER 3 (z-20): Front Cel-Shaded Ribbed Steel Can Body & Flared Rim */}
                <svg
                  viewBox="0 0 260 240"
                  fill="none"
                  role="img"
                  aria-label="Cartoon SOrT galvanized steel trash can"
                  className="pointer-events-none relative z-20 h-full w-full select-none drop-shadow-[0_10px_16px_rgba(15,23,42,0.24)]"
                >
                  <defs>
                    <linearGradient id="sotCanBodyGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#94a3b8" />
                      <stop offset="28%" stopColor="#e2e8f0" />
                      <stop offset="56%" stopColor="#cbd5e1" />
                      <stop offset="86%" stopColor="#64748b" />
                      <stop offset="100%" stopColor="#475569" />
                    </linearGradient>
                    <linearGradient id="sotCanRimGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#94a3b8" />
                      <stop offset="32%" stopColor="#f1f5f9" />
                      <stop offset="72%" stopColor="#94a3b8" />
                      <stop offset="100%" stopColor="#475569" />
                    </linearGradient>
                  </defs>

                  {/* Left & Right Steel Side Handles */}
                  <path
                    d="M72 114 C56 114 54 134 74 134"
                    stroke="#1e293b"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M72 114 C56 114 54 134 74 134"
                    stroke="#cbd5e1"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M188 114 C204 114 206 134 186 134"
                    stroke="#1e293b"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M188 114 C204 114 206 134 186 134"
                    stroke="#94a3b8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {/* Tapered Ribbed Steel Body (front lip curve dips down so thrown papers vanish inside) */}
                  <path
                    d="M70 78 Q130 94 190 78 L176 206 Q130 222 84 206 Z"
                    fill="url(#sotCanBodyGrad)"
                    stroke="#1e293b"
                    strokeWidth="3.8"
                    strokeLinejoin="round"
                  />

                  {/* Comic Steel Fluted Ribs */}
                  <path
                    d="M90 95 L98 198 M108 98 L113 203 M130 99 L130 205 M152 98 L147 203 M170 95 L162 198"
                    stroke="#1e293b"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    opacity="0.72"
                  />
                  {/* Bright Comic Highlight Streaks */}
                  <path
                    d="M95 97 L102 195 M114 100 L118 200"
                    stroke="#ffffff"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    opacity="0.65"
                  />

                  {/* Flared Front Rolled Rim Collar */}
                  <path
                    d="M66 76 Q130 93 194 76 L192 86 Q130 103 68 86 Z"
                    fill="url(#sotCanRimGrad)"
                    stroke="#1e293b"
                    strokeWidth="3.4"
                    strokeLinejoin="round"
                  />
                </svg>

                {/* LAYER 4 (z-30): Hinged Domed Cartoon Steel Lid Popping Open to Catch Papers */}
                <svg
                  viewBox="0 0 260 240"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full select-none transition-all duration-300 ease-[cubic-bezier(0.34,1.45,0.64,1)]"
                  style={{
                    transformOrigin: "74.6% 30.8%",
                    ...(lidOpenState
                      ? {
                          transform: `translate3d(${lidShiftX}px, ${lidLiftY}px, 0) rotate(${lidTiltDeg}deg)`,
                        }
                      : {
                          animation: "sot-cartoon-lid-loop 2.9s ease-in-out infinite",
                        }),
                  }}
                >
                  <defs>
                    <linearGradient id="sotCanLidGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#94a3b8" />
                      <stop offset="34%" stopColor="#f1f5f9" />
                      <stop offset="70%" stopColor="#cbd5e1" />
                      <stop offset="100%" stopColor="#64748b" />
                    </linearGradient>
                  </defs>

                  {/* Top Steel Lid U-Handle */}
                  <path
                    d="M113 51 C113 36 147 36 147 51"
                    stroke="#1e293b"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M113 51 C113 36 147 36 147 51"
                    stroke="#e2e8f0"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />

                  {/* Domed Cartoon Steel Lid */}
                  <path
                    d="M64 73 C68 52 96 46 130 46 C164 46 192 52 196 73 Q130 88 64 73 Z"
                    fill="url(#sotCanLidGrad)"
                    stroke="#1e293b"
                    strokeWidth="3.8"
                    strokeLinejoin="round"
                  />

                  {/* Lid Rib Accents */}
                  <path
                    d="M98 52 Q94 64 90 74 M130 48 L130 78 M162 52 Q166 64 170 74"
                    stroke="#1e293b"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    opacity="0.65"
                  />
                  {/* Rim Edge Shadow Band */}
                  <path
                    d="M65 73 Q130 87 195 73"
                    stroke="#475569"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
            <span className="sr-only">
              {t("hero.slamTrashAria", {
                defaultValue: "Throw trash into bin for Trashes of the Day",
              })}
            </span>
          </button>

          <div className="border-t border-slate-200 dark:border-slate-800 bg-gradient-to-b from-slate-100/80 to-white dark:from-slate-900/90 dark:to-slate-950 px-2 py-2.5 sm:px-6 sm:py-4">
            <div className="flex min-h-[28px] flex-wrap items-center justify-center gap-1.5">
              <div
                role="group"
                aria-label="Choose Trash timeframe volume"
                className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-[10px] font-bold sm:text-[11px]"
              >
                {(["hour", "day", "week"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setTrashWindow(w)}
                    className={cn(
                      "rounded-md px-1.5 sm:px-2.5 py-0.5 cursor-pointer transition-colors whitespace-nowrap",
                      trashWindow === w
                        ? "bg-rose-600 text-white"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white",
                    )}
                  >
                    {TRASH_WINDOW_META[w].shortLabel}
                  </button>
                ))}
              </div>
              <span
                className={cn(
                  "text-[10px] font-bold tabular-nums sm:text-[11px]",
                  isOverflowing ? "text-rose-700 dark:text-rose-400" : "text-slate-600 dark:text-slate-400",
                )}
              >
                {fillPct}%{isOverflowing ? " · Full" : ""}
              </span>
            </div>

            <div className="mt-2">
              <Link
                to="/feed"
                search={{ filter: "trash" }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-950 dark:bg-slate-800 dark:border dark:border-slate-700 px-2.5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-slate-800 dark:hover:bg-slate-700 whitespace-nowrap sm:px-5 sm:text-sm"
              >
                <Recycle className="h-3.5 w-3.5 shrink-0 text-rose-400 sm:h-4 sm:w-4" />
                <span className="tabular-nums">
                  {t("vote.trash", { defaultValue: "Trash" })} ({totalTrashes})
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 hidden sm:inline" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
