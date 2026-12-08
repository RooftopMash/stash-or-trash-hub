/**
 * True Locality Detection (Privacy-Safe, ISO-3166 alpha-2).
 *
 * Priority chain (when user hasn't picked a manual country override):
 *   1. GPS country-only reverse lookup (only when geolocation permission is granted;
 *      coordinates are never saved or logged — only the resolved country code is kept).
 *   2. Server / Edge IP Geo (`GET /api/geo` reading `x-vercel-ip-country`, `cf-ipcountry`, etc.).
 *   3. Device Timezone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) — e.g. Africa/Johannesburg -> ZA.
 *   4. Device language region tags — ONLY for explicit non-generic locales (never letting `en-US`
 *      misclassify South African or international devices as US).
 */

export const MANUAL_COUNTRY_STORAGE_KEY = "sot-country";
export const GPS_COUNTRY_STORAGE_KEY = "sot-gps-country";
export const EDGE_COUNTRY_STORAGE_KEY = "sot-edge-country";
export const COUNTRY_CHANGE_EVENT = "sot-country-change";

const TZ_COUNTRY: Record<string, string> = {
  // Africa
  "Africa/Johannesburg": "ZA",
  "Africa/Cape_Town": "ZA",
  "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE",
  "Africa/Cairo": "EG",
  "Africa/Accra": "GH",
  "Africa/Gaborone": "BW",
  "Africa/Maseru": "LS",
  "Africa/Mbabane": "SZ",
  "Africa/Windhoek": "NA",
  "Africa/Harare": "ZW",
  "Africa/Lusaka": "ZM",
  "Africa/Maputo": "MZ",
  "Africa/Dar_es_Salaam": "TZ",
  "Africa/Kampala": "UG",
  "Africa/Kigali": "RW",
  "Africa/Addis_Ababa": "ET",
  "Africa/Abidjan": "CI",
  "Africa/Dakar": "SN",
  "Africa/Casablanca": "MA",
  "Africa/Tunis": "TN",
  "Africa/Algiers": "DZ",
  // Europe
  "Europe/London": "GB",
  "Europe/Dublin": "IE",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Madrid": "ES",
  "Europe/Rome": "IT",
  "Europe/Amsterdam": "NL",
  "Europe/Brussels": "BE",
  "Europe/Zurich": "CH",
  "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
  "Europe/Lisbon": "PT",
  "Europe/Warsaw": "PL",
  "Europe/Moscow": "RU",
  "Europe/Istanbul": "TR",
  // Americas
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Phoenix": "US",
  "America/Anchorage": "US",
  "Pacific/Honolulu": "US",
  "America/Detroit": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Montreal": "CA",
  "America/Mexico_City": "MX",
  "America/Sao_Paulo": "BR",
  "America/Argentina/Buenos_Aires": "AR",
  "America/Bogota": "CO",
  "America/Santiago": "CL",
  // Asia / Middle East / Oceania
  "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA",
  "Asia/Doha": "QA",
  "Asia/Kolkata": "IN",
  "Asia/Singapore": "SG",
  "Asia/Jakarta": "ID",
  "Asia/Tokyo": "JP",
  "Asia/Seoul": "KR",
  "Asia/Shanghai": "CN",
  "Asia/Hong_Kong": "HK",
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
  "Australia/Perth": "AU",
  "Pacific/Auckland": "NZ",
};

const NAMES: Record<string, string> = {
  ZA: "South Africa",
  NG: "Nigeria",
  KE: "Kenya",
  EG: "Egypt",
  GH: "Ghana",
  BW: "Botswana",
  LS: "Lesotho",
  SZ: "Eswatini",
  NA: "Namibia",
  ZW: "Zimbabwe",
  ZM: "Zambia",
  ET: "Ethiopia",
  TZ: "Tanzania",
  UG: "Uganda",
  SN: "Senegal",
  CI: "Côte d'Ivoire",
  MA: "Morocco",
  GB: "United Kingdom",
  IE: "Ireland",
  FR: "France",
  DE: "Germany",
  ES: "Spain",
  IT: "Italy",
  NL: "Netherlands",
  BE: "Belgium",
  CH: "Switzerland",
  SE: "Sweden",
  NO: "Norway",
  DK: "Denmark",
  PT: "Portugal",
  PL: "Poland",
  RU: "Russia",
  TR: "Türkiye",
  US: "United States",
  CA: "Canada",
  MX: "Mexico",
  BR: "Brazil",
  AR: "Argentina",
  CO: "Colombia",
  CL: "Chile",
  JP: "Japan",
  KR: "South Korea",
  CN: "China",
  SG: "Singapore",
  IN: "India",
  ID: "Indonesia",
  AE: "United Arab Emirates",
  SA: "Saudi Arabia",
  AU: "Australia",
  NZ: "New Zealand",
};

