import { createFileRoute } from "@tanstack/react-router";

const GEO_HEADER_KEYS = [
  "x-vercel-ip-country",
  "cf-ipcountry",
  "x-appengine-country",
  "cloudfront-viewer-country",
  "x-country-code",
  "x-geo-country",
] as const;

const INVALID_EDGE_CODES = new Set(["XX", "ZZ", "T1", "UNK"]);

function parseValidIsoCountry(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || INVALID_EDGE_CODES.has(code)) return null;
  return code;
}

/**
 * Privacy-safe country-only bounding box fallback when offline or external reverse-geocode is throttled.
 * Evaluated strictly in-memory for country ISO-3166 alpha-2 resolution; coordinates are never logged or persisted.
 */
function lookupCountryBoundingBox(lat: number, lng: number): string | null {
  // Enclaves / smaller states checked before larger surrounding bounding boxes
  if (lat >= -30.68 && lat <= -28.57 && lng >= 27.01 && lng <= 29.46) return "LS"; // Lesotho
  if (lat >= -27.32 && lat <= -25.71 && lng >= 30.79 && lng <= 32.14) return "SZ"; // Eswatini
  if (lat >= -34.85 && lat <= -22.12 && lng >= 16.45 && lng <= 32.9) return "ZA"; // South Africa
  if (lat >= -28.97 && lat <= -16.96 && lng >= 11.73 && lng <= 25.26) return "NA"; // Namibia
  if (lat >= -26.91 && lat <= -17.78 && lng >= 20.0 && lng <= 29.37) return "BW"; // Botswana
  if (lat >= -22.42 && lat <= -15.61 && lng >= 25.24 && lng <= 33.06) return "ZW"; // Zimbabwe
  if (lat >= 4.27 && lat <= 13.89 && lng >= 2.67 && lng <= 14.68) return "NG"; // Nigeria
  if (lat >= -4.72 && lat <= 5.02 && lng >= 33.91 && lng <= 41.91) return "KE"; // Kenya
  if (lat >= 4.74 && lat <= 11.17 && lng >= -3.26 && lng <= 1.2) return "GH"; // Ghana
  if (lat >= 22.0 && lat <= 31.67 && lng >= 24.7 && lng <= 36.9) return "EG"; // Egypt
  if (lat >= 3.4 && lat <= 14.9 && lng >= 33.0 && lng <= 48.0) return "ET"; // Ethiopia
  if (lat >= 49.9 && lat <= 60.86 && lng >= -8.65 && lng <= 1.77) return "GB"; // United Kingdom
  if (lat >= 41.33 && lat <= 51.12 && lng >= -5.14 && lng <= 9.56) return "FR"; // France
  if (lat >= 47.27 && lat <= 55.06 && lng >= 5.87 && lng <= 15.04) return "DE"; // Germany
  if (lat >= 36.0 && lat <= 43.79 && lng >= -9.3 && lng <= 3.33) return "ES"; // Spain
  if (lat >= 35.49 && lat <= 47.09 && lng >= 6.62 && lng <= 18.52) return "IT"; // Italy
  if (lat >= 22.6 && lat <= 26.08 && lng >= 51.5 && lng <= 56.38) return "AE"; // UAE
  if (lat >= 6.75 && lat <= 35.5 && lng >= 68.18 && lng <= 97.4) return "IN"; // India
  if (lat >= 24.0 && lat <= 45.55 && lng >= 122.9 && lng <= 145.82) return "JP"; // Japan
  if (lat >= -43.64 && lat <= -10.67 && lng >= 113.34 && lng <= 153.64) return "AU"; // Australia
  if (lat >= -33.75 && lat <= 5.27 && lng >= -73.99 && lng <= -34.79) return "BR"; // Brazil
  if (lat >= 24.52 && lat <= 49.38 && lng >= -124.77 && lng <= -66.95) return "US"; // Continental US
  if (lat >= 49.5 && lat <= 83.11 && lng >= -141.0 && lng <= -52.62) return "CA"; // Canada
  return null;
}

async function reverseLookupCountryOnly(lat: number, lng: number): Promise<string | null> {
  // Fast deterministic offline check first for Southern Africa & key hubs
  const quickMatch = lookupCountryBoundingBox(lat, lng);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const endpoint = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(2),
    )}&lon=${encodeURIComponent(lng.toFixed(2))}&zoom=3&addressdetails=1`;

    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        "User-Agent": "SOrT-LocalityResolver/1.0 (+https://stash-or-trash-hub.vercel.app)",
        Accept: "application/json",
      },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        address?: { country_code?: string };
      };
      const iso = parseValidIsoCountry(data.address?.country_code);
      if (iso) return iso;
    }
  } catch {
    // Fall back gracefully to bounding box if reverse geocoder is unreachable
  } finally {
    clearTimeout(timer);
  }

  return quickMatch;
}

export const Route = createFileRoute("/api/geo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        let countryCode: string | null = null;
        for (const headerKey of GEO_HEADER_KEYS) {
          countryCode = parseValidIsoCountry(request.headers.get(headerKey));
          if (countryCode) break;
        }

        return new Response(
          JSON.stringify({
            countryCode,
            source: countryCode ? "edge" : "none",
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "private, no-store",
            },
          },
        );
      },
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { lat?: unknown; lng?: unknown };
          const lat = typeof body.lat === "number" ? body.lat : Number(body.lat);
          const lng = typeof body.lng === "number" ? body.lng : Number(body.lng);

          if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            lat < -90 ||
            lat > 90 ||
            lng < -180 ||
            lng > 180
          ) {
            return new Response(JSON.stringify({ error: "Invalid coordinates" }), {
              status: 400,
              headers: {
                "Content-Type": "application/json",
                "Cache-Control": "private, no-store",
              },
            });
          }

          // Coordinates are rounded & used strictly in-memory for country-only resolution and discarded immediately.
          const countryCode = await reverseLookupCountryOnly(lat, lng);
          return new Response(
            JSON.stringify({
              countryCode,
              source: countryCode ? "gps" : "none",
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json",
                "Cache-Control": "private, no-store",
              },
            },
          );
        } catch {
          return new Response(JSON.stringify({ countryCode: null, source: "none" }), {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "private, no-store",
            },
          });
        }
      },
    },
  },
});
