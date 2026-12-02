import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Building2,
  ChevronDown,
  Coins,
  Eye,
  LayoutDashboard,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { useRoles } from "@/hooks/useRoles";
import {
  getRegisteredBrandIdentity,
  setRegisteredBrandIdentity,
  type RegisteredBrandIdentity,
} from "@/lib/brand-operators";
import type { Brand } from "@/lib/brands";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const QUICK_PREVIEW_BRANDS: Array<{
  id: string;
  name: string;
  slug: string;
  category: string;
  country: string;
  website: string;
  trust_score: number;
  verified: boolean;
}> = [
  {
    id: "registered-brand-nandos-za",
    name: "Nando's South Africa",
    slug: "nandos",
    category: "Food & Fast Food",
    country: "ZA",
    website: "https://www.nandos.co.za",
    trust_score: 86,
    verified: true,
  },
  {
    id: "preview-microsoft",
    name: "Microsoft",
    slug: "microsoft",
    category: "Technology & Software",
    country: "US",
    website: "https://www.microsoft.com",
    trust_score: 84,
    verified: true,
  },
  {
    id: "preview-nike",
    name: "Nike",
    slug: "nike",
    category: "Apparel & Footwear",
    country: "US",
    website: "https://www.nike.com",
    trust_score: 82,
    verified: true,
  },
  {
    id: "preview-woolworths-za",
    name: "Woolworths SA",
    slug: "woolworths",
    category: "Retail & Grocery",
    country: "ZA",
    website: "https://www.woolworths.co.za",
    trust_score: 88,
    verified: true,
  },
  {
    id: "preview-fnb",
    name: "FNB South Africa",
    slug: "fnb",
    category: "Banking & Finance",
    country: "ZA",
    website: "https://www.fnb.co.za",
    trust_score: 79,
    verified: true,
  },
  {
    id: "preview-apple",
    name: "Apple",
    slug: "apple",
    category: "Consumer Electronics",
    country: "US",
    website: "https://www.apple.com",
    trust_score: 89,
    verified: true,
  },
];

export interface DeveloperViewSwitchProps {
  variant?: "header" | "banner" | "mobile";
  contextBrand?: Pick<
    Brand,
    "id" | "name" | "slug" | "category" | "country" | "website" | "trust_score" | "verified"
  >;
  className?: string;
  onAction?: () => void;
}