const COUNTRY_ALIASES: Record<string, string> = {
  "south africa": "ZA",
  za: "ZA",
  nigeria: "NG",
  ng: "NG",
  kenya: "KE",
  ke: "KE",
  "united states": "US",
  us: "US",
  "united kingdom": "GB",
  uk: "GB",
  "great britain": "GB",
  canada: "CA",
  ca: "CA",
  australia: "AU",
  au: "AU",
  india: "IN",
  in: "IN",
};

function safeStorageGet(storage: "local" | "session", key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const store = storage === "local" ? window.localStorage : window.sessionStorage;
    return store.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(storage: "local" | "session", key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    const store = storage === "local" ? window.localStorage : window.sessionStorage;
    store.setItem(key, value);
  } catch {
    // Ignore restricted WebView storage errors
  }
}

export function notifyCountryChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(COUNTRY_CHANGE_EVENT));
}

export function setManualCountryPreference(code: string): void {
  const normalized = normalizeCountryCode(code);
  if (!normalized) return;
  safeStorageSet("local", MANUAL_COUNTRY_STORAGE_KEY, normalized);
  notifyCountryChanged();
}

export function getSavedManualCountry(): string | null {
  return normalizeCountryCode(safeStorageGet("local", MANUAL_COUNTRY_STORAGE_KEY));
}

export function getCachedGpsCountry(): string | null {
  return normalizeCountryCode(
    safeStorageGet("session", GPS_COUNTRY_STORAGE_KEY) ||
      safeStorageGet("local", GPS_COUNTRY_STORAGE_KEY),
  );
}

export function getCachedEdgeCountry(): string | null {
  return normalizeCountryCode(safeStorageGet("session", EDGE_COUNTRY_STORAGE_KEY));
}

/**
 * Synchronous timezone-first country detection.
 * IMPORTANT: Checks timezone BEFORE navigator.languages, and NEVER lets `en-US`
 * override non-US users (since most phones/OSes ship with `en-US` by default).
 */
export function detectTimezoneCountry(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TZ_COUNTRY[tz]) return TZ_COUNTRY[tz];
  } catch {
    /* ignore */
  }
  return null;
}

export function detectCountry(): string | null {
  const gps = getCachedGpsCountry();
  if (gps) return gps;

  const edge = getCachedEdgeCountry();
  if (edge) return edge;

  const tzCountry = detectTimezoneCountry();
  if (tzCountry) return tzCountry;

  if (typeof navigator === "undefined") return null;

  // Only trust explicit non-generic language region tags (skip `en-US` unless timezone is American)
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {
      return "";
    }
  })();

  for (const tag of navigator.languages ?? [navigator.language]) {
    const normalizedTag = (tag || "").trim();
    const parts = normalizedTag.split(/[-_]/);
    const region = parts[1]?.toUpperCase();
    if (!region || !/^[A-Z]{2}$/.test(region)) continue;

    // Never allow factory-default `en-US` to mark non-US visitors as US
    if (normalizedTag.toLowerCase() === "en-us" && !tz.startsWith("America/")) {
      continue;
    }
    return region;
  }

  return null;
}

export function getEffectiveLocalityCountry(fallback = "ZA"): string {
  return (
    getSavedManualCountry() ||
    getCachedGpsCountry() ||
    getCachedEdgeCountry() ||
    detectCountry() ||
    fallback
  );
}

let edgeGeoPromise: Promise<string | null> | null = null;

