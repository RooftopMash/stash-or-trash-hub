import { collection, doc, getDocs, limit, query, setDoc } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase";

export type RobotSector =
  | "Humanoid"
  | "Industrial"
  | "Logistics"
  | "Domestic"
  | "AgriTech"
  | "Medical";

export interface RegisteredRobotModel {
  id: string;
  modelName: string;
  manufacturer: string;
  manufacturerSlug: string;
  originCountry: string;
  sector: RobotSector;
  serialPrefix: string;
  autonomyTier: "Supervised L2" | "Conditional L3" | "Autonomous L4";
  safetyFirmwareVersion: string;
  safetyStatus: "Certified Active" | "Firmware Patch Advisories" | "Under Safety Review";
  deploymentCountEst: string;
  stashVotes: number;
  trashVotes: number;
  incidentNotes: string;
  registeredByUid?: string;
  updatedAt: string;
}

export const SEEDED_ROBOTICS_REGISTRY: RegisteredRobotModel[] = [
  {
    id: "robot-unitree-g1",
    modelName: "Unitree G1 Humanoid",
    manufacturer: "Unitree Robotics",
    manufacturerSlug: "unitree-robotics",
    originCountry: "CN",
    sector: "Humanoid",
    serialPrefix: "UT-G1-",
    autonomyTier: "Conditional L3",
    safetyFirmwareVersion: "v2.4.1-SAFE",
    safetyStatus: "Certified Active",
    deploymentCountEst: "3,400+ units",
    stashVotes: 318,
    trashVotes: 42,
    incidentNotes: "Compact research & light commercial humanoid with force-control joints and emergency E-stop loop.",
    updatedAt: "2026-11-18T10:00:00Z",
  },
  {
    id: "robot-figure-02",
    modelName: "Figure 02",
    manufacturer: "Figure AI",
    manufacturerSlug: "figure-ai",
    originCountry: "US",
    sector: "Humanoid",
    serialPrefix: "FIG-02-",
    autonomyTier: "Conditional L3",
    safetyFirmwareVersion: "Helix-2.8.0",
    safetyStatus: "Certified Active",
    deploymentCountEst: "1,200+ fleet",
    stashVotes: 412,
    trashVotes: 39,
    incidentNotes: "Automotive assembly line humanoid pilot verified with ISO 10218-2 safety zones.",
    updatedAt: "2026-11-19T12:00:00Z",
  },
  {
    id: "robot-boston-spot",
    modelName: "Spot Enterprise",
    manufacturer: "Boston Dynamics",
    manufacturerSlug: "boston-dynamics",
    originCountry: "US",
    sector: "Industrial",
    serialPrefix: "BD-SPOT-",
    autonomyTier: "Autonomous L4",
    safetyFirmwareVersion: "SpotOS 4.1.2",
    safetyStatus: "Certified Active",
    deploymentCountEst: "5,000+ units",
    stashVotes: 645,
    trashVotes: 51,
    incidentNotes: "Quadruped industrial & substation inspection robot. Widely audited for safe human-vicinity navigation.",
    updatedAt: "2026-11-20T09:00:00Z",
  },
  {
    id: "robot-tesla-optimus",
    modelName: "Optimus Gen 2",
    manufacturer: "Tesla Robotics",
    manufacturerSlug: "tesla",
    originCountry: "US",
    sector: "Humanoid",
    serialPrefix: "TSLA-OPT2-",
    autonomyTier: "Conditional L3",
    safetyFirmwareVersion: "FSD-Bot-2.2",
    safetyStatus: "Firmware Patch Advisories",
    deploymentCountEst: "2,100+ internal",
    stashVotes: 529,
    trashVotes: 164,
    incidentNotes: "Factory material-handling humanoid. Community tracks teleoperation transparency & actuator torque caps.",
    updatedAt: "2026-11-22T08:00:00Z",
  },
  {
    id: "robot-agility-digit",
    modelName: "Digit V4",
    manufacturer: "Agility Robotics",
    manufacturerSlug: "agility-robotics",
    originCountry: "US",
    sector: "Logistics",
    serialPrefix: "AGL-DIG4-",
    autonomyTier: "Autonomous L4",
    safetyFirmwareVersion: "ArcOS 3.7",
    safetyStatus: "Certified Active",
    deploymentCountEst: "1,650+ units",
    stashVotes: 294,
    trashVotes: 33,
    incidentNotes: "Bipedal tote-handling warehouse robot with cooperative human-corridor lidar braking.",
    updatedAt: "2026-11-15T14:00:00Z",
  },
  {
    id: "robot-1x-neo",
    modelName: "1X NEO Beta",
    manufacturer: "1X Technologies",
    manufacturerSlug: "1x-technologies",
    originCountry: "NO",
    sector: "Domestic",
    serialPrefix: "1X-NEO-",
    autonomyTier: "Supervised L2",
    safetyFirmwareVersion: "NeoHome-1.9",
    safetyStatus: "Under Safety Review",
    deploymentCountEst: "450+ home pilots",
    stashVotes: 238,
    trashVotes: 77,
    incidentNotes: "Soft-bodied domestic helper under privacy & camera-telemetry review prior to mass home rollout.",
    updatedAt: "2026-11-21T16:00:00Z",
  },
  {
    id: "robot-dji-agras-t50",
    modelName: "DJI Agras T50",
    manufacturer: "DJI",
    manufacturerSlug: "dji",
    originCountry: "CN",
    sector: "AgriTech",
    serialPrefix: "DJI-T50-",
    autonomyTier: "Autonomous L4",
    safetyFirmwareVersion: "AG-50.03.11",
    safetyStatus: "Certified Active",
    deploymentCountEst: "45,000+ units",
    stashVotes: 482,
    trashVotes: 58,
    incidentNotes: "Precision agricultural spraying drone deployed across Southern & East African commercial farms.",
    updatedAt: "2026-11-17T11:00:00Z",
  },
  {
    id: "robot-irobot-roomba-j9",
    modelName: "Roomba j9+ Autonomous",
    manufacturer: "iRobot",
    manufacturerSlug: "irobot",
    originCountry: "US",
    sector: "Domestic",
    serialPrefix: "IRBT-J9-",
    autonomyTier: "Autonomous L4",
    safetyFirmwareVersion: "iRobotOS 8.2",
    safetyStatus: "Certified Active",
    deploymentCountEst: "1,000,000+ homes",
    stashVotes: 365,
    trashVotes: 94,
    incidentNotes: "Domestic floor robot tracked on SOrT for indoor mapping privacy & spare-part repairability.",
    updatedAt: "2026-11-12T10:00:00Z",
  },
];

