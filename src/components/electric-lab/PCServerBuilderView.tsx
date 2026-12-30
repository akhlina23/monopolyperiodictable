import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Building2,
  Cable,
  CheckCircle2,
  Cloud,
  CloudOff,
  Cpu,
  DollarSign,
  Download,
  Fan,
  Flame,
  Gamepad2,
  Hand,
  HardDrive,
  Home,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Package,
  Pause,
  Play,
  Plus,
  Power,
  RotateCcw,
  RotateCw,
  Save,
  Send,
  Server,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import { Builder3DViewport } from './Builder3DViewport';
import { Workbench3DViewport } from './Workbench3DViewport';
import { EvolvingAIMascot } from './EvolvingAIMascot';
import {
  AI_GENERATIONS,
  AISkillKey,
  BREAKER_UPGRADE_TIERS,
  BuilderMode,
  CatalogPart,
  formatCountdown,
  formatMoney,
  formatTF,
  formatWatts,
  getPart,
  HARDWARE_CATALOG,
  isSiteAtLeast,
  SITE_BY_ID,
  SITE_TIERS,
  SiteTierId,
} from './builderCatalog';
import {
  CloudUserInfo,
  isCloudSaveAvailable,
  loadBuilderCloudSave,
  loadLocalBuilderSlot,
  saveBuilderCloudSave,
  saveLocalBuilderSlot,
  signInWithGoogleForCloudSave,
  signOutCloudSave,
  subscribeBuilderAuth,
} from './builderCloudSave';
import {
  applyPartSnapToRig,
  BuilderWorldState,
  canSnapPartToRig,
  createReadyBuiltNode,
  createStarterSandboxState,
  createStarterTycoonState,
  evaluateFacility,
  exportBuilderToCoolingPreset,
  findOpenFloorSpot,
  generateModelTerminalReply,
  getAssemblyStepHint,
  getEntityEffectiveGridPos,
  GridPlacement,
  MovableEntityKind,
  moveEntityOnGrid,
  normalizeGridRot,
  RackBuild,
  RigBuild,
  tickBuilderSimulation,
  validateGridPlacement,
} from './builderEngine';
import { HardwareBuildPreset } from './electricData';

export interface PCServerBuilderViewProps {
  onExportToCooling: (preset: HardwareBuildPreset) => void;
  onHeavy3DChange?: (active: boolean) => void;
}

type GameplaySubTab = 'room' | 'pc-parts';
type SidePanelTab = 'inspector' | 'shop' | 'ai';
type ShopFilter =
  | 'graphics'
  | 'cases-boards'
  | 'memory-storage'
  | 'power-cooling'
  | 'cables'
  | 'servers-racks'
  | 'furniture'
  | 'readyBuilt'
  | 'sites';

interface TerminalMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

const SKILL_BAR_META: Array<{
  key: AISkillKey;
  label: string;
  unlockGen: number;
  colorClass: string;
}> = [
  { key: 'talk', label: 'TALK', unlockGen: 1, colorClass: 'bg-sky-400' },
  { key: 'homework', label: 'HOMEWORK', unlockGen: 2, colorClass: 'bg-violet-400' },
  { key: 'code', label: 'CODE', unlockGen: 3, colorClass: 'bg-emerald-400' },
  { key: 'reading', label: 'READING', unlockGen: 4, colorClass: 'bg-orange-400' },
  { key: 'planning', label: 'PLANNING', unlockGen: 5, colorClass: 'bg-amber-400' },
  { key: 'ideas', label: 'IDEAS', unlockGen: 6, colorClass: 'bg-pink-400' },
];

function isInternalRigPart(part: CatalogPart): boolean {
  if (
    part.category === 'boards' ||
    part.category === 'cpus' ||
    part.category === 'memory' ||
    part.category === 'graphics' ||
    part.category === 'storage' ||
    part.category === 'psus'
  ) {
    return true;
  }
  if (
    part.category === 'cooling' &&
    (part.coolingRole === 'cpu-cooler' ||
      part.coolingRole === 'case-fan' ||
      part.coolingRole === 'server-fan')
  ) {
    return true;
  }
  return false;
}

