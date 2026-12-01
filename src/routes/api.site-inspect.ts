import { createFileRoute } from "@tanstack/react-router";

export interface SiteInspectionPayload {
  url: string;
  hostname: string;
  registrableDomain: string;
  title: string;
  description: string;
  siteName: string;
  faviconUrl: string | null;
  ogImageUrl: string | null;
  category: string;
  platformType:
    | "AI Platform"
    | "Search Engine"
    | "Social Media"
    | "Streaming & Media"
    | "E-commerce & Marketplace"
    | "Fintech & Banking"
    | "Developer & Cloud"
    | "Web Platform";
  reachable: boolean;
  httpStatus: number | null;
  responseTimeMs: number | null;
  httpsEnforced: boolean;
  hasHsts: boolean;
  dnsResolved: boolean;
  webReachScore: number;
  securityScore: number;
  latencyGrade: "Fast" | "Moderate" | "Slow" | "Unreachable";
  crawledAt: string;
}

const KNOWN_PLATFORM_CLASSIFICATIONS: Array<{
  domains: string[];
  platformType: SiteInspectionPayload["platformType"];
  category: string;
  defaultName?: string;
}> = [
  {
    domains: [
      "openai.com",
      "chatgpt.com",
      "anthropic.com",
      "claude.ai",
      "gemini.google.com",
      "aistudio.google.com",
      "perplexity.ai",
      "grok.com",
      "x.ai",
      "copilot.microsoft.com",
      "deepseek.com",
      "huggingface.co",
      "midjourney.com",
      "poe.com",
      "mistral.ai",
      "cohere.com",
      "character.ai",
      "runwayml.com",
      "elevenlabs.io",
      "cursor.com",
    ],
    platformType: "AI Platform",
    category: "AI & Search Platforms",
  },
  {
    domains: [
      "google.com",
      "bing.com",
      "duckduckgo.com",
      "search.brave.com",
      "brave.com",
      "yahoo.com",
      "yandex.com",
      "ecosia.org",
      "qwant.com",
      "kagi.com",
      "baidu.com",
      "startpage.com",
    ],
    platformType: "Search Engine",
    category: "AI & Search Platforms",
  },
  {
    domains: [
      "facebook.com",
      "instagram.com",
      "tiktok.com",
      "x.com",
      "twitter.com",
      "linkedin.com",
      "reddit.com",
      "whatsapp.com",
      "snapchat.com",
      "discord.com",
      "telegram.org",
      "t.me",
      "pinterest.com",
      "threads.net",
      "bsky.app",
      "wechat.com",
      "quora.com",
      "tumblr.com",
    ],
    platformType: "Social Media",
    category: "Social Media & Messaging",
  },
  {
    domains: [
      "youtube.com",
      "netflix.com",
      "spotify.com",
      "twitch.tv",
      "disneyplus.com",
      "primevideo.com",
      "showmax.com",
      "apple.com",
      "soundcloud.com",
    ],
    platformType: "Streaming & Media",
    category: "Entertainment, Arts & Culture",
  },
  {
    domains: [
      "amazon.com",
      "takealot.com",
      "ebay.com",
      "alibaba.com",
      "aliexpress.com",
      "temu.com",
      "shein.com",
      "etsy.com",
      "walmart.com",
      "jumia.com",
      "mercadolibre.com",
      "shopify.com",
    ],
    platformType: "E-commerce & Marketplace",
    category: "Platform & Marketplace",
  },
  {
    domains: [
      "paypal.com",
      "stripe.com",
      "wise.com",
      "revolut.com",
      "capitecbank.co.za",
      "fnb.co.za",
      "standardbank.co.za",
      "absa.co.za",
      "nedbank.co.za",
      "discovery.co.za",
    ],
    platformType: "Fintech & Banking",
    category: "Banking & Financial Services",
  },
  {
    domains: [
      "github.com",
      "gitlab.com",
      "vercel.com",
      "cloudflare.com",
      "firebase.google.com",
      "supabase.com",
      "aws.amazon.com",
      "cloud.google.com",
      "azure.microsoft.com",
    ],
    platformType: "Developer & Cloud",
    category: "Technology & Software",
  },
];

function isBlockedPrivateHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "::" ||
    host.startsWith("fe80:") ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("::ffff:")
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function getRegistrableDomain(hostname: string): string {
  const clean = hostname.replace(/^www\./, "").toLowerCase();
  const parts = clean.split(".").filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = parts.slice(-2).join(".");
  const multiSuffixes = new Set([
    "co.za",
    "org.za",
    "co.uk",
    "org.uk",
    "com.au",
    "co.jp",
    "co.ke",
    "com.ng",
    "com.br",
    "co.in",
  ]);
  if (multiSuffixes.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractMetaTag(html: string, names: string[]): string {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(
        `<meta[^>]+(?:name|property)=["']${escaped}["'][^>]*content=["']([^"']+)["'][^>]*>`,
        "i",
      ),
      new RegExp(
        `<meta[^>]+content=["']([^"']+)["'][^>]*(?:name|property)=["']${escaped}["'][^>]*>`,
        "i",
      ),
    ];
    for (const re of patterns) {
      const m = re.exec(html);
      if (m?.[1]) return decodeHtmlEntities(m[1]).slice(0, 320);
    }
  }
  return "";
}

