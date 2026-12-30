// Deterministic Hardware Dependency Validator, Assembly Sequence Enforcer (Motherboard -> CPU -> Parts),
// Thermal Engine, 5-Tier Facility Rules, Tycoon Economy & Progressive AI Skill Training
import {
  AI_GENERATIONS,
  AISkillKey,
  BREAKER_UPGRADE_TIERS,
  BuilderMode,
  CatalogPart,
  getPart,
  SITE_BY_ID,
  SiteTierId,
} from './builderCatalog';
import { HardwareBuildPreset } from './electricData';

export interface GridPlacement {
  x: number;
  z: number;
  rot: 0 | 90 | 180 | 270;
}

export type MovableEntityKind = 'rig' | 'rack' | 'cooler' | 'furniture';

export interface RoomFurnitureItem {
  id: string;
  partId: string;
  name: string;
  gridPos: GridPlacement;
}

export interface RigBuild {
  id: string;
  name: string;
  chassisId: string;
  boardId: string | null;
  cpuId: string | null;
  cpuCoolerId: string | null;
  gpuIds: string[];
  ramIds: string[];
  storageIds: string[];
  psuIds: string[];
  fanIds: string[];
  powerConnected: boolean;
  networkConnected: boolean;
  poweredOn: boolean;
  lidOpen?: boolean;
  gridPos?: GridPlacement;
}

export interface RackBuild {
  id: string;
  name: string;
  rackPartId: 'monolith-r4-air' | 'monolith-r4-hydro';
  powerConnected: boolean;
  fiberConnected: boolean;
  coolantConnected: boolean;
  nodes: RigBuild[];
  gridPos?: GridPlacement;
}

export interface RoomCoolerUnit {
  id: string;
  partId: 'aerobox-fan' | 'aerocryo-30' | 'aerocyclone-wall';
  poweredOn: boolean;
  gridPos?: GridPlacement;
}

export interface BenchPartItem {
  uid: string;
  partId: string;
}

export interface AISkillScores {
  talk: number; // 0..100 (0 when locked)
  homework: number;
  code: number;
  reading: number;
  planning: number;
  ideas: number;
}

export interface BuilderWorldState {
  version: number;
  mode: BuilderMode;
  money: number;
  totalEarned: number;
  siteTier: SiteTierId;
  breakerLevel: number;
  networkSwitches: number;
  rigs: RigBuild[];
  racks: RackBuild[];
  roomCoolers: RoomCoolerUnit[];
  furniture?: RoomFurnitureItem[];
  benchParts: BenchPartItem[]; // Physical 3D parts sitting around the ESD workbench ready to pick & snap!
  inventory: Record<string, number>;
  aiGen: number;
  aiProgress: number;
  trainingActive: boolean;
  trainingBudgetCutPct: number;
  totalPromptsServed: number;
  elapsedSeconds: number;
}

export interface DependencyIssue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface AssemblySnapCheck {
  allowed: boolean;
  slotType:
    | 'board'
    | 'cpu'
    | 'cpu-cooler'
    | 'gpu'
    | 'ram'
    | 'storage'
    | 'psu'
    | 'fan'
    | null;
  reason?: string;
}

export interface RigEvaluation {
  rigId: string;
  rigName: string;
  isServerNode: boolean;
  isLiquidNode: boolean;
  totalRamGB: number;
  requiredRamGB: number;
  totalPsuWatts: number;
  drawWatts: number;
  heatWatts: number;
  coolingCapacityWatts: number;
  nominalTF: number;
  effectiveTF: number;
  chipTempC: number;
  thermalFactor: number;
  thermalStatus: 'offline' | 'optimal' | 'warm' | 'throttling' | 'overheating';
  canBoot: boolean;
  issues: DependencyIssue[];
}

export interface RackEvaluation {
  rackId: string;
  rackName: string;
  isLiquid: boolean;
  nodeEvaluations: RigEvaluation[];
  totalDrawWatts: number;
  totalNominalTF: number;
  totalEffectiveTF: number;
  rackIssues: DependencyIssue[];
}

export interface FacilityEvaluation {
  rigEvaluations: RigEvaluation[];
  rackEvaluations: RackEvaluation[];
  allNodeEvaluations: RigEvaluation[];
  totalSiteWatts: number;
  sitePowerLimitWatts: number;
  breakerOverloaded: boolean;
  roomAmbientC: number;
  roomHeatLoadWatts: number;
  roomCoolingWatts: number;
  totalNominalTF: number;
  totalEffectiveTF: number;
  hottestChipC: number;
  overheatingCount: number;
  dependencyErrorCount: number;
  usedLanPorts: number;
  availableLanPorts: number;
  totalServerNodes: number;
  boxFanCount: number;
  cracCount: number;
  industrialFanCount: number;
  // Tycoon economy
  grossRevenuePerMin: number;
  powerBillPerMin: number;
  trainingCostPerMin: number;
  netIncomePerMin: number;
  // AI Metrics
  currentGenSpec: (typeof AI_GENERATIONS)[number];
  smarts: number;
  skills: AISkillScores;
  unlockedSkills: AISkillKey[];
  trainingEtaSeconds: number;
}

