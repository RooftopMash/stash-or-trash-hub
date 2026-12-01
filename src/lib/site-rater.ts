import {
  castBrandVote,
  createBrand,
  fetchBrands,
  slugify,
  type Brand,
} from "@/lib/brands";
import { normalizeWebsiteHostname, extractRegistrableDomain } from "@/lib/brand-domain-verification";
import { countryName } from "@/lib/geo";
import type { SiteInspectionPayload } from "@/routes/api.site-inspect";

const AUTO_INDEXED_SITES_KEY = "sot-auto-indexed-brands-v1";
const SITE_VERDICTS_KEY = "sot-localized-site-verdicts-v1";

export interface LocalSiteVerdictEntry {
  brandId: string;
  countryCode: string;
  stashDelta: number;
  trashDelta: number;
  myVerdict: "stash" | "trash";
  updatedAt: string;
}

export function getAutoIndexedBrands(): Brand[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AUTO_INDEXED_SITES_KEY);
    return raw ? (JSON.parse(raw) as Brand[]) : [];
  } catch {
    return [];
  }
}

export function saveAutoIndexedBrand(brand: Brand): Brand {
  if (typeof window === "undefined") return brand;
  try {
    const existing = getAutoIndexedBrands().filter(
      (b) => b.slug.toLowerCase() !== brand.slug.toLowerCase() && b.id !== brand.id,
    );
    window.localStorage.setItem(AUTO_INDEXED_SITES_KEY, JSON.stringify([brand, ...existing]));
    window.dispatchEvent(new CustomEvent("sot-auto-indexed-brands-updated", { detail: brand }));
  } catch {
    /* ignore */
  }
  return brand;
}

export function readLocalizedSiteVerdicts(): Record<string, LocalSiteVerdictEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SITE_VERDICTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LocalSiteVerdictEntry>) : {};
  } catch {
    return {};
  }
}

export function updateAutoIndexedBrandScore(brandId: string, trustScore: number) {
  if (typeof window === "undefined") return;
  try {
    const existing = getAutoIndexedBrands();
    const updated = existing.map((b) =>
      b.id === brandId ? { ...b, trust_score: trustScore } : b,
    );
    window.localStorage.setItem(AUTO_INDEXED_SITES_KEY, JSON.stringify(updated));
  } catch {
    /* ignore */
  }
}

export interface LocalizedSiteRankSummary {
  globalRank: number;
  globalTotal: number;
  localRank: number;
  localTotal: number;
  categoryRank: number;
  categoryTotal: number;
  countryCode: string;
  countryLabel: string;
  trustScore: number;
  stashCount: number;
  trashCount: number;
  myVerdict: "stash" | "trash" | null;
}

export function computeLocalizedSiteRanking(
  target: Brand,
  allBrands: Brand[],
  countryCode: string,
): LocalizedSiteRankSummary {
  const normCountry = (countryCode || "ZA").trim().toUpperCase();
  const localVerdicts = readLocalizedSiteVerdicts();
  const targetVerdict = localVerdicts[target.id];

  const getEffectiveTrust = (b: Brand): number => {
    const localDelta = localVerdicts[b.id];
    const baseTrust = Number(b.trust_score) || 50;
    if (!localDelta) return baseTrust;
    return Math.max(
      5,
      Math.min(
        99,
        baseTrust + localDelta.stashDelta * 3 - localDelta.trashDelta * 4,
      ),
    );
  };

  const sortedGlobal = [...allBrands].sort((a, b) => getEffectiveTrust(b) - getEffectiveTrust(a));
  const globalIndex = sortedGlobal.findIndex(
    (b) => b.id === target.id || b.slug === target.slug,
  );

  // Localized ranking: brands available in the user's region + global digital platforms ranked for that country
  const localPool = sortedGlobal.filter((b) => {
    const bCountry = (b.country ?? "").trim().toUpperCase();
    const isDigital =
      b.category === "AI & Search Platforms" ||
      b.category === "Social Media & Messaging" ||
      Boolean(b.website);
    return bCountry === normCountry || isDigital;
  });
  const localIndex = localPool.findIndex(
    (b) => b.id === target.id || b.slug === target.slug,
  );

  const catPool = sortedGlobal.filter(
    (b) => (b.category || "Other") === (target.category || "Other"),
  );
  const catIndex = catPool.findIndex(
    (b) => b.id === target.id || b.slug === target.slug,
  );

  const effectiveTrust = getEffectiveTrust(target);
  const baseVotes = 24 + (target.name.length % 19);
  const baseStash = Math.round((baseVotes * effectiveTrust) / 100);
  const baseTrash = Math.max(1, baseVotes - baseStash);

  return {
    globalRank: globalIndex >= 0 ? globalIndex + 1 : sortedGlobal.length + 1,
    globalTotal: sortedGlobal.length,
    localRank: localIndex >= 0 ? localIndex + 1 : localPool.length + 1,
    localTotal: localPool.length,
    categoryRank: catIndex >= 0 ? catIndex + 1 : catPool.length + 1,
    categoryTotal: catPool.length,
    countryCode: normCountry,
    countryLabel: countryName(normCountry) || normCountry,
    trustScore: effectiveTrust,
    stashCount: baseStash + (targetVerdict?.stashDelta ?? 0),
    trashCount: baseTrash + (targetVerdict?.trashDelta ?? 0),
    myVerdict: targetVerdict?.myVerdict ?? null,
  };
}

