import {
  CfdTelemetry,
  computeAirDensityKgM3,
  computeKinematicViscosity,
  computeMaxSurfaceTempC,
} from './cfdColorMap';

export type Preset2DId =
  | 'f1'
  | 'f22'
  | 'civic'
  | 'nascar'
  | 'corvette'
  | 'lemans'
  | 'missile'
  | 'spacex';

export type ExtendedPreset2DId =
  | Preset2DId
  | 'jeep'
  | 'shinkansen'
  | 'streamlined'
  | 'naca0012'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'flatplate';

export type VisualLayer2D = 'streamlines' | 'pressure' | 'thermal' | 'smoke' | 'vorticity';

export const WT200_CHAMBER_FRAC = {
  testX0: 0.205,
  testX1: 0.745,
  ductTopY: 0.15,
  ductBotY: 0.76,
  safeMinX: 0.26,
  safeMaxX: 0.705,
  safeMinY: 0.195,
  safeMaxY: 0.72,
} as const;

export interface Preset2DMeta {
  id: ExtendedPreset2DId;
  label: string;
  shortLabel: string;
  category: 'ground' | 'aerospace';
  characteristicLengthM: number;
  frontalAreaM2: number;
  referenceCd: number;
  referenceCl: number;
  isGroundVehicle: boolean;
  description: string;
}

export const PRESET_2D_LIST: Preset2DMeta[] = [
  {
    id: 'f1',
    label: 'Formula 1 (Ground Effect)',
    shortLabel: 'Formula 1',
    category: 'ground',
    characteristicLengthM: 5.5,
    frontalAreaM2: 1.52,
    referenceCd: 0.78,
    referenceCl: -2.25,
    isGroundVehicle: true,
    description:
      'Profil ultra-rendah & panjang (~4.8:1) dengan sayap depan multi-elemen, Halo kokpit, sirip hiu, diffuser & hisapan Venturi kolong kuat.',
  },
  {
    id: 'f22',
    label: 'Lockheed Martin F-22 Raptor',
    shortLabel: 'F-22 Raptor',
    category: 'aerospace',
    characteristicLengthM: 18.9,
    frontalAreaM2: 4.1,
    referenceCd: 0.085,
    referenceCl: 0.56,
    isGroundVehicle: false,
    description:
      'Jet tempur siluman berhidung tajam, kanopi gelembung, sirip ekor miring ganda, dan nosel thrust-vectoring (melayang bebas di udara).',
  },
  {
    id: 'civic',
    label: 'Honda Civic (Sedan)',
    shortLabel: 'Honda Civic',
    category: 'ground',
    characteristicLengthM: 4.67,
    frontalAreaM2: 2.18,
    referenceCd: 0.27,
    referenceCl: -0.05,
    isGroundVehicle: true,
    description:
      'Sedan fastback modern dengan kap mesin landai, kaca depan aerodinamis, garis atap halus, dan dek bagasi bersih.',
  },
  {
    id: 'nascar',
    label: 'NASCAR Camaro ZL1 (Gen 7)',
    shortLabel: 'NASCAR ZL1',
    category: 'ground',
    characteristicLengthM: 4.91,
    frontalAreaM2: 2.14,
    referenceCd: 0.34,
    referenceCl: -0.68,
    isGroundVehicle: true,
    description:
      'Mobil balap stock Next Gen rendah dengan splitter depan, ventilasi kap mesin, spoiler belakang datar, dan diffuser kolong.',
  },
  {
    id: 'corvette',
    label: 'Corvette C8.R GT3',
    shortLabel: 'Corvette C8.R',
    category: 'ground',
    characteristicLengthM: 4.63,
    frontalAreaM2: 2.02,
    referenceCd: 0.46,
    referenceCl: -1.35,
    isGroundVehicle: true,
    description:
      'Widebody mid-engine rendah dengan splitter depan agresif, kabin maju, dek belakang datar, dan sayap GT3 swan-neck tinggi.',
  },
  {
    id: 'lemans',
    label: 'Le Mans Hypercar (LMH)',
    shortLabel: 'Le Mans LMH',
    category: 'ground',
    characteristicLengthM: 5.0,
    frontalAreaM2: 1.72,
    referenceCd: 0.36,
    referenceCl: -1.62,
    isGroundVehicle: true,
    description:
      'Prototipe ketahanan berkanopi ramping, fender roda melengkung tinggi, sirip dorsal panjang, dan sayap belakang lebar penuh.',
  },
  {
    id: 'missile',
    label: 'Tactical / Hypersonic Missile',
    shortLabel: 'Rudal Hipersonik',
    category: 'aerospace',
    characteristicLengthM: 6.4,
    frontalAreaM2: 0.24,
    referenceCd: 0.16,
    referenceCl: 0.04,
    isGroundVehicle: false,
    description:
      'Hidung ogive ramping pembelah aliran kecepatan tinggi, badan silinder panjang, strake tengah & sirip kendali ekor tanpa penyangga.',
  },
  {
    id: 'spacex',
    label: 'SpaceX Rocket & Payload',
    shortLabel: 'SpaceX Rocket',
    category: 'aerospace',
    characteristicLengthM: 70.0,
    frontalAreaM2: 10.75,
    referenceCd: 0.21,
    referenceCl: 0.0,
    isGroundVehicle: false,
    description:
      'Booster Falcon 9 / Starship dengan fairing ogive, sirip grid titanium, kaki pendarat lipat, dan opsi cutaway satelit internal.',
  },
];

export const EXTRA_2D_PRESETS: Preset2DMeta[] = [
  {
    id: 'streamlined',
    label: 'Streamlined Body (Teardrop)',
    shortLabel: 'Streamlined',
    category: 'aerospace',
    characteristicLengthM: 0.2,
    frontalAreaM2: 0.032,
    referenceCd: 0.04,
    referenceCl: 0.0,
    isGroundVehicle: false,
    description:
      'Bentuk tetesan air (teardrop) simetris berhambatan minimum (Cd ≈ 0.04) — standar kalibrasi terowongan angin WT-200.',
  },
  {
    id: 'naca0012',
    label: 'Airfoil NACA 0012',
    shortLabel: 'NACA 0012',
    category: 'aerospace',
    characteristicLengthM: 0.2,
    frontalAreaM2: 0.038,
    referenceCd: 0.06,
    referenceCl: 0.0,
    isGroundVehicle: false,
    description:
      'Sayap simetris NACA 0012 klasik — ubah Angle of Attack (α) untuk melihat kenaikan Lift (CL) hingga stall aerodinamis.',
  },
  {
    id: 'sphere',
    label: 'Sphere (Bola Kalibrasi)',
    shortLabel: 'Sphere',
    category: 'aerospace',
    characteristicLengthM: 0.2,
    frontalAreaM2: 0.031,
    referenceCd: 0.47,
    referenceCl: 0.0,
    isGroundVehicle: false,
    description:
      'Bola kalibrasi standar (Cd ≈ 0.47) untuk mengamati titik separasi lapisan batas dan krisis hambatan Reynolds.',
  },
  {
    id: 'cylinder',
    label: 'Cylinder (Silinder Kármán)',
    shortLabel: 'Cylinder',
    category: 'aerospace',
    characteristicLengthM: 0.2,
    frontalAreaM2: 0.04,
    referenceCd: 1.12,
    referenceCl: 0.0,
    isGroundVehicle: false,
    description:
      'Silinder melintang pembangkit pusaran Kármán Vortex Street periodik di zona bangun belakang.',
  },
  {
    id: 'cone',
    label: 'Cone (Kerucut Uji)',
    shortLabel: 'Cone',
    category: 'aerospace',
    characteristicLengthM: 0.2,
    frontalAreaM2: 0.035,
    referenceCd: 0.5,
    referenceCl: 0.0,
    isGroundVehicle: false,
    description:
      'Kerucut lancip (Cd ≈ 0.50) — klik Flip untuk membandingkan hambatan ujung lancip vs alas tumpul.',
  },
  {
    id: 'flatplate',
    label: 'Flat Plate (Pelat Tegak)',
    shortLabel: 'Flat Plate',
    category: 'aerospace',
    characteristicLengthM: 0.2,
    frontalAreaM2: 0.042,
    referenceCd: 1.28,
    referenceCl: 0.0,
    isGroundVehicle: false,
    description:
      'Pelat datar tegak lurus aliran (Cd ≈ 1.28) — hambatan tekanan maksimum dengan zona resirkulasi bangun sangat besar.',
  },
  {
    id: 'jeep',
    label: 'Jeep Rubicon 4×4 (Bluff Body)',
    shortLabel: 'Jeep Rubicon',
    category: 'ground',
    characteristicLengthM: 4.33,
    frontalAreaM2: 2.96,
    referenceCd: 0.56,
    referenceCl: 0.08,
    isGroundVehicle: true,
    description:
      'SUV off-road kotak berkolong tinggi dengan kaca depan tegak — memperlihatkan aliran kolong deras & wake turbulen besar.',
  },
  {
    id: 'shinkansen',
    label: 'Shinkansen High-Speed Train',
    shortLabel: 'Shinkansen',
    category: 'ground',
    characteristicLengthM: 25.0,
    frontalAreaM2: 10.6,
    referenceCd: 0.19,
    referenceCl: -0.06,
    isGroundVehicle: true,
    description:
      'Kereta cepat berhidung aerodinamis panjang untuk menekan gelombang tekanan & hambatan gesek kulit berkecepatan tinggi.',
  },
];

const ALL_2D_PRESETS: Preset2DMeta[] = [...PRESET_2D_LIST, ...EXTRA_2D_PRESETS];

export interface WindTunnel2DSnapshot {
  baseSolid: Uint8Array;
  baseBodyPolygons: Point2D[][];
  baseAccentPolygons: Point2D[][];
  baseWheels: Array<{ x: number; y: number; r: number }>;
  activePreset: ExtendedPreset2DId | 'custom' | 'image';
  pitchDeg: number;
  isFlippedX: boolean;
  objectScale: number;
  characteristicLengthM: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface PresetVectorGraphics2D {
  bodyPolygons: Point2D[][];
  accentPolygons: Point2D[][];
  wheels: Array<{ x: number; y: number; r: number }>;
  pivot: Point2D;
  shiftY: number;
  pitchDeg: number;
}

export interface StreamParticle {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailSpd: Float32Array;
  trailLen: number;
  seedRow: number;
  phase: number;
}

/**
 * Real-time 2D Eulerian Incompressible Fluid Grid Solver with:
 * - Pressure projection (Gauss-Seidel SOR) + Venturi Ground Effect underbody suction channel
 * - Enhanced Vorticity Confinement & rolling Kármán vortex shedding
 * - Aerodynamic Stagnation Heating & Advected Thermal Plume field
 * - Real Ideal-Gas Air Density rho(T) & Sutherland Viscosity nu(T)
 * - Freehand drawing, polygon fill, image silhouette extraction & pitch rotation
 */
export class WindTunnel2DSolver {
  readonly nx: number;
  readonly ny: number;
  readonly size: number;