// Strict Physical Assembly Sequence Check for the 3D PC Parts Workbench!
// Step 1: Motherboard FIRST -> Step 2: CPU NEXT -> Step 3: CPU Cooler, RAM, GPU, Storage, PSU, Fans!
export function canSnapPartToRig(rig: RigBuild, part: CatalogPart): AssemblySnapCheck {
  const chassis = getPart(rig.chassisId);
  const board = getPart(rig.boardId);
  const isServerNode =
    chassis?.formFactor === 'server-air' || chassis?.formFactor === 'server-liquid';

  // 1. Motherboard
  if (part.category === 'boards') {
    if (rig.boardId) {
      return {
        allowed: false,
        slotType: 'board',
        reason: 'Motherboard sudah terpasang. Copot motherboard lama dulu.',
      };
    }
    if (chassis?.formFactor === 'pc-mini' && part.boardTarget !== 'pc-mini') {
      return {
        allowed: false,
        slotType: 'board',
        reason: `${part.name} terlalu besar untuk ${chassis.name} (pakai NexBoard M1).`,
      };
    }
    if (
      chassis?.formFactor === 'pc-mid' &&
      part.boardTarget !== 'pc-mini' &&
      part.boardTarget !== 'pc-mid'
    ) {
      return {
        allowed: false,
        slotType: 'board',
        reason: `${part.name} tidak muat di ${chassis.name}.`,
      };
    }
    if (chassis?.formFactor === 'open-frame' && part.boardTarget === 'server') {
      return {
        allowed: false,
        slotType: 'board',
        reason: 'Board server tidak cocok di rangka Vektor Frame-6.',
      };
    }
    if (isServerNode && part.boardTarget !== 'server') {
      return {
        allowed: false,
        slotType: 'board',
        reason: 'Server Monolith wajib memakai NexBoard DualServer.',
      };
    }
    return { allowed: true, slotType: 'board' };
  }

  // Enforce: Motherboard MUST be installed before CPU, RAM, GPU, or CPU Cooler!
  if (
    !rig.boardId &&
    (part.category === 'cpus' ||
      part.category === 'memory' ||
      part.category === 'graphics' ||
      (part.category === 'cooling' && part.coolingRole === 'cpu-cooler'))
  ) {
    return {
      allowed: false,
      slotType: null,
      reason: 'Urutan perakitan: Pasang Motherboard terlebih dahulu sebelum komponen lain!',
    };
  }

  // 2. CPU (must be installed before GPU/RAM/Cooler)
  if (part.category === 'cpus') {
    if (rig.cpuId) {
      return { allowed: false, slotType: 'cpu', reason: 'CPU sudah terpasang di soket.' };
    }
    if (isServerNode && part.cpuTarget !== 'server') {
      return { allowed: false, slotType: 'cpu', reason: 'Node server wajib CPU Auron Xeon-32.' };
    }
    if (!isServerNode && part.cpuTarget === 'server') {
      return { allowed: false, slotType: 'cpu', reason: 'CPU server tidak cocok di soket PC.' };
    }
    return { allowed: true, slotType: 'cpu' };
  }

  // Enforce: CPU MUST be installed before CPU Cooler, RAM, GPU!
  if (
    !rig.cpuId &&
    (part.category === 'memory' ||
      part.category === 'graphics' ||
      (part.category === 'cooling' && part.coolingRole === 'cpu-cooler'))
  ) {
    return {
      allowed: false,
      slotType: null,
      reason: 'Urutan perakitan: Pasang CPU ke soket motherboard dulu sebelum RAM/GPU/Cooler!',
    };
  }

  // 3. CPU Cooler
  if (part.category === 'cooling' && part.coolingRole === 'cpu-cooler') {
    if (isServerNode) {
      return {
        allowed: false,
        slotType: 'cpu-cooler',
        reason: 'Node server memakai aliran kipas/liquid internal, bukan tower cooler desktop.',
      };
    }
    if (rig.cpuCoolerId) {
      return { allowed: false, slotType: 'cpu-cooler', reason: 'CPU Cooler sudah terpasang.' };
    }
    return { allowed: true, slotType: 'cpu-cooler' };
  }

  // 4. RAM
  if (part.category === 'memory') {
    const maxRam = board?.boardRamSlots ?? 0;
    if (rig.ramIds.length >= maxRam) {
      return {
        allowed: false,
        slotType: 'ram',
        reason: `Slot RAM penuh (${rig.ramIds.length}/${maxRam}).`,
      };
    }
    if (isServerNode && !part.isEccServerRam) {
      return { allowed: false, slotType: 'ram', reason: 'Server wajib memakai memori ECC.' };
    }
    if (!isServerNode && part.isEccServerRam) {
      return { allowed: false, slotType: 'ram', reason: 'Memori ECC khusus server Monolith.' };
    }
    return { allowed: true, slotType: 'ram' };
  }

  // 5. GPU
  if (part.category === 'graphics') {
    const maxSlots = Math.min(board?.boardGpuSlots ?? 0, chassis?.maxGpuBays ?? 0);
    if (rig.gpuIds.length >= maxSlots) {
      return {
        allowed: false,
        slotType: 'gpu',
        reason: `Slot PCIe GPU penuh (${rig.gpuIds.length}/${maxSlots}).`,
      };
    }
    if (part.gpuTarget === 'server-air' && chassis?.id !== 'monolith-air-4u') {
      return {
        allowed: false,
        slotType: 'gpu',
        reason: `${part.name} khusus chassis Monolith Air-4U.`,
      };
    }
    if (part.gpuTarget === 'server-liquid' && chassis?.formFactor !== 'server-liquid') {
      return {
        allowed: false,
        slotType: 'gpu',
        reason: `${part.name} khusus node liquid Monolith Hydro.`,
      };
    }
    if (part.gpuTarget === 'hydro-8x' && chassis?.id !== 'monolith-hydro-8x') {
      return { allowed: false, slotType: 'gpu', reason: `${part.name} khusus Monolith Hydro-8X.` };
    }
    if (part.gpuTarget === 'hydro-8z' && chassis?.id !== 'monolith-hydro-8z') {
      return { allowed: false, slotType: 'gpu', reason: `${part.name} khusus Monolith Hydro-8Z.` };
    }
    if (part.gpuTarget === 'pc-or-open' && isServerNode) {
      return { allowed: false, slotType: 'gpu', reason: 'GPU desktop tidak cocok di node server.' };
    }
    return { allowed: true, slotType: 'gpu' };
  }

  // 6. Storage
  if (part.category === 'storage') {
    const maxDrives = chassis?.maxDriveBays ?? 1;
    if (rig.storageIds.length >= maxDrives) {
      return { allowed: false, slotType: 'storage', reason: `Drive bay penuh (${maxDrives}/${maxDrives}).` };
    }
    if (isServerNode && !part.isServerSled) {
      return { allowed: false, slotType: 'storage', reason: 'Server wajib VaultBay 4 TB HotSwap.' };
    }
    if (!isServerNode && part.isServerSled) {
      return { allowed: false, slotType: 'storage', reason: 'VaultBay HotSwap khusus server.' };
    }
    return { allowed: true, slotType: 'storage' };
  }

  // 7. PSU
  if (part.category === 'psus') {
    const maxPsu = chassis?.maxPsuBays ?? 1;
    if (rig.psuIds.length >= maxPsu) {
      return { allowed: false, slotType: 'psu', reason: `Slot PSU penuh (${maxPsu}/${maxPsu}).` };
    }
    if (isServerNode && !part.isServerPsu) {
      return { allowed: false, slotType: 'psu', reason: 'Server wajib PSU Hot-Swap VoltForge.' };
    }
    if (!isServerNode && part.isServerPsu) {
      return { allowed: false, slotType: 'psu', reason: 'PSU server tidak muat di casing PC.' };
    }
    return { allowed: true, slotType: 'psu' };
  }

  // 8. Case / Server Fans
  if (part.category === 'cooling' && (part.coolingRole === 'case-fan' || part.coolingRole === 'server-fan')) {
    const maxFans = chassis?.maxFanMounts ?? 0;
    if (maxFans === 0) {
      return { allowed: false, slotType: 'fan', reason: `${chassis?.name} tidak butuh kipas tambahan.` };
    }
    if (rig.fanIds.length >= maxFans) {
      return { allowed: false, slotType: 'fan', reason: `Dudukan kipas penuh (${maxFans}/${maxFans}).` };
    }
    if (isServerNode && part.coolingRole !== 'server-fan') {
      return { allowed: false, slotType: 'fan', reason: 'Node server wajib AeroChill Wall-80.' };
    }
    if (!isServerNode && part.coolingRole === 'server-fan') {
      return { allowed: false, slotType: 'fan', reason: 'AeroChill Wall-80 khusus server.' };
    }
    return { allowed: true, slotType: 'fan' };
  }

  return { allowed: false, slotType: null, reason: 'Komponen ini dipasang di ruangan, bukan di dalam casing.' };
}

export function applyPartSnapToRig(rig: RigBuild, part: CatalogPart): RigBuild {
  if (part.category === 'boards') return { ...rig, boardId: part.id };
  if (part.category === 'cpus') return { ...rig, cpuId: part.id };
  if (part.category === 'cooling' && part.coolingRole === 'cpu-cooler') {
    return { ...rig, cpuCoolerId: part.id };
  }
  if (part.category === 'cooling') return { ...rig, fanIds: [...rig.fanIds, part.id] };
  if (part.category === 'graphics') return { ...rig, gpuIds: [...rig.gpuIds, part.id] };
  if (part.category === 'memory') return { ...rig, ramIds: [...rig.ramIds, part.id] };
  if (part.category === 'storage') return { ...rig, storageIds: [...rig.storageIds, part.id] };
  if (part.category === 'psus') return { ...rig, psuIds: [...rig.psuIds, part.id] };
  return rig;
}

export function getAssemblyStepHint(rig: RigBuild): {
  stepNumber: number;
  label: string;
  done: boolean;
} {
  if (!rig.boardId) {
    return { stepNumber: 1, label: 'Langkah 1: Pasang Motherboard ke casing dulu', done: false };
  }
  if (!rig.cpuId) {
    return { stepNumber: 2, label: 'Langkah 2: Pasang CPU ke soket Motherboard', done: false };
  }
  const chassis = getPart(rig.chassisId);
  const isServer = chassis?.formFactor === 'server-air' || chassis?.formFactor === 'server-liquid';
  if (!isServer && !rig.cpuCoolerId) {
    return { stepNumber: 3, label: 'Langkah 3: Pasang CPU Cooler di atas CPU', done: false };
  }
  if (rig.ramIds.length === 0) {
    return { stepNumber: 4, label: 'Langkah 4: Pasang RAM, Storage, PSU & GPU', done: false };
  }
  if (rig.gpuIds.length === 0 || rig.psuIds.length === 0 || rig.storageIds.length === 0) {
    return { stepNumber: 4, label: 'Langkah 4: Lengkapi GPU, Storage & PSU', done: false };
  }
  return { stepNumber: 5, label: 'Rakitan lengkap! Nyalakan di tab Room', done: true };
}

export function createStarterTycoonState(): BuilderWorldState {
  return {
    version: 2,
    mode: 'tycoon',
    money: 560,
    totalEarned: 0,
    siteTier: 'home-room',
    breakerLevel: 0,
    networkSwitches: 0,
    rigs: [
      {
        id: 'rig-home-1',
        name: 'PC AI Pertama (Vektor Pro)',
        chassisId: 'vektor-pro-tower',
        boardId: 'nexboard-m1',
        cpuId: 'auron-core-4',
        cpuCoolerId: 'aerochill-tower',
        gpuIds: ['kinetix-spark-4'],
        ramIds: ['memcore-8'],
        storageIds: ['vault-250g'],
        psuIds: ['voltforge-300'],
        fanIds: ['aerochill-120'],
        powerConnected: true,
        networkConnected: true,
        poweredOn: true,
      },
    ],
    racks: [],
    roomCoolers: [{ id: 'cool-home-1', partId: 'aerobox-fan', poweredOn: true }],
    furniture: [
      {
        id: 'furn-home-desk-1',
        partId: 'furn-pc-desk',
        name: 'Meja Rakit Tech Desk',
        gridPos: { x: 2.5, z: -2.0, rot: 0 },
      },
      {
        id: 'furn-home-lamp-1',
        partId: 'furn-floor-lamp',
        name: 'Lampu Studio LED Tower',
        gridPos: { x: 3.5, z: -2.5, rot: 0 },
      },
    ],
    benchParts: [
      { uid: 'bench-init-1', partId: 'memcore-8' },
      { uid: 'bench-init-2', partId: 'aerochill-120' },
    ],
    inventory: {},
    aiGen: 1,
    aiProgress: 0.1,
    trainingActive: true,
    trainingBudgetCutPct: 25,
    totalPromptsServed: 0,
    elapsedSeconds: 0,
  };
}

