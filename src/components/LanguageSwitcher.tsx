import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { LANGUAGES, RTL_LANGUAGES } from "@/lib/i18n";
import { APP_CORE_LOCALES } from "@/lib/locale-app";
import {
  COUNTRY_LANGUAGE_DIRECTORY,
  getLocalityLanguagePlan,
} from "@/lib/country-languages";
import { useCountry } from "@/hooks/useCountry";
import { countryFlag, countryName } from "@/lib/geo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Check, ChevronDown, Globe, MapPin, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const MANUAL_LANG_STORAGE_KEY = "sot-lang";
export const LANG_BAR_DISMISSED_KEY = "sot-lang-bar-dismissed";
export const LANG_CHANGE_EVENT = "sot-lang-change";

export async function switchAppLanguage(
  i18nInstance: { changeLanguage: (lng: string) => Promise<unknown> },
  code: string,
  options: { persistManual?: boolean } = {},
) {
  const { persistManual = true } = options;
  await i18nInstance.changeLanguage(code);
  if (typeof window !== "undefined") {
    if (persistManual) {
      try {
        window.localStorage.setItem(MANUAL_LANG_STORAGE_KEY, code);
      } catch {
        // Ignore restricted WebView storage errors
      }
      window.dispatchEvent(new Event(LANG_CHANGE_EVENT));
    }
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = code;
    document.documentElement.dir = RTL_LANGUAGES.includes(code) ? "rtl" : "ltr";
  }
  try {
    const { applyGoogleDomTranslation } = await import("@/lib/google-translate");
    applyGoogleDomTranslation(code);
  } catch {
    /* Non-blocking fallback */
  }
}

const FEATURED_CODES = new Set<string>(APP_CORE_LOCALES.map((l) => l.code));

/**
 * Slim, dismissible 1-tap locality language strip under the header.
 * Keeps English first for South Africa (`ZA`) while offering immediate 1-tap access
 * to isiZulu, isiXhosa, Afrikaans, Sesotho, Setswana, and Sepedi until the user
 * picks or locks a language preference.
 */
