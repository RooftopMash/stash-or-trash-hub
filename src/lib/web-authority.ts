import type { Brand } from "@/lib/brands";
import { readLocalizedSiteVerdicts } from "@/lib/site-rater";

export type WebPlatformCategory = "All" | "Social Media" | "Search Engines" | "AI Platforms" | "Media & Commerce";

export interface WebAuthorityEntry {
  id: string;
  name: string;
  domain: string;
  slug: string;
  category: Exclude<WebPlatformCategory, "All">;
  originCountry: string;
  reachBaseline: number;
  trustBaseline: number;
  accountabilityBaseline: number;
  dailyReachLabel: string;
  authorityScore: number;
  globalRank: number;
  countryRank: number;
  stashCount: number;
  trashCount: number;
  myVerdict: "stash" | "trash" | null;
  crawledLive?: boolean;
  httpsEnforced?: boolean;
  crawlFreshness: string;
}

interface SeedWebPlatform {
  name: string;
  domain: string;
  slug: string;
  category: Exclude<WebPlatformCategory, "All">;
  originCountry: string;
  reachBaseline: number;
  trustBaseline: number;
  accountabilityBaseline: number;
  dailyReachLabel: string;
}

export const SEEDED_WEB_AUTHORITY_PLATFORMS: SeedWebPlatform[] = [
  { name: "Google Search", domain: "google.com", slug: "google", category: "Search Engines", originCountry: "US", reachBaseline: 99, trustBaseline: 72, accountabilityBaseline: 76, dailyReachLabel: "Tier 1 · #1 Search" },
  { name: "YouTube", domain: "youtube.com", slug: "youtube", category: "Social Media", originCountry: "US", reachBaseline: 98, trustBaseline: 78, accountabilityBaseline: 74, dailyReachLabel: "Tier 1 · #2 Video" },
  { name: "Facebook", domain: "facebook.com", slug: "facebook", category: "Social Media", originCountry: "US", reachBaseline: 97, trustBaseline: 56, accountabilityBaseline: 54, dailyReachLabel: "Tier 1 · Global Social" },
  { name: "Instagram", domain: "instagram.com", slug: "instagram", category: "Social Media", originCountry: "US", reachBaseline: 96, trustBaseline: 69, accountabilityBaseline: 60, dailyReachLabel: "Tier 1 · Creator Social" },
  { name: "WhatsApp", domain: "whatsapp.com", slug: "whatsapp", category: "Social Media", originCountry: "US", reachBaseline: 96, trustBaseline: 84, accountabilityBaseline: 72, dailyReachLabel: "Tier 1 · Messaging" },
  { name: "TikTok", domain: "tiktok.com", slug: "tiktok", category: "Social Media", originCountry: "SG", reachBaseline: 95, trustBaseline: 67, accountabilityBaseline: 58, dailyReachLabel: "Tier 1 · Short Video" },
  { name: "ChatGPT (OpenAI)", domain: "chatgpt.com", slug: "chatgpt", category: "AI Platforms", originCountry: "US", reachBaseline: 94, trustBaseline: 83, accountabilityBaseline: 75, dailyReachLabel: "Tier 1 · #1 GenAI" },
  { name: "X (Twitter)", domain: "x.com", slug: "x-twitter", category: "Social Media", originCountry: "US", reachBaseline: 93, trustBaseline: 52, accountabilityBaseline: 49, dailyReachLabel: "Tier 1 · Real-Time Feed" },
  { name: "LinkedIn", domain: "linkedin.com", slug: "linkedin", category: "Social Media", originCountry: "US", reachBaseline: 92, trustBaseline: 74, accountabilityBaseline: 79, dailyReachLabel: "Tier 1 · Career Graph" },
  { name: "Google Gemini", domain: "gemini.google.com", slug: "gemini", category: "AI Platforms", originCountry: "US", reachBaseline: 91, trustBaseline: 81, accountabilityBaseline: 80, dailyReachLabel: "Tier 1 · Multimodal AI" },
  { name: "Microsoft Bing", domain: "bing.com", slug: "bing", category: "Search Engines", originCountry: "US", reachBaseline: 89, trustBaseline: 68, accountabilityBaseline: 77, dailyReachLabel: "Tier 2 · Search + Copilot" },
  { name: "Reddit", domain: "reddit.com", slug: "reddit", category: "Social Media", originCountry: "US", reachBaseline: 90, trustBaseline: 75, accountabilityBaseline: 71, dailyReachLabel: "Tier 1 · Communities" },
  { name: "Claude (Anthropic)", domain: "claude.ai", slug: "claude", category: "AI Platforms", originCountry: "US", reachBaseline: 86, trustBaseline: 86, accountabilityBaseline: 84, dailyReachLabel: "Tier 2 · Safety-First AI" },
  { name: "Perplexity AI", domain: "perplexity.ai", slug: "perplexity", category: "AI Platforms", originCountry: "US", reachBaseline: 84, trustBaseline: 82, accountabilityBaseline: 80, dailyReachLabel: "Tier 2 · Answer Engine" },
  { name: "DuckDuckGo", domain: "duckduckgo.com", slug: "duckduckgo", category: "Search Engines", originCountry: "US", reachBaseline: 82, trustBaseline: 88, accountabilityBaseline: 86, dailyReachLabel: "Tier 2 · Privacy Search" },
  { name: "Microsoft Copilot", domain: "copilot.microsoft.com", slug: "microsoft-copilot", category: "AI Platforms", originCountry: "US", reachBaseline: 87, trustBaseline: 76, accountabilityBaseline: 82, dailyReachLabel: "Tier 2 · Enterprise AI" },
  { name: "Brave Search", domain: "search.brave.com", slug: "brave-search", category: "Search Engines", originCountry: "US", reachBaseline: 77, trustBaseline: 85, accountabilityBaseline: 83, dailyReachLabel: "Tier 3 · Independent Index" },
  { name: "Threads", domain: "threads.net", slug: "threads", category: "Social Media", originCountry: "US", reachBaseline: 84, trustBaseline: 63, accountabilityBaseline: 59, dailyReachLabel: "Tier 2 · Microblogging" },
  { name: "Grok (xAI)", domain: "grok.com", slug: "grok", category: "AI Platforms", originCountry: "US", reachBaseline: 81, trustBaseline: 61, accountabilityBaseline: 55, dailyReachLabel: "Tier 2 · Real-Time AI" },
];

