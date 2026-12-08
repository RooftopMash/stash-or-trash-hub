import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, Component, type ReactNode } from "react";

import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportApplicationError } from "../lib/error-reporting";
import { installProductionSecurityShield } from "../lib/security-shield";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { AuthProvider } from "@/hooks/useAuth";
import { OfflineStatus } from "@/components/OfflineStatus";
import { ProductionMonitoring } from "@/components/ProductionMonitoring";
import { VerdictSuccess } from "@/components/VerdictSuccess";
import { autoSeedFirestoreIfEmpty } from "@/lib/seedFirestore";
import { SeoHelmet } from "@/components/SeoHelmet";
import { MobileTaskBar } from "@/components/MobileTaskBar";
import i18n, { LANGUAGES } from "@/lib/i18n";
import { getLocalityLanguagePlan } from "@/lib/country-languages";
import {
  COUNTRY_CHANGE_EVENT,
  fetchEdgeGeoCountry,
  getEffectiveLocalityCountry,
  refreshPermittedGpsLocality,
} from "@/lib/geo";

const BRAND_BAROMETER_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://stash-or-trash-hub.vercel.app/#organization",
      name: "SOT — Stash Or Trash",
      url: "https://stash-or-trash-hub.vercel.app",
      logo: "https://stash-or-trash-hub.vercel.app/apple-touch-icon.png",
      description:
        "SOT is an open brand transparency platform where citizens, independent systems, and external rating bodies publish verdicts, surveys, and inspections.",
    },
    {
      "@type": "WebApplication",
      "@id": "https://stash-or-trash-hub.vercel.app/#webapp",
      name: "SOT — Stash Or Trash | Open Brand Ledger",
      url: "https://stash-or-trash-hub.vercel.app",
      description:
        "Live CX & PR platform where consumers, systems, and rating bodies publish real-time verdicts and inspections with verified proof.",
      applicationCategory: "BusinessApplication",
      operatingSystem: "All",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
    },
  ],
};

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

const reportedRootErrors = new Set<string>();