const ROBOTICS_STORAGE_KEY = "sot-robotics-registry-v1";
const ROBOT_VOTES_STORAGE_KEY = "sot-robotics-votes-v1";

export function readLocalRobots(): RegisteredRobotModel[] {
  if (typeof window === "undefined") return SEEDED_ROBOTICS_REGISTRY;
  try {
    const raw = window.localStorage.getItem(ROBOTICS_STORAGE_KEY);
    if (!raw) return SEEDED_ROBOTICS_REGISTRY;
    const custom = JSON.parse(raw) as RegisteredRobotModel[];
    if (!Array.isArray(custom)) return SEEDED_ROBOTICS_REGISTRY;
    const map = new Map<string, RegisteredRobotModel>();
    for (const r of SEEDED_ROBOTICS_REGISTRY) map.set(r.id, r);
    for (const r of custom) map.set(r.id, r);
    return Array.from(map.values());
  } catch {
    return SEEDED_ROBOTICS_REGISTRY;
  }
}

export function readRobotUserVotes(): Record<string, "stash" | "trash"> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ROBOT_VOTES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, "stash" | "trash">) : {};
  } catch {
    return {};
  }
}

export async function fetchRoboticsRegistry(): Promise<RegisteredRobotModel[]> {
  const local = readLocalRobots();
  try {
    const snap = await getDocs(query(collection(db, "robotics_registry"), limit(100)));
    if (snap.empty) return local;
    const map = new Map<string, RegisteredRobotModel>();
    for (const r of local) map.set(r.id, r);
    for (const d of snap.docs) {
      map.set(d.id, { id: d.id, ...d.data() } as RegisteredRobotModel);
    }
    return Array.from(map.values());
  } catch {
    return local;
  }
}