export function createStarterSandboxState(): BuilderWorldState {
  return {
    version: 2,
    mode: 'sandbox',
    money: 999_999_999,
    totalEarned: 0,
    siteTier: 'desert-hall',
    breakerLevel: 4,
    networkSwitches: 4,
    rigs: [
      {
        id: 'sb-pro-1',
        name: 'Vektor Pro Dual-Nova',
        chassisId: 'vektor-pro-tower',
        boardId: 'nexboard-d2',
        cpuId: 'auron-core-4',
        cpuCoolerId: 'aerochill-tower',
        gpuIds: ['kinetix-nova-40', 'kinetix-nova-40'],
        ramIds: ['memcore-32', 'memcore-32'],
        storageIds: ['vault-4t'],
        psuIds: ['voltforge-1200'],
        fanIds: ['aerochill-140', 'aerochill-140', 'aerochill-140'],
        powerConnected: true,
        networkConnected: true,
        poweredOn: true,
      },
      {
        id: 'sb-frame-1',
        name: 'Vektor Frame-6 (6× Studio)',
        chassisId: 'vektor-frame-6',
        boardId: 'nexboard-hex-6',
        cpuId: 'auron-core-4',
        cpuCoolerId: 'aerochill-tower',
        gpuIds: Array(6).fill('kinetix-studio-110'),
        ramIds: ['memcore-64', 'memcore-64'],
        storageIds: ['vault-4t'],
        psuIds: ['voltforge-1600', 'voltforge-1600'],
        fanIds: [],
        powerConnected: true,
        networkConnected: true,
        poweredOn: true,
      },
    ],
    racks: Array.from({ length: 4 }, (_, i) => ({
      id: `sb-rack-${i + 1}`,
      name: `Monolith R4-Hydro #${i + 1}`,
      rackPartId: 'monolith-r4-hydro' as const,
      powerConnected: true,
      fiberConnected: true,
      coolantConnected: true,
      nodes: [
        {
          id: `sb-node-${i + 1}-a`,
          name: `Hydro-8Z #${i + 1}A`,
          chassisId: 'monolith-hydro-8z',
          boardId: 'nexboard-dualserver',
          cpuId: 'auron-xeon-32',
          cpuCoolerId: null,
          gpuIds: Array(8).fill('kinetix-zenith-6400'),
          ramIds: ['memcore-256-ecc', 'memcore-256-ecc'],
          storageIds: ['vault-bay-4t'],
          psuIds: ['voltforge-6000-srv'],
          fanIds: [],
          powerConnected: true,
          networkConnected: true,
          poweredOn: true,
          lidOpen: i === 0,
        },
        {
          id: `sb-node-${i + 1}-b`,
          name: `Hydro-8A #${i + 1}B`,
          chassisId: 'monolith-hydro-8a',
          boardId: 'nexboard-dualserver',
          cpuId: 'auron-xeon-32',
          cpuCoolerId: null,
          gpuIds: Array(8).fill('kinetix-cryo-1600'),
          ramIds: ['memcore-128-ecc', 'memcore-128-ecc'],
          storageIds: ['vault-bay-4t'],
          psuIds: ['voltforge-6000-srv'],
          fanIds: [],
          powerConnected: true,
          networkConnected: true,
          poweredOn: true,
        },
      ],
    })),
    roomCoolers: [
      { id: 'sb-crac-1', partId: 'aerocryo-30', poweredOn: true },
      { id: 'sb-fan-1', partId: 'aerocyclone-wall', poweredOn: true },
    ],
    furniture: [
      {
        id: 'sb-console-1',
        partId: 'furn-ai-console',
        name: 'Konsol Monitor AI NOC',
        gridPos: { x: 5.5, z: 5.5, rot: 180 },
      },
      {
        id: 'sb-shelf-1',
        partId: 'furn-storage-shelf',
        name: 'Rak Penyimpanan Parts',
        gridPos: { x: 8.5, z: -5.5, rot: 270 },
      },
      {
        id: 'sb-fridge-1',
        partId: 'furn-mini-fridge',
        name: 'Mini Fridge Teknisi',
        gridPos: { x: 8.5, z: 3.0, rot: 270 },
      },
    ],
    benchParts: [
      { uid: 'sb-bench-1', partId: 'nexboard-d2' },
      { uid: 'sb-bench-2', partId: 'auron-core-4' },
      { uid: 'sb-bench-3', partId: 'aerochill-tower' },
      { uid: 'sb-bench-4', partId: 'kinetix-nova-40' },
      { uid: 'sb-bench-5', partId: 'memcore-32' },
    ],
    inventory: {},
    aiGen: 9,
    aiProgress: 0.78,
    trainingActive: true,
    trainingBudgetCutPct: 25,
    totalPromptsServed: 0,
    elapsedSeconds: 0,
  };
}

export function createReadyBuiltNode(readyPartId: string, idx: number): RigBuild {
  const part = getPart(readyPartId);
  const spec = part?.readyBuiltSpec;
  if (!part || !spec) {
    throw new Error(`Invalid ready-built part: ${readyPartId}`);
  }
  return {
    id: `node-${readyPartId}-${Date.now()}-${idx}`,
    name: `${part.name.split(' Siap Pakai')[0]} #${idx + 1}`,
    chassisId: spec.chassisId,
    boardId: spec.boardId,
    cpuId: spec.cpuId,
    cpuCoolerId: null,
    gpuIds: Array(spec.gpuCount).fill(spec.gpuId),
    ramIds: Array(spec.ramCount).fill(spec.ramId),
    storageIds: [spec.storageId],
    psuIds: Array(spec.psuCount).fill(spec.psuId),
    fanIds: spec.fanId && spec.fanCount ? Array(spec.fanCount).fill(spec.fanId) : [],
    powerConnected: true,
    networkConnected: true,
    poweredOn: true,
    lidOpen: spec.chassisId === 'monolith-hydro-8z',
  };
}

