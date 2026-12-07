"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Globe2, BadgeCheck, Plus, Layers, Scan, Download, Sparkles, Loader2, Video, Radio } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandLogo } from "@/components/BrandLogo";
import { WebsiteUrlRanker } from "@/components/WebsiteUrlRanker";
import { ProductScannerModal } from "@/components/ProductScannerModal";
import { LiveBroadcastModal } from "@/components/LiveBroadcastModal";
import { brandCategory, categoryClass, categoryOptions, matchesCategory } from "@/lib/categories";
import { countryFlag, countryName, countryOptions, normalizeCountryCode } from "@/lib/geo";
import { BRAND_TIERS, type BrandTierFilter, getBrandTier, getTierInfo, matchesTier, compareBrandTiers } from "@/lib/brandTiers";
import {
  publishBrandsFromWikidata,
  searchGlobalEntitiesOnWikidata,
  SUPPORTED_IMPORT_COUNTRIES,
  type Candidate,
} from "@/lib/wikidata-import";
import { inspectAndAutoIndexWebsite, saveAutoIndexedBrand } from "@/lib/site-rater";
import { useCountry } from "@/hooks/useCountry";
import { extractRegistrableDomain, isBrandAutoSourced } from "@/lib/brand-domain-verification";
import type { Brand } from "@/lib/brands";
import { cn } from "@/lib/utils";

type Country = { cca2: string; name: { common: string }; flags: { png?: string; svg?: string } };

const fallbackCountries: Country[] = countryOptions([]).map((cca2) => ({
  cca2,
  name: { common: countryName(cca2) },
  flags: {},
}));

async function fetchCountries(): Promise<Country[]> {
  return fallbackCountries;
}

function Flag({ country, code, className }: { country?: Country; code?: string | null; className?: string }) {
  const iso = country?.cca2 ?? code ?? null;
  const emoji = countryFlag(iso);
  return (
    <span aria-hidden="true" className={cn("text-lg leading-none", className)}>
      {emoji || "🌐"}
    </span>
  );
}

function logoDomain(brand: Brand) {
  if (brand.website) {
    try {
      return new URL(brand.website.startsWith("http") ? brand.website : `https://${brand.website}`)
        .hostname;
    } catch {
      return null;
    }
  }
  return null;
}