export function LocalCountryLanguageBar() {
  const { i18n } = useTranslation();
  const visitorCountry = useCountry();
  const [mounted, setMounted] = useState(false);
  const [hasManualChoice, setHasManualChoice] = useState(true);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setMounted(true);
    const syncState = () => {
      try {
        const manual = window.localStorage.getItem(MANUAL_LANG_STORAGE_KEY);
        const hidden = window.sessionStorage.getItem(LANG_BAR_DISMISSED_KEY) === "1";
        setHasManualChoice(Boolean(manual));
        setDismissed(hidden);
      } catch {
        setHasManualChoice(false);
        setDismissed(false);
      }
    };
    syncState();
    window.addEventListener("storage", syncState);
    window.addEventListener(LANG_CHANGE_EVENT, syncState);
    return () => {
      window.removeEventListener("storage", syncState);
      window.removeEventListener(LANG_CHANGE_EVENT, syncState);
    };
  }, []);

  if (!mounted || hasManualChoice || dismissed) return null;

  const plan = getLocalityLanguagePlan(visitorCountry);
  const flag = countryFlag(plan.countryCode);
  const label = countryName(plan.countryCode) || plan.countryCode;
  const localChoices = plan.localOptions.filter((l) => l.code !== "en");

  if (localChoices.length === 0) return null;

  const dismissBar = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(LANG_BAR_DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
  };

  return (
    <div
      translate="no"
      className="notranslate border-t border-border/60 bg-secondary/45 px-2.5 py-1.5 sm:px-5 lg:px-6"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-extrabold text-foreground whitespace-nowrap">
            <span>{flag}</span>
            <span>{label}:</span>
          </span>
          {plan.keepsEnglishFirst ? (
            <>
              <span className="shrink-0 text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                English first · Switch:
              </span>
              {localChoices.slice(0, 6).map((lang) => (
                <button
                  key={`${plan.countryCode}-${lang.code}`}
                  type="button"
                  onClick={() => {
                    void switchAppLanguage(i18n, lang.code, { persistManual: true });
                    toast.success(`${flag} Language set to ${lang.nativeName}`);
                  }}
                  className="shrink-0 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-bold text-foreground transition-colors hover:border-[#d6a928] hover:bg-secondary cursor-pointer whitespace-nowrap"
                >
                  {lang.nativeName}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  void switchAppLanguage(i18n, "en", { persistManual: true });
                }}
                className="shrink-0 rounded-md border border-[#d6a928]/60 bg-[#d6a928]/15 px-2 py-0.5 text-[11px] font-bold text-[#9a720c] dark:text-[#f5d061] hover:bg-[#d6a928]/25 cursor-pointer whitespace-nowrap"
              >
                Keep English
              </button>
            </>
          ) : (
            <>
              <span className="shrink-0 text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                Local language active ·
              </span>
              {localChoices.slice(0, 3).map((lang) => (
                <button
                  key={`${plan.countryCode}-${lang.code}`}
                  type="button"
                  onClick={() => {
                    void switchAppLanguage(i18n, lang.code, { persistManual: true });
                  }}
                  className={cn(
                    "shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap",
                    (i18n.language || "en").toLowerCase().startsWith(lang.code.split("-")[0].toLowerCase())
                      ? "border-[#d6a928] bg-[#d6a928] text-slate-950"
                      : "border-border bg-background text-foreground hover:bg-secondary",
                  )}
                >
                  {lang.nativeName}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  void switchAppLanguage(i18n, "en", { persistManual: true });
                  toast.success("Language switched to English");
                }}
                className="shrink-0 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-bold text-foreground hover:border-[#d6a928] hover:bg-secondary cursor-pointer whitespace-nowrap"
              >
                English
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={dismissBar}
          aria-label="Dismiss language bar"
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/**
 * Compact top-corner Language & Country dropdown so mobile and desktop stay
 * clean without a second full-width strip pushing content down.
 */
export function LanguageCornerDropdown({ className }: { className?: string }) {
  const { i18n } = useTranslation();
  const visitorCountry = useCountry();
  const [tab, setTab] = useState<"quick" | "country" | "all">("quick");
  const [query, setQuery] = useState("");
  const [countryQuery, setCountryQuery] = useState("");

  const rawLang = i18n.language || "en";
  const matchedLang = LANGUAGES.find(
    (l) =>
      l.code.toLowerCase() === rawLang.toLowerCase() ||
      l.code.toLowerCase() === rawLang.split("-")[0].toLowerCase(),
  );
  const activeCode = matchedLang?.code ?? rawLang.split("-")[0].toLowerCase();
  const shortCode = activeCode.split("-")[0].toUpperCase();

  const localityPlan = useMemo(
    () => getLocalityLanguagePlan(visitorCountry),
    [visitorCountry],
  );

  const filteredLanguages = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return LANGUAGES;
    return LANGUAGES.filter((l) =>
      `${l.label} ${l.native ?? ""} ${l.code}`.toLowerCase().includes(normalized),
    );
  }, [query]);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return COUNTRY_LANGUAGE_DIRECTORY;
    return COUNTRY_LANGUAGE_DIRECTORY.filter((c) =>
      `${c.countryName} ${c.countryCode} ${c.languages.map((l) => `${l.nativeName} ${l.englishName}`).join(" ")}`
        .toLowerCase()
        .includes(q),
    );
  }, [countryQuery]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          translate="no"
          aria-label={`Change language or region (Current: ${matchedLang?.label ?? shortCode})`}
          title={`Language & Country (${matchedLang?.label ?? shortCode})`}
          className={cn(
            "notranslate inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-border/80 bg-background/80 px-2 text-xs font-extrabold text-foreground transition-colors hover:bg-secondary cursor-pointer whitespace-nowrap",
            className,
          )}
        >
          <Globe className="h-3.5 w-3.5 shrink-0 text-[#d6a928]" aria-hidden="true" />
          <span>{shortCode}</span>
          <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-[min(21rem,calc(100vw-1rem))] p-2.5"
      >
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div>
            <p className="text-xs font-extrabold text-foreground">
              Language &amp; Local Country
            </p>
            <p className="text-[11px] text-muted-foreground">
              Active:{" "}
              <span translate="no" className="notranslate font-bold text-[#b88914] dark:text-[#f5d061]">
                {matchedLang?.label ?? shortCode}
              </span>
            </p>
          </div>
          <div className="flex gap-1 rounded-lg bg-secondary p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setTab("quick")}
              className={cn(
                "rounded-md px-2 py-1 cursor-pointer transition-colors",
                tab === "quick"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Core
            </button>
            <button
              type="button"
              onClick={() => setTab("country")}
              className={cn(
                "rounded-md px-2 py-1 cursor-pointer transition-colors",
                tab === "country"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Country
            </button>
            <button
              type="button"
              onClick={() => setTab("all")}
              className={cn(
                "rounded-md px-2 py-1 cursor-pointer transition-colors",
                tab === "all"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              52 All
            </button>
          </div>
        </div>

        {tab === "quick" && (
          <div className="mt-2.5 space-y-2.5">
            {localityPlan.localOptions.length > 0 && (
              <div className="rounded-lg border border-[#d6a928]/40 bg-[#d6a928]/8 p-2">
                <p className="text-[11px] font-extrabold text-foreground">
                  {countryFlag(localityPlan.countryCode)}{" "}
                  {countryName(localityPlan.countryCode) || localityPlan.countryCode} Local Languages
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {localityPlan.localOptions.map((lang) => {
                    const isLocalActive =
                      activeCode === lang.code || i18n.language === lang.code;
                    return (
                      <button
                        key={`locality-${lang.code}`}
                        type="button"
                        translate="no"
                        onClick={() => {
                          void switchAppLanguage(i18n, lang.code);
                          toast.success(
                            `${countryFlag(localityPlan.countryCode)} Switched to ${lang.nativeName}`,
                          );
                        }}
                        className={cn(
                          "notranslate rounded-md px-2 py-1 text-[11px] font-bold transition cursor-pointer",
                          isLocalActive
                            ? "bg-[#d6a928] text-slate-950"
                            : "bg-background text-foreground border border-border hover:bg-secondary",
                        )}
                      >
                        {lang.nativeName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {APP_CORE_LOCALES.map((locale) => {
                const isActive = activeCode === locale.code;
                return (
                  <button
                    key={locale.code}
                    type="button"
                    translate="no"
                    onClick={() => {
                      void switchAppLanguage(i18n, locale.code);
                      toast.success(`Language switched to ${locale.label}`);
                    }}
                    className={cn(
                      "notranslate flex min-h-[36px] items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                      isActive
                        ? "border-[#d6a928] bg-[#d6a928] text-slate-950"
                        : "border-border bg-secondary/40 text-foreground hover:bg-secondary",
                    )}
                  >
                    <span className="truncate">{locale.label}</span>
                    {isActive && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setTab("country")}
              className="flex w-full min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#d6a928]/50 bg-[#d6a928]/10 px-2.5 py-1.5 text-xs font-bold text-[#9a720c] dark:text-[#f5d061] hover:bg-[#d6a928]/20 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Pick by Country Local Language →</span>
            </button>
          </div>
        )}

        {tab === "country" && (
          <div className="mt-2.5 space-y-2">
            <label className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={countryQuery}
                onChange={(e) => setCountryQuery(e.target.value)}
                placeholder="Search country or local language..."
                aria-label="Search country languages"
                className="min-w-0 flex-1 bg-transparent text-sm sm:text-xs outline-none placeholder:text-muted-foreground"
              />
            </label>
            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5">
              {filteredCountries.map((country) => (
                <div
                  key={country.countryCode}
                  className="rounded-lg border border-border/70 bg-secondary/30 p-2"
                >
                  <p className="text-xs font-extrabold text-foreground">
                    {country.flag} {country.countryName}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {country.languages.map((lang) => {
                      const selected =
                        activeCode === lang.code || i18n.language === lang.code;
                      return (
                        <button
                          key={`${country.countryCode}-${lang.code}`}
                          type="button"
                          translate="no"
                          onClick={() => {
                            void switchAppLanguage(i18n, lang.code);
                            toast.success(
                              `${country.flag} Switched to ${lang.nativeName} (${lang.englishName}) for ${country.countryName}`,
                            );
                          }}
                          className={cn(
                            "notranslate rounded-md px-2 py-1 text-[11px] font-bold transition cursor-pointer",
                            selected
                              ? "bg-[#d6a928] text-slate-950"
                              : "bg-background text-foreground border border-border hover:bg-secondary",
                          )}
                        >
                          {lang.nativeName} ({lang.englishName})
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "all" && (
          <div className="mt-2.5 space-y-2">
            <label className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search all 52 languages..."
                aria-label="Search languages"
                className="min-w-0 flex-1 bg-transparent text-sm sm:text-xs outline-none placeholder:text-muted-foreground"
              />
            </label>
            <div className="max-h-60 overflow-y-auto pr-0.5">
              {filteredLanguages.map((l) => (
                <DropdownMenuItem
                  key={l.code}
                  translate="no"
                  onClick={() => {
                    void switchAppLanguage(i18n, l.code);
                    toast.success(`Language switched to ${l.label}`);
                  }}
                  className={cn(
                    "notranslate min-h-[36px] cursor-pointer justify-between rounded-lg",
                    l.code === activeCode && "bg-secondary font-bold text-[#b88914] dark:text-[#f5d061]",
                  )}
                  dir={RTL_LANGUAGES.includes(l.code) ? "rtl" : "ltr"}
                >
                  <span translate="no" className="notranslate text-xs">
                    {l.label}
                    {FEATURED_CODES.has(l.code) ? " ★" : ""}
                  </span>
                  {l.code === activeCode && <Check className="h-3.5 w-3.5" />}
                </DropdownMenuItem>
              ))}
              {filteredLanguages.length === 0 && (
                <p className="px-2 py-3 text-xs text-muted-foreground">No matching language.</p>
              )}
            </div>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TopLanguageStrip() {
  return <LanguageCornerDropdown />;
}

export function LanguageSwitcher() {
  return <LanguageCornerDropdown />;
}
