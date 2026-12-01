import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  CheckCircle2,
  Coins,
  Cpu,
  Plus,
  Recycle,
  Scan,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { SeoHelmet } from "@/components/SeoHelmet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { countryFlag } from "@/lib/geo";
import {
  fetchRoboticsRegistry,
  lookupRobotBySerialPrefix,
  readRobotUserVotes,
  registerRobotUnitOrModel,
  voteOnRobotModel,
  type RegisteredRobotModel,
  type RobotSector,
} from "@/lib/robotics-registry";
import { playCoinSpinSound, playTrashSound } from "@/lib/verdict-sounds";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/robots")({
  ssr: false,
  component: RoboticsRegistryPage,
});

const SECTORS: Array<"All" | RobotSector> = [
  "All",
  "Humanoid",
  "Industrial",
  "Logistics",
  "Domestic",
  "AgriTech",
  "Medical",
];

function RoboticsRegistryPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: robots = [] } = useQuery({
    queryKey: ["robotics-registry"],
    queryFn: fetchRoboticsRegistry,
  });

  const [sector, setSector] = useState<"All" | RobotSector>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [serialLookup, setSerialLookup] = useState("");
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [userVotes, setUserVotes] = useState<Record<string, "stash" | "trash">>(() =>
    readRobotUserVotes(),
  );

  // Registration form fields
  const [modelName, setModelName] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [originCountry, setOriginCountry] = useState("ZA");
  const [formSector, setFormSector] = useState<RobotSector>("Humanoid");
  const [serialPrefix, setSerialPrefix] = useState("");
  const [autonomyTier, setAutonomyTier] =
    useState<RegisteredRobotModel["autonomyTier"]>("Conditional L3");
  const [firmwareVer, setFirmwareVer] = useState("v1.0.0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const serialMatch = useMemo(
    () => (serialLookup.trim() ? lookupRobotBySerialPrefix(serialLookup, robots) : null),
    [serialLookup, robots],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return robots.filter((r) => {
      const sectorOk = sector === "All" || r.sector === sector;
      const text = `${r.modelName} ${r.manufacturer} ${r.serialPrefix} ${r.sector} ${r.incidentNotes}`.toLowerCase();
      return sectorOk && (!q || text.includes(q));
    });
  }, [robots, sector, searchQuery]);

  const handleVote = (robot: RegisteredRobotModel, verdict: "stash" | "trash") => {
    voteOnRobotModel(robot.id, verdict);
    setUserVotes(readRobotUserVotes());
    void queryClient.invalidateQueries({ queryKey: ["robotics-registry"] });
    if (verdict === "stash") playCoinSpinSound();
    else playTrashSound();
    toast.success(
      `${verdict === "stash" ? "Stashed" : "Flagged"} ${robot.manufacturer} ${robot.modelName} safety standing.`,
    );
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelName.trim() || !manufacturer.trim() || !serialPrefix.trim()) {
      toast.error("Model name, manufacturer, and OEM serial prefix are required.");
      return;
    }
    setSaving(true);
    try {
      await registerRobotUnitOrModel({
        modelName,
        manufacturer,
        originCountry,
        sector: formSector,
        serialPrefix,
        autonomyTier,
        safetyFirmwareVersion: firmwareVer,
        incidentNotes: notes,
        uid: user?.id,
      });
      await queryClient.invalidateQueries({ queryKey: ["robotics-registry"] });
      setModelName("");
      setManufacturer("");
      setSerialPrefix("");
      setNotes("");
      setShowRegisterForm(false);
      toast.success("Registered robot model into the Global Robotics Registry!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not register unit.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-950 dark:bg-[#090d16] dark:text-slate-100 pb-16">
      <SeoHelmet
        title="Global Robotics Registry (Home Affairs for Machines) — SOrT"
        description="Verify commercial, humanoid, industrial, and domestic robots by OEM serial prefix, firmware safety status, and citizen Stash/Trash reliability scores."
        ogType="website"
      />
      <Header />

      <main className="mx-auto flex max-w-6xl flex-col gap-5 sm:gap-6 px-3 py-5 sm:px-4 sm:py-8">
        {/* Hero Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Bot className="h-4 w-4" />
                Department of Machine Registry · Global Autonomous Hardware Ledger
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-black text-foreground">
                Global Robotics &amp; Autonomous Systems Registry
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Public Home Affairs registry for manufactured commercial, humanoid, logistics, and domestic robots — indexing OEM serial prefixes, safety firmware status, and real-world human Stash/Trash reliability verdicts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button asChild variant="outline" size="sm" className="min-h-[40px] gap-1.5 text-xs font-bold">
                <Link to="/scan" search={{ mode: "qr_code" }}>
                  <Scan className="h-4 w-4 text-emerald-500" />
                  <span>Scan Robot QR / AR HUD</span>
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setShowRegisterForm((v) => !v)}
                className="min-h-[40px] gap-1.5 bg-[#d6a928] text-slate-950 font-black hover:bg-[#e5b935] text-xs"
              >
                <Plus className="h-4 w-4" />
                <span>{showRegisterForm ? "Close Filing" : "Register Robot / Serial"}</span>
              </Button>
            </div>
          </div>

          {/* OEM Serial Prefix Instant Lookup */}
          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr] border-t border-border pt-4">
            <label className="flex min-h-[44px] items-center gap-2 rounded-xl border border-input bg-background px-3">
              <Cpu className="h-4 w-4 text-[#d6a928] shrink-0" />
              <input
                type="text"
                value={serialLookup}
                onChange={(e) => setSerialLookup(e.target.value)}
                placeholder="Verify OEM Serial Prefix (e.g. UT-G1-8841, BD-SPOT-204, FIG-02-99)..."
                className="min-w-0 flex-1 bg-transparent font-mono text-xs sm:text-sm outline-none placeholder:text-muted-foreground"
              />
            </label>

            <label className="flex min-h-[44px] items-center gap-2 rounded-xl border border-input bg-background px-3">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by robot model, OEM manufacturer, or sector..."
                className="min-w-0 flex-1 bg-transparent text-xs sm:text-sm outline-none placeholder:text-muted-foreground"
              />
            </label>
          </div>

          {serialLookup.trim() && (
            <div
              className={cn(
                "mt-3 rounded-xl border p-3 text-xs",
                serialMatch
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200",
              )}
            >
              {serialMatch ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <CheckCircle2 className="mr-1.5 inline h-4 w-4" />
                    Serial prefix matched: <strong>{serialMatch.manufacturer} {serialMatch.modelName}</strong> ({serialMatch.serialPrefix} · {serialMatch.safetyFirmwareVersion} · {serialMatch.safetyStatus})
                  </span>
                  <span className="font-mono font-bold">
                    {Math.round(
                      (serialMatch.stashVotes /
                        Math.max(1, serialMatch.stashVotes + serialMatch.trashVotes)) *
                        100,
                    )}
                    % Citizen Trust
                  </span>
                </div>
              ) : (
                <span>
                  <ShieldAlert className="mr-1.5 inline h-4 w-4" />
                  Serial prefix &ldquo;{serialLookup.toUpperCase()}&rdquo; not yet matched in public OEM ledger — register it to flag grey-market or custom units.
                </span>
              )}
            </div>
          )}
        </section>

        {/* Register Robot Form */}
        {showRegisterForm && (
          <form
            onSubmit={handleRegister}
            className="rounded-2xl border border-[#d6a928]/50 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <h2 className="font-display text-lg font-black text-foreground">
              Register New Robot Model or Serialized Deployment Batch
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="Robot Model (e.g. Unitree G1)"
                className="h-10 text-xs"
              />
              <Input
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="OEM Manufacturer (e.g. Unitree Robotics)"
                className="h-10 text-xs"
              />
              <Input
                value={serialPrefix}
                onChange={(e) => setSerialPrefix(e.target.value)}
                placeholder="OEM Serial Prefix (e.g. UT-G1-)"
                className="h-10 font-mono text-xs"
              />
              <select
                value={formSector}
                onChange={(e) => setFormSector(e.target.value as RobotSector)}
                className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none"
              >
                {SECTORS.filter((s) => s !== "All").map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={autonomyTier}
                onChange={(e) =>
                  setAutonomyTier(e.target.value as RegisteredRobotModel["autonomyTier"])
                }
                className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none"
              >
                <option value="Supervised L2">Supervised L2</option>
                <option value="Conditional L3">Conditional L3</option>
                <option value="Autonomous L4">Autonomous L4</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={originCountry}
                  onChange={(e) => setOriginCountry(e.target.value)}
                  maxLength={2}
                  placeholder="ISO (ZA)"
                  className="h-10 font-mono text-xs"
                />
                <Input
                  value={firmwareVer}
                  onChange={(e) => setFirmwareVer(e.target.value)}
                  placeholder="Firmware v1.0"
                  className="h-10 font-mono text-xs"
                />
              </div>
            </div>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Safety audit summary, E-stop standard, or field reliability notes..."
              className="h-10 text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowRegisterForm(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#d6a928] text-slate-950 font-black hover:bg-[#e5b935] text-xs"
              >
                {saving ? "Filing..." : "Submit to Machine Registry"}
              </Button>
            </div>
          </form>
        )}

        {/* Sector Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {SECTORS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSector(s)}
              className={cn(
                "min-h-[36px] shrink-0 rounded-lg border px-3 py-1 text-xs font-bold transition cursor-pointer",
                sector === s
                  ? "border-slate-950 bg-slate-950 text-[#f5d061] dark:border-[#d6a928] dark:bg-[#d6a928] dark:text-slate-950"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Registry Grid */}
        <section className="grid gap-4 md:grid-cols-2">
          {filtered.map((robot) => {
            const total = robot.stashVotes + robot.trashVotes;
            const trustPct = Math.round((robot.stashVotes / Math.max(1, total)) * 100);
            const myVote = userVotes[robot.id];

            return (
              <div
                key={robot.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-muted-foreground">
                        {countryFlag(robot.originCountry)} {robot.manufacturer} · {robot.sector} · Prefix{" "}
                        <strong className="text-foreground">{robot.serialPrefix}</strong>
                      </p>
                      <h2 translate="no" className="notranslate mt-0.5 font-display text-lg font-black text-foreground">
                        {robot.modelName}
                      </h2>
                    </div>

                    <span
                      className={cn(
                        "rounded-lg px-2.5 py-1 font-mono text-xs font-black tabular-nums shrink-0",
                        trustPct >= 75
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                      )}
                    >
                      {trustPct}% Safe
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">{robot.incidentNotes}</p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-muted-foreground">
                    <span>Autonomy: <strong className="text-foreground">{robot.autonomyTier}</strong></span>
                    <span>·</span>
                    <span>Firmware: <strong className="text-foreground">{robot.safetyFirmwareVersion}</strong></span>
                    <span>·</span>
                    <span>Fleet: <strong className="text-foreground">{robot.deploymentCountEst}</strong></span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 text-[11px] font-bold",
                      robot.safetyStatus === "Certified Active"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400",
                    )}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{robot.safetyStatus}</span>
                  </span>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleVote(robot, "stash")}
                      className={cn(
                        "min-h-[36px] gap-1 px-3 text-xs font-black",
                        myVote === "stash"
                          ? "bg-[#d6a928] text-slate-950 ring-2 ring-[#d6a928]/40"
                          : "bg-[#d6a928]/90 text-slate-950 hover:bg-[#e5b935]",
                      )}
                    >
                      <Coins className="h-3.5 w-3.5" />
                      <span className="font-mono tabular-nums">{robot.stashVotes}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleVote(robot, "trash")}
                      className={cn(
                        "min-h-[36px] gap-1 px-3 text-xs font-black border-rose-500/40 text-rose-600 dark:text-rose-400",
                        myVote === "trash" && "bg-rose-600 text-white dark:text-white",
                      )}
                    >
                      <Recycle className="h-3.5 w-3.5" />
                      <span className="font-mono tabular-nums">{robot.trashVotes}</span>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
