import { describe, it, expect } from 'vitest';
import {
  buildCompanyOnProperty,
  buyElementProperty,
  createDefaultTeams,
  createInitialGameState,
  finalizeAuction,
  placeAuctionBid,
  rejectAuction,
  startElementAuction,
} from '../engine/gameActions';
import { ELEMENTS_BY_ID, ELEMENTS_LIST, TILES_BY_PATH_INDEX } from '../engine/gameEngine';
import { getCenterElementGridCoord } from '../components/board3d/boardCoordinates';
import {
  buildHundOrbitalBoxes,
  parseExpandedElectronSubshells,
} from '../utils/electronConfig';
import {
  getAllVerifiedNuclides,
  getIsobarsByMassNumber,
  getIsotonesByNeutronCount,
  getIsotopesForElement,
  getMostAbundantNuclide,
} from '../data/isotopes';
import { getElementDossier } from '../data/elementDossier';
import {
  buildNucleusCluster3D,
  computeAtomicVisualMetrics,
  evaluateSignedSphericalHarmonic,
  getEffectiveAtomicRadiusPm,
  sampleQuantumProbabilityCloud,
} from '../utils/quantumWavefunctions';
import { computePeriodicTableHighlights } from '../components/PeriodicTableExplorer';
import { COMPOUND_CATEGORIES, COMPOUNDS_DATABASE } from '../data/compounds';
import {
  COMPOUND_STRUCTURES,
  getCompoundStructure3D,
} from '../data/compoundStructures';
import {
  ensureVisibleBodyColor,
  getContainerStackAudit,
  normalizeGlassTint,
  resolveContainerArchetype,
  ResolvedContainerArchetype,
} from '../components/compound-explorer/PackagingSampleScene3D';
import {
  EVERYDAY_REACTIONS,
  REACTION_CATEGORIES,
  computeBunsenCombustionMetrics,
  computeStomachPhGaugeMetrics,
  getReactionPhase,
} from '../components/chemistry-tools/everydayReactionsData';
import { getReaction3DAssemblyAudit } from '../components/chemistry-tools/EverydayReactionScene3D';
import {
  COOLANT_BOILING_POINT_C,
  INITIAL_FUSION_PLASMA_STATE,
  WIRE_TERMINALS_7,
  applySkillCheckResult,
  createRandomSkillCheckLayout,
  createShuffledRightTerminals,
  evaluateCircularSkillCheckAngle,
  evaluateFusionIgnition,
  stepFusionPlasma,
  stepReactorPhysics,
} from '../components/chemistry-tools/nuclear/nuclearPhysics';
import {
  DIAGNOSTIC_TESTS_META,
  MYSTERY_SUBSTANCES,
  computeDetectiveScore,
  matchesMysterySubstanceGuess,
  pickMysteryCase,
} from '../components/chemistry-tools/mysterySubstanceData';
import { getMysteryVial3DAssemblyAudit } from '../components/chemistry-tools/MysterySampleVial3D';
import {
  computeTitrationPh,
  createTitrationTrial,
  evaluateTitrationState,
} from '../components/chemistry-tools/titrationPhysics';
import { getTitration3DAssemblyAudit } from '../components/chemistry-tools/TitrationLab3D';
import {
  PHASE_PRESETS,
  PHASE_SUBSTANCES,
  classifySubstancePhase,
  getMeltingTempK,
} from '../components/chemistry-tools/phaseDiagramData';
import { getPhaseChamber3DAssemblyAudit } from '../components/chemistry-tools/PhaseChamberLab';
import {
  RADIOMETRIC_SPECIMENS,
  computeGeigerCpmAtDistance,
  computeRemainingFraction,
  evaluateSpecimenWithIsotope,
  generate100AtomDecaySchedule,
} from '../components/chemistry-tools/radiometricData';
import { getRadiometricCluster3DAssemblyAudit } from '../components/chemistry-tools/RadiometricDatingLab';
import { getTokamak3DAssemblyAudit } from '../components/chemistry-tools/nuclear/FusionTokamak3D';
import { getPowerPlant3DAssemblyAudit } from '../components/chemistry-tools/nuclear/PowerPlant3D';
import {
  ATOMIC_THEORIES,
  computeNuclideStats,
  generateQuantumConfigForZ,
} from '../components/chemistry-material/chemistryMaterialData';
import {
  buildShellPauliOrbitPlan,
  computeLocalPlanarElectronPosition,
} from '../components/electron-visualization/OrbitalVisualizer3D';
import {
  ELECTRON_AFFINITY_DATA_Z1_86,
  getElectronegativityHeatmapColor,
  IONIZATION_ENERGY_DATA_Z1_20,
  PAULING_EN_BY_Z,
} from '../components/chemistry-material/PeriodicTrendVisualizations';
import {
  buildSloshWavePaths,
  deriveFlaskReagentPalette,
} from '../components/ui/InteractiveErlenmeyerFlask';
import {
  computeMadelungReturnGeometry,
  NOBLE_GAS_BLOCK_TABLE,
} from '../components/chemistry-material/SubTabQuantumConfig';
import { buildSyncedFluidPalette } from '../components/ui/GalaxyBackground';
import {
  playCompoundReactionSound,
  playFlameDipSizzleSound,
  playFlaskSwirlSound,
} from '../utils/sound';
import {
  analyzeChemicalBond,
  ATOMIC_SPECTRUM_PROFILES,
  AVOGADRO_NUMBER,
  buildElementComparison,
  computeBlindChallengePoints,
  computeMolarMassAnalysis,
  computePhotonMetrics,
  convertStoichiometry,
  FLAME_ACTIVE_PROFILES,
  getAtomicSpectrumProfile,
  getBlindChallengeScopeElements,
  getFlameTestProfile,
  matchesElementGuess,
  parseChemicalFormula,
  wavelengthToRgbHex,
} from '../components/chemistry-tools/chemistryToolsData';
import {
  FLUID_THEME_OPTIONS,
  resolveFluidPalette,
  searchScienceHub,
} from '../types/hub';
import {
  AIRFOIL_PROFILES,
  buildNacaAirfoilPoints,
  computeAirfoilTelemetry,
  evaluateAirfoilFlowField,
} from '../components/physics-lab/aerodynamicsPhysics';
import {
  computeAirDensityKgM3,
  computeMaxSurfaceTempC,
  sampleCfdPressureRgb,
  sampleCfdThermalRgb,
  sampleCfdVelocityRgb,
  sampleCfdVorticityRgb,
} from '../components/physics-lab/cfdColorMap';
import {
  PRESET_2D_LIST,
  WindTunnel2DSolver,
} from '../components/physics-lab/windTunnel2DSolver';
import {
  PRESET_3D_LIST,
  applySurfaceCfdMap,
  buildExtruded2DModel,
  buildPreset3DModel,
  disposeObject3D,
  getWindTunnel3DAssemblyAudit,
} from '../components/physics-lab/windTunnel3DModels';
import {
  SliceFieldMode3D,
  SlicePlaneAxis3D,
  StreamlineRakeMode3D,
  buildBvhRk4FlowField,
} from '../components/physics-lab/windTunnel3DFlow';
import { computeAerodynamicsCalculator } from '../components/physics-lab/AerodynamicsTheorySection';
import {
  THEORY_DATA,
  clearWikipediaPortraitCache,
  fetchWikipediaPortrait,
} from '../components/physics-lab/PhysicsTheoryPanel';
import {
  computeGeometricOpticsState,
  computeVisionDefectCorrection,
} from '../components/physics-lab/OpticsTheorySection';
import {
  MAZE_DIFFICULTY_META,
  MazeDifficulty,
  generateLaserMazeLevel,
  reflectDirection,
  traceLaserMaze,
  withSolvedMirrors,
} from '../components/physics-lab/laserMazeEngine';
import {
  PINPOINT_STAR_RADIUS,
  PINPOINT_TARGET_RADIUS,
  PINPOINT_UNIT_RADIUS,
  buildGeoGebraCoordinates,
  computeAiShotExpression,
  createArenaMatch,
  getActiveUnit,
  isPointInObstacleSolid,
  parseMathExpression,
  simulateFunctionShot,
} from '../components/math-lab/functionWarsEngine';
import {
  MID_FLIGHT_CHEAT_TABLE,
  SPECIAL_FUNCTION_TACTICS,
  buildAmplitudeFormula,
  buildBunkerBusterFormula,
  buildCoreCosFormula,
  buildCoreLinearFormula,
  buildCoreSinFormula,
  buildCoreTanFormula,
  buildDirectionSlopeFormula,
  buildFrequencyFormula,
  buildGaussianBumpFormula,
  buildSharpVTurnFormula,
  buildShiftTurnFormula,
  buildSmoothLaneSwitchFormula,
} from '../components/math-lab/FunctionWarsGuideDeck';
import {
  FEATURED_PRO_SHOT,
  PRIMARY_QUICK_INSERT_PILLS,
  QUICK_INSERT_PILLS,
  SECONDARY_QUICK_INSERT_PILLS,
  SECRET_GEOGEBRA_FORMULAS,
  SECRET_GEOGEBRA_PASSCODE,
  SMALL_FORMULAS_TO_TRY,
  shouldShowTurnTimer,
} from '../components/math-lab/FunctionWarsGame';
import {
  GRAVITY_REFERENCES,
  computeGravitationalTimeDilation,
} from '../components/physics-lab/GravityTheorySection';
import {
  COSMOLOGY_MODELS,
  DEFAULT_WARP_PARAMS,
  PROXIMA_CENTAURI_LY,
  WARP_ENERGY_HISTORY,
  WHAT_IS_SPACE_ERAS,
  computeLorentzFactor,
  computeWarpTelemetry,
  evaluateAlcubierreEnergyDensity,
  evaluateAlcubierreExpansionTheta,
  evaluateAlcubierreShape,
  evaluateAlcubierreShapeDerivative,
} from '../components/physics-lab/warpCosmologyPhysics';
import * as THREE from 'three';
import {
  OPTICS_PRESETS,
  buildOpticsPreset,
  computeDispersiveIndex,
  computeSnellLaw,
  traceOpticalScene,
  wavelengthToHex,
} from '../components/physics-lab/opticsPhysics';
import {
  ARENA_HALF_EXTENT,
  GRAVITY_PRESETS,
  GravityFxEvent,
  computeGravityTelemetry,
  computeSpacetimeDepression,
  createGravityPreset,
  createLaunchedSatellite,
  createSandboxBody,
  stepGravitySystem,
  triggerStellarDeath,
} from '../components/physics-lab/gravityPhysics';
import {
  WAVE_MODES,
  WaveTank2DSolver,
  computeDopplerTelemetry,
  computeStandingWaveHudMetrics,
  computeStandingWaveOmegaRadSec,
  computeStandingWaveProfile,
} from '../components/physics-lab/wavePhysics';
import {
  DEFAULT_OCEAN_PARAMS,
  OCEAN_PRESETS,
  OCEAN_WAVE_MODES,
  buildGpuOceanUniformPack,
  computeAiryDispersion,
  computeCoupledHsFromWindAndDepth,
  computeDepthBreakingCapHs,
  computeOceanTelemetry,
  computeRayleighExceedance,
  computeRayleighWavePdf,
  computeVesselBuoyancy4Point,
  sampleWaveHeight,
  computeShoalingFactor,
  computeWaveCalculator,
  computeWindKnotsFromTargetHs,
  evaluateOceanElevation,
  getBeaufortScaleInfo,
  getWindCompassInfo,
  sampleAiryParticleOrbits,
  sampleGerstnerOceanPoint,
  sampleOceanSurface,
} from '../components/physics-lab/oceanWavePhysics';
import { getOceanPreset3DAssemblyAudit } from '../components/physics-lab/oceanPresets3D';
import { WAVE_SCIENTIFIC_REFERENCES } from '../components/physics-lab/WaveTheorySection';
import {
  computeFaradayInduction,
  computeLorentzTelemetry,
  computeLorentzTrajectory3D,
  computeSolenoidCoreFieldMT,
} from '../components/physics-lab/electromagnetismPhysics';
import {
  PLANET_GRAVITY_PRESETS,
  computeBallisticTrajectory,
  computeChaosDivergenceDeg,
  createChaosPendulumSet,
  stepDoublePendulumArm,
} from '../components/physics-lab/mechanicsPhysics';
import {
  applyProcessConstraint,
  computeIdealGasState,
  computeSpeedHistogram,
  createGasParticles,
  evaluateMaxwellBoltzmannPdf,
  stepGasParticles,
} from '../components/physics-lab/thermodynamicsPhysics';
import {
  DEFAULT_BUILDING_A,
  DEFAULT_BUILDING_B,
  EARTHQUAKE_PRESETS,
  computeEpicenterDistanceKm,
  computeMagnitudeEnergyRatio,
  computeMmiFromPga,
  computeNaturalFrequencyHz,
  computePgaFromMw,
  computeResponseSpectrumCurve,
  createBuildingRuntimeState,
  stepBuildingMDOF,
  synthesizeGroundMotion,
} from '../components/physics-lab/earthquakePhysics';

describe('V2 Local Multiplayer Auction System', () => {
  function setupOwnedCleanElement() {
    let state = createInitialGameState(createDefaultTeams(3));
    const feTile = Object.values(TILES_BY_PATH_INDEX).find((t) => t.atomicNumber === 26)!; // Fe
    state = {
      ...state,
      teams: state.teams.map((t, idx) =>
        idx === 0 ? { ...t, position: feTile.pathIndex } : t
      ),
      phase: 'ELEMENT_PURCHASE',
    };
    state = buyElementProperty(state, 'team_1', feTile.tileId).state;
    state = buildCompanyOnProperty(state, 'team_1', feTile.tileId).state;
    return { state, feTile, feElement: ELEMENTS_BY_ID[26] };
  }

  it('enforces 70% floor, blocks self-bids & over-balance bids, and handles upward + downward bid revisions', () => {
    const { state, feTile, feElement } = setupOwnedCleanElement();
    const expectedMinKK = Math.ceil((feElement.basePriceKK * 0.7) / 100) * 100;

    const started = startElementAuction(state, 'team_1', feTile.tileId);
    expect(started.ok).toBe(true);
    expect(started.state.activeAuction?.minimumBidKK).toBe(expectedMinKK);
    expect(started.state.activeAuction?.highestBidderTeamId).toBeNull();

    // Cannot start a second concurrent auction
    const doubleStart = startElementAuction(started.state, 'team_1', feTile.tileId);
    expect(doubleStart.ok).toBe(false);

    // Seller cannot bid on their own property
    const selfBid = placeAuctionBid(started.state, 'team_1', expectedMinKK + 500);
    expect(selfBid.ok).toBe(false);

    // Negative / zero / below-70%-floor / above-balance bids are rejected
    expect(placeAuctionBid(started.state, 'team_2', -500).ok).toBe(false);
    expect(placeAuctionBid(started.state, 'team_2', 0).ok).toBe(false);
    expect(placeAuctionBid(started.state, 'team_2', expectedMinKK - 100).ok).toBe(false);
    expect(placeAuctionBid(started.state, 'team_2', 9999999).ok).toBe(false);

    // Team 2 bids 4,000 KK -> becomes highest bidder
    const bid2 = placeAuctionBid(started.state, 'team_2', Math.max(expectedMinKK, 4000));
    expect(bid2.ok).toBe(true);
    expect(bid2.state.activeAuction?.highestBidderTeamId).toBe('team_2');
    expect(bid2.state.activeAuction?.currentBidKK).toBe(Math.max(expectedMinKK, 4000));

    // Team 3 bids higher (5,500 KK) -> takes the lead
    const highBid = Math.max(expectedMinKK + 1500, 5500);
    const bid3 = placeAuctionBid(bid2.state, 'team_3', highBid);
    expect(bid3.ok).toBe(true);
    expect(bid3.state.activeAuction?.highestBidderTeamId).toBe('team_3');
    expect(bid3.state.activeAuction?.currentBidKK).toBe(highBid);

    // Team 3 lowers its offer below Team 2 -> leader MUST recompute back to Team 2
    const loweredOffer = Math.max(expectedMinKK, 3200);
    const lowerBid3 = placeAuctionBid(bid3.state, 'team_3', loweredOffer);
    expect(lowerBid3.ok).toBe(true);
    expect(lowerBid3.state.activeAuction?.offersByTeam?.['team_3']).toBe(loweredOffer);
    expect(lowerBid3.state.activeAuction?.highestBidderTeamId).toBe('team_2');
    expect(lowerBid3.state.activeAuction?.currentBidKK).toBe(Math.max(expectedMinKK, 4000));
    expect(lowerBid3.state.activeAuction?.revisionHistory?.[0].action).toBe('decrease');
  });

  it('settles accepted auction cleanly once and allows seller rejection with zero money/deed transfer', () => {
    const { state, feTile, feElement } = setupOwnedCleanElement();
    const minBid = Math.ceil((feElement.basePriceKK * 0.7) / 100) * 100;
    const started = startElementAuction(state, 'team_1', feTile.tileId).state;
    const bidded = placeAuctionBid(started, 'team_2', minBid + 600).state;

    // 1. Seller Rejects -> no ownership or money change
    const sellerBalBefore = bidded.teams[0].balanceKK;
    const buyerBalBefore = bidded.teams[1].balanceKK;
    const rejected = rejectAuction(bidded);
    expect(rejected.ok).toBe(true);
    expect(rejected.state.activeAuction).toBeNull();
    expect(rejected.state.phase).toBe('TURN_END');
    expect(rejected.state.properties[feTile.tileId].ownerTeamId).toBe('team_1');
    expect(rejected.state.teams[0].balanceKK).toBe(sellerBalBefore);
    expect(rejected.state.teams[1].balanceKK).toBe(buyerBalBefore);
    expect(rejected.state.events[0].type).toBe('AUCTION_REJECTED');

    // 2. Restart auction, bid again, and Seller Accepts -> clean transfer
    const restarted = startElementAuction(rejected.state, 'team_1', feTile.tileId).state;
    const finalBidAmount = minBid + 900;
    const biddedAgain = placeAuctionBid(restarted, 'team_2', finalBidAmount).state;
    const accepted = finalizeAuction(biddedAgain);

    expect(accepted.ok).toBe(true);
    expect(accepted.state.activeAuction).toBeNull();
    expect(accepted.state.properties[feTile.tileId].ownerTeamId).toBe('team_2');
    expect(accepted.state.properties[feTile.tileId].smallCompanies).toBe(0);
    expect(accepted.state.properties[feTile.tileId].hasLargeCompany).toBe(false);
    expect(accepted.state.teams[0].balanceKK).toBe(sellerBalBefore + finalBidAmount);
    expect(accepted.state.teams[1].balanceKK).toBe(buyerBalBefore - finalBidAmount);

    // Duplicate settlement is blocked
    expect(finalizeAuction(accepted.state).ok).toBe(false);
  });
});