export function validateAndEvaluateRig(
  rig: RigBuild,
  ambientC: number,
  options?: {
    parentRack?: RackBuild;
    breakerOverloaded?: boolean;
    lanPortShortage?: boolean;
  }
): RigEvaluation {
  const chassis = getPart(rig.chassisId);
  const board = getPart(rig.boardId);
  const cpu = getPart(rig.cpuId);
  const cpuCooler = getPart(rig.cpuCoolerId);
  const parentRack = options?.parentRack;

  const isServerNode =
    chassis?.formFactor === 'server-air' || chassis?.formFactor === 'server-liquid';
  const isLiquidNode = chassis?.formFactor === 'server-liquid';
  const issues: DependencyIssue[] = [];

  if (!chassis) {
    issues.push({ code: 'NO_CHASSIS', severity: 'error', message: 'Chassis tidak valid.' });
  }

  // 1. Board & Chassis Match
  if (!board) {
    issues.push({ code: 'NO_BOARD', severity: 'error', message: 'Motherboard belum terpasang.' });
  } else if (chassis) {
    if (chassis.formFactor === 'pc-mini' && board.boardTarget !== 'pc-mini') {
      issues.push({
        code: 'BOARD_MISMATCH',
        severity: 'error',
        message: `${board.name} terlalu besar untuk ${chassis.name} (pakai NexBoard M1).`,
      });
    } else if (
      chassis.formFactor === 'pc-mid' &&
      board.boardTarget !== 'pc-mini' &&
      board.boardTarget !== 'pc-mid'
    ) {
      issues.push({
        code: 'BOARD_MISMATCH',
        severity: 'error',
        message: `${board.name} tidak cocok di ${chassis.name}.`,
      });
    } else if (chassis.formFactor === 'open-frame' && board.boardTarget === 'server') {
      issues.push({
        code: 'BOARD_MISMATCH',
        severity: 'error',
        message: 'Board server tidak cocok di rangka Vektor Frame-6.',
      });
    } else if (isServerNode && board.boardTarget !== 'server') {
      issues.push({
        code: 'BOARD_MISMATCH',
        severity: 'error',
        message: `Chassis ${chassis.name} wajib memakai NexBoard DualServer.`,
      });
    }
  }

  // 2. CPU & Cooler
  if (!cpu) {
    issues.push({ code: 'NO_CPU', severity: 'error', message: 'CPU belum terpasang.' });
  } else if (isServerNode && cpu.cpuTarget !== 'server') {
    issues.push({
      code: 'CPU_MISMATCH',
      severity: 'error',
      message: `${cpu.name} bukan CPU server. Pasang Auron Xeon-32.`,
    });
  } else if (!isServerNode && cpu.cpuTarget === 'server') {
    issues.push({
      code: 'CPU_MISMATCH',
      severity: 'error',
      message: `${cpu.name} khusus motherboard server.`,
    });
  }

  if (!isServerNode && cpu && !cpuCooler) {
    issues.push({
      code: 'NO_CPU_COOLER',
      severity: 'error',
      message: 'CPU desktop wajib memakai AeroChill Tower CPU Cooler.',
    });
  }

  // 3. RAM
  let totalRamGB = 0;
  let ramWatts = 0;
  const maxRamSlots = board?.boardRamSlots ?? 0;
  if (rig.ramIds.length === 0) {
    issues.push({ code: 'NO_RAM', severity: 'error', message: 'RAM belum terpasang.' });
  }
  if (board && rig.ramIds.length > maxRamSlots) {
    issues.push({
      code: 'RAM_SLOTS',
      severity: 'error',
      message: `Slot RAM penuh (${rig.ramIds.length}/${maxRamSlots}).`,
    });
  }
  for (const rId of rig.ramIds) {
    const r = getPart(rId);
    if (!r) continue;
    totalRamGB += r.ramGB ?? 0;
    ramWatts += r.watts;
    if (isServerNode && !r.isEccServerRam) {
      issues.push({
        code: 'RAM_ECC_REQUIRED',
        severity: 'error',
        message: `Server ${chassis?.name} wajib memakai MemCore ECC.`,
      });
      break;
    }
    if (!isServerNode && r.isEccServerRam) {
      issues.push({
        code: 'RAM_NON_ECC_REQUIRED',
        severity: 'error',
        message: 'Memori ECC khusus node server Monolith.',
      });
      break;
    }
  }

  // 4. Storage
  let storageWatts = 0;
  if (rig.storageIds.length === 0) {
    issues.push({ code: 'NO_STORAGE', severity: 'error', message: 'Storage SSD belum terpasang.' });
  }
  if (chassis && rig.storageIds.length > (chassis.maxDriveBays ?? 1)) {
    issues.push({
      code: 'DRIVE_BAYS',
      severity: 'error',
      message: `Melebihi drive bay (${rig.storageIds.length}/${chassis.maxDriveBays}).`,
    });
  }
  for (const sId of rig.storageIds) {
    const s = getPart(sId);
    if (!s) continue;
    storageWatts += s.watts;
    if (isServerNode && !s.isServerSled) {
      issues.push({
        code: 'SERVER_SLED_REQUIRED',
        severity: 'error',
        message: 'Node server wajib memakai VaultBay 4 TB HotSwap.',
      });
      break;
    }
    if (!isServerNode && s.isServerSled) {
      issues.push({
        code: 'PC_DRIVE_REQUIRED',
        severity: 'error',
        message: 'VaultBay HotSwap khusus bay server.',
      });
      break;
    }
  }

  // 5. GPUs & Strict RAM Dependency
  let nominalTF = 0;
  let gpuWatts = 0;
  let requiredRamGB = 0;
  const maxGpuSlots = Math.min(board?.boardGpuSlots ?? 0, chassis?.maxGpuBays ?? 0);

  if (rig.gpuIds.length === 0) {
    issues.push({
      code: 'NO_GPU',
      severity: 'warning',
      message: 'Belum ada GPU terpasang (0 TF komputasi AI).',
    });
  }
  if (board && chassis && rig.gpuIds.length > maxGpuSlots) {
    issues.push({
      code: 'GPU_SLOTS',
      severity: 'error',
      message: `GPU melebihi slot (${rig.gpuIds.length}/${maxGpuSlots}).`,
    });
  }

  for (const gId of rig.gpuIds) {
    const g = getPart(gId);
    if (!g) continue;
    nominalTF += g.teraflops ?? 0;
    gpuWatts += g.watts;
    requiredRamGB = Math.max(requiredRamGB, g.minRamGB ?? 0);

    if (g.gpuTarget === 'server-air' && chassis?.id !== 'monolith-air-4u') {
      issues.push({
        code: 'GPU_TARGET',
        severity: 'error',
        message: `${g.name} khusus node udara Monolith Air-4U.`,
      });
    } else if (g.gpuTarget === 'server-liquid' && !isLiquidNode) {
      issues.push({
        code: 'GPU_TARGET',
        severity: 'error',
        message: `${g.name} wajib memakai node liquid Monolith Hydro.`,
      });
    } else if (g.gpuTarget === 'hydro-8x' && chassis?.id !== 'monolith-hydro-8x') {
      issues.push({
        code: 'GPU_TARGET',
        severity: 'error',
        message: `${g.name} eksklusif untuk Monolith Hydro-8X.`,
      });
    } else if (g.gpuTarget === 'hydro-8z' && chassis?.id !== 'monolith-hydro-8z') {
      issues.push({
        code: 'GPU_TARGET',
        severity: 'error',
        message: `${g.name} eksklusif untuk Monolith Hydro-8Z.`,
      });
    } else if (g.gpuTarget === 'pc-or-open' && isServerNode) {
      issues.push({
        code: 'GPU_TARGET',
        severity: 'error',
        message: `${g.name} khusus PC desktop / Vektor Frame-6.`,
      });
    }
  }

  if (requiredRamGB > 0 && totalRamGB < requiredRamGB) {
    issues.push({
      code: 'INSUFFICIENT_RAM',
      severity: 'error',
      message: `GPU butuh minimal ${requiredRamGB} GB RAM (terpasang ${totalRamGB} GB). Tambah MemCore RAM!`,
    });
  }

  // 6. Fans
  let fanWatts = 0;
  let fanCoolingW = 0;
  if (chassis && rig.fanIds.length > (chassis.maxFanMounts ?? 0)) {
    issues.push({
      code: 'FAN_MOUNTS',
      severity: 'error',
      message: `Kipas melebihi dudukan (${rig.fanIds.length}/${chassis.maxFanMounts}).`,
    });
  }
  for (const fId of rig.fanIds) {
    const f = getPart(fId);
    if (!f) continue;
    fanWatts += f.watts;
    fanCoolingW += f.coolingWatts ?? 0;
  }

  // 7. PSU
  let totalPsuWatts = 0;
  if (rig.psuIds.length === 0) {
    issues.push({ code: 'NO_PSU', severity: 'error', message: 'Power Supply (PSU) belum terpasang.' });
  }
  for (const pId of rig.psuIds) {
    const p = getPart(pId);
    if (!p) continue;
    totalPsuWatts += p.psuWatts ?? 0;
    if (isServerNode && !p.isServerPsu) {
      issues.push({
        code: 'PSU_SERVER_REQUIRED',
        severity: 'error',
        message: 'Server Monolith wajib PSU Hot-Swap VoltForge.',
      });
      break;
    }
    if (!isServerNode && p.isServerPsu) {
      issues.push({
        code: 'PSU_PC_REQUIRED',
        severity: 'error',
        message: 'PSU server hot-swap tidak muat di casing PC.',
      });
      break;
    }
  }

  const drawWatts =
    (board?.watts ?? 0) +
    (cpu?.watts ?? 0) +
    (cpuCooler?.watts ?? 0) +
    gpuWatts +
    ramWatts +
    storageWatts +
    fanWatts;

  if (totalPsuWatts > 0 && drawWatts > totalPsuWatts) {
    issues.push({
      code: 'PSU_UNDERPOWERED',
      severity: 'error',
      message: `Daya PSU kurang! Beban ${drawWatts} W > PSU ${totalPsuWatts} W.`,
    });
  }

  // 8. Wiring & Rack Dependencies
  if (!isServerNode) {
    if (!rig.powerConnected) {
      issues.push({
        code: 'NO_POWER_CABLE',
        severity: 'error',
        message: 'OptiLink Power Cord belum dicolok.',
      });
    }
    if (!rig.networkConnected) {
      issues.push({
        code: 'NO_NETWORK_CABLE',
        severity: 'error',
        message: 'OptiLink LAN belum dicolok ke jaringan.',
      });
    } else if (options?.lanPortShortage) {
      issues.push({
        code: 'NO_LAN_PORT',
        severity: 'error',
        message: 'Port LAN dinding penuh! Beli OptiLink NetSwitch 4-Port.',
      });
    }
  } else if (parentRack) {
    const rackPart = getPart(parentRack.rackPartId);
    if (chassis?.requiresRackType && parentRack.rackPartId !== chassis.requiresRackType) {
      issues.push({
        code: 'RACK_TYPE_MISMATCH',
        severity: 'error',
        message: `${chassis.name} wajib dipasang di rak ${
          chassis.requiresRackType === 'monolith-r4-hydro' ? 'Monolith R4-Hydro' : 'Monolith R4-Air'
        }.`,
      });
    }
    if (!parentRack.powerConnected) {
      issues.push({
        code: 'RACK_NO_POWER',
        severity: 'error',
        message: `Rak ${parentRack.name} belum tersambung 208V Rack Bus.`,
      });
    }
    if (!parentRack.fiberConnected) {
      issues.push({
        code: 'RACK_NO_FIBER',
        severity: 'error',
        message: `Rak ${parentRack.name} belum tersambung OptiLink Fiber Spine.`,
      });
    }
    if (rackPart?.isLiquidRack && !parentRack.coolantConnected) {
      issues.push({
        code: 'RACK_NO_COOLANT',
        severity: 'error',
        message: `Rak cair ${parentRack.name} belum tersambung HydroFlex Coolant Hose!`,
      });
    }
  }

  if (options?.breakerOverloaded) {
    issues.push({
      code: 'BREAKER_OVERLOAD',
      severity: 'error',
      message: 'Beban melebihi batas listrik lokasi! Upgrade panel breaker / pindah lokasi.',
    });
  }

  const hasErrors = issues.some((i) => i.severity === 'error');
  const canBoot = !hasErrors && rig.poweredOn;

  const rackCoolingBonus = parentRack
    ? parentRack.rackPartId === 'monolith-r4-hydro'
      ? parentRack.coolantConnected
        ? 7800
        : 220
      : 520
    : 0;

  const coolingCapacityWatts =
    (chassis?.chassisCoolingBonusW ?? 130) +
    (cpuCooler?.coolingWatts ?? 0) +
    fanCoolingW +
    (isLiquidNode ? (parentRack?.coolantConnected ? rackCoolingBonus : 220) : rackCoolingBonus);

  const heatWatts = canBoot ? drawWatts : 0;

  if (!canBoot) {
    return {
      rigId: rig.id,
      rigName: rig.name,
      isServerNode,
      isLiquidNode,
      totalRamGB,
      requiredRamGB,
      totalPsuWatts,
      drawWatts,
      heatWatts: 0,
      coolingCapacityWatts,
      nominalTF,
      effectiveTF: 0,
      chipTempC: Math.round(ambientC),
      thermalFactor: 0,
      thermalStatus: 'offline',
      canBoot: false,
      issues,
    };
  }

  const loadRatio = heatWatts / Math.max(120, coolingCapacityWatts);
  const chipTempC = Math.round(
    Math.min(112, ambientC + 16 + loadRatio * 42 + Math.max(0, loadRatio - 1) * 34)
  );

  let thermalFactor = 1.0;
  let thermalStatus: RigEvaluation['thermalStatus'] = 'optimal';

  if (chipTempC >= 95) {
    thermalStatus = 'overheating';
    thermalFactor = 0.35;
    issues.push({
      code: 'OVERHEATING',
      severity: 'warning',
      message: `OVERHEAT ${chipTempC}°C! Performa turun ke 35%. Tambah kipas/AC ruangan!`,
    });
  } else if (chipTempC >= 83) {
    thermalStatus = 'throttling';
    thermalFactor = Math.max(0.55, 1 - (chipTempC - 82) * 0.035);
    issues.push({
      code: 'THERMAL_THROTTLE',
      severity: 'warning',
      message: `Thermal throttling ${chipTempC}°C (${Math.round(thermalFactor * 100)}%).`,
    });
  } else if (chipTempC >= 70) {
    thermalStatus = 'warm';
  }

  return {
    rigId: rig.id,
    rigName: rig.name,
    isServerNode,
    isLiquidNode,
    totalRamGB,
    requiredRamGB,
    totalPsuWatts,
    drawWatts,
    heatWatts,
    coolingCapacityWatts,
    nominalTF,
    effectiveTF: nominalTF * thermalFactor,
    chipTempC,
    thermalFactor,
    thermalStatus,
    canBoot: true,
    issues,
  };
}

