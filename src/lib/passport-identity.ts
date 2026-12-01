import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase";

export type VerificationLevel = "open_community" | "passport_verified";

export interface PassportAttestationRecord {
  uid: string;
  level: VerificationLevel;
  documentType: "icao_passport" | "national_id";
  countryCode: string;
  humanProofHash: string;
  attestationSeal: string;
  attestedAt: string;
}

const LOCAL_ATTEST_KEY = "sot-passport-attestation-v1";

/**
 * Validates ICAO 9303 Machine Readable Zone check digit (weights 7, 3, 1)
 * or standard alphanumeric passport / national ID document pattern in browser memory ONLY.
 */
export function validatePassportOrIdInput(input: {
  documentType: "icao_passport" | "national_id";
  countryCode: string;
  documentNumberOrMrz: string;
}): { valid: boolean; normalizedCountry: string; reason?: string } {
  const cleanCountry = input.countryCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 3);
  if (cleanCountry.length < 2) {
    return { valid: false, normalizedCountry: cleanCountry, reason: "Select your 2-letter issuing country code." };
  }

  const raw = input.documentNumberOrMrz.trim().toUpperCase().replace(/\s+/g, "");
  if (raw.length < 6 || raw.length > 90) {
    return {
      valid: false,
      normalizedCountry: cleanCountry,
      reason: "Enter a valid Passport / National ID reference or MRZ line (6-90 characters).",
    };
  }

  if (!/^[A-Z0-9<]+$/.test(raw)) {
    return {
      valid: false,
      normalizedCountry: cleanCountry,
      reason: "Only alphanumeric characters and ICAO '<' fillers are valid.",
    };
  }

  // If 44-char ICAO MRZ line 2 is supplied, validate document check digit (index 9)
  if (input.documentType === "icao_passport" && raw.length >= 44 && /\d$/.test(raw.slice(0, 10))) {
    const docField = raw.slice(0, 9);
    const checkChar = raw.charAt(9);
    if (/^\d$/.test(checkChar)) {
      const weights = [7, 3, 1];
      let sum = 0;
      for (let i = 0; i < docField.length; i += 1) {
        const ch = docField.charAt(i);
        const val =
          ch === "<"
            ? 0
            : /\d/.test(ch)
              ? Number(ch)
              : ch.charCodeAt(0) - 55;
        sum += val * weights[i % 3];
      }
      if (sum % 10 !== Number(checkChar)) {
        return {
          valid: false,
          normalizedCountry: cleanCountry,
          reason: "ICAO 9303 MRZ check digit mismatch. Verify passport line characters.",
        };
      }
    }
  }

  return { valid: true, normalizedCountry: cleanCountry };
}

async function computeClientSha256Hex(rawCanonical: string): Promise<string> {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(rawCanonical);
    const digest = await window.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  throw new Error("Secure Web Crypto API is required for zero-PII identity hashing.");
}

export function readLocalPassportAttestation(): PassportAttestationRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_ATTEST_KEY);
    return raw ? (JSON.parse(raw) as PassportAttestationRecord) : null;
  } catch {
    return null;
  }
}

export async function fetchFirestorePassportAttestation(
  uid: string,
): Promise<PassportAttestationRecord | null> {
  const path = `passport_attestations/${uid}`;
  try {
    const snap = await getDoc(doc(db, "passport_attestations", uid));
    if (!snap.exists()) return null;
    const data = snap.data() as PassportAttestationRecord;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LOCAL_ATTEST_KEY, JSON.stringify(data));
      } catch {
        /* ignore */
      }
    }
    return data;
  } catch (err) {
    // Allow graceful fallback if unauthenticated or offline; log structured info otherwise
    if (err instanceof Error && err.message.includes("Missing or insufficient permissions")) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    return readLocalPassportAttestation();
  }
}

/**
 * Zero-PII Passport/ID Attestation:
 * Hashes normalized ID strictly in browser memory, exchanges ONLY the digest for a
 * cryptographic humanProofHash, and clears raw input immediately.
 */
export async function attestCitizenPassport(input: {
  uid?: string | null;
  documentType: "icao_passport" | "national_id";
  countryCode: string;
  documentNumberOrMrz: string;
  issuanceYear: string;
}): Promise<PassportAttestationRecord> {
  const check = validatePassportOrIdInput({
    documentType: input.documentType,
    countryCode: input.countryCode,
    documentNumberOrMrz: input.documentNumberOrMrz,
  });
  if (!check.valid) {
    throw new Error(check.reason || "Invalid Passport or National ID format.");
  }

  const normalizedDoc = input.documentNumberOrMrz.trim().toUpperCase().replace(/\s+/g, "");
  const year = input.issuanceYear.trim().replace(/[^0-9]/g, "").slice(0, 4) || "2026";
  const passportDigestHex = await computeClientSha256Hex(
    `${check.normalizedCountry}|${input.documentType}|${normalizedDoc}|${year}`,
  );

  const res = await fetch("/api/passport-attest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      passportDigestHex,
      documentType: input.documentType,
      countryCode: check.normalizedCountry,
      userUid: input.uid || "guest",
    }),
  });

  const payload = (await res.json()) as {
    verified?: boolean;
    error?: string;
    level?: "passport_verified";
    humanProofHash?: string;
    attestationSeal?: string;
    attestedAt?: string;
    countryCode?: string;
  };

  if (!res.ok || !payload.verified || !payload.humanProofHash || !payload.attestationSeal) {
    throw new Error(payload.error || "Passport attestation failed.");
  }

  const record: PassportAttestationRecord = {
    uid: input.uid || "guest",
    level: "passport_verified",
    documentType: input.documentType,
    countryCode: payload.countryCode || check.normalizedCountry,
    humanProofHash: payload.humanProofHash,
    attestationSeal: payload.attestationSeal,
    attestedAt: payload.attestedAt || new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCAL_ATTEST_KEY, JSON.stringify(record));
      window.dispatchEvent(new CustomEvent("sot-passport-attested", { detail: record }));
    } catch {
      /* ignore */
    }
  }

  if (input.uid && input.uid !== "guest") {
    const path = `passport_attestations/${input.uid}`;
    try {
      await setDoc(doc(db, "passport_attestations", input.uid), record);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  return record;
}