describe('V2 3D Central Periodic Table, Electrons & Isotopes Data Integrity', () => {
  it('places all 118 elements into unique grid coordinates with separated Lanthanides & Actinides', () => {
    const seenCells = new Set<string>();

    ELEMENTS_LIST.forEach((el) => {
      expect(el.symbol.length).toBeGreaterThan(0);
      expect(el.nameEn.length).toBeGreaterThan(0);
      expect(el.atomicMassDisplay.length).toBeGreaterThan(0);

      const coord = getCenterElementGridCoord(el);
      expect(coord.col).toBeGreaterThanOrEqual(1);
      expect(coord.col).toBeLessThanOrEqual(18);
      expect(coord.atlasCol).toBeGreaterThanOrEqual(0);
      expect(coord.atlasCol).toBeLessThan(18);
      expect(coord.atlasRow).toBeGreaterThanOrEqual(0);
      expect(coord.atlasRow).toBeLessThan(10);

      const cellKey = `${coord.atlasCol}-${coord.atlasRow}`;
      expect(seenCells.has(cellKey)).toBe(false);
      seenCells.add(cellKey);

      if (el.atomicNumber >= 57 && el.atomicNumber <= 71) {
        expect(coord.atlasRow).toBe(8);
      } else if (el.atomicNumber >= 89 && el.atomicNumber <= 103) {
        expect(coord.atlasRow).toBe(9);
      } else {
        // Group 3 Period 6 and 7 must stay open for La-Lu / Ac-Lr markers
        expect(coord.atlasRow === 5 && coord.col === 3).toBe(false);
        expect(coord.atlasRow === 6 && coord.col === 3).toBe(false);
      }
    });

    expect(seenCells.size).toBe(118);
  });

  it('parses Aufbau electron subshells for all 118 elements matching atomic numbers and Hund spin rules', () => {
    ELEMENTS_LIST.forEach((el) => {
      const parsed = parseExpandedElectronSubshells(el.expandedElectronConfig);
      expect(parsed.subshells.length).toBeGreaterThan(0);
      expect(parsed.totalElectrons).toBe(el.atomicNumber);
      expect(parsed.valenceElectrons).toBeGreaterThan(0);
    });

    // Hund's rule verification: d6 has 5 orbitals -> 5 up-spins, 1 down-spin
    const d6 = buildHundOrbitalBoxes('d', 6);
    expect(d6).toHaveLength(5);
    expect(d6.filter((b) => b.up).length).toBe(5);
    expect(d6.filter((b) => b.down).length).toBe(1);

    // Hund's rule verification: p3 has 3 unpaired up-spins
    const p3 = buildHundOrbitalBoxes('p', 3);
    expect(p3).toEqual([
      { up: true, down: false },
      { up: true, down: false },
      { up: true, down: false },
    ]);
  });

  it('provides verified isotope nuclides without fabricating missing elements', () => {
    for (const z of [1, 6, 8, 26, 92, 118]) {
      const dataset = getIsotopesForElement(z);
      expect(dataset.coverage).toBe('verified');
      expect(dataset.records.length).toBeGreaterThan(0);
      dataset.records.forEach((iso) => {
        expect(iso.massNumber).toBeGreaterThanOrEqual(z);
        expect(Number(iso.atomicMassU)).toBeGreaterThan(0);
      });
    }

    const uncatalogued = getIsotopesForElement(115);
    expect(uncatalogued.coverage).toBe('unavailable');
    expect(uncatalogued.records).toEqual([]);
  });

  it('resolves most abundant nuclides, cross-element Isobars (same A), and Isotones (same N)', () => {
    expect(getMostAbundantNuclide(6)?.massNumber).toBe(12); // ¹²C 98.93%
    expect(getMostAbundantNuclide(18)?.massNumber).toBe(40); // ⁴⁰Ar 99.6035%
    expect(getMostAbundantNuclide(26)?.massNumber).toBe(56); // ⁵⁶Fe 91.754%
    expect(getMostAbundantNuclide(92)?.massNumber).toBe(238); // ²³⁸U 99.2742%
    expect(getMostAbundantNuclide(115)).toBeNull();

    // Isobars: same mass number A across different Z
    const isobars14 = getIsobarsByMassNumber(14);
    expect(isobars14.map((n) => n.atomicNumber)).toEqual([6, 7]); // ¹⁴C, ¹⁴N

    const isobars40 = getIsobarsByMassNumber(40);
    expect(isobars40.map((n) => n.atomicNumber)).toEqual([18, 19, 20]); // ⁴⁰Ar, ⁴⁰K, ⁴⁰Ca

    // Isotones: same neutron count N = A - Z across different Z
    const isotones8 = getIsotonesByNeutronCount(8);
    expect(isotones8.map((n) => n.atomicNumber)).toEqual([6, 7, 8]); // ¹⁴C, ¹⁵N, ¹⁶O

    const isotones20 = getIsotonesByNeutronCount(20);
    expect(isotones20.map((n) => n.atomicNumber)).toEqual([16, 17, 18, 19, 20]); // ³⁶S..⁴⁰Ca

    // Verify mathematical identity A = Z + N for all nuclide entries
    getAllVerifiedNuclides().forEach((n) => {
      expect(n.massNumber).toBe(n.atomicNumber + n.neutronCount);
      expect(n.neutronCount).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('V2 3D Compound Geometry & Stoichiometry Verification', () => {
  function countBySymbol(compoundId: string): Record<string, number> {
    const struct = getCompoundStructure3D(compoundId)!;
    const counts: Record<string, number> = {};
    struct.atoms.forEach((a) => {
      counts[a.symbol] = (counts[a.symbol] || 0) + 1;
    });
    return counts;
  }

  it('provides valid 3D atomic coordinates and connectivity for all compounds in COMPOUNDS_DATABASE', () => {
    COMPOUNDS_DATABASE.forEach((compound) => {
      const struct = getCompoundStructure3D(compound.id);
      expect(struct).toBeDefined();
      expect(struct!.atoms.length).toBeGreaterThan(0);
      if (struct!.atoms.length > 1) {
        expect(struct!.bonds.length).toBeGreaterThan(0);
      }

      struct!.atoms.forEach((atom) => {
        expect(Number.isFinite(atom.x)).toBe(true);
        expect(Number.isFinite(atom.y)).toBe(true);
        expect(Number.isFinite(atom.z)).toBe(true);
        expect(atom.atomicNumber).toBeGreaterThan(0);
      });

      struct!.bonds.forEach((bond) => {
        expect(bond.from).toBeGreaterThanOrEqual(0);
        expect(bond.from).toBeLessThan(struct!.atoms.length);
        expect(bond.to).toBeGreaterThanOrEqual(0);
        expect(bond.to).toBeLessThan(struct!.atoms.length);
        expect(bond.from).not.toBe(bond.to);

        const a = struct!.atoms[bond.from];
        const b = struct!.atoms[bond.to];
        const dist = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        expect(dist).toBeGreaterThan(0.5);
        expect(dist).toBeLessThan(4.5);
      });
    });

    expect(Object.keys(COMPOUND_STRUCTURES).length).toBe(COMPOUNDS_DATABASE.length);
  });

  it('models Caffeine (C8H10N4O2) and Glucose (C6H12O6) with exact 24-atom stoichiometry', () => {
    const caffeineCounts = countBySymbol('c8h10n4o2');
    expect(caffeineCounts).toEqual({ C: 8, H: 10, N: 4, O: 2 });
    const caffeine = getCompoundStructure3D('c8h10n4o2')!;
    expect(caffeine.representation).toBe('covalent');
    expect(caffeine.bonds.filter((b) => b.order === 2).length).toBeGreaterThanOrEqual(4);

    const glucoseCounts = countBySymbol('c6h12o6');
    expect(glucoseCounts).toEqual({ C: 6, H: 12, O: 6 });
    const glucose = getCompoundStructure3D('c6h12o6')!;
    expect(glucose.representation).toBe('covalent');
    expect(glucose.bonds.length).toBe(24);
  });

  it('models ionic lattices (Fe2O3, CuSO4, AgNO3, KMnO4, NaCl) and covalent network (SiO2) accurately', () => {
    const fe2o3 = getCompoundStructure3D('fe2o3')!;
    expect(fe2o3.representation).toBe('ionic_lattice');
    const fe2o3Counts = countBySymbol('fe2o3');
    expect(fe2o3Counts.Fe * 3).toBe(fe2o3Counts.O * 2);

    const sio2 = getCompoundStructure3D('sio2')!;
    expect(sio2.representation).toBe('covalent_network');
    expect(sio2.atoms.length).toBeGreaterThanOrEqual(15);
    expect(sio2.bonds.every((b) => b.order === 'network')).toBe(true);

    const cuso4 = getCompoundStructure3D('cuso4')!;
    expect(cuso4.representation).toBe('ionic_lattice');
    const cuCounts = countBySymbol('cuso4');
    expect(cuCounts.S).toBe(cuCounts.Cu);
    expect(cuCounts.O).toBe(cuCounts.Cu * 4);

    const agno3 = getCompoundStructure3D('agno3')!;
    expect(agno3.representation).toBe('ionic_lattice');
    const agCounts = countBySymbol('agno3');
    expect(agCounts.N).toBe(agCounts.Ag);
    expect(agCounts.O).toBe(agCounts.Ag * 3);

    const kmno4 = getCompoundStructure3D('kmno4')!;
    expect(kmno4.representation).toBe('ionic_lattice');
    const kCounts = countBySymbol('kmno4');
    expect(kCounts.Mn).toBe(kCounts.K);
    expect(kCounts.O).toBe(kCounts.K * 4);
  });
});

describe('V2 3D Electron Lab: Packed Nucleons, Quantum Wavefunctions & 118-Element Dossier', () => {
  it('packs mass-accurate 3D proton/neutron clusters cleanly inside the 1s shell for all 118 elements', () => {
    const hCluster = buildNucleusCluster3D(1, 0);
    expect(hCluster.particles).toHaveLength(1);
    expect(hCluster.particles[0].kind).toBe('p');

    const clCluster = buildNucleusCluster3D(17, 18);
    expect(clCluster.particles.filter((p) => p.kind === 'p')).toHaveLength(17);
    expect(clCluster.particles.filter((p) => p.kind === 'n')).toHaveLength(18);
    expect(clCluster.outerRadius).toBeLessThan(0.5);

    ELEMENTS_LIST.forEach((el) => {
      const nCount = Math.max(0, Math.round(el.massValueForPricing) - el.atomicNumber);
      const cluster = buildNucleusCluster3D(el.atomicNumber, nCount);
      expect(cluster.particles.filter((p) => p.kind === 'p')).toHaveLength(el.atomicNumber);
      expect(cluster.particles.filter((p) => p.kind === 'n')).toHaveLength(nCount);
      // Innermost Bohr 1s shell is r = 0.82
      expect(cluster.outerRadius).toBeLessThan(0.5);

      // Verify full 360-degree spherical symmetry (centroid near origin, no crescent gap)
      const totalA = cluster.particles.length;
      const meanX = cluster.particles.reduce((s, p) => s + p.x, 0) / totalA;
      const meanY = cluster.particles.reduce((s, p) => s + p.y, 0) / totalA;
      const meanZ = cluster.particles.reduce((s, p) => s + p.z, 0) / totalA;
      expect(Math.hypot(meanX, meanY, meanZ)).toBeLessThan(0.05);

      if (totalA >= 12) {
        expect(cluster.particles.some((p) => p.x > 0.05)).toBe(true);
        expect(cluster.particles.some((p) => p.x < -0.05)).toBe(true);
        expect(cluster.particles.some((p) => p.y > 0.05)).toBe(true);
        expect(cluster.particles.some((p) => p.y < -0.05)).toBe(true);
        expect(cluster.particles.some((p) => p.z > 0.05)).toBe(true);
        expect(cluster.particles.some((p) => p.z < -0.05)).toBe(true);
      }
    });
  });

  it('evaluates signed spherical harmonics and dense 6,000+ Monte Carlo probability clouds', () => {
    // 2p_z: positive along +y (theta=0), negative along -y (theta=pi)
    expect(evaluateSignedSphericalHarmonic(1, 0, 0, 0)).toBeGreaterThan(0.5);
    expect(evaluateSignedSphericalHarmonic(1, 0, Math.PI, 0)).toBeLessThan(-0.5);

    // 4f_{m=1} has both positive and negative lobes across hemispheres
    expect(evaluateSignedSphericalHarmonic(3, 1, Math.PI / 4, 0)).toBeGreaterThan(0);
    expect(evaluateSignedSphericalHarmonic(3, 1, Math.PI / 4, Math.PI)).toBeLessThan(0);

    const cloud = sampleQuantumProbabilityCloud(3, 2, 0, 8500);
    expect(cloud.count).toBeGreaterThanOrEqual(6000);
    expect(cloud.positions.length).toBe(cloud.count * 3);
    expect(cloud.colors.length).toBe(cloud.count * 3);
    for (let i = 0; i < 60; i++) {
      expect(Number.isFinite(cloud.positions[i])).toBe(true);
    }
  });

  it('provides complete bilingual (ID & EN) discovery, applications, and trivia dossier for all 118 elements', () => {
    for (let z = 1; z <= 118; z++) {
      const entry = getElementDossier(z);
      expect(entry).not.toBeNull();
      expect(entry!.history.id.trim().length).toBeGreaterThan(20);
      expect(entry!.history.en.trim().length).toBeGreaterThan(20);
      expect(entry!.applications.id.trim().length).toBeGreaterThan(20);
      expect(entry!.applications.en.trim().length).toBeGreaterThan(20);
      expect(entry!.funFact.id.trim().length).toBeGreaterThan(20);
      expect(entry!.funFact.en.trim().length).toBeGreaterThan(20);
    }

    // Chlorine bertholite check
    const cl = getElementDossier(17)!;
    expect(cl.funFact.id.toLowerCase()).toContain('bertholite');
    expect(cl.funFact.en.toLowerCase()).toContain('bertholite');
  });
});

describe('Periodic Table Interactive Group & Period Highlighting', () => {
  const baseParams = {
    elements: ELEMENTS_LIST,
    searchQuery: '',
    selectedCategoryFilter: null as string | null,
    selectedGroupFilter: null as number | null,
    periodFilter: 'all',
    blockFilter: 'all',
    hoveredGroup: null as number | null,
    hoveredPeriod: null as number | null,
    hoveredSeries: null as 'Lantanida' | 'Aktinida' | null,
  };

  it('highlights Group 3 elements plus both 57–71 and 89–103 placeholders without dimming them', () => {
    const res = computePeriodicTableHighlights({
      ...baseParams,
      hoveredGroup: 3,
    });
    expect(res.isPreviewActive).toBe(true);
    expect(res.matchedAtomicNumbers?.has(21)).toBe(true); // Sc
    expect(res.matchedAtomicNumbers?.has(39)).toBe(true); // Y
    expect(res.matchedAtomicNumbers?.has(1)).toBe(false); // H dimmed
    expect(res.isLanthanidePlaceholderDimmed).toBe(false);
    expect(res.isActinidePlaceholderDimmed).toBe(false);

    const group18 = computePeriodicTableHighlights({
      ...baseParams,
      selectedGroupFilter: 18,
    });
    expect(group18.hasLockedFilter).toBe(true);
    expect(group18.matchedAtomicNumbers?.has(2)).toBe(true); // He
    expect(group18.matchedAtomicNumbers?.has(18)).toBe(true); // Ar
    expect(group18.matchedAtomicNumbers?.has(17)).toBe(false); // Cl
    expect(group18.isLanthanidePlaceholderDimmed).toBe(true);
    expect(group18.isActinidePlaceholderDimmed).toBe(true);
  });

  it('includes all Lanthanides (57–71) and placeholder for Period 6, and Actinides (89–103) and placeholder for Period 7', () => {
    const p6 = computePeriodicTableHighlights({
      ...baseParams,
      periodFilter: '6',
    });
    expect(p6.matchedAtomicNumbers?.has(55)).toBe(true); // Cs
    expect(p6.matchedAtomicNumbers?.has(57)).toBe(true); // La
    expect(p6.matchedAtomicNumbers?.has(71)).toBe(true); // Lu
    expect(p6.matchedAtomicNumbers?.has(86)).toBe(true); // Rn
    expect(p6.matchedAtomicNumbers?.has(89)).toBe(false); // Ac
    expect(p6.isLanthanidePlaceholderDimmed).toBe(false);
    expect(p6.isActinidePlaceholderDimmed).toBe(true);

    const p7 = computePeriodicTableHighlights({
      ...baseParams,
      hoveredPeriod: 7,
    });
    expect(p7.matchedAtomicNumbers?.has(87)).toBe(true); // Fr
    expect(p7.matchedAtomicNumbers?.has(89)).toBe(true); // Ac
    expect(p7.matchedAtomicNumbers?.has(103)).toBe(true); // Lr
    expect(p7.matchedAtomicNumbers?.has(118)).toBe(true); // Og
    expect(p7.matchedAtomicNumbers?.has(57)).toBe(false); // La
    expect(p7.isLanthanidePlaceholderDimmed).toBe(true);
    expect(p7.isActinidePlaceholderDimmed).toBe(false);
  });

  it('combines locked Group + Period + Category via intersection, while hover preview temporarily overrides', () => {
    const locked = computePeriodicTableHighlights({
      ...baseParams,
      selectedGroupFilter: 18,
      periodFilter: '3',
    });
    expect(locked.hasLockedFilter).toBe(true);
    expect(Array.from(locked.matchedAtomicNumbers || [])).toEqual([18]); // Argon only

    // Hovering Group 1 while Group 18 + Period 3 is locked temporarily previews Group 1
    const hovered = computePeriodicTableHighlights({
      ...baseParams,
      selectedGroupFilter: 18,
      periodFilter: '3',
      hoveredGroup: 1,
    });
    expect(hovered.isPreviewActive).toBe(true);
    expect(hovered.hasLockedFilter).toBe(true);
    expect(hovered.matchedAtomicNumbers?.has(1)).toBe(true); // H
    expect(hovered.matchedAtomicNumbers?.has(11)).toBe(true); // Na
    expect(hovered.matchedAtomicNumbers?.has(18)).toBe(false); // Ar temporarily dimmed during Group 1 hover

    // Hovering Lanthanides series highlights 57–71 and its placeholder
    const laSeries = computePeriodicTableHighlights({
      ...baseParams,
      hoveredSeries: 'Lantanida',
    });
    expect(laSeries.matchedAtomicNumbers?.size).toBe(15);
    expect(laSeries.matchedAtomicNumbers?.has(57)).toBe(true);
    expect(laSeries.matchedAtomicNumbers?.has(71)).toBe(true);
    expect(laSeries.isLanthanidePlaceholderDimmed).toBe(false);
    expect(laSeries.isActinidePlaceholderDimmed).toBe(true);
  });
});

describe('3D Electron Tab: Dynamic Atomic Radius & R ∝ A^(1/3) Nucleus Scaling', () => {
  it('contracts atomic radius across Period 2 (Li -> C -> Ne) and expands down Group 1 (Li -> Na -> K -> Cs -> Fr)', () => {
    const li = computeAtomicVisualMetrics(ELEMENTS_BY_ID[3]);
    const c = computeAtomicVisualMetrics(ELEMENTS_BY_ID[6]);
    const ne = computeAtomicVisualMetrics(ELEMENTS_BY_ID[10]);
    const na = computeAtomicVisualMetrics(ELEMENTS_BY_ID[11]);
    const k = computeAtomicVisualMetrics(ELEMENTS_BY_ID[19]);
    const cs = computeAtomicVisualMetrics(ELEMENTS_BY_ID[55]);
    const fr = computeAtomicVisualMetrics(ELEMENTS_BY_ID[87]);

    // Period 2 contraction
    expect(li.outerShellRadius).toBeGreaterThan(c.outerShellRadius);
    expect(c.outerShellRadius).toBeGreaterThan(ne.outerShellRadius);
    expect(li.orbitalScaleFactor).toBeGreaterThan(ne.orbitalScaleFactor);

    // Group 1 expansion
    expect(li.outerShellRadius).toBeLessThan(na.outerShellRadius);
    expect(na.outerShellRadius).toBeLessThan(k.outerShellRadius);
    expect(k.outerShellRadius).toBeLessThan(cs.outerShellRadius);
    expect(cs.outerShellRadius).toBeLessThan(fr.outerShellRadius);
    expect(cs.orbitalScaleFactor).toBeGreaterThan(li.orbitalScaleFactor);
  });

  it('scales compact nucleus radius monotonically with A^(1/3) and fits strictly inside the innermost shell for all 118 elements', () => {
    const h = computeAtomicVisualMetrics(ELEMENTS_BY_ID[1]);
    const li = computeAtomicVisualMetrics(ELEMENTS_BY_ID[3]);
    const ne = computeAtomicVisualMetrics(ELEMENTS_BY_ID[10]);
    const cs = computeAtomicVisualMetrics(ELEMENTS_BY_ID[55]);
    const u = computeAtomicVisualMetrics(ELEMENTS_BY_ID[92]);
    const og = computeAtomicVisualMetrics(ELEMENTS_BY_ID[118]);

    expect(h.nucleusTargetRadius).toBeLessThan(li.nucleusTargetRadius);
    expect(li.nucleusTargetRadius).toBeLessThan(ne.nucleusTargetRadius);
    expect(ne.nucleusTargetRadius).toBeLessThan(cs.nucleusTargetRadius);
    expect(cs.nucleusTargetRadius).toBeLessThan(u.nucleusTargetRadius);
    expect(u.nucleusTargetRadius).toBeLessThan(og.nucleusTargetRadius);

    // Empirical vs estimated flags
    expect(getEffectiveAtomicRadiusPm(ELEMENTS_BY_ID[3]).isEstimated).toBe(false);
    expect(getEffectiveAtomicRadiusPm(ELEMENTS_BY_ID[118]).isEstimated).toBe(true);

    ELEMENTS_LIST.forEach((el) => {
      const m = computeAtomicVisualMetrics(el);
      expect(m.radiusPm).toBeGreaterThanOrEqual(31);
      expect(m.radiusPm).toBeLessThanOrEqual(348);
      expect(m.shellRadii.length).toBe(Math.max(1, el.electronShells?.length || 1));
      // Compact nucleus stays cleanly inside innermost shell (empty-space proportion)
      expect(m.nucleusTargetRadius).toBeLessThan(m.shellRadii[0] - 0.14);
      const packed = buildNucleusCluster3D(m.protons, m.neutrons, m.nucleusTargetRadius);
      expect(packed.outerRadius).toBeLessThanOrEqual(m.nucleusTargetRadius + 0.01);
    });
  });
});

describe('Grade 10 Chemistry Materi Tab: Nuclide Calculator & Quantum Config Generator', () => {
  it('computes neutral atom, anion (Cl-), and cation (Al3+) statistics accurately', () => {
    const clNeutral = computeNuclideStats(17, 18, 0);
    expect(clNeutral.massNumber).toBe(35);
    expect(clNeutral.protons).toBe(17);
    expect(clNeutral.neutrons).toBe(18);
    expect(clNeutral.electrons).toBe(17);
    expect(clNeutral.ionType).toBe('Netral');

    const clAnion = computeNuclideStats(17, 18, -1);
    expect(clAnion.electrons).toBe(18);
    expect(clAnion.ionType).toBe('Anion');
    expect(clAnion.chargeDisplay).toBe('−');

    const alCation = computeNuclideStats(13, 14, 3);
    expect(alCation.massNumber).toBe(27);
    expect(alCation.electrons).toBe(10);
    expect(alCation.ionType).toBe('Kation');
    expect(alCation.chargeDisplay).toBe('3+');
  });

  it('generates Aufbau vs Urutan Kulit configs, d5/d10 exceptions, and exact last-electron (n,l,m,s) for all 118 elements', () => {
    // All 5 atomic theories present with portraits
    expect(ATOMIC_THEORIES).toHaveLength(5);
    expect(ATOMIC_THEORIES[4].scientists).toHaveLength(2); // Heisenberg + Schrodinger

    // Chlorine (Z=17): 3p5 -> n=3, l=1, m=0, s=-1/2
    const cl = generateQuantumConfigForZ(17);
    expect(cl.nobleGasAufbau).toBe('[Ne] 3s² 3p⁵');
    expect(cl.lastElectron).toMatchObject({ n: 3, l: 1, m: 0, s: -0.5 });

    // Chromium (Z=24): half-filled d5 exception, Aufbau vs Shell order toggle
    const cr = generateQuantumConfigForZ(24);
    expect(cr.isAnomaly).toBe(true);
    expect(cr.nobleGasAufbau).toBe('[Ar] 4s¹ 3d⁵');
    expect(cr.nobleGasShellOrder).toBe('[Ar] 3d⁵ 4s¹');
    expect(cr.lastElectron).toMatchObject({ n: 3, l: 2, m: 2, s: 0.5 });

    // Copper (Z=29): full d10 exception
    const cu = generateQuantumConfigForZ(29);
    expect(cu.isAnomaly).toBe(true);
    expect(cu.nobleGasAufbau).toBe('[Ar] 4s¹ 3d¹⁰');
    expect(cu.nobleGasShellOrder).toBe('[Ar] 3d¹⁰ 4s¹');
    expect(cu.lastElectron).toMatchObject({ n: 3, l: 2, m: 2, s: -0.5 });

    // Verify all Z=1..118 sum to exact Z electrons and have valid (n, l, m, s)
    for (let z = 1; z <= 118; z++) {
      const cfg = generateQuantumConfigForZ(z);
      const totalE = cfg.aufbauSubshells.reduce((sum, s) => sum + s.electrons, 0);
      expect(totalE).toBe(z);
      expect(cfg.lastElectron.n).toBeGreaterThanOrEqual(1);
      expect(cfg.lastElectron.l).toBeGreaterThanOrEqual(0);
      expect(Math.abs(cfg.lastElectron.m)).toBeLessThanOrEqual(cfg.lastElectron.l);
      expect([0.5, -0.5]).toContain(cfg.lastElectron.s);
    }
  });

  it('alternates shell orbital revolution CW/CCW across shells with uniform collision-free spacing within each shell and opposite intrinsic spins (↑ vs ↓)', () => {
    const shell0He = buildShellPauliOrbitPlan(0, 2);
    const shell1Ne = buildShellPauliOrbitPlan(1, 8);
    const shell2Na = buildShellPauliOrbitPlan(2, 1);
    const shell3Kr = buildShellPauliOrbitPlan(3, 18);

    // Concentric shells alternate orbital revolution direction from above in Three.js XZ:
    // K CW (+1), L CCW (-1), M CW (+1), N CCW (-1)
    expect(shell0He.primaryDirection).toBe(1);
    expect(shell1Ne.primaryDirection).toBe(-1);
    expect(shell2Na.primaryDirection).toBe(1);
    expect(shell3Kr.primaryDirection).toBe(-1);

    // All electrons in the same shell share the exact same orbitalDirection and even angular spacing (no collisions)
    expect(shell1Ne.electrons).toHaveLength(8);
    expect(shell1Ne.electrons.every((e) => e.orbitalDirection === -1)).toBe(true);
    const expectedStep = (Math.PI * 2) / 8;
    for (let i = 1; i < shell1Ne.electrons.length; i++) {
      expect(shell1Ne.electrons[i].initialAngle - shell1Ne.electrons[i - 1].initialAngle).toBeCloseTo(
        expectedStep,
        8
      );
    }

    // Helium 1s² has 1 spin-up (+1/2) and 1 spin-down (-1/2) electron revolving clockwise on Shell K
    expect(shell0He.spinUpAngles).toHaveLength(1);
    expect(shell0He.spinDownAngles).toHaveLength(1);
    expect(shell0He.electrons.every((e) => e.orbitalDirection === 1)).toBe(true);

    // Neon 2s²2p⁶ has 4 spin-up and 4 spin-down electrons interleaved evenly
    expect(shell1Ne.spinUpAngles).toHaveLength(4);
    expect(shell1Ne.spinDownAngles).toHaveLength(4);
  });

  it('provides accurate AE (Z=1-86), EI (Z=1-20 kJ/mol & eV anomalies), and Pauling EN heatmap data', () => {
    expect(ELECTRON_AFFINITY_DATA_Z1_86).toHaveLength(86);
    const clAe = ELECTRON_AFFINITY_DATA_Z1_86.find((p) => p.symbol === 'Cl')!;
    const fAe = ELECTRON_AFFINITY_DATA_Z1_86.find((p) => p.symbol === 'F')!;
    const neAe = ELECTRON_AFFINITY_DATA_Z1_86.find((p) => p.symbol === 'Ne')!;
    expect(clAe.eaEv).toBeGreaterThan(3.5);
    expect(fAe.isHalogen).toBe(true);
    expect(neAe.isNobleGas).toBe(true);
    expect(neAe.eaEv).toBe(0);

    expect(IONIZATION_ENERGY_DATA_Z1_20).toHaveLength(20);
    const bySym = Object.fromEntries(IONIZATION_ENERGY_DATA_Z1_20.map((p) => [p.symbol, p]));
    // Verify all 4 required periodic anomalies in both kJ/mol and eV
    expect(bySym.Be.eiKjMol).toBeGreaterThan(bySym.B.eiKjMol);
    expect(bySym.Be.eiEv).toBeGreaterThan(bySym.B.eiEv);
    expect(bySym.N.eiKjMol).toBeGreaterThan(bySym.O.eiKjMol);
    expect(bySym.N.eiEv).toBeGreaterThan(bySym.O.eiEv);
    expect(bySym.Mg.eiKjMol).toBeGreaterThan(bySym.Al.eiKjMol);
    expect(bySym.P.eiKjMol).toBeGreaterThan(bySym.S.eiKjMol);
    expect(bySym.He.eiKjMol).toBeGreaterThan(bySym.Ne.eiKjMol);

    // Pauling EN Heatmap checks: Fr = 0.7, F = 4.0, Noble Gases = null
    expect(PAULING_EN_BY_Z[87]).toBe(0.7);
    expect(PAULING_EN_BY_Z[9]).toBe(4.0);
    expect(PAULING_EN_BY_Z[2]).toBeNull();
    expect(PAULING_EN_BY_Z[10]).toBeNull();
    expect(getElectronegativityHeatmapColor(4.0).text).toBe('#FFFFFF');
    expect(getElectronegativityHeatmapColor(0.7).text).toBe('#181004');
  });

  it('derives dynamic Erlenmeyer flask reagent palettes per category and builds sloshing dual-wave paths', () => {
    const postTransition = deriveFlaskReagentPalette('Logam pascatransisi');
    const alkali = deriveFlaskReagentPalette('Logam alkali');
    const lanthanide = deriveFlaskReagentPalette('Lantanida');
    const fallback = deriveFlaskReagentPalette(undefined);

    expect(postTransition.baseHex).toBe('#10B981');
    expect(alkali.baseHex).toBe('#FF6B6B');
    expect(lanthanide.baseHex).toBe('#06B6D4');
    expect(fallback.baseHex).toBe('#7029FF');
    expect(postTransition.glowRgba).toContain('rgba(');
    expect(postTransition.deepHex).toMatch(/^#[0-9a-f]{6}$/i);

    const idleWaves = buildSloshWavePaths(0.4, 2.8, 0);
    const activeSwirlWaves = buildSloshWavePaths(1.8, 11.4, 0.9);
    expect(idleWaves.frontWavePath.startsWith('M 16 ')).toBe(true);
    expect(idleWaves.frontWavePath.endsWith('L 194 232 L 16 232 Z')).toBe(true);
    expect(idleWaves.backWavePath).not.toBe(idleWaves.frontWavePath);
    expect(activeSwirlWaves.foamRimPath).not.toBe(idleWaves.foamRimPath);
  });

  it('computes strictly parallel downward Madelung dashed return lines with full orbital node clearance and complete Noble Gas table', () => {
    const geom = computeMadelungReturnGeometry();
    expect(geom.diagonals).toHaveLength(8);
    expect(geom.returnPaths).toHaveLength(7);
    // Normal must point strictly down-right into the corridor below diagonal k
    expect(geom.nx).toBeGreaterThan(0);
    expect(geom.ny).toBeGreaterThan(0);

    const pointToSegmentDist = (
      px: number,
      py: number,
      ax: number,
      ay: number,
      bx: number,
      by: number
    ) => {
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = abx * abx + aby * aby;
      const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq)) : 0;
      return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
    };

    for (const ret of geom.returnPaths) {
      // Curves strictly downward from tip p0 into the empty corridor below diagonal k
      expect(ret.p1.y).toBeGreaterThan(ret.p0.y);
      expect(ret.p1.x).toBeGreaterThan(ret.p0.x);

      // Straight corridor segment p1 -> p2 is strictly parallel to solid diagonal (ux, uy)
      const dx = ret.p2.x - ret.p1.x;
      const dy = ret.p2.y - ret.p1.y;
      const segLen = Math.hypot(dx, dy);
      expect(segLen).toBeGreaterThan(10);
      const cross = Math.abs((dx / segLen) * geom.uy - (dy / segLen) * geom.ux);
      expect(cross).toBeLessThan(1e-6);

      // Zero intersection with any orbital node circle
      for (const node of geom.nodePositions) {
        const dist = pointToSegmentDist(
          node.x,
          node.y,
          ret.p1.x,
          ret.p1.y,
          ret.p2.x,
          ret.p2.y
        );
        expect(dist).toBeGreaterThan(geom.nodeRadius + 2);
      }
    }

    // Complete 7-period Noble Gas shorthand mapping (He..Og)
    expect(NOBLE_GAS_BLOCK_TABLE.map((row) => row.symbol)).toEqual([
      'He',
      'Ne',
      'Ar',
      'Kr',
      'Xe',
      'Rn',
      'Og',
    ]);
    expect(NOBLE_GAS_BLOCK_TABLE.map((row) => row.z)).toEqual([2, 10, 18, 36, 54, 86, 118]);
  });

  it('blends active element hex with deep cosmic blue in fluid palette and executes Web Audio flask swirl safely', () => {
    const emeraldPalette = buildSyncedFluidPalette('#10B981');
    expect(emeraldPalette.primaryBand[0][1]).toBeGreaterThan(0.65); // dominant emerald green channel
    expect(emeraldPalette.cosmicDepthBand[0][2]).toBeGreaterThan(0.75); // deep cosmic blue anchor
    expect(emeraldPalette.all.length).toBeGreaterThanOrEqual(8);

    const fallbackPalette = buildSyncedFluidPalette(undefined);
    expect(fallbackPalette.all.length).toBeGreaterThanOrEqual(9);

    // Safe no-op in headless Node/Vitest environment without Web Audio API
    expect(() => playFlaskSwirlSound()).not.toThrow();
    expect(() => playFlameDipSizzleSound(true)).not.toThrow();
  });

  it('locks 3D Gyroscopic electrons strictly onto local planar shell coordinates (y=0, sqrt(x^2+z^2)=r)', () => {
    const radii = [0.82, 1.35, 2.48, 3.6];
    const angles = [0, Math.PI / 6, Math.PI / 2, 2.35, -1.7, 5.9];
    for (const r of radii) {
      for (const ang of angles) {
        const [x, y, z] = computeLocalPlanarElectronPosition(r, ang);
        expect(y).toBe(0);
        expect(Math.hypot(x, z)).toBeCloseTo(r, 8);
      }
    }
  });

  it('provides authentic Flame Test emission profiles for 18 elements and graceful non-flame-active fallback', () => {
    expect(FLAME_ACTIVE_PROFILES).toHaveLength(18);
    const symbols = FLAME_ACTIVE_PROFILES.map((p) => p.symbol);
    expect(symbols).toEqual([
      'Li', 'Na', 'K', 'Rb', 'Cs',
      'Ca', 'Sr', 'Ba', 'Cu', 'B',
      'Pb', 'Zn', 'As', 'Sb', 'Se',
      'In', 'Tl', 'Mo',
    ]);

    const naFlame = getFlameTestProfile(ELEMENTS_BY_ID[11]);
    expect(naFlame.isFlameActive).toBe(true);
    expect(naFlame.dominantWavelengthNm).toBe(589);
    expect(naFlame.scientificNote).toContain('ΔE = hν');

    const cuFlame = getFlameTestProfile(ELEMENTS_BY_ID[29]);
    expect(cuFlame.isFlameActive).toBe(true);
    expect(cuFlame.dominantWavelengthNm).toBe(510);

    const inFlame = getFlameTestProfile(ELEMENTS_BY_ID[49]);
    expect(inFlame.isFlameActive).toBe(true);
    expect(inFlame.dominantWavelengthNm).toBe(451);

    const feFlame = getFlameTestProfile(ELEMENTS_BY_ID[26]);
    expect(feFlame.isFlameActive).toBe(false);
    expect(feFlame.dominantWavelengthNm).toBeNull();
    expect(feFlame.scientificNote).toContain('1500');
  });

  it('computes accurate Ionic & Covalent bonds, Lewis bond orders, and 3D Compounds matches', () => {
    // Na + Cl -> Ionic NaCl (matched to 3D compound 'nacl')
    const nacl = analyzeChemicalBond(ELEMENTS_BY_ID[11], ELEMENTS_BY_ID[17]);
    expect(nacl.classification).toBe('ionic');
    expect(nacl.formula).toBe('NaCl');
    expect(nacl.ionic?.metalCharge).toBe(1);
    expect(nacl.ionic?.nonmetalCharge).toBe(-1);
    expect(nacl.matchedCompound?.id).toBe('nacl');

    // Mg + O -> Ionic MgO (2 electrons transferred)
    const mgo = analyzeChemicalBond(ELEMENTS_BY_ID[12], ELEMENTS_BY_ID[8]);
    expect(mgo.classification).toBe('ionic');
    expect(mgo.formula).toBe('MgO');
    expect(mgo.ionic?.totalElectronsTransferred).toBe(2);

    // H + O -> Polar Covalent H2O (matched to 'h2o')
    const h2o = analyzeChemicalBond(ELEMENTS_BY_ID[1], ELEMENTS_BY_ID[8]);
    expect(h2o.classification).toBe('polar_covalent');
    expect(h2o.formula).toBe('H₂O');
    expect(h2o.covalent?.central.symbol).toBe('O');
    expect(h2o.covalent?.centralLonePairs).toBe(2);
    expect(h2o.matchedCompound?.id).toBe('h2o');

    // C + O -> Double bond CO2 (matched to 'co2')
    const co2 = analyzeChemicalBond(ELEMENTS_BY_ID[6], ELEMENTS_BY_ID[8]);
    expect(co2.formula).toBe('CO₂');
    expect(co2.covalent?.maxBondOrder).toBe(2);
    expect(co2.matchedCompound?.id).toBe('co2');

    // N + N -> Nonpolar triple bond N2
    const n2 = analyzeChemicalBond(ELEMENTS_BY_ID[7], ELEMENTS_BY_ID[7]);
    expect(n2.classification).toBe('nonpolar_covalent');
    expect(n2.formula).toBe('N₂');
    expect(n2.covalent?.maxBondOrder).toBe(3);

    // Noble gas He + Cl -> inert
    const inert = analyzeChemicalBond(ELEMENTS_BY_ID[2], ELEMENTS_BY_ID[17]);
    expect(inert.classification).toBe('noble_gas_inert');
  });

  it('compares two elements accurately across atomic radius, ionization energy, electronegativity, melting/boiling points, and valence electrons', () => {
    const cmp = buildElementComparison(ELEMENTS_BY_ID[11], ELEMENTS_BY_ID[17]); // Na vs Cl
    expect(cmp.valenceA).toBe(1);
    expect(cmp.valenceB).toBe(7);

    const byId = Object.fromEntries(cmp.rows.map((r) => [r.id, r]));
    expect(byId.atomicRadius.winner).toBe('A'); // Na radius > Cl radius
    expect(byId.ionizationEnergy.winner).toBe('B'); // Cl IE > Na IE
    expect(byId.electronegativity.winner).toBe('B'); // Cl EN > Na EN
    expect(byId.meltingPoint.winner).toBe('A'); // Na melts at 97.7°C > Cl -101.5°C
    expect(byId.boilingPoint.winner).toBe('A'); // Na boils at 883°C > Cl -34°C
  });

  it('provides authentic Atomic Emission/Absorption spectra for 22 verified elements, exact Balmer photon metrics, and graceful fallback', () => {
    expect(ATOMIC_SPECTRUM_PROFILES).toHaveLength(22);
    const symbols = ATOMIC_SPECTRUM_PROFILES.map((p) => p.symbol);
    expect(symbols).toEqual([
      'H', 'He', 'Li', 'C', 'N', 'O', 'Ne', 'Na', 'Mg', 'Al', 'Ar',
      'K', 'Ca', 'Fe', 'Cu', 'Kr', 'Sr', 'Ag', 'Xe', 'Ba', 'Au', 'Hg',
    ]);

    // Hydrogen Balmer series (410.2, 434.0, 486.1, 656.3 nm) -> n=6,5,4,3 to n=2
    const hydrogen = getAtomicSpectrumProfile(ELEMENTS_BY_ID[1]);
    expect(hydrogen.hasSpectralData).toBe(true);
    expect(hydrogen.lines.map((l) => l.wavelengthNm)).toEqual([410.2, 434.0, 486.1, 656.3]);
    expect(hydrogen.lines.map((l) => l.bohrTransition?.fromN)).toEqual([6, 5, 4, 3]);
    expect(hydrogen.lines.every((l) => l.bohrTransition?.toN === 2)).toBe(true);

    // Hα 656.3 nm physics: ν ≈ 456.8 THz, ΔE ≈ 1.89 eV, red hex
    const hAlpha = computePhotonMetrics(656.3);
    expect(hAlpha.frequencyThz).toBeCloseTo(456.79, 1);
    expect(hAlpha.energyEv).toBeCloseTo(1.889, 2);
    expect(wavelengthToRgbHex(656.3)).toMatch(/^#ff0000$/i);

    // Hβ 486.1 nm physics: ΔE ≈ 2.55 eV
    const hBeta = computePhotonMetrics(486.1);
    expect(hBeta.energyEv).toBeCloseTo(2.551, 2);

    // Oxygen aurora lines verified (557.7 nm green, 630.0 nm red)
    const oxygen = getAtomicSpectrumProfile(ELEMENTS_BY_ID[8]);
    expect(oxygen.hasSpectralData).toBe(true);
    expect(oxygen.lines.some((l) => l.wavelengthNm === 557.7)).toBe(true);
    expect(oxygen.lines.some((l) => l.wavelengthNm === 630.0)).toBe(true);

    // Non-catalogued element gracefully returns fallback with hasSpectralData = false
    const tungsten = getAtomicSpectrumProfile(ELEMENTS_BY_ID[74]);
    expect(tungsten.hasSpectralData).toBe(false);
    expect(tungsten.lines).toEqual([]);
  });

  it('parses chemical formulas (subscripts, parentheses, Unicode, hydrates) and computes exact Mr, % composition, and stoichiometry conversions', () => {
    // Nested parentheses: Al2(SO4)3 -> 2 Al, 3 S, 12 O
    const alSulfate = parseChemicalFormula('Al2(SO4)3');
    expect(alSulfate.ok).toBe(true);
    if (alSulfate.ok) {
      expect(alSulfate.atomCounts).toEqual([
        { symbol: 'Al', count: 2 },
        { symbol: 'S', count: 3 },
        { symbol: 'O', count: 12 },
      ]);
    }

    // Unicode subscripts from 3D Compounds DB (e.g., C₆H₁₂O₆)
    const glucose = computeMolarMassAnalysis('C₆H₁₂O₆');
    expect(glucose.ok).toBe(true);
    if (glucose.ok) {
      expect(glucose.totalMolarMass).toBeCloseTo(180.156, 1);
      const pctSum = glucose.rows.reduce((sum, r) => sum + r.percentComposition, 0);
      expect(pctSum).toBeCloseTo(100, 6);
    }

    // Hydrate formula: CuSO4·5H2O -> 1 Cu, 1 S, 9 O, 10 H
    const blueVitriol = parseChemicalFormula('CuSO4·5H2O');
    expect(blueVitriol.ok).toBe(true);
    if (blueVitriol.ok) {
      const bySym = Object.fromEntries(blueVitriol.atomCounts.map((a) => [a.symbol, a.count]));
      expect(bySym).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
    }

    // Malformed formula rejected cleanly
    expect(parseChemicalFormula('Ca(OH2').ok).toBe(false);
    expect(parseChemicalFormula('Xx2O3').ok).toBe(false);

    // Stoichiometry converter with NA = 6.022e23 (Water Mr ≈ 18.015 g/mol)
    const water = computeMolarMassAnalysis('H2O');
    expect(water.ok).toBe(true);
    if (water.ok) {
      const fromMass = convertStoichiometry(water.totalMolarMass, 'massGrams', water.totalMolarMass * 2);
      expect(fromMass.moles).toBeCloseTo(2, 6);
      expect(fromMass.particlesTotal).toBeCloseTo(2 * AVOGADRO_NUMBER, -18);
      expect(fromMass.particlesCoeff23).toBeCloseTo(12.044, 3);
    }
  });

  it('supports Blind Periodic Table Memory Challenge scopes, bilingual matching, and confirmed streak/hint scoring', () => {
    expect(getBlindChallengeScopeElements('all')).toHaveLength(118);
    expect(getBlindChallengeScopeElements('period_1_4')).toHaveLength(36);
    expect(getBlindChallengeScopeElements('main_group')).toHaveLength(50);

    // Bilingual + symbol case-insensitive matching
    const iron = ELEMENTS_BY_ID[26];
    expect(matchesElementGuess(iron, 'fe')).toBe(true);
    expect(matchesElementGuess(iron, 'Besi')).toBe(true);
    expect(matchesElementGuess(iron, 'IRON')).toBe(true);
    expect(matchesElementGuess(iron, 'Tembaga')).toBe(false);

    // Confirmed scoring: 100 + streak*20, halved when hint used
    expect(computeBlindChallengePoints(0, false)).toBe(100);
    expect(computeBlindChallengePoints(3, false)).toBe(160);
    expect(computeBlindChallengePoints(3, true)).toBe(80);
  });

  it('provides 75 real-world compounds across 6 categories with complete 3D structures, packaging archetypes, and interactive reactions', () => {
    expect(COMPOUNDS_DATABASE).toHaveLength(75);

    // Every compound ID is unique and has a matching 3D structure
    const ids = new Set(COMPOUNDS_DATABASE.map((c) => c.id));
    expect(ids.size).toBe(75);

    // All 6 categories (including Pigmen & Indikator) are populated
    expect(COMPOUND_CATEGORIES).toHaveLength(6);
    expect(COMPOUND_CATEGORIES.some((c) => c.id === 'pigment_indicator')).toBe(true);
    COMPOUND_CATEGORIES.forEach((cat) => {
      const count = COMPOUNDS_DATABASE.filter((c) => c.category === cat.id).length;
      expect(count).toBeGreaterThanOrEqual(7);
    });

    // Every compound has complete packaging + interaction metadata
    COMPOUNDS_DATABASE.forEach((c) => {
      expect(c.packaging.containerNameId.length).toBeGreaterThan(2);
      expect(c.packaging.netContentLabel.length).toBeGreaterThan(1);
      expect(c.packaging.hazardLabel.length).toBeGreaterThan(1);
      expect(c.interaction.buttonLabelId.length).toBeGreaterThan(2);
      expect(c.interaction.equation.length).toBeGreaterThan(2);
      expect(c.interaction.observationIdleId.length).toBeGreaterThan(10);
      expect(c.interaction.observationActiveId.length).toBeGreaterThan(10);
      expect(c.interaction.observationCompleteId.length).toBeGreaterThan(10);
    });

    // Spot-check signature real-world action mappings including new colorful salts, halogens & indicators
    const byId = Object.fromEntries(COMPOUNDS_DATABASE.map((c) => [c.id, c]));
    expect(byId.c2h5oh.packaging.containerType).toBe('jerrycan');
    expect(byId.c2h5oh.interaction.actionType).toBe('disinfect_bacteria');
    expect(byId.nacl.packaging.containerType).toBe('jar_shaker');
    expect(byId.nacl.interaction.actionType).toBe('dissolve_water');
    expect(byId.ch3coch3.interaction.actionType).toBe('evaporate_vapor');
    expect(byId.hcl.interaction.actionType).toBe('ph_reaction');
    expect(byId.ch4.interaction.actionType).toBe('combustion_flame');
    expect(byId.co2.interaction.actionType).toBe('gas_property');
    expect(byId.co2.interaction.gasBehavior).toBe('dense_sink');
    expect(byId.he.interaction.gasBehavior).toBe('buoyant_rise');
    expect(byId.o2.interaction.gasBehavior).toBe('oxidizer_flare');

    // New colorful transition-metal salts, halogens & live pH/redox indicators
    expect(byId.k2cr2o7.category).toBe('pigment_indicator');
    expect(byId.k2cr2o7.packaging.sampleColor).toBe('#EA580C');
    expect(byId.i2.interaction.vaporColorHex).toBe('#9333EA');
    expect(byId.br2.interaction.vaporColorHex).toBe('#991B1B');
    expect(byId.cl2.interaction.vaporColorHex).toBe('#84CC16');
    expect(byId.c20h14o4.interaction.actionType).toBe('indicator_shift');
    expect(byId.c20h14o4.interaction.targetColorHex).toBe('#EC4899');
    expect(byId.c14h14n3nao3s.interaction.actionType).toBe('indicator_shift');
    expect(byId.c16h18cln3s.interaction.actionType).toBe('indicator_shift');
    expect(byId.k3fecn6.category).toBe('pigment_indicator');
    expect(byId.s8.packaging.sampleColor).toBe('#FDE047');

    // Headless Web Audio reaction SFX safety across all 7 action types
    const allActions = [
      'disinfect_bacteria',
      'dissolve_water',
      'evaporate_vapor',
      'ph_reaction',
      'combustion_flame',
      'gas_property',
      'indicator_shift',
    ] as const;
    allActions.forEach((act) => {
      expect(() => playCompoundReactionSound(act)).not.toThrow();
    });
  });

  it('snaps and embeds every procedural 3D container part cleanly with zero floating gaps and visible fallback materials across all 75 compounds', () => {
    const archetypes: ResolvedContainerArchetype[] = [
      'jerrycan',
      'reagent_bottle',
      'jar_shaker',
      'gas_cylinder',
      'powder_tub',
    ];

    archetypes.forEach((arch) => {
      const parts = getContainerStackAudit(arch);
      expect(parts.length).toBeGreaterThanOrEqual(5);

      const byName = Object.fromEntries(parts.map((p) => [p.name, p]));
      // Base rests strictly grounded at y = 0
      const basePart = parts.find((p) => p.parentName === null)!;
      expect(basePart.bottomY).toBe(0);

      // Every stacked part embeds >= 0.03 units inside its parent (zero floating gaps!)
      parts.forEach((part) => {
        expect(part.topY).toBeGreaterThan(part.bottomY);
        if (part.parentName) {
          const parent = byName[part.parentName];
          expect(parent).toBeDefined();
          const overlap = parent.topY - part.bottomY;
          expect(overlap).toBeGreaterThanOrEqual(0.03 - 1e-6);
        }
      });
    });

    // Fallback for unrecognized containerType resolves to a visible reagent bottle
    expect(resolveContainerArchetype('unknown_pouch')).toBe('reagent_bottle');
    expect(resolveContainerArchetype(undefined)).toBe('reagent_bottle');

    // Every single one of the 75 compounds resolves to a valid archetype and visible tint hex
    COMPOUNDS_DATABASE.forEach((c) => {
      expect(archetypes).toContain(resolveContainerArchetype(c.packaging.containerType));
      expect(normalizeGlassTint(c.packaging.containerColor)).toMatch(/^#[0-9a-f]{6}$/i);
      expect(ensureVisibleBodyColor(c.packaging.containerColor)).toMatch(/^#[0-9a-f]{6}$/i);
    });
  });
});

describe('Everyday Reactions Lab (20 Curated Reactions & Zero-Gap 3D Audit)', () => {
  it('provides 20 unique everyday chemical reactions with balanced 10 3D and 10 2D visual modes across all 5 categories', () => {
    expect(EVERYDAY_REACTIONS).toHaveLength(20);

    const ids = new Set(EVERYDAY_REACTIONS.map((r) => r.id));
    expect(ids.size).toBe(20);

    const mode3d = EVERYDAY_REACTIONS.filter((r) => r.visualMode === '3d');
    const mode2d = EVERYDAY_REACTIONS.filter((r) => r.visualMode === '2d');
    expect(mode3d).toHaveLength(10);
    expect(mode2d).toHaveLength(10);

    // All 5 reaction categories (excluding 'all') must be represented
    const requiredCategories = REACTION_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id);
    expect(requiredCategories).toHaveLength(5);
    requiredCategories.forEach((cat) => {
      expect(EVERYDAY_REACTIONS.some((r) => r.category === cat)).toBe(true);
    });

    EVERYDAY_REACTIONS.forEach((r, idx) => {
      expect(r.number).toBe(idx + 1);
      expect(r.titleId.length).toBeGreaterThan(3);
      expect(/[→⇌]/.test(r.equation)).toBe(true);
      expect(r.phases.initial.length).toBeGreaterThan(20);
      expect(r.phases.reacting.length).toBeGreaterThan(20);
      expect(r.phases.product.length).toBeGreaterThan(20);
      expect(r.keySpecies.length).toBeGreaterThanOrEqual(3);
    });
  });

  it('maps 0-100% slider progress cleanly to the 3 live narration stages', () => {
    expect(getReactionPhase(0).key).toBe('initial');
    expect(getReactionPhase(24).key).toBe('initial');
    expect(getReactionPhase(25).key).toBe('reacting');
    expect(getReactionPhase(84).key).toBe('reacting');
    expect(getReactionPhase(85).key).toBe('product');
    expect(getReactionPhase(100).key).toBe('product');
  });

  it('audits all 10 procedural 3D reaction scenes as grounded on the bench with zero floating gaps', () => {
    const audit = getReaction3DAssemblyAudit();
    const reaction3dIds = EVERYDAY_REACTIONS.filter((r) => r.visualMode === '3d').map((r) => r.id);

    expect(audit).toHaveLength(10);
    expect(audit.map((a) => a.reactionId).sort()).toEqual([...reaction3dIds].sort());

    audit.forEach((item) => {
      expect(item.partsCount).toBeGreaterThanOrEqual(3);
      expect(item.isGrounded).toBe(true);
      expect(item.maxGap).toBeLessThanOrEqual(0);
    });

    const bunsenAudit = audit.find((a) => a.reactionId === 'lpg_combustion');
    expect(bunsenAudit).toBeDefined();
    expect(bunsenAudit!.partsCount).toBeGreaterThanOrEqual(7);
    expect(bunsenAudit!.isGrounded).toBe(true);
    expect(bunsenAudit!.maxGap).toBeLessThanOrEqual(0);
  });

  it('computes Bunsen burner flame temperature and incomplete vs complete combustion regimes from air vent and progress', () => {
    // Unlit burner stays at ambient lab temperature (25°C)
    expect(computeBunsenCombustionMetrics(0, 50).temperatureC).toBe(25);

    // Closed air vent (0%) -> incomplete yellow flame ~550°C producing CO and carbon soot
    const closed = computeBunsenCombustionMetrics(100, 0);
    expect(closed.regime).toBe('incomplete');
    expect(closed.temperatureC).toBe(550);
    expect(closed.equation).toContain('CO');
    expect(closed.equation).toContain('jelaga C');

    // Halfway air vent (50% default) -> transition regime ~1025°C
    const mid = computeBunsenCombustionMetrics(100, 50);
    expect(mid.regime).toBe('transition');
    expect(mid.temperatureC).toBe(1025);

    // Fully open air vent (100%) -> roaring blue complete combustion ~1500°C
    const open = computeBunsenCombustionMetrics(100, 100);
    expect(open.regime).toBe('complete');
    expect(open.temperatureC).toBe(1500);
    expect(open.equation).toBe('C₃H₈ + 5O₂ → 3CO₂ + 4H₂O');
  });

  it('rotates the Indikator pH Lambung needle accurately from far-left pH 2.0 through straight-up pH 4.5 to far-right pH 7.0', () => {
    const start = computeStomachPhGaugeMetrics(0);
    expect(start.ph).toBeCloseTo(2.0, 2);
    expect(start.needleAngleDeg).toBeCloseTo(-82, 2);
    expect(start.zone).toBe('acidic');

    const mid = computeStomachPhGaugeMetrics(0.5);
    expect(mid.ph).toBeCloseTo(4.5, 2);
    expect(mid.needleAngleDeg).toBeCloseTo(0, 2);
    expect(mid.zone).toBe('transition');

    const end = computeStomachPhGaugeMetrics(1);
    expect(end.ph).toBeCloseTo(7.0, 2);
    expect(end.needleAngleDeg).toBeCloseTo(82, 2);
    expect(end.zone).toBe('neutral');
  });
});

describe('Nuclear Lab (Fusion Escalation & Instability, PLTN Boiling & 3D, 7-Wire Minigame)', () => {
  it('evaluates D-T fusion ignition threshold, escalating chain, instability climb, stabilization, and plasma quench', () => {
    const cold = evaluateFusionIgnition(40, 8.0);
    expect(cold.canFuse).toBe(false);
    expect(cold.energyYieldMeV).toBe(0);

    const weakMagnet = evaluateFusionIgnition(160, 2.0);
    expect(weakMagnet.canFuse).toBe(false);

    const hotConfined = evaluateFusionIgnition(140, 10.0);
    expect(hotConfined.canFuse).toBe(true);
    expect(hotConfined.energyYieldMeV).toBeCloseTo(17.6, 2);
    expect(hotConfined.massDefectU).toBeCloseTo(0.01888, 5);

    // Escalating chain increases plasma density, fusionCount, and MW output over time
    let plasma = { ...INITIAL_FUSION_PLASMA_STATE, isIgnited: true };
    for (let i = 0; i < 30; i++) {
      plasma = stepFusionPlasma(plasma, 150, 11.5, 0.2).next;
    }
    expect(plasma.isIgnited).toBe(true);
    expect(plasma.fusionCount).toBeGreaterThan(5);
    expect(plasma.plasmaDensity).toBeGreaterThan(0.5);
    expect(plasma.fusionPowerMW).toBeGreaterThan(250);
    expect(plasma.instabilityPct).toBeLessThan(60);

    // Insufficient magnetic field (low Tesla at high heat) destabilizes and triggers Plasma Quench
    let unstable = { ...plasma };
    let quenchedTriggered = false;
    for (let i = 0; i < 60; i++) {
      const res = stepFusionPlasma(unstable, 210, 4.5, 0.2);
      unstable = res.next;
      if (res.justQuenched) {
        quenchedTriggered = true;
        break;
      }
    }
    expect(quenchedTriggered).toBe(true);
    expect(unstable.quenched).toBe(true);
    expect(unstable.isIgnited).toBe(false);
    expect(unstable.fusionPowerMW).toBe(0);
  });

  it('simulates PLTN core heating, coolant boiling/evaporation, refill recovery, crisis drift, and meltdown trigger', () => {
    const base = {
      isRunning: true,
      coreTempC: 460,
      coolantTempC: 185,
      coolantLevel: 100,
      isBoiling: false,
      powerOutputMW: 600,
      coolantFlow: 70,
      controlRodDepth: 55,
      serverCrashed: false,
      generatorOffline: false,
      status: 'STABLE' as const,
    };

    // Generator offline drastically weakens electrical output and marks WARNING
    const genDown = stepReactorPhysics({ ...base, generatorOffline: true }, 0.5);
    expect(genDown.status).toBe('WARNING');
    expect(genDown.powerOutputMW).toBeLessThan(200);

    // Hot core + low coolant flow boils coolant >= 220°C and evaporates water level downward
    let boilingState: ReturnType<typeof stepReactorPhysics> = {
      ...base,
      coreTempC: 520,
      coolantFlow: 15,
      controlRodDepth: 35,
    };
    for (let i = 0; i < 15; i++) {
      boilingState = stepReactorPhysics(boilingState, 0.3);
    }
    expect(boilingState.status).not.toBe('MELTDOWN');
    expect(boilingState.coolantTempC).toBeGreaterThanOrEqual(COOLANT_BOILING_POINT_C);
    expect(boilingState.isBoiling).toBe(true);
    expect(boilingState.coolantLevel).toBeLessThan(92);

    // Lowering control rods & boosting coolant flow cools water below boiling and refills water level
    let recoveryState: ReturnType<typeof stepReactorPhysics> = {
      ...boilingState,
      controlRodDepth: 95,
      coolantFlow: 100,
    };
    const lowLevel = recoveryState.coolantLevel;
    for (let i = 0; i < 40; i++) {
      recoveryState = stepReactorPhysics(recoveryState, 0.3);
    }
    expect(recoveryState.coolantTempC).toBeLessThan(COOLANT_BOILING_POINT_C);
    expect(recoveryState.coolantLevel).toBeGreaterThan(lowLevel);

    // Server crash causes erratic drift & pushes temp upward toward meltdown
    let crashed: ReturnType<typeof stepReactorPhysics> = { ...base, serverCrashed: true };
    for (let i = 0; i < 40; i++) {
      crashed = stepReactorPhysics(crashed, 0.5, i * 0.4);
    }
    expect(crashed.coreTempC).toBeGreaterThan(base.coreTempC);
    expect(crashed.controlRodDepth).toBeLessThan(base.controlRodDepth);
    expect(crashed.coolantFlow).toBeLessThan(base.coolantFlow);

    // Crossing 1200°C triggers MELTDOWN
    const meltdown = stepReactorPhysics({ ...base, coreTempC: 1210, controlRodDepth: 0, coolantFlow: 0 }, 0.2);
    expect(meltdown.status).toBe('MELTDOWN');
  });

  it('evaluates 360-degree Circular Skill-Check zones (Yellow=1 instant win, Green=3 hits, Gray=3 fails cooldown)', () => {
    const layout = createRandomSkillCheckLayout(42);
    const yellowMid = (layout.yellowStartDeg + layout.yellowSpanDeg / 2) % 360;
    const greenEdge = (layout.greenStartDeg + 4) % 360;
    const grayOpposite = (layout.greenStartDeg + 180) % 360;

    expect(evaluateCircularSkillCheckAngle(yellowMid, layout)).toBe('yellow');
    expect(evaluateCircularSkillCheckAngle(greenEdge, layout)).toBe('green');
    expect(evaluateCircularSkillCheckAngle(grayOpposite, layout)).toBe('gray');

    const init = { hits: 0, fails: 0, maxHits: 3, maxFails: 3, status: 'active' as const };
    expect(applySkillCheckResult(init, 'yellow').status).toBe('won');

    const g1 = applySkillCheckResult(init, 'green');
    expect(g1.status).toBe('active');
    const g2 = applySkillCheckResult(g1, 'green');
    expect(g2.status).toBe('active');
    const g3 = applySkillCheckResult(g2, 'green');
    expect(g3.status).toBe('won');

    const f1 = applySkillCheckResult(init, 'gray');
    const f2 = applySkillCheckResult(f1, 'gray');
    const f3 = applySkillCheckResult(f2, 'gray');
    expect(f3.status).toBe('failed_cooldown');
  });

  it('provides 7 uniquely colored & badged wire pairs (01-07) with valid shuffling and zero-gap 3D Tokamak & 3D PLTN assemblies', () => {
    expect(WIRE_TERMINALS_7).toHaveLength(7);
    const uniqueColors = new Set(WIRE_TERMINALS_7.map((w) => w.colorHex));
    const uniqueBadges = new Set(WIRE_TERMINALS_7.map((w) => w.badge));
    expect(uniqueColors.size).toBe(7);
    expect(uniqueBadges.size).toBe(7);
    expect(WIRE_TERMINALS_7[0].badge).toBe('01');
    expect(WIRE_TERMINALS_7[6].badge).toBe('07');

    const shuffled = createShuffledRightTerminals(99);
    expect(shuffled).toHaveLength(7);
    expect(shuffled.map((w) => w.id).sort((a, b) => a - b)).toEqual(
      WIRE_TERMINALS_7.map((w) => w.id)
    );
    expect(shuffled.every((w, i) => w.id === i + 1)).toBe(false);

    const tokamakAudit = getTokamak3DAssemblyAudit();
    expect(tokamakAudit.partsCount).toBeGreaterThanOrEqual(5);
    expect(tokamakAudit.isGrounded).toBe(true);
    expect(tokamakAudit.maxGap).toBeLessThanOrEqual(0);

    const pltnAudit = getPowerPlant3DAssemblyAudit();
    expect(pltnAudit.partsCount).toBeGreaterThanOrEqual(10);
    expect(pltnAudit.isGrounded).toBe(true);
    expect(pltnAudit.maxGap).toBeLessThanOrEqual(0);
  });
});

describe('Detektif Kimia (Mystery Substance Lab): Data Integrity, Matcher, Scoring & 3D Vial Audit', () => {
  it('provides 18 unique recognizable substances with all 5 diagnostic profiles populated', () => {
    expect(MYSTERY_SUBSTANCES.length).toBe(18);
    expect(DIAGNOSTIC_TESTS_META).toHaveLength(5);

    const uniqueIds = new Set(MYSTERY_SUBSTANCES.map((s) => s.id));
    const uniqueFormulas = new Set(MYSTERY_SUBSTANCES.map((s) => s.formulaPlain));
    expect(uniqueIds.size).toBe(18);
    expect(uniqueFormulas.size).toBe(18);

    for (const s of MYSTERY_SUBSTANCES) {
      expect(s.nameId.trim().length).toBeGreaterThan(2);
      expect(s.flame.colorNameId.trim().length).toBeGreaterThan(2);
      expect(s.ph.value).toBeGreaterThanOrEqual(0);
      expect(s.ph.value).toBeLessThanOrEqual(14);
      expect(s.solubility.labelId.trim().length).toBeGreaterThan(2);
      expect(s.spectrum.stateLabelId.trim().length).toBeGreaterThan(2);
      expect(s.acid.observationId.trim().length).toBeGreaterThan(8);
      expect(s.forensicSummaryId.trim().length).toBeGreaterThan(15);
    }
  });

  it('picks valid 4-choice cases containing target, respects excludeIds, and matches flexible formula/name guesses', () => {
    const picked = pickMysteryCase(['nacl', 'cuso4'], 77);
    expect(['nacl', 'cuso4']).not.toContain(picked.target.id);
    expect(picked.choices).toHaveLength(4);
    expect(new Set(picked.choices.map((c) => c.id)).size).toBe(4);
    expect(picked.choices.some((c) => c.id === picked.target.id)).toBe(true);

    const cuso4 = MYSTERY_SUBSTANCES.find((s) => s.id === 'cuso4')!;
    expect(matchesMysterySubstanceGuess(cuso4, 'CuSO4')).toBe(true);
    expect(matchesMysterySubstanceGuess(cuso4, 'cuso₄')).toBe(true);
    expect(matchesMysterySubstanceGuess(cuso4, 'Tembaga(II) Sulfat')).toBe(true);
    expect(matchesMysterySubstanceGuess(cuso4, 'NaCl')).toBe(false);
    expect(matchesMysterySubstanceGuess(cuso4, '   ')).toBe(false);
  });

  it('rewards fewer diagnostic tests, Hard mode, and streaks, and verifies grounded zero-gap 3D vial assembly', () => {
    const fastNormal = computeDetectiveScore(1, 'normal', 0);
    const slowNormal = computeDetectiveScore(5, 'normal', 0);
    expect(fastNormal.efficiencyBonus).toBe(100);
    expect(slowNormal.efficiencyBonus).toBe(0);
    expect(fastNormal.totalPoints).toBeGreaterThan(slowNormal.totalPoints);

    const hardStreak = computeDetectiveScore(2, 'hard', 3);
    const normalSame = computeDetectiveScore(2, 'normal', 3);
    expect(hardStreak.basePoints).toBe(160);
    expect(hardStreak.streakBonus).toBe(45);
    expect(hardStreak.totalPoints).toBeGreaterThan(normalSame.totalPoints);

    const vialAudit = getMysteryVial3DAssemblyAudit();
    expect(vialAudit.partsCount).toBe(6);
    expect(vialAudit.isGrounded).toBe(true);
    expect(vialAudit.maxGap).toBeLessThanOrEqual(0);
  });
});

describe('Three Interactive 3D Chemistry Labs (Titration, Phase Chamber & Radiometric Dating)', () => {
  it('solves strong (HCl) & weak (CH3COOH) acid titration curves, catches perfect equivalence vs overshoot, and passes zero-gap 3D audit', () => {
    const hclTrial = createTitrationTrial('hcl', 42);
    const ch3Trial = createTitrationTrial('ch3cooh', 42);

    // Initial pH: strong acid < weak acid
    const hclStart = computeTitrationPh('hcl', 25, hclTrial.unknownAcidMolarityM, 0.1, 0);
    const ch3Start = computeTitrationPh('ch3cooh', 25, ch3Trial.unknownAcidMolarityM, 0.1, 0);
    expect(hclStart).toBeLessThan(2.0);
    expect(ch3Start).toBeGreaterThan(2.4);
    expect(ch3Start).toBeLessThan(3.8);

    // Under-titrated, Perfect Equivalence Window, and Overshoot transitions
    const under = evaluateTitrationState(hclTrial, hclTrial.equivalenceVolumeMl - 3);
    const perfect = evaluateTitrationState(hclTrial, hclTrial.equivalenceVolumeMl + 0.05);
    const overshoot = evaluateTitrationState(hclTrial, hclTrial.equivalenceVolumeMl + 0.35);
    expect(under.status).toBe('under');
    expect(perfect.status).toBe('perfect');
    expect(perfect.relativeErrorPct).toBeLessThan(1.0);
    expect(overshoot.status).toBe('overshoot');
    expect(overshoot.ph).toBeGreaterThan(10.0);

    const titrationAudit = getTitration3DAssemblyAudit();
    expect(titrationAudit.partsCount).toBeGreaterThanOrEqual(8);
    expect(titrationAudit.isGrounded).toBe(true);
    expect(titrationAudit.maxGap).toBeLessThanOrEqual(0);
  });

  it('classifies Solid, Liquid, Gas, Triple Point & Supercritical Fluid across H2O, CO2, and Fe and passes 3D chamber audit', () => {
    const h2o = PHASE_SUBSTANCES.h2o;
    const co2 = PHASE_SUBSTANCES.co2;
    const fe = PHASE_SUBSTANCES.fe;

    // Anomalous negative melting slope for H2O vs positive for CO2
    expect(getMeltingTempK(h2o, 2)).toBeLessThan(h2o.tripleTempK);
    expect(getMeltingTempK(co2, 2)).toBeGreaterThan(co2.tripleTempK);

    expect(classifySubstancePhase(h2o, 298.15, 1.0).phase).toBe('liquid');
    expect(classifySubstancePhase(h2o, 250, 1.0).phase).toBe('solid');
    expect(classifySubstancePhase(h2o, 420, 1.0).phase).toBe('gas');
    expect(classifySubstancePhase(h2o, h2o.tripleTempK, h2o.triplePressureAtm).phase).toBe('triple');
    expect(classifySubstancePhase(h2o, 700, 350).phase).toBe('supercritical');

    // CO2 dry ice sublimates directly at 1 atm (no liquid at 1 atm)
    expect(classifySubstancePhase(co2, 180, 1.0).phase).toBe('solid');
    expect(classifySubstancePhase(co2, 220, 1.0).phase).toBe('gas');
    expect(classifySubstancePhase(fe, 298.15, 1.0).phase).toBe('solid');
    expect(PHASE_PRESETS).toHaveLength(4);

    const chamberAudit = getPhaseChamber3DAssemblyAudit();
    expect(chamberAudit.partsCount).toBeGreaterThanOrEqual(6);
    expect(chamberAudit.isGrounded).toBe(true);
    expect(chamberAudit.maxGap).toBeLessThanOrEqual(0);
  });

  it('computes C-14 & U-238 decay, flags C-14 out-of-range on dinosaurs, scales Geiger CPM by proximity, and passes 3D cluster audit', () => {
    expect(RADIOMETRIC_SPECIMENS).toHaveLength(5);
    expect(computeRemainingFraction(0)).toBe(1);
    expect(computeRemainingFraction(1)).toBeCloseTo(0.5, 4);
    expect(computeRemainingFraction(2)).toBeCloseTo(0.25, 4);

    const ship = RADIOMETRIC_SPECIMENS.find((s) => s.id === 'ancient_shipwood')!;
    const dino = RADIOMETRIC_SPECIMENS.find((s) => s.id === 'dinosaur_fossil')!;

    const shipC14 = evaluateSpecimenWithIsotope(ship, 'c14');
    const dinoC14 = evaluateSpecimenWithIsotope(dino, 'c14');
    const dinoU238 = evaluateSpecimenWithIsotope(dino, 'u238');

    expect(shipC14.isOutOfRange).toBe(false);
    expect(dinoC14.isOutOfRange).toBe(true);
    expect(dinoU238.isOutOfRange).toBe(false);

    // Closer Geiger probe produces strictly higher CPM than far edge
    expect(computeGeigerCpmAtDistance(shipC14, 0.05)).toBeGreaterThan(
      computeGeigerCpmAtDistance(shipC14, 0.95)
    );

    // 100-atom stochastic schedule decays ~50% after 1 t1/2 and ~75% after 2 t1/2
    const schedule = generate100AtomDecaySchedule(1337);
    expect(schedule).toHaveLength(100);
    const leftAt1 = schedule.filter((th) => 1 < th).length;
    const leftAt2 = schedule.filter((th) => 2 < th).length;
    expect(leftAt1).toBeGreaterThanOrEqual(45);
    expect(leftAt1).toBeLessThanOrEqual(55);
    expect(leftAt2).toBeGreaterThanOrEqual(20);
    expect(leftAt2).toBeLessThanOrEqual(30);

    const clusterAudit = getRadiometricCluster3DAssemblyAudit();
    expect(clusterAudit.partsCount).toBe(3);
    expect(clusterAudit.isGrounded).toBe(true);
    expect(clusterAudit.maxGap).toBeLessThanOrEqual(0);
  });

  it('resolves all 7 Fluid Color Palette themes and Auto-Adaptive tab/SPU category palettes', () => {
    expect(FLUID_THEME_OPTIONS).toHaveLength(7);
    expect(FLUID_THEME_OPTIONS[0].id).toBe('auto');

    const emerald = resolveFluidPalette('emerald-lab', 'home', null);
    const emeraldInPhys = resolveFluidPalette('emerald-lab', 'physics', 'Logam Alkali');
    expect(emerald).toEqual(emeraldInPhys);
    expect(emerald.primary).toMatch(/^#[0-9A-F]{6}$/i);

    const homeAuto = resolveFluidPalette('auto', 'home', null);
    const physicsAuto = resolveFluidPalette('auto', 'physics', null);
    const monopolyAuto = resolveFluidPalette('auto', 'monopoly', null);
    const alkaliAuto = resolveFluidPalette('auto', 'chemistry', 'Logam Alkali');
    const nobleAuto = resolveFluidPalette('auto', 'chemistry', 'Gas Mulia');
    const halogenAuto = resolveFluidPalette('auto', 'chemistry', 'Halogen');

    expect(homeAuto.primary).not.toBe(physicsAuto.primary);
    expect(physicsAuto.primary).not.toBe(monopolyAuto.primary);
    expect(alkaliAuto.primary).not.toBe(nobleAuto.primary);
    expect(halogenAuto.primary).not.toBe(nobleAuto.primary);
  });

  it('routes unified Nexus Science Hub search queries across labs, physics modules, compounds, and elements', () => {
    const tokamak = searchScienceHub('Tokamak');
    expect(tokamak.length).toBeGreaterThan(0);
    expect(tokamak[0].tab).toBe('chemistry');
    expect(tokamak[0].intent.chemistryTool).toBe('nuclear_fusion');

    const wind = searchScienceHub('Wind Tunnel');
    expect(wind.length).toBeGreaterThan(0);
    expect(wind[0].tab).toBe('physics');
    expect(wind[0].intent.physicsModule).toBe('wind-tunnel');

    const titration = searchScienceHub('Titrasi');
    expect(titration.some((r) => r.intent.chemistryTool === 'titration_3d')).toBe(true);

    const fossil = searchScienceHub('Fosil');
    expect(fossil.some((r) => r.intent.chemistryTool === 'radiometric_lab')).toBe(true);

    const nacl = searchScienceHub('NaCl');
    expect(nacl.some((r) => r.tab === 'chemistry' && r.intent.compoundId === 'nacl')).toBe(true);

    const gold = searchScienceHub('Au');
    expect(gold.some((r) => r.tab === 'chemistry' && r.intent.elementAtomicNumber === 79)).toBe(true);
  });

  it('computes realistic 2D NACA airfoil lift, drag, stall collapse, geometry, and velocity fields', () => {
    expect(Object.keys(AIRFOIL_PROFILES)).toHaveLength(3);
    const points = buildNacaAirfoilPoints('naca2412', 32);
    expect(points.length).toBeGreaterThan(50);

    const cruise = computeAirfoilTelemetry('naca2412', 45, 6);
    const lowAoA = computeAirfoilTelemetry('naca2412', 45, 0);
    const stalled = computeAirfoilTelemetry('naca2412', 45, 22);

    expect(cruise.cl).toBeGreaterThan(lowAoA.cl);
    expect(cruise.isStalled).toBe(false);
    expect(cruise.reynoldsApprox).toBeGreaterThan(1e5);

    expect(stalled.isStalled).toBe(true);
    expect(stalled.cd).toBeGreaterThan(cruise.cd * 2);

    const flow = evaluateAirfoilFlowField(340, 140, 320, 180, 180, 6, cruise.cl, false, 1.0);
    expect(Number.isFinite(flow.vx)).toBe(true);
    expect(Number.isFinite(flow.vy)).toBe(true);
    expect(flow.speedRatio).toBeGreaterThan(0.2);
  });

  it('samples CFD rainbow velocity colormap (Blue -> Green -> Red) and pressure/vorticity maps accurately', () => {
    const slowWake = sampleCfdVelocityRgb(0.0);
    const freestream = sampleCfdVelocityRgb(0.5);
    const highSpeed = sampleCfdVelocityRgb(1.0);

    // Blue wake has dominant B channel, green freestream has dominant G channel, red acceleration has dominant R channel
    expect(slowWake.b).toBeGreaterThan(slowWake.r);
    expect(freestream.g).toBeGreaterThan(freestream.r);
    expect(freestream.g).toBeGreaterThan(freestream.b);
    expect(highSpeed.r).toBeGreaterThan(highSpeed.b);

    const highPressure = sampleCfdPressureRgb(0.85);
    const lowPressure = sampleCfdPressureRgb(-0.85);
    expect(highPressure.r).toBeGreaterThan(lowPressure.r);
    expect(lowPressure.b).toBeGreaterThan(highPressure.b);

    const cwCurl = sampleCfdVorticityRgb(0.8);
    const ccwCurl = sampleCfdVorticityRgb(-0.8);
    expect(cwCurl.r).toBeGreaterThan(ccwCurl.r);
    expect(ccwCurl.b).toBeGreaterThan(cwCurl.b);
  });

  it('runs the real-time 2D Eulerian WindTunnel2DSolver across 8 vehicle & aerospace presets, freehand drawing, image silhouettes, pitch, and 3D contour extraction', () => {
    expect(PRESET_2D_LIST).toHaveLength(8);
    const solver = new WindTunnel2DSolver();
    const countSolid = () => {
      let n = 0;
      for (let i = 0; i < solver.solid.length; i++) {
        if (solver.solid[i]) n++;
      }
      return n;
    };

    // Every preset populates solid obstacle cells, vector graphics, finite telemetry + extrudable 3D contour
    for (const preset of PRESET_2D_LIST) {
      solver.loadPreset(preset.id);
      expect(countSolid()).toBeGreaterThan(20);
      expect(solver.getTransformedPresetGraphics()).not.toBeNull();
      expect(solver.isGroundVehicleActive()).toBe(preset.isGroundVehicle);
      solver.step(35, 1 / 60);
      const tel = solver.computeTelemetry(35);
      expect(tel.windSpeedMs).toBe(35);
      expect(tel.windSpeedKmh).toBeCloseTo(126, 0);
      expect(tel.cd).toBeGreaterThan(0.04);
      expect(tel.dragForceN).toBeGreaterThan(0);
      expect(tel.reynolds).toBeGreaterThan(1e5);

      const contour = solver.extractContourFor3D();
      expect(contour.length).toBeGreaterThanOrEqual(8);
    }

    // F1 car generates negative lift (downforce) at neutral pitch
    solver.loadPreset('f1');
    solver.setPitchDeg(0);
    solver.step(60, 1 / 60);
    const f1Tel = solver.computeTelemetry(60);
    expect(f1Tel.cl).toBeLessThan(0);
    expect(f1Tel.liftForceN).toBeLessThan(0);

    // Freehand painting, erasing, polygon fill, and image silhouette extraction
    solver.clearObstacles();
    expect(countSolid()).toBe(0);

    solver.paintCircle(62, 45, 4, true);
    const afterBrush = countSolid();
    expect(afterBrush).toBeGreaterThan(15);

    solver.paintCircle(62, 45, 4, false);
    expect(countSolid()).toBeLessThan(afterBrush);

    solver.fillPolygon([
      { x: 45, y: 36 },
      { x: 82, y: 36 },
      { x: 88, y: 54 },
      { x: 40, y: 54 },
    ]);
    expect(countSolid()).toBeGreaterThan(50);

    // Pitch rotation preserves solid obstacle presence
    solver.setPitchDeg(14);
    expect(countSolid()).toBeGreaterThan(40);

    // Image silhouette extraction from a synthetic RGBA buffer (centered opaque dark rectangle)
    const imgW = 32;
    const imgH = 16;
    const rgba = new Uint8ClampedArray(imgW * imgH * 4);
    for (let y = 4; y < 12; y++) {
      for (let x = 6; x < 26; x++) {
        const idx = (y * imgW + x) * 4;
        rgba[idx] = 20;
        rgba[idx + 1] = 25;
        rgba[idx + 2] = 35;
        rgba[idx + 3] = 255;
      }
    }
    const extracted = solver.applyImageSilhouette(rgba, imgW, imgH);
    expect(extracted).toBeGreaterThan(40);
  });

  it('builds 8 realistic 3D Wind Tunnel presets (sleek F1, stand-free floating aerospace, SpaceX cutaway), wraps RK4 streamlines via three-mesh-bvh, and computes Aerodynamics Calculator formulas', () => {
    expect(PRESET_3D_LIST).toHaveLength(8);

    for (const preset of PRESET_3D_LIST) {
      const audit = getWindTunnel3DAssemblyAudit(preset.id);
      expect(audit.partsCount).toBeGreaterThanOrEqual(6);
      expect(audit.isGrounded).toBe(true);
      expect(audit.hasNoStand).toBe(true);
      expect(audit.isFloatingAerospace).toBe(!preset.isGroundVehicle);
      expect(audit.maxGap).toBeLessThanOrEqual(0.025);
    }

    // F1 must be sleek, low & long (~4.8:1 aspect ratio)
    const f1Audit = getWindTunnel3DAssemblyAudit('f1');
    expect(f1Audit.aspectLengthToHeight).toBeGreaterThanOrEqual(3.8);

    // Floating calibration sphere and SpaceX cutaway also have ZERO stands
    const sphereAudit = getWindTunnel3DAssemblyAudit('sphere');
    expect(sphereAudit.isFloatingAerospace).toBe(true);
    expect(sphereAudit.hasNoStand).toBe(true);

    const spacexClosed = getWindTunnel3DAssemblyAudit('spacex', { fairingCutaway: false });
    const spacexCutaway = getWindTunnel3DAssemblyAudit('spacex', { fairingCutaway: true });
    expect(spacexCutaway.hasNoStand).toBe(true);
    expect(spacexCutaway.partsCount).toBeGreaterThan(spacexClosed.partsCount);

    // three-mesh-bvh + RK4 streamline wrapping & volumetric High/Low Pressure clouds
    const f22Model = buildPreset3DModel('f22');
    f22Model.position.set(0, 1.48, 0);
    f22Model.updateMatrixWorld(true);
    const f22Meshes: THREE.Mesh[] = [];
    f22Model.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) f22Meshes.push(c as THREE.Mesh);
    });
    const f22Box = new THREE.Box3().setFromObject(f22Model);
    const flowField = buildBvhRk4FlowField({
      targetMeshes: f22Meshes,
      modelBox: f22Box,
      pitchDeg: 4,
      yawDeg: 0,
      isGroundVehicle: false,
      hasWingedVortices: true,
      groundEffect: 0,
      streamlineColorMode: 'velocity',
    });
    expect(flowField.triangleCount).toBeGreaterThan(200);
    expect(flowField.ribbons.length).toBeGreaterThanOrEqual(30);
    expect(flowField.deflectedStreamCount).toBeGreaterThan(5);
    expect(flowField.pressureCloud.count).toBeGreaterThan(100);
    expect(flowField.minClearanceToMesh).toBeGreaterThanOrEqual(0.04);
    flowField.pressureCloud.material.dispose();
    flowField.pressureCloud.texture.dispose();
    flowField.pressureCloud.pointsObj.geometry.dispose();
    disposeObject3D(flowField.streamlineGroup);
    disposeObject3D(f22Model);

    // Extrude a 2D Honda Civic contour into a 3D mesh
    const solver = new WindTunnel2DSolver();
    solver.loadPreset('civic');
    const contour = solver.extractContourFor3D();
    const extruded = buildExtruded2DModel(contour, 1.25);
    expect(extruded.children.length).toBeGreaterThanOrEqual(1);
    disposeObject3D(extruded);

    // Aerodynamics Calculator verifies Dynamic Pressure q, Drag F_D, Downforce F_L, Reynolds Re, Mach M
    const calc = computeAerodynamicsCalculator({
      speedMs: 80,
      airDensityKgM3: 1.225,
      frontalAreaM2: 1.5,
      cd: 0.78,
      cl: -2.2,
      characteristicLengthM: 5.5,
      ambientTempC: 15,
    });
    // q = 0.5 * 1.225 * 80^2 = 3920 Pa
    expect(calc.dynamicPressurePa).toBeCloseTo(3920, 1);
    // F_D = 3920 * 1.5 * 0.78 = 4586.4 N
    expect(calc.dragForceN).toBeCloseTo(4586.4, 1);
    // F_L = 3920 * 1.5 * (-2.2) = -12936 N (Downforce)
    expect(calc.liftForceN).toBeCloseTo(-12936, 1);
    expect(calc.isDownforce).toBe(true);
    expect(calc.reynoldsNumber).toBeGreaterThan(2.5e7);
    expect(calc.machNumber).toBeCloseTo(80 / 340.29, 2);
  });

  it('models ideal-gas air density rho(T), Venturi Ground Effect downforce boost, aerodynamic thermal heating, and 3D surface CFD modes', () => {
    // Ideal gas law: colder air (-20°C) is denser than standard (+20°C) and hot (+60°C) air
    const rhoCold = computeAirDensityKgM3(-20);
    const rhoStd = computeAirDensityKgM3(20);
    const rhoHot = computeAirDensityKgM3(60);
    expect(rhoCold).toBeGreaterThan(1.38);
    expect(rhoStd).toBeCloseTo(1.204, 2);
    expect(rhoHot).toBeLessThan(1.07);
    expect(rhoCold).toBeGreaterThan(rhoStd);
    expect(rhoStd).toBeGreaterThan(rhoHot);

    // Aerodynamic stagnation/friction surface heating rises quadratically with speed above ambient
    const surfSlow = computeMaxSurfaceTempC(20, 15, 1.0);
    const surfFast = computeMaxSurfaceTempC(20, 100, 1.0);
    expect(surfSlow).toBeGreaterThan(20);
    expect(surfFast).toBeGreaterThan(surfSlow + 25);

    // Thermal & pressure colormaps progress from cool indigo/violet to hot yellow-white/red
    const thermalCool = sampleCfdThermalRgb(0.0);
    const thermalHot = sampleCfdThermalRgb(1.0);
    expect(thermalCool.b).toBeGreaterThan(thermalCool.r);
    expect(thermalHot.r).toBeGreaterThan(230);
    expect(thermalHot.g).toBeGreaterThan(200);

    const pSuction = sampleCfdPressureRgb(-1.0);
    const pAmbient = sampleCfdPressureRgb(0.0);
    const pStag = sampleCfdPressureRgb(1.0);
    expect(pSuction.b).toBeGreaterThan(pSuction.g);
    expect(pAmbient.g).toBeGreaterThan(pAmbient.r);
    expect(pStag.r).toBeGreaterThan(pStag.b);

    // Ground Effect ride height: lowering F1 to 15 mm strengthens negative downforce vs 120 mm
    const solver = new WindTunnel2DSolver();
    solver.loadPreset('f1');
    solver.setAmbientTempC(20);

    solver.setRideHeightMm(15);
    for (let i = 0; i < 6; i++) solver.step(75, 1 / 60);
    const lowRideTel = solver.computeTelemetry(75, 20);

    solver.setRideHeightMm(120);
    for (let i = 0; i < 6; i++) solver.step(75, 1 / 60);
    const highRideTel = solver.computeTelemetry(75, 20);

    expect(lowRideTel.groundEffectBoostPct).toBeGreaterThan(highRideTel.groundEffectBoostPct);
    expect(lowRideTel.liftForceN).toBeLessThan(highRideTel.liftForceN); // stronger negative downforce
    expect(lowRideTel.minUnderbodyCp).toBeLessThan(highRideTel.minUnderbodyCp);

    // Temperature physics: colder denser air (-20°C) produces higher drag and stronger downforce than hot air (+60°C)
    solver.setRideHeightMm(25);
    solver.setAmbientTempC(-20);
    const coldTel = solver.computeTelemetry(75, -20);
    solver.setAmbientTempC(60);
    const hotTel = solver.computeTelemetry(75, 60);
    expect(coldTel.airDensityKgM3).toBeGreaterThan(hotTel.airDensityKgM3);
    expect(coldTel.dragForceN).toBeGreaterThan(hotTel.dragForceN);
    expect(coldTel.liftForceN).toBeLessThan(hotTel.liftForceN);

    // Thermal field warms up around the body when stepping at high speed
    solver.setAmbientTempC(20);
    for (let i = 0; i < 10; i++) solver.step(95, 1 / 60);
    let maxTempNorm = 0;
    for (let i = 0; i < solver.temp.length; i++) {
      if (solver.temp[i] > maxTempNorm) maxTempNorm = solver.temp[i];
    }
    expect(maxTempNorm).toBeGreaterThan(0.15);

    // 3D Surface CFD Map cycles cleanly through pressure, thermal, and studio modes
    const f1Model = buildPreset3DModel('f1');
    expect(() =>
      applySurfaceCfdMap(f1Model, 'pressure', {
        windSpeedMs: 65,
        groundEffectIntensity: 0.9,
        ambientTempC: 20,
        isGroundVehicle: true,
      })
    ).not.toThrow();
    expect(() =>
      applySurfaceCfdMap(f1Model, 'thermal', {
        windSpeedMs: 95,
        groundEffectIntensity: 0.9,
        ambientTempC: 35,
        isGroundVehicle: true,
      })
    ).not.toThrow();
    expect(() =>
      applySurfaceCfdMap(f1Model, 'studio', {
        windSpeedMs: 45,
        groundEffectIntensity: 0.5,
        ambientTempC: 20,
        isGroundVehicle: true,
      })
    ).not.toThrow();
    disposeObject3D(f1Model);
  });

  it('traces Optics & Laser Bench dispersion, Snell refraction, focal length, mirrors, and TIR fiber waveguides accurately', () => {
    expect(OPTICS_PRESETS).toHaveLength(4);

    // Cauchy spectral dispersion: violet (415 nm) bends more than red (680 nm)
    const nViolet = computeDispersiveIndex(1.66, 415);
    const nRed = computeDispersiveIndex(1.66, 680);
    expect(nViolet).toBeGreaterThan(nRed);
    expect(wavelengthToHex(450)).toMatch(/^#[0-9a-f]{6}$/i);
    expect(wavelengthToHex(650)).toMatch(/^#[0-9a-f]{6}$/i);

    // Snell's Law refraction (air -> crown glass at 30°) and TIR (flint glass -> air at 45°)
    const refract = computeSnellLaw(1.0003, 1.52, 30);
    expect(refract.isTir).toBe(false);
    expect(refract.refractedAngleDeg).toBeCloseTo(19.21, 1);

    const tir = computeSnellLaw(1.66, 1.0003, 45);
    expect(tir.isTir).toBe(true);
    expect(tir.refractedAngleDeg).toBeNull();
    expect(tir.criticalAngleDeg).toBeCloseTo(37.05, 1);

    // Preset 1: Rainbow Prism Dispersion splits white light across 7 wavelengths
    const prism = buildOpticsPreset('prism');
    const prismTrace = traceOpticalScene(prism.laser, prism.elements, prism.n1Value, prism.n2Value);
    expect(prismTrace.segments.length).toBeGreaterThanOrEqual(21);
    expect(prismTrace.telemetry.dispersionSpreadDeg).toBeGreaterThan(1.5);

    // Preset 2: Convex Lens computes positive focal length & traces 5 parallel rays
    const lens = buildOpticsPreset('lens');
    const lensTrace = traceOpticalScene(lens.laser, lens.elements, lens.n1Value, lens.n2Value);
    expect(lensTrace.telemetry.focalLengthCm).not.toBeNull();
    expect(lensTrace.telemetry.focalLengthCm!).toBeGreaterThan(10);
    expect(lensTrace.segments.length).toBeGreaterThanOrEqual(15);

    // Preset 3: Curved & Flat Mirrors reflect all rays cleanly
    const mirror = buildOpticsPreset('mirror');
    const mirrorTrace = traceOpticalScene(mirror.laser, mirror.elements, mirror.n1Value, mirror.n2Value);
    expect(mirrorTrace.interactions.length).toBeGreaterThanOrEqual(3);
    expect(mirrorTrace.interactions.some((h) => h.isReflection)).toBe(true);

    // Preset 4: Optical Fiber TIR traps beam inside glass core via Total Internal Reflection
    const fiber = buildOpticsPreset('tir');
    const fiberTrace = traceOpticalScene(fiber.laser, fiber.elements, fiber.n1Value, fiber.n2Value);
    expect(fiberTrace.telemetry.isTirOccurred).toBe(true);
    expect(fiberTrace.telemetry.tirBounceCount).toBeGreaterThanOrEqual(1);
  });

  it('simulates Gravity & Spacetime N-body orbits, spacetime fabric wells, Black Hole accretion presets, and escape velocities accurately', () => {
    expect(GRAVITY_PRESETS).toHaveLength(6);

    // Solar System: Earth circular orbit at ~1 AU around 1 M☉ (~29.8 km/s, v_esc ~42.1 km/s)
    const solar = createGravityPreset('solar_system');
    const earthTel = computeGravityTelemetry(solar.bodies, 'earth');
    expect(earthTel.orbitalSpeedKms).toBeGreaterThan(26);
    expect(earthTel.orbitalSpeedKms).toBeLessThan(33);
    expect(earthTel.escapeVelocityKms).toBeGreaterThan(earthTel.orbitalSpeedKms * 1.35);
    expect(earthTel.eccentricity).toBeLessThan(0.08);
    expect(earthTel.kineticEnergyMjKg).toBeGreaterThan(0);
    expect(earthTel.potentialEnergyMjKg).toBeLessThan(0);
    expect(earthTel.totalEnergyMjKg).toBeLessThan(0);

    // Velocity-Verlet stepping preserves finite positions & accumulates trails for all 6 presets
    for (const preset of GRAVITY_PRESETS) {
      const state = createGravityPreset(preset.id);
      let bodies = state.bodies;
      for (let step = 0; step < 15; step++) {
        bodies = stepGravitySystem(bodies, 0.02, 4);
      }
      expect(bodies.length).toBeGreaterThanOrEqual(2);
      for (const b of bodies) {
        expect(Number.isFinite(b.x)).toBe(true);
        expect(Number.isFinite(b.z)).toBe(true);
      }
    }

    // 3D Spacetime fabric depression is deepest directly under mass and deeper under Black Hole than 1 M☉ star
    const bh = createGravityPreset('black_hole');
    const dipSolarCenter = computeSpacetimeDepression(0, 0, solar.bodies);
    const dipSolarFar = computeSpacetimeDepression(12, 12, solar.bodies);
    const dipBhCenter = computeSpacetimeDepression(0, 0, bh.bodies);
    expect(dipSolarCenter).toBeLessThan(dipSolarFar);
    expect(dipBhCenter).toBeLessThan(dipSolarCenter);

    // Launching a hyper-velocity satellite yields hyperbolic escape eccentricity (e > 1)
    const fastSat = createLaunchedSatellite(4.0, 0, 0, 5.2, 0);
    const withFastSat = [...solar.bodies, fastSat];
    const escapeTel = computeGravityTelemetry(withFastSat, fastSat.id);
    expect(escapeTel.eccentricity).toBeGreaterThan(1.0);
    expect(escapeTel.orbitClass).toBe('Hiperbola (Lepas)');
    expect(escapeTel.totalEnergyMjKg).toBeGreaterThan(0);
  });

  it('supports expanded arena elastic containment bounce, Black Hole mass growth, energy collisions, Stellar Death outcomes & Kepler-Nova system', () => {
    expect(ARENA_HALF_EXTENT).toBe(22.0);

    // 1. Fictional Exoplanet System (Kepler-Nova): Blue Giant + Pyros, Aqualon, Crystallis, Vortexia + 2 moons
    const kepler = createGravityPreset('kepler_nova');
    const ids = kepler.bodies.map((b) => b.id);
    expect(ids).toEqual(
      expect.arrayContaining(['kepler-star', 'pyros', 'aqualon', 'crystallis', 'vortexia', 'vortex-moon-1', 'vortex-moon-2'])
    );

    // 2. Elastic Containment Border reflects outward body inward & emits boundary_flash
    const wallEvents: GravityFxEvent[] = [];
    const runner = createSandboxBody('rocky', ARENA_HALF_EXTENT - 0.35, 0, 6.0, 0, 0.002, 1);
    const afterBounce = stepGravitySystem([runner], 0.04, 4, {
      boundaryMode: 'bounce',
      onEvent: (ev) => wallEvents.push(ev),
    });
    expect(afterBounce[0].vx).toBeLessThan(0);
    expect(afterBounce[0].x).toBeLessThanOrEqual(ARENA_HALF_EXTENT);
    expect(wallEvents.some((e) => e.kind === 'boundary_flash')).toBe(true);

    // 3. Black Hole Consumption absorbs mass & visibly expands Event Horizon radius
    const bhEvents: GravityFxEvent[] = [];
    const bhBody = createSandboxBody('black_hole', 0, 0, 0, 0, 6.0, 0);
    const startMass = bhBody.mass;
    const startRadius = bhBody.radius;
    const victimStar = createSandboxBody('star', 0.4, 0, -2.0, 0, 2.5, 1);
    const afterEat = stepGravitySystem([bhBody, victimStar], 0.02, 4, {
      onEvent: (ev) => bhEvents.push(ev),
    });
    expect(afterEat).toHaveLength(1);
    expect(afterEat[0].mass).toBeGreaterThan(startMass);
    expect(afterEat[0].radius).toBeGreaterThan(startRadius);
    expect(bhEvents.some((e) => e.kind === 'black_hole_consume')).toBe(true);

    // 4. High-Energy Collision triggers shatter shockwave + glowing debris burst
    const shatterEvents: GravityFxEvent[] = [];
    const pA = createSandboxBody('rocky', 0, 0, 4.5, 0, 0.002, 0);
    const pB = createSandboxBody('rocky', 0.25, 0, -4.5, 0, 0.002, 1);
    const afterShatter = stepGravitySystem([pA, pB], 0.02, 4, {
      onEvent: (ev) => shatterEvents.push(ev),
    });
    expect(shatterEvents.some((e) => e.kind === 'collision_shatter')).toBe(true);
    expect(afterShatter.some((b) => b.kind === 'debris')).toBe(true);

    // 5. Astrophysical Stellar Death outcomes: < 8 M☉ -> White Dwarf, 8–20 M☉ -> Pulsar, > 20 M☉ -> Black Hole
    const lowStar = createSandboxBody('star', 0, 0, 0, 0, 4.0, 0);
    const lowDeath = triggerStellarDeath([lowStar], lowStar.id);
    expect(lowDeath.bodies.some((b) => b.kind === 'white_dwarf')).toBe(true);
    expect(lowDeath.events.some((e) => e.kind === 'planetary_nebula')).toBe(true);

    const midStar = createSandboxBody('star', 0, 0, 0, 0, 14.0, 1);
    const midDeath = triggerStellarDeath([midStar], midStar.id);
    expect(midDeath.bodies.some((b) => b.kind === 'neutron_star' && b.hasPulsarJets)).toBe(true);
    expect(midDeath.events.some((e) => e.kind === 'supernova')).toBe(true);

    const highStar = createSandboxBody('star', 0, 0, 0, 0, 24.0, 2);
    const highDeath = triggerStellarDeath([highStar], highStar.id);
    expect(highDeath.bodies.some((b) => b.kind === 'black_hole')).toBe(true);
    expect(highDeath.events.some((e) => e.kind === 'hypernova')).toBe(true);
  });

  it('simulates Wave Tank 2D ripples, Double-Slit interference, Doppler frequency shift & supersonic Mach cones accurately', () => {
    const solver = new WaveTank2DSolver('double_slit');

    // Double-slit barrier has solid wall cells and two open slits
    for (let i = 0; i < 45; i++) {
      solver.step(420, 0, 0.08, 0.72, 0.5, 2);
    }
    let maxAmp = 0;
    for (let i = 0; i < solver.curr.length; i++) {
      if (Math.abs(solver.curr[i]) > maxAmp) maxAmp = Math.abs(solver.curr[i]);
    }
    expect(maxAmp).toBeGreaterThan(0.05);
    expect(solver.getOrderedOscilloscope()).toHaveLength(120);

    // Doppler approaching observer measures higher frequency than source
    const subsonic = computeDopplerTelemetry('doppler', 440, 0.4, 0.3, 0.5, 0.75, 0.5, 0.4);
    expect(subsonic.observedFreqHz).toBeGreaterThan(440);
    expect(subsonic.machConeHalfAngleDeg).toBeNull();

    // Supersonic Mach 1.5 produces Mach cone half-angle arcsin(1/1.5) ≈ 41.81°
    const supersonic = computeDopplerTelemetry('doppler', 440, 1.5, 0.3, 0.5, 0.75, 0.5, 0.8);
    expect(supersonic.machConeHalfAngleDeg).not.toBeNull();
    expect(supersonic.machConeHalfAngleDeg!).toBeCloseTo(41.81, 1);
  });

  it('computes Electromagnetism Lorentz Larmor radii, 3D helical trajectories, solenoid fields & Faraday induced EMF accurately', () => {
    const protonTel = computeLorentzTelemetry('proton', 1.2, 0, 15, 25);
    const alphaTel = computeLorentzTelemetry('alpha', 1.2, 0, 15, 25);
    // Alpha particle has m/q = 4/2 = 2× that of Proton => ~2× Larmor radius
    expect(alphaTel.larmorRadiusMm / protonTel.larmorRadiusMm).toBeCloseTo(2.0, 1);
    expect(protonTel.lorentzForcePN).toBeGreaterThan(0);

    // 3D helical trajectory generates finite coordinates with Lorentz force vectors & handles B = 0 cleanly
    const helix = computeLorentzTrajectory3D('electron', 1.0, 0, 14, 30, 120);
    expect(helix.length).toBe(121);
    expect(
      helix.every(
        (p) =>
          Number.isFinite(p.x) &&
          Number.isFinite(p.y) &&
          Number.isFinite(p.z) &&
          Number.isFinite(p.fy) &&
          Number.isFinite(p.fz)
      )
    ).toBe(true);
    const zeroB = computeLorentzTrajectory3D('proton', 0, 1200, 1100, 15, 60);
    expect(zeroB.length).toBeGreaterThan(10);

    // Solenoid core field B = mu0 * n * I scales linearly with turns & current
    expect(computeSolenoidCoreFieldMT(800, 4)).toBeCloseTo(computeSolenoidCoreFieldMT(400, 4) * 2, 4);

    // Faraday induction: pushing magnet into coil vs pulling out gives opposite-sign EMF & lights bulb
    const pushIn = computeFaradayInduction(-0.4, 1.8, 300, 1.2);
    const pullOut = computeFaradayInduction(-0.4, -1.8, 300, 1.2);
    expect(Math.abs(pushIn.emfVolts)).toBeGreaterThan(0.1);
    expect(Math.sign(pushIn.emfVolts)).toBe(-Math.sign(pullOut.emfVolts));
    expect(pushIn.bulbBrightness).toBeGreaterThan(0);
  });

  it('models Planetary Ballistics with quadratic drag and Chaotic Double Pendulum divergence accurately', () => {
    expect(PLANET_GRAVITY_PRESETS).toHaveLength(4);
    const moon = computeBallisticTrajectory(35, 45, 1.62, 0);
    const earth = computeBallisticTrajectory(35, 45, 9.81, 0);
    const jupiter = computeBallisticTrajectory(35, 45, 24.79, 0);
    const earthDrag = computeBallisticTrajectory(35, 45, 9.81, 0.012);

    expect(moon.rangeMeters).toBeGreaterThan(earth.rangeMeters * 4);
    expect(earth.rangeMeters).toBeGreaterThan(jupiter.rangeMeters * 2);
    expect(earthDrag.rangeMeters).toBeLessThan(earth.rangeMeters);

    // Chaotic double pendulums separated by 0.35° diverge significantly under RK4 integration
    const arms = createChaosPendulumSet(3, 138, 0.35);
    expect(arms).toHaveLength(3);
    const initialDiv = computeChaosDivergenceDeg(arms);
    for (let step = 0; step < 320; step++) {
      for (const arm of arms) {
        stepDoublePendulumArm(arm, 0.02, 9.81, 4);
      }
    }
    const laterDiv = computeChaosDivergenceDeg(arms);
    expect(laterDiv).toBeGreaterThan(initialDiv * 3);
  });

  it('enforces Ideal Gas Law PV=nRT, process locks (Isothermal/Isobaric/Isochoric/Adiabatic), Maxwell-Boltzmann PDF, and piston bounds', () => {
    const base = computeIdealGasState(300, 20, 1.0);
    // P * V = n * R * T => P(kPa) * V(L) == n * R * T
    expect(base.pressureKpa * base.volumeLiters).toBeCloseTo(1.0 * 8.314462618 * 300, 2);

    // Isothermal keeps T fixed when V halves (P doubles)
    const isoT = applyProcessConstraint('isothermal', base, 'V', 10);
    expect(isoT.temperatureK).toBeCloseTo(base.temperatureK, 6);
    expect(isoT.pressureAtm).toBeCloseTo(base.pressureAtm * 2, 4);

    // Isobaric keeps P fixed when T rises (V scales with T)
    const isoP = applyProcessConstraint('isobaric', base, 'T', 450);
    expect(isoP.pressureAtm).toBeCloseTo(base.pressureAtm, 3);
    expect(isoP.volumeLiters).toBeCloseTo(30, 3);

    // Isochoric keeps V fixed when T rises
    const isoV = applyProcessConstraint('isochoric', base, 'T', 600);
    expect(isoV.volumeLiters).toBeCloseTo(base.volumeLiters, 6);
    expect(isoV.pressureAtm).toBeCloseTo(base.pressureAtm * 2, 4);

    // Adiabatic compression raises temperature significantly
    const adiab = applyProcessConstraint('adiabatic', base, 'V', 10);
    expect(adiab.temperatureK).toBeGreaterThan(base.temperatureK * 1.4);

    // Kinetic particles remain strictly inside cylinder & produce valid Maxwell-Boltzmann histogram
    const particles = createGasParticles(80, 400, 0.6);
    for (let i = 0; i < 40; i++) {
      stepGasParticles(particles, 0.02, 400, 0.6);
    }
    for (const p of particles) {
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(0.6);
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(0.95);
    }
    const hist = computeSpeedHistogram(particles, 16, 1600);
    expect(hist).toHaveLength(16);
    expect(hist.some((v) => v > 0)).toBe(true);
    expect(evaluateMaxwellBoltzmannPdf(500, 400)).toBeGreaterThan(0);
  });

  it('builds FluidX3D thin GLSL tubular filaments across all 4 seeding rakes, Q-criterion vortices, and Inductiva 2D-in-3D CFD slice planes', () => {
    const f1Model = buildPreset3DModel('f1');
    f1Model.updateMatrixWorld(true);
    const modelBox = new THREE.Box3().setFromObject(f1Model);
    const targetMeshes: THREE.Mesh[] = [];
    f1Model.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) targetMeshes.push(c as THREE.Mesh);
    });

    const rakes: StreamlineRakeMode3D[] = ['full', 'front_wing', 'roof_canopy', 'underbody'];
    for (const rakeMode of rakes) {
      const flow = buildBvhRk4FlowField({
        targetMeshes,
        modelBox,
        pitchDeg: 0,
        yawDeg: 0,
        isGroundVehicle: true,
        hasWingedVortices: true,
        groundEffect: 0.82,
        streamlineColorMode: 'velocity',
        rakeMode,
        initialSliceAxis: 'centerline_z',
        initialSlicePosition: 0,
        initialSliceFieldMode: 'pressure',
        windSpeedMs: 75,
      });

      expect(flow.triangleCount).toBeGreaterThan(100);
      expect(flow.filamentCount).toBeGreaterThanOrEqual(50);
      if (rakeMode === 'full') {
        expect(flow.filamentCount).toBe(78);
      }
      expect(flow.vortexCount).toBeGreaterThanOrEqual(6);
      expect(flow.filamentMaterial.isShaderMaterial).toBe(true);
      expect(flow.vortexMaterial.isShaderMaterial).toBe(true);
      expect(flow.minClearanceToMesh).toBeGreaterThan(0);

      // Verify custom GLSL attributes exist on TubeGeometry filaments
      const firstGeo = flow.ribbons[0].mesh.geometry;
      expect(firstGeo.attributes.aSpeedNorm).toBeDefined();
      expect(firstGeo.attributes.aPressureCp).toBeDefined();
      expect(firstGeo.attributes.aThermalNorm).toBeDefined();
      expect(firstGeo.attributes.aPhase).toBeDefined();

      // Verify interactive 2D-in-3D CFD Slice Plane scrubs smoothly across all axes and field modes
      const axes: SlicePlaneAxis3D[] = ['centerline_z', 'wake_x', 'horizontal_y', 'off'];
      const fields: SliceFieldMode3D[] = ['pressure', 'velocity', 'thermal'];
      for (const axis of axes) {
        const fieldMode = fields[axes.indexOf(axis) % fields.length];
        expect(() => flow.slicePlane.updateSlice(axis, 0.25, fieldMode, 75)).not.toThrow();
        expect(flow.slicePlane.group.visible).toBe(axis !== 'off');
      }

      // Check RGBA DataTexture contains active visible CFD field texels
      flow.slicePlane.updateSlice('centerline_z', 0, 'pressure', 75);
      const imgData = flow.slicePlane.texture.image.data as Uint8Array;
      let nonZeroAlpha = 0;
      for (let i = 3; i < imgData.length; i += 4) {
        if (imgData[i] > 20) nonZeroAlpha++;
      }
      expect(nonZeroAlpha).toBeGreaterThan(500);

      expect(() => flow.dispose()).not.toThrow();
    }

    disposeObject3D(f1Model);
  });

  it('maps all 18 scientists across all 8 Physics Lab modules to exact English Wikipedia slugs and caches Wikipedia REST API portrait fetches', async () => {
    const modules = Object.values(THEORY_DATA);
    expect(modules).toHaveLength(8);

    const allScientists = modules.flatMap((m) => m.scientists);
    expect(allScientists).toHaveLength(18);

    const expectedSlugs = new Set([
      'Daniel_Bernoulli',
      'Osborne_Reynolds',
      'Willebrord_Snellius',
      'Isaac_Newton',
      'Albert_Einstein',
      'Johannes_Kepler',
      'Christian_Doppler',
      'Thomas_Young_(scientist)',
      'John_Scott_Russell',
      'Jules_Dumont_d%27Urville',
      'Hendrik_Lorentz',
      'Michael_Faraday',
      'Galileo_Galilei',
      'Ludwig_Boltzmann',
      'James_Clerk_Maxwell',
      'Edward_Norton_Lorenz',
      'Charles_Francis_Richter',
      'Hiroo_Kanamori',
    ]);

    const actualSlugs = new Set(allScientists.map((s) => s.wikipediaSlug));
    expect(actualSlugs).toEqual(expectedSlugs);

    // Verify cached Wikipedia REST API portrait fetcher with mocked fetch (zero network dependency)
    clearWikipediaPortraitCache();
    let fetchCalls = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request) => {
      fetchCalls += 1;
      const urlStr = String(url);
      if (urlStr.includes('Thomas_Young')) {
        return {
          ok: true,
          json: async () => ({
            thumbnail: { source: 'https://upload.wikimedia.org/mock/thomas_young.jpg' },
          }),
        } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    }) as typeof fetch;

    try {
      const first = await fetchWikipediaPortrait('Thomas_Young_(scientist)');
      const second = await fetchWikipediaPortrait('Thomas_Young_(scientist)');
      expect(first).toBe('https://upload.wikimedia.org/mock/thomas_young.jpg');
      expect(second).toBe(first);
      expect(fetchCalls).toBe(1); // Cached after first fetch

      const offlineFallback = await fetchWikipediaPortrait('Missing_Slug_Test');
      expect(offlineFallback).toBeNull();
    } finally {
      globalThis.fetch = origFetch;
      clearWikipediaPortraitCache();
    }
  });

  it('computes accurate Geometric Optics (4 devices, Dalil Esbach, focal singularity) and Eyeglass Defect corrections (Miopi & Hipermetropi)', () => {
    // Convex lens: f = +10 cm, s = 30 cm (Ruang III) -> s' = +15 cm (Ruang II), Nyata, Terbalik, Diperkecil (M = 0.5)
    const convexR3 = computeGeometricOpticsState('convex_lens', 10, 30, 6);
    expect(convexR3.focalLengthCm).toBe(10);
    expect(convexR3.imageDistCm).toBeCloseTo(15, 5);
    expect(convexR3.magnificationAbs).toBeCloseTo(0.5, 5);
    expect(convexR3.imageHeightCm).toBeCloseTo(-3, 5);
    expect(convexR3.powerDioptri).toBeCloseTo(10, 5);
    expect(convexR3.isReal).toBe(true);
    expect(convexR3.isUpright).toBe(false);
    expect(convexR3.esbachSumNote).toContain('5');

    // Concave mirror at focal point (s = f = 12 cm) -> image at infinity
    const atFocus = computeGeometricOpticsState('concave_mirror', 12, 12, 4);
    expect(atFocus.isAtInfinity).toBe(true);
    expect(atFocus.imageDistCm).toBeNull();

    // Concave mirror Ruang I (s = 6 cm < f = 12 cm) -> s' = -12 cm, Maya, Tegak, Diperbesar (M = 2x)
    const concaveR1 = computeGeometricOpticsState('concave_mirror', 12, 6, 4);
    expect(concaveR1.imageDistCm).toBeCloseTo(-12, 5);
    expect(concaveR1.isReal).toBe(false);
    expect(concaveR1.isUpright).toBe(true);
    expect(concaveR1.magnificationAbs).toBeCloseTo(2, 5);

    // Convex mirror & Concave lens always produce Maya, Tegak, Diperkecil (s' < 0, |M| < 1)
    const convexMirror = computeGeometricOpticsState('convex_mirror', 15, 30, 5);
    expect(convexMirror.imageDistCm).toBeCloseTo(-10, 5);
    expect(convexMirror.isReal).toBe(false);
    expect(convexMirror.isUpright).toBe(true);
    expect(convexMirror.sizeLabel).toBe('Diperkecil');

    const concaveLens = computeGeometricOpticsState('concave_lens', 20, 20, 4);
    expect(concaveLens.imageDistCm).toBeCloseTo(-10, 5);
    expect(concaveLens.powerDioptri).toBeCloseTo(-5, 5);
    expect(concaveLens.isReal).toBe(false);

    // Eyeglass Defect Solver: Miopi PR = 200 cm -> P = -0.50 D, f = -200 cm
    const miopi = computeVisionDefectCorrection({ defect: 'miopi', punctumRemotumCm: 200 });
    expect(miopi.powerDioptri).toBeCloseTo(-0.5, 5);
    expect(miopi.focalLengthCm).toBeCloseTo(-200, 5);

    // Eyeglass Defect Solver: Hipermetropi PP = 50 cm, s_n = 25 cm -> P = 4 - 2 = +2.00 D, f = +50 cm
    const hiper = computeVisionDefectCorrection({
      defect: 'hipermetropi',
      punctumProximumCm: 50,
      normalReadingCm: 25,
    });
    expect(hiper.powerDioptri).toBeCloseTo(2.0, 5);
    expect(hiper.focalLengthCm).toBeCloseTo(50, 5);
  });

  it('generates 100% solvable procedural Laser Maze levels across all 3 difficulty tiers and both Arrange and Guess play modes', () => {
    // Reflection law sanity checks
    expect(reflectDirection('E', '/')).toBe('N');
    expect(reflectDirection('N', '/')).toBe('E');
    expect(reflectDirection('W', '/')).toBe('S');
    expect(reflectDirection('S', '/')).toBe('W');
    expect(reflectDirection('E', '\\')).toBe('S');
    expect(reflectDirection('S', '\\')).toBe('E');
    expect(reflectDirection('W', '\\')).toBe('N');
    expect(reflectDirection('N', '\\')).toBe('W');

    const tiers: MazeDifficulty[] = ['easy', 'medium', 'hard'];
    for (const diff of tiers) {
      const spec = MAZE_DIFFICULTY_META[diff];

      for (let seedOffset = 1; seedOffset <= 5; seedOffset++) {
        // 1. Arrange Mode: starts scrambled (not yet solved), and restoring solution orientations hits Target Crystal
        const arrangeLevel = generateLaserMazeLevel(diff, 'arrange', 1000 + seedOffset * 97);
        expect(arrangeLevel.cols).toBe(spec.cols);
        expect(arrangeLevel.rows).toBe(spec.rows);
        expect(arrangeLevel.target).not.toBeNull();

        const initialTrace = traceLaserMaze(arrangeLevel);
        expect(initialTrace.hitTarget).toBe(false);

        const solvedTrace = traceLaserMaze(withSolvedMirrors(arrangeLevel));
        expect(solvedTrace.hitTarget).toBe(true);
        expect(solvedTrace.bounceCount).toBeGreaterThanOrEqual(3);

        // 2. Guess Mode: 4 distinct A/B/C/D ports, locked mirrors trace straight to correctExitPort
        const guessLevel = generateLaserMazeLevel(diff, 'guess', 5000 + seedOffset * 131);
        expect(guessLevel.cols).toBe(spec.cols);
        expect(guessLevel.rows).toBe(spec.rows);
        expect(guessLevel.exitPorts).toHaveLength(4);
        expect(guessLevel.exitPorts.map((p) => p.label)).toEqual(['A', 'B', 'C', 'D']);
        expect(guessLevel.correctExitPort).not.toBeNull();

        const guessTrace = traceLaserMaze(guessLevel);
        expect(guessTrace.hitExitPort).toBe(guessLevel.correctExitPort);
        expect(guessTrace.bounceCount).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('parses Function Wars math expressions safely with implicit multiplication, precedence, trig/log/tanh/abs/sqrt, and syntax errors', () => {
    const p1 = parseMathExpression('2x + 3');
    expect(p1.ok).toBe(true);
    if (p1.ok) expect(p1.fn(4)).toBeCloseTo(11, 8);

    // Unary minus & right-associative exponentiation: -x^2 at x=3 => -9; 2^3^2 => 512
    const pPow = parseMathExpression('-x^2');
    expect(pPow.ok).toBe(true);
    if (pPow.ok) expect(pPow.fn(3)).toBeCloseTo(-9, 8);

    const pRightPow = parseMathExpression('2^3^2');
    expect(pRightPow.ok).toBe(true);
    if (pRightPow.ok) expect(pRightPow.fn(0)).toBeCloseTo(512, 8);

    // Implicit multiplication with functions, parentheses, and constants
    const pImplicit = parseMathExpression('2sin(pi/2) + (x+1)(x-1) + log(100) + abs(-3) + sqrt(9) + tanh(0)');
    expect(pImplicit.ok).toBe(true);
    if (pImplicit.ok) expect(pImplicit.fn(3)).toBeCloseTo(2 + 8 + 2 + 3 + 3 + 0, 6);

    // Invalid expressions return structured errors without throwing
    expect(parseMathExpression('').ok).toBe(false);
    expect(parseMathExpression('sin(x').ok).toBe(false);
    expect(parseMathExpression('alert(1)').ok).toBe(false);
  });

  it('anchors Function Wars shots to shooter (x0, y0), carves destructible blast craters for tunneling, awards multi-target combos, and generates valid 3v3 AI curves', () => {
    const shooter = {
      id: 'p1-0',
      team: 'p1' as const,
      name: 'Calculon',
      x: -15,
      y: -4,
      radius: 1.0,
      alive: true,
      facing: 1 as const,
      color: '#38BDF8',
    };

    // Coordinate anchoring: even when f(0) != 0 (e.g. cos(x) has f(0)=1), y(x0) MUST equal y0
    const cosExpr = parseMathExpression('2*cos(x/2)');
    expect(cosExpr.ok).toBe(true);
    if (cosExpr.ok) {
      const sim = simulateFunctionShot({
        shooter,
        fn: cosExpr.fn,
        obstacles: [],
        craters: [],
        targets: [],
        units: [shooter],
      });
      expect(sim.points[0].x).toBeCloseTo(shooter.x, 6);
      expect(sim.points[0].y).toBeCloseTo(shooter.y, 6);
    }

    // Destructible obstacle + blast crater tunneling
    const wallObs = [{ id: 'w1', kind: 'circle' as const, x: -5, y: -4, radius: 2.0 }];
    const flatFn = (x: number) => 0 * x;
    const blockedShot = simulateFunctionShot({
      shooter,
      fn: flatFn,
      obstacles: wallObs,
      craters: [],
      targets: [],
      units: [shooter],
    });
    expect(blockedShot.obstacleImpact).not.toBeNull();
    expect(isPointInObstacleSolid(-5, -4, wallObs, [])).toBe(true);

    // Carving craters along the obstacle allows the exact same flat shot to pass right through!
    const carvedCraters = [{ x: -5, y: -4, radius: 2.6 }];
    expect(isPointInObstacleSolid(-5, -4, wallObs, carvedCraters)).toBe(false);
    const tunneledShot = simulateFunctionShot({
      shooter,
      fn: flatFn,
      obstacles: wallObs,
      craters: carvedCraters,
      targets: [
        { id: 't1', shape: 'circle', x: 5, y: -4, radius: 1.1, points: 100, alive: true, color: '#FB7185' },
        { id: 't2', shape: 'star', x: 14, y: -4, radius: 1.1, points: 200, alive: true, color: '#FACC15' },
      ],
      units: [shooter],
    });
    expect(tunneledShot.obstacleImpact).toBeNull();
    expect(tunneledShot.hitEvents).toHaveLength(2);
    expect(tunneledShot.comboMultiplier).toBe(2);
    expect(tunneledShot.totalPointsAwarded).toBe((100 + 200) * 2);

    // Procedural 3v3 Vs AI & Hotseat arenas + AI solver + Global Search discovery
    const aiMatch = createArenaMatch('vs-ai', 4242);
    expect(aiMatch.units.filter((u) => u.team === 'p1')).toHaveLength(3);
    expect(aiMatch.units.filter((u) => u.team === 'ai')).toHaveLength(3);
    expect(aiMatch.obstacles.length).toBeGreaterThanOrEqual(5);

    const aiUnit = aiMatch.units.find((u) => u.team === 'ai')!;
    const aiExpr = computeAiShotExpression(aiUnit, aiMatch.units, aiMatch.obstacles, aiMatch.craters, 99);
    expect(parseMathExpression(aiExpr).ok).toBe(true);
    expect(getActiveUnit(aiMatch)?.team).toBe('p1');

    const soloMatch = createArenaMatch('solo', 777);
    expect(soloMatch.targets.length).toBe(6);

    const searchHits = searchScienceHub('Function Wars');
    expect(searchHits.some((h) => h.tab === 'math')).toBe(true);
  });

  it('builds valid parseable curves for every Function Wars Strategy Deck parameter slider and special tactic', () => {
    const generated = [
      buildAmplitudeFormula(3.0),
      buildAmplitudeFormula(1.0),
      buildFrequencyFormula('stretch', 2.0),
      buildFrequencyFormula('compress', 2.0),
      buildDirectionSlopeFormula('sin', true, 0.3),
      buildDirectionSlopeFormula('parabola', true, -0.2),
      ...SPECIAL_FUNCTION_TACTICS.map((t) => t.primaryExpr),
      ...SPECIAL_FUNCTION_TACTICS.filter((t) => Boolean(t.secondaryExpr)).map((t) => t.secondaryExpr!),
    ];

    expect(generated).toContain('3*sin(x)');
    expect(generated).toContain('3*sin(x/2)');
    expect(generated).toContain('sin(2*x)');
    expect(generated).toContain('-0.02*x^2 + 0.5*x');
    expect(generated).toContain('4*tanh(x/4)');
    expect(generated).toContain('-abs(x - 10) + 10');
    expect(generated).toContain('2*sqrt(abs(x))');
    expect(generated).toContain('3*log(abs(x)+1)');

    for (const expr of generated) {
      const parsed = parseMathExpression(expr);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(Number.isFinite(parsed.fn(0))).toBe(true);
        expect(Number.isFinite(parsed.fn(5))).toBe(true);
      }
    }
  });

  it('computes accurate NIST Mount Blue Sky, GPS, and Schwarzschild Gravitational Time Dilation and exposes all 8 Relativity & Warp Drive references', () => {
    // Boulder (~1,655 m) vs Mount Blue Sky (~4,326 m) -> Δh = 2,671 m -> Δf/f ≈ 2.91e-13 (~25.2 ns/day)
    const nist = computeGravitationalTimeDilation({
      presetId: 'nist_blue_sky',
      elevationDeltaM: 2671,
    });
    expect(nist.regime).toBe('weak_field');
    expect(nist.fractionalShift).toBeGreaterThan(2.5e-13);
    expect(nist.fractionalShift).toBeLessThan(3.3e-13);
    expect(nist.dailyOffsetNs).toBeGreaterThan(24);
    expect(nist.dailyOffsetNs).toBeLessThan(27);
    expect(nist.nistDetectabilityFactor).toBeGreaterThan(2e5);

    // GPS net +38.64 μs/day
    const gps = computeGravitationalTimeDilation({ presetId: 'gps_orbit' });
    expect(gps.dailyOffsetUs).toBeCloseTo(38.64, 1);

    // Strong-field Schwarzschild near Black Hole photon sphere (r = 1.5 Rs -> dτ/dt = √(1/3) ≈ 0.5774)
    const bh = computeGravitationalTimeDilation({ presetId: 'black_hole', rsRatio: 1.5 });
    expect(bh.regime).toBe('strong_field');
    expect(bh.clockRateRatio).toBeCloseTo(Math.sqrt(1 / 3), 4);
    expect(bh.oneHourFarObserverMinutes).toBeCloseTo(60 * Math.sqrt(1 / 3), 2);

    // All 18 curated citations (6 YouTube videos + 12 peer-reviewed papers)
    expect(GRAVITY_REFERENCES).toHaveLength(18);
    expect(GRAVITY_REFERENCES.filter((r) => r.kind === 'video')).toHaveLength(6);
    expect(GRAVITY_REFERENCES.filter((r) => r.kind === 'paper')).toHaveLength(12);
    expect(GRAVITY_REFERENCES.some((r) => r.url === 'https://www.youtube.com/watch?v=88dQQCY4CVU')).toBe(true);
    expect(GRAVITY_REFERENCES.some((r) => r.url === 'https://www.youtube.com/watch?v=8StgrfJUGf4')).toBe(true);
    expect(GRAVITY_REFERENCES.some((r) => r.url === 'https://www.youtube.com/watch?v=qUtPm1eR7hQ')).toBe(true);
    expect(GRAVITY_REFERENCES.some((r) => r.url === 'https://www.youtube.com/watch?v=eyZEqSPeMwg')).toBe(true);
    expect(GRAVITY_REFERENCES.some((r) => r.url === 'https://www.youtube.com/watch?v=NIk_0AW5hFU')).toBe(true);
    expect(GRAVITY_REFERENCES.some((r) => r.url === 'https://www.youtube.com/watch?v=BlfeDPMLQ8I')).toBe(true);

    // Top Gravity scientist strip retains Einstein & Johannes Kepler
    expect(THEORY_DATA.gravity.scientists.map((s) => s.name)).toEqual([
      'Albert Einstein',
      'Johannes Kepler',
    ]);
  });

  it('evaluates Alcubierre top-hat shaping, contraction/expansion scalar θ, equatorial shear energy density, Lorentz factor, and all 6 cosmology models', () => {
    // f(r_s) ≈ 1 inside bubble (r=0), ≈ 0.5 at wall (r=R), ≈ 0 far outside
    expect(evaluateAlcubierreShape(0, 3.0, 2.0)).toBeCloseTo(1.0, 3);
    expect(evaluateAlcubierreShape(3.0, 3.0, 2.0)).toBeCloseTo(0.5, 2);
    expect(evaluateAlcubierreShape(8.0, 3.0, 2.0)).toBeLessThan(1e-4);

    // df/dr_s is strictly negative at the wall r=R
    expect(evaluateAlcubierreShapeDerivative(3.0, 3.0, 2.0)).toBeLessThan(-0.5);

    // Expansion scalar θ: negative (contraction) ahead (+x), positive (expansion) behind (-x)
    const thetaAhead = evaluateAlcubierreExpansionTheta(3.0, 0, 0, 2.5, 3.0, 2.0);
    const thetaBehind = evaluateAlcubierreExpansionTheta(-3.0, 0, 0, 2.5, 3.0, 2.0);
    expect(thetaAhead).toBeLessThan(0);
    expect(thetaBehind).toBeGreaterThan(0);
    expect(thetaAhead).toBeCloseTo(-thetaBehind, 6);

    // Equatorial shear energy density ρ: zero on travel axis (y=z=0), strictly negative on equatorial ring (y=R)
    expect(evaluateAlcubierreEnergyDensity(3.0, 0, 0, 2.5, 3.0, 2.0)).toBeCloseTo(0, 10);
    expect(evaluateAlcubierreEnergyDensity(0, 3.0, 0, 2.5, 3.0, 2.0)).toBeLessThan(0);

    // Lorentz factor γ(0) = 1, γ(0.8660254) ≈ 2
    expect(computeLorentzFactor(0)).toBeCloseTo(1.0, 6);
    expect(computeLorentzFactor(Math.sqrt(3) / 2)).toBeCloseTo(2.0, 4);

    // Telemetry checks across Alcubierre FTL, Sub-Luminal Physical Warp, and Collapse modes
    const ftlTel = computeWarpTelemetry({ ...DEFAULT_WARP_PARAMS, warpMode: 'alcubierre', speedC: 4.2465 });
    expect(ftlTel.energySign).toBe('negative');
    expect(ftlTel.causalityStatus).toBe('ctc_risk');
    expect(ftlTel.proximaCentauriYears).toBeCloseTo(PROXIMA_CENTAURI_LY / 4.2465, 4);

    const subTel = computeWarpTelemetry({ ...DEFAULT_WARP_PARAMS, warpMode: 'subluminal', speedC: 5.0 });
    expect(subTel.effectiveSpeedC).toBeLessThanOrEqual(0.95);
    expect(subTel.energySign).toBe('positive');
    expect(subTel.causalityStatus).toBe('safe');

    const collapseTel = computeWarpTelemetry({ ...DEFAULT_WARP_PARAMS, warpMode: 'collapse' });
    expect(collapseTel.energySign).toBe('collapsing');
    expect(collapseTel.causalityStatus).toBe('gw_burst');

    // Verify all 6 cosmology models, 5 warp energy milestones, and 5 "What Is Space?" eras
    expect(COSMOLOGY_MODELS.map((m) => m.id)).toEqual([
      'flat',
      'closed',
      'open',
      'torus',
      'holographic',
      'multiverse',
    ]);
    expect(WARP_ENERGY_HISTORY).toHaveLength(5);
    expect(WHAT_IS_SPACE_ERAS).toHaveLength(5);
  });

  it('verifies All-in-One Wave & Ocean Hydrodynamics Lab physics, 3D presets, Rayleigh distribution, Wave Calculator, and references', () => {
    // 1. Category A expanded classical waves: 4 modes including Standing Wave Harmonics
    expect(WAVE_MODES.map((m) => m.id)).toEqual([
      'double_slit',
      'two_point',
      'doppler',
      'standing',
    ]);

    const solver = new WaveTank2DSolver('double_slit');
    solver.configure({ slitHalfSpacing: 12, slitHalfWidth: 3 });
    for (let i = 0; i < 115; i++) {
      solver.step(420, 0, 0.12, 0.72, 0.5, 2);
    }
    const screen = solver.getScreenIntensityNormalized();
    expect(screen.length).toBe(solver.height);
    expect(Math.max(...screen)).toBeGreaterThan(0.5);

    // Standing Wave Harmonics (n=3 fixed vs free end)
    const fixed3 = computeStandingWaveProfile(3, 'fixed', 0, 120);
    expect(fixed3.nodesU).toHaveLength(4);
    expect(fixed3.antinodesU).toHaveLength(3);
    const free3 = computeStandingWaveProfile(3, 'free', 0, 120);
    expect(free3.nodesU).toHaveLength(3);
    expect(free3.antinodesU).toHaveLength(3);
    expect(free3.antinodesU[2]).toBeCloseTo(1.0, 5);

    // 2. Category B: 5 Ocean Modes & 4 Marine Presets
    expect(OCEAN_WAVE_MODES).toHaveLength(5);
    expect(OCEAN_PRESETS).toHaveLength(4);

    // Airy dispersion: deeper water -> faster phase speed for long waves
    const deepDisp = computeAiryDispersion(100, 120);
    const shallowDisp = computeAiryDispersion(100, 6);
    expect(deepDisp.phaseSpeedMs).toBeGreaterThan(shallowDisp.phaseSpeedMs);
    expect(deepDisp.regime).toBe('deep');

    // Green's Law coastal shoaling factor amplifies wave height as depth drops
    expect(computeShoalingFactor(5, 120)).toBeGreaterThan(2.0);

    // Airy particle orbits: circular in deep water, flattened ellipse in shallow water
    const deepOrbits = sampleAiryParticleOrbits(1.2, { ...DEFAULT_OCEAN_PARAMS, waterDepthM: 120 });
    const shallowOrbits = sampleAiryParticleOrbits(1.2, { ...DEFAULT_OCEAN_PARAMS, waterDepthM: 6 });
    expect(deepOrbits[0].circularity).toBeGreaterThan(0.95);
    expect(shallowOrbits[0].circularity).toBeLessThan(0.55);

    // Crossing Seas ±45° Draupner Rogue Wave trigger exceeds Hmax / Hs >= 2.0
    const rogueTel = computeOceanTelemetry(
      2.4,
      {
        ...DEFAULT_OCEAN_PARAMS,
        mode: 'crossing_seas',
        significantHeightM: 11.8,
        windEnergyPct: 85,
        crossingAngleDeg: 45,
        roguePulseAgeSec: 3.0,
      },
      'oil_rig'
    );
    expect(rogueTel.isRogueWave).toBe(true);
    expect(rogueTel.abnormalityIndex).toBeGreaterThanOrEqual(2.0);
    expect(rogueTel.energyDensityKjM2).toBeGreaterThan(200);

    // Rogue Hole inversion creates deep negative trough
    const holeSample = sampleOceanSurface(
      0,
      0,
      2.4,
      {
        ...DEFAULT_OCEAN_PARAMS,
        mode: 'crossing_seas',
        significantHeightM: 12,
        rogueHoleMode: true,
        roguePulseAgeSec: 3.0,
      },
      'oil_rig'
    );
    expect(holeSample.y).toBeLessThan(-8);

    // 3. Rayleigh PDF & Exceedance Probability + Wave Calculator
    expect(computeRayleighWavePdf(6, 12)).toBeGreaterThan(computeRayleighWavePdf(24, 12));
    expect(computeRayleighExceedance(24, 12)).toBeCloseTo(Math.exp(-8), 6);

    const calc = computeWaveCalculator({
      wavelengthM: 60,
      frequencyHz: 0.2,
      mediumSpeedMs: 343,
      sourceSpeedMs: 514.5,
      observerSpeedMs: 0,
      approaching: true,
      waveHeightMaxM: 25.6,
      significantHeightM: 11.9,
    });
    expect(calc.waveSpeedMs).toBeCloseTo(12.0, 2);
    expect(calc.machNumber).toBeCloseTo(1.5, 2);
    expect(calc.machConeAngleDeg).toBeCloseTo(41.8, 0);
    expect(calc.isRogueWave).toBe(true);
    expect(calc.abnormalityIndex).toBeGreaterThanOrEqual(2.1);

    // 4. All 4 Procedural 3D Ocean Presets pass multi-part & grounding audit
    (['oil_rig', 'sampan', 'cargo_ship', 'island_lighthouse'] as const).forEach((presetId) => {
      const audit = getOceanPreset3DAssemblyAudit(presetId);
      expect(audit.partsCount).toBeGreaterThanOrEqual(8);
      expect(audit.isAnchoredDeepOrWaterline).toBe(true);
      expect(audit.hasHumanAnchor).toBe(true);
    });

    // 5. Theory Deck Scientists, 5 Citations (incl. Veritasium WbM7GP7QoEM), & Global Search
    expect(THEORY_DATA.waves.scientists.map((s) => s.name)).toEqual([
      'Christian Doppler',
      'Thomas Young',
      'John Scott Russell',
      "Jules Dumont d'Urville",
    ]);
    expect(WAVE_SCIENTIFIC_REFERENCES).toHaveLength(5);
    expect(
      WAVE_SCIENTIFIC_REFERENCES.some((r) => r.url === 'https://www.youtube.com/watch?v=WbM7GP7QoEM')
    ).toBe(true);

    const searchHits = searchScienceHub('rogue wave');
    expect(searchHits.some((h) => h.id === 'phys-waves')).toBe(true);
  });

  it('verifies bidirectional Wind (Knots/Beaufort) ↔ Depth Breaking Cap ↔ Hs coupling, wind-rotated Gerstner waves, 2D island shoreline damping, and fixed lighthouse spotlight cone', () => {
    // 1. Beaufort Scale & Compass Heading helpers
    const gale = getBeaufortScaleInfo(38);
    expect(gale.scale).toBe(8);
    const hurricane = getBeaufortScaleInfo(70);
    expect(hurricane.scale).toBe(12);
    const eastHeading = getWindCompassInfo(90);
    expect(eastHeading.cardinalShort).toBe('T');
    expect(eastHeading.dirX).toBeCloseTo(1, 5);
    expect(eastHeading.dirZ).toBeCloseTo(0, 5);
    const northHeading = getWindCompassInfo(0);
    expect(northHeading.cardinalShort).toBe('U');
    expect(northHeading.dirX).toBeCloseTo(0, 5);
    expect(northHeading.dirZ).toBeCloseTo(-1, 5);

    // 2. Forward Coupling: Higher wind raises Hs; Shallow depth enforces H_max ≈ 0.78·d breaking cap
    const calmSea = computeCoupledHsFromWindAndDepth(12, 80, 45, 'swell');
    const stormSea = computeCoupledHsFromWindAndDepth(62, 80, 45, 'swell');
    expect(stormSea.significantHeightM).toBeGreaterThan(calmSea.significantHeightM + 8);
    expect(stormSea.depthLimited).toBe(false);

    const shallowCap = computeDepthBreakingCapHs(10);
    expect(shallowCap.maxIndividualBreakHeightM).toBeCloseTo(7.8, 1);
    const shallowStorm = computeCoupledHsFromWindAndDepth(65, 10, 45, 'swell');
    expect(shallowStorm.depthLimited).toBe(true);
    expect(shallowStorm.significantHeightM).toBeLessThanOrEqual(shallowCap.maxHsForDepthM + 0.05);

    // 3. Inverse Bidirectional Coupling: Manual Hs slider back-calculates Wind Knots & respects depth limit
    const invDeep = computeWindKnotsFromTargetHs(11.8, 80, 45, 'crossing_seas');
    expect(invDeep.depthLimited).toBe(false);
    expect(invDeep.windSpeedKnots).toBeGreaterThanOrEqual(52);
    expect(invDeep.beaufort.scale).toBeGreaterThanOrEqual(10);

    const invShallow = computeWindKnotsFromTargetHs(14.0, 10, 45, 'swell');
    expect(invShallow.depthLimited).toBe(true);
    expect(invShallow.significantHeightM).toBeLessThanOrEqual(shallowCap.maxHsForDepthM + 0.05);

    // 4. Wind-Rotated Gerstner Trochoidal Surface Sampler (bounded fold-free dx/dz + directional rotation)
    const eastSample = sampleGerstnerOceanPoint(
      14,
      0,
      1.8,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'swell', windDirectionDeg: 90, windSpeedKnots: 55 },
      'oil_rig',
      false
    );
    const northSample = sampleGerstnerOceanPoint(
      0,
      -14,
      1.8,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'swell', windDirectionDeg: 0, windSpeedKnots: 55 },
      'oil_rig',
      false
    );
    expect(Math.abs(eastSample.dx)).toBeLessThan(3.5);
    expect(Math.abs(eastSample.dz)).toBeLessThan(3.5);
    // Exact 90° rotational symmetry: sampling (14, 0) under East wind matches (0, -14) under North wind
    expect(eastSample.y).toBeCloseTo(northSample.y, 4);
    expect(Math.abs(eastSample.dydx)).toBeGreaterThan(Math.abs(eastSample.dydz));
    expect(Math.abs(northSample.dydz)).toBeGreaterThan(Math.abs(northSample.dydx));

    // 5. 2D Island Shoreline Collision Damping: active waves seaward, cleanly zero inside solid basalt rock
    const rockElevA = evaluateOceanElevation(
      34,
      0,
      2.6,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'swell', windSpeedKnots: 62 },
      'island_lighthouse',
      true
    );
    const rockElevB = evaluateOceanElevation(
      48,
      0,
      2.6,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'crossing_seas', windSpeedKnots: 65, roguePulseAgeSec: 3.0 },
      'island_lighthouse',
      true
    );
    expect(Math.abs(rockElevA)).toBeLessThan(1e-6);
    expect(Math.abs(rockElevB)).toBeLessThan(1e-6);

    const shoreSplashSample = sampleGerstnerOceanPoint(
      24.8,
      0,
      2.6,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'swell', windSpeedKnots: 58 },
      'island_lighthouse',
      true
    );
    expect(shoreSplashSample.shoreSplash).toBeGreaterThan(0.8);

    // 6. Fixed 3D Lighthouse Volumetric Spotlight Cone Orientation: apex inside lantern, wide flare outward
    const lighthouseAudit = getOceanPreset3DAssemblyAudit('island_lighthouse');
    expect(lighthouseAudit.lighthouseBeamApexAtLantern).toBe(true);
  });

  it('verifies 60 FPS GPU ocean uniform/wind synchronization, 4-point Sampan/Cargo buoyancy, 2D Standing Wave frequency responsiveness, and Function Wars Section 05 mid-flight steering formulas', () => {
    // 1. GPU Ocean Uniform Pack & Strict Wind-Wave Direction Synchronization
    const eastPack = buildGpuOceanUniformPack(
      1.5,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'swell', windDirectionDeg: 90, windSpeedKnots: 58 },
      'sampan'
    );
    const northPack = buildGpuOceanUniformPack(
      1.5,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'swell', windDirectionDeg: 0, windSpeedKnots: 58 },
      'sampan'
    );
    expect(eastPack.primaryDirX).toBeCloseTo(1, 5);
    expect(eastPack.primaryDirZ).toBeCloseTo(0, 5);
    expect(eastPack.waves[0].dirX).toBeCloseTo(eastPack.primaryDirX, 5);
    expect(eastPack.waves[0].dirZ).toBeCloseTo(eastPack.primaryDirZ, 5);
    expect(northPack.primaryDirX).toBeCloseTo(0, 5);
    expect(northPack.primaryDirZ).toBeCloseTo(-1, 5);
    // Exact 90° rotational symmetry in sampleWaveHeight mirroring the GPU shader
    expect(sampleWaveHeight(16, 0, 1.5, eastPack)).toBeCloseTo(
      sampleWaveHeight(0, -16, 1.5, northPack),
      4
    );

    // Crossing Seas splits Storm A & Storm B by ±θ/2 around primary heading
    const crossPack = buildGpuOceanUniformPack(
      2.2,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'crossing_seas', windDirectionDeg: 90, crossingAngleDeg: 50 },
      'sampan'
    );
    expect(crossPack.waves[0].dirX).toBeCloseTo(crossPack.dir1X, 5);
    expect(crossPack.waves[1].dirX).toBeCloseTo(crossPack.dir2X, 5);
    expect(crossPack.waves[0].dirZ).toBeCloseTo(-crossPack.waves[1].dirZ, 4);

    // Island shoreline radial damping cleanly flattens water inside solid rock at (42, 0)
    const islandPack = buildGpuOceanUniformPack(
      2.0,
      { ...DEFAULT_OCEAN_PARAMS, mode: 'swell', windSpeedKnots: 62 },
      'island_lighthouse'
    );
    const openWaterY = Math.abs(sampleWaveHeight(0, 0, 2.0, islandPack));
    const insideIslandY = Math.abs(sampleWaveHeight(42, 0, 2.0, islandPack));
    expect(insideIslandY).toBeLessThan(Math.max(0.45, openWaterY * 0.15));

    // 2. 4-Point Buoyancy for Perahu Sampan & Kapal Kargo (heave, pitch, roll)
    const roguePack = buildGpuOceanUniformPack(
      3.0,
      {
        ...DEFAULT_OCEAN_PARAMS,
        mode: 'crossing_seas',
        windDirectionDeg: 90,
        windSpeedKnots: 64,
        roguePulseAgeSec: 3.0,
      },
      'sampan'
    );
    const sampanBuoy = computeVesselBuoyancy4Point(6, 4, 3.0, roguePack, 'sampan');
    const cargoBuoy = computeVesselBuoyancy4Point(6, 4, 3.0, roguePack, 'cargo_ship');
    expect(sampanBuoy.heaveM).toBeGreaterThan(4);
    expect(Math.abs(sampanBuoy.pitchRad)).toBeGreaterThan(0.05);
    expect(Math.abs(sampanBuoy.rollRad)).toBeGreaterThan(0.02);
    // Small Sampan pitches more steeply than heavy 85 m Cargo Ship on the same rogue slope
    expect(Math.abs(sampanBuoy.pitchRad)).toBeGreaterThan(Math.abs(cargoBuoy.pitchRad) * 0.8);

    // 3. 2D Standing Wave Frequency Responsiveness & Live HUD Metrics
    const omegaLow = computeStandingWaveOmegaRadSec(120);
    const omegaHigh = computeStandingWaveOmegaRadSec(860);
    expect(omegaHigh / omegaLow).toBeCloseTo(860 / 120, 4);

    const hud280 = computeStandingWaveHudMetrics(280);
    expect(hud280.frequencyHz).toBe(280);
    expect(hud280.periodMs).toBeCloseTo(3.57, 2);
    expect(hud280.wavelengthCm).toBeCloseTo(122.5, 1);

    const pLow = computeStandingWaveProfile(3, 'fixed', 0.25, 60, { frequencyHz: 120 });
    const pHigh = computeStandingWaveProfile(3, 'fixed', 0.25, 60, { frequencyHz: 860 });
    // At t = 0.25s, different frequencies yield distinct instantaneous phase amplitudes at antinode
    const antiIdx = Math.round((pLow.antinodesU[0] ?? 0.16) * 60);
    expect(Math.abs(pLow.samples[antiIdx].y - pHigh.samples[antiIdx].y)).toBeGreaterThan(0.15);

    // 4. Function Wars Section 05 Mid-Flight Steering Formula Builders & Cheat Table
    const shiftExpr = buildShiftTurnFormula(18);
    expect(shiftExpr).toBe('-0.03*(x - 18)^2');
    const absDownExpr = buildSharpVTurnFormula(-1, 0.4, 15);
    expect(absDownExpr).toBe('-0.4*abs(x - 15)');
    const tanhExpr = buildSmoothLaneSwitchFormula(4, 14, 2.5);
    expect(tanhExpr).toBe('4*tanh((x - 14)/2.5)');
    const gaussExpr = buildGaussianBumpFormula(8, 15, 18);
    expect(gaussExpr).toBe('0.1*x + 8*exp(-((x - 15)^2)/18)');

    const allSection05Exprs = [
      shiftExpr,
      absDownExpr,
      buildSharpVTurnFormula(1, 0.4, 15),
      tanhExpr,
      gaussExpr,
      buildGaussianBumpFormula(-8, 15, 18),
      ...MID_FLIGHT_CHEAT_TABLE.map((r) => r.formula),
    ];

    allSection05Exprs.forEach((expr) => {
      const parsed = parseMathExpression(expr);
      expect('fn' in parsed).toBe(true);
      if ('fn' in parsed) {
        expect(Number.isFinite(parsed.fn(0))).toBe(true);
        expect(Number.isFinite(parsed.fn(15))).toBe(true);
        expect(Number.isFinite(parsed.fn(25))).toBe(true);
      }
    });

    // Verify Gaussian bump jumps strictly above the linear baseline at x = 15 and returns near x = 28
    const parsedGauss = parseMathExpression(gaussExpr);
    if ('fn' in parsedGauss) {
      expect(parsedGauss.fn(15) - 0.1 * 15).toBeCloseTo(8.0, 4);
      expect(Math.abs(parsedGauss.fn(28) - 0.1 * 28)).toBeLessThan(0.01);
    }
    expect(MID_FLIGHT_CHEAT_TABLE.length).toBeGreaterThanOrEqual(5);
  });
});

