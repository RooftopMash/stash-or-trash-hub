export interface TraditionalRatingAgencyProfile {
  id: "moodys" | "sp-global" | "fitch";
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
  moodysGrade: string;
  spGrade: string;
  fitchGrade: string;
  reportedRiskNote: string;
  localRealityCounterpoint: string;
  baseAgreeCount: number;
  baseChallengeCount: number;
}

export const TRADITIONAL_RATING_AGENCIES: TraditionalRatingAgencyProfile[] = [
  {
    id: "moodys",
    name: "Moody's Investors Service",
    brandSlug: "moody-s-investors-service",
    tickerSymbol: "MCO",
    exchange: "NYSE",
    headquarters: "New York, United States",
    website: "https://www.moodys.com",
    businessModel: "Issuer-Pays Sovereign & Corporate Credit Ratings",
    neutralityBaselinePct: 46,
    sourceTransparencyBaselinePct: 51,
    baseTrustVotes: 142,
    baseBiasVotes: 198,
    knownCritiques: [
      "Often penalizes emerging African & Global South borrowers with wider risk spreads than macro debt-to-GDP ratios explain.",
      "Relies heavily on non-public issuer interviews and proprietary judgment weights difficult for citizens to verify.",
      "Issuer-pays fee structure raises recurring conflict-of-interest scrutiny.",
    ],
  },
  {
    id: "sp-global",
    name: "S&P Global Ratings",
    brandSlug: "s-p-global-ratings",
    tickerSymbol: "SPGI",
    exchange: "NYSE",
    headquarters: "New York, United States",
    website: "https://www.spglobal.com/ratings",
    businessModel: "Issuer-Pays Sovereign, Structured Finance & ESG Ratings",
    neutralityBaselinePct: 44,
    sourceTransparencyBaselinePct: 49,
    baseTrustVotes: 129,
    baseBiasVotes: 214,
    knownCritiques: [
      "Asymmetric downgrade speed on developing economies vs. highly indebted G7 economies.",
      "Opaque qualitative political-risk deductions rarely audited by independent local economists.",
      "Paid billions in historical settlements over inflated pre-2008 structured product ratings.",
    ],
  },
  {
    id: "fitch",
    name: "Fitch Ratings",
    brandSlug: "fitch-ratings",
    tickerSymbol: "TRI",
    exchange: "Private (Hearst)",
    headquarters: "New York & London",
    website: "https://www.fitchratings.com",
    businessModel: "Dual-HQ Sovereign & Corporate Credit Agency",
    neutralityBaselinePct: 49,
    sourceTransparencyBaselinePct: 53,
    baseTrustVotes: 118,
    baseBiasVotes: 144,
    knownCritiques: [
      "Concentrated Western financial center methodology with limited on-ground emerging-market representation.",
      "Sovereign outlook shifts frequently trigger abrupt currency volatility for developing nations.",
    ],
  },
];