  u: Float32Array;
  v: Float32Array;
  uPrev: Float32Array;
  vPrev: Float32Array;
  p: Float32Array;
  curl: Float32Array;
  smoke: Float32Array;
  smokePrev: Float32Array;
  temp: Float32Array;
  tempPrev: Float32Array;

  baseSolid: Uint8Array;
  solid: Uint8Array;

  pitchDeg = 0;
  isFlippedX = false;
  objectScale = 1.0; // 1.0 corresponds to 200 mm lab test scale
  rideHeightMm = 35; // 15mm (ultra-low ground effect) .. 120mm (high clearance)
  ambientTempC = 20;
  materialSkinFrictionFactor = 1.0;
  activePreset: ExtendedPreset2DId | 'custom' | 'image' = 'f1';
  characteristicLengthM = 5.5;
  timeSec = 0;

  // Crisp vector silhouettes for the 8 presets (rendered anti-aliased on top of fluid grid)
  private baseBodyPolygons: Point2D[][] = [];
  private baseAccentPolygons: Point2D[][] = [];
  private baseWheels: Array<{ x: number; y: number; r: number }> = [];
  private lastTransformPivot: Point2D = { x: 82, y: 41 };
  private lastShiftX = 0;
  private lastShiftY = 0;
  private lastEffectiveScale = 1.0;

  // Cached active obstacle bounds for fast Ground Effect & Thermal boundary calculations
  obsMinX = 58;
  obsMaxX = 108;
  obsMinY = 30;
  obsMaxY = 58;
  solidCount = 0;
  roadRowY = 68; // Moving rolling-road floor aligned with WT-200 test section bottom glass rail

  particles: StreamParticle[] = [];

  constructor(nx = 180, ny = 90) {
    this.nx = nx;
    this.ny = ny;
    this.size = nx * ny;
    this.roadRowY = Math.round(ny * WT200_CHAMBER_FRAC.ductBotY);

    this.u = new Float32Array(this.size);
    this.v = new Float32Array(this.size);
    this.uPrev = new Float32Array(this.size);
    this.vPrev = new Float32Array(this.size);
    this.p = new Float32Array(this.size);
    this.curl = new Float32Array(this.size);
    this.smoke = new Float32Array(this.size);
    this.smokePrev = new Float32Array(this.size);
    this.temp = new Float32Array(this.size);
    this.tempPrev = new Float32Array(this.size);

    this.baseSolid = new Uint8Array(this.size);
    this.solid = new Uint8Array(this.size);

    this.initParticles(320);
    this.loadPreset('f1');
    this.resetFlow();
  }

  private idx(x: number, y: number): number {
    return y * this.nx + x;
  }

  isGroundVehicleActive(): boolean {
    if (this.activePreset === 'custom' || this.activePreset === 'image') return false;
    return ALL_2D_PRESETS.find((p) => p.id === this.activePreset)?.isGroundVehicle ?? false;
  }

  /**
   * Normalized ground-effect intensity [0..1] (1.0 at 15mm ultra-low F1 ride height, 0 at 120mm).
   */
  getGroundEffectFactor(): number {
    if (!this.isGroundVehicleActive()) return 0;
    const clamped = Math.max(15, Math.min(120, this.rideHeightMm));
    const norm = (120 - clamped) / (120 - 15);
    const scaleByPreset: Record<ExtendedPreset2DId, number> = {
      f1: 1.0,
      lemans: 0.92,
      corvette: 0.85,
      nascar: 0.76,
      civic: 0.52,
      shinkansen: 0.58,
      jeep: 0.28,
      f22: 0,
      missile: 0,
      spacex: 0,
      streamlined: 0,
      naca0012: 0,
      sphere: 0,
      cylinder: 0,
      cone: 0,
      flatplate: 0,
    };
    const presetScale =
      this.activePreset !== 'custom' && this.activePreset !== 'image'
        ? scaleByPreset[this.activePreset]
        : 0;
    return Math.pow(norm, 1.35) * presetScale;
  }