export const PCServerBuilderView: React.FC<PCServerBuilderViewProps> = ({
  onExportToCooling,
  onHeavy3DChange,
}) => {
  // Dual independent save slots (Tycoon Game vs Sandbox)
  const [mode, setMode] = useState<BuilderMode>('tycoon');
  const [gameplayTab, setGameplayTab] = useState<GameplaySubTab>('room');
  const [tycoonWorld, setTycoonWorld] = useState<BuilderWorldState>(() =>
    loadLocalBuilderSlot('tycoon')
  );
  const [sandboxWorld, setSandboxWorld] = useState<BuilderWorldState>(() =>
    loadLocalBuilderSlot('sandbox')
  );

  const world = mode === 'tycoon' ? tycoonWorld : sandboxWorld;
  const setWorld = useCallback(
    (updater: (prev: BuilderWorldState) => BuilderWorldState) => {
      if (mode === 'tycoon') setTycoonWorld(updater);
      else setSandboxWorld(updater);
    },
    [mode]
  );

  const [sideTab, setSideTab] = useState<SidePanelTab>('inspector');
  const [shopFilter, setShopFilter] = useState<ShopFilter>('cases-boards');
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const initial = loadLocalBuilderSlot('tycoon');
    return initial.rigs[0]?.id ?? initial.racks[0]?.id ?? null;
  });
  const [selectedRackNodeId, setSelectedRackNodeId] = useState<string | null>(null);
  const [heldBenchUid, setHeldBenchUid] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'warn' | 'ok' } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [simPaused, setSimPaused] = useState(false);

  // Cloud Save State
  const cloudSupported = useMemo(() => isCloudSaveAvailable(), []);
  const [cloudUser, setCloudUser] = useState<CloudUserInfo | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [lastCloudSavedMs, setLastCloudSavedMs] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const dirtyCloudRef = useRef(false);
  const tycoonRef = useRef(tycoonWorld);
  const sandboxRef = useRef(sandboxWorld);
  tycoonRef.current = tycoonWorld;
  sandboxRef.current = sandboxWorld;

  // Ask the Model Terminal
  const [terminalInput, setTerminalInput] = useState('');
  const [terminalLog, setTerminalLog] = useState<TerminalMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: '[SILICONFORGE AI] Model 1 (Proto-1) baru bisa TALK. Latih hingga Model 2 (Homework), Model 3 (Code), dan seterusnya agar AI Anda belajar ilmu baru!',
    },
  ]);

  const showToast = useCallback((text: string, tone: 'info' | 'warn' | 'ok' = 'info') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const evaluation = useMemo(() => evaluateFacility(world), [world]);
  const currentSite = SITE_BY_ID[world.siteTier] ?? SITE_BY_ID['home-room'];

  // Keep valid selection across mode switches / deletions
  useEffect(() => {
    const existsInRigs = world.rigs.some((r) => r.id === selectedId);
    const existsInRacks = world.racks.some((r) => r.id === selectedId);
    const existsInCoolers = world.roomCoolers.some((c) => c.id === selectedId);
    const existsInFurniture = (world.furniture ?? []).some((f) => f.id === selectedId);
    if (!existsInRigs && !existsInRacks && !existsInCoolers && !existsInFurniture) {
      setSelectedId(world.rigs[0]?.id ?? world.racks[0]?.id ?? null);
      setSelectedRackNodeId(null);
    }
  }, [world.rigs, world.racks, world.roomCoolers, world.furniture, selectedId]);

  // Clear held part if no longer on bench
  useEffect(() => {
    if (heldBenchUid && !world.benchParts.some((b) => b.uid === heldBenchUid)) {
      setHeldBenchUid(null);
    }
  }, [world.benchParts, heldBenchUid]);

  // Live 1-second Simulation Tick
  useEffect(() => {
    if (simPaused) return;
    const timer = window.setInterval(() => {
      const applyTick = (prev: BuilderWorldState) => {
        const { nextState, promotedGen } = tickBuilderSimulation(prev, 1);
        if (promotedGen) {
          const genSpec = AI_GENERATIONS[promotedGen - 1];
          showToast(
            `EVOLUSI MODEL! AI naik ke Gen ${promotedGen} (${genSpec?.name}) — ${genSpec?.unlockNote}`,
            'ok'
          );
        }
        return nextState;
      };
      if (mode === 'tycoon') setTycoonWorld(applyTick);
      else setSandboxWorld(applyTick);
      dirtyCloudRef.current = true;
    }, 1000);
    return () => clearInterval(timer);
  }, [mode, simPaused, showToast]);

  // Auto-save to LocalStorage every 4 seconds
  useEffect(() => {
    const t = window.setInterval(() => {
      saveLocalBuilderSlot('tycoon', tycoonRef.current);
      saveLocalBuilderSlot('sandbox', sandboxRef.current);
    }, 4000);
    return () => clearInterval(t);
  }, []);

  // Subscribe to Firebase Auth & Auto-Load Cloud Save
  useEffect(() => {
    if (!cloudSupported) return;
    const unsub = subscribeBuilderAuth((user) => {
      setCloudUser(user);
      if (user) {
        setCloudBusy(true);
        setCloudError(null);
        loadBuilderCloudSave(user.uid)
          .then((payload) => {
            if (payload) {
              if (payload.tycoon) setTycoonWorld(payload.tycoon);
              if (payload.sandbox) setSandboxWorld(payload.sandbox);
              setLastCloudSavedMs(payload.savedAtMs);
              showToast('Cloud Save berhasil dimuat dari akun Google Anda.', 'ok');
            }
          })
          .catch(() => setCloudError('Gagal membaca Cloud Save (cek koneksi/izin).'))
          .finally(() => setCloudBusy(false));
      }
    });
    return unsub;
  }, [cloudSupported, showToast]);

  // Periodic Debounced Cloud Auto-Save (every 30s only when signed in & dirty)
  useEffect(() => {
    if (!cloudUser) return;
    const interval = window.setInterval(() => {
      if (!dirtyCloudRef.current) return;
      dirtyCloudRef.current = false;
      saveBuilderCloudSave(cloudUser.uid, cloudUser.displayName, {
        tycoon: tycoonRef.current,
        sandbox: sandboxRef.current,
      })
        .then((ts) => {
          setLastCloudSavedMs(ts);
          setCloudError(null);
        })
        .catch(() => {
          dirtyCloudRef.current = true;
        });
    }, 30000);
    return () => clearInterval(interval);
  }, [cloudUser]);

  const handleManualCloudSave = async () => {
    if (!cloudUser) return;
    setCloudBusy(true);
    setCloudError(null);
    try {
      saveLocalBuilderSlot('tycoon', tycoonRef.current);
      saveLocalBuilderSlot('sandbox', sandboxRef.current);
      const ts = await saveBuilderCloudSave(cloudUser.uid, cloudUser.displayName, {
        tycoon: tycoonRef.current,
        sandbox: sandboxRef.current,
      });
      dirtyCloudRef.current = false;
      setLastCloudSavedMs(ts);
      showToast('Progress Tycoon & Sandbox tersimpan ke Firebase Cloud!', 'ok');
    } catch {
      setCloudError('Gagal menyimpan ke Cloud.');
      showToast('Gagal menyimpan ke Cloud. Progress lokal tetap aman.', 'warn');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleManualCloudLoad = async () => {
    if (!cloudUser) return;
    setCloudBusy(true);
    setCloudError(null);
    try {
      const payload = await loadBuilderCloudSave(cloudUser.uid);
      if (!payload) showToast('Belum ada data Cloud Save di akun ini.', 'info');
      else {
        if (payload.tycoon) setTycoonWorld(payload.tycoon);
        if (payload.sandbox) setSandboxWorld(payload.sandbox);
        setLastCloudSavedMs(payload.savedAtMs);
        showToast('Data terbaru dipulihkan dari Cloud!', 'ok');
      }
    } catch {
      setCloudError('Gagal memuat Cloud Save.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setCloudBusy(true);
    setCloudError(null);
    try {
      const user = await signInWithGoogleForCloudSave();
      setCloudUser(user);
      showToast(`Masuk sebagai ${user.displayName}. Cloud Save aktif!`, 'ok');
    } catch {
      setCloudError('Login Google dibatalkan atau popup diblokir browser.');
      showToast('Login Google dibatalkan.', 'warn');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutCloudSave();
    setCloudUser(null);
    showToast('Keluar dari Cloud Save (progress lokal tetap tersimpan).', 'info');
  };

  // ==================== ENTITY SELECTION & TARGET RIG ====================

  const selectedRig = world.rigs.find((r) => r.id === selectedId) ?? null;
  const selectedRack = world.racks.find((r) => r.id === selectedId) ?? null;
  const selectedCooler = world.roomCoolers.find((c) => c.id === selectedId) ?? null;
  const selectedFurniture = (world.furniture ?? []).find((f) => f.id === selectedId) ?? null;
  const activeRackNode =
    selectedRack?.nodes.find((n) => n.id === selectedRackNodeId) ?? selectedRack?.nodes[0] ?? null;

  const targetRigForEdit: RigBuild | null = selectedRig ?? activeRackNode;

  const handleMoveEntity = useCallback(
    (id: string, kind: MovableEntityKind, nextPos: GridPlacement) => {
      const check = validateGridPlacement(world, id, kind, nextPos);
      if (!check.valid) {
        showToast(check.reason ?? 'Posisi tidak valid di grid ruangan.', 'warn');
        return;
      }
      dirtyCloudRef.current = true;
      setWorld((prev) => moveEntityOnGrid(prev, id, kind, nextPos));
      showToast(`Posisi dipindah ke (${nextPos.x.toFixed(1)}, ${nextPos.z.toFixed(1)} · ${nextPos.rot}°).`, 'ok');
    },
    [world, setWorld, showToast]
  );

  const handleRotateEntity = useCallback(
    (id: string, kind: MovableEntityKind) => {
      const cur = getEntityEffectiveGridPos(world, id, kind);
      const nextPos: GridPlacement = {
        x: cur.x,
        z: cur.z,
        rot: normalizeGridRot(cur.rot + 90),
      };
      const check = validateGridPlacement(world, id, kind, nextPos);
      if (!check.valid) {
        showToast(check.reason ?? 'Ruang tidak cukup untuk diputar di tempat ini.', 'warn');
        return;
      }
      dirtyCloudRef.current = true;
      setWorld((prev) => moveEntityOnGrid(prev, id, kind, nextPos));
    },
    [world, setWorld, showToast]
  );

  const handleDeleteFurniture = useCallback(
    (furnitureId: string) => {
      const item = (world.furniture ?? []).find((f) => f.id === furnitureId);
      if (!item) return;
      const refund = mode === 'tycoon' ? Math.round((getPart(item.partId)?.price ?? 0) * 0.7) : 0;
      dirtyCloudRef.current = true;
      setWorld((prev) => ({
        ...prev,
        money: prev.money + refund,
        furniture: (prev.furniture ?? []).filter((f) => f.id !== furnitureId),
      }));
      setSelectedId(world.rigs[0]?.id ?? world.racks[0]?.id ?? null);
      showToast(
        refund > 0
          ? `${item.name} dijual (+${formatMoney(refund)}).`
          : `${item.name} dihapus dari ruangan.`,
        'info'
      );
    },
    [world.furniture, world.rigs, world.racks, mode, setWorld, showToast]
  );

  const handleDeleteCooler = useCallback(
    (coolerId: string) => {
      const unit = world.roomCoolers.find((c) => c.id === coolerId);
      if (!unit) return;
      const part = getPart(unit.partId);
      const refund = mode === 'tycoon' ? Math.round((part?.price ?? 0) * 0.7) : 0;
      dirtyCloudRef.current = true;
      setWorld((prev) => ({
        ...prev,
        money: prev.money + refund,
        roomCoolers: prev.roomCoolers.filter((c) => c.id !== coolerId),
      }));
      setSelectedId(world.rigs[0]?.id ?? world.racks[0]?.id ?? null);
      showToast(
        refund > 0
          ? `${part?.name ?? 'Pendingin'} dijual (+${formatMoney(refund)}).`
          : `${part?.name ?? 'Pendingin'} dihapus dari ruangan.`,
        'info'
      );
    },
    [world.roomCoolers, world.rigs, world.racks, mode, setWorld, showToast]
  );

  const updateTargetRig = useCallback(
    (mutator: (rig: RigBuild) => RigBuild) => {
      dirtyCloudRef.current = true;
      setWorld((prev) => {
        if (selectedRig) {
          return {
            ...prev,
            rigs: prev.rigs.map((r) => (r.id === selectedRig.id ? mutator(r) : r)),
          };
        }
        if (selectedRack && activeRackNode) {
          return {
            ...prev,
            racks: prev.racks.map((rk) =>
              rk.id === selectedRack.id
                ? {
                    ...rk,
                    nodes: rk.nodes.map((n) => (n.id === activeRackNode.id ? mutator(n) : n)),
                  }
                : rk
            ),
          };
        }
        return prev;
      });
    },
    [selectedRig, selectedRack, activeRackNode, setWorld]
  );

  // ==================== WORKBENCH SNAP-TO-SOCKET ACTION ====================

  const handleSnapBenchPart = useCallback(
    (benchUid: string) => {
      if (!targetRigForEdit) {
        showToast('Pilih PC atau Node Server terlebih dahulu untuk dirakit.', 'warn');
        return;
      }
      const entry = world.benchParts.find((b) => b.uid === benchUid);
      const part = entry ? getPart(entry.partId) : undefined;
      if (!entry || !part) return;

      const check = canSnapPartToRig(targetRigForEdit, part);
      if (!check.allowed) {
        showToast(check.reason || 'Komponen belum bisa dipasang di urutan ini.', 'warn');
        return;
      }

      dirtyCloudRef.current = true;
      setWorld((prev) => {
        const nextBench = prev.benchParts.filter((b) => b.uid !== benchUid);
        if (selectedRig) {
          return {
            ...prev,
            benchParts: nextBench,
            rigs: prev.rigs.map((r) =>
              r.id === selectedRig.id ? applyPartSnapToRig(r, part) : r
            ),
          };
        }
        if (selectedRack && activeRackNode) {
          return {
            ...prev,
            benchParts: nextBench,
            racks: prev.racks.map((rk) =>
              rk.id === selectedRack.id
                ? {
                    ...rk,
                    nodes: rk.nodes.map((n) =>
                      n.id === activeRackNode.id ? applyPartSnapToRig(n, part) : n
                    ),
                  }
                : rk
            ),
          };
        }
        return prev;
      });
      setHeldBenchUid(null);
      showToast(`${part.name} berhasil ditempel ke ${targetRigForEdit.name}!`, 'ok');
    },
    [targetRigForEdit, world.benchParts, selectedRig, selectedRack, activeRackNode, setWorld, showToast]
  );

  const handleSellBenchPart = (benchUid: string) => {
    const entry = world.benchParts.find((b) => b.uid === benchUid);
    const part = entry ? getPart(entry.partId) : undefined;
    if (!entry || !part) return;
    const refund = world.mode === 'tycoon' ? Math.round(part.price * 0.7) : 0;
    dirtyCloudRef.current = true;
    setWorld((prev) => ({
      ...prev,
      money: prev.money + refund,
      benchParts: prev.benchParts.filter((b) => b.uid !== benchUid),
    }));
    if (heldBenchUid === benchUid) setHeldBenchUid(null);
    showToast(
      refund > 0 ? `${part.name} dijual dari meja (+${formatMoney(refund)}).` : `${part.name} dibuang dari meja.`,
      'info'
    );
  };

  // ==================== BUY / PLACE / FACILITY PROGRESSION RULES ====================

  const handleBuyPart = (part: CatalogPart, destination: 'bench' | 'auto' = 'bench') => {
    const isSandbox = world.mode === 'sandbox';
    const site = SITE_BY_ID[world.siteTier];

    // 1. Check AI Generation unlock & Site Tier unlock in Tycoon
    if (!isSandbox && part.unlockGen && world.aiGen < part.unlockGen) {
      showToast(`${part.name} terbuka di Model Gen ${part.unlockGen}. Latih AI dulu!`, 'warn');
      return;
    }
    if (!isSandbox && part.minSiteTier && !isSiteAtLeast(world.siteTier, part.minSiteTier)) {
      const reqSite = SITE_BY_ID[part.minSiteTier];
      showToast(`${part.name} baru terbuka di lokasi ${reqSite.name}!`, 'warn');
      return;
    }

    // 2. Spawning a new Case / Open Frame in Room
    if (part.category === 'cases') {
      if (!isSandbox && part.formFactor === 'open-frame' && !site.allowsOpenFrame) {
        showToast('Rangka terbuka Vektor Frame-6 baru terbuka di Apartemen Studio!', 'warn');
        return;
      }
      if (!isSandbox && world.rigs.length >= site.maxPcs) {
        showToast(`Slot PC di ${site.name} penuh (${world.rigs.length}/${site.maxPcs}).`, 'warn');
        return;
      }
      if (!isSandbox && world.money < part.price) {
        showToast(`Saldo kurang! Butuh ${formatMoney(part.price)}.`, 'warn');
        return;
      }
      const newRig: RigBuild = {
        id: `rig-${Date.now()}`,
        name: `${part.name} #${world.rigs.length + 1}`,
        chassisId: part.id,
        boardId: null,
        cpuId: null,
        cpuCoolerId: null,
        gpuIds: [],
        ramIds: [],
        storageIds: [],
        psuIds: [],
        fanIds: [],
        powerConnected: false,
        networkConnected: false,
        poweredOn: true,
      };
      dirtyCloudRef.current = true;
      setWorld((prev) => ({
        ...prev,
        money: isSandbox ? prev.money : prev.money - part.price,
        rigs: [...prev.rigs, newRig],
      }));
      setSelectedId(newRig.id);
      setGameplayTab('pc-parts');
      showToast(
        `${part.name} ditaruh di Meja Rakit! Urutan: pasang Motherboard → CPU → part lainnya.`,
        'ok'
      );
      return;
    }

    // 3. Spawning a Server Rack (Monolith R4-Air / R4-Hydro)
    if (part.category === 'racks') {
      if (!isSandbox) {
        if (!site.allowsAirServers && !site.allowsLiquidServers) {
          showToast('Rak server baru terbuka di Small Warehouse!', 'warn');
          return;
        }
        if (part.isLiquidRack && !site.allowsLiquidServers) {
          showToast(
            'Small Warehouse hanya mendukung Air Server! Liquid Cooling Server terbuka di Large Warehouse (maks 60 rak).',
            'warn'
          );
          return;
        }
        if (world.racks.length >= site.maxRacks) {
          showToast(
            `Batas rak di ${site.name} tercapai (${world.racks.length}/${site.maxRacks} rak). Upgrade lokasi!`,
            'warn'
          );
          return;
        }
        if (world.money < part.price) {
          showToast(`Saldo kurang! Butuh ${formatMoney(part.price)}.`, 'warn');
          return;
        }
      }
      const newRack: RackBuild = {
        id: `rack-${Date.now()}`,
        name: `${part.name.split(' (')[0]} #${world.racks.length + 1}`,
        rackPartId: part.id as 'monolith-r4-air' | 'monolith-r4-hydro',
        powerConnected: isSandbox,
        fiberConnected: isSandbox,
        coolantConnected: isSandbox && Boolean(part.isLiquidRack),
        nodes: [],
      };
      dirtyCloudRef.current = true;
      setWorld((prev) => ({
        ...prev,
        money: isSandbox ? prev.money : prev.money - part.price,
        racks: [...prev.racks, newRack],
      }));
      setSelectedId(newRack.id);
      setGameplayTab('room');
      showToast(`${part.name} dipasang di Room! Sambungkan kabel & masukkan hingga 4 node server.`, 'ok');
      return;
    }

    // 4. Adding DIY Server Node or Ready-Built Server Node into a Rack
    if (part.category === 'servers' || part.category === 'readyBuilt') {
      if (!isSandbox && evaluation.totalServerNodes >= site.maxServerNodes) {
        showToast(
          `Batas server di ${site.name} tercapai (${evaluation.totalServerNodes}/${site.maxServerNodes} server)!`,
          'warn'
        );
        return;
      }
      const targetRack =
        (selectedRack &&
        selectedRack.nodes.length < 4 &&
        (!part.requiresRackType || selectedRack.rackPartId === part.requiresRackType)
          ? selectedRack
          : world.racks.find(
              (rk) =>
                rk.nodes.length < 4 &&
                (!part.requiresRackType || rk.rackPartId === part.requiresRackType)
            )) ?? null;

      if (!targetRack) {
        const needed =
          part.requiresRackType === 'monolith-r4-hydro'
            ? 'Monolith R4-Hydro (Liquid)'
            : 'Monolith R4-Air (Air)';
        showToast(`Tidak ada slot kosong di rak ${needed}. Beli rak ${needed} dulu!`, 'warn');
        return;
      }
      if (!isSandbox && world.money < part.price) {
        showToast(`Saldo kurang! Butuh ${formatMoney(part.price)}.`, 'warn');
        return;
      }

      const newNode: RigBuild =
        part.category === 'readyBuilt'
          ? createReadyBuiltNode(part.id, targetRack.nodes.length)
          : {
              id: `node-${Date.now()}`,
              name: `${part.name} #${targetRack.nodes.length + 1}`,
              chassisId: part.id,
              boardId: null,
              cpuId: null,
              cpuCoolerId: null,
              gpuIds: [],
              ramIds: [],
              storageIds: [],
              psuIds: [],
              fanIds: [],
              powerConnected: true,
              networkConnected: true,
              poweredOn: true,
              lidOpen: part.id === 'monolith-hydro-8z',
            };

      dirtyCloudRef.current = true;
      setWorld((prev) => ({
        ...prev,
        money: isSandbox ? prev.money : prev.money - part.price,
        racks: prev.racks.map((rk) =>
          rk.id === targetRack.id ? { ...rk, nodes: [...rk.nodes, newNode] } : rk
        ),
      }));
      setSelectedId(targetRack.id);
      setSelectedRackNodeId(newNode.id);
      if (part.category === 'servers') {
        setGameplayTab('pc-parts');
        showToast(`${part.name} masuk ke ${targetRack.name} — buka Meja PC Parts untuk merakitnya!`, 'ok');
      } else {
        showToast(`${part.name} aktif di ${targetRack.name}!`, 'ok');
      }
      return;
    }

    // 5. Room Coolers (Strict per-tier limits: Home=Box Fan; Small Warehouse=max 4 CRAC; Large Warehouse+=Industrial Fans)
    if (part.coolingRole === 'room-cooler') {
      if (!isSandbox) {
        if (part.roomCoolerType === 'box-fan' && evaluation.boxFanCount >= site.maxBoxFans) {
          showToast(`Batas AeroBox Fan di ${site.name} penuh (${site.maxBoxFans}).`, 'warn');
          return;
        }
        if (part.roomCoolerType === 'crac-30') {
          if (site.maxCracUnits === 0) {
            showToast('AeroCryo 30 kW (CRAC AC) baru terbuka di Small Warehouse (maks 4 unit)!', 'warn');
            return;
          }
          if (evaluation.cracCount >= site.maxCracUnits) {
            showToast(
              `Batas AeroCryo 30 kW di ${site.name} tercapai (${evaluation.cracCount}/${site.maxCracUnits})!`,
              'warn'
            );
            return;
          }
        }
        if (part.roomCoolerType === 'industrial-fan') {
          if (!site.hasIndustrialWallFans) {
            showToast('Kipas dinding industri AeroCyclone baru terbuka di Large Warehouse!', 'warn');
            return;
          }
          if (evaluation.industrialFanCount >= site.maxIndustrialFans) {
            showToast(`Batas kipas industri penuh (${site.maxIndustrialFans}).`, 'warn');
            return;
          }
        }
        if (world.money < part.price) {
          showToast(`Saldo kurang! Butuh ${formatMoney(part.price)}.`, 'warn');
          return;
        }
      }
      dirtyCloudRef.current = true;
      setWorld((prev) => ({
        ...prev,
        money: isSandbox ? prev.money : prev.money - part.price,
        roomCoolers: [
          ...prev.roomCoolers,
          {
            id: `cool-${Date.now()}`,
            partId: part.id as 'aerobox-fan' | 'aerocryo-30' | 'aerocyclone-wall',
            poweredOn: true,
          },
        ],
      }));
      showToast(`${part.name} dipasang di Room! Suhu ruangan turun.`, 'ok');
      return;
    }

    // 6. Cables & Network Switches
    if (part.category === 'cables') {
      if (!isSandbox && world.money < part.price) {
        showToast(`Saldo kurang! Butuh ${formatMoney(part.price)}.`, 'warn');
        return;
      }
      if (part.cableRole === 'switch') {
        dirtyCloudRef.current = true;
        setWorld((prev) => ({
          ...prev,
          money: isSandbox ? prev.money : prev.money - part.price,
          networkSwitches: prev.networkSwitches + 1,
        }));
        showToast('OptiLink NetSwitch 4-Port terpasang (+4 port LAN)!', 'ok');
        return;
      }
      if (part.cableRole === 'power' && selectedRig) {
        dirtyCloudRef.current = true;
        setWorld((prev) => ({
          ...prev,
          money: isSandbox ? prev.money : prev.money - part.price,
          rigs: prev.rigs.map((r) => (r.id === selectedRig.id ? { ...r, powerConnected: true } : r)),
        }));
        showToast(`OptiLink Power Cord tersambung ke ${selectedRig.name}.`, 'ok');
        return;
      }
      if (part.cableRole === 'network' && selectedRig) {
        dirtyCloudRef.current = true;
        setWorld((prev) => ({
          ...prev,
          money: isSandbox ? prev.money : prev.money - part.price,
          rigs: prev.rigs.map((r) => (r.id === selectedRig.id ? { ...r, networkConnected: true } : r)),
        }));
        showToast(`OptiLink Cat6 LAN tersambung ke ${selectedRig.name}.`, 'ok');
        return;
      }
      if (selectedRack) {
        if (part.cableRole === 'rack-power') {
          dirtyCloudRef.current = true;
          setWorld((prev) => ({
            ...prev,
            money: isSandbox ? prev.money : prev.money - part.price,
            racks: prev.racks.map((rk) =>
              rk.id === selectedRack.id ? { ...rk, powerConnected: true } : rk
            ),
          }));
          showToast(`OptiLink 208V Rack Bus tersambung ke ${selectedRack.name}.`, 'ok');
          return;
        }
        if (part.cableRole === 'fiber') {
          dirtyCloudRef.current = true;
          setWorld((prev) => ({
            ...prev,
            money: isSandbox ? prev.money : prev.money - part.price,
            racks: prev.racks.map((rk) =>
              rk.id === selectedRack.id ? { ...rk, fiberConnected: true } : rk
            ),
          }));
          showToast(`OptiLink Fiber Spine tersambung ke ${selectedRack.name}!`, 'ok');
          return;
        }
        if (part.cableRole === 'coolant-hose') {
          if (selectedRack.rackPartId !== 'monolith-r4-hydro') {
            showToast('HydroFlex Coolant Hose hanya untuk rak liquid Monolith R4-Hydro.', 'warn');
            return;
          }
          dirtyCloudRef.current = true;
          setWorld((prev) => ({
            ...prev,
            money: isSandbox ? prev.money : prev.money - part.price,
            racks: prev.racks.map((rk) =>
              rk.id === selectedRack.id ? { ...rk, coolantConnected: true } : rk
            ),
          }));
          showToast(`HydroFlex Coolant Hose terhubung ke ${selectedRack.name}!`, 'ok');
          return;
        }
      }
      showToast('Pilih PC atau Rak Server dulu untuk menyambung kabel.', 'warn');
      return;
    }

    // 6b. Room Furniture -> Spawn on nearest open floor spot in the 3D room
    if (part.category === 'furniture') {
      if (!isSandbox && world.money < part.price) {
        showToast(`Saldo kurang! Butuh ${formatMoney(part.price)}.`, 'warn');
        return;
      }
      const existingCount = (world.furniture ?? []).length;
      if (existingCount >= 60) {
        showToast('Batas furnitur ruangan tercapai (maks 60 item).', 'warn');
        return;
      }
      const openPos = findOpenFloorSpot(world, part.id);
      const newId = `furn-${Date.now()}`;
      dirtyCloudRef.current = true;
      setWorld((prev) => ({
        ...prev,
        money: isSandbox ? prev.money : prev.money - part.price,
        furniture: [
          ...(prev.furniture ?? []),
          {
            id: newId,
            partId: part.id,
            name: `${part.name} #${(prev.furniture ?? []).length + 1}`,
            gridPos: openPos,
          },
        ],
      }));
      setSelectedId(newId);
      setSideTab('inspector');
      showToast(
        `${part.name} ditempatkan di ruangan! Gunakan Tata Ruang (M) atau Avatar WASD [E] untuk memindahkan.`,
        'ok'
      );
      return;
    }

    // 7. Internal PC/Server Components -> Buy onto the ESD Workbench Table (or direct snap if 'auto')
    if (isInternalRigPart(part)) {
      if (!isSandbox && world.money < part.price) {
        showToast(`Saldo kurang! Butuh ${formatMoney(part.price)}.`, 'warn');
        return;
      }
      if (destination === 'auto' && targetRigForEdit) {
        const check = canSnapPartToRig(targetRigForEdit, part);
        if (!check.allowed) {
          showToast(check.reason || 'Ikuti urutan: Motherboard → CPU → komponen lainnya.', 'warn');
          return;
        }
        dirtyCloudRef.current = true;
        setWorld((prev) => ({
          ...prev,
          money: isSandbox ? prev.money : prev.money - part.price,
          rigs: selectedRig
            ? prev.rigs.map((r) => (r.id === selectedRig.id ? applyPartSnapToRig(r, part) : r))
            : prev.rigs,
          racks:
            !selectedRig && selectedRack && activeRackNode
              ? prev.racks.map((rk) =>
                  rk.id === selectedRack.id
                    ? {
                        ...rk,
                        nodes: rk.nodes.map((n) =>
                          n.id === activeRackNode.id ? applyPartSnapToRig(n, part) : n
                        ),
                      }
                    : rk
                )
              : prev.racks,
        }));
        showToast(`${part.name} langsung terpasang di ${targetRigForEdit.name}!`, 'ok');
        return;
      }

      if (world.benchParts.length >= 24) {
        showToast('Meja rakit penuh (maks 24 part di meja). Pasang atau jual sebagian dulu!', 'warn');
        return;
      }
      const newUid = `bp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      dirtyCloudRef.current = true;
      setWorld((prev) => ({
        ...prev,
        money: isSandbox ? prev.money : prev.money - part.price,
        benchParts: [...prev.benchParts, { uid: newUid, partId: part.id }],
      }));
      setGameplayTab('pc-parts');
      setHeldBenchUid(newUid);
      showToast(
        `${part.name} ditaruh di Meja Rakit! Klik slot menyala di dalam casing untuk menempelkan.`,
        'ok'
      );
    }
  };

  // Bulk Liquid Rack Builder (for effortlessly scaling up to 60 racks in Large Warehouse / 120 in Desert Hall!)
  const handleBulkSpawnLiquidRacks = (count: number) => {
    const isSandbox = world.mode === 'sandbox';
    const site = SITE_BY_ID[world.siteTier];
    if (!isSandbox && !site.allowsLiquidServers) {
      showToast('Rak liquid massal baru tersedia di Large Warehouse / Desert Hall!', 'warn');
      return;
    }
    const maxRacksAllowed = isSandbox ? 120 : site.maxRacks;
    const roomLeft = Math.max(0, maxRacksAllowed - world.racks.length);
    const actualCount = Math.min(count, roomLeft);
    if (actualCount <= 0) {
      showToast(`Batas maksimum ${maxRacksAllowed} rak di ${site.name} sudah tercapai!`, 'warn');
      return;
    }

    const readyNodeId =
      world.siteTier === 'desert-hall' && (isSandbox || world.aiGen >= 8)
        ? 'ready-hydro-8z'
        : isSandbox || world.aiGen >= 6
        ? 'ready-hydro-8x'
        : 'ready-hydro-8a';

    const rackPrice = (getPart('monolith-r4-hydro')?.price ?? 38000) + 970; // rack + bus + fiber + hose
    const nodePrice = getPart(readyNodeId)?.price ?? 1_180_000;
    const totalCost = actualCount * (rackPrice + nodePrice * 4);

    if (!isSandbox && world.money < totalCost) {
      showToast(
        `Saldo kurang untuk ${actualCount} rak penuh (butuh ${formatMoney(totalCost)}).`,
        'warn'
      );
      return;
    }

    const baseIdx = world.racks.length;
    const newRacks: RackBuild[] = Array.from({ length: actualCount }, (_, i) => ({
      id: `rack-bulk-${Date.now()}-${i}`,
      name: `Monolith R4-Hydro #${baseIdx + i + 1}`,
      rackPartId: 'monolith-r4-hydro',
      powerConnected: true,
      fiberConnected: true,
      coolantConnected: true,
      nodes: Array.from({ length: 4 }, (__, nIdx) => createReadyBuiltNode(readyNodeId, nIdx)),
    }));

    dirtyCloudRef.current = true;
    setWorld((prev) => ({
      ...prev,
      money: isSandbox ? prev.money : prev.money - totalCost,
      racks: [...prev.racks, ...newRacks],
    }));
    setSelectedId(newRacks[0].id);
    setGameplayTab('room');
    showToast(
      `+${actualCount} Rak Monolith R4-Hydro (${actualCount * 4} node aktif + Fiber Spine) dipasang di Hall!`,
      'ok'
    );
  };

  // Uninstall part from rig: put back onto ESD workbench (or sell if bench full)
  const handleRemoveRigPart = (
    field: 'gpuIds' | 'ramIds' | 'storageIds' | 'psuIds' | 'fanIds' | 'boardId' | 'cpuId' | 'cpuCoolerId',
    index?: number,
    returnToBench = true
  ) => {
    if (!targetRigForEdit) return;
    let removedPartId: string | null = null;
    if (Array.isArray(targetRigForEdit[field]) && index !== undefined) {
      removedPartId = (targetRigForEdit[field] as string[])[index] ?? null;
    } else if (typeof targetRigForEdit[field] === 'string') {
      removedPartId = targetRigForEdit[field] as string;
    }
    const part = getPart(removedPartId);
    if (!part) return;

    const putOnBench = returnToBench && world.benchParts.length < 24;
    const refund = !putOnBench && world.mode === 'tycoon' ? Math.round(part.price * 0.7) : 0;

    updateTargetRig((r) => {
      if (field === 'boardId') return { ...r, boardId: null };
      if (field === 'cpuId') return { ...r, cpuId: null };
      if (field === 'cpuCoolerId') return { ...r, cpuCoolerId: null };
      const arr = [...(r[field] as string[])];
      if (index !== undefined) arr.splice(index, 1);
      return { ...r, [field]: arr };
    });

    if (putOnBench) {
      setWorld((prev) => ({
        ...prev,
        benchParts: [...prev.benchParts, { uid: `bp-${Date.now()}`, partId: part.id }],
      }));
      showToast(`${part.name} dicopot & ditaruh kembali di meja rakit.`, 'info');
    } else if (refund > 0) {
      setWorld((prev) => ({ ...prev, money: prev.money + refund }));
      showToast(`${part.name} dicopot & dijual (+${formatMoney(refund)}).`, 'info');
    }
  };

  const handleUpgradeSite = (tierId: SiteTierId) => {
    const spec = SITE_BY_ID[tierId];
    const isSandbox = world.mode === 'sandbox';
    if (!isSandbox && world.aiGen < spec.unlockGen) {
      showToast(`${spec.name} terbuka di Model AI Gen ${spec.unlockGen}.`, 'warn');
      return;
    }
    if (!isSandbox && world.money < spec.price) {
      showToast(`Saldo belum cukup (${formatMoney(spec.price)}).`, 'warn');
      return;
    }
    dirtyCloudRef.current = true;
    setWorld((prev) => ({
      ...prev,
      siteTier: tierId,
      money: isSandbox ? prev.money : prev.money - spec.price,
    }));
    setGameplayTab('room');
    showToast(`Lokasi ditingkatkan ke ${spec.name}!`, 'ok');
  };

  const handleUpgradeBreaker = (level: number) => {
    const tier = BREAKER_UPGRADE_TIERS[level];
    if (!tier) return;
    const isSandbox = world.mode === 'sandbox';
    if (!isSandbox && world.money < tier.price) {
      showToast(`Saldo kurang (${formatMoney(tier.price)}).`, 'warn');
      return;
    }
    dirtyCloudRef.current = true;
    setWorld((prev) => ({
      ...prev,
      breakerLevel: level,
      money: isSandbox ? prev.money : prev.money - tier.price,
    }));
    showToast(`Kelistrikan ditingkatkan: ${tier.label}!`, 'ok');
  };

  const handleDeleteSelectedEntity = () => {
    if (selectedRig) {
      dirtyCloudRef.current = true;
      setWorld((prev) => ({ ...prev, rigs: prev.rigs.filter((r) => r.id !== selectedRig.id) }));
      setSelectedId(null);
      showToast(`${selectedRig.name} dihapus dari ruangan.`, 'info');
    } else if (selectedRack) {
      dirtyCloudRef.current = true;
      setWorld((prev) => ({ ...prev, racks: prev.racks.filter((rk) => rk.id !== selectedRack.id) }));
      setSelectedId(null);
      showToast(`${selectedRack.name} dihapus dari ruangan.`, 'info');
    }
  };

  const handleResetSlot = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    setConfirmReset(false);
    const fresh = mode === 'tycoon' ? createStarterTycoonState() : createStarterSandboxState();
    dirtyCloudRef.current = true;
    setWorld(() => fresh);
    saveLocalBuilderSlot(mode, fresh);
    setSelectedId(fresh.rigs[0]?.id ?? null);
    setHeldBenchUid(null);
    showToast(`Slot ${mode === 'tycoon' ? 'AI Tycoon Game' : '3D Sandbox'} direset ke awal.`, 'info');
  };

  const handleSendTerminalPrompt = (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? terminalInput).trim();
    if (!prompt) return;
    const reply = generateModelTerminalReply(
      world.aiGen,
      evaluation.smarts,
      prompt,
      evaluation.totalEffectiveTF
    );
    setTerminalLog((prev) => [
      ...prev.slice(-10),
      { id: `u-${Date.now()}`, role: 'user', text: prompt },
      { id: `m-${Date.now() + 1}`, role: 'model', text: reply },
    ]);
    if (!overridePrompt) setTerminalInput('');
  };

  const handleExportCurrentToCooling = () => {
    const preset = exportBuilderToCoolingPreset(world, evaluation, selectedId);
    onExportToCooling(preset);
  };

  const filteredParts = useMemo(() => {
    return HARDWARE_CATALOG.filter((p) => {
      if (shopFilter === 'graphics') return p.category === 'graphics';
      if (shopFilter === 'cases-boards')
        return p.category === 'cases' || p.category === 'boards' || p.category === 'cpus';
      if (shopFilter === 'memory-storage')
        return p.category === 'memory' || p.category === 'storage';
      if (shopFilter === 'power-cooling') return p.category === 'psus' || p.category === 'cooling';
      if (shopFilter === 'cables') return p.category === 'cables';
      if (shopFilter === 'servers-racks') return p.category === 'servers' || p.category === 'racks';
      if (shopFilter === 'furniture') return p.category === 'furniture';
      if (shopFilter === 'readyBuilt') return p.category === 'readyBuilt';
      return false;
    });
  }, [shopFilter]);

  const targetRigEval = useMemo(() => {
    if (!targetRigForEdit) return null;
    return evaluation.allNodeEvaluations.find((e) => e.rigId === targetRigForEdit.id) ?? null;
  }, [evaluation.allNodeEvaluations, targetRigForEdit]);

  const selectedRackEval = useMemo(() => {
    if (!selectedRack) return null;
    return evaluation.rackEvaluations.find((e) => e.rackId === selectedRack.id) ?? null;
  }, [evaluation.rackEvaluations, selectedRack]);

  const stepHint = targetRigForEdit ? getAssemblyStepHint(targetRigForEdit) : null;

  return (
    <div className="space-y-4">
      {/* ===================================================================== */}
      {/* TOP BAR: MODE (TYCOON / SANDBOX) + 2 GAMEPLAY SUB-TABS + CLOUD SAVE   */}
      {/* ===================================================================== */}
      <div className="rounded-2xl bg-[#0B1120] border border-slate-800 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switcher */}
          <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1">
            <button
              type="button"
              onClick={() => setMode('tycoon')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'tycoon' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>AI Tycoon</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('sandbox')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'sandbox' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sandbox Bebas</span>
            </button>
          </div>

          {/* 2 GAMEPLAY SUB-TABS: PC PARTS vs ROOM */}
          <div className="inline-flex rounded-xl bg-slate-950 border border-cyan-500/40 p-1">
            <button
              type="button"
              onClick={() => setGameplayTab('pc-parts')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                gameplayTab === 'pc-parts'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-cyan-200 hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>PC Parts (Meja Rakit)</span>
              {world.benchParts.length > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-slate-950/80 text-cyan-300 font-mono text-[10px]">
                  {world.benchParts.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setGameplayTab('room')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                gameplayTab === 'room'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Room ({currentSite.shortName})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSimPaused((p) => !p)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 hover:border-slate-500 flex items-center gap-1.5 cursor-pointer"
          >
            {simPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-300" />}
            <span>{simPaused ? 'Lanjut' : 'Jeda'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetSlot}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-1 cursor-pointer ${
              confirmReset
                ? 'bg-rose-600 border-rose-400 text-white font-bold'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'Klik Lagi' : 'Reset'}</span>
          </button>
        </div>

        {/* Cloud Save + Export to Feature 3 */}
        <div className="flex flex-wrap items-center gap-2">
          {cloudSupported && (
            <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
              {cloudUser ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-slate-200 font-semibold max-w-[100px] truncate">
                    {cloudUser.displayName}
                  </span>
                  {lastCloudSavedMs && (
                    <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
                      ({new Date(lastCloudSavedMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleManualCloudSave}
                    className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3 h-3" />
                    <span>Simpan</span>
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleManualCloudLoad}
                    className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3 h-3" />
                    <span>Muat</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGoogleSignOut}
                    title="Keluar Cloud Save"
                    className="p-1 rounded-md text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleGoogleSignIn}
                    className="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Cloud Save (Google)</span>
                  </button>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCurrentToCooling}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <span>Uji di Cooling Lab</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {cloudError && (
        <div className="rounded-xl bg-amber-950/50 border border-amber-500/40 px-3.5 py-2 text-xs text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{cloudError}</span>
        </div>
      )}

      {toast && (
        <div
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-2 border ${
            toast.tone === 'ok'
              ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
              : toast.tone === 'warn'
              ? 'bg-amber-950/70 border-amber-500/40 text-amber-200'
              : 'bg-sky-950/70 border-sky-500/40 text-sky-200'
          }`}
        >
          {toast.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* EVOLVING AI SPRITE + PROGRESSIVE PER-MODEL SKILL BARS + ECONOMY HUD   */}
      {/* ===================================================================== */}
      <div className="rounded-2xl bg-[#0D1322] border border-slate-800 p-3.5 sm:p-4 grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
        {/* Bespoke Evolving AI Mascot + SMARTS */}
        <div className="xl:col-span-3 flex items-center gap-3">
          <EvolvingAIMascot
            gen={world.aiGen}
            isTraining={world.trainingActive && evaluation.totalEffectiveTF > 0}
            isOverheating={evaluation.overheatingCount > 0}
            modelName={evaluation.currentGenSpec.name}
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-slate-400 tracking-wider">
              SMARTS · MODEL {world.aiGen}/9
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums leading-none">
              {evaluation.smarts.toLocaleString('en-US')}
            </div>
            <div className="text-xs font-mono text-cyan-300 mt-1 truncate">
              {evaluation.currentGenSpec.name} · {(world.aiProgress * 100).toFixed(1)}%
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {evaluation.currentGenSpec.title}
            </div>
          </div>
        </div>

        {/* 6 Progressive Skill Bars (Each Gen unlocks a new skill!) + TEST IN */}
        <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-8 space-y-1">
            {SKILL_BAR_META.map((bar) => {
              const score = evaluation.skills[bar.key];
              const locked = world.aiGen < bar.unlockGen;
              return (
                <div key={bar.key} className="flex items-center gap-2">
                  <span
                    className={`w-[72px] text-[9px] font-mono shrink-0 flex items-center gap-1 ${
                      locked ? 'text-slate-600' : 'text-slate-300 font-semibold'
                    }`}
                  >
                    {locked && <Lock className="w-2.5 h-2.5 text-slate-600" />}
                    <span>{bar.label}</span>
                  </span>
                  <div className="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className={`h-full ${locked ? 'bg-slate-800' : bar.colorClass} transition-all duration-300`}
                      style={{ width: `${locked ? 0 : score}%` }}
                    />
                  </div>
                  <span className="w-9 text-right text-[9px] font-mono text-slate-500">
                    {locked ? `M${bar.unlockGen}` : `${score}%`}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="sm:col-span-4 rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-center space-y-1">
            <div className="text-[10px] font-mono text-slate-400">TEST IN</div>
            <div className="font-mono text-lg font-extrabold text-white tabular-nums">
              {world.aiGen >= 9 && world.aiProgress >= 1
                ? 'MAX'
                : world.trainingActive
                ? formatCountdown(evaluation.trainingEtaSeconds)
                : 'PAUSED'}
            </div>
            <button
              type="button"
              onClick={() => setWorld((prev) => ({ ...prev, trainingActive: !prev.trainingActive }))}
              className={`w-full py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                world.trainingActive
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              {world.trainingActive ? 'Jeda Training' : 'Latih AI'}
            </button>
          </div>
        </div>

        {/* Economy & Facility Telemetry */}
        <div className="xl:col-span-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5">
            <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
              <DollarSign className="w-3 h-3 text-emerald-400" />
              <span>{mode === 'tycoon' ? 'SALDO TYCOON' : 'MODE SANDBOX'}</span>
            </div>
            <div className="font-display text-lg font-extrabold text-emerald-300 tabular-nums mt-0.5">
              {mode === 'tycoon' ? formatMoney(world.money) : 'UNLIMITED'}
            </div>
            <div className="text-[10px] font-mono text-slate-400 tabular-nums">
              {mode === 'tycoon'
                ? `${evaluation.netIncomePerMin >= 0 ? '+' : ''}${formatMoney(evaluation.netIncomePerMin)}/mnt bersih`
                : `Estimasi ${formatMoney(evaluation.grossRevenuePerMin)}/mnt`}
            </div>
          </div>

          <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5">
            <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
              <Zap className="w-3 h-3 text-cyan-400" />
              <span>KOMPUTASI &amp; DAYA</span>
            </div>
            <div className="font-display text-lg font-extrabold text-cyan-300 tabular-nums mt-0.5">
              {formatTF(evaluation.totalEffectiveTF)}
            </div>
            <div
              className={`text-[10px] font-mono tabular-nums ${
                evaluation.breakerOverloaded
                  ? 'text-rose-400 font-bold'
                  : evaluation.overheatingCount > 0
                  ? 'text-amber-300'
                  : 'text-slate-400'
              }`}
            >
              {formatWatts(evaluation.totalSiteWatts)} / {formatWatts(evaluation.sitePowerLimitWatts)} · {evaluation.hottestChipC}°C
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MAIN WORKSPACE: 3D VIEWPORT (PC PARTS OR ROOM) + INSPECTOR/SHOP/AI    */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT 7 COLS: Active 3D Sub-Tab Viewport + Bench Parts Tray / Floor Selector */}
        <div className="lg:col-span-7 space-y-3">
          {gameplayTab === 'pc-parts' ? (
            targetRigForEdit ? (
              <Workbench3DViewport
                rig={targetRigForEdit}
                benchParts={world.benchParts}
                heldBenchUid={heldBenchUid}
                onSelectHeldBenchUid={setHeldBenchUid}
                onSnapHeldPart={handleSnapBenchPart}
                onHeavy3DChange={onHeavy3DChange}
              />
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-[#0D1322] h-[470px] flex flex-col items-center justify-center p-6 text-center space-y-3">
                <Wrench className="w-10 h-10 text-cyan-400" />
                <div className="text-sm font-bold text-white">Belum ada PC / Node Server dipilih</div>
                <p className="text-xs text-slate-400 max-w-sm">
                  Beli casing Vektor di Toko SiliconForge atau pilih unit di tab Room untuk mulai merakit di meja 3D.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSideTab('shop');
                    setShopFilter('cases-boards');
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer"
                >
                  Buka Toko SiliconForge
                </button>
              </div>
            )
          ) : (
            <Builder3DViewport
              world={world}
              evaluation={evaluation}
              selectedId={selectedId}
              onSelectEntity={(id) => {
                if (id) {
                  setSelectedId(id);
                  setSideTab('inspector');
                }
              }}
              onMoveEntity={handleMoveEntity}
              onOpenWorkbench={(id) => {
                setSelectedId(id);
                setGameplayTab('pc-parts');
              }}
              onHeavy3DChange={onHeavy3DChange}
            />
          )}

          {/* CONTEXTUAL TRAY BELOW VIEWPORT:
              - In PC Parts tab: Physical Parts Around the Table (click to hold & snap!)
              - In Room tab: Room Units + Bulk Liquid Rack Expansion Controls */}
          {gameplayTab === 'pc-parts' ? (
            <div className="rounded-2xl bg-[#0B1120] border border-cyan-500/30 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-bold text-cyan-200 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-cyan-400" />
                  <span>Komponen di Sekitar Meja ({world.benchParts.length})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {stepHint && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                        stepHint.done
                          ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                          : 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                      }`}
                    >
                      {stepHint.label}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSideTab('shop');
                      setShopFilter('cases-boards');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Beli Part</span>
                  </button>
                </div>
              </div>

              {world.benchParts.length === 0 ? (
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-400">
                  Meja masih kosong. Beli Motherboard, CPU, Cooler, RAM, GPU, SSD, atau PSU di tab{' '}
                  <strong className="text-cyan-300">Toko SiliconForge</strong> — komponen akan muncul di sekitar meja untuk Anda ambil &amp; tempel!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {world.benchParts.map((entry) => {
                    const part = getPart(entry.partId);
                    if (!part) return null;
                    const isHeld = heldBenchUid === entry.uid;
                    const snap = targetRigForEdit ? canSnapPartToRig(targetRigForEdit, part) : null;
                    return (
                      <div
                        key={entry.uid}
                        className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                          isHeld
                            ? 'bg-cyan-950/50 border-cyan-400'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{part.name}</div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {snap?.allowed
                              ? 'Siap ditempel ke slot'
                              : snap?.reason || part.brand}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setHeldBenchUid(isHeld ? null : entry.uid)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                              isHeld
                                ? 'bg-slate-800 text-slate-200'
                                : 'bg-sky-600 hover:bg-sky-500 text-white'
                            }`}
                          >
                            <Hand className="w-3 h-3" />
                            <span>{isHeld ? 'Taruh' : 'Ambil'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!snap?.allowed}
                            onClick={() => handleSnapBenchPart(entry.uid)}
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[10px] font-bold cursor-pointer disabled:cursor-not-allowed"
                          >
                            Tempel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSellBenchPart(entry.uid)}
                            title="Jual/Buang dari meja"
                            className="p-1 rounded-lg bg-slate-900 text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#0B1120] border border-slate-800 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-bold text-slate-200 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-cyan-400" />
                  <span>
                    {currentSite.name} · {world.rigs.length} PC · {world.racks.length}/
                    {mode === 'sandbox' ? '120' : currentSite.maxRacks} Rak ({evaluation.totalServerNodes}/
                    {mode === 'sandbox' ? '480' : currentSite.maxServerNodes} Server) · LAN {evaluation.usedLanPorts}/{evaluation.availableLanPorts}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(mode === 'sandbox' || currentSite.allowsLiquidServers) && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleBulkSpawnLiquidRacks(1)}
                        className="px-2 py-1 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Layers className="w-3 h-3" />
                        <span>+1 Rak Liquid Penuh</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkSpawnLiquidRacks(5)}
                        className="px-2 py-1 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        +5 Rak
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkSpawnLiquidRacks(10)}
                        className="px-2 py-1 rounded-lg bg-fuchsia-700 hover:bg-fuchsia-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        +10 Rak
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSideTab('shop');
                      setShopFilter('cases-boards');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Unit</span>
                  </button>
                </div>
              </div>

              {/* Unit Selector Pills (compact scrollable when scaling up to 60–120 racks!) */}
              <div className="flex flex-wrap gap-1.5 max-h-[120px] overflow-y-auto pr-1">
                {world.rigs.map((rig) => {
                  const ev = evaluation.rigEvaluations.find((e) => e.rigId === rig.id);
                  const selected = selectedId === rig.id;
                  const hasErr = (ev?.issues.some((i) => i.severity === 'error') ?? false) || !ev?.canBoot;
                  const isHot = ev?.thermalStatus === 'overheating' || ev?.thermalStatus === 'throttling';
                  return (
                    <button
                      key={rig.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(rig.id);
                        setSelectedRackNodeId(null);
                        setSideTab('inspector');
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border text-left text-[11px] cursor-pointer transition-colors ${
                        selected
                          ? 'bg-sky-950/70 border-sky-400 text-white'
                          : hasErr
                          ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                          : isHot
                          ? 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-bold">{rig.name}</div>
                      <div className="text-[10px] font-mono opacity-80">
                        {formatTF(ev?.effectiveTF ?? 0)} · {ev?.chipTempC ?? 25}°C
                      </div>
                    </button>
                  );
                })}

                {world.racks.map((rack) => {
                  const ev = evaluation.rackEvaluations.find((e) => e.rackId === rack.id);
                  const selected = selectedId === rack.id;
                  const hasErr = (ev?.rackIssues.length ?? 0) > 0;
                  return (
                    <button
                      key={rack.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(rack.id);
                        setSelectedRackNodeId(rack.nodes[0]?.id ?? null);
                        setSideTab('inspector');
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border text-left text-[11px] cursor-pointer transition-colors ${
                        selected
                          ? 'bg-cyan-950/70 border-cyan-400 text-white'
                          : hasErr
                          ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1">
                        <Server className="w-3 h-3 text-cyan-400" />
                        <span>{rack.name}</span>
                      </div>
                      <div className="text-[10px] font-mono opacity-80">
                        {rack.nodes.length}/4 Node · {formatTF(ev?.totalEffectiveTF ?? 0)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Room Coolers & Furniture Summary */}
              {world.roomCoolers.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-slate-400 font-mono">Pendingin Ruang:</span>
                  {world.roomCoolers.map((u) => {
                    const p = getPart(u.partId);
                    const isSel = selectedId === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(u.id);
                          setSideTab('inspector');
                        }}
                        className={`px-2 py-0.5 rounded-md border font-mono text-[10px] flex items-center gap-1 cursor-pointer ${
                          isSel
                            ? 'bg-cyan-950/80 border-cyan-400 text-white'
                            : u.poweredOn
                            ? 'bg-sky-950/60 border-sky-500/40 text-sky-200'
                            : 'bg-slate-900 border-slate-700 text-slate-500'
                        }`}
                      >
                        <Fan className="w-3 h-3" />
                        <span>
                          {p?.name} ({u.poweredOn ? 'ON' : 'OFF'})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(world.furniture ?? []).length > 0 && (
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-slate-400 font-mono">Furnitur Ruang ({(world.furniture ?? []).length}):</span>
                  {(world.furniture ?? []).map((item) => {
                    const isSel = selectedId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(item.id);
                          setSideTab('inspector');
                        }}
                        className={`px-2 py-0.5 rounded-md border font-mono text-[10px] flex items-center gap-1 cursor-pointer ${
                          isSel
                            ? 'bg-cyan-950/80 border-cyan-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <Package className="w-3 h-3 text-cyan-400" />
                        <span>{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT 5 COLS: INSPECTOR / TOKO SILICONFORGE / AI & TERMINAL */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0B1120] border border-slate-800 overflow-hidden">
          <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950">
            {(
              [
                { id: 'inspector', label: 'Inspektor', icon: Wrench },
                { id: 'shop', label: 'SiliconForge', icon: ShoppingBag },
                { id: 'ai', label: 'AI & Terminal', icon: Brain },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = sideTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSideTab(t.id)}
                  className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                    active
                      ? 'border-cyan-400 text-cyan-300 bg-slate-900/60'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 sm:p-4 max-h-[670px] overflow-y-auto space-y-3.5">
            {/* ==================== TAB 1: INSPECTOR ==================== */}
            {sideTab === 'inspector' && (
              <>
                {selectedRack && (
                  <div className="space-y-3 pb-3 border-b border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white flex items-center gap-1.5">
                          <Server className="w-4 h-4 text-cyan-400" />
                          <span>{selectedRack.name}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {getPart(selectedRack.rackPartId)?.name} · {formatWatts(selectedRackEval?.totalDrawWatts ?? 0)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleDeleteSelectedEntity}
                        title="Hapus Rak"
                        className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Rack Cables */}
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          dirtyCloudRef.current = true;
                          setWorld((prev) => ({
                            ...prev,
                            racks: prev.racks.map((rk) =>
                              rk.id === selectedRack.id
                                ? { ...rk, powerConnected: !rk.powerConnected }
                                : rk
                            ),
                          }));
                        }}
                        className={`p-2 rounded-lg border font-mono text-center cursor-pointer ${
                          selectedRack.powerConnected
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                            : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                        }`}
                      >
                        208V: {selectedRack.powerConnected ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dirtyCloudRef.current = true;
                          setWorld((prev) => ({
                            ...prev,
                            racks: prev.racks.map((rk) =>
                              rk.id === selectedRack.id
                                ? { ...rk, fiberConnected: !rk.fiberConnected }
                                : rk
                            ),
                          }));
                        }}
                        className={`p-2 rounded-lg border font-mono text-center cursor-pointer ${
                          selectedRack.fiberConnected
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                            : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                        }`}
                      >
                        Fiber: {selectedRack.fiberConnected ? 'ON' : 'OFF'}
                      </button>
                      {selectedRack.rackPartId === 'monolith-r4-hydro' ? (
                        <button
                          type="button"
                          onClick={() => {
                            dirtyCloudRef.current = true;
                            setWorld((prev) => ({
                              ...prev,
                              racks: prev.racks.map((rk) =>
                                rk.id === selectedRack.id
                                  ? { ...rk, coolantConnected: !rk.coolantConnected }
                                  : rk
                              ),
                            }));
                          }}
                          className={`p-2 rounded-lg border font-mono text-center cursor-pointer ${
                            selectedRack.coolantConnected
                              ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-200'
                              : 'bg-rose-950/50 border-rose-500/50 text-rose-300 font-bold'
                          }`}
                        >
                          Coolant: {selectedRack.coolantConnected ? 'ON' : 'PUTUS'}
                        </button>
                      ) : (
                        <div className="p-2 rounded-lg border border-slate-800 bg-slate-950 font-mono text-slate-400 text-center">
                          Air Rack
                        </div>
                      )}
                    </div>

                    {/* 4 Server Node Slots */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                        <span>NODE DI DALAM RAK ({selectedRack.nodes.length}/4)</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSideTab('shop');
                            setShopFilter('readyBuilt');
                          }}
                          className="text-cyan-400 hover:underline cursor-pointer"
                        >
                          + Tambah Node
                        </button>
                      </div>
                      {selectedRack.nodes.length === 0 ? (
                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-400">
                          Rak masih kosong. Beli node siap pakai di Toko SiliconForge atau rakit DIY di meja!
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5">
                          {selectedRack.nodes.map((node) => {
                            const nEval = selectedRackEval?.nodeEvaluations.find((e) => e.rigId === node.id);
                            const active = activeRackNode?.id === node.id;
                            return (
                              <button
                                key={node.id}
                                type="button"
                                onClick={() => setSelectedRackNodeId(node.id)}
                                className={`p-2 rounded-lg border text-left text-[11px] cursor-pointer ${
                                  active
                                    ? 'bg-cyan-950/60 border-cyan-400 text-white'
                                    : 'bg-slate-950 border-slate-800 text-slate-300'
                                }`}
                              >
                                <div className="font-bold truncate">{node.name}</div>
                                <div className="text-[10px] font-mono text-slate-400">
                                  {formatTF(nEval?.effectiveTF ?? 0)} · {nEval?.chipTempC ?? 25}°C
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {targetRigForEdit && targetRigEval ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{targetRigForEdit.name}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {getPart(targetRigForEdit.chassisId)?.name} · {formatWatts(targetRigEval.drawWatts)} / PSU {formatWatts(targetRigEval.totalPsuWatts)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setGameplayTab(gameplayTab === 'pc-parts' ? 'room' : 'pc-parts')}
                          className="px-2 py-1 rounded-lg bg-cyan-950/70 border border-cyan-500/40 text-cyan-200 text-[10px] font-bold cursor-pointer"
                        >
                          {gameplayTab === 'pc-parts' ? 'Ke Room' : 'Meja Rakit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTargetRig((r) => ({ ...r, poweredOn: !r.poweredOn }))}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                            targetRigForEdit.poweredOn
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{targetRigForEdit.poweredOn ? 'ON' : 'OFF'}</span>
                        </button>
                        {selectedRig && (
                          <button
                            type="button"
                            onClick={handleDeleteSelectedEntity}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Thermal & Compute KPI */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-2">
                        <div className="text-[9px] font-mono text-slate-400">COMPUTE</div>
                        <div className="text-xs font-mono font-bold text-cyan-300">
                          {formatTF(targetRigEval.effectiveTF)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-2">
                        <div className="text-[9px] font-mono text-slate-400">SUHU CHIP</div>
                        <div
                          className={`text-xs font-mono font-bold flex items-center justify-center gap-1 ${
                            targetRigEval.thermalStatus === 'overheating'
                              ? 'text-rose-400'
                              : targetRigEval.thermalStatus === 'throttling'
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          <Flame className="w-3 h-3" />
                          <span>{targetRigEval.chipTempC}°C</span>
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-2">
                        <div className="text-[9px] font-mono text-slate-400">COOLING</div>
                        <div className="text-xs font-mono font-bold text-sky-300">
                          {formatWatts(targetRigEval.coolingCapacityWatts)}
                        </div>
                      </div>
                    </div>

                    {/* Standalone Cables */}
                    {selectedRig && (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => updateTargetRig((r) => ({ ...r, powerConnected: !r.powerConnected }))}
                          className={`py-1.5 px-2.5 rounded-lg border font-mono text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
                            targetRigForEdit.powerConnected
                              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                              : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                          }`}
                        >
                          <Cable className="w-3.5 h-3.5" />
                          <span>Power: {targetRigForEdit.powerConnected ? 'Tercolok' : 'Putus'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTargetRig((r) => ({ ...r, networkConnected: !r.networkConnected }))}
                          className={`py-1.5 px-2.5 rounded-lg border font-mono text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
                            targetRigForEdit.networkConnected
                              ? 'bg-sky-950/50 border-sky-500/40 text-sky-300'
                              : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                          }`}
                        >
                          <Cable className="w-3.5 h-3.5" />
                          <span>LAN: {targetRigForEdit.networkConnected ? 'Tercolok' : 'Putus'}</span>
                        </button>
                      </div>
                    )}

                    {/* Dependency & Thermal Diagnostic Box */}
                    <div
                      className={`rounded-xl border p-2.5 space-y-1.5 text-xs ${
                        targetRigEval.issues.some((i) => i.severity === 'error')
                          ? 'bg-rose-950/40 border-rose-500/40'
                          : targetRigEval.issues.length > 0
                          ? 'bg-amber-950/40 border-amber-500/40'
                          : 'bg-emerald-950/35 border-emerald-500/35'
                      }`}
                    >
                      <div className="font-bold flex items-center justify-between">
                        <span className="text-slate-100">Cek Dependency &amp; Termal</span>
                        <span className="font-mono text-[10px] text-slate-300">
                          RAM {targetRigEval.totalRamGB} GB / Min {targetRigEval.requiredRamGB} GB
                        </span>
                      </div>
                      {targetRigEval.issues.length === 0 ? (
                        <div className="text-[11px] text-emerald-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Semua komponen, RAM minimum, PSU, kabel &amp; suhu valid!</span>
                        </div>
                      ) : (
                        <ul className="space-y-1">
                          {targetRigEval.issues.map((issue, idx) => (
                            <li
                              key={`${issue.code}-${idx}`}
                              className={`text-[11px] flex items-start gap-1.5 ${
                                issue.severity === 'error' ? 'text-rose-200' : 'text-amber-200'
                              }`}
                            >
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{issue.message}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Installed Parts Breakdown (Ordered: 1. Board -> 2. CPU -> 3. Cooler -> GPUs/RAM/SSD/PSU/Fans) */}
                    <div className="space-y-2 text-xs">
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span>URUTAN WAJIB: 1. BOARD → 2. CPU → 3. COOLER</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSideTab('shop');
                              setShopFilter('cases-boards');
                            }}
                            className="text-cyan-400 hover:underline cursor-pointer"
                          >
                            + Beli
                          </button>
                        </div>
                        {(
                          [
                            { label: '1. Board', id: targetRigForEdit.boardId, field: 'boardId' as const },
                            { label: '2. CPU', id: targetRigForEdit.cpuId, field: 'cpuId' as const },
                            ...(!targetRigEval.isServerNode
                              ? [{ label: '3. Cooler', id: targetRigForEdit.cpuCoolerId, field: 'cpuCoolerId' as const }]
                              : []),
                          ]
                        ).map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between bg-slate-900/70 rounded-lg px-2.5 py-1.5"
                          >
                            <span className="text-slate-300">
                              <span className="text-slate-500">{row.label}:</span>{' '}
                              <strong className="text-white">{getPart(row.id)?.name ?? 'Kosong'}</strong>
                            </span>
                            {row.id && (
                              <button
                                type="button"
                                onClick={() => handleRemoveRigPart(row.field, undefined, true)}
                                className="text-[10px] text-amber-300 hover:text-amber-200 cursor-pointer"
                              >
                                Lepas ke Meja
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* GPUs */}
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span>
                            GPU / AKSELERATOR ({targetRigForEdit.gpuIds.length}/
                            {Math.min(
                              getPart(targetRigForEdit.boardId)?.boardGpuSlots ?? 0,
                              getPart(targetRigForEdit.chassisId)?.maxGpuBays ?? 0
                            )}
                            )
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSideTab('shop');
                              setShopFilter('graphics');
                            }}
                            className="text-cyan-400 hover:underline cursor-pointer"
                          >
                            + Beli GPU
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {targetRigForEdit.gpuIds.length === 0 ? (
                            <span className="text-[11px] text-slate-500">Belum ada GPU.</span>
                          ) : (
                            targetRigForEdit.gpuIds.map((gId, idx) => {
                              const gp = getPart(gId);
                              return (
                                <span
                                  key={`${gId}-${idx}`}
                                  className="px-2 py-1 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-[11px] text-cyan-200 flex items-center gap-1.5"
                                >
                                  <span>
                                    {gp?.name} ({gp?.teraflops} TF)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveRigPart('gpuIds', idx, true)}
                                    className="text-amber-300 hover:text-rose-200 cursor-pointer font-bold"
                                  >
                                    ×
                                  </button>
                                </span>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* RAM, Storage, PSU & Fans */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>RAM ({targetRigEval.totalRamGB} GB)</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSideTab('shop');
                                setShopFilter('memory-storage');
                              }}
                              className="text-cyan-400 hover:underline cursor-pointer"
                            >
                              + RAM
                            </button>
                          </div>
                          <div className="space-y-1">
                            {targetRigForEdit.ramIds.map((rId, idx) => (
                              <div key={`${rId}-${idx}`} className="flex items-center justify-between text-[11px] bg-slate-900 rounded px-2 py-1">
                                <span className="truncate">{getPart(rId)?.name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRigPart('ramIds', idx, true)}
                                  className="text-amber-300 cursor-pointer ml-1"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>STORAGE</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSideTab('shop');
                                setShopFilter('memory-storage');
                              }}
                              className="text-cyan-400 hover:underline cursor-pointer"
                            >
                              + SSD
                            </button>
                          </div>
                          <div className="space-y-1">
                            {targetRigForEdit.storageIds.map((sId, idx) => (
                              <div key={`${sId}-${idx}`} className="flex items-center justify-between text-[11px] bg-slate-900 rounded px-2 py-1">
                                <span className="truncate">{getPart(sId)?.name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRigPart('storageIds', idx, true)}
                                  className="text-amber-300 cursor-pointer ml-1"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>PSU ({targetRigEval.totalPsuWatts} W)</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSideTab('shop');
                                setShopFilter('power-cooling');
                              }}
                              className="text-cyan-400 hover:underline cursor-pointer"
                            >
                              + PSU
                            </button>
                          </div>
                          <div className="space-y-1">
                            {targetRigForEdit.psuIds.map((pId, idx) => (
                              <div key={`${pId}-${idx}`} className="flex items-center justify-between text-[11px] bg-slate-900 rounded px-2 py-1">
                                <span className="truncate">{getPart(pId)?.name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRigPart('psuIds', idx, true)}
                                  className="text-amber-300 cursor-pointer ml-1"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>
                              KIPAS ({targetRigForEdit.fanIds.length}/
                              {getPart(targetRigForEdit.chassisId)?.maxFanMounts ?? 0})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSideTab('shop');
                                setShopFilter('power-cooling');
                              }}
                              className="text-cyan-400 hover:underline cursor-pointer"
                            >
                              + Kipas
                            </button>
                          </div>
                          <div className="space-y-1">
                            {targetRigForEdit.fanIds.map((fId, idx) => (
                              <div key={`${fId}-${idx}`} className="flex items-center justify-between text-[11px] bg-slate-900 rounded px-2 py-1">
                                <span className="truncate">{getPart(fId)?.name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRigPart('fanIds', idx, true)}
                                  className="text-amber-300 cursor-pointer ml-1"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : selectedFurniture ? (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white flex items-center gap-1.5">
                          <Package className="w-4 h-4 text-cyan-400" />
                          <span>{selectedFurniture.name}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {getPart(selectedFurniture.partId)?.summary}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteFurniture(selectedFurniture.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{mode === 'tycoon' ? 'Jual' : 'Hapus'}</span>
                      </button>
                    </div>

                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-center justify-between text-xs font-mono">
                      <div>
                        <div className="text-[10px] text-slate-400">KOORDINAT GRID RUANGAN</div>
                        <div className="text-cyan-300 font-bold">
                          X: {selectedFurniture.gridPos.x.toFixed(1)} · Z: {selectedFurniture.gridPos.z.toFixed(1)} · Rotasi {selectedFurniture.gridPos.rot}°
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRotateEntity(selectedFurniture.id, 'furniture')}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Putar 90°</span>
                      </button>
                    </div>

                    <div className="rounded-xl bg-cyan-950/30 border border-cyan-500/30 p-3 text-xs text-cyan-100">
                      Aktifkan tombol <strong>Tata Ruang (M)</strong> di dock bawah viewport 3D, atau masuk mode <strong>Avatar WASD</strong> lalu dekati furnitur dan tekan <strong>E</strong> untuk memindahkannya di ruangan!
                    </div>
                  </div>
                ) : selectedCooler ? (
                  (() => {
                    const cPart = getPart(selectedCooler.partId);
                    const gp = getEntityEffectiveGridPos(world, selectedCooler.id, 'cooler');
                    const isWall = selectedCooler.partId === 'aerocyclone-wall';
                    return (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-white flex items-center gap-1.5">
                              <Fan className="w-4 h-4 text-sky-400" />
                              <span>{cPart?.name ?? 'Pendingin Ruang'}</span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {cPart?.summary}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                dirtyCloudRef.current = true;
                                setWorld((prev) => ({
                                  ...prev,
                                  roomCoolers: prev.roomCoolers.map((c) =>
                                    c.id === selectedCooler.id ? { ...c, poweredOn: !c.poweredOn } : c
                                  ),
                                }));
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                                selectedCooler.poweredOn
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{selectedCooler.poweredOn ? 'ON' : 'OFF'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCooler(selectedCooler.id)}
                              className="p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {!isWall && (
                          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-center justify-between text-xs font-mono">
                            <div>
                              <div className="text-[10px] text-slate-400">POSISI LANTAI</div>
                              <div className="text-sky-300 font-bold">
                                X: {gp.x.toFixed(1)} · Z: {gp.z.toFixed(1)} · Rotasi {gp.rot}°
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRotateEntity(selectedCooler.id, 'cooler')}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                              <span>Putar 90°</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()
                ) : (
                  <div className="text-xs text-slate-400 p-4 text-center">
                    Pilih PC, Rak Server, Pendingin, atau Furnitur di 3D viewport atau daftar unit di bawahnya.
                  </div>
                )}
              </>
            )}

            {/* ==================== TAB 2: TOKO SILICONFORGE ==================== */}
            {sideTab === 'shop' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'cases-boards', label: 'Case/Board/CPU' },
                      { id: 'graphics', label: 'GPU (Kinetix)' },
                      { id: 'memory-storage', label: 'RAM & SSD' },
                      { id: 'power-cooling', label: 'PSU & Cooling' },
                      { id: 'cables', label: 'Kabel & Fiber' },
                      { id: 'servers-racks', label: 'Server & Rak' },
                      { id: 'furniture', label: 'Furnitur' },
                      { id: 'readyBuilt', label: 'Siap Pakai' },
                      { id: 'sites', label: '5 Lokasi & Daya' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setShopFilter(cat.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        shopFilter === cat.id
                          ? 'bg-cyan-600 text-white'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {shopFilter === 'sites' ? (
                  <div className="space-y-3">
                    <div className="text-[11px] font-mono text-slate-400 uppercase">
                      Progresi 5 Lokasi Fasilitas (Rumah → Desert AI Hall)
                    </div>
                    {SITE_TIERS.map((s) => {
                      const active = world.siteTier === s.id;
                      const locked = mode === 'tycoon' && world.aiGen < s.unlockGen;
                      return (
                        <div
                          key={s.id}
                          className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-emerald-950/40 border-emerald-500/50'
                              : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-white">{s.name}</div>
                            <div className="text-[10px] text-slate-400">{s.description}</div>
                            <div className="text-[10px] font-mono text-cyan-300">
                              Daya {formatWatts(s.basePowerLimitW)} · Maks {s.maxRacks} Rak ({s.maxServerNodes} Server) · CRAC {s.maxCracUnits} · Model {s.unlockGen}+
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={active || locked}
                            onClick={() => handleUpgradeSite(s.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-50 ${
                              active
                                ? 'bg-emerald-700 text-white'
                                : locked
                                ? 'bg-slate-800 text-slate-500'
                                : 'bg-sky-600 hover:bg-sky-500 text-white'
                            }`}
                          >
                            {active ? 'Aktif' : locked ? `Model ${s.unlockGen}` : mode === 'sandbox' ? 'Pindah' : formatMoney(s.price)}
                          </button>
                        </div>
                      );
                    })}

                    <div className="text-[11px] font-mono text-slate-400 uppercase pt-2">
                      Upgrade Panel Listrik (Breaker)
                    </div>
                    {BREAKER_UPGRADE_TIERS.map((b) => {
                      const owned = world.breakerLevel >= b.level;
                      return (
                        <div
                          key={b.level}
                          className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="text-xs font-semibold text-slate-200">{b.label}</div>
                          <button
                            type="button"
                            disabled={owned}
                            onClick={() => handleUpgradeBreaker(b.level)}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[11px] font-bold cursor-pointer"
                          >
                            {owned ? 'Dimiliki' : mode === 'sandbox' ? 'Aktifkan' : formatMoney(b.price)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredParts.map((part) => {
                      const genLocked = mode === 'tycoon' && Boolean(part.unlockGen && world.aiGen < part.unlockGen);
                      const siteLocked =
                        mode === 'tycoon' &&
                        Boolean(part.minSiteTier && !isSiteAtLeast(world.siteTier, part.minSiteTier));
                      const locked = genLocked || siteLocked;
                      const internal = isInternalRigPart(part);

                      return (
                        <div
                          key={part.id}
                          className="rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-white">{part.name}</span>
                              {part.teraflops && (
                                <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono text-[10px]">
                                  {part.teraflops} TF
                                </span>
                              )}
                              {part.minRamGB && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 font-mono text-[10px]">
                                  Min {part.minRamGB}GB RAM
                                </span>
                              )}
                              {part.watts > 0 && (
                                <span className="text-[10px] font-mono text-slate-400">{part.watts}W</span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 leading-snug">{part.summary}</p>
                            {siteLocked && part.minSiteTier && (
                              <div className="text-[10px] font-mono text-amber-400">
                                Terbuka di {SITE_BY_ID[part.minSiteTier].shortName}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col gap-1 shrink-0 items-end">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => handleBuyPart(part, internal ? 'bench' : 'auto')}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-45 ${
                                locked
                                  ? 'bg-slate-800 text-slate-400'
                                  : 'bg-sky-600 hover:bg-sky-500 text-white'
                              }`}
                            >
                              {genLocked
                                ? `Model ${part.unlockGen}`
                                : siteLocked
                                ? 'Terkunci'
                                : mode === 'sandbox'
                                ? internal
                                  ? '+ Meja'
                                  : 'Pasang'
                                : internal
                                ? `${formatMoney(part.price)} · Meja`
                                : formatMoney(part.price)}
                            </button>
                            {internal && !locked && targetRigForEdit && (
                              <button
                                type="button"
                                onClick={() => handleBuyPart(part, 'auto')}
                                className="text-[10px] font-mono text-emerald-400 hover:text-emerald-300 cursor-pointer"
                              >
                                Pasang Langsung →
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 3: AI EVOLUTION, TRAINING & TERMINAL ==================== */}
            {sideTab === 'ai' && (
              <div className="space-y-3.5">
                {/* Evolving AI Showcase & Unlocked Skills Roadmap */}
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-center gap-3">
                  <EvolvingAIMascot
                    gen={world.aiGen}
                    isTraining={world.trainingActive && evaluation.totalEffectiveTF > 0}
                    isOverheating={evaluation.overheatingCount > 0}
                    modelName={evaluation.currentGenSpec.name}
                    size="md"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-bold text-white">
                      Model {world.aiGen}: {evaluation.currentGenSpec.name}
                    </div>
                    <div className="text-[11px] text-cyan-300">{evaluation.currentGenSpec.unlockNote}</div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {SKILL_BAR_META.map((sk) => {
                        const unlocked = world.aiGen >= sk.unlockGen;
                        return (
                          <span
                            key={sk.key}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${
                              unlocked
                                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                                : 'bg-slate-900 border-slate-800 text-slate-600'
                            }`}
                          >
                            {unlocked ? `✓ ${sk.label}` : `🔒 ${sk.label} (M${sk.unlockGen})`}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Training Budget Cut Slider */}
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">Potongan Gaji untuk Training AI</span>
                    <span className="font-mono text-amber-300 font-bold">{world.trainingBudgetCutPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={50}
                    step={5}
                    value={world.trainingBudgetCutPct}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      dirtyCloudRef.current = true;
                      setWorld((prev) => ({ ...prev, trainingBudgetCutPct: val }));
                    }}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="grid grid-cols-3 gap-2 text-[10px] font-mono pt-1">
                    <div className="rounded bg-slate-900 p-1.5">
                      <div className="text-slate-400">Pendapatan</div>
                      <div className="text-emerald-300 font-bold">+{formatMoney(evaluation.grossRevenuePerMin)}/m</div>
                    </div>
                    <div className="rounded bg-slate-900 p-1.5">
                      <div className="text-slate-400">Potong Training</div>
                      <div className="text-amber-300 font-bold">-{formatMoney(evaluation.trainingCostPerMin)}/m</div>
                    </div>
                    <div className="rounded bg-slate-900 p-1.5">
                      <div className="text-slate-400">Listrik</div>
                      <div className="text-rose-300 font-bold">-{formatMoney(evaluation.powerBillPerMin)}/m</div>
                    </div>
                  </div>

                  {mode === 'sandbox' && (
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-cyan-300 font-mono text-[11px]">Sandbox Model Selector:</span>
                      <select
                        value={world.aiGen}
                        onChange={(e) => {
                          const g = Number(e.target.value);
                          setWorld((prev) => ({ ...prev, aiGen: g, aiProgress: 0.75 }));
                        }}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                      >
                        {AI_GENERATIONS.map((gen) => (
                          <option key={gen.gen} value={gen.gen}>
                            Model {gen.gen}: {gen.name} ({gen.newlyLearnedSkill.toUpperCase()})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Ask the Model Terminal */}
                <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5" />
                      <span>Uji Model ({evaluation.currentGenSpec.name})</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      SMARTS {evaluation.smarts}
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                    {terminalLog.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-lg px-2.5 py-2 text-[11px] font-mono whitespace-pre-wrap ${
                          msg.role === 'user'
                            ? 'bg-sky-950/60 border border-sky-500/30 text-sky-100 ml-6'
                            : 'bg-slate-900 border border-slate-800 text-emerald-200 mr-4'
                        }`}
                      >
                        {msg.text}
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {['Halo siapa kamu?', 'Bantu PR Fisika daya listrik', 'Buatkan fungsi TypeScript'].map(
                      (q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleSendTerminalPrompt(q)}
                          className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700 text-[10px] text-slate-300 hover:border-cyan-500 cursor-pointer"
                        >
                          {q}
                        </button>
                      )
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendTerminalPrompt();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={terminalInput}
                      onChange={(e) => setTerminalInput(e.target.value)}
                      placeholder="Uji kemampuan model AI Anda..."
                      className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim</span>
                    </button>
                  </form>
                </div>

                {/* Cross-Feature Bridge */}
                <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/35 p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-emerald-200">
                    <HardDrive className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>Kirim rig/rak aktif ke Simulator Cooling 3D (Fitur 3).</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCurrentToCooling}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shrink-0 cursor-pointer"
                  >
                    Export →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