export function evaluateFacility(state: BuilderWorldState): FacilityEvaluation {
  const site = SITE_BY_ID[state.siteTier] ?? SITE_BY_ID['home-room'];
  const breakerTier =
    BREAKER_UPGRADE_TIERS[Math.min(BREAKER_UPGRADE_TIERS.length - 1, state.breakerLevel)] ??
    BREAKER_UPGRADE_TIERS[0];
  const sitePowerLimitWatts = Math.round(site.basePowerLimitW * breakerTier.multiplier);

  let coolerPowerW = 0;
  let roomCoolingWatts =
    site.id === 'desert-hall'
      ? 260000
      : site.id === 'large-warehouse'
      ? 120000
      : site.id === 'small-warehouse'
      ? 10000
      : site.id === 'apartment-studio'
      ? 2800
      : 1100;
  let ambientDelta = 0;

  let boxFanCount = 0;
  let cracCount = 0;
  let industrialFanCount = 0;

  for (const unit of state.roomCoolers) {
    const part = getPart(unit.partId);
    if (part?.roomCoolerType === 'box-fan') boxFanCount += 1;
    if (part?.roomCoolerType === 'crac-30') cracCount += 1;
    if (part?.roomCoolerType === 'industrial-fan') industrialFanCount += 1;
    if (!unit.poweredOn || !part) continue;
    coolerPowerW += part.watts;
    roomCoolingWatts += part.coolingWatts ?? 0;
    ambientDelta += part.ambientTempDeltaC ?? 0;
  }

  // Clamp ambient cooling bonus so room stays realistic (>= 16°C)
  ambientDelta = Math.max(-12, ambientDelta);

  const switchWatts = state.networkSwitches * 15;
  let rawItWatts = switchWatts;
  let airHeatWatts = 0;

  for (const rig of state.rigs) {
    if (!rig.poweredOn) continue;
    const pre = validateAndEvaluateRig(rig, site.baseAmbientC);
    if (pre.canBoot) {
      rawItWatts += pre.drawWatts;
      airHeatWatts += pre.drawWatts;
    }
  }
  for (const rack of state.racks) {
    const rackPart = getPart(rack.rackPartId);
    if (rack.powerConnected) rawItWatts += rackPart?.watts ?? 0;
    for (const node of rack.nodes) {
      if (!node.poweredOn) continue;
      const pre = validateAndEvaluateRig(node, site.baseAmbientC, { parentRack: rack });
      if (pre.canBoot) {
        rawItWatts += pre.drawWatts;
        airHeatWatts +=
          pre.isLiquidNode && rack.coolantConnected ? pre.drawWatts * 0.14 : pre.drawWatts;
      }
    }
  }

  const roomHeatExcessRatio = Math.max(
    0,
    (airHeatWatts - roomCoolingWatts) / Math.max(900, roomCoolingWatts)
  );
  const roomAmbientC = Math.round(
    Math.max(16, Math.min(48, site.baseAmbientC + ambientDelta + roomHeatExcessRatio * 18))
  );

  const totalSiteWatts = Math.round(rawItWatts + coolerPowerW);
  const breakerOverloaded = state.mode === 'tycoon' && totalSiteWatts > sitePowerLimitWatts;

  const availableLanPorts = 1 + state.networkSwitches * 4;
  let usedLanPorts = 0;

  const rigEvaluations: RigEvaluation[] = state.rigs.map((rig) => {
    let lanShortage = false;
    if (rig.networkConnected) {
      usedLanPorts += 1;
      if (state.mode === 'tycoon' && usedLanPorts > availableLanPorts) {
        lanShortage = true;
      }
    }
    return validateAndEvaluateRig(rig, roomAmbientC, {
      breakerOverloaded,
      lanPortShortage: lanShortage,
    });
  });

  const rackEvaluations: RackEvaluation[] = state.racks.map((rack) => {
    const rackPart = getPart(rack.rackPartId);
    const isLiquid = Boolean(rackPart?.isLiquidRack);
    const rackIssues: DependencyIssue[] = [];
    if (!rack.powerConnected) {
      rackIssues.push({ code: 'RACK_POWER', severity: 'error', message: 'Belum dicolok 208V Rack Bus.' });
    }
    if (!rack.fiberConnected) {
      rackIssues.push({
        code: 'RACK_FIBER',
        severity: 'error',
        message: 'Belum tersambung OptiLink Fiber Spine.',
      });
    }
    if (isLiquid && !rack.coolantConnected) {
      rackIssues.push({
        code: 'RACK_COOLANT',
        severity: 'error',
        message: 'Belum tersambung HydroFlex Coolant Hose!',
      });
    }

    const nodeEvaluations = rack.nodes.map((node) =>
      validateAndEvaluateRig(node, roomAmbientC, {
        parentRack: rack,
        breakerOverloaded,
      })
    );

    const totalDrawWatts =
      (rack.powerConnected ? rackPart?.watts ?? 0 : 0) +
      nodeEvaluations.reduce((acc, n) => acc + (n.canBoot ? n.drawWatts : 0), 0);

    return {
      rackId: rack.id,
      rackName: rack.name,
      isLiquid,
      nodeEvaluations,
      totalDrawWatts,
      totalNominalTF: nodeEvaluations.reduce((acc, n) => acc + n.nominalTF, 0),
      totalEffectiveTF: nodeEvaluations.reduce((acc, n) => acc + n.effectiveTF, 0),
      rackIssues,
    };
  });

  const allNodeEvaluations = [
    ...rigEvaluations,
    ...rackEvaluations.flatMap((r) => r.nodeEvaluations),
  ];
  const totalServerNodes = state.racks.reduce((sum, rk) => sum + rk.nodes.length, 0);

  const totalNominalTF = allNodeEvaluations.reduce((acc, n) => acc + n.nominalTF, 0);
  const totalEffectiveTF = allNodeEvaluations.reduce((acc, n) => acc + n.effectiveTF, 0);
  const hottestChipC = allNodeEvaluations.reduce((max, n) => Math.max(max, n.chipTempC), roomAmbientC);
  const overheatingCount = allNodeEvaluations.filter(
    (n) => n.thermalStatus === 'overheating' || n.thermalStatus === 'throttling'
  ).length;
  const dependencyErrorCount =
    allNodeEvaluations.reduce(
      (acc, n) => acc + n.issues.filter((i) => i.severity === 'error').length,
      0
    ) +
    rackEvaluations.reduce((acc, r) => acc + r.rackIssues.length, 0);

  // Progressive Per-Model Skill Unlocking!
  const genIdx = Math.max(0, Math.min(AI_GENERATIONS.length - 1, state.aiGen - 1));
  const currentGenSpec = AI_GENERATIONS[genIdx];
  const prevTargetSmarts = genIdx > 0 ? AI_GENERATIONS[genIdx - 1].targetSmarts : 20;
  const smarts = Math.round(
    prevTargetSmarts + (currentGenSpec.targetSmarts - prevTargetSmarts) * Math.min(1, state.aiProgress)
  );

  // Skill unlocks strictly by model generation:
  // talk (Gen 1), homework (Gen 2), code (Gen 3), reading (Gen 4), planning (Gen 5), ideas (Gen 6)
  const skillUnlockGen: Record<AISkillKey, number> = {
    talk: 1,
    homework: 2,
    code: 3,
    reading: 4,
    planning: 5,
    ideas: 6,
  };

  const computeSkillScore = (key: AISkillKey): number => {
    const reqGen = skillUnlockGen[key];
    if (state.aiGen < reqGen) return 0; // LOCKED!
    const gensSinceUnlock = state.aiGen - reqGen + state.aiProgress;
    // Grows smoothly from 18% on first unlock up to 100% by Gen 9
    return Math.max(12, Math.min(100, Math.round(18 + (gensSinceUnlock / (10 - reqGen)) * 82)));
  };

  const skills: AISkillScores = {
    talk: computeSkillScore('talk'),
    homework: computeSkillScore('homework'),
    code: computeSkillScore('code'),
    reading: computeSkillScore('reading'),
    planning: computeSkillScore('planning'),
    ideas: computeSkillScore('ideas'),
  };

  // Economy & Training Budget Cut
  const grossRevenuePerMin = totalEffectiveTF * currentGenSpec.revenuePerTFPerMin;
  const powerBillPerMin = (totalSiteWatts / 1000) * 0.35;
  const isActuallyTraining =
    state.trainingActive &&
    totalEffectiveTF > 0 &&
    !(state.aiGen >= AI_GENERATIONS.length && state.aiProgress >= 1);

  const trainingCostPerMin = isActuallyTraining
    ? grossRevenuePerMin * (state.trainingBudgetCutPct / 100)
    : 0;
  const netIncomePerMin = grossRevenuePerMin - powerBillPerMin - trainingCostPerMin;

  const budgetSpeedMult = 0.65 + (state.trainingBudgetCutPct / 100) * 1.4;
  const effectiveTrainingTF = isActuallyTraining ? totalEffectiveTF * budgetSpeedMult : 0;
  const remainingWorkTFs = Math.max(0, (1 - state.aiProgress) * currentGenSpec.trainingWorkTFs);
  const trainingEtaSeconds =
    effectiveTrainingTF > 0 ? remainingWorkTFs / effectiveTrainingTF : Infinity;

  return {
    rigEvaluations,
    rackEvaluations,
    allNodeEvaluations,
    totalSiteWatts,
    sitePowerLimitWatts,
    breakerOverloaded,
    roomAmbientC,
    roomHeatLoadWatts: Math.round(airHeatWatts),
    roomCoolingWatts: Math.round(roomCoolingWatts),
    totalNominalTF,
    totalEffectiveTF,
    hottestChipC,
    overheatingCount,
    dependencyErrorCount,
    usedLanPorts,
    availableLanPorts,
    totalServerNodes,
    boxFanCount,
    cracCount,
    industrialFanCount,
    grossRevenuePerMin,
    powerBillPerMin,
    trainingCostPerMin,
    netIncomePerMin,
    currentGenSpec,
    smarts,
    skills,
    unlockedSkills: currentGenSpec.unlockedSkills,
    trainingEtaSeconds,
  };
}

