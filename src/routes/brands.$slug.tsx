import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Header } from "@/components/Header";
import { DeveloperViewSwitch } from "@/components/DeveloperViewSwitch";
import { SeoHelmet } from "@/components/SeoHelmet";
import { SubmitDialog } from "@/components/SubmitDialog";
import { BrandLogo } from "@/components/BrandLogo";
import { BrandVerdict } from "@/components/BrandVerdict";
import { VerdictTally } from "@/components/VerdictTally";
import { ItemCard } from "@/components/ItemCard";
import { useAuth } from "@/hooks/useAuth";
import { useRoles } from "@/hooks/useRoles";
import {
  fetchBrandBySlug,
  fetchMyVerificationRequest,
  requestVerification,
} from "@/lib/brands";
import { fetchFeed } from "@/lib/stash";
import {
  followBrand,
  unfollowBrand,
  isFollowingBrand,
  getFollowerCount,
} from "@/lib/social";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  BadgeCheck,
  ExternalLink,
  MessageCircle,
  TrendingUp,
  QrCode,
  Gift,
  Award,
  Sparkles,
  Ticket,
  Camera,
  Coins,
  CheckCircle,
  Copy,
  ChevronRight,
  Info,
  BarChart3,
  ThumbsUp,
  TrendingDown,
  ShieldCheck,
  ScanBarcode,
  Video,
  Phone,
  PhoneCall,
  PhoneOff,
  Scale,
  Store,
  Globe,
  Handshake,
  Lightbulb,
  LayoutDashboard,
  Rocket,
} from "lucide-react";
import { toast } from "sonner";
import { PeopleTrustFactor } from "@/components/PeopleTrustFactor";
import { getBrandTier, getTierInfo } from "@/lib/brandTiers";
import { LiveBroadcastModal } from "@/components/LiveBroadcastModal";
import { FormalEscalationModal } from "@/components/FormalEscalationModal";
import { getBrandContactSettings } from "@/lib/brand-operators";
import { BrandCallRequestModal } from "@/components/BrandCallRequestModal";
import {
  MessengerPrivateCallModal,
  type MessengerCallSession,
} from "@/components/MessengerPrivateCallModal";
import { BrandMoodyRatingCard } from "@/components/BrandMoodyRatingCard";
import { BrandStockPerformanceCard } from "@/components/BrandStockPerformanceCard";
import { BrandOwnershipClaimModal } from "@/components/BrandOwnershipClaimModal";
import { BrandEcosystemHub } from "@/components/BrandEcosystemHub";
import {
  extractRegistrableDomain,
  isBrandAutoSourced,
  isBrandClaimable,
} from "@/lib/brand-domain-verification";
import {
  verifyBatchAndLocationAgainstRegistry,
  type BatchVerificationVerdict,
} from "@/lib/oem-registry";
import { detectDefaultRegionFromBrowser } from "@/lib/global-regions";
import { resolveBusinessRegistry } from "@/lib/business-registries";

export const Route = createFileRoute("/brands/$slug")({
  component: BrandPage,
});

// Helper to determine People's SOT Rating Grade
function getPeoplesSotGrade(score: number) {
  if (score >= 85) {
    return {
      grade: "AAA",
      color: "bg-emerald-500 text-white",
      border: "border-emerald-500/20",
      textColor: "text-emerald-500",
      description: "Prime Trust Grade. Excellent community sentiment, extremely low dissatisfaction.",
    };
  } else if (score >= 70) {
    return {
      grade: "AA",
      color: "bg-teal-500 text-white",
      border: "border-teal-500/20",
      textColor: "text-teal-500",
      description: "High Quality Grade. Strong customer loyalty and stable PR reputation.",
    };
  } else if (score >= 50) {
    return {
      grade: "A",
      color: "bg-amber-500 text-black",
      border: "border-amber-500/20",
      textColor: "text-amber-600",
      description: "Satisfactory Grade. Balanced customer reviews, average market response.",
    };
  } else if (score >= 35) {
    return {
      grade: "BBB",
      color: "bg-orange-500 text-white",
      border: "border-orange-500/20",
      textColor: "text-orange-500",
      description: "Vulnerable Grade. High customer service friction and visible negative sentiment.",
    };
  } else {
    return {
      grade: "D (Trash)",
      color: "bg-red-500 text-white",
      border: "border-red-500/20",
      textColor: "text-red-500",
      description: "Substantial Risk. Severe dissatisfaction, action urgently required to restore goodwill.",
    };
  }
}

// Simulated Digital Billboard Mock QR codes
const BILLBOARDS = [
  {
    id: "bb-1",
    title: "Metro Plaza Digital Billboard — 35% Off Loyalty Pass",
    brandSlug: "adidas",
    type: "Discount Reward",
    qrContent: "SOT_BB_ADIDAS_35_LOYALTY",
    couponCode: "STASH_35_METRO",
    perk: "Unlocks a 35% discount coupon on online e-commerce checkout + 50 SOT Social Points.",
    targetUrl: "https://adidas.com",
  },
  {
    id: "bb-2",
    title: "Times Square Interactive CX Board — Free Premium Gift Card",
    brandSlug: "starbucks",
    type: "Freebie Reward",
    qrContent: "SOT_BB_SBUX_GIFT_10",
    couponCode: "TRASH_RECOVERY_10",
    perk: "Unlocks a $10 recovery e-gift card for customers who rate Starbucks on SOT + 100 SOT Social Points.",
    targetUrl: "https://starbucks.com",
  },
  {
    id: "bb-3",
    title: "Smart Transit Digital Banner — Priority Support Ticket",
    brandSlug: "apple",
    type: "VIP Service",
    qrContent: "SOT_BB_APPLE_VIP_ACCESS",
    couponCode: "APPLE_SOT_VIP",
    perk: "Unlocks priority verified CX queue, enabling direct channel to brand PR managers.",
    targetUrl: "https://apple.com",
  },
];

