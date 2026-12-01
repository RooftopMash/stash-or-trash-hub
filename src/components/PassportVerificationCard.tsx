import { useEffect, useState } from "react";
import { CheckCircle2, Globe2, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useCountry } from "@/hooks/useCountry";
import {
  attestCitizenPassport,
  fetchFirestorePassportAttestation,
  readLocalPassportAttestation,
  type PassportAttestationRecord,
} from "@/lib/passport-identity";
import { countryFlag, countryName } from "@/lib/geo";
import { cn } from "@/lib/utils";

const COUNTRY_CHOICES = [
  "ZA",
  "NG",
  "KE",
  "GH",
  "US",
  "GB",
  "DE",
  "IN",
  "BR",
  "AU",
  "CA",
  "SG",
];

export function PassportVerificationCard({
  compact = false,
  onVerified,
}: {
  compact?: boolean;
  onVerified?: (record: PassportAttestationRecord) => void;
}) {
  const { user } = useAuth();
  const visitorCountry = useCountry();
  const [attestation, setAttestation] = useState<PassportAttestationRecord | null>(() =>
    readLocalPassportAttestation(),
  );
  const [docType, setDocType] = useState<"icao_passport" | "national_id">("icao_passport");
  const [countryCode, setCountryCode] = useState<string>(() => (visitorCountry || "ZA").toUpperCase());
  const [docInput, setDocInput] = useState("");
  const [issuanceYear, setIssuanceYear] = useState("2025");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (user?.id) {
      void fetchFirestorePassportAttestation(user.id).then((rec) => {
        if (active && rec) setAttestation(rec);
      });
    }
    const sync = (ev: Event) => {
      const detail = (ev as CustomEvent<PassportAttestationRecord>).detail;
      if (detail) setAttestation(detail);
    };
    window.addEventListener("sot-passport-attested", sync);
    return () => {
      active = false;
      window.removeEventListener("sot-passport-attested", sync);
    };
  }, [user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const rec = await attestCitizenPassport({
        uid: user?.id,
        documentType: docType,
        countryCode,
        documentNumberOrMrz: docInput,
        issuanceYear,
      });
      setDocInput("");
      setAttestation(rec);
      onVerified?.(rec);
      toast.success(
        `Zero-PII Passport Verification complete (${rec.countryCode}). Raw ID discarded from memory.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not verify passport checksum.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" />
            Zero-PII 1-Human-1-Vote · Passport &amp; National ID Attestation
          </p>
          <h3 className="mt-1 font-display text-base sm:text-lg font-extrabold text-foreground">
            {attestation
              ? "Passport-Verified Citizen Standing Active"
              : "Upgrade to Passport-Verified Voter Standing"}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground max-w-2xl">
            Zero raw passport numbers, photos, or names are ever uploaded or stored. Your device checks the ICAO format locally and exchanges only a salted SHA-256 cryptographic proof hash.
          </p>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold",
            attestation
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "bg-slate-100 dark:bg-slate-800 text-muted-foreground",
          )}
        >
          {attestation ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {countryFlag(attestation.countryCode)} Verified Citizen
              </span>
            </>
          ) : (
            <>
              <Globe2 className="h-3.5 w-3.5" />
              <span>Open Community Tier</span>
            </>
          )}
        </span>
      </div>

      {attestation ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-3 text-xs">
          <div className="space-y-0.5 min-w-0">
            <p className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300 truncate">
              Proof Hash: {attestation.humanProofHash}
            </p>
            <p className="text-muted-foreground">
              Seal: <span className="font-mono">{attestation.attestationSeal}</span> · Country:{" "}
              <strong>{countryName(attestation.countryCode) || attestation.countryCode}</strong> · Raw ID Not Stored
            </p>
          </div>
          {!compact && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setAttestation(null)}
              className="min-h-[36px] shrink-0 text-xs font-bold"
            >
              Re-Attest Passport
            </Button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-border pt-3">
          <div className="grid gap-2.5 sm:grid-cols-[160px_140px_1fr_100px]">
            <select
              aria-label="Document type"
              value={docType}
              onChange={(e) => setDocType(e.target.value as "icao_passport" | "national_id")}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none"
            >
              <option value="icao_passport">ICAO Passport</option>
              <option value="national_id">National ID</option>
            </select>

            <select
              aria-label="Issuing country"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none"
            >
              {COUNTRY_CHOICES.map((c) => (
                <option key={c} value={c}>
                  {countryFlag(c)} {c}
                </option>
              ))}
            </select>

            <Input
              type="password"
              autoComplete="off"
              value={docInput}
              onChange={(e) => setDocInput(e.target.value)}
              placeholder="Passport / National ID # or ICAO MRZ line (hashed locally)"
              className="h-10 font-mono text-xs"
            />

            <Input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={issuanceYear}
              onChange={(e) => setIssuanceYear(e.target.value)}
              placeholder="Year"
              aria-label="Issuance year"
              className="h-10 font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setDocType("icao_passport");
                setCountryCode("ZA");
                setDocInput("A123456784ZAF9504129M3001015<<<<<<<<<<<<<<02");
                setIssuanceYear("2025");
              }}
              className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            >
              Use ICAO Sample Checksum Line
            </button>

            <Button
              type="submit"
              disabled={busy}
              className="min-h-[40px] gap-1.5 bg-slate-950 text-[#f5d061] hover:bg-slate-900 dark:bg-[#d6a928] dark:text-slate-950 text-xs font-black"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{busy ? "Computing Proof Hash..." : "Verify Zero-PII Passport"}</span>
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
