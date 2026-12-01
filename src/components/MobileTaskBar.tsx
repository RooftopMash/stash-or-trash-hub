import { Link, useLocation } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Home, Flame, Scan, Building2, Trophy, User, Coins, Recycle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageTheme } from "@/lib/page-theme";
import { cn } from "@/lib/utils";

export function MobileTaskBar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const theme = usePageTheme();
  const pathname = location.pathname;
  const search = location.search as Record<string, unknown>;
  const filter = typeof search.filter === "string" ? search.filter : undefined;

  const isHome = pathname === "/";
  const isFeed = pathname.startsWith("/feed");
  const isScan = pathname.startsWith("/scan");
  const isBrands = pathname.startsWith("/brands");
  const isAwards = pathname.startsWith("/awards");
  const isDashboard =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/auth");

  return (
    <nav
      aria-label="Mobile Navigation Bar"
      className={cn(
        "fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-t shadow-[0_-4px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.45)] transition-colors duration-300",
        theme.mobileDockBorderClass,
      )}
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      {/* Top 2px glowing color-coded accent line reflecting the page theme */}
      <div
        className={cn(
          "h-[2px] w-full transition-all duration-300",
          theme.topBarGlow,
        )}
      />

      <div className="flex h-12 items-center justify-around px-1">
        {/* 1. HOME */}
        <Link
          to="/"
          className={cn(
            "flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 py-0.5 text-[10px] font-bold transition-all",
            isHome
              ? "text-slate-950 dark:text-[#f5d061] font-black"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
          )}
        >
          <div
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full transition-all",
              isHome ? "bg-slate-950 text-white dark:bg-[#d6a928] dark:text-slate-950 shadow-xs" : "bg-transparent",
            )}
          >
            <Home className="h-3.5 w-3.5" />
          </div>
          <span>{t("nav.home", { defaultValue: "Home" })}</span>
        </Link>

        {/* 2. FEED */}
        <Link
          to="/feed"
          search={
            filter === "trash"
              ? { filter: "trash" }
              : filter === "stash"
                ? { filter: "stash" }
                : undefined
          }
          className={cn(
            "flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 py-0.5 text-[10px] font-bold transition-all",
            isFeed
              ? filter === "trash"
                ? "text-[#c92a2a] dark:text-rose-400 font-black"
                : "text-amber-900 dark:text-[#f5d061] font-black"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
          )}
        >
          <div
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full transition-all",
              isFeed
                ? filter === "trash"
                  ? "bg-[#e34b4b] text-white shadow-xs"
                  : "bg-[#d6a928] text-slate-950 shadow-xs"
                : "bg-transparent",
            )}
          >
            {filter === "trash" ? (
              <Recycle className="h-3.5 w-3.5" />
            ) : filter === "stash" ? (
              <Coins className="h-3.5 w-3.5" />
            ) : (
              <Flame className="h-3.5 w-3.5" />
            )}
          </div>
          <span>{filter === "trash" ? t("vote.trash", { defaultValue: "Trash" }) : filter === "stash" ? t("vote.stash", { defaultValue: "Stash" }) : t("nav.feed", { defaultValue: "Feed" })}</span>
        </Link>

        {/* 3. SCAN */}
        <Link
          to="/scan"
          aria-label="Scan Product Barcode"
          className="relative -top-2 flex min-h-[44px] flex-1 flex-col items-center justify-center focus:outline-none"
        >
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full border-2 border-white dark:border-slate-950 bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-600/30 transition-transform active:scale-95",
              isScan && "ring-2 ring-emerald-500 ring-offset-1 scale-105",
            )}
          >
            <Scan className="h-4 w-4" />
          </div>
          <span
            className={cn(
              "text-[9px] font-black uppercase tracking-wider leading-none mt-0.5",
              isScan ? "text-emerald-700 dark:text-emerald-400" : "text-slate-600 dark:text-slate-400",
            )}
          >
            {t("nav.scan", { defaultValue: "Scan" })}
          </span>
        </Link>

        {/* 4. BRANDS & WEB */}
        <Link
          to="/brands"
          className={cn(
            "flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 py-0.5 text-[10px] font-bold transition-all",
            isBrands
              ? "text-[#2563eb] dark:text-blue-400 font-black"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
          )}
        >
          <div
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full transition-all",
              isBrands ? "bg-[#2563eb] text-white shadow-xs" : "bg-transparent",
            )}
          >
            <Building2 className="h-3.5 w-3.5" />
          </div>
          <span>{t("nav.brands", { defaultValue: "Brands" })}</span>
        </Link>

        {/* 5. AWARDS */}
        <Link
          to="/awards"
          className={cn(
            "flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 py-0.5 text-[10px] font-bold transition-all",
            isAwards
              ? "text-amber-700 dark:text-amber-400 font-black"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
          )}
        >
          <div
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full transition-all",
              isAwards ? "bg-amber-500 text-slate-950 shadow-xs" : "bg-transparent",
            )}
          >
            <Trophy className="h-3.5 w-3.5" />
          </div>
          <span>{t("nav.awards", { defaultValue: "Awards" })}</span>
        </Link>

        {/* 6. HUB / ACCOUNT */}
        <Link
          to={user ? "/dashboard" : "/auth"}
          className={cn(
            "flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 py-0.5 text-[10px] font-bold transition-all",
            isDashboard
              ? "text-slate-950 dark:text-[#f5d061] font-black"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
          )}
        >
          <div
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full transition-all",
              isDashboard ? "bg-slate-900 text-[#f5d061] dark:bg-[#d6a928] dark:text-slate-950 shadow-xs" : "bg-transparent",
            )}
          >
            <User className="h-3.5 w-3.5" />
          </div>
          <span>{user ? "Hub" : "Sign In"}</span>
        </Link>
      </div>
    </nav>
  );
}
