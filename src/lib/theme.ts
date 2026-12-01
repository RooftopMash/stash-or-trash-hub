import { useEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "sot-theme";
const THEME_EVENT = "sot-theme-updated";

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "dark" || raw === "light" || raw === "system") {
      return raw;
    }
  } catch {
    /* ignore */
  }
  return "light";
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === "dark") return "dark";
  if (preference === "light") return "light";
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export function applyThemePreference(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      /* ignore */
    }
  }
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", resolved === "dark" ? "#090d16" : "#ffffff");
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(THEME_EVENT, { detail: { preference, resolved } }),
    );
  }
  return resolved;
}

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    getStoredThemePreference(),
  );
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getStoredThemePreference()),
  );

  useEffect(() => {
    const sync = () => {
      const stored = getStoredThemePreference();
      setPreferenceState(stored);
      setResolvedTheme(applyThemePreference(stored));
    };

    sync();

    const handleCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<{ preference?: ThemePreference; resolved?: ResolvedTheme }>)
        .detail;
      if (detail?.preference && detail?.resolved) {
        setPreferenceState(detail.preference);
        setResolvedTheme(detail.resolved);
      } else {
        const stored = getStoredThemePreference();
        setPreferenceState(stored);
        setResolvedTheme(resolveTheme(stored));
      }
    };

    const mql =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    const handleMediaChange = () => {
      if (getStoredThemePreference() === "system") {
        const nextResolved = applyThemePreference("system");
        setResolvedTheme(nextResolved);
      }
    };

    window.addEventListener(THEME_EVENT, handleCustom);
    window.addEventListener("storage", sync);
    mql?.addEventListener("change", handleMediaChange);

    return () => {
      window.removeEventListener(THEME_EVENT, handleCustom);
      window.removeEventListener("storage", sync);
      mql?.removeEventListener("change", handleMediaChange);
    };
  }, []);

  const setTheme = (next: ThemePreference) => {
    setPreferenceState(next);
    const resolved = applyThemePreference(next);
    setResolvedTheme(resolved);
  };

  return {
    preference,
    resolvedTheme,
    isDark: resolvedTheme === "dark",
    setTheme,
  };
}
