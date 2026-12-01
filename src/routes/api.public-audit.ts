import { createFileRoute } from "@tanstack/react-router";
import { resolveBusinessRegistry } from "@/lib/business-registries";
import { resolveBrandStockListing } from "@/lib/stock-exchanges";
import { TRADITIONAL_RATING_AGENCIES } from "@/lib/rating-agency-audit";
import { SEEDED_WEB_AUTHORITY_PLATFORMS, computeWebAuthorityScore } from "@/lib/web-authority";

export const Route = createFileRoute("/api/public-audit")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const rawSlug = (url.searchParams.get("slug") || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "")
          .slice(0, 120);

        if (!rawSlug) {
          return Response.json(
            {
              error: "Query parameter ?slug=<brand-slug> is required.",
              example: "/api/public-audit?slug=microsoft",
            },
            { status: 400, headers: { "cache-control": "no-store" } },
          );
        }

        const stockListing = resolveBrandStockListing(rawSlug);
        const webSeed = SEEDED_WEB_AUTHORITY_PLATFORMS.find((s) => s.slug === rawSlug);
        const ratingAgency = TRADITIONAL_RATING_AGENCIES.find((a) => a.brandSlug === rawSlug);
        const registry = resolveBusinessRegistry(
          stockListing?.exchange === "JSE"
            ? "ZA"
            : stockListing?.exchange === "LSE"
              ? "GB"
              : webSeed?.originCountry || "US",
        );

        return Response.json(
          {
            schema: "sot.public-accountability-audit.v1",
            slug: rawSlug,
            generatedAt: new Date().toISOString(),
            piiIncluded: false,
            methodology: {
              authoritySignals: [
                "Web Reach & Infrastructure (40%)",
                "Citizen Trust Sentiment (40%)",
                "Brand Accountability & Custody Verification (20%)",
              ],
              ballotIntegrity: "SHA-256 Receipt + Optional Zero-PII Passport Attestation",
            },
            corporateRegistry: registry,
            publicEquity: stockListing
              ? {
                  symbol: stockListing.symbol,
                  exchange: stockListing.exchange,
                  exchangeName: stockListing.exchangeName,
                  officialPortal: stockListing.officialExchangeUrl,
                }
              : null,
            webAuthorityBaseline: webSeed
              ? {
                  domain: webSeed.domain,
                  category: webSeed.category,
                  authorityScore: computeWebAuthorityScore({
                    reach: webSeed.reachBaseline,
                    trust: webSeed.trustBaseline,
                    accountability: webSeed.accountabilityBaseline,
                  }),
                  dailyReachTier: webSeed.dailyReachLabel,
                }
              : null,
            ratingAgencyWatchdog: ratingAgency
              ? {
                  name: ratingAgency.name,
                  ticker: `${ratingAgency.exchange}: ${ratingAgency.tickerSymbol}`,
                  neutralityBaselinePct: ratingAgency.neutralityBaselinePct,
                  sourceTransparencyBaselinePct: ratingAgency.sourceTransparencyBaselinePct,
                  publicCritiques: ratingAgency.knownCritiques,
                }
              : null,
          },
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "public, max-age=60",
            },
          },
        );
      },
    },
  },
});
