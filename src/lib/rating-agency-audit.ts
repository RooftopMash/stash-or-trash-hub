export interface TraditionalRatingAgencyProfile {
  id: string;
  name: string;
  brandSlug: string;
  tickerSymbol: string;
  exchange: string;
  headquarters: string;
  website: string;
  businessModel: string;
  neutralityBaselinePct: number;
  sourceTransparencyBaselinePct: number;
  baseTrustVotes: number;
  baseBiasVotes: number;
  knownCritiques: string[];
}

export interface SovereignFairnessCase {
  countryCode: string;
  countryName: string;
  agencyBenchmarkGrade: string;
  surveyBodyGrade: string;
  inspectionGrade: string;
  reportedRiskNote: string;
  localRealityCounterpoint: string;
  baseAgreeCount: number;
  baseChallengeCount: number;
}

export const TRADITIONAL_RATING_AGENCIES: TraditionalRatingAgencyProfile[] = [
  {
    id: "sovereign-credit-channel",
    name: "Independent Credit & Risk Agencies",
    brandSlug: "brands",
    tickerSymbol: "REG-A",
    exchange: "Open Submission Channel",
    headquarters: "Global Multi-Region",
    website: "https://stashortrash.com",
    businessModel: "External Sovereign & Corporate Risk Assessments Submitted for Public Comparison",
    neutralityBaselinePct: 68,
    sourceTransparencyBaselinePct: 74,
    baseTrustVotes: 0,
    baseBiasVotes: 0,
    knownCritiques: [
      "Participating agencies publish underlying debt, liquidity, and governance criteria alongside their verdict.",
      "Public observers can compare cross-regional weighting and submit source evidence for Right-of-Reply.",
    ],
  },
  {
    id: "consumer-survey-channel",
    name: "Consumer & Market Survey Bodies",
    brandSlug: "brands",
    tickerSymbol: "SURV-B",
    exchange: "Open Submission Channel",
    headquarters: "Regional & National Panels",
    website: "https://stashortrash.com",
    businessModel: "Structured Field Surveys, Service Benchmarks & Customer Satisfaction Studies",
    neutralityBaselinePct: 76,
    sourceTransparencyBaselinePct: 81,
    baseTrustVotes: 0,
    baseBiasVotes: 0,
    knownCritiques: [
      "Survey institutes submit sample size, methodology disclosures, and regional coverage alongside findings.",
      "Everyday buyers can cross-check published survey averages against real, receipt-backed verdicts.",
    ],
  },
  {
    id: "product-inspection-channel",
    name: "Technical & Quality Inspection Bureaus",
    brandSlug: "brands",
    tickerSymbol: "INSP-C",
    exchange: "Open Submission Channel",
    headquarters: "Standards & Testing Labs",
    website: "https://stashortrash.com",
    businessModel: "Batch Safety Inspections, Compliance Checks & Anti-Counterfeit Verification Reports",
    neutralityBaselinePct: 82,
    sourceTransparencyBaselinePct: 85,
    baseTrustVotes: 0,
    baseBiasVotes: 0,
    knownCritiques: [
      "Independent labs and quality systems submit batch inspection outcomes and compliance advisories.",
      "Brands and consumers can view verified test references directly in the open ledger.",
    ],
  },
];

export const SOVEREIGN_BIAS_CASES: SovereignFairnessCase[] = [
  {
    countryCode: "ZA",
    countryName: "South Africa",
    agencyBenchmarkGrade: "Agency Filings Open",
    surveyBodyGrade: "Survey Results Open",
    inspectionGrade: "Quality Audits Open",
    reportedRiskNote: "Logistics, energy availability, and public service delivery metrics submitted by external observers.",
    localRealityCounterpoint:
      "Deep local capital markets, consumer ombudsman frameworks, and retail resilience documented by local participants.",
    baseAgreeCount: 0,
    baseChallengeCount: 0,
  },
  {
    countryCode: "KE",
    countryName: "Kenya",
    agencyBenchmarkGrade: "Agency Filings Open",
    surveyBodyGrade: "Survey Results Open",
    inspectionGrade: "Quality Audits Open",
    reportedRiskNote: "External financing and fiscal indicators logged alongside regional enterprise surveys.",
    localRealityCounterpoint:
      "Mobile-money adoption, renewable grid share, and fintech service reliability logged by verified buyers.",
    baseAgreeCount: 0,
    baseChallengeCount: 0,
  },
  {
    countryCode: "NG",
    countryName: "Nigeria",
    agencyBenchmarkGrade: "Agency Filings Open",
    surveyBodyGrade: "Survey Results Open",
    inspectionGrade: "Quality Audits Open",
    reportedRiskNote: "FX liquidity and consumer pricing surveys submitted for transparent comparison.",
    localRealityCounterpoint:
      "High-growth fintech infrastructure, domestic manufacturing, and enterprise service benchmarks logged in-market.",
    baseAgreeCount: 0,
    baseChallengeCount: 0,
  },
  {
    countryCode: "GB",
    countryName: "United Kingdom",
    agencyBenchmarkGrade: "Agency Filings Open",
    surveyBodyGrade: "Survey Results Open",
    inspectionGrade: "Quality Audits Open",
    reportedRiskNote: "Regulatory compliance, consumer banking, and retail service quality submissions.",
    localRealityCounterpoint:
      "Cross-checked against live consumer turnaround times and formal dispute resolution records.",
    baseAgreeCount: 0,
    baseChallengeCount: 0,
  },
  {
    countryCode: "US",
    countryName: "United States",
    agencyBenchmarkGrade: "Agency Filings Open",
    surveyBodyGrade: "Survey Results Open",
    inspectionGrade: "Quality Audits Open",
    reportedRiskNote: "National retail, tech platform, and product safety inspection filings.",
    localRealityCounterpoint:
      "Compared against public receipt-backed feedback and warranty fulfillment rates.",
    baseAgreeCount: 0,
    baseChallengeCount: 0,
  },
];

export interface SourceChallengeNote {
  id: string;
  agencyId: string;
  countryCode: string;
  note: string;
  evidenceUrl?: string;
  verificationTier: "passport_verified" | "community";
  rightOfReply?: string;
  createdAt: string;
}

export interface AgencyAuditVoteRecord {
  agencyVotes: Record<string, "trust" | "biased">;
  sovereignVotes: Record<string, "agree" | "challenge">;
  sourceChallengeNotes: SourceChallengeNote[];
}

const AUDIT_STORAGE_KEY = "sot_rating_agency_audit_v1";

export function readAgencyAuditState(): AgencyAuditVoteRecord {
  if (typeof window === "undefined") {
    return { agencyVotes: {}, sovereignVotes: {}, sourceChallengeNotes: [] };
  }
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return { agencyVotes: {}, sovereignVotes: {}, sourceChallengeNotes: [] };
    const parsed = JSON.parse(raw) as Partial<AgencyAuditVoteRecord>;
    return {
      agencyVotes: parsed.agencyVotes || {},
      sovereignVotes: parsed.sovereignVotes || {},
      sourceChallengeNotes: Array.isArray(parsed.sourceChallengeNotes)
        ? parsed.sourceChallengeNotes
        : [],
    };
  } catch {
    return { agencyVotes: {}, sovereignVotes: {}, sourceChallengeNotes: [] };
  }
}

export function saveAgencyAuditState(state: AgencyAuditVoteRecord) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
