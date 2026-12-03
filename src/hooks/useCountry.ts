import { useEffect, useState } from "react";
import { detectCountry, normalizeCountryCode } from "@/lib/geo";

const COUNTRY_STORAGE_KEY = "sot-country";

export function useCountry(): string {
  const [country, setCountry] = useState<string>("ZA");

  useEffect(() => {
    const syncCountry = () => {
      try {
        const saved = normalizeCountryCode(window.localStorage.getItem(COUNTRY_STORAGE_KEY));
        if (saved) {
          setCountry(saved);
          return;
        }
      } catch {
        // Ignore restricted WebView storage errors
      }
      const detected = normalizeCountryCode(detectCountry());
      if (detected) setCountry(detected);
    };

    syncCountry();
    window.addEventListener("storage", syncCountry);
    window.addEventListener("sot-country-change", syncCountry);
    return () => {
      window.removeEventListener("storage", syncCountry);
      window.removeEventListener("sot-country-change", syncCountry);
    };
  }, []);

  return country;
}