function extractTitle(html: string): string {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return m?.[1] ? decodeHtmlEntities(m[1]).slice(0, 140) : "";
}

function extractIconHref(html: string, originUrl: string): string | null {
  const m =
    /<link[^>]+rel=["'][^"']*(?:apple-touch-icon|shortcut icon|icon)[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>/i.exec(
      html,
    ) ||
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*(?:apple-touch-icon|shortcut icon|icon)[^"']*["'][^>]*>/i.exec(
      html,
    );
  if (m?.[1]) {
    try {
      return new URL(m[1], originUrl).toString();
    } catch {
      /* ignore */
    }
  }
  try {
    return new URL("/favicon.ico", originUrl).toString();
  } catch {
    return null;
  }
}

function classifyPlatform(
  hostname: string,
  registrableDomain: string,
  title: string,
  description: string,
): { platformType: SiteInspectionPayload["platformType"]; category: string } {
  const cleanHost = hostname.replace(/^www\./, "").toLowerCase();
  for (const group of KNOWN_PLATFORM_CLASSIFICATIONS) {
    if (
      group.domains.some(
        (d) => cleanHost === d || cleanHost.endsWith(`.${d}`) || registrableDomain === d,
      )
    ) {
      return { platformType: group.platformType, category: group.category };
    }
  }

  const text = `${cleanHost} ${title} ${description}`.toLowerCase();
  if (
    /\b(ai|llm|chatbot|generative|neural|gpt|assistant|copilot|model|prompt|machine learning)\b/.test(
      text,
    )
  ) {
    return { platformType: "AI Platform", category: "AI & Search Platforms" };
  }
  if (/\b(search engine|web search|private search|browse the web)\b/.test(text)) {
    return { platformType: "Search Engine", category: "AI & Search Platforms" };
  }
  if (
    /\b(social network|social media|messaging|community forum|short video|connect with friends|chat app)\b/.test(
      text,
    )
  ) {
    return { platformType: "Social Media", category: "Social Media & Messaging" };
  }
  if (/\b(stream|movies|music|podcasts|live tv|episodes|watch online)\b/.test(text)) {
    return { platformType: "Streaming & Media", category: "Entertainment, Arts & Culture" };
  }
  if (/\b(shop|store|marketplace|checkout|cart|buy online|delivery|ecommerce)\b/.test(text)) {
    return { platformType: "E-commerce & Marketplace", category: "Retail & E-commerce" };
  }
  if (/\b(bank|banking|payments|fintech|wallet|transfer|insurance|loan)\b/.test(text)) {
    return { platformType: "Fintech & Banking", category: "Banking & Financial Services" };
  }
  if (/\b(developer|cloud|api|hosting|repository|saas|software)\b/.test(text)) {
    return { platformType: "Developer & Cloud", category: "Technology & Software" };
  }
  return { platformType: "Web Platform", category: "Platform & Marketplace" };
}

function deriveReadableSiteName(
  ogSiteName: string,
  title: string,
  registrableDomain: string,
): string {
  if (ogSiteName && ogSiteName.length <= 45) return ogSiteName;
  if (title) {
    const clean = title.split(/\s+[|\-–—:]\s+/)[0]?.trim();
    if (clean && clean.length >= 2 && clean.length <= 45) return clean;
  }
  const stem = registrableDomain.split(".")[0] || registrableDomain;
  return stem.charAt(0).toUpperCase() + stem.slice(1);
}

