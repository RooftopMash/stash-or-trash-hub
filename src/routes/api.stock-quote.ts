import { createFileRoute } from "@tanstack/react-router";

export interface LiveStockQuoteResponse {
  symbol: string;
  liveQuoteAvailable: boolean;
  exchangeName: string | null;
  currency: string | null;
  regularMarketPrice: number | null;
  previousClose: number | null;
  dayChangePct: number | null;
  monthChangePct: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  recentCloses: number[];
  marketState: string | null;
  fetchedAt: string;
  note?: string;
}

const SYMBOL_ALLOWLIST = /^[A-Z0-9.\-^=]{1,16}$/;

export const Route = createFileRoute("/api/stock-quote")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const rawSymbol = (url.searchParams.get("symbol") || "").trim().toUpperCase();

        if (!rawSymbol || !SYMBOL_ALLOWLIST.test(rawSymbol)) {
          return new Response(
            JSON.stringify({ error: "Enter a valid stock ticker symbol (e.g. SHP.JO, MSFT, MCO)." }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        }

        const endpoint = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
          rawSymbol,
        )}?range=1mo&interval=1d`;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);

        try {
          const res = await fetch(endpoint, {
            signal: controller.signal,
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; SOrT-MarketPulse/1.0)",
              Accept: "application/json",
            },
          });

          if (!res.ok) {
            const fallback: LiveStockQuoteResponse = {
              symbol: rawSymbol,
              liveQuoteAvailable: false,
              exchangeName: null,
              currency: null,
              regularMarketPrice: null,
              previousClose: null,
              dayChangePct: null,
              monthChangePct: null,
              fiftyTwoWeekHigh: null,
              fiftyTwoWeekLow: null,
              recentCloses: [],
              marketState: null,
              fetchedAt: new Date().toISOString(),
              note: `Exchange feed returned HTTP ${res.status}. Use the direct official stock exchange link below.`,
            };
            return new Response(JSON.stringify(fallback), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          }

          const json = (await res.json()) as {
            chart?: {
              result?: Array<{
                meta?: {
                  symbol?: string;
                  currency?: string;
                  fullExchangeName?: string;
                  exchangeName?: string;
                  regularMarketPrice?: number;
                  chartPreviousClose?: number;
                  previousClose?: number;
                  fiftyTwoWeekHigh?: number;
                  fiftyTwoWeekLow?: number;
                  marketState?: string;
                };
                indicators?: {
                  quote?: Array<{ close?: Array<number | null> }>;
                };
              }>;
            };
          };

          const result = json.chart?.result?.[0];
          const meta = result?.meta;
          const rawCloses = result?.indicators?.quote?.[0]?.close ?? [];
          const recentCloses = rawCloses
            .filter((v): v is number => typeof v === "number" && Number.isFinite(v))
            .slice(-20);

          const currentPrice =
            typeof meta?.regularMarketPrice === "number"
              ? meta.regularMarketPrice
              : recentCloses[recentCloses.length - 1] ?? null;

          const prevClose =
            typeof meta?.previousClose === "number"
              ? meta.previousClose
              : typeof meta?.chartPreviousClose === "number"
                ? meta.chartPreviousClose
                : recentCloses.length >= 2
                  ? recentCloses[recentCloses.length - 2]
                  : null;

          const firstClose = recentCloses[0] ?? null;
          const dayChangePct =
            currentPrice != null && prevClose != null && prevClose > 0
              ? Number((((currentPrice - prevClose) / prevClose) * 100).toFixed(2))
              : null;
          const monthChangePct =
            currentPrice != null && firstClose != null && firstClose > 0
              ? Number((((currentPrice - firstClose) / firstClose) * 100).toFixed(2))
              : null;

          const payload: LiveStockQuoteResponse = {
            symbol: meta?.symbol || rawSymbol,
            liveQuoteAvailable: currentPrice !== null,
            exchangeName: meta?.fullExchangeName || meta?.exchangeName || null,
            currency: meta?.currency || null,
            regularMarketPrice: currentPrice,
            previousClose: prevClose,
            dayChangePct,
            monthChangePct,
            fiftyTwoWeekHigh:
              typeof meta?.fiftyTwoWeekHigh === "number" ? meta.fiftyTwoWeekHigh : null,
            fiftyTwoWeekLow:
              typeof meta?.fiftyTwoWeekLow === "number" ? meta.fiftyTwoWeekLow : null,
            recentCloses,
            marketState: meta?.marketState || null,
            fetchedAt: new Date().toISOString(),
          };

          return new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch {
          const fallback: LiveStockQuoteResponse = {
            symbol: rawSymbol,
            liveQuoteAvailable: false,
            exchangeName: null,
            currency: null,
            regularMarketPrice: null,
            previousClose: null,
            dayChangePct: null,
            monthChangePct: null,
            fiftyTwoWeekHigh: null,
            fiftyTwoWeekLow: null,
            recentCloses: [],
            marketState: null,
            fetchedAt: new Date().toISOString(),
            note: "Live exchange feed timed out — open the official stock exchange link directly.",
          };
          return new Response(JSON.stringify(fallback), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } finally {
          clearTimeout(timer);
        }
      },
    },
  },
});