export function BrandDirectory({ brands, user }: { brands: Brand[]; user: unknown }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const visitorCountry = useCountry();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [countryCode, setCountryCode] = useState("ALL");
  const [category, setCategory] = useState("All categories");
  const [tier, setTier] = useState<BrandTierFilter>("All tiers");
  const [sortBy, setSortBy] = useState<"tier" | "trust" | "name">("tier");
  const [sourcingCountry, setSourcingCountry] = useState("ZA");
  const [sourcing, setSourcing] = useState(false);
  const [crawlingMissing, setCrawlingMissing] = useState(false);
  const [globalHits, setGlobalHits] = useState<Candidate[]>([]);
  const [searchingGlobal, setSearchingGlobal] = useState(false);

  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 2) {
      setGlobalHits([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingGlobal(true);
      try {
        const hits = await searchGlobalEntitiesOnWikidata(clean, 6);
        if (!cancelled) {
          const existingSlugs = new Set(brands.map((b) => b.slug.toLowerCase()));
          setGlobalHits(hits.filter((h) => !existingSlugs.has(h.slug.toLowerCase())));
        }
      } finally {
        if (!cancelled) setSearchingGlobal(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, brands]);

  const handleOnboardGlobalCandidate = async (cand: Candidate) => {
    const activeCountry = (countryCode !== "ALL" ? countryCode : visitorCountry || "GLOBAL").toUpperCase();
    const newBrand: Brand = {
      id: `auto-wd-${cand.slug}-${Date.now()}`,
      owner_id: (user as { id?: string } | null)?.id || "system",
      name: cand.name,
      slug: cand.slug,
      description: cand.description,
      logo_url: cand.logo_url,
      website: cand.website,
      category: cand.category || "Consumer Brand",
      country: activeCountry,
      verified: false,
      trust_score: 72,
      created_at: new Date().toISOString(),
      signedLogoUrl: cand.logo_url,
      ownerName: "Auto-Sourced via Wikidata (Unclaimed)",
      isAutoSourced: true,
      claimStatus: "unclaimed",
    };
    saveAutoIndexedBrand(newBrand);
    await queryClient.invalidateQueries({ queryKey: ["brands"] });
    await queryClient.invalidateQueries({ queryKey: ["local-brands"] });
    toast.success(`Added "${cand.name}" to SOrT! Brands can claim ownership via corporate domain.`);
    void navigate({ to: "/brands/$slug", params: { slug: newBrand.slug } });
  };

  const handleCrawlMissingQuery = async () => {
    const target = query.trim();
    if (!target) return;
    setCrawlingMissing(true);
    try {
      const inspected = await inspectAndAutoIndexWebsite({
        rawUrlOrName: target,
        countryCode: (countryCode !== "ALL" ? countryCode : visitorCountry || "ZA").toUpperCase(),
        userId: (user as { id?: string } | null)?.id,
      });
      await queryClient.invalidateQueries({ queryKey: ["brands"] });
      await queryClient.invalidateQueries({ queryKey: ["local-brands"] });
      toast.success(`Crawled & added ${inspected.brand.name} to SOrT!`);
      void navigate({ to: "/brands/$slug", params: { slug: inspected.brand.slug } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not crawl website for that brand.");
    } finally {
      setCrawlingMissing(false);
    }
  };

  const handleSourceCountryBrands = async (targetCountry?: string, searchKeyword?: string) => {
    const code = (targetCountry && targetCountry !== "ALL" ? targetCountry : sourcingCountry).toUpperCase();
    setSourcing(true);
    try {
      const ownerId = (user as { id?: string } | null)?.id ?? "admin-wikidata-importer";
      const res = await publishBrandsFromWikidata({
        countryCode: code,
        limit: 40,
        ownerId,
        searchQuery: searchKeyword?.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["brands"] });
      await queryClient.invalidateQueries({ queryKey: ["local-brands"] });
      setCountryCode(code);
      toast.success(
        res.published > 0
          ? `Sourced ${res.published} brands for ${countryName(code) || code} (${res.sourceSummary ?? "Wikidata"}).`
          : `Loaded verified ${countryName(code) || code} brands (${res.skipped} already in directory).`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not source brands for country.");
    } finally {
      setSourcing(false);
    }
  };
  const countriesQuery = useQuery({
    queryKey: ["countries"],
    queryFn: fetchCountries,
    staleTime: 86_400_000,
    retry: 1,
  });
  const countries =
    countriesQuery.data
      ?.filter((item) => item.cca2)
      .sort((a, b) => a.name.common.localeCompare(b.name.common)) ?? fallbackCountries;
  const countryMap = useMemo(
    () => new Map(countries.map((country) => [country.cca2, country])),
    [countries],
  );
  const categories = useMemo(
    () => categoryOptions(brands.map((brand) => brandCategory(brand.name, brand.category))),
    [brands],
  );
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return brands
      .filter((brand) => {
        const code = normalizeCountryCode(brand.country);
        const brandTier = getBrandTier(brand.name, brand.category);
        const text = `${brand.name} ${brand.website ?? ""} ${brand.description ?? ""} ${brand.category ?? ""} ${countryName(code)} ${brandTier}`.toLowerCase();
        return (
          (!term || text.includes(term)) &&
          (countryCode === "ALL" || code === countryCode) &&
          matchesCategory(brandCategory(brand.name, brand.category), category) &&
          (tier === "All tiers" || matchesTier(brandTier, tier))
        );
      })
      .sort((a, b) => {
        if (sortBy === "tier") {
          const tierComp = compareBrandTiers(
            getBrandTier(a.name, a.category),
            getBrandTier(b.name, b.category),
          );
          if (tierComp !== 0) return tierComp;
          return (Number(b.trust_score) || 0) - (Number(a.trust_score) || 0);
        }
        if (sortBy === "trust") {
          return (Number(b.trust_score) || 0) - (Number(a.trust_score) || 0);
        }
        return a.name.localeCompare(b.name);
      });
  }, [brands, category, countryCode, tier, query, sortBy]);

  return (
    <section className="flex flex-col gap-6 overflow-x-clip">
      <WebsiteUrlRanker brands={brands} />

      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-[#b88914] dark:text-[#f5d061]">
            External Rating Agencies · Surveys, Inspections &amp; Institutional Ballots
          </p>
          <p className="text-xs text-muted-foreground">
            Publish and compare external rating agency submissions, independent audits, or vote in Men&apos;s/Women&apos;s Sports, International Awards &amp; Election Chambers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button asChild size="sm" variant="outline" className="min-h-[36px] text-xs font-bold">
            <Link to="/awards" search={{ view: "agencies" }}>
              External Agency Ledger →
            </Link>
          </Button>
          <Button asChild size="sm" className="min-h-[36px] bg-slate-950 text-[#f5d061] hover:bg-slate-900 dark:bg-[#d6a928] dark:text-slate-950 text-xs font-bold">
            <Link to="/awards" search={{ view: "institutional" }}>
              Elections, Awards &amp; Sports
            </Link>
          </Button>
        </div>
      </div>

      <div className="min-w-0 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
              Global directory
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold">Find a brand anywhere</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Browse {countries.length}+ countries and discover companies by origin.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap w-full lg:w-auto items-center gap-2">
            <Button
              onClick={() => setBroadcastOpen(true)}
              className="min-h-[40px] w-full sm:w-auto justify-center gap-1.5 bg-rose-600 text-white hover:bg-rose-700 font-bold text-xs sm:text-sm"
            >
              <Video className="size-4 shrink-0" />
              <Radio className="size-3.5 shrink-0 animate-pulse" />
              <span>Video Cam / Broadcast Situation</span>
            </Button>
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setScannerOpen(true)}
                className="min-h-[40px] justify-center gap-1.5 border-primary/30 text-primary hover:bg-primary/5 text-xs sm:text-sm"
              >
                <Scan className="size-4 shrink-0" /> <span>Scan / QR</span>
              </Button>
              <Button
                onClick={() => navigate({ to: user ? "/brands/new" : "/auth" })}
                className="min-h-[40px] justify-center gap-1.5 text-xs sm:text-sm"
              >
                <Plus data-icon="inline-start" className="size-4 shrink-0" /> <span>Add a brand</span>
              </Button>
            </div>
          </div>
        </div>
        <div className="mt-4 sm:mt-5 grid gap-3 lg:grid-cols-[1fr_280px]">
          <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">Search brands</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search brands, industries, or countries"
              className="min-w-0 flex-1 bg-transparent text-base sm:text-sm outline-none"
            />
          </label>
          <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-background px-3">
            <Globe2 className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">Filter by country</span>
            <select
              value={countryCode}
              onChange={(event) => {
                setCountryCode(event.target.value);
                setCategory("All categories");
              }}
              className="min-w-0 flex-1 bg-transparent text-base sm:text-sm outline-none"
            >
              <option value="ALL">All countries</option>
              {countries.map((country) => (
                <option key={country.cca2} value={country.cca2}>
                  {country.name.common} ({country.cca2})
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar pr-3 pb-1">
          {categories.map((item) => (
            <button
              key={item}
              onClick={() => setCategory(item)}
              className={cn(
                "min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold",
                category === item
                  ? "bg-foreground text-background"
                  : "bg-secondary text-muted-foreground",
              )}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div className="flex min-w-0 max-w-full items-center gap-2 overflow-x-auto no-scrollbar pr-3 pb-1">
            <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-muted-foreground">
              <Layers className="size-3.5 text-primary" /> Tier:
            </span>
            {BRAND_TIERS.map((item) => {
              const info = item !== "All tiers" ? getTierInfo(item) : null;
              return (
                <button
                  key={item}
                  onClick={() => setTier(item)}
                  className={cn(
                    "flex min-h-[34px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                    tier === item
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-secondary/70 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {info?.pricePoint && (
                    <span className="font-mono text-[10px] opacity-75">{info.pricePoint}</span>
                  )}
                  <span>{item}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-muted-foreground">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "tier" | "trust" | "name")}
              className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground outline-none"
            >
              <option value="tier">By Tier (Luxury → Budget)</option>
              <option value="trust">Highest Trust Score</option>
              <option value="name">Brand Name (A-Z)</option>
            </select>
          </div>
        </div>

        {tier !== "All tiers" && (
          <div className="mt-3 rounded-xl border border-border/80 bg-secondary/30 p-3 text-xs">
            <span className="font-bold text-foreground">
              {getTierInfo(tier).label} ({getTierInfo(tier).pricePoint}):
            </span>{" "}
            <span className="text-muted-foreground">{getTierInfo(tier).description}</span>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#d6a928]/40 bg-slate-950/90 p-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#d6a928]">
              <Sparkles className="size-3.5" />
              <span>Global Brand Sourcing Engine · Wikidata + Country Atlas</span>
            </div>
            <p className="text-xs text-slate-300">
              Source and publish verified national & global brands from any country directly into the live directory.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <select
              value={countryCode !== "ALL" ? countryCode : sourcingCountry}
              onChange={(e) => {
                setSourcingCountry(e.target.value);
                setCountryCode(e.target.value);
              }}
              aria-label="Select country to source brands"
              className="h-10 sm:h-9 w-full sm:w-auto rounded-lg border border-[#d6a928]/40 bg-slate-900 px-2.5 text-xs font-semibold text-white outline-none"
            >
              {SUPPORTED_IMPORT_COUNTRIES.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
              {countries
                .filter((c) => !SUPPORTED_IMPORT_COUNTRIES.some(([sc]) => sc === c.cca2))
                .map((c) => (
                  <option key={c.cca2} value={c.cca2}>
                    {c.name.common} ({c.cca2})
                  </option>
                ))}
            </select>
            <Button
              size="sm"
              disabled={sourcing}
              onClick={() =>
                void handleSourceCountryBrands(
                  countryCode !== "ALL" ? countryCode : sourcingCountry,
                  query,
                )
              }
              className="h-10 sm:h-9 w-full sm:w-auto justify-center gap-1.5 bg-[#d6a928] font-bold text-slate-950 hover:bg-[#e5b935]"
            >
              {sourcing ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
              <span>
                {sourcing
                  ? "Sourcing Brands..."
                  : `Source ${countryName(countryCode !== "ALL" ? countryCode : sourcingCountry) || "Country"} Brands`}
              </span>
            </Button>
          </div>
        </div>
        {query.trim().length >= 2 && (searchingGlobal || globalHits.length > 0) && (
          <div className="mt-4 rounded-2xl border border-[#d6a928]/40 bg-amber-50/40 dark:bg-slate-950/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#b88914] dark:text-[#f5d061]">
                Global Wikidata Entity Discovery · Rate Anything Not Yet Listed
              </p>
              {searchingGlobal && <Loader2 className="size-3.5 animate-spin text-[#d6a928]" />}
            </div>
            {globalHits.length > 0 && (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {globalHits.map((cand) => (
                  <div
                    key={cand.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-3"
                  >
                    <div className="min-w-0">
                      <p translate="no" className="notranslate truncate text-xs font-bold text-foreground">
                        {cand.name}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {cand.category} · {cand.description}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleOnboardGlobalCandidate(cand)}
                      className="h-8 shrink-0 bg-[#d6a928] px-2.5 text-[11px] font-black text-slate-950 hover:bg-[#e5b935]"
                    >
                      Add &amp; Rate
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {countriesQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <Skeleton key={item} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((brand) => {
            const code = normalizeCountryCode(brand.country);
            const country = code ? countryMap.get(code) : undefined;
            const domain = logoDomain(brand);
            return (
              <Link
                key={brand.id}
                to="/brands/$slug"
                params={{ slug: brand.slug }}
                className="group flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <BrandLogo
                    name={brand.name}
                    url={
                      brand.signedLogoUrl ??
                      brand.logo_url ??
                      (domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128` : null)
                    }
                    className="size-14 rounded-2xl text-lg"
                  />
                  <Flag country={country} code={code} className="size-8" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 translate="no" className="notranslate truncate font-display text-lg font-bold">
                      {brand.name}
                    </h3>
                    {brand.verified && <BadgeCheck className="size-4 shrink-0 text-primary" />}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="secondary"
                      className={cn(
                        "text-[10px]",
                        categoryClass(brandCategory(brand.name, brand.category)),
                      )}
                    >
                      {brandCategory(brand.name, brand.category)}
                    </Badge>
                    {(() => {
                      const bTier = getBrandTier(brand.name, brand.category);
                      const tierInfo = getTierInfo(bTier);
                      return (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold leading-none",
                            tierInfo.badgeClass,
                          )}
                          title={`${tierInfo.name} (${tierInfo.pricePoint}): ${tierInfo.description}`}
                        >
                          <span className="font-mono text-[9px] opacity-75">{tierInfo.pricePoint}</span>
                          <span>{tierInfo.shortName}</span>
                        </span>
                      );
                    })()}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-border/50 pt-2 text-xs">
                    <span className="text-muted-foreground font-medium">Ledger:</span>
                    <span className="font-bold text-foreground">{brand.trust_score ?? 0}% Trust</span>
                  </div>

                  <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                    <Flag country={country} code={code} />
                    {country?.name.common ?? countryName(code) ?? "Global"}
                    <span className="text-xs">{code}</span>
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-2 text-[11px]">
                    {brand.claimStatus === "claimed" && brand.verifiedDomain ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                        <BadgeCheck className="size-3.5" /> Verified Owner (@{brand.verifiedDomain})
                      </span>
                    ) : isBrandAutoSourced(brand) ? (
                      <span className="font-semibold text-[#b88914] truncate">
                        Auto-sourced · {extractRegistrableDomain(brand.website) ? `Claim via @${extractRegistrableDomain(brand.website)}` : "Claim Ownership"}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Registered Brand Profile</span>
                    )}
                    <span className="font-bold text-primary shrink-0">Open Hub →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border py-16 text-center px-4">
          <Globe2 className="mx-auto size-8 text-[#d6a928]" />
          <p className="mt-3 font-display text-lg font-bold">
            No brands loaded yet for {countryCode !== "ALL" ? countryName(countryCode) : "this filter"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Pull live brands for {countryCode !== "ALL" ? countryName(countryCode) : "any country"} from Wikidata & our Global Country Atlas in one click.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {query.trim().length > 1 && (
              <Button
                disabled={crawlingMissing}
                onClick={() => void handleCrawlMissingQuery()}
                className="gap-1.5 bg-slate-950 font-bold text-[#f5d061] hover:bg-slate-900 dark:bg-[#d6a928] dark:text-slate-950 dark:hover:bg-[#e5b935]"
              >
                {crawlingMissing ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                <span>
                  {crawlingMissing
                    ? "Crawling Live Website..."
                    : `Crawl, Add & Rate "${query.trim()}" Now`}
                </span>
              </Button>
            )}
            <Button
              disabled={sourcing}
              onClick={() =>
                void handleSourceCountryBrands(
                  countryCode !== "ALL" ? countryCode : sourcingCountry,
                  query,
                )
              }
              className="gap-1.5 bg-[#d6a928] font-bold text-slate-950 hover:bg-[#e5b935]"
            >
              {sourcing ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
              <span>
                {sourcing
                  ? "Fetching from Wikidata..."
                  : `Fetch ${countryCode !== "ALL" ? countryName(countryCode) : countryName(sourcingCountry)} Brands Now`}
              </span>
            </Button>
            {countryCode !== "ALL" && (
              <Button variant="outline" onClick={() => setCountryCode("ALL")}>
                Show All Countries
              </Button>
            )}
          </div>
        </div>
      )}
      {countriesQuery.isError && (
        <p className="text-xs text-muted-foreground">
          Country data could not be refreshed, so a starter country list is being shown.
        </p>
      )}

      <ProductScannerModal open={scannerOpen} onOpenChange={setScannerOpen} />
      <LiveBroadcastModal
        open={broadcastOpen}
        onOpenChange={setBroadcastOpen}
        brandName={query.trim() || "Global Brand Directory Broadcast"}
        brandOwner="Verified Brand & Consumer Directory"
        productName="Brand Counterfeit / CX Situation Broadcast"
        defaultMode="broadcast"
      />
    </section>
  );
}