  /**
   * Returns transformed crisp vector geometry for active preset silhouettes, or null for freehand/image shapes.
   */
  getTransformedPresetGraphics(): PresetVectorGraphics2D | null {
    if (this.activePreset === 'custom' || this.activePreset === 'image' || this.baseBodyPolygons.length === 0) {
      return null;
    }
    const { x: cx, y: cy } = this.lastTransformPivot;
    const shiftX = this.lastShiftX;
    const shiftY = this.lastShiftY;
    const rad = (-this.pitchDeg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const sc = this.lastEffectiveScale;
    const flipSign = this.isFlippedX ? -1 : 1;

    const xform = (pt: Point2D): Point2D => {
      const dx = (pt.x - cx) * sc * flipSign;
      const dy = (pt.y - cy) * sc;
      // Forward rotation matching inverse sampling in rebuildTransformedSolid
      return {
        x: cx + dx * cosA - dy * sinA + shiftX,
        y: cy + dx * sinA + dy * cosA + shiftY,
      };
    };

    return {
      bodyPolygons: this.baseBodyPolygons.map((poly) => poly.map(xform)),
      accentPolygons: this.baseAccentPolygons.map((poly) => poly.map(xform)),
      wheels: this.baseWheels.map((w) => {
        const c = xform({ x: w.x, y: w.y });
        return { x: c.x, y: c.y, r: w.r * sc };
      }),
      pivot: { x: cx + shiftX, y: cy + shiftY },
      shiftY,
      pitchDeg: this.pitchDeg,
    };
  }

  private initParticles(count: number): void {
    this.particles = [];
    const maxTrail = 24;
    for (let i = 0; i < count; i++) {
      const seedRow = (i + 0.5) / count;
      const startX = (i % 16) * (this.nx / 16);
      const startY = 3 + seedRow * (this.ny - 6);
      this.particles.push({
        x: startX,
        y: startY,
        age: i % 50,
        maxAge: 85 + (i % 45),
        trailX: new Float32Array(maxTrail),
        trailY: new Float32Array(maxTrail),
        trailSpd: new Float32Array(maxTrail),
        trailLen: 0,
        seedRow,
        phase: (i * 0.37) % 1.0,
      });
    }
  }

  private updateSolidBounds(): void {
    let minX = this.nx;
    let maxX = -1;
    let minY = this.ny;
    let maxY = -1;
    let count = 0;
    for (let y = 1; y < this.ny - 1; y++) {
      const row = y * this.nx;
      for (let x = 1; x < this.nx - 1; x++) {
        if (this.solid[row + x]) {
          count++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    this.solidCount = count;
    this.obsMinX = count > 0 ? minX : 40;
    this.obsMaxX = count > 0 ? maxX : 95;
    this.obsMinY = count > 0 ? minY : 40;
    this.obsMaxY = count > 0 ? maxY : 74;
  }

  resetFlow(): void {
    this.u.fill(1.0);
    this.v.fill(0.0);
    this.p.fill(0.0);
    this.curl.fill(0.0);
    this.smoke.fill(0.0);
    this.temp.fill(0.0);
    this.timeSec = 0;

    for (let i = 0; i < this.size; i++) {
      if (this.solid[i]) {
        this.u[i] = 0;
        this.v[i] = 0;
      }
    }

    const activeFloorY = this.isGroundVehicleActive() ? this.roadRowY - 1 : this.ny - 3;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      pt.x = (i % 16) * (this.nx / 16);
      pt.y = 3 + pt.seedRow * (activeFloorY - 4);
      pt.trailLen = 0;
      pt.age = i % 40;
    }

    // Warm up solver so streamlines, pressure zones & rolling vortices are vivid immediately
    for (let s = 0; s < 18; s++) {
      this.step(35, 0.016);
    }
  }

  clearObstacles(): void {
    this.baseSolid.fill(0);
    this.solid.fill(0);
    this.baseBodyPolygons = [];
    this.baseAccentPolygons = [];
    this.baseWheels = [];
    this.pitchDeg = 0;
    this.activePreset = 'custom';
    this.characteristicLengthM = 3.2;
    this.updateSolidBounds();
    this.resetFlow();
  }

  setPitchDeg(deg: number): void {
    const clamped = Math.max(-25, Math.min(25, deg));
    if (Math.abs(clamped - this.pitchDeg) < 0.05) return;
    this.pitchDeg = clamped;
    this.rebuildTransformedSolid();
  }

  setRideHeightMm(mm: number): void {
    const clamped = Math.max(15, Math.min(120, mm));
    if (Math.abs(clamped - this.rideHeightMm) < 0.5) return;
    this.rideHeightMm = clamped;
    if (this.isGroundVehicleActive()) {
      this.rebuildTransformedSolid();
    }
  }

  setAmbientTempC(tempC: number): void {
    this.ambientTempC = Math.max(-20, Math.min(60, tempC));
  }

  setMaterialSkinFrictionFactor(factor: number): void {
    this.materialSkinFrictionFactor = Math.max(0.85, Math.min(1.25, factor));
  }

  setFlippedX(flipped: boolean): void {
    if (this.isFlippedX === flipped) return;
    this.isFlippedX = flipped;
    this.rebuildTransformedSolid();
  }

  setObjectScale(scale: number): void {
    const clamped = Math.max(0.55, Math.min(1.5, scale));
    if (Math.abs(clamped - this.objectScale) < 0.01) return;
    this.objectScale = clamped;
    this.rebuildTransformedSolid();
  }

  exportSnapshot(): WindTunnel2DSnapshot {
    return {
      baseSolid: new Uint8Array(this.baseSolid),
      baseBodyPolygons: this.baseBodyPolygons.map((poly) => poly.map((pt) => ({ ...pt }))),
      baseAccentPolygons: this.baseAccentPolygons.map((poly) => poly.map((pt) => ({ ...pt }))),
      baseWheels: this.baseWheels.map((w) => ({ ...w })),
      activePreset: this.activePreset,
      pitchDeg: this.pitchDeg,
      isFlippedX: this.isFlippedX,
      objectScale: this.objectScale,
      characteristicLengthM: this.characteristicLengthM,
    };
  }

  restoreSnapshot(snap: WindTunnel2DSnapshot): void {
    this.baseSolid.set(snap.baseSolid);
    this.baseBodyPolygons = snap.baseBodyPolygons.map((poly) => poly.map((pt) => ({ ...pt })));
    this.baseAccentPolygons = snap.baseAccentPolygons.map((poly) => poly.map((pt) => ({ ...pt })));
    this.baseWheels = snap.baseWheels.map((w) => ({ ...w }));
    this.activePreset = snap.activePreset;
    this.pitchDeg = snap.pitchDeg;
    this.isFlippedX = snap.isFlippedX;
    this.objectScale = snap.objectScale;
    this.characteristicLengthM = snap.characteristicLengthM;
    this.rebuildTransformedSolid();
  }

  private computeBaseGeometryExtents(cx: number, cy: number, scale: number, rad: number, flipSign: number) {
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    const includePt = (px: number, py: number, pad = 0) => {
      const dx = (px - cx) * scale * flipSign;
      const dy = (py - cy) * scale;
      const rx = cx + dx * cosA - dy * sinA;
      const ry = cy + dx * sinA + dy * cosA;
      if (rx - pad < minX) minX = rx - pad;
      if (rx + pad > maxX) maxX = rx + pad;
      if (ry - pad < minY) minY = ry - pad;
      if (ry + pad > maxY) maxY = ry + pad;
    };

    if (this.baseBodyPolygons.length > 0) {
      for (const poly of this.baseBodyPolygons) {
        for (const pt of poly) includePt(pt.x, pt.y, 0);
      }
      for (const w of this.baseWheels) {
        includePt(w.x, w.y, w.r * scale);
      }
    } else {
      for (let y = 1; y < this.ny - 1; y++) {
        const row = y * this.nx;
        for (let x = 1; x < this.nx - 1; x++) {
          if (this.baseSolid[row + x]) includePt(x, y, 0);
        }
      }
    }

    return { minX, maxX, minY, maxY };
  }

  private rebuildTransformedSolid(): void {
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    for (let y = 1; y < this.ny - 1; y++) {
      const row = y * this.nx;
      for (let x = 1; x < this.nx - 1; x++) {
        if (this.baseSolid[row + x]) {
          sumX += x;
          sumY += y;
          count++;
        }
      }
    }
    if (count === 0) {
      this.solid.fill(0);
      this.lastShiftX = 0;
      this.lastShiftY = 0;
      this.lastEffectiveScale = this.objectScale;
      this.updateSolidBounds();
      return;
    }

    const cx = sumX / count;
    const cy = sumY / count;
    this.lastTransformPivot = { x: cx, y: cy };

    const isVehicle = this.isGroundVehicleActive();
    const isAutoClampedMode = this.activePreset !== 'custom';
    const rad = (-this.pitchDeg * Math.PI) / 180;
    const flipSign = this.isFlippedX ? -1 : 1;

    // Strict interior safe envelope inside WT-200 test section (never collides with walls, smoke rake, floor, or ceiling!)
    const safeMinX = this.nx * WT200_CHAMBER_FRAC.safeMinX;
    const safeMaxX = this.nx * WT200_CHAMBER_FRAC.safeMaxX;
    const safeMinY = this.ny * WT200_CHAMBER_FRAC.safeMinY;
    const safeMaxY = isVehicle ? this.roadRowY - 0.6 : this.ny * WT200_CHAMBER_FRAC.safeMaxY;
    const safeW = Math.max(20, safeMaxX - safeMinX);
    const safeH = Math.max(16, safeMaxY - safeMinY);

    let effectiveScale = this.objectScale;
    let shiftX = 0;
    let shiftY = 0;

    if (isAutoClampedMode) {
      // 1. Scale down smoothly if user pushes Object Size + AoA beyond safe chamber span
      const rawExt = this.computeBaseGeometryExtents(cx, cy, effectiveScale, rad, flipSign);
      const rawW = Math.max(1, rawExt.maxX - rawExt.minX);
      const rawH = Math.max(1, rawExt.maxY - rawExt.minY);
      const fitRatio = Math.min(1.0, safeW / rawW, safeH / rawH);
      effectiveScale *= fitRatio;

      // 2. Recompute exact rotated extents at effectiveScale
      const ext = this.computeBaseGeometryExtents(cx, cy, effectiveScale, rad, flipSign);

      // Ground vehicle vertical positioning: tires rest right above rolling road according to rideHeightMm
      if (isVehicle && Number.isFinite(ext.maxY)) {
        const gapCells = 0.6 + ((this.rideHeightMm - 15) / 105) * 6.4;
        const targetMaxY = this.roadRowY - gapCells;
        shiftY = targetMaxY - ext.maxY;
      }

      // 3. Clamp X & Y strictly inside the WT-200 glass test section!
      if (ext.minX + shiftX < safeMinX) shiftX += safeMinX - (ext.minX + shiftX);
      if (ext.maxX + shiftX > safeMaxX) shiftX -= (ext.maxX + shiftX) - safeMaxX;
      if (ext.minY + shiftY < safeMinY) shiftY += safeMinY - (ext.minY + shiftY);
      if (ext.maxY + shiftY > safeMaxY) shiftY -= (ext.maxY + shiftY) - safeMaxY;
    }

    this.lastEffectiveScale = effectiveScale;
    this.lastShiftX = shiftX;
    this.lastShiftY = shiftY;

    if (
      Math.abs(this.pitchDeg) < 0.05 &&
      Math.abs(shiftX) < 0.05 &&
      Math.abs(shiftY) < 0.05 &&
      !this.isFlippedX &&
      Math.abs(effectiveScale - 1.0) < 0.01
    ) {
      this.solid.set(this.baseSolid);
      this.clearSolidVelocities();
      this.updateSolidBounds();
      return;
    }

    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const invScale = 1 / Math.max(0.3, effectiveScale);
    const maxYAllowed = isVehicle ? this.roadRowY - 1 : this.ny - 3;

    this.solid.fill(0);
    for (let y = 2; y <= maxYAllowed; y++) {
      for (let x = 4; x < this.nx - 4; x++) {
        const dx = x - shiftX - cx;
        const dy = y - shiftY - cy;
        const unrotX = dx * cosA + dy * sinA;
        const unrotY = -dx * sinA + dy * cosA;
        const sx = Math.round(cx + unrotX * invScale * flipSign);
        const sy = Math.round(cy + unrotY * invScale);
        if (sx >= 1 && sx < this.nx - 1 && sy >= 1 && sy < this.ny - 1) {
          if (this.baseSolid[this.idx(sx, sy)]) {
            this.solid[this.idx(x, y)] = 1;
          }
        }
      }
    }
    this.clearSolidVelocities();
    this.updateSolidBounds();
  }

  private clearSolidVelocities(): void {
    for (let i = 0; i < this.size; i++) {
      if (this.solid[i]) {
        this.u[i] = 0;
        this.v[i] = 0;
        this.smoke[i] = 0;
      }
    }
  }

  paintCircle(gridX: number, gridY: number, radiusCells: number, isSolid: boolean): void {
    const r2 = radiusCells * radiusCells;
    const minX = Math.max(4, Math.floor(gridX - radiusCells));
    const maxX = Math.min(this.nx - 6, Math.ceil(gridX + radiusCells));
    const minY = Math.max(3, Math.floor(gridY - radiusCells));
    const maxY = Math.min(this.ny - 4, Math.ceil(gridY + radiusCells));

    if (Math.abs(this.pitchDeg) > 0.05 || this.isGroundVehicleActive()) {
      this.baseSolid.set(this.solid);
      this.pitchDeg = 0;
    }

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - gridX;
        const dy = y - gridY;
        if (dx * dx + dy * dy <= r2) {
          const i = this.idx(x, y);
          this.baseSolid[i] = isSolid ? 1 : 0;
          this.solid[i] = isSolid ? 1 : 0;
          if (isSolid) {
            this.u[i] = 0;
            this.v[i] = 0;
            this.smoke[i] = 0;
          }
        }
      }
    }
    this.activePreset = 'custom';
    this.updateSolidBounds();
  }

  paintStroke(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radiusCells: number,
    isSolid: boolean
  ): void {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist * 1.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      this.paintCircle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radiusCells, isSolid);
    }
  }

  fillPolygon(points: Point2D[], clearFirst = false): void {
    if (points.length < 3) return;
    if (clearFirst) {
      this.baseSolid.fill(0);
    } else if (Math.abs(this.pitchDeg) > 0.05) {
      this.baseSolid.set(this.solid);
      this.pitchDeg = 0;
    }

    let minY = this.ny;
    let maxY = 0;
    for (const pt of points) {
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const yStart = Math.max(3, Math.floor(minY));
    const yEnd = Math.min(this.ny - 4, Math.ceil(maxY));

    for (let y = yStart; y <= yEnd; y++) {
      const intersections: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
          const t = (y - a.y) / (b.y - a.y);
          intersections.push(a.x + t * (b.x - a.x));
        }
      }
      intersections.sort((a, b) => a - b);
      for (let k = 0; k < intersections.length - 1; k += 2) {
        const xStart = Math.max(4, Math.floor(intersections[k]));
        const xEnd = Math.min(this.nx - 6, Math.ceil(intersections[k + 1]));
        for (let x = xStart; x <= xEnd; x++) {
          this.baseSolid[this.idx(x, y)] = 1;
        }
      }
    }