export async function registerRobotUnitOrModel(input: {
  modelName: string;
  manufacturer: string;
  originCountry: string;
  sector: RobotSector;
  serialPrefix: string;
  autonomyTier: RegisteredRobotModel["autonomyTier"];
  safetyFirmwareVersion: string;
  incidentNotes: string;
  uid?: string | null;
}): Promise<RegisteredRobotModel> {
  const slug = input.manufacturer
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const modelSlug = input.modelName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const id = `robot-${modelSlug}-${Date.now().toString(36)}`;
  const record: RegisteredRobotModel = {
    id,
    modelName: input.modelName.trim(),
    manufacturer: input.manufacturer.trim(),
    manufacturerSlug: slug || "robotics-oem",
    originCountry: input.originCountry.trim().toUpperCase().slice(0, 2) || "ZA",
    sector: input.sector,
    serialPrefix: input.serialPrefix.trim().toUpperCase(),
    autonomyTier: input.autonomyTier,
    safetyFirmwareVersion: input.safetyFirmwareVersion.trim() || "v1.0.0",
    safetyStatus: "Certified Active",
    deploymentCountEst: "New Registry Filing",
    stashVotes: 1,
    trashVotes: 0,
    incidentNotes: input.incidentNotes.trim() || "Registered via SOrT Global Robotics Registry.",
    ...(input.uid ? { registeredByUid: input.uid } : {}),
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    const current = readLocalRobots();
    const updated = [record, ...current];
    try {
      window.localStorage.setItem(ROBOTICS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      /* ignore */
    }
  }

  if (input.uid) {
    const docPath = `robotics_registry/${id}`;
    try {
      await setDoc(doc(db, "robotics_registry", id), record);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    }
  }

  return record;
}

export function voteOnRobotModel(robotId: string, verdict: "stash" | "trash"): void {
  if (typeof window === "undefined") return;
  const votes = readRobotUserVotes();
  const prev = votes[robotId];
  if (prev === verdict) return;

  votes[robotId] = verdict;
  const robots = readLocalRobots().map((r) => {
    if (r.id !== robotId) return r;
    const stashVotes =
      verdict === "stash"
        ? r.stashVotes + 1
        : prev === "stash"
          ? Math.max(0, r.stashVotes - 1)
          : r.stashVotes;
    const trashVotes =
      verdict === "trash"
        ? r.trashVotes + 1
        : prev === "trash"
          ? Math.max(0, r.trashVotes - 1)
          : r.trashVotes;
    return { ...r, stashVotes, trashVotes, updatedAt: new Date().toISOString() };
  });

  try {
    window.localStorage.setItem(ROBOT_VOTES_STORAGE_KEY, JSON.stringify(votes));
    window.localStorage.setItem(ROBOTICS_STORAGE_KEY, JSON.stringify(robots));
  } catch {
    /* ignore */
  }
}

export function lookupRobotBySerialPrefix(
  serial: string,
  robots: RegisteredRobotModel[],
): RegisteredRobotModel | null {
  const clean = serial.trim().toUpperCase();
  if (!clean) return null;
  return (
    robots.find(
      (r) =>
        clean.startsWith(r.serialPrefix.toUpperCase()) ||
        clean.includes(r.modelName.toUpperCase()),
    ) || null
  );
}