function BrandPage() {
  const { slug } = Route.useParams();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isDeveloper, persona } = useRoles();
  const navigate = useNavigate();

  // Active Hub Tab: "feed" | "releases" | "verifier" | "innovations" | "events_collabs" | "rewards" | "people"
  const [activeTab, setActiveTab] = useState<
    "feed" | "releases" | "verifier" | "innovations" | "events_collabs" | "rewards" | "people"
  >("feed");
  const [claimModalOpen, setClaimModalOpen] = useState(false);

  // Strategy C: Brand Counterfeit Verifier & Live Call/Broadcast States
  const [liveCallModalOpen, setLiveCallModalOpen] = useState(false);
  const [callRequestModalOpen, setCallRequestModalOpen] = useState(false);
  const [messengerCallOpen, setMessengerCallOpen] = useState(false);
  const [messengerCallSession, setMessengerCallSession] = useState<MessengerCallSession | null>(null);
  const [cpaGuideModalOpen, setCpaGuideModalOpen] = useState(false);
  const [batchCodeInput, setBatchCodeInput] = useState("");
  const [retailerInput, setRetailerInput] = useState("");
  const [batchVerifyBusy, setBatchVerifyBusy] = useState(false);
  const [batchVerifyResult, setBatchVerifyResult] = useState<{
    status: "genuine" | "flagged";
    code: string;
    retailer: string;
    voucherCode: string;
    verdict?: BatchVerificationVerdict;
  } | null>(null);

  const handleVerifyBrandBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = batchCodeInput.trim().toUpperCase();
    if (!cleaned) {
      toast.error("Enter a barcode, batch number, OEM part #, or serial code to verify.");
      return;
    }
    if (!brand) return;
    setBatchVerifyBusy(true);
    try {
      const verdict = await verifyBatchAndLocationAgainstRegistry({
        brandSlug: brand.slug,
        brandName: brand.name,
        code: cleaned,
        city: retailerInput.trim() || undefined,
        countryCode: brand.country || detectDefaultRegionFromBrowser(),
        reporterUid: user?.id,
      });
      const prefix =
        (brand.name || "SOT").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) || "BRAND";
      const voucherCode = `SOT_${verdict.authentic ? "OEM5X" : "RECOVER"}_${prefix}_${Math.floor(100 + Math.random() * 899)}`;
      setBatchVerifyResult({
        status: verdict.authentic ? "genuine" : "flagged",
        code: cleaned,
        retailer: retailerInput.trim() || "Direct Serial Check",
        voucherCode,
        verdict,
      });
      if (verdict.authentic) {
        toast.success(verdict.headline);
      } else {
        toast.warning(verdict.headline);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not verify batch against OEM registry.");
    } finally {
      setBatchVerifyBusy(false);
    }
  };

  // QR Simulator States
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scannedBillboard, setScannedBillboard] = useState<any | null>(null);

  // Claimed Coupon States
  const [claimedCoupons, setClaimedCoupons] = useState<Record<string, boolean>>({});

  const { data: brand, isLoading, refetch: refetchBrand } = useQuery({
    queryKey: ["brand", slug],
    queryFn: () => fetchBrandBySlug(slug),
  });

  const { data: feed, refetch } = useQuery({
    queryKey: ["brand-feed", brand?.id, user?.id ?? "anon"],
    queryFn: () => fetchFeed(user?.id ?? null, { brandId: brand!.id }),
    enabled: !!brand,
  });

  const isOwner = !!user && brand?.owner_id === user.id;

  const { data: brandFollowers, refetch: refetchBrandFollowers } = useQuery({
    queryKey: ["brand-followers", brand?.id],
    queryFn: () => getFollowerCount({ brandId: brand!.id }),
    enabled: !!brand,
  });

  const { data: isFollowing, refetch: refetchIsFollowing } = useQuery({
    queryKey: ["brand-following", user?.id, brand?.id],
    queryFn: () => (user?.id && brand ? isFollowingBrand(user.id, brand.id) : false),
    enabled: !!user && !!brand,
  });

  const toggleBrandFollow = async () => {
    if (!user || !brand) {
      toast.info(t("social.signInToFollow"));
      return;
    }
    try {
      if (isFollowing) await unfollowBrand(user.id, brand.id);
      else await followBrand(user.id, brand.id);
      await Promise.all([refetchBrandFollowers(), refetchIsFollowing()]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("social.loadFailed"));
    }
  };

  const { data: verReq, refetch: refetchVer } = useQuery({
    queryKey: ["brand-verify", brand?.id, user?.id],
    queryFn: () => fetchMyVerificationRequest(brand!.id),
    enabled: !!brand && !!user,
  });

  const askVerify = async (claim = false) => {
    if (!brand || !user) return;
    try {
      await requestVerification({
        brandId: brand.id,
        userId: user.id,
        message: claim ? `I represent ${brand.name} and would like to claim this SOT brand page.` : "",
      });
      toast.success(claim ? "Brand claim requested." : "Verification requested.");
      refetchVer();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not request verification.");
    }
  };

  const handleScanSimulation = (billboard: any) => {
    setScanning(true);
    setScannedBillboard(null);
    toast.loading("Simulating high-resolution digital billboard QR capture...");

    setTimeout(() => {
      setScanning(false);
      setScannedBillboard(billboard);
      toast.dismiss();
      toast.success("Successfully decoded digital billboard campaign!");
    }, 2000);
  };

  const claimCoupon = (couponCode: string) => {
    setClaimedCoupons((prev) => ({ ...prev, [couponCode]: true }));
    navigator.clipboard?.writeText(couponCode);
    toast.success(`Coupon ${couponCode} copied to clipboard and social rewards claimed!`);
  };

  // Compute CX/UX Matrix metrics from real community feed verdicts (falling back to brand trust score when unrated)
  const cxFeedTotals = (feed ?? []).reduce(
    (acc, item) => ({
      stash: acc.stash + (item.stashCount ?? 0),
      trash: acc.trash + (item.trashCount ?? 0),
    }),
    { stash: 0, trash: 0 },
  );
  const cxTotalVotes = cxFeedTotals.stash + cxFeedTotals.trash;
  const cxBaselineScore =
    cxTotalVotes > 0
      ? Math.round((cxFeedTotals.stash / cxTotalVotes) * 100)
      : Number(brand?.trust_score ?? 0);
  const cxMetrics = {
    hasLiveVotes: cxTotalVotes > 0 || (feed?.length ?? 0) > 0,
    customerService: cxBaselineScore,
    productQuality: cxBaselineScore,
    priceValue: cxBaselineScore,
    deliverySpeed: cxBaselineScore,
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-white to-slate-50 text-slate-900 dark:from-[#091020] dark:via-[#090d16] dark:to-slate-950 dark:text-slate-100 pb-16">
      <Header onPosted={() => refetch()} />
      <main className="mx-auto max-w-3xl px-3 py-5 sm:px-4 sm:py-8">
        {isLoading ? (
          <Skeleton className="h-40 w-full rounded-2xl" />
        ) : !brand ? (
          <div className="rounded-2xl border border-dashed border-border py-16 text-center text-muted-foreground">
            Brand not found. <Link to="/brands" className="text-primary hover:underline">Back to brands</Link>
          </div>
        ) : (
          <>
            <SeoHelmet
              title={`${brand.name} — SOT Open Brand Ledger`}
              description={`Explore ${brand.name} on SOT (Stash Or Trash) — community trust score (${brand.trust_score}%), consumer verdicts, counterfeit verifier, and verified proof.`}
              ogImage={brand.signedLogoUrl || brand.logo_url || "/apple-touch-icon.png"}
              ogType="product"
              structuredData={{
                "@context": "https://schema.org",
                "@type": "Brand",
                name: brand.name,
                description: brand.description || `Consumer verdicts and authenticity status for ${brand.name}`,
                logo: brand.signedLogoUrl || brand.logo_url || undefined,
              }}
            />
            {isDeveloper && (
              <DeveloperViewSwitch
                variant="banner"
                contextBrand={brand}
                className="mb-4"
              />
            )}
            {/* Brand Core Header Card */}
            <section className="flex flex-col gap-4 rounded-2xl border border-border dark:border-slate-700/80 bg-card dark:shadow-[0_0_28px_rgba(59,130,246,0.14)] p-4 sm:p-6 sm:flex-row shadow-sm">
              <BrandLogo
                name={brand.name}
                url={brand.signedLogoUrl}
                className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-2xl border border-border text-xl sm:text-2xl"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1
                    translate="no"
                    className="notranslate font-display text-2xl font-extrabold text-slate-950 dark:text-white dark:drop-shadow-[0_0_14px_rgba(255,255,255,0.22)]"
                  >
                    {brand.name}
                  </h1>
                  {brand.verified && <BadgeCheck className="h-5 w-5 text-primary" />}
                  {brand.claimStatus === "claimed" && brand.verifiedDomain && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <Globe className="h-3 w-3" /> Domain Verified: @{brand.verifiedDomain}
                    </span>
                  )}

                  {/* SOT People's Rating Badge */}
                  <div className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${getPeoplesSotGrade(brand.trust_score).color} ${getPeoplesSotGrade(brand.trust_score).border}`}>
                    <Award className="h-3 w-3" />
                    People's SOT: {getPeoplesSotGrade(brand.trust_score).grade}
                  </div>

                  {/* SOT Brand Tier Badge */}
                  {(() => {
                    const tierName = getBrandTier(brand.name, brand.category);
                    const tierInfo = getTierInfo(tierName);
                    return (
                      <div
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${tierInfo.badgeClass}`}
                        title={`${tierInfo.name} (${tierInfo.pricePoint}): ${tierInfo.description}`}
                      >
                        <span className="font-mono text-[11px] opacity-80">{tierInfo.pricePoint}</span>
                        <span>{tierInfo.shortName}</span>
                      </div>
                    );
                  })()}
                </div>
                {brand.category && (
                  <p className="mt-0.5 text-sm font-medium text-muted-foreground dark:text-slate-300">
                    {brand.category}
                  </p>
                )}
                {brand.description && (
                  <p
                    data-sot-brand-description="true"
                    className="mt-2 text-sm text-foreground/90 dark:text-slate-100 leading-relaxed"
                  >
                    {brand.description}
                  </p>
                )}

                <div className="mt-4"><PeopleTrustFactor signals={{ evidence: Math.min(100, 50 + (feed?.length ?? 0) * 2), response: Math.min(100, 40 + (feed?.filter((item) => (item as any).status === "resolved").length ?? 0) * 10), experience: Math.min(100, Math.max(0, brand.trust_score)), trust: Math.min(100, Math.max(0, brand.trust_score)) }} compact /></div>

  <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                  <span className="flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-stash" />
                    <span className="font-semibold">{brand.trust_score}</span>
                    <span className="text-muted-foreground">/ 100 {t("brand.trustScore").toLowerCase()}</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    {t("social.followers", { count: brandFollowers ?? 0 })}
                  </span>
                  {brand.website && (
                    <a
                      href={brand.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-primary hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> {t("brand.website")}
                    </a>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {/* Brand Contact Controls (Controlled by Brand Dashboard Settings) */}
                  {(() => {
                    const contactSettings = getBrandContactSettings(brand.slug);
                    if (contactSettings.directCallingMode === "disabled") {
                      return (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            toast.info(
                              `${brand.name} has direct incoming calls disabled in their Brand Dashboard. You can post public verdicts or reply in public comments.`,
                            )
                          }
                          className="gap-1.5 border-slate-700 bg-secondary/30 text-xs font-bold text-muted-foreground"
                          title="Direct calls disabled by brand"
                        >
                          <PhoneOff className="h-4 w-4 text-muted-foreground" /> Direct Calls Disabled
                        </Button>
                      );
                    }
                    if (contactSettings.directCallingMode === "request_only") {
                      return (
                        <Button
                          size="sm"
                          onClick={() => setCallRequestModalOpen(true)}
                          className="gap-1.5 bg-[#d6a928] text-slate-950 hover:bg-[#e5b935] font-bold text-xs shadow-sm"
                        >
                          <PhoneCall className="h-4 w-4" /> Request a Call from{" "}
                          <span translate="no" className="notranslate">{brand.name}</span>
                        </Button>
                      );
                    }
                    // "open" direct line
                    return (
                      <>
                        <Button
                          size="sm"
                          onClick={() => {
                            setMessengerCallSession({
                              roomChannel: `sot-private-${brand.slug}-${user?.id || "guest"}-${Date.now()}`,
                              partnerId: brand.owner_id || `brand-${brand.slug}`,
                              partnerName: `${brand.name} Desk Operator`,
                              isBrandCall: true,
                              brandName: brand.name,
                              mode: "voice",
                              callDirection: "user_to_brand",
                            });
                            setMessengerCallOpen(true);
                          }}
                          className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500 font-bold text-xs"
                        >
                          <Phone className="h-4 w-4" /> Call{" "}
                          <span translate="no" className="notranslate">{brand.name}</span> Desk (Voice)
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            setMessengerCallSession({
                              roomChannel: `sot-private-${brand.slug}-${user?.id || "guest"}-${Date.now()}`,
                              partnerId: brand.owner_id || `brand-${brand.slug}`,
                              partnerName: `${brand.name} Desk Operator`,
                              isBrandCall: true,
                              brandName: brand.name,
                              mode: "video",
                              callDirection: "user_to_brand",
                            });
                            setMessengerCallOpen(true);
                          }}
                          className="gap-1.5 bg-slate-950 text-[#f5d061] hover:bg-slate-900 font-bold text-xs border border-slate-700"
                        >
                          <Video className="h-4 w-4" /> Video Inspect
                        </Button>
                      </>
                    );
                  })()}

                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 border-emerald-500/40 bg-emerald-500/10 font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400 text-xs"
                    onClick={() =>
                      navigate({
                        to: "/messages",
                        search: {
                          to: brand.owner_id || `brand-${brand.slug}`,
                          name: brand.name,
                        },
                      })
                    }
                  >
                    <MessageCircle className="h-4 w-4" /> Chat in Messages
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCpaGuideModalOpen(true)}
                    className="gap-1.5 border-[#d6a928]/50 font-semibold"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#d6a928]" /> Counterfeit & CPA Guide
                  </Button>
                  {isBrandClaimable(brand, user?.id) && (
                    <Button
                      size="sm"
                      onClick={() => setClaimModalOpen(true)}
                      className="gap-1.5 bg-[#d6a928] font-black text-slate-950 hover:bg-[#e5b935] text-xs"
                    >
                      <BadgeCheck className="h-4 w-4" /> Claim &amp; Verify Ownership
                    </Button>
                  )}
                  {isOwner && !brand.verified && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={verReq?.status === "pending"}
                      onClick={() => askVerify(false)}
                    >
                      {verReq?.status === "pending"
                        ? t("brand.verificationPending")
                        : t("brand.requestVerification")}
                    </Button>
                  )}
                  {user && <SubmitDialog defaultBrandId={brand.id} onPosted={() => refetch()} />}
                  {user && !isOwner && (
                    <Button
                      size="sm"
                      variant={isFollowing ? "outline" : "default"}
                      onClick={toggleBrandFollow}
                    >
                      {isFollowing ? t("social.unfollow") : t("social.follow")}
                    </Button>
                  )}
                  {isDeveloper && persona === "brand_owner" && (
                    <Button
                      size="sm"
                      onClick={() => navigate({ to: "/dashboard" })}
                      className="gap-1.5 bg-slate-950 font-black text-[#f5d061] hover:bg-slate-900 border border-[#d6a928]/60 text-xs"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" /> Open Brand Command Suite →
                    </Button>
                  )}
                </div>

                {/* Unclaimed Auto-Sourced Brand Domain Claim Callout */}
                {isBrandClaimable(brand, user?.id) && (
                  <div className="mt-4 flex flex-col gap-2 rounded-xl border border-[#d6a928]/50 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-950 dark:text-white">
                        {isBrandAutoSourced(brand)
                          ? "Auto-Sourced Brand Profile · Unclaimed by Corporate Owner"
                          : "Brand Ownership Verification Available"}
                      </p>
                      <p className="text-[11px] text-slate-700 dark:text-slate-300">
                        {extractRegistrableDomain(brand.website)
                          ? `Represent ${brand.name}? Verify instantly using an official @${extractRegistrableDomain(brand.website)} corporate email address.`
                          : `Represent ${brand.name}? Submit your official corporate email for ownership verification.`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setClaimModalOpen(true)}
                      className="w-full sm:w-auto min-h-[38px] shrink-0 whitespace-nowrap border-slate-950 bg-white font-bold text-slate-950 hover:bg-slate-100 dark:border-[#d6a928] dark:bg-slate-900 dark:text-[#f5d061] dark:hover:bg-slate-800 text-xs"
                    >
                      Verify via Official Domain →
                    </Button>
                  </div>
                )}
              </div>
            </section>

            <BrandVerdict brandId={brand.id} brandName={brand.name} className="mt-6" />

            <VerdictTally brandId={brand.id} brandName={brand.name} className="mt-4" />

            <div className="mt-4 space-y-3">
              <BrandStockPerformanceCard
                brandName={brand.name}
                brandSlug={brand.slug}
                sotTrustScore={Number(brand.trust_score) || 75}
                compact
              />

              {(() => {
                const bizReg = resolveBusinessRegistry(brand.country);
                return (
                  <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-bold text-foreground">
                        Official Business Registry: {bizReg.registryCode} ({bizReg.countryName})
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {bizReg.registryName} · {bizReg.lookupHint}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={bizReg.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-border bg-secondary/50 px-2.5 py-1 text-xs font-bold text-foreground hover:border-[#d6a928]"
                      >
                        Verify on {bizReg.registryCode} <ExternalLink className="h-3 w-3" />
                      </a>
                      <a
                        href={`/api/public-audit?slug=${encodeURIComponent(brand.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-border bg-secondary/50 px-2.5 py-1 font-mono text-[11px] font-bold text-primary hover:border-primary"
                      >
                        Public Audit JSON ↗
                      </a>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* SUPER APP SPECIAL FEATURES INTERFACE (Interactive Social Hub Tabs) */}
            <section className="mt-6 rounded-2xl border border-border bg-card p-1 shadow-sm overflow-hidden">
              <div className="flex overflow-x-auto bg-secondary/40 p-1 rounded-xl gap-1 no-scrollbar">
                <button
                  onClick={() => setActiveTab("feed")}
                  className={`flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "feed" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Feed ({feed?.length ?? 0})
                </button>
                <button
                  onClick={() => setActiveTab("releases")}
                  className={`flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "releases" ? "bg-slate-950 text-[#f5d061] shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Rocket className="h-3.5 w-3.5 text-[#d6a928]" /> New Releases
                </button>
                <button
                  onClick={() => setActiveTab("verifier")}
                  className={`flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "verifier" ? "bg-slate-950 text-[#d6a928] shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ScanBarcode className="h-3.5 w-3.5 text-[#d6a928]" /> Authenticity
                </button>
                <button
                  onClick={() => setActiveTab("innovations")}
                  className={`flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "innovations" ? "bg-slate-950 text-[#f5d061] shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5 text-indigo-500" /> Innovations &amp; Pitches
                </button>
                <button
                  onClick={() => setActiveTab("events_collabs")}
                  className={`flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "events_collabs" ? "bg-slate-950 text-[#f5d061] shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Handshake className="h-3.5 w-3.5 text-blue-500" /> Events &amp; Collabs
                </button>
                <button
                  onClick={() => setActiveTab("rewards")}
                  className={`flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "rewards" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Gift className="h-3.5 w-3.5 text-amber-500" /> Rewards
                </button>
                <button
                  onClick={() => setActiveTab("people")}
                  className={`flex min-h-[38px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    activeTab === "people" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5 text-blue-500" /> SOT Grade
                </button>
              </div>

              {/* TAB 1: SOCIAL FEED */}
              {activeTab === "feed" && (
                <div className="p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm text-muted-foreground uppercase tracking-wider">Social Feed</h3>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setQrModalOpen(true)}
                      className="gap-1 text-primary hover:text-primary/80 font-bold"
                    >
                      <QrCode className="h-3.5 w-3.5" /> Scan Billboard QR
                    </Button>
                  </div>
                  <div className="space-y-4">
                    {(feed ?? []).length === 0 ? (
                      <p className="text-sm text-muted-foreground py-4 text-center">No social ratings yet. Be the first to Stash or Trash!</p>
                    ) : (
                      (feed ?? []).map((item) => (
                        <ItemCard key={item.id} item={item} onChange={() => refetch()} />
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* RELEASES, INNOVATIONS & B2C/C2B COLLABS TABS */}
              {(activeTab === "releases" || activeTab === "innovations" || activeTab === "events_collabs") && (
                <div className="p-4">
                  <BrandEcosystemHub
                    brand={brand}
                    initialTab={activeTab}
                    showTabs={true}
                    compact
                  />
                </div>
              )}

              {/* TAB 2: SUPER REWARDS HUB */}
              {activeTab === "rewards" && (
                <div className="p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                    <div>
                      <h3 className="font-display font-extrabold text-lg flex items-center gap-1.5">
                        <Gift className="h-5 w-5 text-amber-500" /> CX & Loyalty Reward Campaigns
                      </h3>
                      <p className="text-xs text-muted-foreground">Exclusive rewards directed to verified clients and active raters.</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => setQrModalOpen(true)}
                      className="gap-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold"
                    >
                      <QrCode className="h-4 w-4" /> Scan Digital Billboard
                    </Button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 mt-2">
                    {/* Campaign Card 1 */}
                    <div className="rounded-xl border border-border bg-secondary/20 p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-extrabold text-emerald-500 uppercase tracking-wide">
                            Loyalty Campaign
                          </span>
                          <span className="flex items-center gap-0.5 text-xs font-semibold text-amber-500">
                            <Coins className="h-3 w-3" /> 50 Pts
                          </span>
                        </div>
                        <h4 className="mt-2 font-display font-bold text-base text-foreground">Verified Stashers Discount</h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          For active raters who voted "Stash" on {brand.name}. Shows that loyalty deserves real rewards.
                        </p>
                      </div>
                      <div className="mt-4 border-t border-border/50 pt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate max-w-full text-xs font-mono font-bold bg-secondary px-2 py-1 rounded select-all">
                          SOT_LOYAL_{brand.name.toUpperCase().slice(0, 4)}_20
                        </span>
                        <Button
                          size="sm"
                          onClick={() => claimCoupon(`SOT_LOYAL_${brand.name.toUpperCase().slice(0, 4)}_20`)}
                          className="gap-1 min-h-[36px] shrink-0"
                        >
                          {claimedCoupons[`SOT_LOYAL_${brand.name.toUpperCase().slice(0, 4)}_20`] ? (
                            <>
                              <CheckCircle className="h-3 w-3" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Claim
                            </>
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Campaign Card 2 */}
                    <div className="rounded-xl border border-border bg-secondary/20 p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-violet-500/10 px-2 py-0.5 text-[10px] font-extrabold text-violet-500 uppercase tracking-wide">
                            CX Recovery Program
                          </span>
                          <span className="flex items-center gap-0.5 text-xs font-semibold text-amber-500">
                            <Coins className="h-3 w-3" /> 100 Pts
                          </span>
                        </div>
                        <h4 className="mt-2 font-display font-bold text-base text-foreground">Brand Recovery Voucher</h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          A customer care signal to rebuild relationships. Available for clients who shared constructive feedback.
                        </p>
                      </div>
                      <div className="mt-4 border-t border-border/50 pt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate max-w-full text-xs font-mono font-bold bg-secondary px-2 py-1 rounded select-all">
                          SOT_CARE_${brand.name.toUpperCase().slice(0, 4)}_10
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => claimCoupon(`SOT_CARE_${brand.name.toUpperCase().slice(0, 4)}_10`)}
                          className="gap-1 min-h-[36px] shrink-0 border-primary text-primary hover:bg-primary/10"
                        >
                          {claimedCoupons[`SOT_CARE_${brand.name.toUpperCase().slice(0, 4)}_10`] ? (
                            <>
                              <CheckCircle className="h-3 w-3" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Claim
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-violet-500/5 border border-violet-500/10 p-4 text-xs flex gap-2">
                    <Info className="h-4 w-4 text-violet-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-violet-600">The Power of Direct Feedback:</p>
                      <p className="text-muted-foreground mt-0.5">
                        By rating brands on Stash or Trash, you assist brands with actionable UX/CX data. In turn, brands direct digital rewards and gifts back to the community, establishing the ultimate credible feedback loop.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: PEOPLE'S SOT GRADE INTELLIGENCE */}
              {activeTab === "people" && (
                <div className="p-4 space-y-4">
                  <div>
                    <h3 className="font-display font-extrabold text-lg flex items-center gap-1.5 text-foreground">
                      <BarChart3 className="h-5 w-5 text-blue-500" /> SOT Multi-Source Evidence Analysis
                    </h3>
                    <p className="text-xs text-muted-foreground">Aggregating public verdicts, independent system inspections, and external rating submissions in one open record.</p>
                  </div>

                  {/* SOrT Multi-Source Ledger Summary Card */}
                  <BrandMoodyRatingCard
                    brandName={brand.name}
                    brandSlug={brand.slug}
                    stashPct={
                      feed && feed.length > 0
                        ? Math.round(
                            ((feed.reduce((acc, it) => acc + it.stashCount, 0)) /
                              Math.max(1, feed.reduce((acc, it) => acc + it.stashCount + it.trashCount, 0))) *
                              100
                          ) || brand.trust_score
                        : brand.trust_score
                    }
                    totalVerdicts={
                      feed && feed.length > 0
                        ? feed.reduce((acc, it) => acc + it.stashCount + it.trashCount, 0) || feed.length
                        : 0
                    }
                    corporateDomainVerified={Boolean(brand.verified)}
                    sampleReviews={feed?.map((f) => f.title) ?? []}
                  />

                  {/* CX/UX Matrix Metrics */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display font-bold text-sm text-muted-foreground uppercase tracking-wide">
                        Consumer Experience Rating Matrix
                      </h4>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {cxMetrics.hasLiveVotes
                          ? `Based on ${cxTotalVotes || feed?.length || 0} live verdict signals`
                          : "Baseline trust score (awaiting first verdict)"}
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="p-3 rounded-xl bg-secondary/30 border border-border/40">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>Customer Service &amp; Support</span>
                          <span className="text-emerald-500 tabular-nums">{cxMetrics.customerService}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${cxMetrics.customerService}%` }} />
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-secondary/30 border border-border/40">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>Product Quality &amp; Durability</span>
                          <span className="text-emerald-500 tabular-nums">{cxMetrics.productQuality}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${cxMetrics.productQuality}%` }} />
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-secondary/30 border border-border/40">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>Pricing &amp; Value For Money</span>
                          <span className="text-amber-500 tabular-nums">{cxMetrics.priceValue}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                          <div className="h-full bg-amber-500" style={{ width: `${cxMetrics.priceValue}%` }} />
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-secondary/30 border border-border/40">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>Delivery, Supply &amp; Speed</span>
                          <span className="text-emerald-500 tabular-nums">{cxMetrics.deliverySpeed}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${cxMetrics.deliverySpeed}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-border/60 pt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><ThumbsUp className="h-3.5 w-3.5 text-stash" /> Real-time active voting</span>
                    <span>Total rating weight: {feed?.length ?? 0} social signals</span>
                  </div>
                </div>
              )}

              {/* TAB 4: STRATEGY C — BRAND COUNTERFEIT VERIFIER & REVENUE RECOVERY WINDOW */}
              {activeTab === "verifier" && (
                <div className="p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                    <div>
                      <h3 className="font-display font-extrabold text-lg flex items-center gap-1.5">
                        <ShieldCheck className="h-5 w-5 text-[#d6a928]" />{" "}
                        <span translate="no" className="notranslate">{brand.name}</span> Counterfeit Verifier & Revenue Recovery
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Verify product batch numbers, protect{" "}
                        <span translate="no" className="notranslate">{brand.name}</span> from bogus/fake imitations, and unlock direct customer recovery rewards.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        const contactSettings = getBrandContactSettings(brand.slug);
                        if (contactSettings.directCallingMode === "disabled") {
                          toast.info(`${brand.name} has direct incoming calls disabled in their Brand Dashboard.`);
                        } else if (contactSettings.directCallingMode === "request_only") {
                          setCallRequestModalOpen(true);
                        } else {
                          setMessengerCallSession({
                            roomChannel: `sot-private-${brand.slug}-${user?.id || "guest"}-${Date.now()}`,
                            partnerId: brand.owner_id || `brand-${brand.slug}`,
                            partnerName: `${brand.name} Desk Operator`,
                            isBrandCall: true,
                            brandName: brand.name,
                            mode: "voice",
                            callDirection: "user_to_brand",
                          });
                          setMessengerCallOpen(true);
                        }
                      }}
                      className="gap-1.5 bg-slate-950 text-[#d6a928] hover:bg-slate-900 font-bold shrink-0 text-xs"
                    >
                      <Phone className="h-3.5 w-3.5" /> Call Brand Desk
                    </Button>
                  </div>

                  {/* Batch & Barcode Verifier Form */}
                  <form onSubmit={handleVerifyBrandBatch} className="rounded-xl border border-border bg-secondary/20 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                        <ScanBarcode className="h-4 w-4 text-primary" /> Instant Batch / Barcode Authenticity Check
                      </span>
                      <Link to="/scan" className="text-[11px] font-bold text-primary hover:underline">
                        Open Full Camera Forensic Scanner →
                      </Link>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        value={batchCodeInput}
                        onChange={(e) => setBatchCodeInput(e.target.value)}
                        placeholder={`Enter ${brand.name} SKU, VIN, OEM part, or barcode (e.g. CW2288-111, 90915-YZZD2, 126610LN)`}
                        className="h-11 sm:h-10 rounded-xl border border-border bg-background px-3 text-base sm:text-xs outline-none"
                      />
                      <input
                        value={retailerInput}
                        onChange={(e) => setRetailerInput(e.target.value)}
                        placeholder="City / Store / Dealer (for grey-market geo verification)"
                        className="h-11 sm:h-10 rounded-xl border border-border bg-background px-3 text-base sm:text-xs outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-[11px] text-muted-foreground">
                        Cross-checks <span translate="no" className="notranslate">{brand.name}</span>&apos;s OEM batch &amp; authorized dealer registry in real time and logs grey-market leaks.
                      </p>
                      <Button type="submit" size="sm" disabled={batchVerifyBusy} className="font-bold gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {batchVerifyBusy ? "Checking OEM Registry..." : "Verify Batch Now"}
                      </Button>
                    </div>
                  </form>

                  {batchVerifyResult && (
                    <div
                      className={`rounded-xl border p-4 space-y-3 ${
                        batchVerifyResult.status === "flagged"
                          ? "border-amber-500/40 bg-amber-500/10"
                          : "border-emerald-500/40 bg-emerald-500/10"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                              batchVerifyResult.status === "flagged"
                                ? "bg-amber-500 text-black"
                                : "bg-emerald-600 text-white"
                            }`}
                          >
                            {batchVerifyResult.verdict?.headline ||
                              (batchVerifyResult.status === "flagged"
                                ? "Suspected Bogus / Unverified Batch Flagged"
                                : "Verified Genuine Brand Batch")}
                          </span>
                          <h4 className="mt-1.5 font-display text-sm font-bold text-foreground">
                            Code {batchVerifyResult.code} · {batchVerifyResult.retailer} ({batchVerifyResult.verdict?.confidencePct ?? 85}% confidence)
                          </h4>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {batchVerifyResult.verdict?.explanation}
                          </p>
                          {batchVerifyResult.verdict?.nextAction && (
                            <p className="mt-1 text-[11px] font-semibold text-foreground">
                              Next Step: {batchVerifyResult.verdict.nextAction}
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          onClick={() => claimCoupon(batchVerifyResult.voucherCode)}
                          className="gap-1 shrink-0 font-bold"
                        >
                          <Copy className="h-3.5 w-3.5" /> Claim {batchVerifyResult.voucherCode}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Tri-Win Ecosystem Explainer (Consumers + Regulators + Brands) */}
                  <div className="grid gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-xl border border-border bg-secondary/10 p-3.5">
                      <p className="font-display font-bold text-foreground flex items-center gap-1.5">
                        <Store className="h-4 w-4 text-emerald-500" /> 1. For{" "}
                        <span translate="no" className="notranslate">{brand.name}</span>
                      </p>
                      <p className="mt-1 text-muted-foreground leading-relaxed">
                        Recovers revenue lost to counterfeit/bogus imitations and opens a direct marketing & loyalty window to verified buyers.
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-secondary/10 p-3.5">
                      <p className="font-display font-bold text-foreground flex items-center gap-1.5">
                        <Scale className="h-4 w-4 text-[#d6a928]" /> 2. CPA & CGSO Awareness
                      </p>
                      <p className="mt-1 text-muted-foreground leading-relaxed">
                        Educates consumers on the official CPA Section 69 workflow (Brand First → CGSO Ombud → NCC) without noisy unverified spam.
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-secondary/10 p-3.5">
                      <p className="font-display font-bold text-foreground flex items-center gap-1.5">
                        <Award className="h-4 w-4 text-primary" /> 3. Verified Trust Bar
                      </p>
                      <p className="mt-1 text-muted-foreground leading-relaxed">
                        Every verified scan & resolution elevates the platform's Trust Bar for national awards, trade union ballots, and corporate polls.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* LIVE SITUATION BROADCAST CAM MODAL FOR THIS BRAND */}
      <LiveBroadcastModal
        open={liveCallModalOpen}
        onOpenChange={setLiveCallModalOpen}
        brandName={brand?.name}
        defaultMode="broadcast"
      />

      {/* BRAND CALL REQUEST MODAL (Messenger Handshake) */}
      <BrandCallRequestModal
        open={callRequestModalOpen}
        onOpenChange={setCallRequestModalOpen}
        brandName={brand?.name ?? "Brand"}
        brandSlug={brand?.slug ?? "brand"}
      />

      {/* MESSENGER PRIVATE 1-ON-1 CALL MODAL */}
      <MessengerPrivateCallModal
        open={messengerCallOpen}
        onOpenChange={setMessengerCallOpen}
        session={messengerCallSession}
        onCallEnded={() => setMessengerCallSession(null)}
      />

      {/* STRATEGY C: COUNTERFEIT VERIFIER & CPA / CGSO CONSUMER AWARENESS MODAL */}
      <FormalEscalationModal
        open={cpaGuideModalOpen}
        onOpenChange={setCpaGuideModalOpen}
        brandName={brand?.name}
        itemTitle={`${brand?.name ?? "Brand"} Authenticity & CPA Resolution`}
      />

      {brand && (
        <BrandOwnershipClaimModal
          open={claimModalOpen}
          onOpenChange={setClaimModalOpen}
          brand={brand}
          onClaimCompleted={() => {
            void refetchBrand();
          }}
        />
      )}

      {/* INTERACTIVE DIGITAL BILLBOARD QR SCANNER DIALOG */}
      <Dialog open={qrModalOpen} onOpenChange={setQrModalOpen}>
        <DialogContent className="sm:max-w-md bg-card rounded-2xl border border-border">
          <DialogHeader>
            <DialogTitle className="font-display font-black text-xl flex items-center gap-2">
              <QrCode className="h-5 w-5 text-indigo-500" /> Digital Billboard QR Scanner
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Direct clients from physical billboards & print ads to brand online e-commerce platforms and redeemable Stash or Trash client rewards. Select a simulated billboard below to scan:
            </p>

            {/* Simulated Live Camera view box */}
            <div className="relative min-h-[200px] aspect-video rounded-xl bg-black border-2 border-indigo-500/20 flex flex-col items-center justify-center overflow-hidden">
              {scanning ? (
                <>
                  {/* Dynamic laser scan lines */}
                  <div className="absolute inset-x-0 h-0.5 bg-indigo-500 shadow-lg shadow-indigo-500/50 animate-bounce top-0" />
                  <div className="absolute inset-0 bg-indigo-500/10 animate-pulse" />
                  <Camera className="h-8 w-8 text-indigo-400 animate-spin" />
                  <span className="mt-2 text-xs font-mono font-bold text-indigo-400 uppercase tracking-widest animate-pulse">Capturing Digital Billboard QR...</span>
                </>
              ) : scannedBillboard ? (
                <div className="p-4 text-center z-10 space-y-2">
                  <Sparkles className="h-10 w-10 text-amber-500 mx-auto animate-bounce" />
                  <h4 className="font-display font-extrabold text-sm text-white">Billboard Decoded Successfully!</h4>
                  <p className="text-xs text-zinc-400 max-w-xs">{scannedBillboard.title}</p>
                </div>
              ) : (
                <div className="text-center p-4">
                  <div className="relative h-20 w-20 mx-auto border-2 border-dashed border-zinc-700 rounded-lg flex items-center justify-center">
                    <QrCode className="h-10 w-10 text-zinc-600" />
                    {/* Corner decorators */}
                    <div className="absolute -top-1 -left-1 h-3 w-3 border-t-2 border-l-2 border-indigo-500" />
                    <div className="absolute -top-1 -right-1 h-3 w-3 border-t-2 border-r-2 border-indigo-500" />
                    <div className="absolute -bottom-1 -left-1 h-3 w-3 border-b-2 border-l-2 border-indigo-500" />
                    <div className="absolute -bottom-1 -right-1 h-3 w-3 border-b-2 border-r-2 border-indigo-500" />
                  </div>
                  <p className="text-[10px] font-mono text-zinc-500 mt-2">Ready. Align digital billboard QR within focus.</p>
                </div>
              )}
            </div>

            {/* Decoded Campaign Ticket */}
            {scannedBillboard && (
              <div className="rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 p-4 space-y-2 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-500 flex items-center gap-1">
                    <Ticket className="h-3.5 w-3.5" /> {scannedBillboard.type}
                  </span>
                  <span className="text-xs font-mono font-bold bg-zinc-800 px-1.5 py-0.5 rounded text-white select-all">
                    {scannedBillboard.couponCode}
                  </span>
                </div>
                <h5 className="font-bold text-sm text-foreground">{scannedBillboard.title}</h5>
                <p className="text-xs text-muted-foreground leading-relaxed">{scannedBillboard.perk}</p>

                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <Button
                    size="sm"
                    className="flex-1 min-h-[38px] font-bold gap-1 bg-amber-500 hover:bg-amber-600 text-black"
                    onClick={() => claimCoupon(scannedBillboard.couponCode)}
                  >
                    <Copy className="h-3.5 w-3.5" /> Claim Reward
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="min-h-[38px] gap-1 font-bold"
                    asChild
                  >
                    <a href={scannedBillboard.targetUrl} target="_blank" rel="noopener noreferrer">
                      Go to Store <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </div>
              </div>
            )}

            {/* List of Mock Billboards */}
            <div className="space-y-2 max-h-40 overflow-y-auto">
              <label className="text-xs font-bold text-muted-foreground">Select a Billboard Advertisement to Mock-Scan:</label>
              {BILLBOARDS.map((bb) => (
                <button
                  key={bb.id}
                  disabled={scanning}
                  onClick={() => handleScanSimulation(bb)}
                  className="w-full flex items-center justify-between p-2 text-left rounded-xl border border-border hover:bg-secondary/40 transition-colors"
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <p className="text-xs font-semibold truncate">{bb.title}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{bb.type} · {bb.perk}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </button>
              ))}
            </div>

            <div className="border-t border-border pt-3 flex justify-end">
              <Button size="sm" variant="ghost" onClick={() => setQrModalOpen(false)}>Close</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
