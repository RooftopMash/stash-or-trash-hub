import { useEffect, useState } from "react";
import { LocateFixed, MapPin, ShieldCheck } from "lucide-react";
import {
  countryLabel,
  fetchEdgeGeoCountry,
  getEffectiveLocalityCountry,
  resolveGpsCountryOnly,
  setManualCountryPreference,
} from "@/lib/geo";
import { cn } from "@/lib/utils";

type LocationAwareFeedProps = {
  selectedCountry: string;
  onCountryChange: (country: string) => void;
  availableCountries: string[];
};

type LocationState = "detecting" | "gps" | "edge" | "fallback" | "manual" | "unavailable";

export function LocationAwareFeed({
  selectedCountry,
  onCountryChange,
  availableCountries,
}: LocationAwareFeedProps) {
  const [state, setState] = useState<LocationState>("detecting");
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    if (requested) return;
    setRequested(true);

    let active = true;
    const applyDetected = (code: string | null) => {
      if (!active || !code) return;
      if (availableCountries.includes(code)) {
        onCountryChange(code);
      }
    };

    // Instant edge IP + timezone locality check before GPS resolves
    void fetchEdgeGeoCountry().then((edgeCode) => {
      if (!active) return;
      if (edgeCode) {
        setState((prev) => (prev === "gps" || prev === "manual" ? prev : "edge"));
        applyDetected(edgeCode);
      }
    });

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      const local = getEffectiveLocalityCountry("ZA");
      setState("fallback");
      applyDetected(local);
      return () => {
        active = false;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        // Resolve country ISO code only; coordinates are discarded immediately.
        void resolveGpsCountryOnly(latitude, longitude).then((gpsCountry) => {
          if (!active) return;
          if (gpsCountry) {
            setState("gps");
            applyDetected(gpsCountry);
          } else {
            const fallback = getEffectiveLocalityCountry("ZA");
            setState("fallback");
            applyDetected(fallback);
          }
        });
      },
      () => {
        if (!active) return;
        const fallback = getEffectiveLocalityCountry("ZA");
        setState(fallback ? "fallback" : "unavailable");
        applyDetected(fallback);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );

    return () => {
      active = false;
    };
  }, [availableCountries, onCountryChange, requested]);

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/80 p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {state === "gps" ? (
          <LocateFixed className="h-4 w-4 shrink-0 text-stash" />
        ) : (
          <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold">
            Local feed: {countryLabel(selectedCountry)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {state === "gps"
              ? "Pinpointed country via GPS (no street coordinates stored)."
              : state === "edge"
                ? "Detected automatically from your region."
                : state === "detecting"
                  ? "Checking your locality…"
                  : "Using your profile or timezone country."}
          </p>
        </div>
        <ShieldCheck
          className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground"
          aria-label="Privacy-safe location"
        />
      </div>
      <label className="sr-only" htmlFor="feed-country">
        Choose country
      </label>
      <select
        id="feed-country"
        value={selectedCountry}
        onChange={(event) => {
          setState("manual");
          setManualCountryPreference(event.target.value);
          onCountryChange(event.target.value);
        }}
        className={cn(
          "h-9 rounded-lg border border-border bg-card px-3 text-sm font-medium outline-none",
          "sm:w-44",
        )}
      >
        {availableCountries.map((code) => (
          <option key={code} value={code} suppressHydrationWarning>
            {countryLabel(code)}
          </option>
        ))}
      </select>
    </div>
  );
}
