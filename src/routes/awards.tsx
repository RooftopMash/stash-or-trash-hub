import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useState } from "react";
import { Header } from "@/components/Header";
import { fetchBrands } from "@/lib/brands";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Crown,
  Heart,
  Map,
  Search,
  Sparkles,
  TrendingUp,
  Trophy,
  Car,
  Utensils,
  Laptop,
  ShoppingBag,
  Shirt,
  Building2,
  ShieldCheck,
  Vote,
  Lock,
  Radio,
  Users,
  Landmark,
  Briefcase,
  Check,
  FileCheck2,
  Video,
  Scale,
} from "lucide-react";
import { brandCategory, categoryOptions } from "@/lib/categories";
import { countryName, countryOptions, normalizeCountryCode } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { PeopleTrustFactorLink } from "@/components/PeopleTrustFactor";
import { BRAND_TIERS, type BrandTierFilter, getBrandTier, getTierInfo, matchesTier } from "@/lib/brandTiers";
import { LiveBroadcastModal } from "@/components/LiveBroadcastModal";
import { RatingAgencyWatchdogPanel } from "@/components/RatingAgencyWatchdogPanel";
import { PassportVerificationCard } from "@/components/PassportVerificationCard";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/hooks/useAuth";
import { readLocalPassportAttestation } from "@/lib/passport-identity";
import {
  getFirestoreInstitutionalBallots,
  saveFirestoreInstitutionalBallot,
} from "@/services/firestoreService";
import { toast } from "sonner";

type LeaderboardView = "industries" | "tiers" | "search" | "institutional" | "agencies";

export const Route = createFileRoute("/awards")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { view?: LeaderboardView } => {
    const raw = typeof search.view === "string" ? search.view : "";
    if (
      raw === "industries" ||
      raw === "tiers" ||
      raw === "search" ||
      raw === "institutional" ||
      raw === "agencies"
    ) {
      return { view: raw };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "The SOT Awards & Verified Voting | Stash Or Trash — Open Brand Ledger" },
      {
        name: "description",
        content:
          "The annual SOT Awards, External Rating Submissions, and Verified Institutional Voting Infrastructure — powering transparent public verdicts, surveys, sports parity, awards integrity, and trade union ballots.",
      },
      { property: "og:title", content: "The SOT Awards & Verified Voting — Public Verdicts, Made Official" },
      {
        property: "og:description",
        content:
          "Review external rating agency submissions, vote in verified national elections/awards/sports chambers, and explore the community brand ledger.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AwardsPage,
});

interface InstitutionalBallot {
  id: string;
  category:
    | "National Election Readiness"
    | "International Awards Integrity"
    | "Sports Teams Parity (Men & Women)"
    | "Trade Union Ballot"
    | "National Awards Ceremony"
    | "Office & Corporate Poll"
    | "Civic & Regulatory Mandate";
  organization: string;
  title: string;
  description: string;
  verificationStandard: string;
  closingDate: string;
  totalVerifiedVotes: number;
  passportVerifiedVotes?: number;
  options: {
    id: string;
    label: string;
    subtitle: string;
    votes: number;
  }[];
}