/**
 * Fetches server/edge IP geo country once per session (`x-vercel-ip-country`, etc.).
 */
export function fetchEdgeGeoCountry(): Promise<string | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const cached = getCachedEdgeCountry();
  if (cached) return Promise.resolve(cached);

  if (!edgeGeoPromise) {
    edgeGeoPromise = fetch("/api/geo", {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { countryCode?: string | null };
        const code = normalizeCountryCode(data.countryCode);
        if (code) {
          safeStorageSet("session", EDGE_COUNTRY_STORAGE_KEY, code);
          notifyCountryChanged();
        }
        return code;
      })
      .catch(() => null);
  }
  return edgeGeoPromise;
}

/**
 * Sends coordinates ONLY to `/api/geo` for country-only reverse lookup and
 * immediately discards coordinates without saving any street address or lat/lng.
 */
export async function resolveGpsCountryOnly(lat: number, lng: number): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/geo", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ lat, lng }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { countryCode?: string | null };
    const code = normalizeCountryCode(data.countryCode);
    if (code) {
      safeStorageSet("session", GPS_COUNTRY_STORAGE_KEY, code);
      safeStorageSet("local", GPS_COUNTRY_STORAGE_KEY, code);
      notifyCountryChanged();
    }
    return code;
  } catch {
    return null;
  }
}

let silentGpsChecked = false;

/**
 * If geolocation permission is ALREADY granted, silently refreshes country-only GPS locality
 * without prompting or storing coordinates.
 */
export async function refreshPermittedGpsLocality(): Promise<string | null> {
  if (silentGpsChecked || typeof window === "undefined" || typeof navigator === "undefined") {
    return getCachedGpsCountry();
  }
  silentGpsChecked = true;

  if (!navigator.geolocation) return null;

  try {
    if (navigator.permissions && typeof navigator.permissions.query === "function") {
      const status = await navigator.permissions.query({
        name: "geolocation" as PermissionName,
      });
      if (status.state !== "granted") {
        return getCachedGpsCountry();
      }
    } else if (!getCachedGpsCountry()) {
      // Without Permissions API, don't trigger unsolicited prompt on passive load
      return null;
    }
  } catch {
    if (!getCachedGpsCountry()) return null;
  }

  return new Promise<string | null>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        void resolveGpsCountryOnly(latitude, longitude).then(resolve);
      },
      () => resolve(getCachedGpsCountry()),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 600_000 },
    );
  });
}

export function normalizeCountryCode(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const raw = value.trim().toLowerCase().replace(/[._-]+/g, " ").replace(/\s+/g, " ");
  if (/^[a-z]{2}$/.test(raw)) return raw.toUpperCase();
  if (COUNTRY_ALIASES[raw]) return COUNTRY_ALIASES[raw];
  const byName = Object.entries(NAMES).find(([, name]) => name.toLowerCase() === raw)?.[0];
  return byName ?? null;
}

// ISO 3166-1 alpha-2 coverage for the complete country selector. Keeping the
// registry here means markets with no imported brands are still discoverable.
export const WORLD_COUNTRY_CODES =
  `AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW`.split(
    " ",
  );

export function countryOptions(values: Array<string | null | undefined>): string[] {
  const supplied = values
    .map(normalizeCountryCode)
    .filter((value): value is string => Boolean(value));
  return Array.from(new Set([...WORLD_COUNTRY_CODES, ...supplied])).sort((a, b) =>
    a.localeCompare(b),
  );
}

export function countryFlag(code: string | null): string {
  const normalized = normalizeCountryCode(code);
  if (!normalized) return "";
  return normalized
    .split("")
    .map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0)))
    .join("");
}

export function countryLabel(code: string | null, locale?: string): string {
  const normalized = normalizeCountryCode(code);
  if (!normalized) return "";
  return `${countryFlag(normalized)} ${countryName(normalized, locale)}`;
}

export function countryName(code: string | null, locale?: string): string {
  if (!code) return "";
  try {
    const dn = new Intl.DisplayNames([locale ?? "en"], { type: "region" });
    return dn.of(code) ?? NAMES[code] ?? code;
  } catch {
    return NAMES[code] ?? code;
  }
}
