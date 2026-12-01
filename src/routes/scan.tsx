import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Header } from "@/components/Header";
import { SeoHelmet } from "@/components/SeoHelmet";
import { ProductAuthenticityCameraScanner } from "@/components/ProductAuthenticityCameraScanner";
import { SubmitDialog } from "@/components/SubmitDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Scan,
  ShieldCheck,
  Building2,
  Sparkles,
  QrCode,
  Camera,
  CheckCircle2,
  FileCheck,
  Search,
  ExternalLink,
  Tag,
  AlertTriangle,
  HelpCircle,
  ShoppingBag,
} from "lucide-react";
import type { AiScanResult } from "@/lib/ai-scanner";

type ScanSearch = {
  mode?: "barcode" | "qr_code" | "ar_overlay" | "logo" | "full_product";
};

export const Route = createFileRoute("/scan")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): ScanSearch => {
    const m = search.mode;
    if (
      m === "barcode" ||
      m === "qr_code" ||
      m === "ar_overlay" ||
      m === "logo" ||
      m === "full_product"
    ) {
      return { mode: m };
    }
    return {};
  },
  component: ScanPage,
});

function ScanPage() {
  const navigate = useNavigate();
  const { mode: initialModeParam } = Route.useSearch();
  const { t } = useTranslation();
  const [prefilledPost, setPrefilledPost] = useState<{
    brandName: string;
    brandOwner: string;
    productName: string;
    category: string;
    matchedBrandId?: string;
    file?: File | null;
    scanResult: AiScanResult;
    initialVerdict?: "stash" | "trash";
  } | null>(null);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);

  const handleApplyToPost = (params: {
    brandName: string;
    brandOwner: string;
    productName: string;
    category: string;
    matchedBrandId?: string;
    file?: File | null;
    scanResult: AiScanResult;
    initialVerdict?: "stash" | "trash";
  }) => {
    setPrefilledPost(params);
    setSubmitDialogOpen(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/70 via-white to-teal-50/30 text-slate-900 dark:from-[#081310] dark:via-[#090d16] dark:to-slate-950 dark:text-slate-100 flex flex-col">
      <SeoHelmet
        title="AI Product & Counterfeit Verifier — SOT Brand Barometer"
        description="Scan product packaging, barcodes, luxury logos, and care tags to verify genuine origin, detect counterfeits, and check brand trust ratings."
        ogType="website"
      />
      <Header />

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 py-5 sm:px-4 sm:py-8 space-y-5 sm:space-y-8">
        {/* Hero Section */}
        <div className="text-center space-y-2.5 sm:space-y-3">
          <div className="inline-flex max-w-full items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] sm:text-xs font-bold border border-emerald-200 dark:border-emerald-500/30 shadow-xs">
            <QrCode className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate">{t("scanner.badge", { defaultValue: "AI QR & Product Authenticity Scanner" })}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold font-display tracking-tight text-slate-950 dark:text-white">
            {t("scanner.title", { defaultValue: "Scan QR Codes & Barcodes to Identify Products & Brand Dossiers" })}
          </h1>
          <p className="text-slate-600 dark:text-slate-300 font-medium text-xs sm:text-base max-w-2xl mx-auto">
            {t("scanner.subtitle", { defaultValue: "Scan any product QR code, GS1 Digital Link, barcode, or luxury hallmark. Instantly identify corporate ownership, verify authentic origins, and inspect complete brand dossiers." })}
          </p>
        </div>

        {/* Embedded Interactive Camera Scanner Component */}
        <ProductAuthenticityCameraScanner
          standalone
          initialMode={initialModeParam ?? "barcode"}
          onApplyToPost={handleApplyToPost}
        />

        {/* Fashion & Industry Legitimacy Section */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-8 space-y-5 sm:space-y-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
              <ShoppingBag className="h-4 w-4" /> {t("scanner.fashionTitle", { defaultValue: "Fashion & Retail Anti-Counterfeit Verification" })}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-display">
              {t("scanner.fashionHeading", { defaultValue: "Helping Fashion & Brands Track Sales and Confirm Authenticity" })}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("scanner.fashionDescription", { defaultValue: "Counterfeiting costs the global economy over $500 billion annually. Stash Or Trash helps consumers and brands verify authentic ownership in seconds." })}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
              <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <QrCode className="h-4 w-4" />
              </div>
              <h3 className="font-bold text-sm">{t("scanner.gs1Title", { defaultValue: "GS1 GTIN & Barcode Checksum" })}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("scanner.gs1Desc", { defaultValue: "Validates manufacturing origin against global GS1 checksums and retail registries." })}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
              <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Tag className="h-4 w-4" />
              </div>
              <h3 className="font-bold text-sm">{t("scanner.opticalTitle", { defaultValue: "Optical Brand Mark & Typography" })}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("scanner.opticalDesc", { defaultValue: "Neural inspection of kerning, serifs, print registration, and embossed packaging hallmarks." })}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
              <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="font-bold text-sm">{t("scanner.tamperTitle", { defaultValue: "Tamper & Media Forensics" })}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("scanner.tamperDesc", { defaultValue: "Detects synthetic AI media generation, Photoshop manipulation, spliced labels, and altered video clips." })}
              </p>
            </div>
          </div>

          {/* PR & Brand Owner Verification Portal */}
          <div className="p-5 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
            <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" /> {t("scanner.prPortalTitle", { defaultValue: "Brand PR & Client Verification Dossier" })}
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("scanner.prPortalDesc", { defaultValue: "Brand PR Officers and clients can verify authentic batches, audit media integrity, and issue official brand certificates." })}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-muted-foreground pt-1">
              <div className="space-y-1">
                <span className="font-semibold text-foreground">1. Corporate Brand Lineage & Registry:</span>
                <p>Confirms corporate parent company, official headquarters, and authorized retail distribution channels.</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-foreground">2. Non-Tampering Video & Image Audit:</span>
                <p>Verifies physical lighting vectors, sensor grain, text consistency, and flags synthetic AI manipulation.</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-foreground">3. Step-by-Step Client Verification:</span>
                <p>Provides clients with exact physical inspection cues (laser-etched codes, stitching density, bottle seals).</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-foreground">4. Downloadable PR Audit Dossier:</span>
                <p>Generates an official tamper-free certificate to share with PR teams, retail partners, and customer service.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-5 rounded-xl border border-border bg-card/60 space-y-2">
            <div className="h-9 w-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-sm">Instant Brand Owner Mapping</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Find out who actually owns the product you're buying (e.g. Mondelēz owns Oreo; Unilever owns Ben & Jerry's; Kering owns Gucci). No manual corporate searches required.
            </p>
          </div>

          <div className="p-5 rounded-xl border border-border bg-card/60 space-y-2">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-sm">AI Legitimacy & Deepfake Shield</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Forensic inspection detects AI-generated renders, synthetic diffusion artifacts, and Photoshop manipulation to ensure all review evidence is 100% genuine.
            </p>
          </div>

          <div className="p-5 rounded-xl border border-border bg-card/60 space-y-2">
            <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Search className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-sm">Brand Directory Integration</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Directly cross-reference identified brands with Stash Or Trash community ratings, customer verdicts, and brand response records.
            </p>
          </div>
        </div>

        {/* Pre-filled Submit Dialog */}
        {prefilledPost && (
          <SubmitDialog
            open={submitDialogOpen}
            onOpenChange={setSubmitDialogOpen}
            defaultBrandId={prefilledPost.matchedBrandId}
            initialValues={{
              title: `${prefilledPost.brandName} ${prefilledPost.productName || ""}`.trim(),
              description: `Brand: ${prefilledPost.brandName} | Corporate Owner: ${prefilledPost.brandOwner}\n${prefilledPost.scanResult.brandInfo.parentCompanyContext}\n[Authenticity Verdict: ${prefilledPost.scanResult.counterfeitAssessment?.verdict?.toUpperCase() || prefilledPost.scanResult.authenticity.verdictStatus} (Score: ${prefilledPost.scanResult.counterfeitAssessment?.authenticityScore ?? prefilledPost.scanResult.authenticity.score}%)]`,
              category: prefilledPost.category,
              file: prefilledPost.file || null,
              aiScanResult: prefilledPost.scanResult,
              initialVerdict: prefilledPost.initialVerdict || null,
            }}
          />
        )}
      </main>
    </div>
  );
}
