import { useEffect, useState } from "react";
import { detectCountry, normalizeCountryCode } from "@/lib/geo";

const COUNTRY_STORAGE_KEY = "sot-country";

export function useCountry(): string {
  const [country, setCountry] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = normalizeCountryCode(window.localStorage.getItem(COUNTRY_STORAGE_KEY));
      if (saved) return saved;
    }
    return normalizeCountryCode(detectCountry()) ?? "ZA";
  });

  useEffect(() => {
    const syncCountry = () => {
      const saved = normalizeCountryCode(window.localStorage.getItem(COUNTRY_STORAGE_KEY));
      if (saved) {
        setCountry(saved);
        return;
      }
      const detected = normalizeCountryCode(detectCountry());
      if (detected) setCountry(detected);
    };

    window.addEventListener("storage", syncCountry);
    window.addEventListener("sot-country-change", syncCountry);
    return () => {
      window.removeEventListener("storage", syncCountry);
      window.removeEventListener("sot-country-change", syncCountry);
    };
  }, []);

  return country;
}