export function DeveloperViewSwitch({
  variant = "header",
  contextBrand,
  className,
  onAction,
}: DeveloperViewSwitchProps) {
  const { isDeveloper, persona, setPersona } = useRoles();
  const navigate = useNavigate();
  const [registeredBrand, setRegisteredBrandState] = useState<RegisteredBrandIdentity>(() =>
    getRegisteredBrandIdentity(),
  );
  const [customBrandInput, setCustomBrandInput] = useState("");

  useEffect(() => {
    const syncBrand = () => setRegisteredBrandState(getRegisteredBrandIdentity());
    window.addEventListener("sot-registered-brand-updated", syncBrand);
    window.addEventListener("sot-brand-operator-updated", syncBrand);
    return () => {
      window.removeEventListener("sot-registered-brand-updated", syncBrand);
      window.removeEventListener("sot-brand-operator-updated", syncBrand);
    };
  }, []);

  if (!isDeveloper) return null;

  const isBrandPov = persona === "brand_owner";
  const activeBrandLabel = registeredBrand.name || "Brand";
  const isContextBrandActive =
    Boolean(contextBrand) &&
    registeredBrand.slug.toLowerCase() === contextBrand!.slug.toLowerCase();

  const applyPersona = (next: "consumer" | "brand_owner", targetBrand?: typeof contextBrand) => {
    if (next === "brand_owner" && targetBrand) {
      const updated = setRegisteredBrandIdentity({
        id: targetBrand.id,
        name: targetBrand.name,
        slug: targetBrand.slug,
        category: targetBrand.category || "Consumer Brand",
        country: targetBrand.country || "GLOBAL",
        website: targetBrand.website || "",
        trust_score: Number(targetBrand.trust_score) || 80,
        verified: Boolean(targetBrand.verified),
        verificationStatus: "sandbox_preview",
      });
      setRegisteredBrandState(updated);
    }
    setPersona(next);
    const label = targetBrand?.name || registeredBrand.name;
    toast.info(
      next === "brand_owner"
        ? `Developer POV: Viewing as Brand (${label})`
        : "Developer POV: Viewing as Personal User (Consumer)",
    );
    onAction?.();
  };

  const togglePov = () => {
    if (isBrandPov) {
      applyPersona("consumer");
    } else {
      applyPersona("brand_owner", contextBrand);
    }
  };

  const handleApplyCustomBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customBrandInput.trim();
    if (!cleaned) return;
    const updated = setRegisteredBrandIdentity({
      name: cleaned,
      verificationStatus: "sandbox_preview",
    });
    setRegisteredBrandState(updated);
    setCustomBrandInput("");
    setPersona("brand_owner");
    toast.success(`Developer POV: Viewing as Brand (${updated.name})`);
    onAction?.();
  };

  if (variant === "header") {
    return (
      <div
        className={cn(
          "hidden sm:inline-flex items-center rounded-lg border p-0.5 transition-colors shrink-0",
          isBrandPov
            ? "border-[#d6a928] bg-slate-950 text-[#f5d061]"
            : "border-emerald-600/45 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
          className,
        )}
      >
        <button
          type="button"
          role="switch"
          aria-checked={isBrandPov}
          aria-label={
            isBrandPov
              ? `Developer View Switch: Brand POV (${activeBrandLabel}). Click to switch to User POV.`
              : "Developer View Switch: User POV. Click to switch to Brand POV."
          }
          onClick={togglePov}
          title="Developer-Only Toggle: Switch between Personal User POV and Brand POV"
          className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-black cursor-pointer whitespace-nowrap"
        >
          <span
            aria-hidden="true"
            className={cn(
              "relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors",
              isBrandPov ? "bg-[#d6a928]" : "bg-emerald-600/80",
            )}
          >
            <span
              className={cn(
                "inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform",
                isBrandPov ? "translate-x-3" : "translate-x-0",
              )}
            />
          </span>
          {isBrandPov ? (
            <>
              <Building2 className="h-3 w-3 shrink-0 text-[#d6a928]" />
              <span className="max-w-[56px] xl:max-w-[100px] truncate">
                <span className="hidden xl:inline">DEV: </span>
                <span translate="no" className="notranslate">
                  {activeBrandLabel}
                </span>
              </span>
            </>
          ) : (
            <>
              <User className="h-3 w-3 shrink-0" />
              <span className="whitespace-nowrap">
                <span className="hidden xl:inline">DEV: </span>User
              </span>
            </>
          )}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Choose developer perspective or brand"
              title="Pick which Brand or View to preview"
              className={cn(
                "inline-flex h-5 w-5 items-center justify-center rounded-md transition-colors cursor-pointer",
                isBrandPov
                  ? "hover:bg-slate-800 text-[#f5d061]"
                  : "hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
              )}
            >
              <ChevronDown className="h-3 w-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 p-2">
            <DropdownMenuLabel className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-[#b88914] dark:text-[#f5d061]">
              <Eye className="h-3.5 w-3.5" />
              Developer Perspective Switcher
            </DropdownMenuLabel>
            <DropdownMenuGroup className="space-y-1">
              <DropdownMenuItem
                onClick={() => applyPersona("consumer")}
                className={cn(
                  "cursor-pointer gap-2 rounded-lg py-2 text-xs font-bold",
                  !isBrandPov && "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                )}
              >
                <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="flex-1">Personal User View (Consumer)</span>
                {!isBrandPov && <span className="text-[10px] font-black uppercase">Active</span>}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => applyPersona("brand_owner")}
                className={cn(
                  "cursor-pointer gap-2 rounded-lg py-2 text-xs font-bold",
                  isBrandPov && "bg-slate-950 text-[#f5d061]",
                )}
              >
                <Building2 className="h-4 w-4 text-[#d6a928]" />
                <span className="flex-1 truncate">
                  Brand View (<span translate="no" className="notranslate">{activeBrandLabel}</span>)
                </span>
                {isBrandPov && <span className="text-[10px] font-black uppercase">Active</span>}
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator className="my-1.5" />

            <DropdownMenuLabel className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Preview As Any Brand
            </DropdownMenuLabel>
            <div className="grid grid-cols-2 gap-1 px-1 pb-1.5">
              {QUICK_PREVIEW_BRANDS.map((preset) => {
                const selected =
                  isBrandPov &&
                  registeredBrand.slug.toLowerCase() === preset.slug.toLowerCase();
                return (
                  <button
                    key={preset.slug}
                    type="button"
                    onClick={() => applyPersona("brand_owner", preset)}
                    className={cn(
                      "truncate rounded-md border px-2 py-1 text-left text-[11px] font-bold transition cursor-pointer",
                      selected
                        ? "border-[#d6a928] bg-slate-950 text-[#f5d061]"
                        : "border-border bg-secondary/40 text-foreground hover:bg-secondary",
                    )}
                  >
                    <span translate="no" className="notranslate">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleApplyCustomBrand} className="flex items-center gap-1 px-1 pb-1">
              <input
                type="text"
                value={customBrandInput}
                onChange={(e) => setCustomBrandInput(e.target.value)}
                placeholder="Type any brand name..."
                className="h-7 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-[11px] outline-none focus:border-[#d6a928]"
              />
              <Button
                type="submit"
                size="sm"
                className="h-7 px-2 text-[10px] font-black bg-[#d6a928] text-slate-950 hover:bg-[#e5b935]"
              >
                Use
              </Button>
            </form>

            <DropdownMenuSeparator className="my-1.5" />

            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => {
                  navigate({ to: "/dashboard" });
                  onAction?.();
                }}
                className="cursor-pointer gap-2 py-1.5 text-xs font-semibold"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-[#d6a928]" />
                <span>{isBrandPov ? "Open Brand Command Suite" : "Open My Voter Hub"}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  navigate({ to: "/profile" });
                  onAction?.();
                }}
                className="cursor-pointer gap-2 py-1.5 text-xs font-semibold"
              >
                <User className="h-3.5 w-3.5 text-emerald-600" />
                <span>{isBrandPov ? "Open Brand Desk Profile" : "Open My Personal Profile"}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  navigate({ to: "/admin" });
                  onAction?.();
                }}
                className="cursor-pointer gap-2 py-1.5 text-xs font-semibold"
              >
                <Shield className="h-3.5 w-3.5 text-[#d6a928]" />
                <span>Admin Verification Portal</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  if (variant === "mobile") {
    return (
      <div
        className={cn(
          "rounded-xl border border-dashed border-[#d6a928]/70 bg-card p-2.5 space-y-2",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#b88914] dark:text-[#f5d061]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Developer POV Switch</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isBrandPov}
            aria-label="Toggle between Personal User view and Brand view"
            onClick={togglePov}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-black cursor-pointer",
              isBrandPov
                ? "border-[#d6a928] bg-slate-950 text-[#f5d061]"
                : "border-emerald-600/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
            )}
          >
            <span
              className={cn(
                "relative inline-flex h-3.5 w-6 items-center rounded-full p-0.5 transition-colors",
                isBrandPov ? "bg-[#d6a928]" : "bg-emerald-600",
              )}
            >
              <span
                className={cn(
                  "inline-block h-2.5 w-2.5 rounded-full bg-white transition-transform",
                  isBrandPov ? "translate-x-2.5" : "translate-x-0",
                )}
              />
            </span>
            <span>{isBrandPov ? "Brand" : "User"}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => applyPersona("consumer")}
            className={cn(
              "flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-black transition cursor-pointer",
              !isBrandPov
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground",
            )}
          >
            <Coins className="h-3.5 w-3.5 shrink-0" />
            <span>User View</span>
          </button>
          <button
            type="button"
            onClick={() => applyPersona("brand_owner")}
            className={cn(
              "flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-black transition cursor-pointer",
              isBrandPov
                ? "border-[#d6a928] bg-slate-950 text-[#f5d061]"
                : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground",
            )}
          >
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#d6a928]" />
            <span className="truncate">
              <span translate="no" className="notranslate">
                {activeBrandLabel}
              </span>
            </span>
          </button>
        </div>
      </div>
    );
  }

  // variant === "banner"
  return (
    <section
      aria-label="Developer view switcher"
      className={cn(
        "rounded-2xl border border-dashed border-[#d6a928]/80 bg-card p-3 sm:p-3.5 shadow-xs space-y-2.5",
        className,
      )}
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <button
            type="button"
            role="switch"
            aria-checked={isBrandPov}
            aria-label="Developer User vs Brand View Toggle Switch"
            onClick={togglePov}
            className={cn(
              "relative mt-0.5 sm:mt-0 inline-flex h-7 w-13 shrink-0 items-center rounded-full border p-0.5 transition-colors cursor-pointer",
              isBrandPov
                ? "border-[#d6a928] bg-slate-950"
                : "border-emerald-600/50 bg-emerald-600",
            )}
          >
            <span
              className={cn(
                "inline-flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-xs transition-transform",
                isBrandPov ? "translate-x-6" : "translate-x-0",
              )}
            >
              {isBrandPov ? (
                <Building2 className="h-3 w-3 text-slate-950" />
              ) : (
                <User className="h-3 w-3 text-emerald-700" />
              )}
            </span>
          </button>

          <div className="text-xs min-w-0">
            <p className="font-black uppercase tracking-wider text-[#b88914] dark:text-[#f5d061]">
              Developer Inspection Switch (Hidden from Users &amp; Brands)
            </p>
            <p className="text-muted-foreground">
              Currently inspecting as:{" "}
              <strong className="text-foreground">
                {isBrandPov ? (
                  <>
                    Brand Owner (<span translate="no" className="notranslate">{activeBrandLabel}</span>)
                  </>
                ) : (
                  "Personal User (Consumer)"
                )}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex flex-1 sm:flex-initial items-center gap-1 rounded-xl bg-secondary p-1">
            <button
              type="button"
              onClick={() => applyPersona("consumer")}
              className={cn(
                "flex min-h-[36px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition cursor-pointer whitespace-nowrap",
                !isBrandPov
                  ? "bg-[#d6a928] text-slate-950 shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Coins className="h-3.5 w-3.5" />
              User POV
            </button>
            <button
              type="button"
              onClick={() => applyPersona("brand_owner", contextBrand)}
              className={cn(
                "flex min-h-[36px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition cursor-pointer whitespace-nowrap",
                isBrandPov
                  ? "bg-slate-950 text-[#f5d061] shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Building2 className="h-3.5 w-3.5 text-[#d6a928]" />
              {contextBrand ? (
                <span>
                  Brand POV (<span translate="no" className="notranslate">{contextBrand.name}</span>)
                </span>
              ) : (
                <span>
                  Brand POV (<span translate="no" className="notranslate">{activeBrandLabel}</span>)
                </span>
              )}
            </button>
          </div>

          {contextBrand && !isContextBrandActive && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => applyPersona("brand_owner", contextBrand)}
              className="min-h-[36px] border-[#d6a928]/60 text-xs font-bold"
            >
              Preview as <span translate="no" className="notranslate ml-1">{contextBrand.name}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Quick Brand Selector Strip when inspecting Brand POV */}
      {isBrandPov && !contextBrand && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
          <span className="text-[11px] font-bold text-muted-foreground mr-1">
            Preview Brand:
          </span>
          {QUICK_PREVIEW_BRANDS.map((preset) => {
            const active = registeredBrand.slug.toLowerCase() === preset.slug.toLowerCase();
            return (
              <button
                key={preset.slug}
                type="button"
                onClick={() => applyPersona("brand_owner", preset)}
                className={cn(
                  "rounded-md border px-2 py-0.5 text-[11px] font-bold transition cursor-pointer",
                  active
                    ? "border-[#d6a928] bg-slate-950 text-[#f5d061]"
                    : "border-border bg-secondary/50 text-foreground hover:bg-secondary",
                )}
              >
                <span translate="no" className="notranslate">
                  {preset.name}
                </span>
              </button>
            );
          })}
          <form onSubmit={handleApplyCustomBrand} className="inline-flex items-center gap-1 ml-auto">
            <input
              type="text"
              value={customBrandInput}
              onChange={(e) => setCustomBrandInput(e.target.value)}
              placeholder="Other brand..."
              className="h-7 w-32 rounded-md border border-border bg-background px-2 text-[11px] outline-none focus:border-[#d6a928]"
            />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px] font-bold"
            >
              Switch
            </Button>
          </form>
        </div>
      )}
    </section>
  );
}