export interface InspectedBrandResult {
  brand: Brand;
  inspection: SiteInspectionPayload;
  newlyIndexed: boolean;
}

export async function inspectAndAutoIndexWebsite(input: {
  rawUrlOrName: string;
  countryCode: string;
  userId?: string | null;
}): Promise<InspectedBrandResult> {
  const cleaned = input.rawUrlOrName.trim();
  if (!cleaned) {
    throw new Error("Paste any website URL or platform name (e.g. chatgpt.com or tiktok.com).");
  }

  // Convert bare brand name into a probable .com domain if no dot is supplied
  const candidateUrl = cleaned.includes(".")
    ? cleaned
    : `${cleaned.toLowerCase().replace(/[^a-z0-9-]/g, "")}.com`;

  const response = await fetch("/api/site-inspect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: candidateUrl }),
  });

  const data = (await response.json()) as SiteInspectionPayload & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || "Could not crawl this website address.");
  }

  const allBrands = await fetchBrands();
  const targetDomain = extractRegistrableDomain(data.url) || data.registrableDomain;
  const targetHost = normalizeWebsiteHostname(data.url) || data.hostname;

  const existing = allBrands.find((b) => {
    const bDomain = extractRegistrableDomain(b.website);
    const bHost = normalizeWebsiteHostname(b.website);
    return (
      (bDomain && bDomain === targetDomain) ||
      (bHost && bHost === targetHost) ||
      b.slug === slugify(data.siteName) ||
      b.name.toLowerCase() === data.siteName.toLowerCase()
    );
  });

  if (existing) {
    return {
      brand: {
        ...existing,
        website: existing.website || data.url,
        signedLogoUrl: existing.signedLogoUrl || data.faviconUrl || existing.logo_url,
      },
      inspection: data,
      newlyIndexed: false,
    };
  }

  const initialTrust = data.reachable && data.httpsEnforced ? (data.hasHsts ? 76 : 68) : 52;
  const slugBase = slugify(data.siteName || targetDomain.replace(/\./g, "-")) || "web-platform";

  const newBrand: Brand = {
    id: `auto-web-${slugBase}-${Date.now()}`,
    owner_id: input.userId || "system",
    name: data.siteName || targetDomain,
    slug: slugBase,
    description: data.description,
    logo_url: data.faviconUrl,
    website: data.url,
    category: data.category,
    country: (input.countryCode || "ZA").toUpperCase(),
    verified: data.httpsEnforced && data.reachable,
    trust_score: initialTrust,
    created_at: new Date().toISOString(),
    signedLogoUrl: data.faviconUrl,
    ownerName: `Auto-Crawled (${data.platformType})`,
    isAutoSourced: true,
    claimStatus: "unclaimed",
  };

  saveAutoIndexedBrand(newBrand);

  if (input.userId) {
    try {
      await createBrand({
        ownerId: input.userId,
        name: newBrand.name,
        description: newBrand.description || "",
        website: newBrand.website || data.url,
        category: newBrand.category || "Platform & Marketplace",
        country: newBrand.country || "ZA",
        logo: null,
      });
    } catch {
      /* Auto-indexed local persistence remains active */
    }
  }

  return {
    brand: newBrand,
    inspection: data,
    newlyIndexed: true,
  };
}

export async function voteOnInspectedSite(input: {
  brand: Brand;
  verdict: "stash" | "trash";
  countryCode: string;
  userId?: string | null;
}) {
  if (typeof window !== "undefined") {
    const existingMap = readLocalizedSiteVerdicts();
    const prev = existingMap[input.brand.id];
    const nextEntry: LocalSiteVerdictEntry = {
      brandId: input.brand.id,
      countryCode: (input.countryCode || "ZA").toUpperCase(),
      stashDelta:
        input.verdict === "stash"
          ? (prev?.stashDelta ?? 0) + (prev?.myVerdict === "stash" ? 0 : 1)
          : Math.max(0, (prev?.stashDelta ?? 0) - (prev?.myVerdict === "stash" ? 1 : 0)),
      trashDelta:
        input.verdict === "trash"
          ? (prev?.trashDelta ?? 0) + (prev?.myVerdict === "trash" ? 0 : 1)
          : Math.max(0, (prev?.trashDelta ?? 0) - (prev?.myVerdict === "trash" ? 1 : 0)),
      myVerdict: input.verdict,
      updatedAt: new Date().toISOString(),
    };
    existingMap[input.brand.id] = nextEntry;
    try {
      window.localStorage.setItem(SITE_VERDICTS_KEY, JSON.stringify(existingMap));
    } catch {
      /* ignore */
    }
  }

  if (input.userId) {
    await castBrandVote(input.brand.id, input.userId, input.verdict);
  }
}
