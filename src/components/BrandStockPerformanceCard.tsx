import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BarChart2,
  Building2,
  Download,
  ExternalLink,
  Lock,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getBrandCustomTicker,
  MAJOR_EXCHANGE_DIRECTORY,
  resolveBrandStockListing,
  saveBrandCustomTicker,
} from "@/lib/stock-exchanges";
import { isTierEntitled, type BrandPlanTierId } from "@/lib/brand-operators";
import type { LiveStockQuoteResponse } from "@/routes/api.stock-quote";
import { cn } from "@/lib/utils";

export function BrandStockPerformanceCard({
  brandName,
  brandSlug,
  sotTrustScore,
  activePlanId = "free_public_voice",
  compact = false,
  onUpgradeTier,
}: {
  brandName: string;
  brandSlug: string;
  sotTrustScore: number;
  activePlanId?: BrandPlanTierId;
  compact?: boolean;
  onUpgradeTier?: () => void;
}) {
  const [customTicker, setCustomTicker] = useState<string>(() => getBrandCustomTicker(brandSlug) ?? "");
  const [tickerDraft, setTickerDraft] = useState<string>(customTicker);
  const [editingTicker, setEditingTicker] = useState(false);

  const listing = resolveBrandStockListing(brandSlug || brandName, customTicker || undefined);

  const { data: quote, isFetching, refetch } = useQuery<LiveStockQuoteResponse | null>({
    queryKey: ["stock-quote", listing?.symbol],
    enabled: Boolean(listing?.symbol),
    staleTime: 1000 * 60 * 5,
    retry: 1,
    queryFn: async () => {
      if (!listing?.symbol) return null;
      const res = await fetch(`/api/stock-quote?symbol=${encodeURIComponent(listing.symbol)}`);
      if (!res.ok) return null;
      return (await res.json()) as LiveStockQuoteResponse;
    },
  });

  const hasPulse = isTierEntitled(activePlanId, "pulse_starter");
  const hasMatrix = isTierEntitled(activePlanId, "cx_launch_matrix");
  const hasEnterprise = isTierEntitled(activePlanId, "enterprise_intelligence");

  const handleSaveTicker = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tickerDraft.trim().toUpperCase();
    if (!cleaned) {
      toast.error("Enter a valid stock symbol (e.g. SHP.JO, MSFT, MCO, SPGI).");
      return;
    }
    saveBrandCustomTicker(brandSlug, cleaned);
    setCustomTicker(cleaned);
    setEditingTicker(false);
    toast.success(`Linked ${brandName} to exchange ticker ${cleaned}.`);
  };

  const handleExportIrCsv = () => {
    if (!listing) return;
    const rows = [
      ["Brand", "Ticker", "Exchange", "SOrT Trust Score (%)", "Market Price", "Currency", "1D Change (%)", "30D Change (%)", "Snapshot UTC"],
      [
        brandName,
        listing.symbol,
        listing.exchange,
        String(sotTrustScore),
        quote?.regularMarketPrice != null ? String(quote.regularMarketPrice) : "Exchange Link Only",
        quote?.currency || listing.currency,
        quote?.dayChangePct != null ? String(quote.dayChangePct) : "N/A",
        quote?.monthChangePct != null ? String(quote.monthChangePct) : "N/A",
        new Date().toISOString(),
      ],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${brandSlug}-sort-exchange-intelligence.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded Investor Relations & SOrT Exchange Intelligence CSV.");
  };

  if (!listing) {
    return (
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Public Equity &amp; Exchange Link
            </p>
            <h3 className="mt-0.5 font-display text-base font-bold text-foreground">
              Is <span translate="no" className="notranslate">{brandName}</span> listed on a Stock Exchange?
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Link a ticker from JSE, NYSE, NASDAQ, LSE, NGX, or NSE to track public market performance alongside SOrT customer sentiment.
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setEditingTicker((v) => !v)}
            className="min-h-[38px] shrink-0 text-xs font-bold"
          >
            {editingTicker ? "Cancel" : "Link Exchange Ticker"}
          </Button>
        </div>

        {editingTicker && (
          <form onSubmit={handleSaveTicker} className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Input
              value={tickerDraft}
              onChange={(e) => setTickerDraft(e.target.value.toUpperCase())}
              placeholder="e.g. SHP.JO, MSFT, MCO, SPGI, MANU"
              className="h-9 w-56 font-mono text-xs"
            />
            <Button type="submit" size="sm" className="h-9 bg-[#d6a928] font-black text-slate-950 hover:bg-[#e5b935] text-xs">
              Connect Ticker
            </Button>
          </form>
        )}

        {!compact && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
            {MAJOR_EXCHANGE_DIRECTORY.slice(0, 6).map((ex) => (
              <a
                key={ex.code}
                href={ex.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/50 px-2.5 py-1 text-[11px] font-bold text-foreground hover:border-[#d6a928]"
              >
                <span>{ex.code}</span>
                <ExternalLink className="h-3 w-3 text-muted-foreground" />
              </a>
            ))}
          </div>
        )}
      </section>
    );
  }

  const dayUp = (quote?.dayChangePct ?? 0) >= 0;
  const sentimentVsMarketStatus =
    sotTrustScore >= 75 && (quote?.monthChangePct ?? 0) < 0
      ? "Undervalued Trust Signal (High Consumer Stash vs. Soft Share Price)"
      : sotTrustScore < 55 && (quote?.monthChangePct ?? 0) > 0
        ? "Reputation Risk Warning (Consumer Trash Deficit Ahead of Market)"
        : "Aligned Consumer Sentiment & Market Standing";

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono font-bold text-foreground">
              {listing.exchange}: {listing.symbol}
            </span>
            <span aria-hidden="true">·</span>
            <span>{listing.exchangeName}</span>
          </div>
          <h3 className="mt-1 font-display text-lg font-extrabold text-foreground">
            <span translate="no" className="notranslate">{brandName}</span> Stock Exchange &amp; SOrT Performance
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="h-8 gap-1 text-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            <span>Refresh</span>
          </Button>
          <a
            href={listing.officialExchangeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-border bg-secondary/60 px-2.5 py-1 text-xs font-bold text-foreground hover:border-[#d6a928]"
          >
            <span>{listing.exchange} Portal</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a
            href={listing.yahooFinanceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-border bg-secondary/60 px-2.5 py-1 text-xs font-bold text-foreground hover:border-[#d6a928]"
          >
            <span>Live Quote</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {!compact && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingTicker((v) => !v)}
              className="h-8 text-xs font-semibold"
            >
              Change Ticker
            </Button>
          )}
        </div>
      </div>

      {editingTicker && (
        <form onSubmit={handleSaveTicker} className="mt-3 flex flex-wrap items-center gap-2 border-b border-border pb-3">
          <Input
            value={tickerDraft}
            onChange={(e) => setTickerDraft(e.target.value.toUpperCase())}
            placeholder="e.g. SHP.JO, MSFT, MCO"
            className="h-9 w-48 font-mono text-xs"
          />
          <Button type="submit" size="sm" className="h-9 bg-[#d6a928] font-black text-slate-950 hover:bg-[#e5b935] text-xs">
            Update Symbol
          </Button>
        </form>
      )}

      {/* Primary Metrics Strip (Tabular Figures) */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Market Price
          </p>
          <p className="mt-1 font-mono text-lg font-black tabular-nums text-foreground">
            {quote?.liveQuoteAvailable && quote.regularMarketPrice != null
              ? `${quote.regularMarketPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${quote.currency || listing.currency}`
              : "See Exchange"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            1-Day Change
          </p>
          <p
            className={cn(
              "mt-1 flex items-center gap-1 font-mono text-lg font-black tabular-nums",
              quote?.dayChangePct == null
                ? "text-muted-foreground"
                : dayUp
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400",
            )}
          >
            {quote?.dayChangePct != null ? (
              <>
                {dayUp ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                <span>
                  {dayUp ? "+" : ""}
                  {quote.dayChangePct}%
                </span>
              </>
            ) : (
              <span>Delayed</span>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            SOrT Public Trust
          </p>
          <p className="mt-1 font-mono text-lg font-black tabular-nums text-[#b88914] dark:text-[#f5d061]">
            {sotTrustScore}%
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            30-Day Trend
          </p>
          <p className="mt-1 font-mono text-lg font-black tabular-nums text-foreground">
            {!hasPulse && !compact ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
                <Lock className="h-3.5 w-3.5 text-[#d6a928]" /> Tier 1+
              </span>
            ) : quote?.monthChangePct != null ? (
              `${quote.monthChangePct >= 0 ? "+" : ""}${quote.monthChangePct}%`
            ) : (
              "Via Link"
            )}
          </p>
        </div>
      </div>

      {/* Paid-Tier Entitlement Strip for Listed Companies */}
      {!compact && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs">
              <p className="font-bold text-foreground flex items-center gap-1.5">
                <BarChart2 className="h-4 w-4 text-[#d6a928]" />
                {hasMatrix
                  ? `Sentiment-to-Share Divergence Signal: ${sentimentVsMarketStatus}`
                  : "Public Exchange Link Active — Unlock Tier 2 for SOrT Sentiment vs. Share-Price Divergence Alerts"}
              </p>
              {quote?.note && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">{quote.note}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {hasEnterprise ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleExportIrCsv}
                  className="gap-1.5 bg-[#d6a928] font-black text-slate-950 hover:bg-[#e5b935] text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Export IR / ESG CSV
                </Button>
              ) : (
                onUpgradeTier && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onUpgradeTier}
                    className="gap-1.5 border-[#d6a928]/50 text-xs font-bold"
                  >
                    <Building2 className="h-3.5 w-3.5 text-[#d6a928]" />
                    {hasPulse ? "Upgrade for Divergence & IR Export" : "Unlock Market Telemetry Tiers"}
                  </Button>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
