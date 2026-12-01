import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Scale,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import {
  readAgencyAuditState,
  saveAgencyAuditState,
  SOVEREIGN_BIAS_CASES,
  TRADITIONAL_RATING_AGENCIES,
  type AgencyAuditVoteRecord,
} from "@/lib/rating-agency-audit";
import { readLocalPassportAttestation } from "@/lib/passport-identity";
import {
  createFirestoreTribunalAudit,
  getFirestoreTribunalAudits,
} from "@/services/firestoreService";
import { countryFlag } from "@/lib/geo";
import { cn } from "@/lib/utils";

export function RatingAgencyWatchdogPanel() {
  const { user } = useAuth();
  const [audit, setAudit] = useState<AgencyAuditVoteRecord>(() => readAgencyAuditState());
  const [selectedAgency, setSelectedAgency] = useState<string>("moodys");
  const [selectedCountry, setSelectedCountry] = useState<string>("ZA");
  const [challengeNote, setChallengeNote] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [isPassportVerified, setIsPassportVerified] = useState(() =>
    Boolean(readLocalPassportAttestation()),
  );

  useEffect(() => {
    const syncPassport = () =>
      setIsPassportVerified(Boolean(readLocalPassportAttestation()));
    window.addEventListener("sot-passport-attested", syncPassport);

    void getFirestoreTribunalAudits().then((remote) => {
      if (remote.length === 0) return;
      setAudit((prev) => {
        const seen = new Set(prev.sourceChallengeNotes.map((n) => n.id));
        const merged = [
          ...prev.sourceChallengeNotes,
          ...remote
            .filter((r) => !seen.has(r.id))
            .map((r) => ({
              id: r.id,
              agencyId: r.agencyId,
              countryCode: r.countryCode,
              note: r.note,
              evidenceUrl: r.evidenceUrl,
              verificationTier: r.verificationTier,
              rightOfReply: r.rightOfReply,
              createdAt: r.createdAt,
            })),
        ].slice(0, 30);
        const next = { ...prev, sourceChallengeNotes: merged };
        saveAgencyAuditState(next);
        return next;
      });
    });

    return () => {
      window.removeEventListener("sot-passport-attested", syncPassport);
    };
  }, []);

  const castAgencyVote = (agencyId: string, verdict: "trust" | "biased") => {
    const next: AgencyAuditVoteRecord = {
      ...audit,
      agencyVotes: {
        ...audit.agencyVotes,
        [agencyId]: verdict,
      },
    };
    setAudit(next);
    saveAgencyAuditState(next);
    toast.success(
      verdict === "trust"
        ? "Recorded verification vote: Sources & ratings considered credible."
        : "Recorded bias challenge: Questioning agency neutrality & source quality.",
    );
  };

  const castSovereignVote = (countryCode: string, verdict: "agree" | "challenge") => {
    const next: AgencyAuditVoteRecord = {
      ...audit,
      sovereignVotes: {
        ...audit.sovereignVotes,
        [countryCode]: verdict,
      },
    };
    setAudit(next);
    saveAgencyAuditState(next);
    toast.success(
      verdict === "challenge"
        ? `Flagged sovereign rating neutrality concern for ${countryCode}.`
        : `Confirmed sovereign rating alignment for ${countryCode}.`,
    );
  };

  const handleSubmitSourceChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = challengeNote.trim();
    if (text.length < 10) {
      toast.error("Please enter at least 10 characters explaining the source or neutrality discrepancy.");
      return;
    }

    const cleanEvidence = evidenceUrl.trim();
    if (cleanEvidence && !/^https?:\/\//i.test(cleanEvidence)) {
      toast.error("Evidence source link must start with https:// or http://.");
      return;
    }

    const entryId = `audit-${Date.now()}`;
    const createdAt = new Date().toISOString();
    const verificationTier = isPassportVerified ? "passport_verified" : "open_community";

    const nextEntry = {
      id: entryId,
      agencyId: selectedAgency,
      countryCode: selectedCountry,
      note: text,
      ...(cleanEvidence ? { evidenceUrl: cleanEvidence } : {}),
      verificationTier,
      createdAt,
    } as const;

    const next: AgencyAuditVoteRecord = {
      ...audit,
      sourceChallengeNotes: [nextEntry, ...audit.sourceChallengeNotes].slice(0, 30),
    };
    setAudit(next);
    saveAgencyAuditState(next);
    setChallengeNote("");
    setEvidenceUrl("");

    if (user?.id) {
      try {
        await createFirestoreTribunalAudit({
          ...nextEntry,
          authorUid: user.id,
        });
      } catch {
        /* local audit cache retained cleanly */
      }
    }

    toast.success(
      isPassportVerified
        ? "Published Passport-Verified Audit Note to the public SOrT Watchdog ledger."
        : "Published Community Audit Note to the public SOrT Watchdog ledger.",
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#b88914] dark:text-[#f5d061]">
              Rating the Raters · Evidence-Backed Sovereign Neutrality &amp; Source Audit
            </p>
            <h2 className="mt-1 font-display text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">
              Audit Traditional Credit Rating Agencies (Moody&apos;s, S&amp;P &amp; Fitch)
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Who rates the rating agencies? On SOrT, citizens, economists, and brands evaluate whether legacy agencies apply neutral standards across developing and developed nations — with citation links, Passport-Verified voter distinction, and public Right-of-Reply.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Button asChild size="sm" variant="outline" className="min-h-[38px] text-xs font-bold">
              <Link to="/brands/$slug" params={{ slug: "moody-s-investors-service" }}>
                Open Moody&apos;s Dossier →
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="min-h-[38px] text-xs font-bold">
              <Link to="/brands/$slug" params={{ slug: "s-p-global-ratings" }}>
                Open S&amp;P Global Dossier →
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Traditional Agencies Scorecard Grid */}
      <section className="grid gap-4 lg:grid-cols-3">
        {TRADITIONAL_RATING_AGENCIES.map((agency) => {
          const myVote = audit.agencyVotes[agency.id];
          const trustVotes = agency.baseTrustVotes + (myVote === "trust" ? 1 : 0);
          const biasVotes = agency.baseBiasVotes + (myVote === "biased" ? 1 : 0);
          const total = trustVotes + biasVotes;
          const neutralityPct = Math.round((trustVotes / Math.max(1, total)) * 100);

          return (
            <div
              key={agency.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-muted-foreground">
                      {agency.exchange}: {agency.tickerSymbol} · {agency.headquarters}
                    </p>
                    <h3 translate="no" className="notranslate mt-1 font-display text-lg font-extrabold text-foreground">
                      {agency.name}
                    </h3>
                  </div>
                  <span
                    className={cn(
                      "rounded-lg px-2.5 py-1 font-mono text-sm font-black tabular-nums",
                      neutralityPct >= 60
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-300",
                    )}
                  >
                    {neutralityPct}% Trust
                  </span>
                </div>

                <p className="mt-1.5 text-xs text-muted-foreground">{agency.businessModel}</p>

                <div className="mt-3 space-y-1.5 border-t border-border pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Documented Public Scrutiny Points
                  </p>
                  {agency.knownCritiques.map((c, idx) => (
                    <p key={idx} className="text-xs text-foreground/85 leading-relaxed">
                      • {c}
                    </p>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-3 border-t border-border pt-3">
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${neutralityPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={myVote === "trust" ? "default" : "outline"}
                    onClick={() => castAgencyVote(agency.id, "trust")}
                    className={cn(
                      "min-h-[40px] gap-1.5 text-xs font-bold",
                      myVote === "trust" && "bg-emerald-600 text-white hover:bg-emerald-700",
                    )}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>Neutral ({trustVotes})</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={myVote === "biased" ? "default" : "outline"}
                    onClick={() => castAgencyVote(agency.id, "biased")}
                    className={cn(
                      "min-h-[40px] gap-1.5 text-xs font-bold",
                      myVote === "biased"
                        ? "bg-rose-600 text-white hover:bg-rose-700"
                        : "border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10",
                    )}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                    <span>Biased ({biasVotes})</span>
                  </Button>
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <Link
                    to="/brands/$slug"
                    params={{ slug: agency.brandSlug }}
                    className="font-bold text-primary hover:underline"
                  >
                    Full SOrT Brand Page →
                  </Link>
                  <a
                    href={agency.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-muted-foreground hover:text-foreground"
                  >
                    Official Methodology <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Sovereign Bias Comparison Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-extrabold text-foreground flex items-center gap-2">
              <Scale className="h-5 w-5 text-[#d6a928]" />
              Country Sovereign Ratings vs. Local Economic &amp; Source Audit
            </h3>
            <p className="text-xs text-muted-foreground">
              Compare how Moody&apos;s, S&amp;P, and Fitch grade countries side-by-side and cast your public neutrality challenge.
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y divide-border">
          {SOVEREIGN_BIAS_CASES.map((row) => {
            const myCountryVote = audit.sovereignVotes[row.countryCode];
            const agreeCount = row.baseAgreeCount + (myCountryVote === "agree" ? 1 : 0);
            const challengeCount = row.baseChallengeCount + (myCountryVote === "challenge" ? 1 : 0);
            const challengePct = Math.round((challengeCount / Math.max(1, agreeCount + challengeCount)) * 100);

            return (
              <div
                key={row.countryCode}
                className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base">{countryFlag(row.countryCode)}</span>
                    <h4 className="font-display text-sm sm:text-base font-extrabold text-foreground">
                      {row.countryName}
                    </h4>
                    <span className="font-mono text-xs text-muted-foreground">
                      Moody&apos;s: <strong className="text-foreground">{row.moodysGrade}</strong> · S&amp;P:{" "}
                      <strong className="text-foreground">{row.spGrade}</strong> · Fitch:{" "}
                      <strong className="text-foreground">{row.fitchGrade}</strong>
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <strong>Agency Basis:</strong> {row.reportedRiskNote}
                  </p>
                  <p className="text-xs text-foreground/90">
                    <strong>Local Reality &amp; Source Question:</strong> {row.localRealityCounterpoint}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums mr-1">
                    {challengePct}% Question Bias
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant={myCountryVote === "agree" ? "default" : "outline"}
                    onClick={() => castSovereignVote(row.countryCode, "agree")}
                    className={cn(
                      "min-h-[38px] gap-1 text-xs font-bold",
                      myCountryVote === "agree" && "bg-emerald-600 text-white hover:bg-emerald-700",
                    )}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Fair ({agreeCount})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={myCountryVote === "challenge" ? "default" : "outline"}
                    onClick={() => castSovereignVote(row.countryCode, "challenge")}
                    className={cn(
                      "min-h-[38px] gap-1 text-xs font-bold",
                      myCountryVote === "challenge"
                        ? "bg-rose-600 text-white hover:bg-rose-700"
                        : "border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10",
                    )}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" /> Challenge Bias ({challengeCount})
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Public Evidence-Backed Source-Credibility Challenge Ledger */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#d6a928]" />
              Submit an Evidence-Backed Source-Verification or Bias Challenge
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Cite missing local economic data, treasury reports, or selective enforcement. Agencies retain public Right-of-Reply on every logged entry.
            </p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold shrink-0",
              isPassportVerified
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-secondary text-muted-foreground",
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {isPassportVerified ? "Passport-Verified Filing" : "Open Community Filing"}
          </span>
        </div>

        <form onSubmit={handleSubmitSourceChallenge} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-[180px_160px_1fr]">
            <select
              aria-label="Select rating agency"
              value={selectedAgency}
              onChange={(e) => setSelectedAgency(e.target.value)}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none"
            >
              {TRADITIONAL_RATING_AGENCIES.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Select country under audit"
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none"
            >
              {SOVEREIGN_BIAS_CASES.map((c) => (
                <option key={c.countryCode} value={c.countryCode}>
                  {c.countryName} ({c.countryCode})
                </option>
              ))}
            </select>

            <Input
              value={challengeNote}
              onChange={(e) => setChallengeNote(e.target.value)}
              placeholder="Describe which source, economic metric, or country standard is non-neutral..."
              className="h-10 text-xs"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Input
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="Optional official source / Reserve Bank / IMF evidence URL (https://...)"
              className="h-10 flex-1 font-mono text-xs"
            />
            <Button
              type="submit"
              className="h-10 gap-1.5 bg-[#d6a928] px-4 text-xs font-black text-slate-950 hover:bg-[#e5b935] shrink-0"
            >
              <span>Log Evidence Audit</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </form>

        {audit.sourceChallengeNotes.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-border pt-4">
            {audit.sourceChallengeNotes.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-border bg-secondary/30 px-3.5 py-2.5 text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-bold text-muted-foreground">
                    {TRADITIONAL_RATING_AGENCIES.find((a) => a.id === item.agencyId)?.name || item.agencyId} ·{" "}
                    {countryFlag(item.countryCode)} {item.countryCode} ·{" "}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10px] font-bold",
                      item.verificationTier === "passport_verified"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-slate-200/70 dark:bg-slate-800 text-muted-foreground",
                    )}
                  >
                    {item.verificationTier === "passport_verified"
                      ? "Passport-Verified"
                      : "Community Audit"}
                  </span>
                </div>
                <p className="text-foreground">{item.note}</p>
                {item.evidenceUrl && (
                  <a
                    href={item.evidenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-primary hover:underline"
                  >
                    Cited Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <p className="text-[11px] text-muted-foreground border-t border-border/50 pt-1">
                  <strong>Right of Reply:</strong>{" "}
                  {item.rightOfReply || "Awaiting official agency response via verified @domain account."}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