function ErrorComponent({ error, reset }: { error: any; reset: () => void }) {
  try {
    const errObj = error instanceof Error ? error : new Error(String(error));
    const key = `${errObj.name}:${errObj.message}`;
    if (typeof window !== "undefined" && !reportedRootErrors.has(key)) {
      reportedRootErrors.add(key);
      queueMicrotask(() => {
        try {
          reportApplicationError(errObj, { boundary: "tanstack_root_error_component" });
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore
  }

  return (
    <div role="alert" className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Something went wrong, please refresh
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              if (typeof window !== "undefined") {
                window.location.reload();
              } else {
                reset();
              }
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1.0, viewport-fit=cover",
      },
      { name: "theme-color", content: "#000000" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "SOrT" },
      { title: "SOT — Stash Or Trash | Open Brand Ledger & Consumer Verdicts" },
      {
        name: "description",
        content:
          "SOT (Stash Or Trash) is an open brand transparency platform where citizens, systems, and external rating agencies publish verifiable verdicts, surveys, and inspections.",
      },
      { name: "author", content: "SOT — Stash Or Trash" },
      { property: "og:title", content: "SOT — Stash Or Trash | Open Brand Ledger & Consumer Verdicts" },
      {
        property: "og:description",
        content:
          "SOT (Stash Or Trash) is an open brand transparency platform where citizens, systems, and external rating agencies publish verifiable verdicts, surveys, and inspections.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "SOT — Stash Or Trash | Open Brand Ledger & Consumer Verdicts" },
      {
        name: "twitter:description",
        content:
          "SOT (Stash Or Trash) is an open brand transparency platform where citizens, systems, and external rating agencies publish verifiable verdicts, surveys, and inspections.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "icon", type: "image/png", sizes: "96x96", href: "/favicon-96x96.png" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192x192.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512x512.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "preload",
        as: "image",
        href: "/assets/candidates/trash_can_a_open.webp",
        fetchPriority: "high",
      },
      {
        id: "sot-google-fonts",
        rel: "stylesheet",
        media: "print",
        href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=optional",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  pendingComponent: RootPendingComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootPendingComponent() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="h-14 border-b border-border bg-background/95 px-4 flex items-center justify-between">
        <div className="h-7 w-28 animate-pulse rounded-lg bg-muted" />
        <div className="h-7 w-24 animate-pulse rounded-lg bg-muted" />
      </div>
      <div className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8">
        <div className="h-28 w-full animate-pulse rounded-2xl bg-muted" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
        </div>
      </div>
    </div>
  );
}

class HeadContentBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override componentDidCatch() {}
  override render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContentBoundary>
          <HeadContent />
        </HeadContentBoundary>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=localStorage.getItem('sot-theme')||'light';var d=p==='dark'||(p==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`,
          }}
        />
      </head>
      <body className="bg-background text-foreground" suppressHydrationWarning>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    installProductionSecurityShield();
    void import("@/lib/theme").then(({ applyThemePreference, getStoredThemePreference }) => {
      applyThemePreference(getStoredThemePreference());
    });

    // Activate non-blocking Google Fonts stylesheet immediately after first paint
    if (typeof document !== "undefined") {
      const gfLink = document.getElementById("sot-google-fonts") as HTMLLinkElement | null;
      if (gfLink && gfLink.media !== "all") {
        gfLink.media = "all";
      }
    }

    // Defer optional Firestore catalog seeding so initial LCP/hydration is completely unblocked
    let idleTimer: ReturnType<typeof setTimeout> | number | null = null;
    let usedIdleCallback = false;
    if (typeof window !== "undefined") {
      const runSeed = () => {
        autoSeedFirestoreIfEmpty();
      };
      if (typeof window.requestIdleCallback === "function") {
        usedIdleCallback = true;
        idleTimer = window.requestIdleCallback(runSeed, { timeout: 4500 });
      } else {
        idleTimer = globalThis.setTimeout(runSeed, 3500);
      }
    }

    // Dynamically inject Brand Barometer JSON-LD schema into head
    if (typeof document !== "undefined") {
      const schemaId = "sot-brand-schema";
      if (!document.getElementById(schemaId)) {
        const script = document.createElement("script");
        script.id = schemaId;
        script.type = "application/ld+json";
        script.textContent = JSON.stringify(BRAND_BAROMETER_SCHEMA);
        document.head.appendChild(script);
      }
    }

    // In dev, AI Studio shared preview links (ais-pre-), or mobile in-app browsers,
    // unregister any stale service workers and clear old SW caches so shared links always
    // open reliably as a standard mobile webpage without app-download friction or stale cache errors.
    let langTimer: ReturnType<typeof setTimeout> | null = null;
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      const host = window.location.hostname;
      const ua = window.navigator.userAgent || "";
      const isInAppWebView =
        /FBAN|FBAV|Instagram|WhatsApp|Line\/|TikTok|BytedanceWebview|MicroMessenger|Snapchat/i.test(
          ua,
        );
      const isNonSwHost =
        import.meta.env.DEV ||
        host === "localhost" ||
        host === "127.0.0.1" ||
        host.startsWith("ais-dev-") ||
        host.startsWith("ais-pre-") ||
        isInAppWebView;

      if (isNonSwHost) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
        if ("caches" in window) {
          caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
            .catch(() => {});
        }
      } else {
        const runRegister = () => {
          navigator.serviceWorker
            .register("/sw.js", { scope: "/" })
            .then((reg) => reg.update().catch(() => {}))
            .catch(() => {});
        };
        if (document.readyState === "complete" || document.readyState === "interactive") {
          runRegister();
        } else {
          window.addEventListener("load", runRegister);
        }
      }
    }

    // Language selection priority:
    // 1. User's explicit manual override (`sot-lang` in localStorage) always wins.
    // 2. Otherwise resolve locality (GPS country-only -> Edge IP Geo -> Timezone):
    //    - South Africa (ZA) and English-first regions stay on English first while offering
    //      the 1-tap local language bar (isiZulu, isiXhosa, Afrikaans, Sesotho, Setswana, Sepedi).
    //    - Non-English-first localities auto-switch to their primary local language safely after hydration.
    let countryListenerActive = true;
    const applyTargetLanguage = (rawCode: string) => {
      const matched = LANGUAGES.find(
        (l) =>
          l.code.toLowerCase() === rawCode.toLowerCase() ||
          l.code.toLowerCase() === rawCode.split("-")[0].toLowerCase(),
      );
      const target = matched?.code;
      if (!target) return;

      document.documentElement.lang = target;
      document.documentElement.dir = matched?.direction === "rtl" ? "rtl" : "ltr";
      if ((i18n.language || "en").toLowerCase() !== target.toLowerCase()) {
        void i18n.changeLanguage(target);
      }
      if (target !== "en") {
        void import("@/lib/google-translate").then(({ applyGoogleDomTranslation }) => {
          applyGoogleDomTranslation(target);
        });
      }
    };

    const syncLocalityLanguage = () => {
      if (!countryListenerActive) return;
      try {
        const savedLang = window.localStorage.getItem("sot-lang");
        if (savedLang) {
          if (savedLang !== "en") {
            applyTargetLanguage(savedLang);
          }
          return;
        }
        const localCountry = getEffectiveLocalityCountry("ZA");
        const plan = getLocalityLanguagePlan(localCountry);
        if (!plan.keepsEnglishFirst && plan.autoLanguageCode !== "en") {
          applyTargetLanguage(plan.autoLanguageCode);
        }
      } catch {
        // Ignore restricted WebView storage errors
      }
    };

    if (typeof window !== "undefined") {
      try {
        const savedLang = window.localStorage.getItem("sot-lang");
        if (savedLang) {
          if (savedLang !== "en") {
            langTimer = globalThis.setTimeout(() => applyTargetLanguage(savedLang), 150);
          }
        } else {
          // Resolve Edge Geo & permitted GPS locality immediately after hydration settles
          langTimer = globalThis.setTimeout(() => {
            syncLocalityLanguage();
            void fetchEdgeGeoCountry().then(() => syncLocalityLanguage());
            void refreshPermittedGpsLocality().then(() => syncLocalityLanguage());
          }, 180);
          window.addEventListener(COUNTRY_CHANGE_EVENT, syncLocalityLanguage);
        }
      } catch {
        // Ignore restricted WebView storage errors
      }
    }

    return () => {
      countryListenerActive = false;
      if (typeof window !== "undefined") {
        window.removeEventListener(COUNTRY_CHANGE_EVENT, syncLocalityLanguage);
      }
      if (langTimer !== null) {
        globalThis.clearTimeout(langTimer);
      }
      if (idleTimer !== null && typeof window !== "undefined") {
        if (usedIdleCallback && typeof window.cancelIdleCallback === "function") {
          window.cancelIdleCallback(idleTimer as number);
        } else {
          globalThis.clearTimeout(idleTimer);
        }
      }
    };
  }, []);

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <div className="pb-14 md:pb-0">
            <Outlet />
          </div>
          <VerdictSuccess listenGlobal />
          <Toaster position="top-center" richColors />
          <OfflineStatus />
          <ProductionMonitoring />
          <MobileTaskBar />
        </AuthProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