describe('Function Wars Mathillery Playground Upgrade', () => {
  it('disables and hides the 30s turn timer in solo & vs-ai, and allows toggling it in hotseat', () => {
    expect(shouldShowTurnTimer('solo', true)).toBe(false);
    expect(shouldShowTurnTimer('solo', false)).toBe(false);
    expect(shouldShowTurnTimer('vs-ai', true)).toBe(false);
    expect(shouldShowTurnTimer('vs-ai', false)).toBe(false);
    expect(shouldShowTurnTimer('hotseat', true)).toBe(true);
    expect(shouldShowTurnTimer('hotseat', false)).toBe(false);
  });

  it('parses and evaluates if(cond, trueExpr, falseExpr) across <, <=, >, >=, == and nested expressions', () => {
    const piecewise = parseMathExpression('if(x < 8, x / 2, 4)');
    expect(piecewise.ok).toBe(true);
    if (piecewise.ok) {
      expect(piecewise.fn(0)).toBeCloseTo(0, 6);
      expect(piecewise.fn(6)).toBeCloseTo(3, 6);
      expect(piecewise.fn(8)).toBeCloseTo(4, 6);
      expect(piecewise.fn(20)).toBeCloseTo(4, 6);
    }

    const leExpr = parseMathExpression('if(x <= 5, x^2, -x)');
    expect(leExpr.ok).toBe(true);
    if (leExpr.ok) {
      expect(leExpr.fn(5)).toBeCloseTo(25, 6);
      expect(leExpr.fn(6)).toBeCloseTo(-6, 6);
    }

    const gtExpr = parseMathExpression('if(x > 3, 10, 1)');
    expect(gtExpr.ok).toBe(true);
    if (gtExpr.ok) {
      expect(gtExpr.fn(3)).toBe(1);
      expect(gtExpr.fn(3.1)).toBe(10);
    }

    const geExpr = parseMathExpression('if(x >= 10, 2*x, x/2)');
    expect(geExpr.ok).toBe(true);
    if (geExpr.ok) {
      expect(geExpr.fn(10)).toBe(20);
      expect(geExpr.fn(8)).toBe(4);
    }

    const eqExpr = parseMathExpression('if(x == 4, 99, 0)');
    expect(eqExpr.ok).toBe(true);
    if (eqExpr.ok) {
      expect(eqExpr.fn(4)).toBe(99);
      expect(eqExpr.fn(4.5)).toBe(0);
    }

    // Lazy branch evaluation avoids NaN from untaken ln(0)
    const lazyExpr = parseMathExpression('if(x <= 0, 0, ln(x))');
    expect(lazyExpr.ok).toBe(true);
    if (lazyExpr.ok) {
      expect(lazyExpr.fn(0)).toBe(0);
      expect(lazyExpr.fn(Math.E)).toBeCloseTo(1, 6);
    }
  });

  it('parses and evaluates clamp(expr, min, max), ln(...) alias, and reversed clamp bounds', () => {
    const clampedWave = parseMathExpression('clamp(3*sin(x / 2), -2, 2)');
    expect(clampedWave.ok).toBe(true);
    if (clampedWave.ok) {
      expect(clampedWave.fn(Math.PI)).toBeCloseTo(2, 6);
      expect(clampedWave.fn(3 * Math.PI)).toBeCloseTo(-2, 6);
      expect(clampedWave.fn(0)).toBeCloseTo(0, 6);
      for (let x = -20; x <= 20; x += 0.5) {
        const y = clampedWave.fn(x);
        expect(y).toBeGreaterThanOrEqual(-2);
        expect(y).toBeLessThanOrEqual(2);
      }
    }

    // Reversed bounds safety
    const reversed = parseMathExpression('clamp(x, 5, -5)');
    expect(reversed.ok).toBe(true);
    if (reversed.ok) {
      expect(reversed.fn(12)).toBe(5);
      expect(reversed.fn(-12)).toBe(-5);
      expect(reversed.fn(2)).toBe(2);
    }

    // ln(...) natural log alongside log(...) base-10
    const lnExpr = parseMathExpression('ln(abs(x))');
    const logExpr = parseMathExpression('log(abs(x))');
    expect(lnExpr.ok).toBe(true);
    expect(logExpr.ok).toBe(true);
    if (lnExpr.ok && logExpr.ok) {
      expect(lnExpr.fn(Math.E)).toBeCloseTo(1, 6);
      expect(logExpr.fn(100)).toBeCloseTo(2, 6);
    }
  });

  it('validates pinpoint player/target radii, strict hitbox precision, and 2-row quick-insert + pro-shot formulas', () => {
    expect(PINPOINT_UNIT_RADIUS).toBeGreaterThanOrEqual(0.35);
    expect(PINPOINT_UNIT_RADIUS).toBeLessThanOrEqual(0.45);
    expect(PINPOINT_TARGET_RADIUS).toBeGreaterThanOrEqual(0.35);
    expect(PINPOINT_TARGET_RADIUS).toBeLessThanOrEqual(0.45);
    expect(PINPOINT_STAR_RADIUS).toBeGreaterThanOrEqual(0.35);
    expect(PINPOINT_STAR_RADIUS).toBeLessThanOrEqual(0.45);

    const match = createArenaMatch('solo', 2026);
    const shooter = getActiveUnit(match)!;
    expect(shooter.name).toBe('You');
    expect(shooter.radius).toBe(PINPOINT_UNIT_RADIUS);
    for (const t of match.targets) {
      expect(t.radius).toBeGreaterThanOrEqual(0.35);
      expect(t.radius).toBeLessThanOrEqual(0.45);
    }

    // Strict pinpoint hitbox check: direct hit succeeds, 0.75-unit graze misses cleanly
    const testShooter = { ...shooter, x: -10, y: 0 };
    const pinpointTarget = {
      id: 'pin-1',
      shape: 'circle' as const,
      x: 5,
      y: 0,
      radius: PINPOINT_TARGET_RADIUS,
      points: 100,
      alive: true,
      color: '#FB7185',
    };
    const directHit = simulateFunctionShot({
      shooter: testShooter,
      fn: () => 0,
      obstacles: [],
      craters: [],
      units: [testShooter],
      targets: [pinpointTarget],
    });
    expect(directHit.hitEvents).toHaveLength(1);

    const grazeMiss = simulateFunctionShot({
      shooter: testShooter,
      fn: (dx) => (0.75 / 15) * dx,
      obstacles: [],
      craters: [],
      units: [testShooter],
      targets: [pinpointTarget],
    });
    expect(grazeMiss.hitEvents).toHaveLength(0);

    // 2-row prioritized quick-insert workflow + featured Tan Asymptote pro-shot
    expect(PRIMARY_QUICK_INSERT_PILLS).toEqual(['sin(x)', 'cos(x)', 'tan(x)', 'x', '-x']);
    expect(SECONDARY_QUICK_INSERT_PILLS).toEqual([
      'sqrt(abs(x))',
      'ln(abs(x))',
      '(x^2)/20',
      'tanh(x)',
      'if(x < 8, x/2, 4)',
      'clamp(3*sin(x/2), -2, 2)',
    ]);
    expect(FEATURED_PRO_SHOT.expr).toBe('-0.20 * tan(x / 13) + 0.40 * x');
    expect(QUICK_INSERT_PILLS.length).toBe(11);
    expect(SMALL_FORMULAS_TO_TRY.length).toBe(4);

    // Row 1 Core Function Deck builders + Row 2 exact ordering
    expect(buildCoreSinFormula(3, 2)).toBe('3*sin(x/2)');
    expect(buildCoreCosFormula(3, 3)).toBe('3*cos(x/3)');
    expect(buildCoreTanFormula(13)).toBe('-0.20 * tan(x / 13) + 0.40 * x');
    expect(buildCoreLinearFormula(1)).toBe('x');
    expect(buildCoreLinearFormula(-1)).toBe('-x');
    expect(buildCoreLinearFormula(0.4)).toBe('0.4*x');
    expect(SPECIAL_FUNCTION_TACTICS.map((t) => t.id)).toEqual([
      'parabola',
      'sigmoid',
      'sharp-v',
      'sqrt-log',
    ]);

    const allFormulas = [
      ...PRIMARY_QUICK_INSERT_PILLS,
      buildCoreSinFormula(3, 2),
      buildCoreCosFormula(3, 3),
      buildCoreTanFormula(13),
      buildCoreLinearFormula(0.4),
      FEATURED_PRO_SHOT.expr,
      ...SECONDARY_QUICK_INSERT_PILLS,
      ...SMALL_FORMULAS_TO_TRY.map((f) => f.expr),
    ];

    for (const expr of allFormulas) {
      const parsed = parseMathExpression(expr);
      expect(parsed.ok, `Expected "${expr}" to parse`).toBe(true);
      if (parsed.ok) {
        const sim = simulateFunctionShot({
          shooter,
          fn: parsed.fn,
          obstacles: match.obstacles,
          craters: match.craters,
          units: match.units,
          targets: match.targets,
        });
        expect(sim.points.length).toBeGreaterThan(2);
      }
    }
  });

  it('builds, parses, and simulates all 3 Bunker Buster cliff-dive formulas and lists -exp(x - h) in Tabel Cepat', () => {
    expect(buildBunkerBusterFormula('exp', 23)).toBe('-exp(x - 23)');
    expect(buildBunkerBusterFormula('tan', 23)).toBe('-0.25 * tan(x / (23 * 0.68))');
    expect(buildBunkerBusterFormula('piecewise', 23)).toBe('if(x < 23, 0, -8*(x - 23))');

    // Clamp h inside [10, 30]
    expect(buildBunkerBusterFormula('exp', 4)).toBe('-exp(x - 10)');
    expect(buildBunkerBusterFormula('piecewise', 99)).toBe('if(x < 30, 0, -8*(x - 30))');

    const bunkerFormulas = [
      buildBunkerBusterFormula('exp', 23),
      buildBunkerBusterFormula('tan', 23),
      buildBunkerBusterFormula('piecewise', 23),
    ];

    const match = createArenaMatch('solo', 909);
    const shooter = getActiveUnit(match);

    for (const expr of bunkerFormulas) {
      const parsed = parseMathExpression(expr);
      expect(parsed.ok, `Expected Bunker Buster formula "${expr}" to parse`).toBe(true);
      if (parsed.ok) {
        // Flies flat near y = 0 over the early corridor, then dives steeply near/past h = 23
        expect(Math.abs(parsed.fn(10))).toBeLessThan(0.5);
        expect(parsed.fn(24.5)).toBeLessThan(-4);

        const sim = simulateFunctionShot({
          shooter,
          fn: parsed.fn,
          obstacles: match.obstacles,
          craters: match.craters,
          units: match.units,
          targets: match.targets,
        });
        expect(sim.points.length).toBeGreaterThan(5);
      }
    }

    const bunkerRow = MID_FLIGHT_CHEAT_TABLE.find((row) => row.id === 'bunker-buster-cliff');
    expect(bunkerRow).toBeDefined();
    expect(bunkerRow?.formula).toBe('-exp(x - 23)');
    expect(bunkerRow?.goal.toLowerCase()).toContain('ngumpet di bawah');
  });

  it('serializes live Function Wars arena objects into valid GeoGebra syntax and locks base formulas behind passcode 74', () => {
    const match = createArenaMatch('solo', 2026);
    const geo = buildGeoGebraCoordinates(match);

    expect(geo.playerLine).toMatch(/^P = \(-?\d+(?:\.\d{1,2})?, -?\d+(?:\.\d{1,2})?\)$/);
    expect(geo.targetLines.length).toBe(match.targets.filter((t) => t.alive).length);
    expect(geo.targetLines[0]).toMatch(/^A = \(-?\d+(?:\.\d{1,2})?, -?\d+(?:\.\d{1,2})?\)$/);
    expect(geo.targetLines[1]).toMatch(/^B = \(-?\d+(?:\.\d{1,2})?, -?\d+(?:\.\d{1,2})?\)$/);

    const circleCount = match.obstacles.filter((o) => o.kind === 'circle').length;
    const rectCount = match.obstacles.filter((o) => o.kind === 'rect').length;
    expect(geo.circleLines.length).toBe(circleCount);
    expect(geo.rectLines.length).toBe(rectCount);

    for (const cLine of geo.circleLines) {
      expect(cLine).toMatch(/^O\d+ = Circle\(\(-?\d+(?:\.\d{1,2})?, -?\d+(?:\.\d{1,2})?\), \d+(?:\.\d{1,2})?\)$/);
    }

    for (const rLine of geo.rectLines) {
      const m = rLine.match(
        /^R\d+ = Polygon\(\((-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\), \((-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\), \((-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\), \((-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\)\)$/
      );
      expect(m).not.toBeNull();
      if (m) {
        const pts = [
          [Number(m[1]), Number(m[2])],
          [Number(m[3]), Number(m[4])],
          [Number(m[5]), Number(m[6])],
          [Number(m[7]), Number(m[8])],
        ];
        // Shoelace signed area > 0 guarantees strict counter-clockwise vertex ordering
        let signedArea2 = 0;
        for (let i = 0; i < 4; i++) {
          const [x1, y1] = pts[i];
          const [x2, y2] = pts[(i + 1) % 4];
          signedArea2 += x1 * y2 - x2 * y1;
        }
        expect(signedArea2).toBeGreaterThan(0);
      }
    }

    expect(geo.clipboardText).toBe(geo.allLines.join('\n'));
    expect(geo.executeCommand.includes('\n')).toBe(false);
    expect(geo.executeCommand.startsWith('Execute({"P=(')).toBe(true);
    expect(geo.executeCommand).toContain('"A=(');
    expect(geo.executeCommand).toContain('"B=(');
    expect(geo.executeCommand).toContain('"Obs={Circle((');
    expect(geo.executeCommand).not.toContain('O1 =');
    expect(geo.executeCommand).not.toContain('R1 =');
    if (rectCount > 0) {
      expect(geo.executeCommand).toContain('Polygon((');
    }
    expect(geo.executeCommand.endsWith('}"})')).toBe(true);

    // Exact count verification fields
    expect(geo.playerCount).toBe(1);
    expect(geo.aliveTargetCount).toBe(match.targets.length);
    expect(geo.obstacleCount).toBe(match.obstacles.length);

    // Mid-game destruction: destroy 5 of 6 targets, leave only 1 block (+150) target at (5.3, 5.4)
    const midGameMatch = {
      ...match,
      targets: match.targets.map((t, idx) =>
        idx === match.targets.length - 1
          ? { ...t, x: 5.3, y: 5.4, points: 150, shape: 'block' as const, alive: true }
          : { ...t, alive: false }
      ),
    };
    const midGeo = buildGeoGebraCoordinates(midGameMatch);
    expect(midGeo.aliveTargetCount).toBe(1);
    expect(midGeo.targetLines).toEqual(['A = (5.3, 5.4)']);
    expect(midGeo.executeCommand).toContain('"A=(5.3,5.4)"');
    expect(midGeo.executeCommand).not.toContain('"B=(');

    // Also works in 3v3 vs-ai mode by listing alive opposing squad units as targets
    const aiMatch = createArenaMatch('vs-ai', 4040);
    const aiGeo = buildGeoGebraCoordinates(aiMatch);
    expect(aiGeo.playerLine).toMatch(/^P = \(/);
    expect(aiGeo.aliveTargetCount).toBe(3);
    expect(aiGeo.targetLines.length).toBe(3);

    // Secret GeoGebra base formula vault config
    expect(SECRET_GEOGEBRA_PASSCODE).toBe('74');
    expect(SECRET_GEOGEBRA_FORMULAS).toEqual([
      'p = {P, A, B, ...}',
      'f(x) = FitPoly(p, n)',
      'g(x) = Expand(f(x + x0))',
    ]);
  });
});

describe('Earthquake & Structural Resilience Simulator (MDOF, Resonance, Liquefaction & Retrofit)', () => {
  it('computes accurate building natural frequencies, logarithmic PGA/MMI, and seismology calculators', () => {
    // 10-story reinforced concrete -> fn ≈ 10/10 = 1.00 Hz
    const fn10 = computeNaturalFrequencyHz(DEFAULT_BUILDING_A);
    expect(fn10).toBeCloseTo(1.0, 1);

    // 2-story building has much higher fn (~5 Hz) than 15-story skyscraper (~0.67 Hz)
    const fn2 = computeNaturalFrequencyHz({ ...DEFAULT_BUILDING_A, floors: 2 });
    const fn15 = computeNaturalFrequencyHz({ ...DEFAULT_BUILDING_A, floors: 15 });
    expect(fn2).toBeGreaterThan(4.0);
    expect(fn15).toBeLessThan(0.8);

    // Base Isolation shifts natural frequency substantially lower (~0.4 Hz)
    const fnIsolated = computeNaturalFrequencyHz(DEFAULT_BUILDING_B);
    expect(fnIsolated).toBeLessThan(0.55);

    // PGA scales monotonically with Mw and amplifies on soft soil
    const pga5 = computePgaFromMw(5.0, 'bedrock', 1.0);
    const pga8 = computePgaFromMw(8.0, 'bedrock', 1.0);
    const pga8Soft = computePgaFromMw(8.0, 'soft-soil', 0.9);
    expect(pga8).toBeGreaterThan(pga5 * 5);
    expect(pga8Soft).toBeGreaterThan(pga8);
    expect(computeMmiFromPga(0.01).roman).toBe('II–III');
    expect(computeMmiFromPga(1.3).level).toBeGreaterThanOrEqual(10);

    // Seismology calculators: +1 Mw -> 10x amplitude & ~31.6x energy; +2 Mw -> 1000x energy
    const ratio1 = computeMagnitudeEnergyRatio(6.0, 7.0);
    expect(ratio1.amplitudeRatio).toBeCloseTo(10, 4);
    expect(ratio1.energyRatio).toBeCloseTo(31.6227, 2);
    const ratio2 = computeMagnitudeEnergyRatio(6.0, 8.0);
    expect(ratio2.energyRatio).toBeCloseTo(1000, 1);

    // S-P epicenter distance: 10s delay -> ~84 km
    expect(computeEpicenterDistanceKm(10)).toBeCloseTo(84, 1);

    // Response spectrum curve spans 0.2..5.0 Hz with finite positive values
    const spec = computeResponseSpectrumCurve('soft-soil', 8.0);
    expect(spec.length).toBeGreaterThan(30);
    expect(spec.every((p) => Number.isFinite(p.saG) && p.saG > 0)).toBe(true);
    expect(EARTHQUAKE_PRESETS).toHaveLength(4);
  });

  it('demonstrates resonance amplification, Base Isolation + TMD protection, liquefaction tilt, and Global Search registration', () => {
    // 1. Compare standard Building A vs Base Isolation + TMD Building B under M 7.8 near Building A's fn (1.0 Hz)
    const stateA = createBuildingRuntimeState(DEFAULT_BUILDING_A);
    const stateB = createBuildingRuntimeState(DEFAULT_BUILDING_B);
    const params = {
      mw: 7.8,
      freqHz: 1.0,
      waveMode: 'resonance' as const,
      soil: 'bedrock' as const,
      autoSweep: false,
    };

    for (let step = 0; step < 360; step++) {
      const t = step * (1 / 60);
      const g = synthesizeGroundMotion(params, t, true);
      stepBuildingMDOF(stateA, DEFAULT_BUILDING_A, g.accelX, g.accelY, params.soil, params.mw, 1 / 60);
      stepBuildingMDOF(stateB, DEFAULT_BUILDING_B, g.accelX, g.accelY, params.soil, params.mw, 1 / 60);
    }

    // Standard unretrofitted tower suffers far larger drift/damage than Base Isolated + TMD twin
    expect(stateA.damageIndex).toBeGreaterThan(stateB.damageIndex + 20);
    expect(stateA.maxDriftPct).toBeGreaterThan(stateB.maxDriftPct);
    expect(Number.isFinite(stateA.currentRoofCm)).toBe(true);
    expect(Number.isFinite(stateB.currentRoofCm)).toBe(true);

    // 2. Liquefaction at Mw 7.5 causes unanchored building to tilt & sink, while bedrock does not
    const liqState = createBuildingRuntimeState(DEFAULT_BUILDING_A);
    const bedState = createBuildingRuntimeState(DEFAULT_BUILDING_A);
    const paluParams = {
      mw: 7.5,
      freqHz: 1.2,
      waveMode: 's-wave' as const,
      soil: 'liquefaction' as const,
      autoSweep: false,
    };
    for (let step = 0; step < 300; step++) {
      const t = step * (1 / 60);
      const g = synthesizeGroundMotion(paluParams, t, true);
      stepBuildingMDOF(liqState, DEFAULT_BUILDING_A, g.accelX, g.accelY, 'liquefaction', 7.5, 1 / 60);
      stepBuildingMDOF(bedState, DEFAULT_BUILDING_A, g.accelX, g.accelY, 'bedrock', 7.5, 1 / 60);
    }
    expect(liqState.porePressure).toBeGreaterThan(0.3);
    expect(liqState.liquefactionSinkM).toBeGreaterThan(0.2);
    expect(Math.abs(liqState.liquefactionTiltRad)).toBeGreaterThan(0.02);
    expect(bedState.liquefactionSinkM).toBe(0);

    // 3. Global Search & Theory Data registration
    const searchGempa = searchScienceHub('gempa');
    expect(searchGempa.some((r) => r.id === 'phys-earthquake')).toBe(true);
    const searchLiq = searchScienceHub('likuifaksi');
    expect(searchLiq.some((r) => r.id === 'phys-earthquake')).toBe(true);
    expect(THEORY_DATA.earthquake.title).toContain('Seismologi');
  });
});






