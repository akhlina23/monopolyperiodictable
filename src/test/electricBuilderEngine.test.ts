import { describe, expect, it } from 'vitest';
import { getPart, SITE_BY_ID } from '../components/electric-lab/builderCatalog';
import {
  applyPartSnapToRig,
  canSnapPartToRig,
  createStarterSandboxState,
  createStarterTycoonState,
  evaluateFacility,
  exportBuilderToCoolingPreset,
  findOpenFloorSpot,
  getEntityFootprint,
  moveEntityOnGrid,
  RigBuild,
  tickBuilderSimulation,
  validateAndEvaluateRig,
  validateGridPlacement,
} from '../components/electric-lab/builderEngine';

describe('Electric Lab Feature 2 — SiliconForge PC & AI Server Builder v2', () => {
  it('enforces strict Motherboard -> CPU -> Cooler/RAM/GPU assembly sequence on the 3D workbench', () => {
    const emptyPc: RigBuild = {
      id: 'rig-test-empty',
      name: 'Empty Vektor Pro',
      chassisId: 'vektor-pro-tower',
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
      poweredOn: false,
    };

    const board = getPart('nexboard-d2')!;
    const cpu = getPart('auron-core-4')!;
    const cooler = getPart('aerochill-tower')!;
    const ram = getPart('memcore-32')!;
    const gpu = getPart('kinetix-nova-40')!;

    // CPU & GPU must be blocked before Motherboard is installed
    expect(canSnapPartToRig(emptyPc, cpu).allowed).toBe(false);
    expect(canSnapPartToRig(emptyPc, gpu).allowed).toBe(false);
    expect(canSnapPartToRig(emptyPc, board).allowed).toBe(true);

    // Install Motherboard first -> CPU allowed, but RAM/GPU/Cooler still blocked until CPU is installed!
    const withBoard = applyPartSnapToRig(emptyPc, board);
    expect(canSnapPartToRig(withBoard, cpu).allowed).toBe(true);
    expect(canSnapPartToRig(withBoard, cooler).allowed).toBe(false);
    expect(canSnapPartToRig(withBoard, ram).allowed).toBe(false);
    expect(canSnapPartToRig(withBoard, gpu).allowed).toBe(false);

    // Install CPU next -> Cooler, RAM, GPU all unlock!
    const withCpu = applyPartSnapToRig(withBoard, cpu);
    expect(canSnapPartToRig(withCpu, cooler).allowed).toBe(true);
    expect(canSnapPartToRig(withCpu, ram).allowed).toBe(true);
    expect(canSnapPartToRig(withCpu, gpu).allowed).toBe(true);
  });

  it('unlocks AI skills progressively per model generation (Gen 1 TALK only, Gen 2 +HOMEWORK, Gen 3 +CODE)', () => {
    const base = createStarterTycoonState();

    const ev1 = evaluateFacility({ ...base, aiGen: 1, aiProgress: 0.4 });
    expect(ev1.skills.talk).toBeGreaterThan(0);
    expect(ev1.skills.homework).toBe(0);
    expect(ev1.skills.code).toBe(0);
    expect(ev1.skills.reading).toBe(0);
    expect(ev1.skills.planning).toBe(0);
    expect(ev1.skills.ideas).toBe(0);

    const ev2 = evaluateFacility({ ...base, aiGen: 2, aiProgress: 0.4 });
    expect(ev2.skills.talk).toBeGreaterThan(0);
    expect(ev2.skills.homework).toBeGreaterThan(0);
    expect(ev2.skills.code).toBe(0);

    const ev3 = evaluateFacility({ ...base, aiGen: 3, aiProgress: 0.4 });
    expect(ev3.skills.code).toBeGreaterThan(0);
    expect(ev3.skills.reading).toBe(0);
  });

  it('enforces exact 5-tier facility progression limits (Home -> Apartment -> Small/Large Warehouse -> Desert Hall)', () => {
    expect(SITE_BY_ID['home-room'].allowsOpenFrame).toBe(false);
    expect(SITE_BY_ID['home-room'].maxServerNodes).toBe(0);
    expect(SITE_BY_ID['home-room'].maxBoxFans).toBeGreaterThan(0);

    expect(SITE_BY_ID['apartment-studio'].allowsOpenFrame).toBe(true);
    expect(SITE_BY_ID['apartment-studio'].maxServerNodes).toBe(0);

    expect(SITE_BY_ID['small-warehouse'].allowsAirServers).toBe(true);
    expect(SITE_BY_ID['small-warehouse'].allowsLiquidServers).toBe(false);
    expect(SITE_BY_ID['small-warehouse'].maxServerNodes).toBe(8);
    expect(SITE_BY_ID['small-warehouse'].maxCracUnits).toBe(4);

    expect(SITE_BY_ID['large-warehouse'].allowsLiquidServers).toBe(true);
    expect(SITE_BY_ID['large-warehouse'].maxRacks).toBe(60);
    expect(SITE_BY_ID['large-warehouse'].hasIndustrialWallFans).toBe(true);

    expect(SITE_BY_ID['desert-hall'].allowsLiquidServers).toBe(true);
    expect(SITE_BY_ID['desert-hall'].requiresFiberSpine).toBe(true);
    expect(SITE_BY_ID['desert-hall'].maxRacks).toBeGreaterThanOrEqual(120);
  });

  it('enforces GPU minimum RAM dependency (Kinetix Nova 40 requires >= 32 GB RAM)', () => {
    const baseRig = createStarterTycoonState().rigs[0];
    const insufficientRamRig: RigBuild = {
      ...baseRig,
      chassisId: 'vektor-pro-tower',
      boardId: 'nexboard-d2',
      gpuIds: ['kinetix-nova-40'],
      ramIds: ['memcore-16'], // only 16 GB, Nova 40 needs 32 GB
      psuIds: ['voltforge-850'],
      fanIds: ['aerochill-140', 'aerochill-140'],
    };

    const failEval = validateAndEvaluateRig(insufficientRamRig, 25);
    expect(failEval.canBoot).toBe(false);
    expect(failEval.issues.some((i) => i.code === 'INSUFFICIENT_RAM')).toBe(true);

    const okRig = { ...insufficientRamRig, ramIds: ['memcore-32'] };
    const passEval = validateAndEvaluateRig(okRig, 25);
    expect(passEval.canBoot).toBe(true);
    expect(passEval.nominalTF).toBe(40);
  });

  it('detects underpowered PSU, missing cables, and thermal throttling', () => {
    const baseRig = createStarterTycoonState().rigs[0];
    const overloadedRig: RigBuild = {
      ...baseRig,
      chassisId: 'vektor-pro-tower',
      boardId: 'nexboard-d2',
      gpuIds: ['kinetix-nova-40', 'kinetix-nova-40'], // 900 W GPUs
      ramIds: ['memcore-32', 'memcore-32'],
      psuIds: ['voltforge-550'], // underpowered
      powerConnected: false,
    };

    const res = validateAndEvaluateRig(overloadedRig, 24);
    expect(res.canBoot).toBe(false);
    expect(res.issues.some((i) => i.code === 'PSU_UNDERPOWERED')).toBe(true);
    expect(res.issues.some((i) => i.code === 'NO_POWER_CABLE')).toBe(true);

    const hotRig: RigBuild = {
      ...overloadedRig,
      psuIds: ['voltforge-1200'],
      powerConnected: true,
      fanIds: [],
    };
    const hotEval = validateAndEvaluateRig(hotRig, 28);
    expect(hotEval.canBoot).toBe(true);
    expect(hotEval.chipTempC).toBeGreaterThanOrEqual(85);
    expect(hotEval.thermalFactor).toBeLessThan(1);

    const cooledEval = validateAndEvaluateRig(
      { ...hotRig, fanIds: ['aerochill-140', 'aerochill-140', 'aerochill-140'] },
      22
    );
    expect(cooledEval.chipTempC).toBeLessThan(hotEval.chipTempC);
    expect(cooledEval.effectiveTF).toBeGreaterThan(hotEval.effectiveTF);
  });

  it('requires HydroFlex Coolant Hose on Monolith R4-Hydro racks and exports to Feature 3', () => {
    const sandbox = createStarterSandboxState();
    const drySandbox = {
      ...sandbox,
      racks: sandbox.racks.map((rk) => ({ ...rk, coolantConnected: false })),
    };

    const dryEval = evaluateFacility(drySandbox);
    expect(dryEval.rackEvaluations[0].rackIssues.some((i) => i.code === 'RACK_COOLANT')).toBe(true);
    expect(dryEval.rackEvaluations[0].totalEffectiveTF).toBe(0);

    const wetEval = evaluateFacility(sandbox);
    expect(wetEval.rackEvaluations[0].totalEffectiveTF).toBeGreaterThan(50000);

    const rackPreset = exportBuilderToCoolingPreset(sandbox, wetEval, sandbox.racks[0].id);
    expect(rackPreset.source).toBe('imported-builder');
    expect(rackPreset.tdpWatts).toBeGreaterThan(5000);
    expect(rackPreset.recommendedCoolings).toContain('direct-to-chip');
  });

  it('advances Tycoon money and AI training progress with budget deduction', () => {
    const starter = createStarterTycoonState();
    const evalActive = evaluateFacility(starter);
    expect(evalActive.trainingCostPerMin).toBeGreaterThan(0);
    expect(evalActive.netIncomePerMin).toBeGreaterThan(0);

    const paused = { ...starter, trainingActive: false };
    const evalPaused = evaluateFacility(paused);
    expect(evalPaused.trainingCostPerMin).toBe(0);
    expect(evalPaused.netIncomePerMin).toBeGreaterThan(evalActive.netIncomePerMin);

    const { nextState } = tickBuilderSimulation(starter, 4);
    expect(nextState.money).toBeGreaterThan(starter.money);
    expect(nextState.aiProgress).toBeGreaterThan(starter.aiProgress);
  });

  it('validates 3D room grid placement, wall bounds, AABB collisions, 90° rotation, and furniture spawning', () => {
    const starter = createStarterTycoonState();
    const rigId = starter.rigs[0].id;
    expect((starter.furniture ?? []).length).toBeGreaterThan(0);

    // Out-of-bounds wall collision
    const outOfBounds = validateGridPlacement(starter, rigId, 'rig', { x: 99, z: 0, rot: 0 });
    expect(outOfBounds.valid).toBe(false);

    // Rotation swaps footprint width & depth cleanly
    const fp0 = getEntityFootprint(starter, rigId, 'rig', 0);
    const fp90 = getEntityFootprint(starter, rigId, 'rig', 90);
    expect(fp0.w).toBeCloseTo(fp90.d, 3);
    expect(fp0.d).toBeCloseTo(fp90.w, 3);

    // Find open spot & move entity
    const open = findOpenFloorSpot(starter, 'furn-mini-fridge');
    const moved = moveEntityOnGrid(starter, rigId, 'rig', { x: open.x, z: open.z, rot: 90 });
    expect(moved.rigs[0].gridPos).toEqual({ x: open.x, z: open.z, rot: 90 });

    // Non-walkable furniture blocks overlapping PC placement
    const shelf = (starter.furniture ?? []).find((f) => f.partId === 'furn-storage-shelf');
    if (shelf) {
      const overlap = validateGridPlacement(moved, rigId, 'rig', shelf.gridPos);
      expect(overlap.valid).toBe(false);
    }
  });
});