export const SOVEREIGN_BIAS_CASES: SovereignFairnessCase[] = [
  {
    countryCode: "ZA",
    countryName: "South Africa",
    moodysGrade: "Ba2 (Sub-Investment)",
    spGrade: "BB- (Sub-Investment)",
    fitchGrade: "BB- (Sub-Investment)",
    reportedRiskNote: "Grid constraints, logistics bottlenecks, and fiscal deficit trajectory cited.",
    localRealityCounterpoint:
      "Deep local capital markets, independent Reserve Bank (SARB), domestic-currency bond depth, and clean grid recovery momentum often under-weighted vs. peers.",
    baseAgreeCount: 310,
    baseChallengeCount: 840,
  },
  {
    countryCode: "KE",
    countryName: "Kenya",
    moodysGrade: "Caa1 (High Risk)",
    spGrade: "B- (Speculative)",
    fitchGrade: "B- (Speculative)",
    reportedRiskNote: "External debt servicing costs and tax policy protests cited.",
    localRealityCounterpoint:
      "East Africa's leading fintech & mobile-money ecosystem (M-Pesa), renewable geothermal grid (>85%), and resilient services GDP growth.",
    baseAgreeCount: 195,
    baseChallengeCount: 620,
  },
  {
    countryCode: "NG",
    countryName: "Nigeria",
    moodysGrade: "Caa1 (Speculative)",
    spGrade: "B- (Speculative)",
    fitchGrade: "B- (Speculative)",
    reportedRiskNote: "FX liquidity pressure and inflation cited.",
    localRealityCounterpoint:
      "Africa's largest fintech startup corridor (Paystack, Flutterwave, Moniepoint), domestic refining capacity, and dynamic tech export economy.",
    baseAgreeCount: 224,
    baseChallengeCount: 590,
  },
  {
    countryCode: "GH",
    countryName: "Ghana",
    moodysGrade: "Caa2 (Restructuring)",
    spGrade: "SD / CCC+",
    fitchGrade: "RD / CCC+",
    reportedRiskNote: "External Eurobond restructuring and inflation shock cited.",
    localRealityCounterpoint:
      "Citizens point to commodity export value capture and local SME resilience; scrutiny on why late abrupt downgrades worsened borrowing spreads.",
    baseAgreeCount: 168,
    baseChallengeCount: 512,
  },
  {
    countryCode: "BR",
    countryName: "Brazil",
    moodysGrade: "Ba1 (Sub-Investment)",
    spGrade: "BB (Sub-Investment)",
    fitchGrade: "BB (Sub-Investment)",
    reportedRiskNote: "Public debt servicing and fiscal spending rules cited.",
    localRealityCounterpoint:
      "Massive trade surplus, PIX instant payment adoption, clean energy matrix, and high FX reserves often compared starkly against higher-debt developed nations.",
    baseAgreeCount: 290,
    baseChallengeCount: 670,
  },
  {
    countryCode: "US",
    countryName: "United States",
    moodysGrade: "Aaa (Negative Outlook)",
    spGrade: "AA+ (Stable)",
    fitchGrade: "AA+ (Stable)",
    reportedRiskNote: "Debt-to-GDP >120% & repeated debt-ceiling standoffs, yet top-tier grade maintained.",
    localRealityCounterpoint:
      "Critics question structural reserve-currency leniency compared to strict penalties imposed on Global South sovereigns with lower debt ratios.",
    baseAgreeCount: 510,
    baseChallengeCount: 745,
  },
];

export interface SourceChallengeNote {
  id: string;
  agencyId: string;
  countryCode: string;
  note: string;
  evidenceUrl?: string;
  verificationTier: "open_community" | "passport_verified";
  rightOfReply?: string;
  createdAt: string;
}

export interface AgencyAuditVoteRecord {
  agencyVotes: Record<string, "trust" | "biased">;
  sovereignVotes: Record<string, "agree" | "challenge">;
  sourceChallengeNotes: SourceChallengeNote[];
}

const AGENCY_AUDIT_STORAGE_KEY = "sot-rating-agency-audit-v1";

export function readAgencyAuditState(): AgencyAuditVoteRecord {
  if (typeof window === "undefined") {
    return { agencyVotes: {}, sovereignVotes: {}, sourceChallengeNotes: [] };
  }
  try {
    const raw = window.localStorage.getItem(AGENCY_AUDIT_STORAGE_KEY);
    if (!raw) return { agencyVotes: {}, sovereignVotes: {}, sourceChallengeNotes: [] };
    const parsed = JSON.parse(raw) as Partial<AgencyAuditVoteRecord>;
    return {
      agencyVotes: parsed.agencyVotes ?? {},
      sovereignVotes: parsed.sovereignVotes ?? {},
      sourceChallengeNotes: parsed.sourceChallengeNotes ?? [],
    };
  } catch {
    return { agencyVotes: {}, sovereignVotes: {}, sourceChallengeNotes: [] };
  }
}

export function saveAgencyAuditState(next: AgencyAuditVoteRecord): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AGENCY_AUDIT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}
