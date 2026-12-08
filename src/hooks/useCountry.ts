import { useEffect, useState } from "react";
import {
  COUNTRY_CHANGE_EVENT,
  fetchEdgeGeoCountry,
  getEffectiveLocalityCountry,
  getSavedManualCountry,
  refreshPermittedGpsLocality,
} from "@/lib/geo";

export function useCountry(): string {
  const [country, setCountry] = useState<string>("ZA");

  useEffect(() => {
    let active = true;

    const syncCountry = () => {
      if (!active) return;
      setCountry(getEffectiveLocalityCountry("ZA"));
    };

    syncCountry();

    // If user hasn't locked a manual country choice, resolve Edge Geo (`x-vercel-ip-country`)
    // and silently refresh country-only GPS locality if geolocation permission was already granted.
    if (!getSavedManualCountry()) {
      void fetchEdgeGeoCountry().then((edgeCode) => {
        if (active && edgeCode) syncCountry();
      });
      void refreshPermittedGpsLocality().then((gpsCode) => {
        if (active && gpsCode) syncCountry();
      });
    }

    window.addEventListener("storage", syncCountry);
    window.addEventListener(COUNTRY_CHANGE_EVENT, syncCountry);
    return () => {
      active = false;
      window.removeEventListener("storage", syncCountry);
      window.removeEventListener(COUNTRY_CHANGE_EVENT, syncCountry);
    };
  }, []);

  return country;
}