export function tickBuilderSimulation(
  state: BuilderWorldState,
  deltaSeconds: number
): { nextState: BuilderWorldState; evaluation: FacilityEvaluation; promotedGen: number | null } {
  const dt = Math.max(0, Math.min(5, deltaSeconds));
  const evaluation = evaluateFacility(state);

  let money = state.money;
  let totalEarned = state.totalEarned;
  if (state.mode === 'tycoon') {
    const deltaMoney = (evaluation.netIncomePerMin / 60) * dt;
    money = Math.max(0, money + deltaMoney);
    if (deltaMoney > 0) totalEarned += deltaMoney;
  }

  let aiGen = state.aiGen;
  let aiProgress = state.aiProgress;
  let promotedGen: number | null = null;

  const isMaxed = aiGen >= AI_GENERATIONS.length && aiProgress >= 1;
  if (state.trainingActive && evaluation.totalEffectiveTF > 0 && !isMaxed) {
    const budgetSpeedMult = 0.65 + (state.trainingBudgetCutPct / 100) * 1.4;
    const workDone = evaluation.totalEffectiveTF * budgetSpeedMult * dt;
    const progressDelta = workDone / Math.max(1, evaluation.currentGenSpec.trainingWorkTFs);
    aiProgress += progressDelta;
    if (aiProgress >= 1) {
      if (aiGen < AI_GENERATIONS.length) {
        aiGen += 1;
        aiProgress = 0;
        promotedGen = aiGen;
      } else {
        aiProgress = 1;
      }
    }
  }

  const nextState: BuilderWorldState = {
    ...state,
    money,
    totalEarned,
    aiGen,
    aiProgress,
    totalPromptsServed: state.totalPromptsServed + Math.round(evaluation.totalEffectiveTF * 0.25 * dt),
    elapsedSeconds: state.elapsedSeconds + dt,
  };

  return { nextState, evaluation, promotedGen };
}

export function generateModelTerminalReply(
  gen: number,
  smarts: number,
  prompt: string,
  effectiveTF: number
): string {
  if (effectiveTF <= 0) {
    return '[OFFLINE] Belum ada rig/server aktif (> 0 TF). Rakit di meja PC Parts, lalu colok kabel & nyalakan di Room!';
  }
  const spec = AI_GENERATIONS[Math.max(0, Math.min(AI_GENERATIONS.length - 1, gen - 1))];
  const lower = prompt.toLowerCase();
  let base = spec.sampleAnswers.default;
  if (/kode|code|js|ts|python|bug|react|algo/.test(lower)) {
    base = spec.sampleAnswers.code;
  } else if (/panas|cool|suhu|air|listrik|fisika|gpu|server|watt|tugas|pr/.test(lower)) {
    base = spec.sampleAnswers.science;
  }
  const tokensPerSec = Math.max(4, Math.round(effectiveTF * 1.8));
  return `[${spec.name} · SMARTS ${smarts} · ${tokensPerSec} tok/s]\n${base}`;
}