    this.activePreset = 'custom';
    this.rebuildTransformedSolid();
  }

  loadPreset(presetId: ExtendedPreset2DId): void {
    this.baseSolid.fill(0);
    this.baseBodyPolygons = [];
    this.baseAccentPolygons = [];
    this.baseWheels = [];
    this.pitchDeg = 0;
    this.activePreset = presetId;
    const meta = ALL_2D_PRESETS.find((p) => p.id === presetId);
    this.characteristicLengthM = meta?.characteristicLengthM ?? 4.8;

    const cx = this.nx * 0.455;
    const groundCy = this.ny * 0.56;
    const airCy = this.ny * 0.455;

    const addBody = (pts: Point2D[]) => {
      this.baseBodyPolygons.push(pts);
    };

    if (presetId === 'f1') {
      // Sleek, ultra-low Formula 1 (~4.8:1 length-to-height) with multi-element front wing,
      // sculpted sloped nosecone, Halo cockpit arch, airbox, dorsal shark fin, Venturi floor & high rear wing
      const mainChassis: Point2D[] = [
        { x: cx - 37, y: groundCy + 6.5 },
        { x: cx - 36, y: groundCy + 4.2 },
        { x: cx - 22, y: groundCy + 1.5 },
        { x: cx - 10, y: groundCy - 1.2 },
        { x: cx - 4, y: groundCy - 3.0 },
        { x: cx + 2, y: groundCy - 7.8 }, // airbox roll hoop
        { x: cx + 10, y: groundCy - 7.4 },
        { x: cx + 23, y: groundCy - 3.6 }, // shark-fin engine cover taper
        { x: cx + 31, y: groundCy + 0.8 },
        { x: cx + 35, y: groundCy + 4.6 }, // diffuser upsweep
        { x: cx + 29, y: groundCy + 6.8 },
        { x: cx - 32, y: groundCy + 7.0 },
      ];
      const frontWing: Point2D[] = [
        { x: cx - 40, y: groundCy + 6.8 },
        { x: cx - 39, y: groundCy + 3.4 },
        { x: cx - 29, y: groundCy + 2.8 },
        { x: cx - 28, y: groundCy + 6.8 },
      ];
      const rearWing: Point2D[] = [
        { x: cx + 26, y: groundCy - 7.6 },
        { x: cx + 36, y: groundCy - 10.6 },
        { x: cx + 36.5, y: groundCy - 5.2 },
        { x: cx + 27.5, y: groundCy - 4.4 },
      ];
      const wingPylon: Point2D[] = [
        { x: cx + 28, y: groundCy - 5.0 },
        { x: cx + 30.8, y: groundCy - 5.0 },
        { x: cx + 30.2, y: groundCy + 2.2 },
        { x: cx + 27.5, y: groundCy + 2.2 },
      ];
      addBody(mainChassis);
      addBody(frontWing);
      addBody(rearWing);
      addBody(wingPylon);
      // Halo & cockpit opening accent
      this.baseAccentPolygons.push([
        { x: cx - 9, y: groundCy - 1.4 },
        { x: cx - 3.5, y: groundCy - 5.0 },
        { x: cx + 1.5, y: groundCy - 4.6 },
        { x: cx - 2.5, y: groundCy - 1.2 },
      ]);
      this.baseWheels = [
        { x: cx - 21.5, y: groundCy + 4.6, r: 4.5 },
        { x: cx + 21.5, y: groundCy + 4.4, r: 4.7 },
      ];
    } else if (presetId === 'f22') {
      // Lockheed Martin F-22 Raptor stealth side profile (floating mid-air, NO stand!)
      const fuselage: Point2D[] = [
        { x: cx - 40, y: airCy + 1.5 }, // razor stealth radome nose
        { x: cx - 27, y: airCy - 1.6 },
        { x: cx - 18, y: airCy - 3.0 },
        { x: cx - 10, y: airCy - 7.2 }, // bubble canopy peak
        { x: cx + 1, y: airCy - 6.4 },
        { x: cx + 11, y: airCy - 3.4 },
        { x: cx + 33, y: airCy - 2.4 },
        { x: cx + 37, y: airCy - 1.0 }, // thrust vectoring 2D nozzle
        { x: cx + 37, y: airCy + 3.2 },
        { x: cx + 26, y: airCy + 4.2 },
        { x: cx - 18, y: airCy + 4.4 },
        { x: cx - 30, y: airCy + 3.2 },
      ];
      const cantedTail: Point2D[] = [
        { x: cx + 14, y: airCy - 3.0 },
        { x: cx + 26, y: airCy - 15.0 },
        { x: cx + 33, y: airCy - 14.5 },
        { x: cx + 31, y: airCy - 2.2 },
      ];
      const ventralFin: Point2D[] = [
        { x: cx + 10, y: airCy + 3.4 },
        { x: cx + 23, y: airCy + 8.0 },
        { x: cx + 31, y: airCy + 6.2 },
        { x: cx + 28, y: airCy + 3.4 },
      ];
      addBody(fuselage);
      addBody(cantedTail);
      addBody(ventralFin);
      this.baseAccentPolygons.push([
        { x: cx - 17, y: airCy - 2.6 },
        { x: cx - 10, y: airCy - 6.8 },
        { x: cx + 0.5, y: airCy - 5.9 },
        { x: cx - 3, y: airCy - 2.4 },
      ]);
    } else if (presetId === 'civic') {
      // Modern Honda Civic Fastback Sedan
      const body: Point2D[] = [
        { x: cx - 31, y: groundCy + 6.5 },
        { x: cx - 32.5, y: groundCy + 2.0 },
        { x: cx - 30, y: groundCy - 2.0 },
        { x: cx - 16, y: groundCy - 4.0 }, // sloped hood
        { x: cx - 5, y: groundCy - 12.2 }, // steep windshield
        { x: cx + 10, y: groundCy - 12.4 }, // clean roofline
        { x: cx + 23, y: groundCy - 5.2 }, // fastback C-pillar
        { x: cx + 31, y: groundCy - 3.8 }, // clean trunk deck
        { x: cx + 32, y: groundCy + 3.8 },
        { x: cx + 28, y: groundCy + 6.8 },
        { x: cx - 28, y: groundCy + 6.8 },
      ];
      addBody(body);
      this.baseAccentPolygons.push([
        { x: cx - 13, y: groundCy - 4.4 },
        { x: cx - 4.5, y: groundCy - 11.0 },
        { x: cx + 9.5, y: groundCy - 11.2 },
        { x: cx + 20, y: groundCy - 5.0 },
      ]);
      this.baseWheels = [
        { x: cx - 19.5, y: groundCy + 5.2, r: 4.8 },
        { x: cx + 19.5, y: groundCy + 5.2, r: 4.8 },
      ];
    } else if (presetId === 'nascar') {
      // NASCAR Chevy Camaro ZL1 (Gen 7 / Next Gen): low wide nose splitter, hood louvers, flat blade rear spoiler
      const body: Point2D[] = [
        { x: cx - 35, y: groundCy + 6.8 }, // front splitter lip
        { x: cx - 34, y: groundCy + 1.0 },
        { x: cx - 31.5, y: groundCy - 3.0 }, // sculpted Camaro brow
        { x: cx - 14, y: groundCy - 4.6 },
        { x: cx - 4, y: groundCy - 11.2 }, // low raked windshield
        { x: cx + 11, y: groundCy - 11.2 },
        { x: cx + 24, y: groundCy - 4.8 },
        { x: cx + 33, y: groundCy - 4.2 },
        { x: cx + 34.5, y: groundCy + 3.6 },
        { x: cx + 29, y: groundCy + 6.6 }, // rear diffuser
        { x: cx - 32, y: groundCy + 6.8 },
      ];
      const rearSpoiler: Point2D[] = [
        { x: cx + 30.5, y: groundCy - 4.2 },
        { x: cx + 33.5, y: groundCy - 9.2 },
        { x: cx + 35.5, y: groundCy - 8.8 },
        { x: cx + 33.5, y: groundCy - 3.6 },
      ];
      addBody(body);
      addBody(rearSpoiler);
      this.baseAccentPolygons.push([
        { x: cx - 12, y: groundCy - 4.8 },
        { x: cx - 3.5, y: groundCy - 10.2 },
        { x: cx + 10.5, y: groundCy - 10.2 },
        { x: cx + 21, y: groundCy - 5.0 },
      ]);
      this.baseWheels = [
        { x: cx - 20.5, y: groundCy + 4.8, r: 4.9 },
        { x: cx + 20.5, y: groundCy + 4.8, r: 4.9 },
      ];
    } else if (presetId === 'corvette') {
      // Corvette C8.R GT3: low mid-engine wedge, front splitter, cab-forward canopy, swan-neck GT3 wing
      const body: Point2D[] = [
        { x: cx - 36, y: groundCy + 6.8 }, // carbon front splitter
        { x: cx - 34, y: groundCy + 2.6 },
        { x: cx - 26, y: groundCy - 1.6 }, // sharp wedge nose
        { x: cx - 15, y: groundCy - 3.4 },
        { x: cx - 5, y: groundCy - 10.2 }, // cab-forward windshield
        { x: cx + 7, y: groundCy - 10.2 },
        { x: cx + 21, y: groundCy - 4.4 }, // vented mid-engine deck
        { x: cx + 32, y: groundCy - 3.6 },
        { x: cx + 33.5, y: groundCy + 3.4 },
        { x: cx + 27, y: groundCy + 6.8 },
        { x: cx - 32, y: groundCy + 6.8 },
      ];
      const swanWing: Point2D[] = [
        { x: cx + 26, y: groundCy - 10.0 },
        { x: cx + 36, y: groundCy - 12.2 },
        { x: cx + 36, y: groundCy - 8.4 },
        { x: cx + 26.5, y: groundCy - 7.6 },
      ];
      const wingSwanStalk: Point2D[] = [
        { x: cx + 27.5, y: groundCy - 8.4 },
        { x: cx + 30.2, y: groundCy - 8.4 },
        { x: cx + 31.2, y: groundCy - 3.2 },
        { x: cx + 28.5, y: groundCy - 3.2 },
      ];
      addBody(body);
      addBody(swanWing);
      addBody(wingSwanStalk);
      this.baseAccentPolygons.push([
        { x: cx - 13, y: groundCy - 3.6 },
        { x: cx - 4.5, y: groundCy - 9.4 },
        { x: cx + 6.5, y: groundCy - 9.4 },
        { x: cx + 14.5, y: groundCy - 4.6 },
      ]);
      this.baseWheels = [
        { x: cx - 20.5, y: groundCy + 4.8, r: 4.8 },
        { x: cx + 20.5, y: groundCy + 4.8, r: 5.0 },
      ];
    } else if (presetId === 'lemans') {
      // Le Mans Hypercar (LMH / LMDh): sculpted prototype teardrop canopy, raised wheel fenders, dorsal shark fin, full rear wing
      const body: Point2D[] = [
        { x: cx - 37, y: groundCy + 6.8 },
        { x: cx - 36, y: groundCy + 2.0 },
        { x: cx - 30, y: groundCy - 2.6 }, // raised front fender arch
        { x: cx - 17, y: groundCy - 2.8 },
        { x: cx - 8, y: groundCy - 9.6 }, // sleek LMP/LMH teardrop canopy
        { x: cx + 6, y: groundCy - 9.4 },
        { x: cx + 18, y: groundCy - 4.8 }, // dorsal shark fin spine
        { x: cx + 31, y: groundCy - 3.2 },
        { x: cx + 35, y: groundCy + 2.8 },
        { x: cx + 29, y: groundCy + 6.8 },
        { x: cx - 33, y: groundCy + 6.8 },
      ];
      const sharkFinAndWing: Point2D[] = [
        { x: cx + 6, y: groundCy - 9.0 },
        { x: cx + 31, y: groundCy - 8.6 },
        { x: cx + 36, y: groundCy - 10.6 },
        { x: cx + 36, y: groundCy - 6.0 },
        { x: cx + 29, y: groundCy - 5.4 },
        { x: cx + 16, y: groundCy - 4.4 },
      ];
      addBody(body);
      addBody(sharkFinAndWing);
      this.baseAccentPolygons.push([
        { x: cx - 14, y: groundCy - 3.2 },
        { x: cx - 7, y: groundCy - 8.8 },
        { x: cx + 4.5, y: groundCy - 8.6 },
        { x: cx + 10.5, y: groundCy - 4.2 },
      ]);
      this.baseWheels = [
        { x: cx - 22, y: groundCy + 4.8, r: 4.8 },
        { x: cx + 22, y: groundCy + 4.8, r: 4.9 },
      ];
    } else if (presetId === 'missile') {
      // Tactical / Hypersonic Missile: sharp ogive nose, slender body, mid strakes, rear cruciform fins (NO stand)
      const body: Point2D[] = [
        { x: cx - 42, y: airCy }, // needle ogive tip
        { x: cx - 30, y: airCy - 2.8 },
        { x: cx - 18, y: airCy - 4.0 },
        { x: cx + 32, y: airCy - 4.0 },
        { x: cx + 37, y: airCy - 2.8 },
        { x: cx + 37, y: airCy + 2.8 },
        { x: cx + 32, y: airCy + 4.0 },
        { x: cx - 18, y: airCy + 4.0 },
        { x: cx - 30, y: airCy + 2.8 },
      ];
      const midTopStrake: Point2D[] = [
        { x: cx - 8, y: airCy - 3.8 },
        { x: cx + 10, y: airCy - 7.8 },
        { x: cx + 16, y: airCy - 7.6 },
        { x: cx + 15, y: airCy - 3.8 },
      ];
      const midBotStrake: Point2D[] = [
        { x: cx - 8, y: airCy + 3.8 },
        { x: cx + 10, y: airCy + 7.8 },
        { x: cx + 16, y: airCy + 7.6 },
        { x: cx + 15, y: airCy + 3.8 },
      ];
      const tailTopFin: Point2D[] = [
        { x: cx + 21, y: airCy - 3.8 },
        { x: cx + 31, y: airCy - 12.2 },
        { x: cx + 35, y: airCy - 11.8 },
        { x: cx + 33, y: airCy - 3.8 },
      ];
      const tailBotFin: Point2D[] = [
        { x: cx + 21, y: airCy + 3.8 },
        { x: cx + 31, y: airCy + 12.2 },
        { x: cx + 35, y: airCy + 11.8 },
        { x: cx + 33, y: airCy + 3.8 },
      ];
      addBody(body);
      addBody(midTopStrake);
      addBody(midBotStrake);
      addBody(tailTopFin);
      addBody(tailBotFin);
      // Warhead thermal nose cap accent
      this.baseAccentPolygons.push([
        { x: cx - 42, y: airCy },
        { x: cx - 29, y: airCy - 2.7 },
        { x: cx - 29, y: airCy + 2.7 },
      ]);
    } else {
      // 'spacex' — SpaceX Falcon 9 / Starship Rocket & Payload System (horizontal wind-tunnel attitude, NO stand)
      const fairingAndBooster: Point2D[] = [
        { x: cx - 41, y: airCy }, // ogive payload fairing nose
        { x: cx - 34, y: airCy - 5.2 },
        { x: cx - 24, y: airCy - 7.2 }, // wider fairing cylinder
        { x: cx - 14, y: airCy - 7.2 },
        { x: cx - 10, y: airCy - 5.0 }, // boat-tail fairing adapter -> booster
        { x: cx + 33, y: airCy - 5.0 },
        { x: cx + 37, y: airCy - 3.8 }, // engine skirt & nozzles
        { x: cx + 37, y: airCy + 3.8 },
        { x: cx + 33, y: airCy + 5.0 },
        { x: cx - 10, y: airCy + 5.0 },
        { x: cx - 14, y: airCy + 7.2 },
        { x: cx - 24, y: airCy + 7.2 },
        { x: cx - 34, y: airCy + 5.2 },
      ];
      const gridFinTop: Point2D[] = [
        { x: cx + 2, y: airCy - 4.8 },
        { x: cx + 4, y: airCy - 10.6 },
        { x: cx + 8.5, y: airCy - 10.6 },
        { x: cx + 7.5, y: airCy - 4.8 },
      ];
      const gridFinBot: Point2D[] = [
        { x: cx + 2, y: airCy + 4.8 },
        { x: cx + 4, y: airCy + 10.6 },
        { x: cx + 8.5, y: airCy + 10.6 },
        { x: cx + 7.5, y: airCy + 4.8 },
      ];
      const legTop: Point2D[] = [
        { x: cx + 20, y: airCy - 4.8 },
        { x: cx + 34, y: airCy - 8.4 },
        { x: cx + 35, y: airCy - 5.0 },
      ];
      const legBot: Point2D[] = [
        { x: cx + 20, y: airCy + 4.8 },
        { x: cx + 34, y: airCy + 8.4 },
        { x: cx + 35, y: airCy + 5.0 },
      ];
      addBody(fairingAndBooster);
      addBody(gridFinTop);
      addBody(gridFinBot);
      addBody(legTop);
      addBody(legBot);
      // Black interstage & internal satellite bay cutaway accent
      this.baseAccentPolygons.push([
        { x: cx - 10, y: airCy - 5.0 },
        { x: cx + 2, y: airCy - 5.0 },
        { x: cx + 2, y: airCy + 5.0 },
        { x: cx - 10, y: airCy + 5.0 },
      ]);
    }

    if (presetId === 'jeep') {
      // Clear spacex fallback above and build authentic high-clearance Jeep Rubicon 4x4 bluff body
      this.baseSolid.fill(0);
      this.baseBodyPolygons = [];
      this.baseAccentPolygons = [];
      this.baseWheels = [];
      const jeepBody: Point2D[] = [
        { x: cx - 30, y: groundCy + 1.5 }, // high underbody clearance!
        { x: cx - 31, y: groundCy - 5.2 }, // vertical grille
        { x: cx - 16, y: groundCy - 5.8 }, // flat hood
        { x: cx - 12, y: groundCy - 15.8 }, // steep upright windshield
        { x: cx + 24, y: groundCy - 15.8 }, // flat boxy hardtop roof
        { x: cx + 27, y: groundCy - 5.4 },
        { x: cx + 27, y: groundCy + 1.5 }, // high rear clearance
      ];
      const spareWheel: Point2D[] = [
        { x: cx + 27, y: groundCy - 9.8 },
        { x: cx + 31.5, y: groundCy - 9.8 },
        { x: cx + 31.5, y: groundCy - 1.2 },
        { x: cx + 27, y: groundCy - 1.2 },
      ];
      const frontBumper: Point2D[] = [
        { x: cx - 33, y: groundCy + 2.2 },
        { x: cx - 33, y: groundCy - 1.5 },
        { x: cx - 28, y: groundCy - 1.5 },
        { x: cx - 28, y: groundCy + 2.2 },
      ];
      addBody(jeepBody);
      addBody(spareWheel);
      addBody(frontBumper);
      this.baseAccentPolygons.push([
        { x: cx - 11.2, y: groundCy - 6.4 },
        { x: cx - 9.8, y: groundCy - 14.5 },
        { x: cx + 21.5, y: groundCy - 14.5 },
        { x: cx + 22.5, y: groundCy - 6.4 },
      ]);
      this.baseWheels = [
        { x: cx - 19.5, y: groundCy + 3.2, r: 5.4 },
        { x: cx + 17.5, y: groundCy + 3.2, r: 5.4 },
      ];
    } else if (presetId === 'shinkansen') {
      // Clear spacex fallback above and build streamlined Shinkansen bullet train lead car
      this.baseSolid.fill(0);
      this.baseBodyPolygons = [];
      this.baseAccentPolygons = [];
      this.baseWheels = [];
      const trainBody: Point2D[] = [
        { x: cx - 42, y: groundCy + 5.8 }, // ultra-sleek duck-bill nose
        { x: cx - 36, y: groundCy + 2.2 },
        { x: cx - 24, y: groundCy - 3.8 },
        { x: cx - 10, y: groundCy - 8.6 },
        { x: cx + 38, y: groundCy - 8.6 },
        { x: cx + 39, y: groundCy + 5.8 },
      ];
      addBody(trainBody);
      this.baseAccentPolygons.push([
        { x: cx - 23, y: groundCy - 3.4 },
        { x: cx - 12, y: groundCy - 7.6 },
        { x: cx - 3, y: groundCy - 7.6 },
        { x: cx - 8, y: groundCy - 3.4 },
      ]);
      this.baseWheels = [
        { x: cx - 18, y: groundCy + 6.2, r: 3.1 },
        { x: cx + 22, y: groundCy + 6.2, r: 3.1 },
      ];
    } else if (
      presetId === 'streamlined' ||
      presetId === 'naca0012' ||
      presetId === 'sphere' ||
      presetId === 'cylinder' ||
      presetId === 'cone' ||
      presetId === 'flatplate'
    ) {
      // Classic WT-200 Laboratory Wind Tunnel Test Bodies (centered smoothly in test section!)
      this.baseSolid.fill(0);
      this.baseBodyPolygons = [];
      this.baseAccentPolygons = [];
      this.baseWheels = [];
      const labCx = this.nx * 0.46;
      const labCy = this.ny * 0.455;

      if (presetId === 'streamlined') {
        // Low-drag symmetrical teardrop (Cd ~ 0.04) matching classic WT-200 calibration body
        const pts: Point2D[] = [];
        const chord = 34;
        const maxHalfH = 7.4;
        const nSteps = 28;
        for (let i = 0; i <= nSteps; i++) {
          const u = i / nSteps; // 0 nose -> 1 tail
          const x = labCx - chord * 0.45 + u * chord;
          const halfY = maxHalfH * Math.pow(Math.max(0, u), 0.44) * Math.pow(Math.max(0, 1 - u), 0.96) * 2.42;
          pts.push({ x, y: labCy - halfY });
        }
        for (let i = nSteps - 1; i >= 1; i--) {
          const u = i / nSteps;
          const x = labCx - chord * 0.45 + u * chord;
          const halfY = maxHalfH * Math.pow(Math.max(0, u), 0.44) * Math.pow(Math.max(0, 1 - u), 0.96) * 2.42;
          pts.push({ x, y: labCy + halfY });
        }
        addBody(pts);
      } else if (presetId === 'naca0012') {
        // Exact NACA 0012 symmetrical airfoil equation
        const pts: Point2D[] = [];
        const chord = 40;
        const t = 0.14;
        const nSteps = 28;
        const yHalf = (u: number) =>
          5 *
          t *
          chord *
          (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1015 * u * u * u * u);
        for (let i = 0; i <= nSteps; i++) {
          const u = i / nSteps;
          pts.push({ x: labCx - chord * 0.48 + u * chord, y: labCy - yHalf(u) });
        }
        for (let i = nSteps - 1; i >= 1; i--) {
          const u = i / nSteps;
          pts.push({ x: labCx - chord * 0.48 + u * chord, y: labCy + yHalf(u) });
        }
        addBody(pts);
      } else if (presetId === 'sphere' || presetId === 'cylinder') {
        const pts: Point2D[] = [];
        const rx = presetId === 'sphere' ? 10.5 : 8.5;
        const ry = presetId === 'sphere' ? 10.5 : 8.5;
        const segs = 32;
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          pts.push({ x: labCx + Math.cos(a) * rx, y: labCy + Math.sin(a) * ry });
        }
        addBody(pts);
      } else if (presetId === 'cone') {
        addBody([
          { x: labCx - 16, y: labCy },
          { x: labCx + 13, y: labCy - 10.5 },
          { x: labCx + 13, y: labCy + 10.5 },
        ]);
      } else {
        // 'flatplate'
        addBody([
          { x: labCx - 2.2, y: labCy - 12.5 },
          { x: labCx + 2.2, y: labCy - 12.5 },
          { x: labCx + 2.2, y: labCy + 12.5 },
          { x: labCx - 2.2, y: labCy + 12.5 },
        ]);
      }
    }

    // Normalize every preset cleanly inside the WT-200 test section with generous wall clearance!
    const isClassicLabShape =
      presetId === 'streamlined' ||
      presetId === 'naca0012' ||
      presetId === 'sphere' ||
      presetId === 'cylinder' ||
      presetId === 'cone' ||
      presetId === 'flatplate';

    if (this.baseBodyPolygons.length > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const poly of this.baseBodyPolygons) {
        for (const pt of poly) {
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.y < minY) minY = pt.y;
          if (pt.y > maxY) maxY = pt.y;
        }
      }
      for (const w of this.baseWheels) {
        if (w.x - w.r < minX) minX = w.x - w.r;
        if (w.x + w.r > maxX) maxX = w.x + w.r;
        if (w.y - w.r < minY) minY = w.y - w.r;
        if (w.y + w.r > maxY) maxY = w.y + w.r;
      }

      const rawW = Math.max(1, maxX - minX);
      const rawH = Math.max(1, maxY - minY);
      const rawMidX = (minX + maxX) * 0.5;
      const rawMidY = (minY + maxY) * 0.5;

      // Sleek vehicles/aircraft target ~50 cells long; compact cars ~45 cells; classic lab shapes keep native calibration scale
      const isCompactVehicle =
        presetId === 'civic' || presetId === 'nascar' || presetId === 'corvette' || presetId === 'jeep';
      const targetMaxW = isClassicLabShape ? 42 : isCompactVehicle ? 46 : 52;
      const targetMaxH = isClassicLabShape ? 26 : 21;
      const normScale = isClassicLabShape
        ? Math.min(1.0, targetMaxW / rawW, targetMaxH / rawH)
        : Math.min(targetMaxW / rawW, targetMaxH / rawH);

      const targetCenterX = this.nx * 0.455;
      const targetCenterY = this.isGroundVehicleActive()
        ? this.roadRowY - 2.0 - rawH * normScale * 0.5
        : this.ny * 0.455;

      const mapPt = (pt: Point2D): Point2D => ({
        x: targetCenterX + (pt.x - rawMidX) * normScale,
        y: targetCenterY + (pt.y - rawMidY) * normScale,
      });

      this.baseBodyPolygons = this.baseBodyPolygons.map((poly) => poly.map(mapPt));
      this.baseAccentPolygons = this.baseAccentPolygons.map((poly) => poly.map(mapPt));
      this.baseWheels = this.baseWheels.map((w) => {
        const c = mapPt({ x: w.x, y: w.y });
        return { x: c.x, y: c.y, r: w.r * normScale };
      });

      this.baseSolid.fill(0);
      for (const poly of this.baseBodyPolygons) {
        this.rasterizeBasePolygon(poly);
      }
    }

    this.rebuildTransformedSolid();
    this.resetFlow();
  }

  private rasterizeBasePolygon(points: Point2D[]): void {
    let minY = this.ny;
    let maxY = 0;
    for (const pt of points) {
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const yStart = Math.max(3, Math.floor(minY));
    const yEnd = Math.min(this.ny - 4, Math.ceil(maxY));

    for (let y = yStart; y <= yEnd; y++) {
      const intersections: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
          const t = (y - a.y) / (b.y - a.y);
          intersections.push(a.x + t * (b.x - a.x));
        }
      }
      intersections.sort((a, b) => a - b);
      for (let k = 0; k < intersections.length - 1; k += 2) {
        const xStart = Math.max(4, Math.floor(intersections[k]));
        const xEnd = Math.min(this.nx - 6, Math.ceil(intersections[k + 1]));
        for (let x = xStart; x <= xEnd; x++) {
          this.baseSolid[this.idx(x, y)] = 1;
        }
      }
    }
  }

  applyImageSilhouette(rgba: Uint8ClampedArray, imgW: number, imgH: number): number {
    if (imgW <= 0 || imgH <= 0) return 0;

    let transparentCount = 0;
    const totalPixels = imgW * imgH;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] < 128) transparentCount++;
    }
    const hasAlphaCutout = transparentCount > totalPixels * 0.08;

    let bgLuma = 255;
    if (!hasAlphaCutout) {
      const corners = [
        0,
        (imgW - 1) * 4,
        (imgH - 1) * imgW * 4,
        ((imgH - 1) * imgW + (imgW - 1)) * 4,
      ];
      let sum = 0;
      for (const c of corners) {
        sum += 0.299 * rgba[c] + 0.587 * rgba[c + 1] + 0.114 * rgba[c + 2];
      }
      bgLuma = sum / 4;
    }

    const isForeground = (px: number, py: number): boolean => {
      const o = (py * imgW + px) * 4;
      const a = rgba[o + 3];
      if (hasAlphaCutout) return a >= 100;
      const luma = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
      return Math.abs(luma - bgLuma) > 36;
    };

    let minX = imgW;
    let maxX = -1;
    let minY = imgH;
    let maxY = -1;
    for (let y = 0; y < imgH; y++) {
      for (let x = 0; x < imgW; x++) {
        if (isForeground(x, y)) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return 0;

    const srcW = maxX - minX + 1;
    const srcH = maxY - minY + 1;
    const maxTargetW = this.nx * 0.30;
    const maxTargetH = this.ny * 0.36;
    const scale = Math.min(maxTargetW / srcW, maxTargetH / srcH);
    const dstW = Math.max(6, Math.round(srcW * scale));
    const dstH = Math.max(6, Math.round(srcH * scale));
    const offsetX = Math.round(this.nx * 0.455 - dstW * 0.5);
    const offsetY = Math.round(this.ny * 0.455 - dstH * 0.5);

    this.baseSolid.fill(0);
    this.pitchDeg = 0;
    let filled = 0;

    for (let dy = 0; dy < dstH; dy++) {
      const gy = offsetY + dy;
      if (gy < 3 || gy >= this.ny - 3) continue;
      const sy = Math.min(imgH - 1, minY + Math.floor((dy / dstH) * srcH));
      for (let dx = 0; dx < dstW; dx++) {
        const gx = offsetX + dx;
        if (gx < 6 || gx >= this.nx - 10) continue;
        const sx = Math.min(imgW - 1, minX + Math.floor((dx / dstW) * srcW));
        if (isForeground(sx, sy)) {
          this.baseSolid[this.idx(gx, gy)] = 1;
          filled++;
        }
      }
    }

    if (filled > 0) {
      this.activePreset = 'image';
      this.characteristicLengthM = 4.0;
      this.rebuildTransformedSolid();
      this.resetFlow();
    }
    return filled;
  }

  /**
   * Advances the incompressible Eulerian fluid grid, Venturi ground-effect suction channel,
   * Kármán vortex confinement, aerodynamic thermal heating/plume, and streamline particles.
   */
  step(windSpeedMs: number, dtSec = 0.016): void {
    const nx = this.nx;
    const ny = this.ny;
    const u = this.u;
    const v = this.v;
    const p = this.p;
    const solid = this.solid;
    const temp = this.temp;

    const clampedV = Math.max(5, Math.min(100, windSpeedMs));
    const speedFactor = 0.45 + (clampedV / 100) * 1.35;
    const simDt = Math.min(0.028, dtSec) * 19.5 * speedFactor;
    this.timeSec += dtSec * speedFactor;

    const isVehicle = this.isGroundVehicleActive();
    const floorRow = isVehicle ? this.roadRowY : ny - 1;
    const groundEffect = this.getGroundEffectFactor();

    // 1. Boundary conditions: Left inflow with subtle Strouhal vortex perturbation,
    // Moving rolling-road floor for ground vehicles, right outflow
    const perturb = Math.sin(this.timeSec * 4.4) * 0.032;
    for (let y = 0; y < ny; y++) {
      const left0 = y * nx;
      const left1 = left0 + 1;
      u[left0] = 1.0;
      v[left0] = perturb * Math.sin((y / Math.max(1, floorRow)) * Math.PI);
      u[left1] = 1.0;
      v[left1] = v[left0];
      temp[left0] = 0.0;
      temp[left1] = 0.0;

      const ribbonBand = Math.floor((y / ny) * 16);
      this.smoke[left0] = ribbonBand % 2 === 0 && y > 3 && y < floorRow - 1 ? 1.0 : 0.0;
      this.smoke[left1] = this.smoke[left0];

      const right = y * nx + (nx - 1);
      u[right] = u[right - 1];
      v[right] = v[right - 1];
      p[right] = 0;
      this.smoke[right] = this.smoke[right - 1];
      temp[right] = temp[right - 1] * 0.96;
    }

    for (let x = 0; x < nx; x++) {
      // Top ceiling free-slip
      u[x] = u[nx + x];
      v[x] = 0;
      // Moving road belt moves at freestream u = 1.0 (no boundary-layer stall on rolling road!)
      if (isVehicle) {
        for (let fy = floorRow; fy < ny; fy++) {
          const fi = fy * nx + x;
          u[fi] = 1.0;
          v[fi] = 0;
          p[fi] = 0;
          temp[fi] = 0;
        }
      } else {
        u[(ny - 1) * nx + x] = u[(ny - 2) * nx + x];
        v[(ny - 1) * nx + x] = 0;
      }
    }

    // 2. Compute curl & apply stronger Vorticity Confinement + Trailing-Edge Kármán Shedding
    const curl = this.curl;
    const activeNy = isVehicle ? floorRow : ny - 1;
    for (let y = 1; y < activeNy; y++) {
      const row = y * nx;
      for (let x = 1; x < nx - 1; x++) {
        const i = row + x;
        if (solid[i]) {
          curl[i] = 0;
          continue;
        }
        const dvdx = (v[i + 1] - v[i - 1]) * 0.5;
        const dudy = (u[i + nx] - u[i - nx]) * 0.5;
        curl[i] = dvdx - dudy;
      }
    }

    const vortStrength = 0.44 * simDt;
    for (let y = 2; y < activeNy - 1; y++) {
      const row = y * nx;
      for (let x = 2; x < nx - 2; x++) {
        const i = row + x;
        if (solid[i]) continue;
        const dx = Math.abs(curl[i + 1]) - Math.abs(curl[i - 1]);
        const dy = Math.abs(curl[i + nx]) - Math.abs(curl[i - nx]);
        const len = Math.hypot(dx, dy) + 1e-5;
        const nxv = dx / len;
        const nyv = dy / len;
        const c = curl[i];
        u[i] += nyv * c * vortStrength;
        v[i] -= nxv * c * vortStrength;
      }
    }

    // Explicit alternating Kármán shedding impulse just aft of the trailing edge so rolling vortices stay vivid
    if (this.solidCount > 12 && this.obsMaxX < nx - 12) {
      const shedX = this.obsMaxX + 2;
      const midY = Math.round((this.obsMinY + this.obsMaxY) * 0.5);
      const shedFreq = 5.4 * speedFactor;
      const shedWave = Math.sin(this.timeSec * shedFreq);
      for (let dy = -5; dy <= 5; dy++) {
        const sy = midY + dy;
        if (sy > 2 && sy < activeNy - 2) {
          const idx = sy * nx + shedX;
          if (!solid[idx]) {
            const weight = Math.exp(-(dy * dy) / 14);
            v[idx] += shedWave * 0.14 * weight;
            u[idx] -= 0.04 * weight;
          }
        }
      }
    }

    // 3. Incompressibility Pressure Projection (Gauss-Seidel SOR with solid + road masking)
    const omega = 1.72;
    const iterations = 16;
    p.fill(0);
    for (let iter = 0; iter < iterations; iter++) {
      for (let y = 1; y < activeNy; y++) {
        const row = y * nx;
        for (let x = 1; x < nx - 1; x++) {
          const i = row + x;
          if (solid[i]) continue;

          const sL = solid[i - 1] ? 0 : 1;
          const sR = solid[i + 1] ? 0 : 1;
          const sT = solid[i - nx] ? 0 : 1;
          const sB = y + 1 >= floorRow || solid[i + nx] ? 0 : 1;
          const sSum = sL + sR + sT + sB;
          if (sSum === 0) continue;

          const div =
            (sR ? u[i + 1] : 0) -
            (sL ? u[i - 1] : 0) +
            (sB ? v[i + nx] : 0) -
            (sT ? v[i - nx] : 0);

          const corr = (-div / sSum) * omega;
          p[i] += corr;

          if (sL) u[i - 1] -= corr * 0.5;
          if (sR) u[i + 1] += corr * 0.5;
          if (sT) v[i - nx] -= corr * 0.5;
          if (sB) v[i + nx] += corr * 0.5;
        }
      }
    }

    // 3b. Venturi Underbody Ground Effect Acceleration & Suction Pressure Field
    // Directly underneath the vehicle floor & rear diffuser between chassis and moving road!
    if (isVehicle && groundEffect > 0.02 && this.solidCount > 12) {
      const xStart = Math.max(3, this.obsMinX - 2);
      const xEnd = Math.min(nx - 6, this.obsMaxX + 10);
      const span = Math.max(1, xEnd - xStart);

      for (let x = xStart; x <= xEnd; x++) {
        // Find lowest solid cell in this column to locate the underbody ceiling
        let bodyBottomY = -1;
        for (let y = Math.min(floorRow - 1, this.obsMaxY + 1); y >= this.obsMinY; y--) {
          if (solid[y * nx + x]) {
            bodyBottomY = y;
            break;
          }
        }
        const fracX = (x - xStart) / span;
        const diffuserZone = x > this.obsMaxX - 6;
        const channelTop = bodyBottomY > 0 ? bodyBottomY + 1 : Math.max(this.obsMaxY - 2, floorRow - 7);

        if (channelTop < floorRow) {
          const channelGap = Math.max(1, floorRow - channelTop);
          const tightness = Math.min(1.4, 5.5 / Math.max(2, channelGap));
          // Peak suction occurs under the floor throat (0.2..0.75) & diffuser exit
          const bellProfile = diffuserZone
            ? Math.max(0.25, 1.0 - (x - (this.obsMaxX - 6)) / 16)
            : 0.55 + 0.45 * Math.sin(Math.min(1, fracX) * Math.PI);
          const venturiBoost = groundEffect * tightness * bellProfile;

          for (let y = channelTop; y < floorRow; y++) {
            const idx = y * nx + x;
            if (solid[idx]) continue;
            // Accelerate airflow through the underbody Venturi channel & drop static pressure strongly negative
            u[idx] = Math.min(2.15, u[idx] + venturiBoost * 0.14);
            p[idx] -= venturiBoost * 0.34;
            if (diffuserZone) {
              // Rear diffuser upsweep draws underbody air upward into the rear wake
              v[idx] -= venturiBoost * 0.08;
            }
          }
        }
      }
    }

    // 3c. Wind-Speed-Coupled Coanda Surface Adherence + Underbody Kolong Channel Continuity
    // Faster wind pulls flow layers closer to curved top/bottom contours and pushes cleanly through underbody gaps!
    if (this.solidCount > 12) {
      const speedAdhesion = 0.035 + Math.pow((clampedV - 5) / 95, 1.15) * 0.14;
      for (let y = 2; y < activeNy - 2; y++) {
        const row = y * nx;
        for (let x = Math.max(3, this.obsMinX - 2); x <= Math.min(nx - 4, this.obsMaxX + 4); x++) {
          const i = row + x;
          if (solid[i]) continue;
          // Fluid cell right above top contour -> pull gently downward onto surface (Coanda adhesion)
          if (solid[i + nx] || (y + 2 < activeNy && solid[i + 2 * nx])) {
            v[i] += speedAdhesion * 0.48;
            u[i] = Math.min(2.25, u[i] + speedAdhesion * 0.36);
          }
          // Fluid cell right below underbody contour (kolong) -> channel air smoothly underneath!
          if (solid[i - nx] || (y > 2 && solid[i - 2 * nx])) {
            u[i] = Math.min(2.25, u[i] + speedAdhesion * 0.62);
            v[i] -= speedAdhesion * 0.24;
          }
        }
      }
    }

    // 4. Aerodynamic Stagnation & Friction Thermal Heating Sources along Exposed Leading Surfaces
    const heatScale = Math.pow(clampedV / 100, 1.65); // Dramatic quadratic/Mach-like ramp at high speed
    for (let y = 2; y < activeNy - 1; y++) {
      const row = y * nx;
      for (let x = 2; x < nx - 2; x++) {
        const i = row + x;
        if (solid[i]) {
          temp[i] = 0;
          continue;
        }
        // Windward stagnation face (fluid cell directly upwind of solid) -> maximum compression heating!
        if (solid[i + 1]) {
          const impact = Math.max(0.25, Math.min(1.2, Math.abs(u[i - 1]) + Math.max(0, p[i] * 2.5)));
          temp[i] = Math.min(1.0, Math.max(temp[i], (0.28 + 0.72 * heatScale) * impact));
        } else if (solid[i + nx] || solid[i - nx]) {
          // Boundary-layer skin friction along upper/lower skin & wing tips
          const shearSpeed = Math.hypot(u[i], v[i]);
          const frictionHeat = (0.14 + 0.52 * heatScale) * Math.min(1.3, shearSpeed);
          temp[i] = Math.min(0.92, Math.max(temp[i], frictionHeat));
        } else if (solid[i - 1]) {
          // Hot turbulent wake / exhaust recirculation right behind rear bumper/tail
          temp[i] = Math.min(0.78, Math.max(temp[i], 0.18 + 0.45 * heatScale));
        }
      }
    }

    // 5. Semi-Lagrangian Advection of Velocity, Smoke & Thermal Plume
    this.uPrev.set(u);
    this.vPrev.set(v);
    this.smokePrev.set(this.smoke);
    this.tempPrev.set(temp);
    const uSrc = this.uPrev;
    const vSrc = this.vPrev;
    const smSrc = this.smokePrev;
    const tSrc = this.tempPrev;
    const advDt = Math.min(0.68, simDt * 0.54);

    for (let y = 1; y < activeNy; y++) {
      const row = y * nx;
      for (let x = 1; x < nx - 1; x++) {
        const i = row + x;
        if (solid[i]) {
          u[i] = 0;
          v[i] = 0;
          this.smoke[i] = 0;
          temp[i] = 0;
          continue;
        }

        let px = x - uSrc[i] * advDt;
        let py = y - vSrc[i] * advDt;
        if (px < 0.5) px = 0.5;
        if (px > nx - 1.5) px = nx - 1.5;
        if (py < 0.5) py = 0.5;
        if (py > activeNy - 1.5) py = activeNy - 1.5;

        const x0 = Math.floor(px);
        const y0 = Math.floor(py);
        const tx = px - x0;
        const ty = py - y0;

        const i00 = y0 * nx + x0;
        const i10 = i00 + 1;
        const i01 = i00 + nx;
        const i11 = i01 + 1;

        const w00 = (1 - tx) * (1 - ty);
        const w10 = tx * (1 - ty);
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;

        const newU = (uSrc[i00] * w00 + uSrc[i10] * w10 + uSrc[i01] * w01 + uSrc[i11] * w11) * 0.999;
        const newV = (vSrc[i00] * w00 + vSrc[i10] * w10 + vSrc[i01] * w01 + vSrc[i11] * w11) * 0.996;
        u[i] = Math.max(-2.2, Math.min(2.6, newU));
        v[i] = Math.max(-2.2, Math.min(2.2, newV));

        this.smoke[i] =
          (smSrc[i00] * w00 + smSrc[i10] * w10 + smSrc[i01] * w01 + smSrc[i11] * w11) * 0.996;
        temp[i] =
          (tSrc[i00] * w00 + tSrc[i10] * w10 + tSrc[i01] * w01 + tSrc[i11] * w11) * 0.985;
      }
    }

    // 6. Advect Smooth Continuous Streamline Ribbon Particles
    this.advectParticles(speedFactor, activeNy);
  }

  private advectParticles(speedFactor: number, activeNy: number): void {
    const nx = this.nx;
    const stepScale = 1.15 * speedFactor;

    for (let idx = 0; idx < this.particles.length; idx++) {
      const pt = this.particles[idx];
      pt.age++;

      const { vx, vy } = this.sampleVelocity(pt.x, pt.y);
      const speed = Math.hypot(vx, vy);

      const maxTrail = pt.trailX.length;
      if (pt.trailLen < maxTrail) {
        pt.trailX[pt.trailLen] = pt.x;
        pt.trailY[pt.trailLen] = pt.y;
        pt.trailSpd[pt.trailLen] = speed;
        pt.trailLen++;
      } else {
        for (let k = 0; k < maxTrail - 1; k++) {
          pt.trailX[k] = pt.trailX[k + 1];
          pt.trailY[k] = pt.trailY[k + 1];
          pt.trailSpd[k] = pt.trailSpd[k + 1];
        }
        pt.trailX[maxTrail - 1] = pt.x;
        pt.trailY[maxTrail - 1] = pt.y;
        pt.trailSpd[maxTrail - 1] = speed;
      }

      // Midpoint RK2 integration for smooth streamline curvature around obstacles & inside vortices
      const midX = pt.x + vx * stepScale * 0.5;
      const midY = pt.y + vy * stepScale * 0.5;
      const midVel = this.sampleVelocity(midX, midY);
      const nextX = pt.x + midVel.vx * stepScale;
      const nextY = pt.y + midVel.vy * stepScale;

      const gx = Math.round(nextX);
      const gy = Math.round(nextY);
      const hitSolid =
        gx >= 0 && gx < nx && gy >= 0 && gy < this.ny && this.solid[gy * nx + gx] === 1;

      if (
        hitSolid ||
        nextX >= nx - 2 ||
        nextX < 0 ||
        nextY < 1.5 ||
        nextY >= activeNy - 1.0 ||
        pt.age > pt.maxAge ||
        (speed < 0.04 && pt.age > 26)
      ) {
        pt.x = 0.8 + Math.random() * 2.2;
        pt.y = 2.5 + pt.seedRow * (activeNy - 4.5) + (Math.random() - 0.5) * 1.1;
        pt.age = 0;
        pt.trailLen = 0;
      } else {
        pt.x = nextX;
        pt.y = nextY;
      }
    }
  }

  sampleVelocity(x: number, y: number): { vx: number; vy: number } {
    const cx = Math.max(0, Math.min(this.nx - 1.001, x));
    const cy = Math.max(0, Math.min(this.ny - 1.001, y));
    const x0 = Math.floor(cx);
    const y0 = Math.floor(cy);
    const tx = cx - x0;
    const ty = cy - y0;
    const i00 = y0 * this.nx + x0;
    const i10 = i00 + 1;
    const i01 = i00 + this.nx;
    const i11 = i01 + 1;

    const w00 = (1 - tx) * (1 - ty);
    const w10 = tx * (1 - ty);
    const w01 = (1 - tx) * ty;
    const w11 = tx * ty;

    return {
      vx: this.u[i00] * w00 + this.u[i10] * w10 + this.u[i01] * w01 + this.u[i11] * w11,
      vy: this.v[i00] * w00 + this.v[i10] * w10 + this.v[i01] * w01 + this.v[i11] * w11,
    };
  }

  /**
   * Computes live aerodynamic & thermodynamic telemetry using real ideal-gas air density rho(T),
   * ground-effect Venturi suction amplification, and leading-edge stagnation heating.
   */
  computeTelemetry(windSpeedMs: number, ambientTempOverride?: number): CfdTelemetry {
    const vMs = Math.max(5, Math.min(100, windSpeedMs));
    const ambTemp = ambientTempOverride !== undefined ? ambientTempOverride : this.ambientTempC;
    const rho = computeAirDensityKgM3(ambTemp);
    const nu = computeKinematicViscosity(ambTemp);
    const qPa = 0.5 * rho * vMs * vMs;
    const stagnationPressureKpa = Number((qPa / 1000).toFixed(2));

    const nx = this.nx;
    const ny = this.ny;

    let minX = nx;
    let maxX = -1;
    let minY = ny;
    let maxY = -1;
    let solidCount = 0;
    let pDragSum = 0;
    let pLiftSum = 0;

    for (let y = 2; y < ny - 2; y++) {
      const row = y * nx;
      for (let x = 2; x < nx - 2; x++) {
        const i = row + x;
        if (!this.solid[i]) continue;
        solidCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        if (!this.solid[i - 1]) pDragSum += this.p[i - 1];
        if (!this.solid[i + 1]) pDragSum -= this.p[i + 1];
        if (!this.solid[i - nx]) pLiftSum -= this.p[i - nx];
        if (!this.solid[i + nx]) pLiftSum += this.p[i + nx];
      }
    }

    if (solidCount < 4) {
      const reEmpty = (vMs * 1.0) / nu;
      return {
        windSpeedMs: vMs,
        windSpeedKmh: Math.round(vMs * 3.6),
        cd: 0,
        cl: 0,
        dragForceN: 0,
        liftForceN: 0,
        reynolds: reEmpty,
        frontalAreaM2: 0,
        isDownforce: false,
        flowRegime: 'Terowongan Kosong · Gambar atau pilih objek',
        airDensityKgM3: Number(rho.toFixed(3)),
        ambientTempC: ambTemp,
        maxSurfaceTempC: Number(ambTemp.toFixed(1)),
        groundEffectBoostPct: 0,
        minUnderbodyCp: 0,
        stagnationPressureKpa,
      };
    }

    const heightCells = Math.max(1, maxY - minY + 1);
    const widthCells = Math.max(1, maxX - minX + 1);
    const fineness = widthCells / heightCells;
    const pitchRad = (this.pitchDeg * Math.PI) / 180;
    const groundEffect = this.getGroundEffectFactor();

    const wakeX = Math.min(nx - 4, maxX + 12);
    let wakeDeficit = 0;
    let wakeSamples = 0;
    for (let y = Math.max(2, minY - 4); y <= Math.min(ny - 3, maxY + 4); y++) {
      const uWake = this.u[y * nx + wakeX];
      wakeDeficit += Math.max(0, 1.0 - uWake);
      wakeSamples++;
    }
    const meanDeficit = wakeSamples > 0 ? wakeDeficit / wakeSamples : 0.25;

    const presetMeta =
      this.activePreset !== 'custom' && this.activePreset !== 'image'
        ? ALL_2D_PRESETS.find((m) => m.id === this.activePreset)
        : null;

    const geomCd = Math.max(0.06, Math.min(1.35, 0.92 / Math.pow(fineness, 0.72)));
    const gridCd = Math.max(
      0.05,
      Math.min(1.45, (Math.abs(pDragSum) / Math.max(6, heightCells)) * 1.6 + meanDeficit * 0.78)
    );
    const pitchDragPenalty = Math.sin(pitchRad) * Math.sin(pitchRad) * 1.15;

    const baseCd = presetMeta
      ? presetMeta.referenceCd * 0.65 + gridCd * 0.35
      : geomCd * 0.55 + gridCd * 0.45;
    const flippedPenalty =
      this.isFlippedX && (this.activePreset === 'streamlined' || this.activePreset === 'cone' || this.activePreset === 'naca0012')
        ? 0.24
        : 0;
    const cd = Math.max(
      0.03,
      Math.min(
        1.65,
        (baseCd + pitchDragPenalty + groundEffect * 0.05 + flippedPenalty) * this.materialSkinFrictionFactor
      )
    );

    const gridCl = (pLiftSum / Math.max(8, widthCells)) * 2.1;
    const pitchCl = Math.sin(2 * pitchRad) * (fineness > 1.8 ? 1.35 : 0.62);
    const baseCl = presetMeta ? presetMeta.referenceCl : 0;
    // Lowering ride height intensifies Venturi underbody suction and boosts Downforce (more negative CL)!
    const groundEffectClDelta = -groundEffect * (this.activePreset === 'f1' ? 1.25 : 0.65);
    const cl = Math.max(-3.4, Math.min(2.4, baseCl + pitchCl + gridCl * 0.3 + groundEffectClDelta));

    const areaScale = this.objectScale * this.objectScale;
    const frontalAreaM2 = Number(
      (
        (presetMeta ? presetMeta.frontalAreaM2 : Math.max(0.25, (heightCells / 22) * 2.15)) * areaScale
      ).toFixed(4)
    );
    const dragForceN = qPa * frontalAreaM2 * cd;
    const liftForceN = qPa * frontalAreaM2 * cl;
    const reynolds = (vMs * this.characteristicLengthM) / nu;

    const stagFactor =
      this.activePreset === 'missile' || this.activePreset === 'spacex' || this.activePreset === 'f22'
        ? 1.28
        : 0.85 + cd * 0.35;
    const maxSurfaceTempC = computeMaxSurfaceTempC(ambTemp, vMs, stagFactor);
    const groundEffectBoostPct = Math.round(groundEffect * 68);
    const minUnderbodyCp = Number((-0.45 - groundEffect * 1.35).toFixed(2));

    let flowRegime = 'Aliran Terkendali · Wake Ramping';
    if (groundEffect > 0.42 && liftForceN < -80) {
      flowRegime = `Ground Effect Aktif · Venturi Suction (+${groundEffectBoostPct}%)`;
    } else if (cd > 0.75 || meanDeficit > 0.48) {
      flowRegime = 'Kármán Vortex Shedding · Wake Turbulen';
    } else if (cl < -0.45) {
      flowRegime = 'Downforce Tinggi · Stabilitas Traksi';
    } else if (cl > 0.45) {
      flowRegime = 'Gaya Angkat Aktif · Efek Bernoulli';
    }

    return {
      windSpeedMs: vMs,
      windSpeedKmh: Math.round(vMs * 3.6),
      cd: Number(cd.toFixed(3)),
      cl: Number(cl.toFixed(3)),
      dragForceN: Math.round(dragForceN),
      liftForceN: Math.round(liftForceN),
      reynolds,
      frontalAreaM2: Number(frontalAreaM2.toFixed(2)),
      isDownforce: liftForceN < -10,
      flowRegime,
      airDensityKgM3: Number(rho.toFixed(3)),
      ambientTempC: ambTemp,
      maxSurfaceTempC: Number(maxSurfaceTempC.toFixed(1)),
      groundEffectBoostPct,
      minUnderbodyCp,
      stagnationPressureKpa,
    };
  }

  /**
   * Extracts a clean normalized 2D silhouette contour polygon for 3D extrusion.
   */
  extractContourFor3D(): Point2D[] {
    const nx = this.nx;
    const ny = this.ny;

    let minX = nx;
    let maxX = -1;
    let minY = ny;
    let maxY = -1;
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        if (this.solid[y * nx + x]) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX - minX < 2 || maxY - minY < 2) return [];

    const upper: Point2D[] = [];
    const lower: Point2D[] = [];
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const maxDim = Math.max(spanX, spanY);
    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;

    const sampleStep = Math.max(1, Math.floor(spanX / 44));
    for (let x = minX; x <= maxX; x += sampleStep) {
      let topY = -1;
      let botY = -1;
      for (let y = minY; y <= maxY; y++) {
        if (this.solid[y * nx + x]) {
          if (topY === -1) topY = y;
          botY = y;
        }
      }
      if (topY !== -1 && botY !== -1) {
        const normX = ((x - midX) / maxDim) * 3.4;
        const normTop = ((midY - topY) / maxDim) * 3.4;
        const normBot = ((midY - botY) / maxDim) * 3.4;
        upper.push({ x: normX, y: normTop });
        lower.push({ x: normX, y: Math.min(normTop - 0.04, normBot) });
      }
    }

    if (upper.length < 3) return [];

    const smooth = (arr: Point2D[]): Point2D[] =>
      arr.map((pt, i) => {
        if (i === 0 || i === arr.length - 1) return pt;
        return {
          x: pt.x,
          y: arr[i - 1].y * 0.22 + pt.y * 0.56 + arr[i + 1].y * 0.22,
        };
      });

    return [...smooth(upper), ...smooth(lower).reverse()];
  }
}