async function checkDnsResolve(hostname: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=A`,
      { headers: { Accept: "application/dns-json" }, signal: controller.signal },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { Answer?: unknown[]; Status?: number };
    return Boolean(data.Status === 0 && Array.isArray(data.Answer) && data.Answer.length > 0);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export const Route = createFileRoute("/api/site-inspect")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { url?: string };
          let rawUrl = String(body.url || "").trim();
          if (!rawUrl) {
            return new Response(
              JSON.stringify({ error: "Please enter a website URL or domain name." }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          if (!/^https?:\/\//i.test(rawUrl)) {
            rawUrl = `https://${rawUrl}`;
          }

          let parsed: URL;
          try {
            parsed = new URL(rawUrl);
          } catch {
            return new Response(
              JSON.stringify({ error: "Invalid web address format. Example: https://chatgpt.com" }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return new Response(
              JSON.stringify({ error: "Only public HTTP/HTTPS websites can be inspected." }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          const hostname = parsed.hostname.toLowerCase();
          if (!hostname.includes(".") || isBlockedPrivateHost(hostname)) {
            return new Response(
              JSON.stringify({ error: "Only public internet websites and platforms can be crawled." }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          const registrableDomain = getRegistrableDomain(hostname);
          const startedAt = Date.now();

          const dnsPromise = checkDnsResolve(hostname);
          let html = "";
          let httpStatus: number | null = null;
          let finalUrl = parsed.toString();
          let hasHsts = false;
          let reachable = false;
          let responseTimeMs: number | null = null;

          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);
          try {
            let currentUrl = parsed.toString();
            let res: Response | null = null;
            for (let hop = 0; hop < 4; hop += 1) {
              res = await fetch(currentUrl, {
                method: "GET",
                redirect: "manual",
                signal: controller.signal,
                headers: {
                  "User-Agent":
                    "Mozilla/5.0 (compatible; SOrTBrandCrawler/1.0; +https://stash-or-trash-hub.vercel.app)",
                  Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
                },
              });
              if (res.status >= 300 && res.status < 400) {
                const location = res.headers.get("location");
                if (!location) break;
                const nextParsed = new URL(location, currentUrl);
                if (
                  (nextParsed.protocol !== "http:" && nextParsed.protocol !== "https:") ||
                  !nextParsed.hostname.includes(".") ||
                  isBlockedPrivateHost(nextParsed.hostname)
                ) {
                  throw new Error("Blocked redirect to unsafe host.");
                }
                currentUrl = nextParsed.toString();
                continue;
              }
              break;
            }
            if (res) {
              httpStatus = res.status;
              finalUrl = res.url || currentUrl;
              hasHsts = Boolean(res.headers.get("strict-transport-security"));
              reachable = res.status >= 200 && res.status < 500;
              responseTimeMs = Date.now() - startedAt;

              const contentType = res.headers.get("content-type") || "";
              if (contentType.includes("text/html") || contentType.includes("xhtml")) {
                const rawText = await res.text();
                html = rawText.slice(0, 120_000);
              }
            }
          } catch {
            /* Site blocked crawler or timed out — DNS check still validates existence */
          } finally {
            clearTimeout(timer);
          }

          const dnsResolved = await dnsPromise;
          const title = extractTitle(html);
          const ogTitle = extractMetaTag(html, ["og:title", "twitter:title"]);
          const ogSiteName = extractMetaTag(html, ["og:site_name", "application-name"]);
          const description =
            extractMetaTag(html, ["description", "og:description", "twitter:description"]) ||
            `Live web platform inspected at ${registrableDomain}. Rate customer trust and rank globally & locally on SOrT.`;
          const rawOgImage = extractMetaTag(html, ["og:image", "twitter:image"]);
          let ogImageUrl: string | null = null;
          if (rawOgImage) {
            try {
              ogImageUrl = new URL(rawOgImage, finalUrl).toString();
            } catch {
              ogImageUrl = null;
            }
          }

          const faviconUrl =
            extractIconHref(html, finalUrl) ||
            `https://www.google.com/s2/favicons?domain=${encodeURIComponent(registrableDomain)}&sz=128`;
          const classification = classifyPlatform(
            hostname,
            registrableDomain,
            ogTitle || title,
            description,
          );
          const siteName = deriveReadableSiteName(
            ogSiteName,
            ogTitle || title,
            registrableDomain,
          );

          const httpsEnforced = finalUrl.startsWith("https://");
          const isReachable = reachable || dnsResolved;
          const securityScore =
            (httpsEnforced ? 55 : 15) +
            (hasHsts ? 25 : 0) +
            (dnsResolved ? 20 : 0);
          const latencyGrade: SiteInspectionPayload["latencyGrade"] =
            !isReachable
              ? "Unreachable"
              : responseTimeMs !== null && responseTimeMs <= 900
                ? "Fast"
                : responseTimeMs !== null && responseTimeMs <= 2500
                  ? "Moderate"
                  : "Slow";
          const knownHighReach = KNOWN_PLATFORM_CLASSIFICATIONS.some((g) =>
            g.domains.some(
              (d) =>
                hostname.replace(/^www\./, "") === d ||
                hostname.replace(/^www\./, "").endsWith(`.${d}`) ||
                registrableDomain === d,
            ),
          );
          const webReachScore = Math.min(
            99,
            (knownHighReach ? 48 : 26) +
              (isReachable ? 25 : 0) +
              (httpsEnforced ? 12 : 0) +
              (hasHsts ? 8 : 0) +
              (latencyGrade === "Fast" ? 6 : latencyGrade === "Moderate" ? 3 : 0),
          );

          const payload: SiteInspectionPayload = {
            url: finalUrl,
            hostname: hostname.replace(/^www\./, ""),
            registrableDomain,
            title: ogTitle || title || siteName,
            description,
            siteName,
            faviconUrl,
            ogImageUrl,
            category: classification.category,
            platformType: classification.platformType,
            reachable: isReachable,
            httpStatus,
            responseTimeMs,
            httpsEnforced,
            hasHsts,
            dnsResolved,
            webReachScore,
            securityScore,
            latencyGrade,
            crawledAt: new Date().toISOString(),
          };

          return new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          return new Response(
            JSON.stringify({
              error: err instanceof Error ? err.message : "Could not inspect website URL.",
            }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