export function exportBuilderToCoolingPreset(
  state: BuilderWorldState,
  evaluation: FacilityEvaluation,
  selectedEntityId?: string | null
): HardwareBuildPreset {
  const selectedRack = state.racks.find((r) => r.id === selectedEntityId);
  if (selectedRack) {
    const rackEval = evaluation.rackEvaluations.find((r) => r.rackId === selectedRack.id);
    const tdp = Math.max(1800, rackEval?.totalDrawWatts || 12000);
    const chipCount = Math.max(
      4,
      selectedRack.nodes.reduce((sum, n) => sum + n.gpuIds.length + (n.cpuId ? 1 : 0), 0)
    );
    return {
      id: `imported-sf-${selectedRack.id}-${tdp}`,
      name: `${selectedRack.name} (${(tdp / 1000).toFixed(1)} kW — Import Fitur 2)`,
      shortName: `${selectedRack.name} (${(tdp / 1000).toFixed(1)} kW)`,
      category: tdp >= 15000 ? 'datacenter' : 'server',
      source: 'imported-builder',
      tdpWatts: tdp,
      chipCount,
      chipLabel: `${selectedRack.nodes.length} Node · ${chipCount} Chip Utama (${selectedRack.rackPartId.toUpperCase()})`,
      rackUnits:
        selectedRack.rackPartId === 'monolith-r4-hydro'
          ? '42U Liquid Manifold Rack'
          : '42U Air Server Rack',
      recommendedCoolings:
        selectedRack.rackPartId === 'monolith-r4-hydro'
          ? ['direct-to-chip', 'two-phase-waterless', 'immersion-single']
          : ['air-server', 'direct-to-chip', 'evaporative-tower'],
      promptsPerSecondAtFullLoad: Math.max(10, Math.round((rackEval?.totalEffectiveTF ?? 50) * 0.4)),
      summary: `Ekspor dari SiliconForge 3D Builder (${state.mode === 'tycoon' ? 'Tycoon' : 'Sandbox'}).`,
    };
  }

  const selectedRig = state.rigs.find((r) => r.id === selectedEntityId) ?? state.rigs[0];
  if (selectedRig) {
    const rigEval = evaluation.rigEvaluations.find((r) => r.rigId === selectedRig.id);
    const tdp = Math.max(250, rigEval?.drawWatts || 650);
    const chipCount = Math.max(1, selectedRig.gpuIds.length + (selectedRig.cpuId ? 1 : 0));
    const isMultiGpu = selectedRig.gpuIds.length >= 3 || tdp > 1600;
    return {
      id: `imported-sf-${selectedRig.id}-${tdp}`,
      name: `${selectedRig.name} (${
        tdp >= 1000 ? `${(tdp / 1000).toFixed(2)} kW` : `${tdp} W`
      } — Import Fitur 2)`,
      shortName: `${selectedRig.name} (${tdp} W)`,
      category: isMultiGpu ? 'server' : 'pc',
      source: 'imported-builder',
      tdpWatts: tdp,
      chipCount,
      chipLabel: `${selectedRig.gpuIds.length}× GPU + CPU (${rigEval?.totalRamGB ?? 0} GB RAM)`,
      rackUnits:
        selectedRig.chassisId === 'vektor-frame-6' ? 'Open-Frame 6-GPU Rig' : 'Custom AI PC Tower',
      recommendedCoolings: isMultiGpu
        ? ['water-pc', 'direct-to-chip', 'immersion-single']
        : ['air-pc', 'water-pc', 'immersion-single'],
      promptsPerSecondAtFullLoad: Math.max(1, Math.round((rigEval?.effectiveTF ?? 4) * 0.6)),
      summary: `Ekspor rakitan dari Fitur 2 (${rigEval?.nominalTF ?? 0} TF, ${rigEval?.chipTempC ?? 45}°C).`,
    };
  }

  const totalTdp = Math.max(1000, evaluation.totalSiteWatts);
  return {
    id: `imported-facility-${state.siteTier}-${totalTdp}`,
    name: `Seluruh Fasilitas ${SITE_BY_ID[state.siteTier].name} (${(totalTdp / 1000).toFixed(1)} kW)`,
    shortName: `Fasilitas ${(totalTdp / 1000).toFixed(1)} kW`,
    category: totalTdp >= 15000 ? 'datacenter' : totalTdp >= 2000 ? 'server' : 'pc',
    source: 'imported-builder',
    tdpWatts: totalTdp,
    chipCount: Math.max(2, evaluation.allNodeEvaluations.length * 4),
    chipLabel: `${evaluation.allNodeEvaluations.length} Node Aktif · ${evaluation.totalEffectiveTF.toFixed(0)} TF`,
    rackUnits: SITE_BY_ID[state.siteTier].name,
    recommendedCoolings:
      totalTdp >= 15000
        ? ['direct-to-chip', 'evaporative-tower', 'two-phase-waterless']
        : ['water-pc', 'air-server', 'direct-to-chip'],
    promptsPerSecondAtFullLoad: Math.max(5, Math.round(evaluation.totalEffectiveTF * 0.45)),
    summary: 'Ekspor seluruh beban termal fasilitas SiliconForge.',
  };
}

// =========================================================================
// 3D ROOM GRID PLACEMENT, FOOTPRINTS & AABB COLLISION ENGINE
// =========================================================================

export interface SiteRoomDimensions {
  roomW: number;
  roomD: number;
  roomH: number;
  backZ: number;
  racksPerRow: number;
  rackRows: number;
  rigZBase: number;
  rigsPerRow: number;
}

/**
 * Single source of truth for 3D room dimensions shared by Builder3DViewport and placement validation.
 */
export function getSiteRoomDimensions(siteTier: SiteTierId, rackCount: number): SiteRoomDimensions {
  const racksPerRow = siteTier === 'desert-hall' ? 15 : siteTier === 'large-warehouse' ? 15 : 8;
  const rackRows = Math.max(1, Math.ceil(rackCount / racksPerRow));

  let roomW = 9.2;
  let roomD = 7.6;
  let roomH = 3.4;

  if (siteTier === 'apartment-studio') {
    roomW = 11.4;
    roomD = 8.6;
    roomH = 3.7;
  } else if (siteTier === 'small-warehouse') {
    roomW = 14.5;
    roomD = 11.5;
    roomH = 4.6;
  } else if (siteTier === 'large-warehouse') {
    roomW = Math.max(24, racksPerRow * 1.48 + 5);
    roomD = Math.max(18, 9 + rackRows * 3.1);
    roomH = 5.4;
  } else if (siteTier === 'desert-hall') {
    roomW = Math.max(26, racksPerRow * 1.52 + 6);
    roomD = Math.max(22, 10 + rackRows * 3.2);
    roomH = 6.2;
  }

  return {
    roomW,
    roomD,
    roomH,
    backZ: -roomD / 2,
    racksPerRow,
    rackRows,
    rigZBase: roomD / 2 - 2.65,
    rigsPerRow: Math.max(4, Math.floor((roomW - 3.2) / 1.65)),
  };
}

export function snapToGrid(val: number, step = 0.5): number {
  return Math.round(val / step) * step;
}

export function normalizeGridRot(rot: number): 0 | 90 | 180 | 270 {
  const r = (((Math.round(rot / 90) * 90) % 360) + 360) % 360;
  if (r === 90 || r === 180 || r === 270) return r;
  return 0;
}

export interface EntityFootprint {
  w: number;
  d: number;
  h: number;
  walkable: boolean;
}

export function getEntityFootprint(
  world: BuilderWorldState,
  entityId: string,
  kind: MovableEntityKind,
  rot: 0 | 90 | 180 | 270 = 0
): EntityFootprint {
  let baseW = 0.85;
  let baseD = 0.85;
  let h = 1.0;
  let walkable = false;

  if (kind === 'rig') {
    const rig = world.rigs.find((r) => r.id === entityId);
    if (rig?.chassisId === 'vektor-frame-6') {
      baseW = 1.1;
      baseD = 0.72;
      h = 0.85;
    } else {
      baseW = 0.62;
      baseD = 0.78;
      h = 0.85;
    }
  } else if (kind === 'rack') {
    baseW = 1.06;
    baseD = 1.15;
    h = 2.35;
  } else if (kind === 'cooler') {
    const unit = world.roomCoolers.find((u) => u.id === entityId);
    if (unit?.partId === 'aerocryo-30') {
      baseW = 1.15;
      baseD = 0.92;
      h = 2.2;
    } else if (unit?.partId === 'aerocyclone-wall') {
      baseW = 1.75;
      baseD = 0.35;
      h = 1.75;
      walkable = true; // Mounted high on back wall
    } else {
      baseW = 0.62;
      baseD = 0.32;
      h = 0.6;
    }
  } else if (kind === 'furniture') {
    const furn = (world.furniture ?? []).find((f) => f.id === entityId);
    const part = getPart(furn?.partId);
    if (part?.furnitureSpec) {
      baseW = part.furnitureSpec.width;
      baseD = part.furnitureSpec.depth;
      h = part.furnitureSpec.height;
      walkable = Boolean(part.furnitureSpec.walkable);
    }
  }

  const rotated = rot === 90 || rot === 270;
  return {
    w: rotated ? baseD : baseW,
    d: rotated ? baseW : baseD,
    h,
    walkable,
  };
}

/**
 * Compute live (x, z, rot) for any Rig, Rack, Room Cooler, or Furniture item,
 * using explicit custom gridPos when present or deterministic default room slot otherwise.
 */