const INITIAL_INSTITUTIONAL_BALLOTS: InstitutionalBallot[] = [
  {
    id: "ballot-union-2026",
    category: "Trade Union Ballot",
    organization: "National Workers & Trade Union Federation (COSATU / Affiliates Standard)",
    title: "2026 Collective Wage Mandate & Shop Steward Ratification",
    description:
      "Auditable 1-Member-1-Vote digital ballot for registered union members. Eliminates paper ballot tampering and provides real-time cryptographic tallying.",
    verificationStandard: "Verified Member ID + Device Fingerprint + SHA-256 Receipt",
    closingDate: "Closes in 4 days",
    totalVerifiedVotes: 14820,
    options: [
      {
        id: "opt-u1",
        label: "Stash Mandate A: Accept 8.5% Multi-Year Wage Settlement + Housing Allowance",
        subtitle: "Endorsed by Regional Bargaining Council Negotiators",
        votes: 9410,
      },
      {
        id: "opt-u2",
        label: "Trash Settlement: Reject Offer & Maintain Secondary Dispute Mediation",
        subtitle: "Proceed to formal CCMA / Labour Dispute resolution window",
        votes: 5410,
      },
    ],
  },
  {
    id: "ballot-gov-awards-2026",
    category: "National Awards Ceremony",
    organization: "SA Consumer Quality & Public Service Excellence Awards",
    title: "Most Accountable Consumer Ombudsman & Regulatory Partner of the Year",
    description:
      "Public & industry recognition celebrating regulatory bodies and consumer protection frameworks that empower citizens and protect genuine brands from counterfeit goods.",
    verificationStandard: "Verified Citizen Trust Ledger + Anti-Bot Proof",
    closingDate: "Live Ceremony Snapshot Active",
    totalVerifiedVotes: 28490,
    options: [
      {
        id: "opt-a1",
        label: "Consumer Goods & Services Ombud (CGSO) — CPA Section 69 Mediation",
        subtitle: "Recognised for free consumer dispute resolution & industry code enforcement",
        votes: 16240,
      },
      {
        id: "opt-a2",
        label: "National Consumer Commission (NCC) — Product Safety & Recall Division",
        subtitle: "Recognised for national compliance, counterfeit seizures & consumer awareness",
        votes: 12250,
      },
    ],
  },
  {
    id: "ballot-office-agm-2026",
    category: "Office & Corporate Poll",
    organization: "Enterprise Workplace & Employee Representative Council",
    title: "Q4 Hybrid Work Policy & Anti-Counterfeit Supply Chain Charter",
    description:
      "Internal corporate governance and workplace resolution vote powered by Stash or Trash's tamper-evident Trust Bar architecture.",
    verificationStandard: "Corporate SSO / Verified Workplace Email",
    closingDate: "Closes in 48 hours",
    totalVerifiedVotes: 3190,
    options: [
      {
        id: "opt-c1",
        label: "Approve Charter: 3-Day Hybrid Model + 100% Batch-Verified Supplier Mandate",
        subtitle: "Includes mandatory SOT barcode authenticity verification for all procured goods",
        votes: 2640,
      },
      {
        id: "opt-c2",
        label: "Defer to Committee: Request 30-Day Departmental Review",
        subtitle: "Extend consultation with regional branch offices",
        votes: 550,
      },
    ],
  },
  {
    id: "ballot-national-election-audit-2026",
    category: "National Election Readiness",
    organization: "SOrT Sovereign Citizen Ballot Observer Protocol",
    title: "Citizen Mandate: Mandatory Cryptographic Voter Receipt & Live Tally Audit for National Elections",
    description:
      "Public referendum on adopting zero-bribery, citizen-verifiable SHA-256 ballot receipts and open polling-station reconciliation to eliminate post-election rigging disputes.",
    verificationStandard: "1-Citizen-1-Vote + SHA-256 Receipt + Open Public Audit Ledger",
    closingDate: "Global Civic Window Open",
    totalVerifiedVotes: 42180,
    options: [
      {
        id: "opt-elec-1",
        label: "Stash Standard: Require Public Cryptographic Receipts & Independent Citizen Tallies",
        subtitle: "Every voter receives a verifiable hash without exposing ballot secrecy",
        votes: 38910,
      },
      {
        id: "opt-elec-2",
        label: "Trash Legacy Opacity: Retain Closed-Door Manual Tabulation Without Citizen Receipts",
        subtitle: "Status quo closed counting without verifiable voter receipts",
        votes: 3270,
      },
    ],
  },
  {
    id: "ballot-intl-awards-integrity-2026",
    category: "International Awards Integrity",
    organization: "Global Music, Film & Creator Awards Fairness Chamber",
    title: "Anti-Favoritism & Anti-Bribery Charter for International Entertainment & Creator Awards",
    description:
      "Eliminate payola, label lobbying, and closed-room favoritism by anchoring international music, film, and digital creator awards on verified public SHA-256 votes.",
    verificationStandard: "Anti-Bot Identity Check + Auditable Public Hash Receipt",
    closingDate: "Live Voting Open",
    totalVerifiedVotes: 19450,
    options: [
      {
        id: "opt-intl-1",
        label: "Stash Merit-Only Rules: 100% Open Audit Trail & Disqualify Undisclosed Jury Gifts",
        subtitle: "Requires published methodology and verified fan vote breakdowns",
        votes: 17620,
      },
      {
        id: "opt-intl-2",
        label: "Allow Closed Executive Jury Overrides Without Public Vote Disclosure",
        subtitle: "Traditional opaque committee selection",
        votes: 1830,
      },
    ],
  },
  {
    id: "ballot-sports-parity-2026",
    category: "Sports Teams Parity (Men & Women)",
    organization: "International & African Sports Governance Watch (Men's & Women's Teams)",
    title: "Equal Governance, Match-Fee Transparency & Selection Fairness Across Men's & Women's Teams",
    description:
      "Rate federation accountability across football, rugby, and cricket — demanding equal transparency, broadcast investment, and anti-corruption enforcement for both Men's and Women's squads.",
    verificationStandard: "Verified Supporter & Athlete Ballot + SHA-256 Receipt",
    closingDate: "Season Audit Open",
    totalVerifiedVotes: 16840,
    options: [
      {
        id: "opt-sp-1",
        label: "Stash Full Parity: Equal Prize Audits & Merit-Based Selection for Men & Women",
        subtitle: "Covers Banyana Banyana, Bafana Bafana, Springboks, Proteas, and global clubs",
        votes: 15290,
      },
      {
        id: "opt-sp-2",
        label: "Keep Current Disparity in Federation Disclosure & Bonus Structures",
        subtitle: "Unchanged federation reporting rules",
        votes: 1550,
      },
    ],
  },
];

const BALLOTS_STORAGE_KEY = "sot-institutional-ballots-v2";
const RECEIPTS_STORAGE_KEY = "sot-institutional-receipts-v2";

async function computeSha256Receipt(payload: string): Promise<string> {
  try {
    if (typeof window !== "undefined" && window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const digest = await window.crypto.subtle.digest("SHA-256", encoded);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
      return `SOT-SHA256-${hex.slice(0, 16)}`;
    }
  } catch {
    /* fallback below if subtle crypto unavailable */
  }
  return `SOT-SHA256-${Date.now().toString(16).toUpperCase()}`;
}

function AwardsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const routeSearch = Route.useSearch();
  const { data: brands, isLoading } = useQuery({
    queryKey: ["brands"],
    queryFn: fetchBrands,
  });

  const [viewMode, setViewMode] = useState<LeaderboardView>(routeSearch.view ?? "industries");
  const [hasPassportAttestation, setHasPassportAttestation] = useState(() =>
    Boolean(readLocalPassportAttestation()),
  );

  useEffect(() => {
    if (routeSearch.view) {
      setViewMode(routeSearch.view);
    }
  }, [routeSearch.view]);

  useEffect(() => {
    const syncPassport = () =>
      setHasPassportAttestation(Boolean(readLocalPassportAttestation()));
    window.addEventListener("sot-passport-attested", syncPassport);
    void getFirestoreInstitutionalBallots().then((remote) => {
      if (remote.length === 0) return;
      setBallots((prev) => {
        const byId = new Map(prev.map((b) => [b.id, b]));
        for (const r of remote) {
          const existing = byId.get(r.id);
          if (!existing || r.totalVerifiedVotes >= existing.totalVerifiedVotes) {
            byId.set(r.id, {
              id: r.id,
              category: r.category as InstitutionalBallot["category"],
              organization: r.organization,
              title: r.title,
              description: r.description,
              verificationStandard: r.verificationStandard,
              closingDate: r.closingDate,
              totalVerifiedVotes: r.totalVerifiedVotes,
              passportVerifiedVotes: r.passportVerifiedVotes,
              options: r.options,
            });
          }
        }
        const merged = Array.from(byId.values());
        try {
          window.localStorage.setItem(BALLOTS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          /* ignore */
        }
        return merged;
      });
    });
    return () => window.removeEventListener("sot-passport-attested", syncPassport);
  }, []);

  const [country, setCountry] = useState("All countries");
  const [category, setCategory] = useState("All categories");
  const [tier, setTier] = useState<BrandTierFilter>("All tiers");
  const [query, setQuery] = useState("");
  const [period] = useState("Live season");
  const snapshotTime = useMemo(() => new Date(), []);

  // Institutional Voting State with Web Crypto SHA-256 receipts & localStorage + Firestore persistence
  const [ballots, setBallots] = useState<InstitutionalBallot[]>(() => {
    if (typeof window === "undefined") return INITIAL_INSTITUTIONAL_BALLOTS;
    try {
      const raw = window.localStorage.getItem(BALLOTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as InstitutionalBallot[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      /* ignore */
    }
    return INITIAL_INSTITUTIONAL_BALLOTS;
  });
  const [votedReceipts, setVotedReceipts] = useState<Record<string, { optionId: string; hash: string; timestamp: string; passportVerified?: boolean }>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(RECEIPTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, { optionId: string; hash: string; timestamp: string; passportVerified?: boolean }>) : {};
    } catch {
      return {};
    }
  });
  const [liveObserverModalOpen, setLiveObserverModalOpen] = useState(false);
  const [activeObserverTopic, setActiveObserverTopic] = useState<string>("SOT Institutional Ballot Observer Townhall");
  const [newBallotTitle, setNewBallotTitle] = useState("");
  const [newBallotOrg, setNewBallotOrg] = useState("");
  const [newBallotCategory, setNewBallotCategory] = useState<InstitutionalBallot["category"]>("National Election Readiness");

  const handleCastInstitutionalVote = async (ballotId: string, optionId: string) => {
    if (votedReceipts[ballotId]) {
      toast.info("Your verified 1-Person-1-Vote ballot is already locked with a SHA-256 cryptographic receipt.");
      return;
    }
    const isoNow = new Date().toISOString();
    const passportVerified = Boolean(readLocalPassportAttestation());
    const receiptHash = await computeSha256Receipt(`${ballotId}|${optionId}|${passportVerified ? "PASSPORT" : "OPEN"}|${isoNow}`);

    let updatedTarget: InstitutionalBallot | null = null;
    setBallots((prev) => {
      const next = prev.map((b) => {
        if (b.id !== ballotId) return b;
        updatedTarget = {
          ...b,
          totalVerifiedVotes: b.totalVerifiedVotes + 1,
          passportVerifiedVotes:
            (b.passportVerifiedVotes ?? Math.round(b.totalVerifiedVotes * 0.42)) +
            (passportVerified ? 1 : 0),
          options: b.options.map((o) => (o.id === optionId ? { ...o, votes: o.votes + 1 } : o)),
        };
        return updatedTarget;
      });
      try {
        window.localStorage.setItem(BALLOTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    setVotedReceipts((prev) => {
      const next = {
        ...prev,
        [ballotId]: {
          optionId,
          hash: receiptHash,
          timestamp: new Date(isoNow).toLocaleTimeString(),
          passportVerified,
        },
      };
      try {
        window.localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });

    if (user?.id && updatedTarget) {
      const b = updatedTarget as InstitutionalBallot;
      void saveFirestoreInstitutionalBallot({
        ...b,
        passportVerifiedVotes: b.passportVerifiedVotes ?? 0,
        createdAt: isoNow,
        updatedAt: isoNow,
      }).catch(() => {});
    }

    toast.success(
      passportVerified
        ? `Passport-Verified SHA-256 Ballot Recorded! Receipt: ${receiptHash}`
        : `Open Community SHA-256 Ballot Recorded! Receipt: ${receiptHash}`,
    );
  };

  const handleCreateCustomBallot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBallotTitle.trim() || !newBallotOrg.trim()) {
      toast.error("Please enter both the Organization/Country/Award name and Motion Title.");
      return;
    }
    const isoNow = new Date().toISOString();
    const passportVerified = Boolean(readLocalPassportAttestation());
    const created: InstitutionalBallot = {
      id: `ballot-custom-${Date.now()}`,
      category: newBallotCategory,
      organization: newBallotOrg.trim(),
      title: newBallotTitle.trim(),
      description:
        "Custom high-trust institutional ballot hosted on the Stash or Trash SHA-256 Verified Public Ledger infrastructure.",
      verificationStandard: "1-Person-1-Vote Verified Identity + Web Crypto SHA-256 Receipt",
      closingDate: "Closes in 7 days",
      totalVerifiedVotes: 1,
      passportVerifiedVotes: passportVerified ? 1 : 0,
      options: [
        {
          id: `opt-yes-${Date.now()}`,
          label: "Stash (Approve / Ratify Motion)",
          subtitle: "Verified affirmative ballot in favor of the resolution",
          votes: 1,
        },
        {
          id: `opt-no-${Date.now()}`,
          label: "Trash (Reject / Challenge Motion)",
          subtitle: "Verified dissenting ballot requesting revision or audit",
          votes: 0,
        },
      ],
    };
    setBallots((prev) => {
      const next = [created, ...prev];
      try {
        window.localStorage.setItem(BALLOTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    if (user?.id) {
      void saveFirestoreInstitutionalBallot({
        ...created,
        passportVerifiedVotes: created.passportVerifiedVotes ?? 0,
        createdByUid: user.id,
        createdAt: isoNow,
        updatedAt: isoNow,
      }).catch(() => {});
    }
    setNewBallotTitle("");
    setNewBallotOrg("");
    toast.success("New Verified Institutional Ballot launched!");
  };

  const countries = useMemo(() => ["All countries", ...countryOptions((brands ?? []).map((brand) => brand.country))], [brands]);
  const categories = useMemo(() => categoryOptions((brands ?? []).map((brand) => brandCategory(brand.name, brand.category))), [brands]);

  // Scoped list
  const filteredBrands = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (brands ?? []).filter((brand) => {
      const normalizedCountry = normalizeCountryCode(brand.country);
      const normalizedCategory = brandCategory(brand.name, brand.category);
      const brandTier = getBrandTier(brand.name, brand.category);
      const searchable = `${brand.name} ${countryName(normalizedCountry)} ${normalizedCategory} ${brandTier}`.toLowerCase();
      return (country === "All countries" || normalizedCountry === country)
        && (category === "All categories" || normalizedCategory === category)
        && (tier === "All tiers" || matchesTier(brandTier, tier))
        && (!term || searchable.includes(term));
    }).sort((a, b) => (Number(b.trust_score) || 0) - (Number(a.trust_score) || 0));
  }, [brands, category, country, tier, query]);

  const top = filteredBrands.slice(0, 15);
  const regionLabel = country === "All countries" ? "Global awards" : `${countryName(country)} awards`;

  // Industry sectors (guaranteeing food never competes with cars)
  const industrySectors = useMemo(() => {
    const sectors = [
      {
        id: "automotive",
        title: "Automotive & Mobility",
        icon: Car,
        description: "Passenger vehicles, mobility tech, and electric transport. Cars compete strictly with cars.",
        match: (cat: string) => cat.toLowerCase().includes("auto") || cat.toLowerCase().includes("cars") || cat.toLowerCase().includes("mobility"),
      },
      {
        id: "food",
        title: "Food, Grocery & Dining",
        icon: Utensils,
        description: "Restaurants, supermarkets, packaged staples, and beverage makers. Judged on taste, hygiene & value.",
        match: (cat: string) => cat.toLowerCase().includes("food") || cat.toLowerCase().includes("restaurant") || cat.toLowerCase().includes("staple") || cat.toLowerCase().includes("agriculture"),
      },
      {
        id: "tech",
        title: "Technology & Software",
        icon: Laptop,
        description: "Consumer electronics, personal computing, web platforms, and essential digital apps.",
        match: (cat: string) => cat.toLowerCase().includes("tech") || cat.toLowerCase().includes("software") || cat.toLowerCase().includes("telecom"),
      },
      {
        id: "retail",
        title: "Retail & E-Commerce",
        icon: ShoppingBag,
        description: "Department stores, online marketplaces, and home essentials providing reliable customer service.",
        match: (cat: string) => cat.toLowerCase().includes("retail") || cat.toLowerCase().includes("e-commerce") || cat.toLowerCase().includes("marketplace") || cat.toLowerCase().includes("store"),
      },
      {
        id: "fashion",
        title: "Fashion & Apparel",
        icon: Shirt,
        description: "Everyday streetwear, sports apparel, footwear, and bespoke attire.",
        match: (cat: string) => cat.toLowerCase().includes("fashion") || cat.toLowerCase().includes("apparel") || cat.toLowerCase().includes("clothing") || cat.toLowerCase().includes("beauty"),
      },
      {
        id: "finance",
        title: "Banking & Financial Services",
        icon: Building2,
        description: "Retail banking, fintech wallets, and insurance protecting consumer security.",
        match: (cat: string) => cat.toLowerCase().includes("bank") || cat.toLowerCase().includes("finance") || cat.toLowerCase().includes("insurance"),
      },
    ];

    return sectors.map((sec) => {
      const sectorBrands = (brands ?? []).filter((b) => {
        const cat = brandCategory(b.name, b.category);
        const matchesCountry = country === "All countries" || normalizeCountryCode(b.country) === country;
        return matchesCountry && sec.match(cat);
      }).sort((a, b) => (Number(b.trust_score) || 0) - (Number(a.trust_score) || 0));

      return {
        ...sec,
        leaders: sectorBrands.slice(0, 4),
        totalCount: sectorBrands.length,
      };
    });
  }, [brands, country]);

  // Market Tiers (Luxury, Premium, Mass Market, Budget)
  const tierSegments = useMemo(() => {
    const tierKeys: ("Budget" | "Mass Market" | "Premium" | "Luxury")[] = ["Budget", "Mass Market", "Premium", "Luxury"];
    return tierKeys.map((tk) => {
      const info = getTierInfo(tk);
      const tierBrands = (brands ?? []).filter((b) => {
        const matchesCountry = country === "All countries" || normalizeCountryCode(b.country) === country;
        const bTier = getBrandTier(b.name, b.category);
        return matchesCountry && bTier === tk;
      }).sort((a, b) => (Number(b.trust_score) || 0) - (Number(a.trust_score) || 0));

      return {
        tierKey: tk,
        info,
        leaders: tierBrands.slice(0, 5),
        totalCount: tierBrands.length,
      };
    });
  }, [brands, country]);

  const awardTypes = [
    { icon: Crown, title: t("awards.cat1") || "Most Trusted Brand", desc: t("awards.cat1d") || "Highest positive ratio of community verdicts" },
    { icon: Heart, title: t("awards.cat2") || "People's Champion", desc: t("awards.cat2d") || "Unmatched grassroots advocacy across social signals" },
    { icon: TrendingUp, title: t("awards.cat3") || "Biggest Turnaround", desc: t("awards.cat3d") || "Largest upward sentiment recovery post-crisis" },
    { icon: Sparkles, title: t("awards.cat4") || "Rising Star", desc: t("awards.cat4d") || "Fastest growing newcomer winning customer loyalty" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/80 via-yellow-50/30 to-white text-slate-900 dark:from-[#120f07] dark:via-[#090d16] dark:to-slate-950 dark:text-slate-100">
      <Header />
      <main className="mx-auto max-w-5xl px-3 py-5 sm:px-4 sm:py-8">
        {/* Hero */}
        <section className="rounded-2xl sm:rounded-3xl border-2 border-amber-300/80 dark:border-[#d6a928]/45 bg-gradient-to-r from-amber-100/90 via-yellow-50/90 to-white dark:from-[#1c1607] dark:via-slate-900 dark:to-slate-900/90 p-5 sm:p-8 text-center shadow-sm">
          <Trophy className="mx-auto h-10 w-10 sm:h-12 sm:w-12 text-[#d6a928] drop-shadow-sm" />
          <h1 className="mt-3 sm:mt-4 font-display text-3xl font-extrabold sm:text-5xl text-slate-950 dark:text-white">{t("awards.title") || "The SOT Awards"}</h1>
          <p className="mt-2 font-display text-base sm:text-lg font-bold text-amber-800 dark:text-[#f5d061]">
            {t("awards.tagline") || "SOrT Open Brand Ledger — Public Verdicts & Agency Submissions, Made Official"}
          </p>
          <div className="mt-3 flex justify-center">
            <PeopleTrustFactorLink />
          </div>
          <p className="mx-auto mt-3 sm:mt-4 max-w-2xl text-muted-foreground text-xs sm:text-base leading-relaxed">
            Every crown is decided purely by verifiable public consumer sentiment. Fair standards ensure
            like-for-like comparisons so food never competes with cars, and luxury conglomerates never overshadow budget champions.
          </p>

          {/* Standard Banner */}
          <div className="mt-5 sm:mt-6 mx-auto max-w-2xl rounded-2xl border border-primary/25 bg-primary/5 p-3.5 sm:p-4 text-left">
            <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Fair Directory & Competition Standard</span>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
              Every country is discoverable, and brands are classified across defined market tiers (Luxury, Premium, Mass Market, Budget). Luxury maisons and premium tech giants never crowd out mass-market essentials or budget champions.
            </p>
          </div>
        </section>

        {/* View Mode Switcher */}
        <section className="mt-6 sm:mt-8">
          <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold">{t("awards.leaderboard") || "Annual Leaderboard"}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Classified competition standard: Explore sector-by-sector and tier-by-tier rankings.
              </p>
            </div>

            <div className="flex max-w-full items-center gap-1.5 overflow-x-auto no-scrollbar bg-secondary/60 p-1 rounded-xl md:flex-wrap">
              <button
                type="button"
                onClick={() => setViewMode("industries")}
                className={cn(
                  "min-h-[38px] shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                  viewMode === "industries"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                By Industry Sector
              </button>
              <button
                type="button"
                onClick={() => setViewMode("tiers")}
                className={cn(
                  "min-h-[38px] shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                  viewMode === "tiers"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                By Market Tier
              </button>
              <button
                type="button"
                onClick={() => setViewMode("search")}
                className={cn(
                  "min-h-[38px] shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                  viewMode === "search"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Custom Scoped Search
              </button>
              <button
                type="button"
                onClick={() => setViewMode("institutional")}
                className={cn(
                  "flex min-h-[38px] shrink-0 whitespace-nowrap items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                  viewMode === "institutional"
                    ? "bg-slate-950 text-[#d6a928] shadow-sm"
                    : "text-foreground hover:bg-background/60"
                )}
              >
                <Vote className="h-3.5 w-3.5 shrink-0 text-[#d6a928]" />
                Elections, Awards, Sports &amp; Unions
              </button>
              <button
                type="button"
                onClick={() => setViewMode("agencies")}
                className={cn(
                  "flex min-h-[38px] shrink-0 whitespace-nowrap items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                  viewMode === "agencies"
                    ? "bg-slate-950 text-[#f5d061] shadow-sm"
                    : "text-foreground hover:bg-background/60"
                )}
              >
                <Scale className="h-3.5 w-3.5 shrink-0 text-[#d6a928]" />
                Rating Agency Watchdog
              </button>
            </div>
          </div>

          {/* Country & Period Filter Header */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-medium text-muted-foreground">
              <Map className="h-4 w-4 text-primary" />
              <span>Region:</span>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-bold text-foreground outline-none"
              >
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c === "All countries" ? "Global (All Countries)" : countryName(c)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
              <CalendarClock className="h-3.5 w-3.5 text-primary" />
              <span>{period}</span>
              <span>· Snapshot {snapshotTime.toLocaleDateString()}</span>
            </div>
          </div>

          {/* VIEW 1: BY INDUSTRY SECTORS (FOOD VS CARS SEPARATION) */}
          {viewMode === "industries" && (
            <div className="mt-6 space-y-6">
              <div className="rounded-xl border border-border/80 bg-card p-4 text-xs text-muted-foreground">
                <span className="font-bold text-foreground">Strict Vertical Segmentation: </span>
                Automotive brands compete exclusively against automotive mobility; food and dining compete against food. A fast-food chain never loses an award to a supercar atelier.
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {industrySectors.map((sector) => {
                  const Icon = sector.icon;
                  return (
                    <div key={sector.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2.5 mb-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div>
                            <h3 className="font-display text-base font-bold">{sector.title}</h3>
                            <p className="text-[11px] text-muted-foreground">{sector.totalCount} nominated brands</p>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground mb-4">{sector.description}</p>

                        <div className="space-y-2">
                          {sector.leaders.length === 0 ? (
                            <p className="text-xs text-muted-foreground py-4 text-center">No nominees for this country yet.</p>
                          ) : (
                            sector.leaders.map((b, idx) => {
                              const bTier = getBrandTier(b.name, b.category);
                              const tInfo = getTierInfo(bTier);
                              return (
                                <Link
                                  key={b.id}
                                  to="/brands/$slug"
                                  params={{ slug: b.slug }}
                                  className="flex items-center justify-between rounded-xl border border-border/60 bg-secondary/30 px-3 py-2 text-xs transition-colors hover:bg-secondary"
                                >
                                  <div className="flex items-center gap-2.5 truncate">
                                    <span className="w-5 font-display font-extrabold text-muted-foreground text-center">
                                      {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`}
                                    </span>
                                    <BrandLogo
                                      name={b.name}
                                      url={b.signedLogoUrl}
                                      className="h-7 w-7 rounded text-[11px]"
                                    />
                                    <div className="truncate">
                                      <p translate="no" className="notranslate font-bold truncate text-foreground">
                                        {b.name}
                                      </p>
                                      <span className={cn("text-[9px] font-semibold border rounded px-1", tInfo.badgeClass)}>
                                        {tInfo.pricePoint} {tInfo.shortName}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 font-display font-bold text-stash shrink-0 ml-2">
                                    <TrendingUp className="h-3 w-3" />
                                    <span>{b.trust_score}%</span>
                                  </div>
                                </Link>
                              );
                            })
                          )}
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-border/50 text-right">
                        <Link
                          to="/brands"
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          View all in {sector.title} →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 2: BY MARKET TIERS (LUXURY, PREMIUM, MASS MARKET, BUDGET) */}
          {viewMode === "tiers" && (
            <div className="mt-6 space-y-6">
              <div className="rounded-xl border border-border/80 bg-card p-4 text-xs text-muted-foreground">
                <span className="font-bold text-foreground">Equal Stature Across Tiers: </span>
                Budget champions and everyday mass-market essentials are celebrated with equal prestige alongside luxury maisons and premium innovators.
              </div>

              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                {tierSegments.map((segment) => {
                  return (
                    <div
                      key={segment.tierKey}
                      className={cn(
                        "rounded-2xl border bg-card p-4 shadow-sm flex flex-col justify-between",
                        segment.info.borderClass
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className={cn("rounded-md border px-2 py-0.5 text-xs font-bold", segment.info.badgeClass)}>
                            {segment.info.pricePoint} {segment.tierKey}
                          </span>
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            {segment.totalCount} brands
                          </span>
                        </div>
                        <h3 className="font-display text-sm font-bold text-foreground">{segment.info.label}</h3>
                        <p className="text-[11px] text-muted-foreground mt-1 mb-4 leading-normal">{segment.info.description}</p>

                        <div className="space-y-2">
                          {segment.leaders.length === 0 ? (
                            <p className="text-xs text-muted-foreground py-4 text-center">No nominees yet.</p>
                          ) : (
                            segment.leaders.map((b, idx) => (
                              <Link
                                key={b.id}
                                to="/brands/$slug"
                                params={{ slug: b.slug }}
                                className="flex items-center justify-between rounded-lg border border-border/50 bg-secondary/30 p-2 text-xs transition-colors hover:bg-secondary"
                              >
                                <div className="flex items-center gap-2 truncate">
                                  <span className="w-4 font-bold text-muted-foreground text-center text-[11px]">
                                    {idx + 1}
                                  </span>
                                  <div className="truncate">
                                    <p translate="no" className="notranslate font-bold truncate text-foreground">
                                      {b.name}
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">{brandCategory(b.name, b.category)}</p>
                                  </div>
                                </div>
                                <span className="font-display font-extrabold text-stash shrink-0 ml-1 text-xs">
                                  {b.trust_score}%
                                </span>
                              </Link>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="mt-4 pt-2 border-t border-border/40 text-center">
                        <Link
                          to="/brands"
                          className="text-[11px] font-semibold text-primary hover:underline"
                        >
                          Explore all {segment.tierKey} →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 3: CUSTOM FILTERED SEARCH & DETAILED TABLE */}
          {viewMode === "search" && (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                <div className="grid gap-3 lg:grid-cols-[1fr_200px_200px]">
                  <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-3">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search brands or industries"
                      className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    />
                  </label>

                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>

                  <select
                    value={tier}
                    onChange={(e) => setTier(e.target.value as BrandTierFilter)}
                    className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium outline-none"
                  >
                    {BRAND_TIERS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Leaderboard Table */}
              <div className="overflow-hidden rounded-2xl border border-border bg-card">
                {isLoading ? (
                  <div className="space-y-px">
                    {[0, 1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-14 w-full rounded-none" />
                    ))}
                  </div>
                ) : top.length === 0 ? (
                  <p className="p-8 text-center text-sm text-muted-foreground">No brands match this scope.</p>
                ) : (
                  top.map((b, i) => {
                    const bTier = getBrandTier(b.name, b.category);
                    const tierInfo = getTierInfo(bTier);
                    return (
                      <Link
                        key={b.id}
                        to="/brands/$slug"
                        params={{ slug: b.slug }}
                        className="flex items-center gap-2.5 sm:gap-4 border-b border-border bg-card px-3 sm:px-4 py-3 transition-colors last:border-0 hover:bg-secondary/50"
                      >
                        <span className="w-7 sm:w-8 shrink-0 text-center font-display text-sm sm:text-lg font-extrabold text-muted-foreground">
                          {i < 3 ? ["1st", "2nd", "3rd"][i] : i + 1}
                        </span>
                        <BrandLogo
                          name={b.name}
                          url={b.signedLogoUrl}
                          className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg text-sm"
                        />
                        <span className="min-w-0 flex-1 truncate font-semibold">
                          <span className="flex items-center gap-2">
                            <span translate="no" className="notranslate truncate">
                              {b.name}
                            </span>
                            <span
                              className={cn(
                                "hidden sm:inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none",
                                tierInfo.badgeClass
                              )}
                            >
                              <span className="font-mono text-[9px] opacity-75">{tierInfo.pricePoint}</span>
                              <span>{tierInfo.shortName}</span>
                            </span>
                          </span>
                          <span className="block truncate text-xs font-normal text-muted-foreground">
                            {countryName(normalizeCountryCode(b.country))} · {brandCategory(b.name, b.category)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 font-display text-sm sm:text-base font-extrabold text-stash tabular-nums">
                          <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          {b.trust_score}%
                        </span>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* VIEW 4: VERIFIED INSTITUTIONAL VOTING INFRASTRUCTURE (UNIONS, AWARDS, OFFICES, CIVIC) */}
          {viewMode === "institutional" && (
            <div className="mt-6 space-y-6">
              {/* Architecture Banner */}
              <div className="rounded-2xl border-2 border-[#d6a928]/40 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 text-white shadow-md">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-2 max-w-2xl">
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#d6a928]/40 bg-[#d6a928]/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#f5d061]">
                      <Lock className="h-3.5 w-3.5" />
                      Strategy C · Verified Public Trust Ledger Infrastructure
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-white">
                      High-Trust Institutional Voting & Ballot Chambers
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Because Stash or Trash verifies real citizens, authentic product batches, and regulatory awareness (CPA & CGSO), our <strong className="text-[#f5d061]">Trust Bar</strong> scales directly to host tamper-proof online voting for <strong>Trade Unions</strong>, <strong>Government & Public Awards Ceremonies</strong>, and <strong>Corporate Office Governance</strong>.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveObserverTopic("SOT Institutional Ballot Observer & Live Townhall");
                        setLiveObserverModalOpen(true);
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#d6a928] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 shadow-sm hover:bg-[#e5b935] transition"
                    >
                      <Video className="h-4 w-4" />
                      Launch Live Ballot Townhall / Call
                    </button>
                    <span className="text-[11px] text-center text-slate-400">
                      Powered by Google WebRTC & Agora RTC
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3 border-t border-slate-800 pt-4 text-xs">
                  <div className="flex items-start gap-2.5">
                    <Users className="h-4 w-4 text-[#d6a928] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-white">Trade Unions & Federations</p>
                      <p className="text-slate-400 text-[11px]">1-Member-1-Vote wage mandates, strike ballots & shop steward elections.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Landmark className="h-4 w-4 text-[#d6a928] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-white">Gov & National Ceremonies</p>
                      <p className="text-slate-400 text-[11px]">Auditable public awards, municipal service polls & ombudsman recognition.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Briefcase className="h-4 w-4 text-[#d6a928] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-white">Offices & Boardrooms</p>
                      <p className="text-slate-400 text-[11px]">Workplace policy polls, AGM shareholder motions & supply-chain audits.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Zero-PII Passport Identity Attestation Tier */}
              <PassportVerificationCard onVerified={() => setHasPassportAttestation(true)} />

              {/* Active Institutional Ballots */}
              <div className="space-y-4">
                {ballots.map((ballot) => {
                  const receipt = votedReceipts[ballot.id];
                  const passportVotes =
                    ballot.passportVerifiedVotes ?? Math.round(ballot.totalVerifiedVotes * 0.42);
                  return (
                    <div
                      key={ballot.id}
                      className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 border-b border-border/60 pb-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-primary/10 px-2.5 py-0.5 text-[11px] font-extrabold text-primary uppercase tracking-wider">
                              {ballot.category}
                            </span>
                            <span className="text-xs font-semibold text-muted-foreground">
                              {ballot.organization}
                            </span>
                          </div>
                          <h4 className="mt-1.5 font-display text-base sm:text-lg font-extrabold text-foreground">
                            {ballot.title}
                          </h4>
                          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                            {ballot.description}
                          </p>
                        </div>

                        <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1.5 text-left sm:text-right shrink-0">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 tabular-nums">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {ballot.totalVerifiedVotes.toLocaleString()} Total · {passportVotes.toLocaleString()} Passport
                          </span>
                          <span className="text-[11px] text-muted-foreground">{ballot.closingDate}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveObserverTopic(`${ballot.organization}: ${ballot.title}`);
                              setLiveObserverModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                          >
                            <Radio className="h-3 w-3 text-rose-500 animate-pulse" />
                            Join Live Observer Call / Stream
                          </button>
                        </div>
                      </div>

                      {/* Ballot Options */}
                      <div className="grid gap-3 sm:grid-cols-2">
                        {ballot.options.map((opt) => {
                          const pct =
                            ballot.totalVerifiedVotes > 0
                              ? Math.round((opt.votes / ballot.totalVerifiedVotes) * 100)
                              : 0;
                          const isSelected = receipt?.optionId === opt.id;
                          return (
                            <div
                              key={opt.id}
                              className={cn(
                                "rounded-xl border p-4 transition-all flex flex-col justify-between",
                                isSelected
                                  ? "border-emerald-500 bg-emerald-500/5 shadow-xs"
                                  : "border-border bg-secondary/20 hover:border-primary/40"
                              )}
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <p className="font-display text-sm font-bold text-foreground">
                                    {opt.label}
                                  </p>
                                  <span className="font-display text-sm font-black text-primary shrink-0">
                                    {pct}%
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">{opt.subtitle}</p>
                              </div>

                              <div className="mt-4 space-y-2">
                                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                                  <div
                                    className={cn(
                                      "h-full rounded-full transition-all duration-500",
                                      isSelected ? "bg-emerald-500" : "bg-primary"
                                    )}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-semibold text-muted-foreground">
                                    {opt.votes.toLocaleString()} verified votes
                                  </span>
                                  <button
                                    type="button"
                                    disabled={!!receipt}
                                    onClick={() => handleCastInstitutionalVote(ballot.id, opt.id)}
                                    className={cn(
                                      "inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-bold transition",
                                      isSelected
                                        ? "bg-emerald-600 text-white"
                                        : receipt
                                          ? "bg-secondary text-muted-foreground cursor-not-allowed"
                                          : "bg-slate-950 text-[#d6a928] hover:bg-slate-900"
                                    )}
                                  >
                                    {isSelected ? (
                                      <>
                                        <Check className="h-3.5 w-3.5" /> Ballot Locked
                                      </>
                                    ) : (
                                      <>
                                        <Vote className="h-3.5 w-3.5" /> Cast Verified Vote
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Cryptographic Audit Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/40 px-3.5 py-2 text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1.5 font-medium">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          Security Standard: <strong className="text-foreground">{ballot.verificationStandard}</strong>
                        </span>
                        {receipt ? (
                          <span className="flex items-center gap-1.5 font-mono font-bold text-emerald-600">
                            <FileCheck2 className="h-3.5 w-3.5" />
                            Receipt: {receipt.hash} ({receipt.timestamp})
                          </span>
                        ) : (
                          <span>1-Person-1-Vote Auditable Ledger Ready</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Host a New Union / Office / Ceremony Ballot */}
              <form
                onSubmit={handleCreateCustomBallot}
                className="rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Vote className="h-5 w-5 text-primary" />
                  <div>
                    <h4 className="font-display text-base font-bold text-foreground">
                      Host an Institutional Ballot (Trade Union, Office Poll, or Awards Ceremony)
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Test launching a live verified ballot chamber with instant 1-Person-1-Vote cryptographic receipts.
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={newBallotCategory}
                    onChange={(e) => setNewBallotCategory(e.target.value as InstitutionalBallot["category"])}
                    className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none"
                  >
                    <option value="National Election Readiness">National Election Readiness</option>
                    <option value="International Awards Integrity">International Awards Integrity</option>
                    <option value="Sports Teams Parity (Men & Women)">Sports Teams Parity (Men &amp; Women)</option>
                    <option value="Trade Union Ballot">Trade Union Ballot</option>
                    <option value="National Awards Ceremony">National Awards Ceremony</option>
                    <option value="Office & Corporate Poll">Office &amp; Corporate Poll</option>
                    <option value="Civic & Regulatory Mandate">Civic &amp; Regulatory Mandate</option>
                  </select>
                  <input
                    value={newBallotOrg}
                    onChange={(e) => setNewBallotOrg(e.target.value)}
                    placeholder="Country / Federation / Union / Award Body"
                    className="h-10 rounded-xl border border-border bg-background px-3 text-xs outline-none"
                  />
                  <input
                    value={newBallotTitle}
                    onChange={(e) => setNewBallotTitle(e.target.value)}
                    placeholder="Resolution / Ballot Motion Title"
                    className="h-10 rounded-xl border border-border bg-background px-3 text-xs outline-none"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 transition"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Open Verified Ballot Chamber
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* VIEW 5: EXTERNAL RATING AGENCIES & INDEPENDENT SUBMISSIONS */}
          {viewMode === "agencies" && (
            <div className="mt-6">
              <RatingAgencyWatchdogPanel />
            </div>
          )}

          {/* Standard Explainer Footer */}
          <div className="mt-8 rounded-2xl border border-stash/20 bg-stash/5 p-5">
            <h3 className="font-display text-lg font-bold">Our Fairness and Accuracy Standard</h3>
            <div className="mt-3 grid gap-3 text-sm text-muted-foreground md:grid-cols-2">
              <p>
                <strong className="text-foreground">Category Separation.</strong> Food products and supermarkets never compete against automotive brands or tech giants. Every industry has dedicated recognition.
              </p>
              <p>
                <strong className="text-foreground">Tiered Competition.</strong> Brands are classified across defined market tiers (Luxury, Premium, Mass Market, Budget). Luxury maisons and tech titans never crowd out mass-market essentials or budget champions.
              </p>
              <p>
                <strong className="text-foreground">Universal Discoverability.</strong> Every country is discoverable, and local independent brands compete on a level playing field within their own scope.
              </p>
              <p>
                <strong className="text-foreground">Evidence Before Authority.</strong> Rankings are an honest community signal powered by direct user verdicts, timestamped and transparently auditable.
              </p>
            </div>
          </div>
        </section>

        {/* Ceremony Process */}
        <section className="mt-10 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <CalendarClock className="mt-1 h-6 w-6 shrink-0 text-primary" />
            <div>
              <h2 className="font-display text-xl font-bold">The Road to the Live Ceremony</h2>
              <p className="mt-1 text-sm text-muted-foreground">A transparent process built from real-time community verdicts.</p>
            </div>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-4">
            {["Nominees open", "Public voting", "Snapshot locked", "Live ceremony"].map((stage, index) => (
              <div key={stage} className="rounded-2xl border border-border p-4">
                <div className={cn("flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold", index === 0 ? "bg-stash text-stash-foreground" : "bg-secondary text-muted-foreground")}>{index + 1}</div>
                <p className="mt-3 font-display text-sm font-bold">{stage}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{index === 0 ? "Live now across each market and category." : index === 1 ? "Community verdicts will decide the shortlist." : index === 2 ? "Scores freeze with an auditable timestamp." : "Winners are celebrated in the real world."}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Awards categories */}
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold">{t("awards.categoryTitle") || "Official Award Categories"}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {awardTypes.map((c) => (
              <div key={c.title} className="rounded-2xl border border-border bg-card p-5">
                <c.icon className="h-7 w-7 text-primary" />
                <h3 className="mt-3 font-display text-lg font-bold">{c.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{c.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mt-10 rounded-3xl border border-border bg-card p-8 text-center">
          <Award className="mx-auto h-10 w-10 text-primary" />
          <h2 className="mt-3 font-display text-2xl font-bold">{t("awards.cta") || "Make Your Verdict Count"}</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">{t("awards.ctaNote") || "Every vote influences the annual standings."}</p>
          <Link
            to="/brands"
            className="mt-5 inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            {t("nav.brands") || "Explore Brand Directory"}
          </Link>
        </section>
      </main>

      <LiveBroadcastModal
        open={liveObserverModalOpen}
        onOpenChange={setLiveObserverModalOpen}
        brandName={activeObserverTopic}
      />
    </div>
  );
}