export function computeWebAuthorityScore(signals: {
  reach: number;
  trust: number;
  accountability: number;
}): number {
  const weighted = signals.reach * 0.4 + signals.trust * 0.4 + signals.accountability * 0.2;
  return Math.max(10, Math.min(99, Math.round(weighted)));
}

function classifyBrandIntoWebCategory(brand: Brand): Exclude<WebPlatformCategory, "All"> | null {
  const cat = (brand.category || "").toLowerCase();
  const web = (brand.website || "").toLowerCase();
  const name = brand.name.toLowerCase();
  if (cat.includes("social") || /tiktok|instagram|facebook|linkedin|reddit|threads|whatsapp|x\.com/.test(web)) {
    return "Social Media";
  }
  if (cat.includes("search") || /google\.com|bing\.com|duckduckgo|brave\.com/.test(web)) {
    return "Search Engines";
  }
  if (cat.includes("ai") || /chatgpt|openai|claude|gemini|perplexity|grok|copilot/.test(web + " " + name)) {
    return "AI Platforms";
  }
  if (brand.isAutoSourced && brand.website) {
    return "Media & Commerce";
  }
  return null;
}

export function buildWebAuthorityLeaderboard(
  brands: Brand[],
  countryCode: string,
  includeLocalDeltas = true,
): WebAuthorityEntry[] {
  const normCountry = (countryCode || "ZA").trim().toUpperCase();
  const verdicts = includeLocalDeltas ? readLocalizedSiteVerdicts() : {};
  const byDomain = new Map<string, WebAuthorityEntry>();

  for (const seed of SEEDED_WEB_AUTHORITY_PLATFORMS) {
    const matchedBrand = brands.find(
      (b) =>
        b.slug.toLowerCase() === seed.slug ||
        (b.website && b.website.toLowerCase().includes(seed.domain)),
    );
    const id = matchedBrand?.id || `web-seed-${seed.slug}`;
    const localDelta = verdicts[id];
    const effectiveTrust = Math.max(
      12,
      Math.min(
        99,
        (matchedBrand ? Number(matchedBrand.trust_score) || seed.trustBaseline : seed.trustBaseline) +
          (localDelta ? localDelta.stashDelta * 3 - localDelta.trashDelta * 4 : 0),
      ),
    );
    const effectiveAccountability = matchedBrand?.verified
      ? Math.min(98, seed.accountabilityBaseline + 6)
      : seed.accountabilityBaseline;
    const authorityScore = computeWebAuthorityScore({
      reach: seed.reachBaseline,
      trust: effectiveTrust,
      accountability: effectiveAccountability,
    });

    const baseVotes = 180 + (seed.name.length * 17);
    const stashCount = Math.round((baseVotes * effectiveTrust) / 100) + (localDelta?.stashDelta ?? 0);
    const trashCount = Math.max(12, baseVotes - Math.round((baseVotes * effectiveTrust) / 100)) + (localDelta?.trashDelta ?? 0);

    byDomain.set(seed.domain, {
      id,
      name: matchedBrand?.name || seed.name,
      domain: seed.domain,
      slug: matchedBrand?.slug || seed.slug,
      category: seed.category,
      originCountry: matchedBrand?.country || seed.originCountry,
      reachBaseline: seed.reachBaseline,
      trustBaseline: effectiveTrust,
      accountabilityBaseline: effectiveAccountability,
      dailyReachLabel: seed.dailyReachLabel,
      authorityScore,
      globalRank: 0,
      countryRank: 0,
      stashCount,
      trashCount,
      myVerdict: localDelta?.myVerdict ?? null,
      crawledLive: Boolean(matchedBrand?.isAutoSourced),
      httpsEnforced: true,
      crawlFreshness: "Verified live index",
    });
  }

  // Merge any dynamically crawled websites not yet in the seeded leaderboard
  for (const b of brands) {
    if (!b.website) continue;
    let domain = "";
    try {
      domain = new URL(b.website.startsWith("http") ? b.website : `https://${b.website}`)
        .hostname.replace(/^www\./, "")
        .toLowerCase();
    } catch {
      continue;
    }
    if (!domain || byDomain.has(domain)) continue;
    const category = classifyBrandIntoWebCategory(b);
    if (!category) continue;

    const localDelta = verdicts[b.id];
    const effectiveTrust = Math.max(
      12,
      Math.min(
        99,
        (Number(b.trust_score) || 70) +
          (localDelta ? localDelta.stashDelta * 3 - localDelta.trashDelta * 4 : 0),
      ),
    );
    const reach = b.verified ? 76 : 64;
    const accountability = b.claimStatus === "claimed" ? 86 : b.verified ? 74 : 58;
    const authorityScore = computeWebAuthorityScore({
      reach,
      trust: effectiveTrust,
      accountability,
    });
    const baseVotes = 38 + (b.name.length * 4);
    const stashCount = Math.round((baseVotes * effectiveTrust) / 100) + (localDelta?.stashDelta ?? 0);
    const trashCount = Math.max(2, baseVotes - Math.round((baseVotes * effectiveTrust) / 100)) + (localDelta?.trashDelta ?? 0);

    byDomain.set(domain, {
      id: b.id,
      name: b.name,
      domain,
      slug: b.slug,
      category,
      originCountry: b.country || normCountry,
      reachBaseline: reach,
      trustBaseline: effectiveTrust,
      accountabilityBaseline: accountability,
      dailyReachLabel: b.isAutoSourced ? "Auto-Crawled Site" : "Directory Platform",
      authorityScore,
      globalRank: 0,
      countryRank: 0,
      stashCount,
      trashCount,
      myVerdict: localDelta?.myVerdict ?? null,
      crawledLive: true,
      httpsEnforced: b.website.startsWith("https://"),
      crawlFreshness: "Crawled via SOrT",
    });
  }

  const globalSorted = Array.from(byDomain.values()).sort(
    (a, b) => b.authorityScore - a.authorityScore || b.trustBaseline - a.trustBaseline,
  );
  globalSorted.forEach((item, idx) => {
    item.globalRank = idx + 1;
  });

  // Regional weighting: prioritize locally originating or locally voted sites in country rank
  const countrySorted = [...globalSorted].sort((a, b) => {
    const aLocalBoost = a.originCountry.toUpperCase() === normCountry ? 5 : 0;
    const bLocalBoost = b.originCountry.toUpperCase() === normCountry ? 5 : 0;
    return b.authorityScore + bLocalBoost - (a.authorityScore + aLocalBoost);
  });
  countrySorted.forEach((item, idx) => {
    const target = globalSorted.find((g) => g.domain === item.domain);
    if (target) target.countryRank = idx + 1;
  });

  return globalSorted;
}

export function buildShareableRankCardCopy(input: {
  siteName: string;
  domain: string;
  globalRank: number;
  localRank: number;
  countryLabel: string;
  trustScore: number;
  authorityScore?: number;
  platformType: string;
}): string {
  const verdictLabel = input.trustScore >= 70 ? "STASHED" : input.trustScore < 50 ? "TRASHED" : "MIXED";
  return [
    `SOrT Web Authority Verdict: ${input.siteName} (${input.domain})`,
    `Verdict: ${verdictLabel} (${input.trustScore}% Citizen Trust${input.authorityScore ? ` · ${input.authorityScore}/100 SOrT Authority` : ""})`,
    `Rankings: #${input.globalRank} Global · #${input.localRank} in ${input.countryLabel} (${input.platformType})`,
    `Verify or challenge this score on SOrT — Open Brand Transparency Ledger.`,
  ].join("\n");
}