export function getEntityEffectiveGridPos(
  world: BuilderWorldState,
  entityId: string,
  kind: MovableEntityKind
): GridPlacement {
  const dims = getSiteRoomDimensions(world.siteTier, world.racks.length);

  if (kind === 'rig') {
    const idx = world.rigs.findIndex((r) => r.id === entityId);
    const rig = world.rigs[idx];
    if (rig?.gridPos) return rig.gridPos;
    const safeIdx = Math.max(0, idx);
    const row = Math.floor(safeIdx / dims.rigsPerRow);
    const col = safeIdx % dims.rigsPerRow;
    const countInRow = Math.min(dims.rigsPerRow, world.rigs.length - row * dims.rigsPerRow);
    return {
      x: Number(((col - (countInRow - 1) / 2) * 1.65).toFixed(2)),
      z: Number((dims.rigZBase - row * 1.45).toFixed(2)),
      rot: 0,
    };
  }

  if (kind === 'rack') {
    const idx = world.racks.findIndex((r) => r.id === entityId);
    const rack = world.racks[idx];
    if (rack?.gridPos) return rack.gridPos;
    const safeIdx = Math.max(0, idx);
    const row = Math.floor(safeIdx / dims.racksPerRow);
    const col = safeIdx % dims.racksPerRow;
    const countInRow = Math.min(dims.racksPerRow, world.racks.length - row * dims.racksPerRow);
    const spacing = 1.38;
    return {
      x: Number(((col - (countInRow - 1) / 2) * spacing).toFixed(2)),
      z: Number((dims.backZ + 2.3 + row * 3.05).toFixed(2)),
      rot: 0,
    };
  }

  if (kind === 'cooler') {
    const unit = world.roomCoolers.find((u) => u.id === entityId);
    if (unit?.gridPos) return unit.gridPos;
    let floorIdx = 0;
    let wallIdx = 0;
    for (const u of world.roomCoolers) {
      if (u.id === entityId) {
        if (u.partId === 'aerocyclone-wall') {
          const xPos = Math.min(dims.roomW * 0.36, -dims.roomW * 0.34 + wallIdx * 3.1);
          return { x: Number(xPos.toFixed(2)), z: Number((dims.backZ + 0.24).toFixed(2)), rot: 0 };
        }
        if (u.partId === 'aerocryo-30') {
          const zPos = Math.min(dims.roomD / 2 - 1.5, dims.backZ + 2.2 + floorIdx * 1.65);
          return { x: Number((-dims.roomW / 2 + 0.9).toFixed(2)), z: Number(zPos.toFixed(2)), rot: 90 };
        }
        return {
          x: Number((-dims.roomW * 0.36).toFixed(2)),
          z: Number((dims.rigZBase - floorIdx * 0.85).toFixed(2)),
          rot: 90,
        };
      }
      if (u.partId === 'aerocyclone-wall') wallIdx++;
      else floorIdx++;
    }
    return { x: 0, z: 0, rot: 0 };
  }

  const furn = (world.furniture ?? []).find((f) => f.id === entityId);
  return furn?.gridPos ?? { x: 0, z: 0, rot: 0 };
}

export interface GridPlacementValidation {
  valid: boolean;
  reason?: string;
}

/**
 * Deterministic AABB & Room Wall Bounds validator for placing or moving any PC, Rack, Cooler, or Furniture.
 */
export function validateGridPlacement(
  world: BuilderWorldState,
  entityId: string,
  kind: MovableEntityKind,
  candidate: GridPlacement
): GridPlacementValidation {
  const dims = getSiteRoomDimensions(world.siteTier, world.racks.length);
  const fp = getEntityFootprint(world, entityId, kind, candidate.rot);
  const wallMargin = 0.28;

  const halfW = fp.w / 2;
  const halfD = fp.d / 2;
  const minX = -dims.roomW / 2 + wallMargin + halfW;
  const maxX = dims.roomW / 2 - wallMargin - halfW;
  const minZ = -dims.roomD / 2 + wallMargin + halfD;
  const maxZ = dims.roomD / 2 - wallMargin - halfD;

  if (candidate.x < minX - 0.01 || candidate.x > maxX + 0.01 || candidate.z < minZ - 0.01 || candidate.z > maxZ + 0.01) {
    return { valid: false, reason: 'Melewati batas dinding ruangan.' };
  }

  // Walkable floor mats (e.g. ESD mat) can sit beneath rigs/furniture without blocking
  if (fp.walkable) {
    return { valid: true };
  }

  const pad = 0.08;
  const overlaps = (ox: number, oz: number, ow: number, od: number) => {
    return (
      Math.abs(candidate.x - ox) < (fp.w + ow) / 2 - pad &&
      Math.abs(candidate.z - oz) < (fp.d + od) / 2 - pad
    );
  };

  for (const r of world.rigs) {
    if (kind === 'rig' && r.id === entityId) continue;
    const p = getEntityEffectiveGridPos(world, r.id, 'rig');
    const ofp = getEntityFootprint(world, r.id, 'rig', p.rot);
    if (overlaps(p.x, p.z, ofp.w, ofp.d)) {
      return { valid: false, reason: `Bertabrakan dengan ${r.name}.` };
    }
  }

  for (const rk of world.racks) {
    if (kind === 'rack' && rk.id === entityId) continue;
    const p = getEntityEffectiveGridPos(world, rk.id, 'rack');
    const ofp = getEntityFootprint(world, rk.id, 'rack', p.rot);
    if (overlaps(p.x, p.z, ofp.w, ofp.d)) {
      return { valid: false, reason: `Bertabrakan dengan ${rk.name}.` };
    }
  }

  for (const c of world.roomCoolers) {
    if (kind === 'cooler' && c.id === entityId) continue;
    if (c.partId === 'aerocyclone-wall') continue; // Mounted high on wall
    const p = getEntityEffectiveGridPos(world, c.id, 'cooler');
    const ofp = getEntityFootprint(world, c.id, 'cooler', p.rot);
    if (overlaps(p.x, p.z, ofp.w, ofp.d)) {
      return { valid: false, reason: 'Bertabrakan dengan pendingin ruangan.' };
    }
  }

  for (const f of world.furniture ?? []) {
    if (kind === 'furniture' && f.id === entityId) continue;
    const ofp = getEntityFootprint(world, f.id, 'furniture', f.gridPos.rot);
    if (ofp.walkable) continue;
    if (overlaps(f.gridPos.x, f.gridPos.z, ofp.w, ofp.d)) {
      return { valid: false, reason: `Bertabrakan dengan ${f.name}.` };
    }
  }

  return { valid: true };
}

/**
 * Find a free snapped floor spot inside the room when buying a new piece of furniture.
 */
export function findOpenFloorSpot(
  world: BuilderWorldState,
  partId: string
): GridPlacement {
  const dims = getSiteRoomDimensions(world.siteTier, world.racks.length);
  const tempId = '__spawn_probe__';
  const probeWorld: BuilderWorldState = {
    ...world,
    furniture: [
      ...(world.furniture ?? []),
      { id: tempId, partId, name: 'Probe', gridPos: { x: 0, z: 0, rot: 0 } },
    ],
  };

  for (let z = Math.floor(dims.roomD / 2 - 1.5); z >= Math.ceil(-dims.roomD / 2 + 1.5); z -= 0.5) {
    for (let x = Math.ceil(-dims.roomW / 2 + 1.5); x <= Math.floor(dims.roomW / 2 - 1.5); x += 0.5) {
      const cand: GridPlacement = { x, z, rot: 0 };
      if (validateGridPlacement(probeWorld, tempId, 'furniture', cand).valid) {
        return cand;
      }
    }
  }
  return { x: 0, z: 0, rot: 0 };
}

/**
 * Pure immutable update moving a Rig, Rack, Cooler, or Furniture item to a new snapped grid placement.
 */
export function moveEntityOnGrid(
  world: BuilderWorldState,
  entityId: string,
  kind: MovableEntityKind,
  nextPos: GridPlacement
): BuilderWorldState {
  const cleanPos: GridPlacement = {
    x: Number(snapToGrid(nextPos.x, 0.5).toFixed(2)),
    z: Number(snapToGrid(nextPos.z, 0.5).toFixed(2)),
    rot: normalizeGridRot(nextPos.rot),
  };

  if (kind === 'rig') {
    return {
      ...world,
      rigs: world.rigs.map((r) => (r.id === entityId ? { ...r, gridPos: cleanPos } : r)),
    };
  }
  if (kind === 'rack') {
    return {
      ...world,
      racks: world.racks.map((rk) => (rk.id === entityId ? { ...rk, gridPos: cleanPos } : rk)),
    };
  }
  if (kind === 'cooler') {
    return {
      ...world,
      roomCoolers: world.roomCoolers.map((u) =>
        u.id === entityId ? { ...u, gridPos: cleanPos } : u
      ),
    };
  }
  return {
    ...world,
    furniture: (world.furniture ?? []).map((f) =>
      f.id === entityId ? { ...f, gridPos: cleanPos } : f
    ),
  };
}

