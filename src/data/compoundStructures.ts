export type StructureRepresentation = 'covalent' | 'ionic_lattice' | 'covalent_network';
export type BondOrder = 1 | 2 | 3 | 'ionic' | 'network';

export interface CompoundAtom {
  id: string;
  atomicNumber: number;
  symbol: string;
  x: number; // Ångström coordinates centered near (0,0,0)
  y: number;
  z: number;
  role?: string; // e.g., 'Cu²⁺ cation', 'Carbonyl C', 'Bridging O'
}

export interface CompoundBond {
  from: number; // atom index in atoms[]
  to: number; // atom index in atoms[]
  order: BondOrder;
}

export interface CompoundStructure3D {
  compoundId: string;
  representation: StructureRepresentation;
  geometrySummary: string;
  unitCellNote?: string;
  source: string;
  atoms: CompoundAtom[];
  bonds: CompoundBond[];
}

export interface CPKStyle {
  color: string;
  covalentRadius: number;
  vdwRadius: number;
}

export const CPK_STYLES: Record<string, CPKStyle> = {
  H: { color: '#F8FAFC', covalentRadius: 0.22, vdwRadius: 0.68 },
  C: { color: '#3F4451', covalentRadius: 0.36, vdwRadius: 1.02 },
  N: { color: '#2563EB', covalentRadius: 0.35, vdwRadius: 0.96 },
  O: { color: '#DC2626', covalentRadius: 0.34, vdwRadius: 0.92 },
  S: { color: '#EAB308', covalentRadius: 0.44, vdwRadius: 1.15 },
  P: { color: '#F97316', covalentRadius: 0.43, vdwRadius: 1.12 },
  Cl: { color: '#16A34A', covalentRadius: 0.42, vdwRadius: 1.14 },
  Si: { color: '#D97706', covalentRadius: 0.45, vdwRadius: 1.18 },
  Na: { color: '#7C3AED', covalentRadius: 0.46, vdwRadius: 1.25 },
  K: { color: '#A855F7', covalentRadius: 0.52, vdwRadius: 1.38 },
  Ca: { color: '#22C55E', covalentRadius: 0.48, vdwRadius: 1.28 },
  Mn: { color: '#9333EA', covalentRadius: 0.46, vdwRadius: 1.22 },
  Fe: { color: '#B45309', covalentRadius: 0.46, vdwRadius: 1.22 },
  Cu: { color: '#EA580C', covalentRadius: 0.45, vdwRadius: 1.20 },
  He: { color: '#67E8F9', covalentRadius: 0.28, vdwRadius: 0.78 },
  Mg: { color: '#4ADE80', covalentRadius: 0.48, vdwRadius: 1.24 },
  Al: { color: '#94A3B8', covalentRadius: 0.46, vdwRadius: 1.20 },
  Ti: { color: '#CBD5E1', covalentRadius: 0.48, vdwRadius: 1.25 },
  Ag: { color: '#CBD5E1', covalentRadius: 0.50, vdwRadius: 1.30 },
  Cr: { color: '#60A5FA', covalentRadius: 0.46, vdwRadius: 1.22 },
  Co: { color: '#EC4899', covalentRadius: 0.45, vdwRadius: 1.20 },
  Ni: { color: '#22C55E', covalentRadius: 0.45, vdwRadius: 1.20 },
  Zn: { color: '#64748B', covalentRadius: 0.46, vdwRadius: 1.22 },
  Br: { color: '#991B1B', covalentRadius: 0.46, vdwRadius: 1.24 },
  I: { color: '#6D28D9', covalentRadius: 0.50, vdwRadius: 1.32 },
  Ba: { color: '#16A34A', covalentRadius: 0.54, vdwRadius: 1.42 },
  Hg: { color: '#94A3B8', covalentRadius: 0.50, vdwRadius: 1.32 },
  Pb: { color: '#475569', covalentRadius: 0.52, vdwRadius: 1.36 },
};

export function getCPKStyle(symbol: string): CPKStyle {
  return CPK_STYLES[symbol] || { color: '#94A3B8', covalentRadius: 0.4, vdwRadius: 1.1 };
}

function buildNaClLattice(): { atoms: CompoundAtom[]; bonds: CompoundBond[] } {
  const atoms: CompoundAtom[] = [];
  const bonds: CompoundBond[] = [];
  const spacing = 2.15;
  const idxMap: Record<string, number> = {};

  for (let ix = -1; ix <= 1; ix++) {
    for (let iy = -1; iy <= 1; iy++) {
      for (let iz = -1; iz <= 1; iz++) {
        const isNa = (Math.abs(ix + iy + iz) % 2) === 0;
        const idx = atoms.length;
        idxMap[`${ix},${iy},${iz}`] = idx;
        atoms.push({
          id: `${isNa ? 'Na' : 'Cl'}${idx}`,
          atomicNumber: isNa ? 11 : 17,
          symbol: isNa ? 'Na' : 'Cl',
          x: ix * spacing,
          y: iy * spacing,
          z: iz * spacing,
          role: isNa ? 'Na⁺ cation (octahedral)' : 'Cl⁻ anion (octahedral)',
        });
      }
    }
  }

  for (let ix = -1; ix <= 1; ix++) {
    for (let iy = -1; iy <= 1; iy++) {
      for (let iz = -1; iz <= 1; iz++) {
        const a = idxMap[`${ix},${iy},${iz}`];
        const neighbors = [
          idxMap[`${ix + 1},${iy},${iz}`],
          idxMap[`${ix},${iy + 1},${iz}`],
          idxMap[`${ix},${iy},${iz + 1}`],
        ];
        neighbors.forEach((b) => {
          if (b !== undefined) bonds.push({ from: a, to: b, order: 'ionic' });
        });
      }
    }
  }
  return { atoms, bonds };
}

const NACL_LATTICE = buildNaClLattice();

export const COMPOUND_STRUCTURES: Record<string, CompoundStructure3D> = {
  h2o: {
    compoundId: 'h2o',
    representation: 'covalent',
    geometrySummary: 'Bent (C₂v), H–O–H angle 104.5°, O–H bond 0.96 Å',
    source: 'NIST CCCBDB / PubChem CID 962',
    atoms: [
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.35, z: 0.0, role: 'Central sp³ oxygen' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -0.76, y: -0.24, z: 0.0, role: 'Polar protic H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: 0.76, y: -0.24, z: 0.0, role: 'Polar protic H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
    ],
  },

  co2: {
    compoundId: 'co2',
    representation: 'covalent',
    geometrySummary: 'Linear (D∞h), O=C=O angle 180.0°, C=O bond 1.16 Å',
    source: 'NIST CCCBDB / PubChem CID 280',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.0, z: 0.0, role: 'sp Carbon center' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.16, y: 0.0, z: 0.0, role: 'Terminal oxygen' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.16, y: 0.0, z: 0.0, role: 'Terminal oxygen' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 2 },
    ],
  },

  nacl: {
    compoundId: 'nacl',
    representation: 'ionic_lattice',
    geometrySummary: 'Face-centered cubic (rock-salt Fm3̄m) 3×3×3 ionic crystal lattice, 6:6 coordination',
    unitCellNote: 'Shown as 27-ion rock-salt crystal lattice fragment (alternating Na⁺ and Cl⁻ ions)',
    source: 'Crystallography Open Database / ICSD NaCl',
    atoms: NACL_LATTICE.atoms,
    bonds: NACL_LATTICE.bonds,
  },

  nh3: {
    compoundId: 'nh3',
    representation: 'covalent',
    geometrySummary: 'Trigonal pyramidal (C₃v), H–N–H angle 107.0°, N–H bond 1.01 Å',
    source: 'NIST CCCBDB / PubChem CID 222',
    atoms: [
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: 0.0, y: 0.28, z: 0.0, role: 'Pyramidal sp³ nitrogen' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 0.94, y: -0.10, z: 0.0, role: 'Hydrogen' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -0.47, y: -0.10, z: 0.81, role: 'Hydrogen' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -0.47, y: -0.10, z: -0.81, role: 'Hydrogen' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
    ],
  },

  ch4: {
    compoundId: 'ch4',
    representation: 'covalent',
    geometrySummary: 'Tetrahedral (Td), H–C–H angle 109.5°, C–H bond 1.09 Å',
    source: 'NIST CCCBDB / PubChem CID 297',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.0, z: 0.0, role: 'sp³ Carbon center' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 0.63, y: 0.63, z: 0.63, role: 'Hydrogen' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -0.63, y: -0.63, z: 0.63, role: 'Hydrogen' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -0.63, y: 0.63, z: -0.63, role: 'Hydrogen' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 0.63, y: -0.63, z: -0.63, role: 'Hydrogen' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
    ],
  },

  hcl: {
    compoundId: 'hcl',
    representation: 'covalent',
    geometrySummary: 'Linear polar diatomic (C∞v), H–Cl bond 1.27 Å',
    source: 'NIST CCCBDB / PubChem CID 313',
    atoms: [
      { id: 'Cl1', atomicNumber: 17, symbol: 'Cl', x: 0.35, y: 0.0, z: 0.0, role: 'Electronegative chlorine (δ⁻)' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -0.92, y: 0.0, z: 0.0, role: 'Acidic hydrogen (δ⁺)' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
  },

  h2so4: {
    compoundId: 'h2so4',
    representation: 'covalent',
    geometrySummary: 'Distorted tetrahedral sulfur center (2 S=O double bonds 1.42 Å, 2 S–OH single bonds 1.57 Å)',
    source: 'PubChem CID 1118 / Gas-phase electron diffraction',
    atoms: [
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 0.0, y: 0.0, z: 0.0, role: 'Hexavalent S(+6) center' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.05, z: 0.96, role: 'Oxo (=O) oxygen' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.05, z: -0.96, role: 'Oxo (=O) oxygen' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.14, y: -1.08, z: 0.0, role: 'Hydroxyl (-OH) oxygen' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -1.14, y: -1.08, z: 0.0, role: 'Hydroxyl (-OH) oxygen' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 1.88, y: -0.68, z: 0.45, role: 'Acidic proton' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.88, y: -0.68, z: -0.45, role: 'Acidic proton' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 2 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 3, to: 5, order: 1 },
      { from: 4, to: 6, order: 1 },
    ],
  },

  naoh: {
    compoundId: 'naoh',
    representation: 'ionic_lattice',
    geometrySummary: 'Ionic orthorhombic crystal motif: Na⁺ cations coordinated to covalent OH⁻ hydroxide anions',
    unitCellNote: '2 Na⁺ · 2 OH⁻ crystal unit motif',
    source: 'ICSD NaOH Crystal Structure / PubChem CID 14798',
    atoms: [
      { id: 'Na1', atomicNumber: 11, symbol: 'Na', x: -1.55, y: 0.75, z: 0.0, role: 'Na⁺ cation' },
      { id: 'Na2', atomicNumber: 11, symbol: 'Na', x: 1.55, y: -0.75, z: 0.0, role: 'Na⁺ cation' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.85, z: 1.15, role: 'OH⁻ hydroxide oxygen' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 0.0, y: 1.62, z: 1.72, role: 'OH⁻ proton' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.0, y: -0.85, z: -1.15, role: 'OH⁻ hydroxide oxygen' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: 0.0, y: -1.62, z: -1.72, role: 'OH⁻ proton' },
    ],
    bonds: [
      { from: 2, to: 3, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 1, to: 2, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
    ],
  },

  caco3: {
    compoundId: 'caco3',
    representation: 'ionic_lattice',
    geometrySummary: 'Calcite ionic lattice motif: Ca²⁺ cations with trigonal-planar CO₃²⁻ carbonate ions (120°, C–O 1.28 Å)',
    unitCellNote: '2 Ca²⁺ · 2 CO₃²⁻ ionic coordination motif',
    source: 'COD Calcite (R3̄c) / PubChem CID 10112',
    atoms: [
      // Ca2+ ions
      { id: 'Ca1', atomicNumber: 20, symbol: 'Ca', x: -2.2, y: 0.0, z: 0.0, role: 'Ca²⁺ cation' },
      { id: 'Ca2', atomicNumber: 20, symbol: 'Ca', x: 2.2, y: 0.0, z: 0.0, role: 'Ca²⁺ cation' },
      // Carbonate #1
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.0, y: 1.35, z: 0.0, role: 'sp² Carbonate C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.11, y: 0.71, z: 0.0, role: 'Carbonate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.11, y: 0.71, z: 0.0, role: 'Carbonate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.63, z: 0.0, role: 'Carbonate O' },
      // Carbonate #2
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 0.0, y: -1.35, z: 0.0, role: 'sp² Carbonate C' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -1.11, y: -0.71, z: 0.0, role: 'Carbonate O' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 1.11, y: -0.71, z: 0.0, role: 'Carbonate O' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 0.0, y: -2.63, z: 0.0, role: 'Carbonate O' },
    ],
    bonds: [
      { from: 2, to: 3, order: 1 },
      { from: 2, to: 4, order: 1 },
      { from: 2, to: 5, order: 2 },
      { from: 6, to: 7, order: 1 },
      { from: 6, to: 8, order: 1 },
      { from: 6, to: 9, order: 2 },
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 7, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 8, order: 'ionic' },
    ],
  },

  // 1. REQUIRED DEMO: Fe₂O₃ — Hematite / Corundum Ionic Crystal Lattice Motif (NOT a discrete molecule)
  fe2o3: {
    compoundId: 'fe2o3',
    representation: 'ionic_lattice',
    geometrySummary: 'Hematite (α-Fe₂O₃, R3̄c corundum structure): octahedral Fe³⁺ ions coordinated by hexagonal close-packed O²⁻ layers',
    unitCellNote: 'Crystal lattice representation (6 Fe³⁺ : 9 O²⁻ = 2:3 stoichiometry, Fe–O ~1.98–2.10 Å)',
    source: 'Crystallography Open Database (α-Fe₂O₃ Hematite)',
    atoms: [
      // Lower O²⁻ layer (z = -1.35)
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.45, y: -1.25, z: -1.35, role: 'O²⁻ lattice anion' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.45, y: -1.25, z: -1.35, role: 'O²⁻ lattice anion' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.25, z: -1.35, role: 'O²⁻ lattice anion' },
      // Lower Fe³⁺ octahedral layer (z = -0.65)
      { id: 'Fe1', atomicNumber: 26, symbol: 'Fe', x: -0.95, y: -0.15, z: -0.65, role: 'Fe³⁺ (octahedral)' },
      { id: 'Fe2', atomicNumber: 26, symbol: 'Fe', x: 0.95, y: -0.15, z: -0.65, role: 'Fe³⁺ (octahedral)' },
      // Middle O²⁻ shared bridging layer (z = 0.0)
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 0.0, y: -1.35, z: 0.0, role: 'O²⁻ bridging anion' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: -1.45, y: 1.15, z: 0.0, role: 'O²⁻ bridging anion' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 1.45, y: 1.15, z: 0.0, role: 'O²⁻ bridging anion' },
      // Upper Fe³⁺ octahedral layer (z = +0.65)
      { id: 'Fe3', atomicNumber: 26, symbol: 'Fe', x: -0.95, y: 0.2, z: 0.65, role: 'Fe³⁺ (octahedral)' },
      { id: 'Fe4', atomicNumber: 26, symbol: 'Fe', x: 0.95, y: 0.2, z: 0.65, role: 'Fe³⁺ (octahedral)' },
      // Top O²⁻ layer (z = +1.35)
      { id: 'O7', atomicNumber: 8, symbol: 'O', x: 0.0, y: -1.2, z: 1.35, role: 'O²⁻ lattice anion' },
      { id: 'O8', atomicNumber: 8, symbol: 'O', x: -1.45, y: 1.25, z: 1.35, role: 'O²⁻ lattice anion' },
      { id: 'O9', atomicNumber: 8, symbol: 'O', x: 1.45, y: 1.25, z: 1.35, role: 'O²⁻ lattice anion' },
      // Outer axial Fe³⁺ pair completing 2:3 formula ratio (6 Fe : 9 O)
      { id: 'Fe5', atomicNumber: 26, symbol: 'Fe', x: 0.0, y: 0.0, z: -2.05, role: 'Fe³⁺ (octahedral)' },
      { id: 'Fe6', atomicNumber: 26, symbol: 'Fe', x: 0.0, y: 0.0, z: 2.05, role: 'Fe³⁺ (octahedral)' },
    ],
    bonds: [
      // Fe1 coordination
      { from: 3, to: 0, order: 'ionic' },
      { from: 3, to: 2, order: 'ionic' },
      { from: 3, to: 5, order: 'ionic' },
      { from: 3, to: 6, order: 'ionic' },
      // Fe2 coordination
      { from: 4, to: 1, order: 'ionic' },
      { from: 4, to: 2, order: 'ionic' },
      { from: 4, to: 5, order: 'ionic' },
      { from: 4, to: 7, order: 'ionic' },
      // Fe3 coordination
      { from: 8, to: 5, order: 'ionic' },
      { from: 8, to: 6, order: 'ionic' },
      { from: 8, to: 10, order: 'ionic' },
      { from: 8, to: 11, order: 'ionic' },
      // Fe4 coordination
      { from: 9, to: 5, order: 'ionic' },
      { from: 9, to: 7, order: 'ionic' },
      { from: 9, to: 10, order: 'ionic' },
      { from: 9, to: 12, order: 'ionic' },
      // Fe5 & Fe6 capping
      { from: 13, to: 0, order: 'ionic' },
      { from: 13, to: 1, order: 'ionic' },
      { from: 13, to: 2, order: 'ionic' },
      { from: 14, to: 10, order: 'ionic' },
      { from: 14, to: 11, order: 'ionic' },
      { from: 14, to: 12, order: 'ionic' },
    ],
  },

  // 2. REQUIRED DEMO: SiO₂ — Extended Tetrahedral SiO₄ Covalent Network
  sio2: {
    compoundId: 'sio2',
    representation: 'covalent_network',
    geometrySummary: 'Extended 3D tetrahedral SiO₄ covalent network (O–Si–O 109.5°, Si–O–Si ~144°, Si–O 1.61 Å)',
    unitCellNote: '5 corner-sharing SiO₄ tetrahedra demonstrating extended quartz/silicate covalent network',
    source: 'Crystallography Open Database (α-Quartz / β-Cristobalite SiO₂)',
    atoms: [
      // Central Si tetrahedron
      { id: 'Si0', atomicNumber: 14, symbol: 'Si', x: 0.0, y: 0.0, z: 0.0, role: 'Central sp³ SiO₄ node' },
      // 4 bridging oxygens around Si0
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.93, y: 0.93, z: 0.93, role: 'Bridging oxo (Si–O–Si)' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -0.93, y: -0.93, z: 0.93, role: 'Bridging oxo (Si–O–Si)' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -0.93, y: 0.93, z: -0.93, role: 'Bridging oxo (Si–O–Si)' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 0.93, y: -0.93, z: -0.93, role: 'Bridging oxo (Si–O–Si)' },
      // 4 outer Si nodes
      { id: 'Si1', atomicNumber: 14, symbol: 'Si', x: 1.86, y: 1.86, z: 1.86, role: 'Corner-sharing Si node' },
      { id: 'Si2', atomicNumber: 14, symbol: 'Si', x: -1.86, y: -1.86, z: 1.86, role: 'Corner-sharing Si node' },
      { id: 'Si3', atomicNumber: 14, symbol: 'Si', x: -1.86, y: 1.86, z: -1.86, role: 'Corner-sharing Si node' },
      { id: 'Si4', atomicNumber: 14, symbol: 'Si', x: 1.86, y: -1.86, z: -1.86, role: 'Corner-sharing Si node' },
      // Peripheral network oxygens completing tetrahedral Si coordination
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 2.79, y: 0.93, z: 2.79, role: 'Network oxygen' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 0.93, y: 2.79, z: 2.79, role: 'Network oxygen' },
      { id: 'O7', atomicNumber: 8, symbol: 'O', x: -2.79, y: -0.93, z: 2.79, role: 'Network oxygen' },
      { id: 'O8', atomicNumber: 8, symbol: 'O', x: -0.93, y: -2.79, z: 2.79, role: 'Network oxygen' },
      { id: 'O9', atomicNumber: 8, symbol: 'O', x: -2.79, y: 0.93, z: -2.79, role: 'Network oxygen' },
      { id: 'O10', atomicNumber: 8, symbol: 'O', x: -0.93, y: 2.79, z: -2.79, role: 'Network oxygen' },
      { id: 'O11', atomicNumber: 8, symbol: 'O', x: 2.79, y: -0.93, z: -2.79, role: 'Network oxygen' },
      { id: 'O12', atomicNumber: 8, symbol: 'O', x: 0.93, y: -2.79, z: -2.79, role: 'Network oxygen' },
    ],
    bonds: [
      { from: 0, to: 1, order: 'network' },
      { from: 0, to: 2, order: 'network' },
      { from: 0, to: 3, order: 'network' },
      { from: 0, to: 4, order: 'network' },
      { from: 1, to: 5, order: 'network' },
      { from: 2, to: 6, order: 'network' },
      { from: 3, to: 7, order: 'network' },
      { from: 4, to: 8, order: 'network' },
      { from: 5, to: 9, order: 'network' },
      { from: 5, to: 10, order: 'network' },
      { from: 6, to: 11, order: 'network' },
      { from: 6, to: 12, order: 'network' },
      { from: 7, to: 13, order: 'network' },
      { from: 7, to: 14, order: 'network' },
      { from: 8, to: 15, order: 'network' },
      { from: 8, to: 16, order: 'network' },
    ],
  },

  // 3. REQUIRED DEMO: C₆H₁₂O₆ — α-D-Glucopyranose (24 atoms, authentic ⁴C₁ chair pyranose ring)
  c6h12o6: {
    compoundId: 'c6h12o6',
    representation: 'covalent',
    geometrySummary: 'α-D-Glucopyranose ⁴C₁ chair 6-membered pyranose ring (24 atoms: 6 C, 12 H, 6 O)',
    source: 'PubChem CID 79025 / Crystal neutron diffraction',
    atoms: [
      // 0..5: Pyranose ring (C1, C2, C3, C4, C5, O5)
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 1.24, y: 0.22, z: 0.72, role: 'Anomeric C1' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 1.24, y: -0.22, z: -0.72, role: 'Ring C2' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.22, z: -1.44, role: 'Ring C3' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: -1.24, y: -0.22, z: -0.72, role: 'Ring C4' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: -1.24, y: 0.22, z: 0.72, role: 'Ring C5' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 0.0, y: -0.22, z: 1.4, role: 'Ring ether O5' },
      // 6: C6 hydroxymethyl
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: -2.48, y: 0.88, z: 1.32, role: 'Exocyclic CH₂OH C6' },
      // 7..11: Hydroxyl oxygens O1, O2, O3, O4, O6
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 1.36, y: -1.16, z: 1.05, role: 'Axial α-OH oxygen' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 2.46, y: 0.02, z: -1.4, role: 'Equatorial OH oxygen' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: -0.02, z: -2.84, role: 'Equatorial OH oxygen' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -2.46, y: 0.02, z: -1.4, role: 'Equatorial OH oxygen' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: -2.52, y: 0.72, z: 2.74, role: 'C6-OH oxygen' },
      // 12..18: Carbon-bonded hydrogens H1, H2, H3, H4, H5, H6a, H6b
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 2.16, y: 0.72, z: 1.02, role: 'C1–H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: 1.22, y: -1.3, z: -0.82, role: 'C2–H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: 0.0, y: 1.3, z: -1.34, role: 'C3–H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: -1.22, y: -1.3, z: -0.82, role: 'C4–H' },
      { id: 'H5', atomicNumber: 1, symbol: 'H', x: -1.24, y: -0.86, z: 0.82, role: 'C5–H' },
      { id: 'H6a', atomicNumber: 1, symbol: 'H', x: -2.48, y: 1.94, z: 1.06, role: 'C6–H' },
      { id: 'H6b', atomicNumber: 1, symbol: 'H', x: -3.38, y: 0.44, z: 0.9, role: 'C6–H' },
      // 19..23: Hydroxyl hydrogens HO1, HO2, HO3, HO4, HO6
      { id: 'HO1', atomicNumber: 1, symbol: 'H', x: 2.24, y: -1.45, z: 0.85, role: 'Hydroxyl O1–H' },
      { id: 'HO2', atomicNumber: 1, symbol: 'H', x: 2.42, y: 0.95, z: -1.66, role: 'Hydroxyl O2–H' },
      { id: 'HO3', atomicNumber: 1, symbol: 'H', x: -0.85, y: 0.32, z: -3.14, role: 'Hydroxyl O3–H' },
      { id: 'HO4', atomicNumber: 1, symbol: 'H', x: -2.48, y: -0.68, z: -2.06, role: 'Hydroxyl O4–H' },
      { id: 'HO6', atomicNumber: 1, symbol: 'H', x: -3.32, y: 1.18, z: 3.04, role: 'Hydroxyl O6–H' },
    ],
    bonds: [
      // Pyranose ring
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 5, to: 0, order: 1 },
      // C-C6
      { from: 4, to: 6, order: 1 },
      // C-O bonds
      { from: 0, to: 7, order: 1 },
      { from: 1, to: 8, order: 1 },
      { from: 2, to: 9, order: 1 },
      { from: 3, to: 10, order: 1 },
      { from: 6, to: 11, order: 1 },
      // C-H bonds
      { from: 0, to: 12, order: 1 },
      { from: 1, to: 13, order: 1 },
      { from: 2, to: 14, order: 1 },
      { from: 3, to: 15, order: 1 },
      { from: 4, to: 16, order: 1 },
      { from: 6, to: 17, order: 1 },
      { from: 6, to: 18, order: 1 },
      // O-H bonds
      { from: 7, to: 19, order: 1 },
      { from: 8, to: 20, order: 1 },
      { from: 9, to: 21, order: 1 },
      { from: 10, to: 22, order: 1 },
      { from: 11, to: 23, order: 1 },
    ],
  },

  // 4. REQUIRED DEMO: C₈H₁₀N₄O₂ — Caffeine (24 atoms, fused bicyclic xanthine purine core + 3 methyls + 2 carbonyls)
  c8h10n4o2: {
    compoundId: 'c8h10n4o2',
    representation: 'covalent',
    geometrySummary: 'Planar bicyclic xanthine purine core (fused pyrimidinedione + imidazole) with 3 N-methyl groups (24 atoms)',
    source: 'PubChem CID 2519 / X-ray crystallography',
    atoms: [
      // 0..5: Pyrimidinedione 6-ring (N1, C2, N3, C4, C5, C6)
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: -1.82, y: 0.7, z: 0.0, role: 'Pyrimidine N1' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -1.82, y: -0.68, z: 0.0, role: 'Carbonyl C2' },
      { id: 'N3', atomicNumber: 7, symbol: 'N', x: -0.62, y: -1.38, z: 0.0, role: 'Pyrimidine N3' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: 0.58, y: -0.68, z: 0.0, role: 'Bridgehead C4' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: 0.58, y: 0.7, z: 0.0, role: 'Bridgehead C5' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: -0.62, y: 1.42, z: 0.0, role: 'Carbonyl C6' },
      // 6..8: Fused Imidazole 5-ring (N7, C8, N9)
      { id: 'N7', atomicNumber: 7, symbol: 'N', x: 1.92, y: 1.06, z: 0.0, role: 'Imidazole N7' },
      { id: 'C8', atomicNumber: 6, symbol: 'C', x: 2.7, y: -0.02, z: 0.0, role: 'Imidazole C8' },
      { id: 'N9', atomicNumber: 7, symbol: 'N', x: 1.92, y: -1.08, z: 0.0, role: 'Imidazole N9' },
      // 9..10: Carbonyl Oxygens
      { id: 'O10', atomicNumber: 8, symbol: 'O', x: -2.9, y: -1.28, z: 0.0, role: 'C2=O carbonyl oxygen' },
      { id: 'O11', atomicNumber: 8, symbol: 'O', x: -0.62, y: 2.64, z: 0.0, role: 'C6=O carbonyl oxygen' },
      // 11: C8 Hydrogen
      { id: 'H8', atomicNumber: 1, symbol: 'H', x: 3.78, y: -0.02, z: 0.0, role: 'Imidazole C8–H' },
      // 12..15: N1-Methyl (C12 + 3 H)
      { id: 'C12', atomicNumber: 6, symbol: 'C', x: -3.08, y: 1.44, z: 0.0, role: 'N1-Methyl carbon' },
      { id: 'H12a', atomicNumber: 1, symbol: 'H', x: -3.92, y: 0.76, z: 0.0, role: 'Methyl H' },
      { id: 'H12b', atomicNumber: 1, symbol: 'H', x: -3.14, y: 2.08, z: 0.89, role: 'Methyl H' },
      { id: 'H12c', atomicNumber: 1, symbol: 'H', x: -3.14, y: 2.08, z: -0.89, role: 'Methyl H' },
      // 16..19: N3-Methyl (C13 + 3 H)
      { id: 'C13', atomicNumber: 6, symbol: 'C', x: -0.62, y: -2.84, z: 0.0, role: 'N3-Methyl carbon' },
      { id: 'H13a', atomicNumber: 1, symbol: 'H', x: -1.64, y: -3.22, z: 0.0, role: 'Methyl H' },
      { id: 'H13b', atomicNumber: 1, symbol: 'H', x: -0.1, y: -3.22, z: 0.89, role: 'Methyl H' },
      { id: 'H13c', atomicNumber: 1, symbol: 'H', x: -0.1, y: -3.22, z: -0.89, role: 'Methyl H' },
      // 20..23: N7-Methyl (C14 + 3 H)
      { id: 'C14', atomicNumber: 6, symbol: 'C', x: 2.38, y: 2.45, z: 0.0, role: 'N7-Methyl carbon' },
      { id: 'H14a', atomicNumber: 1, symbol: 'H', x: 3.46, y: 2.52, z: 0.0, role: 'Methyl H' },
      { id: 'H14b', atomicNumber: 1, symbol: 'H', x: 1.98, y: 2.96, z: 0.89, role: 'Methyl H' },
      { id: 'H14c', atomicNumber: 1, symbol: 'H', x: 1.98, y: 2.96, z: -0.89, role: 'Methyl H' },
    ],
    bonds: [
      // Pyrimidinedione ring
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 2 },
      { from: 4, to: 5, order: 1 },
      { from: 5, to: 0, order: 1 },
      // Imidazole ring
      { from: 4, to: 6, order: 1 },
      { from: 6, to: 7, order: 1 },
      { from: 7, to: 8, order: 2 },
      { from: 8, to: 3, order: 1 },
      // Carbonyl double bonds
      { from: 1, to: 9, order: 2 },
      { from: 5, to: 10, order: 2 },
      // C8-H
      { from: 7, to: 11, order: 1 },
      // N1-Methyl
      { from: 0, to: 12, order: 1 },
      { from: 12, to: 13, order: 1 },
      { from: 12, to: 14, order: 1 },
      { from: 12, to: 15, order: 1 },
      // N3-Methyl
      { from: 2, to: 16, order: 1 },
      { from: 16, to: 17, order: 1 },
      { from: 16, to: 18, order: 1 },
      { from: 16, to: 19, order: 1 },
      // N7-Methyl
      { from: 6, to: 20, order: 1 },
      { from: 20, to: 21, order: 1 },
      { from: 20, to: 22, order: 1 },
      { from: 20, to: 23, order: 1 },
    ],
  },

  // 5. REQUIRED DEMO: CuSO₄ — Copper(II) Sulfate Ionic Lattice (Cu²⁺ + tetrahedral SO₄²⁻)
  cuso4: {
    compoundId: 'cuso4',
    representation: 'ionic_lattice',
    geometrySummary: 'Ionic crystal unit: Cu²⁺ transition cations coordinated to tetrahedral SO₄²⁻ sulfate anions (S–O 1.48 Å)',
    unitCellNote: '2 Cu²⁺ · 2 SO₄²⁻ crystal coordination motif',
    source: 'ICSD Chalcocyanite (Anhydrous CuSO₄) / PubChem CID 24462',
    atoms: [
      { id: 'Cu1', atomicNumber: 29, symbol: 'Cu', x: -2.25, y: 0.0, z: 0.0, role: 'Cu²⁺ cation' },
      { id: 'Cu2', atomicNumber: 29, symbol: 'Cu', x: 2.25, y: 0.0, z: 0.0, role: 'Cu²⁺ cation' },
      // SO4 #1
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 0.0, y: 1.35, z: 0.0, role: 'Tetrahedral S(+6)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.18, y: 0.72, z: 0.62, role: 'Sulfate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.18, y: 0.72, z: -0.62, role: 'Sulfate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.48, z: 0.96, role: 'Sulfate O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.48, z: -0.96, role: 'Sulfate O' },
      // SO4 #2
      { id: 'S2', atomicNumber: 16, symbol: 'S', x: 0.0, y: -1.35, z: 0.0, role: 'Tetrahedral S(+6)' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: -1.18, y: -0.72, z: -0.62, role: 'Sulfate O' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 1.18, y: -0.72, z: 0.62, role: 'Sulfate O' },
      { id: 'O7', atomicNumber: 8, symbol: 'O', x: 0.0, y: -2.48, z: 0.96, role: 'Sulfate O' },
      { id: 'O8', atomicNumber: 8, symbol: 'O', x: 0.0, y: -2.48, z: -0.96, role: 'Sulfate O' },
    ],
    bonds: [
      { from: 2, to: 3, order: 1 },
      { from: 2, to: 4, order: 1 },
      { from: 2, to: 5, order: 2 },
      { from: 2, to: 6, order: 2 },
      { from: 7, to: 8, order: 1 },
      { from: 7, to: 9, order: 1 },
      { from: 7, to: 10, order: 2 },
      { from: 7, to: 11, order: 2 },
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 8, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 9, order: 'ionic' },
    ],
  },

  // 6. REQUIRED DEMO: AgNO₃ — Silver Nitrate Ionic Lattice (Ag⁺ + trigonal-planar NO₃⁻)
  agno3: {
    compoundId: 'agno3',
    representation: 'ionic_lattice',
    geometrySummary: 'Orthorhombic ionic lattice motif: Ag⁺ cations with trigonal-planar NO₃⁻ nitrate anions (120°, N–O 1.25 Å)',
    unitCellNote: '2 Ag⁺ · 2 NO₃⁻ crystal coordination motif',
    source: 'Crystallography Open Database (Pbca AgNO₃) / PubChem CID 24470',
    atoms: [
      { id: 'Ag1', atomicNumber: 47, symbol: 'Ag', x: -2.25, y: 0.0, z: 0.0, role: 'Ag⁺ cation' },
      { id: 'Ag2', atomicNumber: 47, symbol: 'Ag', x: 2.25, y: 0.0, z: 0.0, role: 'Ag⁺ cation' },
      // Nitrate #1
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: 0.0, y: 1.35, z: 0.0, role: 'Trigonal-planar N(+5)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.08, y: 0.72, z: 0.0, role: 'Nitrate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.08, y: 0.72, z: 0.0, role: 'Nitrate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.6, z: 0.0, role: 'Nitrate O' },
      // Nitrate #2
      { id: 'N2', atomicNumber: 7, symbol: 'N', x: 0.0, y: -1.35, z: 0.0, role: 'Trigonal-planar N(+5)' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -1.08, y: -0.72, z: 0.0, role: 'Nitrate O' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 1.08, y: -0.72, z: 0.0, role: 'Nitrate O' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 0.0, y: -2.6, z: 0.0, role: 'Nitrate O' },
    ],
    bonds: [
      { from: 2, to: 3, order: 1 },
      { from: 2, to: 4, order: 1 },
      { from: 2, to: 5, order: 2 },
      { from: 6, to: 7, order: 1 },
      { from: 6, to: 8, order: 1 },
      { from: 6, to: 9, order: 2 },
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 7, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 8, order: 'ionic' },
    ],
  },

  // 7. REQUIRED DEMO: KMnO₄ — Potassium Permanganate Ionic Lattice (K⁺ + tetrahedral MnO₄⁻)
  kmno4: {
    compoundId: 'kmno4',
    representation: 'ionic_lattice',
    geometrySummary: 'Orthorhombic ionic lattice motif: K⁺ cations with tetrahedral MnO₄⁻ permanganate anions (Mn–O 1.63 Å)',
    unitCellNote: '2 K⁺ · 2 MnO₄⁻ crystal coordination motif',
    source: 'Crystallography Open Database (Pnma KMnO₄) / PubChem CID 516875',
    atoms: [
      { id: 'K1', atomicNumber: 19, symbol: 'K', x: -2.45, y: 0.0, z: 0.0, role: 'K⁺ cation' },
      { id: 'K2', atomicNumber: 19, symbol: 'K', x: 2.45, y: 0.0, z: 0.0, role: 'K⁺ cation' },
      // MnO4- #1
      { id: 'Mn1', atomicNumber: 25, symbol: 'Mn', x: 0.0, y: 1.42, z: 0.0, role: 'Tetrahedral Mn(+7)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.32, y: 0.72, z: 0.65, role: 'Permanganate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.32, y: 0.72, z: -0.65, role: 'Permanganate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.65, z: 1.05, role: 'Permanganate O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.65, z: -1.05, role: 'Permanganate O' },
      // MnO4- #2
      { id: 'Mn2', atomicNumber: 25, symbol: 'Mn', x: 0.0, y: -1.42, z: 0.0, role: 'Tetrahedral Mn(+7)' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: -1.32, y: -0.72, z: -0.65, role: 'Permanganate O' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 1.32, y: -0.72, z: 0.65, role: 'Permanganate O' },
      { id: 'O7', atomicNumber: 8, symbol: 'O', x: 0.0, y: -2.65, z: 1.05, role: 'Permanganate O' },
      { id: 'O8', atomicNumber: 8, symbol: 'O', x: 0.0, y: -2.65, z: -1.05, role: 'Permanganate O' },
    ],
    bonds: [
      { from: 2, to: 3, order: 2 },
      { from: 2, to: 4, order: 2 },
      { from: 2, to: 5, order: 2 },
      { from: 2, to: 6, order: 1 },
      { from: 7, to: 8, order: 2 },
      { from: 7, to: 9, order: 2 },
      { from: 7, to: 10, order: 2 },
      { from: 7, to: 11, order: 1 },
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 8, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 9, order: 'ionic' },
    ],
  },

  // =========================================================================
  // EXPANDED 34 COMPOUNDS (Total 50 Verified 3D Structures)
  // =========================================================================

  c2h5oh: {
    compoundId: 'c2h5oh',
    representation: 'covalent',
    geometrySummary: 'Tetrahedral C–C–O backbone (109.5°), C–C 1.52 Å, C–O 1.43 Å, polar –OH hydroxyl group',
    source: 'NIST CCCBDB / PubChem CID 702',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -1.18, y: -0.22, z: 0.0, role: 'Methyl carbon (CH₃)' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 0.25, y: 0.28, z: 0.0, role: 'Methylene carbon (CH₂)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 1.15, y: -0.82, z: 0.0, role: 'Hydroxyl oxygen (–OH)' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -1.84, y: 0.65, z: 0.0, role: 'Methyl H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.39, y: -0.82, z: 0.89, role: 'Methyl H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -1.39, y: -0.82, z: -0.89, role: 'Methyl H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 0.45, y: 0.90, z: 0.89, role: 'Methylene H' },
      { id: 'H5', atomicNumber: 1, symbol: 'H', x: 0.45, y: 0.90, z: -0.89, role: 'Methylene H' },
      { id: 'H6', atomicNumber: 1, symbol: 'H', x: 2.04, y: -0.45, z: 0.0, role: 'Hydroxyl protic H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 0, to: 5, order: 1 },
      { from: 1, to: 6, order: 1 },
      { from: 1, to: 7, order: 1 },
      { from: 2, to: 8, order: 1 },
    ],
  },

  ch3cooh: {
    compoundId: 'ch3cooh',
    representation: 'covalent',
    geometrySummary: 'Trigonal-planar carboxyl carbon (sp²) bonded to tetrahedral methyl carbon (sp³)',
    source: 'NIST CCCBDB / PubChem CID 176',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -1.25, y: 0.05, z: 0.0, role: 'Methyl C (sp³)' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 0.24, y: 0.08, z: 0.0, role: 'Carboxyl C (sp²)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.92, y: 1.09, z: 0.0, role: 'Carbonyl (=O)' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.84, y: -1.14, z: 0.0, role: 'Hydroxyl (–OH)' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -1.62, y: 1.08, z: 0.0, role: 'Methyl H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.62, y: -0.46, z: 0.89, role: 'Methyl H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -1.62, y: -0.46, z: -0.89, role: 'Methyl H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 1.79, y: -0.99, z: 0.0, role: 'Acidic proton' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 2 },
      { from: 1, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 0, to: 5, order: 1 },
      { from: 0, to: 6, order: 1 },
      { from: 3, to: 7, order: 1 },
    ],
  },

  nahco3: {
    compoundId: 'nahco3',
    representation: 'ionic_lattice',
    geometrySummary: 'Ionic motif: Na⁺ cation coordinated with planar HCO₃⁻ bicarbonate anion',
    unitCellNote: 'Na⁺ · HCO₃⁻ ionic pair coordination motif',
    source: 'ICSD Nahcolite / PubChem CID 516892',
    atoms: [
      { id: 'Na1', atomicNumber: 11, symbol: 'Na', x: -2.15, y: 0.0, z: 0.0, role: 'Na⁺ cation' },
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.55, y: 0.0, z: 0.0, role: 'Trigonal-planar C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -0.15, y: 1.08, z: 0.0, role: 'Carbonate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -0.15, y: -1.08, z: 0.0, role: 'Carbonate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.90, y: 0.0, z: 0.0, role: 'Hydroxyl O' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 2.35, y: 0.86, z: 0.0, role: 'Bicarbonate H' },
    ],
    bonds: [
      { from: 1, to: 2, order: 2 },
      { from: 1, to: 3, order: 1 },
      { from: 1, to: 4, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
    ],
  },

  c12h22o11: {
    compoundId: 'c12h22o11',
    representation: 'covalent',
    geometrySummary: 'Disaccharide: α-D-glucopyranose (6-ring) linked via α,β-1,2-glycosidic oxygen to β-D-fructofuranose (5-ring)',
    source: 'CSD Sucrose / PubChem CID 5988',
    atoms: [
      // Glucose ring (0..5)
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -1.05, y: 0.25, z: 0.25, role: 'Anomeric C1 (Glc)' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -1.95, y: -0.92, z: 0.55, role: 'Pyranose C2' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: -3.38, y: -0.55, z: 0.20, role: 'Pyranose C3' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: -3.52, y: 0.85, z: -0.36, role: 'Pyranose C4' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: -2.52, y: 1.82, z: 0.24, role: 'Pyranose C5' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: -1.22, y: 1.46, z: -0.22, role: 'Pyranose ring O' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: -2.62, y: 3.24, z: -0.26, role: 'Exocyclic CH₂OH' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: -3.86, y: 3.76, z: 0.12, role: 'Hydroxyl O' },
      // Glycosidic bridge (8)
      { id: 'Og', atomicNumber: 8, symbol: 'O', x: 0.24, y: -0.15, z: -0.15, role: 'Glycosidic bridge O' },
      // Fructose 5-ring (9..13)
      { id: 'C7', atomicNumber: 6, symbol: 'C', x: 1.38, y: 0.35, z: 0.48, role: 'Fructose C2' },
      { id: 'C8', atomicNumber: 6, symbol: 'C', x: 2.52, y: -0.62, z: 0.22, role: 'Fructose C3' },
      { id: 'C9', atomicNumber: 6, symbol: 'C', x: 3.56, y: 0.25, z: -0.45, role: 'Fructose C4' },
      { id: 'C10', atomicNumber: 6, symbol: 'C', x: 2.86, y: 1.58, z: -0.62, role: 'Fructose C5' },
      { id: 'O7', atomicNumber: 8, symbol: 'O', x: 1.54, y: 1.56, z: -0.08, role: 'Furanose ring O' },
      { id: 'C11', atomicNumber: 6, symbol: 'C', x: 1.18, y: 0.56, z: 1.96, role: 'Fructose C1' },
      { id: 'C12', atomicNumber: 6, symbol: 'C', x: 3.55, y: 2.82, z: -0.10, role: 'Fructose C6' },
      // Key peripheral OH oxygens
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -1.85, y: -1.96, z: -0.38, role: 'Hydroxyl O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -4.25, y: -1.48, z: -0.38, role: 'Hydroxyl O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -4.82, y: 1.32, z: -0.22, role: 'Hydroxyl O' },
      { id: 'O8', atomicNumber: 8, symbol: 'O', x: 2.94, y: -1.25, z: 1.40, role: 'Hydroxyl O' },
      { id: 'O9', atomicNumber: 8, symbol: 'O', x: 4.78, y: 0.42, z: 0.22, role: 'Hydroxyl O' },
      { id: 'O10', atomicNumber: 8, symbol: 'O', x: 0.05, y: 1.32, z: 2.26, role: 'Hydroxyl O' },
      { id: 'O11', atomicNumber: 8, symbol: 'O', x: 2.82, y: 3.96, z: -0.42, role: 'Hydroxyl O' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 5, to: 0, order: 1 },
      { from: 4, to: 6, order: 1 },
      { from: 6, to: 7, order: 1 },
      { from: 0, to: 8, order: 1 },
      { from: 8, to: 9, order: 1 },
      { from: 9, to: 10, order: 1 },
      { from: 10, to: 11, order: 1 },
      { from: 11, to: 12, order: 1 },
      { from: 12, to: 13, order: 1 },
      { from: 13, to: 9, order: 1 },
      { from: 9, to: 14, order: 1 },
      { from: 12, to: 15, order: 1 },
      { from: 1, to: 16, order: 1 },
      { from: 2, to: 17, order: 1 },
      { from: 3, to: 18, order: 1 },
      { from: 10, to: 19, order: 1 },
      { from: 11, to: 20, order: 1 },
      { from: 14, to: 21, order: 1 },
      { from: 15, to: 22, order: 1 },
    ],
  },

  naclo: {
    compoundId: 'naclo',
    representation: 'ionic_lattice',
    geometrySummary: 'Ionic hypochlorite pair: Na⁺ cation electrostatically paired with covalent ClO⁻ anion (Cl–O 1.69 Å)',
    unitCellNote: '2 Na⁺ · 2 ClO⁻ ionic coordination motif',
    source: 'PubChem CID 23665760',
    atoms: [
      { id: 'Na1', atomicNumber: 11, symbol: 'Na', x: -1.85, y: 0.75, z: 0.0, role: 'Na⁺ cation' },
      { id: 'Na2', atomicNumber: 11, symbol: 'Na', x: 1.85, y: -0.75, z: 0.0, role: 'Na⁺ cation' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -0.25, y: 0.95, z: 0.85, role: 'Hypochlorite O⁻' },
      { id: 'Cl1', atomicNumber: 17, symbol: 'Cl', x: 1.25, y: 1.25, z: 0.85, role: 'Cl(+1) oxidizer' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.25, y: -0.95, z: -0.85, role: 'Hypochlorite O⁻' },
      { id: 'Cl2', atomicNumber: 17, symbol: 'Cl', x: -1.25, y: -1.25, z: -0.85, role: 'Cl(+1) oxidizer' },
    ],
    bonds: [
      { from: 2, to: 3, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 1, to: 2, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
    ],
  },

  h2o2: {
    compoundId: 'h2o2',
    representation: 'covalent',
    geometrySummary: 'Skewed open-book (C₂) peroxide geometry, O–O bond 1.47 Å, dihedral angle 111.5°',
    source: 'NIST CCCBDB / PubChem CID 784',
    atoms: [
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -0.73, y: 0.0, z: 0.0, role: 'Peroxide O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.73, y: 0.0, z: 0.0, role: 'Peroxide O' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -0.95, y: 0.92, z: 0.22, role: 'Hydrogen' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: 0.95, y: -0.28, z: 0.90, role: 'Hydrogen' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 1, to: 3, order: 1 },
    ],
  },

  ch3coch3: {
    compoundId: 'ch3coch3',
    representation: 'covalent',
    geometrySummary: 'Trigonal-planar C=O carbonyl center flanked by two sp³ methyl groups (C–C–C 116°)',
    source: 'NIST CCCBDB / PubChem CID 180',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.15, z: 0.0, role: 'Carbonyl sp² C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.37, z: 0.0, role: 'Carbonyl O (=O)' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -1.30, y: -0.62, z: 0.0, role: 'Methyl C' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: 1.30, y: -0.62, z: 0.0, role: 'Methyl C' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -2.14, y: 0.07, z: 0.0, role: 'Methyl H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.36, y: -1.25, z: 0.89, role: 'Methyl H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -1.36, y: -1.25, z: -0.89, role: 'Methyl H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 2.14, y: 0.07, z: 0.0, role: 'Methyl H' },
      { id: 'H5', atomicNumber: 1, symbol: 'H', x: 1.36, y: -1.25, z: 0.89, role: 'Methyl H' },
      { id: 'H6', atomicNumber: 1, symbol: 'H', x: 1.36, y: -1.25, z: -0.89, role: 'Methyl H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 2, to: 4, order: 1 },
      { from: 2, to: 5, order: 1 },
      { from: 2, to: 6, order: 1 },
      { from: 3, to: 7, order: 1 },
      { from: 3, to: 8, order: 1 },
      { from: 3, to: 9, order: 1 },
    ],
  },

  hno3: {
    compoundId: 'hno3',
    representation: 'covalent',
    geometrySummary: 'Planar trigonal nitrogen (sp²) with resonant N=O bonds (1.21 Å) and N–OH single bond (1.41 Å)',
    source: 'NIST CCCBDB / PubChem CID 944',
    atoms: [
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: 0.0, y: 0.0, z: 0.0, role: 'Planar N(+5)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.06, y: 0.62, z: 0.0, role: 'Terminal O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.06, y: 0.62, z: 0.0, role: 'Terminal O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: -1.40, z: 0.0, role: 'Hydroxyl O' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 0.92, y: -1.72, z: 0.0, role: 'Acidic proton' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 3, to: 4, order: 1 },
    ],
  },

  koh: {
    compoundId: 'koh',
    representation: 'ionic_lattice',
    geometrySummary: 'Ionic alkali hydroxide motif: K⁺ cations coordinated to covalent OH⁻ anions',
    unitCellNote: '2 K⁺ · 2 OH⁻ crystal unit motif',
    source: 'ICSD KOH / PubChem CID 14797',
    atoms: [
      { id: 'K1', atomicNumber: 19, symbol: 'K', x: -1.75, y: 0.80, z: 0.0, role: 'K⁺ cation' },
      { id: 'K2', atomicNumber: 19, symbol: 'K', x: 1.75, y: -0.80, z: 0.0, role: 'K⁺ cation' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.92, z: 1.25, role: 'OH⁻ oxygen' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 0.0, y: 1.72, z: 1.82, role: 'OH⁻ proton' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.0, y: -0.92, z: -1.25, role: 'OH⁻ oxygen' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: 0.0, y: -1.72, z: -1.82, role: 'OH⁻ proton' },
    ],
    bonds: [
      { from: 2, to: 3, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 1, to: 2, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
    ],
  },

  caoh2: {
    compoundId: 'caoh2',
    representation: 'ionic_lattice',
    geometrySummary: 'Portlandite layered ionic motif: Ca²⁺ coordinated between two OH⁻ hydroxide anions',
    unitCellNote: 'Ca²⁺ · 2 OH⁻ coordination motif',
    source: 'COD Portlandite / PubChem CID 6093208',
    atoms: [
      { id: 'Ca1', atomicNumber: 20, symbol: 'Ca', x: 0.0, y: 0.0, z: 0.0, role: 'Ca²⁺ cation' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.95, y: 0.25, z: 0.0, role: 'OH⁻ oxygen' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -2.88, y: 0.52, z: 0.0, role: 'OH⁻ proton' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.95, y: -0.25, z: 0.0, role: 'OH⁻ oxygen' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: 2.88, y: -0.52, z: 0.0, role: 'OH⁻ proton' },
    ],
    bonds: [
      { from: 1, to: 2, order: 1 },
      { from: 3, to: 4, order: 1 },
      { from: 0, to: 1, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
    ],
  },

  h3po4: {
    compoundId: 'h3po4',
    representation: 'covalent',
    geometrySummary: 'Tetrahedral phosphorus(+5) center with one P=O double bond (1.52 Å) and three P–OH groups',
    source: 'PubChem CID 1004',
    atoms: [
      { id: 'P1', atomicNumber: 15, symbol: 'P', x: 0.0, y: 0.0, z: 0.0, role: 'Tetrahedral P(+5)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.52, z: 0.0, role: 'Phosphoryl (=O)' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.44, y: -0.52, z: 0.0, role: 'Hydroxyl O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -0.72, y: -0.52, z: 1.25, role: 'Hydroxyl O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -0.72, y: -0.52, z: -1.25, role: 'Hydroxyl O' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 2.08, y: 0.20, z: 0.0, role: 'Acidic H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.05, y: 0.20, z: 1.82, role: 'Acidic H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -1.05, y: 0.20, z: -1.82, role: 'Acidic H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 2, to: 5, order: 1 },
      { from: 3, to: 6, order: 1 },
      { from: 4, to: 7, order: 1 },
    ],
  },

  o2: {
    compoundId: 'o2',
    representation: 'covalent',
    geometrySummary: 'Linear diatomic double bond (D∞h), O=O bond length 1.21 Å (paramagnetic triplet ground state)',
    source: 'NIST CCCBDB / PubChem CID 977',
    atoms: [
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -0.605, y: 0.0, z: 0.0, role: 'Oxygen atom' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.605, y: 0.0, z: 0.0, role: 'Oxygen atom' },
    ],
    bonds: [{ from: 0, to: 1, order: 2 }],
  },

  n2: {
    compoundId: 'n2',
    representation: 'covalent',
    geometrySummary: 'Linear diatomic triple bond (D∞h), N≡N bond length 1.10 Å (945 kJ/mol bond energy)',
    source: 'NIST CCCBDB / PubChem CID 947',
    atoms: [
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: -0.55, y: 0.0, z: 0.0, role: 'Nitrogen atom' },
      { id: 'N2', atomicNumber: 7, symbol: 'N', x: 0.55, y: 0.0, z: 0.0, role: 'Nitrogen atom' },
    ],
    bonds: [{ from: 0, to: 1, order: 3 }],
  },

  c3h8: {
    compoundId: 'c3h8',
    representation: 'covalent',
    geometrySummary: 'Zig-zag sp³ alkane chain (C–C–C angle 112.4°, C–C 1.53 Å, C–H 1.09 Å)',
    source: 'NIST CCCBDB / PubChem CID 6334',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -1.27, y: -0.42, z: 0.0, role: 'Terminal methyl C' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.44, z: 0.0, role: 'Central methylene C' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: 1.27, y: -0.42, z: 0.0, role: 'Terminal methyl C' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -2.16, y: 0.21, z: 0.0, role: 'Hydrogen' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.32, y: -1.06, z: 0.89, role: 'Hydrogen' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -1.32, y: -1.06, z: -0.89, role: 'Hydrogen' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 0.0, y: 1.08, z: 0.89, role: 'Hydrogen' },
      { id: 'H5', atomicNumber: 1, symbol: 'H', x: 0.0, y: 1.08, z: -0.89, role: 'Hydrogen' },
      { id: 'H6', atomicNumber: 1, symbol: 'H', x: 2.16, y: 0.21, z: 0.0, role: 'Hydrogen' },
      { id: 'H7', atomicNumber: 1, symbol: 'H', x: 1.32, y: -1.06, z: 0.89, role: 'Hydrogen' },
      { id: 'H8', atomicNumber: 1, symbol: 'H', x: 1.32, y: -1.06, z: -0.89, role: 'Hydrogen' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 0, to: 5, order: 1 },
      { from: 1, to: 6, order: 1 },
      { from: 1, to: 7, order: 1 },
      { from: 2, to: 8, order: 1 },
      { from: 2, to: 9, order: 1 },
      { from: 2, to: 10, order: 1 },
    ],
  },

  so2: {
    compoundId: 'so2',
    representation: 'covalent',
    geometrySummary: 'Bent (C₂v), O=S=O angle 119.3°, S=O bond 1.43 Å with one lone pair on S',
    source: 'NIST CCCBDB / PubChem CID 1119',
    atoms: [
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 0.0, y: 0.42, z: 0.0, role: 'Central S(+4)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.24, y: -0.30, z: 0.0, role: 'Terminal O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.24, y: -0.30, z: 0.0, role: 'Terminal O' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 2 },
    ],
  },

  no2: {
    compoundId: 'no2',
    representation: 'covalent',
    geometrySummary: 'Bent radical (C₂v), O–N–O angle 134.1°, N–O bond 1.19 Å (1 unpaired electron on N)',
    source: 'NIST CCCBDB / PubChem CID 3032552',
    atoms: [
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: 0.0, y: 0.34, z: 0.0, role: 'Radical N(+4)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.10, y: -0.14, z: 0.0, role: 'Resonant O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.10, y: -0.14, z: 0.0, role: 'Resonant O' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
    ],
  },

  o3: {
    compoundId: 'o3',
    representation: 'covalent',
    geometrySummary: 'Bent resonance triatomic (C₂v), O–O–O angle 116.8°, O–O bond 1.28 Å',
    source: 'NIST CCCBDB / PubChem CID 24823',
    atoms: [
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.42, z: 0.0, role: 'Central sp² O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -1.09, y: -0.25, z: 0.0, role: 'Terminal resonant O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.09, y: -0.25, z: 0.0, role: 'Terminal resonant O' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
    ],
  },

  he: {
    compoundId: 'he',
    representation: 'covalent',
    geometrySummary: 'Monatomic noble gas (closed 1s² spherical electron shell; zero covalent bonds)',
    source: 'NIST Atomic Data / PubChem CID 23987',
    atoms: [
      { id: 'He1', atomicNumber: 2, symbol: 'He', x: 0.0, y: 0.0, z: 0.0, role: 'Monatomic 1s² noble gas' },
    ],
    bonds: [],
  },

  co: {
    compoundId: 'co',
    representation: 'covalent',
    geometrySummary: 'Linear diatomic triple bond (C∞v), C≡O bond length 1.13 Å (strongest neutral diatomic bond)',
    source: 'NIST CCCBDB / PubChem CID 281',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -0.565, y: 0.0, z: 0.0, role: 'Carbon (δ⁻)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.565, y: 0.0, z: 0.0, role: 'Oxygen (δ⁺)' },
    ],
    bonds: [{ from: 0, to: 1, order: 3 }],
  },

  al2o3: {
    compoundId: 'al2o3',
    representation: 'ionic_lattice',
    geometrySummary: 'Corundum (α-Al₂O₃) trigonal lattice motif: Al³⁺ ions bridged by three O²⁻ anions',
    unitCellNote: '2 Al³⁺ · 3 O²⁻ corundum coordination cluster',
    source: 'COD Corundum (R3̄c) / PubChem CID 9989226',
    atoms: [
      { id: 'Al1', atomicNumber: 13, symbol: 'Al', x: -1.45, y: 0.0, z: 0.0, role: 'Al³⁺ cation' },
      { id: 'Al2', atomicNumber: 13, symbol: 'Al', x: 1.45, y: 0.0, z: 0.0, role: 'Al³⁺ cation' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.25, z: 0.0, role: 'Bridging O²⁻' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.0, y: -0.62, z: 1.08, role: 'Bridging O²⁻' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: -0.62, z: -1.08, role: 'Bridging O²⁻' },
    ],
    bonds: [
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 1, to: 2, order: 'ionic' },
      { from: 1, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
    ],
  },

  tio2: {
    compoundId: 'tio2',
    representation: 'covalent_network',
    geometrySummary: 'Rutile (P4₂/mnm) network motif: octahedral Ti(+4) coordinated to six bridging oxygens',
    unitCellNote: 'Central TiO₆ octahedral rutile coordination motif',
    source: 'COD Rutile TiO₂ / PubChem CID 26042',
    atoms: [
      { id: 'Ti1', atomicNumber: 22, symbol: 'Ti', x: 0.0, y: 0.0, z: 0.0, role: 'Octahedral Ti(+4)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 1.95, y: 0.0, z: 0.0, role: 'Bridging O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -1.95, y: 0.0, z: 0.0, role: 'Bridging O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.95, z: 0.0, role: 'Bridging O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 0.0, y: -1.95, z: 0.0, role: 'Bridging O' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.0, z: 1.95, role: 'Axial O' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.0, z: -1.95, role: 'Axial O' },
    ],
    bonds: [
      { from: 0, to: 1, order: 'network' },
      { from: 0, to: 2, order: 'network' },
      { from: 0, to: 3, order: 'network' },
      { from: 0, to: 4, order: 'network' },
      { from: 0, to: 5, order: 'network' },
      { from: 0, to: 6, order: 'network' },
    ],
  },

  caso4: {
    compoundId: 'caso4',
    representation: 'ionic_lattice',
    geometrySummary: 'Anhydrite ionic motif: Ca²⁺ cations coordinated with tetrahedral SO₄²⁻ sulfate anions',
    unitCellNote: '2 Ca²⁺ · 2 SO₄²⁻ ionic coordination motif',
    source: 'COD Anhydrite / PubChem CID 24497',
    atoms: [
      { id: 'Ca1', atomicNumber: 20, symbol: 'Ca', x: -2.4, y: 0.0, z: 0.0, role: 'Ca²⁺ cation' },
      { id: 'Ca2', atomicNumber: 20, symbol: 'Ca', x: 2.4, y: 0.0, z: 0.0, role: 'Ca²⁺ cation' },
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 0.0, y: 1.35, z: 0.0, role: 'Tetrahedral S(+6)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.2, y: 0.65, z: 0.6, role: 'Sulfate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.2, y: 0.65, z: -0.6, role: 'Sulfate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.48, z: 0.96, role: 'Sulfate O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.48, z: -0.96, role: 'Sulfate O' },
    ],
    bonds: [
      { from: 2, to: 3, order: 1 },
      { from: 2, to: 4, order: 1 },
      { from: 2, to: 5, order: 2 },
      { from: 2, to: 6, order: 2 },
      { from: 0, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
    ],
  },

  mgso4: {
    compoundId: 'mgso4',
    representation: 'ionic_lattice',
    geometrySummary: 'Ionic sulfate crystal motif: Mg²⁺ cation coordinated with tetrahedral SO₄²⁻ anion',
    unitCellNote: 'Mg²⁺ · SO₄²⁻ ionic coordination motif',
    source: 'ICSD MgSO₄ / PubChem CID 24083',
    atoms: [
      { id: 'Mg1', atomicNumber: 12, symbol: 'Mg', x: -2.2, y: 0.0, z: 0.0, role: 'Mg²⁺ cation' },
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 0.65, y: 0.0, z: 0.0, role: 'Tetrahedral S(+6)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -0.45, y: 0.96, z: 0.48, role: 'Sulfate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -0.45, y: -0.96, z: -0.48, role: 'Sulfate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.72, y: 0.68, z: -0.82, role: 'Sulfate O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 1.72, y: -0.68, z: 0.82, role: 'Sulfate O' },
    ],
    bonds: [
      { from: 1, to: 2, order: 1 },
      { from: 1, to: 3, order: 1 },
      { from: 1, to: 4, order: 2 },
      { from: 1, to: 5, order: 2 },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
    ],
  },

  na2co3: {
    compoundId: 'na2co3',
    representation: 'ionic_lattice',
    geometrySummary: 'Ionic carbonate salt: two Na⁺ cations balanced by a trigonal-planar CO₃²⁻ carbonate anion',
    unitCellNote: '2 Na⁺ · CO₃²⁻ ionic coordination motif',
    source: 'ICSD Natrite / PubChem CID 10340',
    atoms: [
      { id: 'Na1', atomicNumber: 11, symbol: 'Na', x: -2.35, y: 0.72, z: 0.0, role: 'Na⁺ cation' },
      { id: 'Na2', atomicNumber: 11, symbol: 'Na', x: 2.35, y: 0.72, z: 0.0, role: 'Na⁺ cation' },
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.0, y: -0.25, z: 0.0, role: 'Trigonal-planar C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.12, y: 0.38, z: 0.0, role: 'Carbonate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.12, y: 0.38, z: 0.0, role: 'Carbonate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: -1.53, z: 0.0, role: 'Carbonate O' },
    ],
    bonds: [
      { from: 2, to: 3, order: 1 },
      { from: 2, to: 4, order: 1 },
      { from: 2, to: 5, order: 2 },
      { from: 0, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
    ],
  },

  nh4no3: {
    compoundId: 'nh4no3',
    representation: 'ionic_lattice',
    geometrySummary: 'Ionic fertilizer motif: tetrahedral NH₄⁺ ammonium cation paired with trigonal-planar NO₃⁻ nitrate anion',
    unitCellNote: 'NH₄⁺ · NO₃⁻ ion pair motif',
    source: 'ICSD NH₄NO₃ / PubChem CID 22985',
    atoms: [
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: -1.75, y: 0.0, z: 0.0, role: 'Tetrahedral NH₄⁺ N' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -1.15, y: 0.62, z: 0.62, role: 'Ammonium H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.15, y: -0.62, z: -0.62, role: 'Ammonium H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -2.35, y: 0.62, z: -0.62, role: 'Ammonium H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: -2.35, y: -0.62, z: 0.62, role: 'Ammonium H' },
      { id: 'N2', atomicNumber: 7, symbol: 'N', x: 1.65, y: 0.0, z: 0.0, role: 'Planar NO₃⁻ N(+5)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.56, y: 0.62, z: 0.0, role: 'Nitrate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.56, y: -0.62, z: 0.0, role: 'Nitrate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 2.90, y: 0.0, z: 0.0, role: 'Nitrate O' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 5, to: 6, order: 1 },
      { from: 5, to: 7, order: 1 },
      { from: 5, to: 8, order: 2 },
      { from: 0, to: 6, order: 'ionic' },
      { from: 0, to: 7, order: 'ionic' },
    ],
  },

  c9h8o4: {
    compoundId: 'c9h8o4',
    representation: 'covalent',
    geometrySummary: 'Ortho-substituted aromatic benzene ring bearing carboxylic acid (–COOH) and acetoxy ester (–OCOCH₃)',
    source: 'CSD Aspirin / PubChem CID 2244',
    atoms: [
      // Benzene ring (0..5)
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -0.70, y: 0.62, z: 0.0, role: 'Aromatic C1' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 0.70, y: 0.62, z: 0.0, role: 'Aromatic C2' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: 1.40, y: -0.59, z: 0.0, role: 'Aromatic C3' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: 0.70, y: -1.80, z: 0.0, role: 'Aromatic C4' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: -0.70, y: -1.80, z: 0.0, role: 'Aromatic C5' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: -1.40, y: -0.59, z: 0.0, role: 'Aromatic C6' },
      // Carboxyl group on C1 (6..9)
      { id: 'C7', atomicNumber: 6, symbol: 'C', x: -1.48, y: 1.88, z: 0.0, role: 'Carboxyl C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -2.68, y: 1.92, z: 0.0, role: 'Carbonyl O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -0.74, y: 3.02, z: 0.0, role: 'Hydroxyl O' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -1.32, y: 3.80, z: 0.0, role: 'Acidic proton' },
      // Acetoxy ester on C2 (10..13)
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.42, y: 1.82, z: 0.0, role: 'Ester O' },
      { id: 'C8', atomicNumber: 6, symbol: 'C', x: 2.66, y: 1.94, z: 0.56, role: 'Acetyl carbonyl C' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 3.22, y: 0.98, z: 1.06, role: 'Acetyl =O' },
      { id: 'C9', atomicNumber: 6, symbol: 'C', x: 3.26, y: 3.30, z: 0.48, role: 'Acetyl methyl C' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 2 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 2 },
      { from: 5, to: 0, order: 1 },
      { from: 0, to: 6, order: 1 },
      { from: 6, to: 7, order: 2 },
      { from: 6, to: 8, order: 1 },
      { from: 8, to: 9, order: 1 },
      { from: 1, to: 10, order: 1 },
      { from: 10, to: 11, order: 1 },
      { from: 11, to: 12, order: 2 },
      { from: 11, to: 13, order: 1 },
    ],
  },

  c6h8o7: {
    compoundId: 'c6h8o7',
    representation: 'covalent',
    geometrySummary: 'Symmetrical tricarboxylic hydroxy acid: central sp³ carbon bonded to –OH, –COOH, and two –CH₂COOH arms',
    source: 'PubChem CID 311',
    atoms: [
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.0, z: 0.0, role: 'Central sp³ C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: -1.18, z: 0.78, role: 'Central –OH' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: 0.0, y: 1.32, z: -0.78, role: 'Central carboxyl C' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.0, y: 2.38, z: -0.18, role: 'Carbonyl O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.24, z: -2.14, role: 'Hydroxyl O' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -1.28, y: -0.05, z: -0.86, role: 'Left CH₂' },
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -2.56, y: -0.08, z: -0.04, role: 'Left carboxyl C' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -2.66, y: -0.08, z: 1.18, role: 'Carbonyl O' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: -3.66, y: -0.12, z: -0.82, role: 'Hydroxyl O' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: 1.28, y: -0.05, z: -0.86, role: 'Right CH₂' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: 2.56, y: -0.08, z: -0.04, role: 'Right carboxyl C' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 2.66, y: -0.08, z: 1.18, role: 'Carbonyl O' },
      { id: 'O7', atomicNumber: 8, symbol: 'O', x: 3.66, y: -0.12, z: -0.82, role: 'Hydroxyl O' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 2, to: 3, order: 2 },
      { from: 2, to: 4, order: 1 },
      { from: 0, to: 5, order: 1 },
      { from: 5, to: 6, order: 1 },
      { from: 6, to: 7, order: 2 },
      { from: 6, to: 8, order: 1 },
      { from: 0, to: 9, order: 1 },
      { from: 9, to: 10, order: 1 },
      { from: 10, to: 11, order: 2 },
      { from: 10, to: 12, order: 1 },
    ],
  },

  c6h6: {
    compoundId: 'c6h6',
    representation: 'covalent',
    geometrySummary: 'Planar regular hexagon (D₆h), aromatic C–C bonds 1.39 Å, all internal angles 120.0°',
    source: 'NIST CCCBDB / PubChem CID 241',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 1.39, y: 0.0, z: 0.0, role: 'Aromatic sp² C' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 0.695, y: 1.204, z: 0.0, role: 'Aromatic sp² C' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: -0.695, y: 1.204, z: 0.0, role: 'Aromatic sp² C' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: -1.39, y: 0.0, z: 0.0, role: 'Aromatic sp² C' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: -0.695, y: -1.204, z: 0.0, role: 'Aromatic sp² C' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: 0.695, y: -1.204, z: 0.0, role: 'Aromatic sp² C' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: 2.48, y: 0.0, z: 0.0, role: 'Aromatic H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: 1.24, y: 2.148, z: 0.0, role: 'Aromatic H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -1.24, y: 2.148, z: 0.0, role: 'Aromatic H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: -2.48, y: 0.0, z: 0.0, role: 'Aromatic H' },
      { id: 'H5', atomicNumber: 1, symbol: 'H', x: -1.24, y: -2.148, z: 0.0, role: 'Aromatic H' },
      { id: 'H6', atomicNumber: 1, symbol: 'H', x: 1.24, y: -2.148, z: 0.0, role: 'Aromatic H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 2 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 2 },
      { from: 5, to: 0, order: 1 },
      { from: 0, to: 6, order: 1 },
      { from: 1, to: 7, order: 1 },
      { from: 2, to: 8, order: 1 },
      { from: 3, to: 9, order: 1 },
      { from: 4, to: 10, order: 1 },
      { from: 5, to: 11, order: 1 },
    ],
  },

  ch3oh: {
    compoundId: 'ch3oh',
    representation: 'covalent',
    geometrySummary: 'Tetrahedral methyl group bonded to bent hydroxyl oxygen (C–O 1.42 Å, C–O–H 108.5°)',
    source: 'NIST CCCBDB / PubChem CID 887',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -0.68, y: 0.0, z: 0.0, role: 'Methyl sp³ C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.74, y: 0.0, z: 0.0, role: 'Hydroxyl O' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -1.04, y: 1.03, z: 0.0, role: 'Methyl H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.04, y: -0.51, z: 0.89, role: 'Methyl H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -1.04, y: -0.51, z: -0.89, role: 'Methyl H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 1.06, y: 0.90, z: 0.0, role: 'Hydroxyl protic H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 1, to: 5, order: 1 },
    ],
  },

  c3h8o3: {
    compoundId: 'c3h8o3',
    representation: 'covalent',
    geometrySummary: 'Three-carbon sp³ polyol backbone with three polar hydroxyl (–OH) groups enabling dense H-bonding',
    source: 'PubChem CID 753',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -1.28, y: -0.32, z: 0.0, role: 'Primary alcohol C1' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.50, z: 0.0, role: 'Secondary alcohol C2' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: 1.28, y: -0.32, z: 0.0, role: 'Primary alcohol C3' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -2.38, y: 0.54, z: 0.25, role: 'Hydroxyl O1' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.48, z: 1.02, role: 'Hydroxyl O2' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 2.38, y: 0.54, z: -0.25, role: 'Hydroxyl O3' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -3.16, y: 0.02, z: 0.42, role: 'Protic H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: 0.82, y: 1.98, z: 1.08, role: 'Protic H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: 3.16, y: 0.02, z: -0.42, role: 'Protic H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 1, to: 4, order: 1 },
      { from: 2, to: 5, order: 1 },
      { from: 3, to: 6, order: 1 },
      { from: 4, to: 7, order: 1 },
      { from: 5, to: 8, order: 1 },
    ],
  },

  conh22: {
    compoundId: 'conh22',
    representation: 'covalent',
    geometrySummary: 'Planar diamide (C₂v): carbonyl C=O (1.26 Å) flanked by two resonance-stabilized –NH₂ groups',
    source: 'NIST CCCBDB / PubChem CID 1176',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.15, z: 0.0, role: 'Carbonyl sp² C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: 1.41, z: 0.0, role: 'Carbonyl O' },
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: -1.16, y: -0.56, z: 0.0, role: 'Amide N' },
      { id: 'N2', atomicNumber: 7, symbol: 'N', x: 1.16, y: -0.56, z: 0.0, role: 'Amide N' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -1.18, y: -1.56, z: 0.0, role: 'Amide H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -2.04, y: -0.08, z: 0.0, role: 'Amide H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: 1.18, y: -1.56, z: 0.0, role: 'Amide H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 2.04, y: -0.08, z: 0.0, role: 'Amide H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 2, to: 4, order: 1 },
      { from: 2, to: 5, order: 1 },
      { from: 3, to: 6, order: 1 },
      { from: 3, to: 7, order: 1 },
    ],
  },

  c2h4: {
    compoundId: 'c2h4',
    representation: 'covalent',
    geometrySummary: 'Planar alkene (D₂h), C=C double bond 1.34 Å, H–C–H angle 117.4°',
    source: 'NIST CCCBDB / PubChem CID 6325',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -0.67, y: 0.0, z: 0.0, role: 'sp² Alkene C' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: 0.67, y: 0.0, z: 0.0, role: 'sp² Alkene C' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -1.24, y: 0.93, z: 0.0, role: 'Vinyl H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -1.24, y: -0.93, z: 0.0, role: 'Vinyl H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: 1.24, y: 0.93, z: 0.0, role: 'Vinyl H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 1.24, y: -0.93, z: 0.0, role: 'Vinyl H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 1, to: 4, order: 1 },
      { from: 1, to: 5, order: 1 },
    ],
  },

  c8h18: {
    compoundId: 'c8h18',
    representation: 'covalent',
    geometrySummary: 'All-trans linear 8-carbon sp³ alkane zig-zag backbone (C–C 1.53 Å, nonpolar hydrocarbon)',
    source: 'PubChem CID 356 (n-Octane)',
    atoms: [
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -4.41, y: -0.44, z: 0.0, role: 'Methyl C1' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -3.15, y: 0.44, z: 0.0, role: 'Methylene C2' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: -1.89, y: -0.44, z: 0.0, role: 'Methylene C3' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: -0.63, y: 0.44, z: 0.0, role: 'Methylene C4' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: 0.63, y: -0.44, z: 0.0, role: 'Methylene C5' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: 1.89, y: 0.44, z: 0.0, role: 'Methylene C6' },
      { id: 'C7', atomicNumber: 6, symbol: 'C', x: 3.15, y: -0.44, z: 0.0, role: 'Methylene C7' },
      { id: 'C8', atomicNumber: 6, symbol: 'C', x: 4.41, y: 0.44, z: 0.0, role: 'Methyl C8' },
      { id: 'H1', atomicNumber: 1, symbol: 'H', x: -5.29, y: 0.19, z: 0.0, role: 'Terminal H' },
      { id: 'H2', atomicNumber: 1, symbol: 'H', x: -4.46, y: -1.07, z: 0.89, role: 'Terminal H' },
      { id: 'H3', atomicNumber: 1, symbol: 'H', x: -4.46, y: -1.07, z: -0.89, role: 'Terminal H' },
      { id: 'H4', atomicNumber: 1, symbol: 'H', x: 5.29, y: -0.19, z: 0.0, role: 'Terminal H' },
      { id: 'H5', atomicNumber: 1, symbol: 'H', x: 4.46, y: 1.07, z: 0.89, role: 'Terminal H' },
      { id: 'H6', atomicNumber: 1, symbol: 'H', x: 4.46, y: 1.07, z: -0.89, role: 'Terminal H' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 5, to: 6, order: 1 },
      { from: 6, to: 7, order: 1 },
      { from: 0, to: 8, order: 1 },
      { from: 0, to: 9, order: 1 },
      { from: 0, to: 10, order: 1 },
      { from: 7, to: 11, order: 1 },
      { from: 7, to: 12, order: 1 },
      { from: 7, to: 13, order: 1 },
    ],
  },

  c6h8o6: {
    compoundId: 'c6h8o6',
    representation: 'covalent',
    geometrySummary: 'Five-membered enediol lactone ring bearing a dihydroxy-ethyl side chain (water-soluble antioxidant)',
    source: 'CSD L-Ascorbic Acid / PubChem CID 54670067',
    atoms: [
      // 5-membered lactone ring (0..4)
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -1.15, y: 0.85, z: 0.0, role: 'Lactone carbonyl C1' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -1.48, y: -0.52, z: 0.0, role: 'Enediol C2' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: -0.32, y: -1.24, z: 0.0, role: 'Enediol C3' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: 0.78, y: -0.22, z: 0.0, role: 'Chiral ring C4' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.16, y: 1.06, z: 0.0, role: 'Lactone ring O' },
      // Ring oxygens (5..7)
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -1.94, y: 1.78, z: 0.0, role: 'Carbonyl =O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -2.76, y: -0.98, z: 0.0, role: 'Enediol –OH' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -0.18, y: -2.58, z: 0.0, role: 'Enediol –OH' },
      // Side chain C5-C6 with two OH (8..11)
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: 2.18, y: -0.42, z: 0.56, role: 'Chiral side-chain C5' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 2.24, y: -1.52, z: 1.44, role: 'Hydroxyl O' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: 3.22, y: -0.56, z: -0.54, role: 'Terminal CH₂OH' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 4.48, y: -0.84, z: 0.04, role: 'Terminal –OH' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 2 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 0, order: 1 },
      { from: 0, to: 5, order: 2 },
      { from: 1, to: 6, order: 1 },
      { from: 2, to: 7, order: 1 },
      { from: 3, to: 8, order: 1 },
      { from: 8, to: 9, order: 1 },
      { from: 8, to: 10, order: 1 },
      { from: 10, to: 11, order: 1 },
    ],
  },

  // =========================================================================
  // 25 NEW COLORFUL SALTS, PIGMENTS, HALOGENS, INDICATORS & INDUSTRIAL SOLIDS
  // =========================================================================
  k2cr2o7: {
    compoundId: 'k2cr2o7',
    representation: 'ionic_lattice',
    geometrySummary: 'Two corner-sharing tetrahedral CrO₄ units linked via a bent Cr–O–Cr bridge (126°) with K⁺ counterions',
    unitCellNote: 'Ionic dichromate salt K₂Cr₂O₇ showing the characteristic O₃Cr–O–CrO₃²⁻ anion.',
    source: 'CSD Potassium Dichromate / PubChem CID 24502',
    atoms: [
      { id: 'Ob', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.72, z: 0.0, role: 'Bridging oxo O' },
      { id: 'Cr1', atomicNumber: 24, symbol: 'Cr', x: -1.56, y: -0.05, z: 0.0, role: 'Cr(VI) tetrahedral center' },
      { id: 'Cr2', atomicNumber: 24, symbol: 'Cr', x: 1.56, y: -0.05, z: 0.0, role: 'Cr(VI) tetrahedral center' },
      // Terminal O on Cr1 (dist = 1.62 Å)
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -2.42, y: 0.92, z: 0.98, role: 'Terminal Cr=O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -2.42, y: 0.92, z: -0.98, role: 'Terminal Cr=O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -1.62, y: -1.66, z: 0.0, role: 'Terminal Cr–O⁻' },
      // Terminal O on Cr2 (dist = 1.62 Å)
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 2.42, y: 0.92, z: 0.98, role: 'Terminal Cr=O' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 2.42, y: 0.92, z: -0.98, role: 'Terminal Cr=O' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 1.62, y: -1.66, z: 0.0, role: 'Terminal Cr–O⁻' },
      // Two K+ counterions (dist to O ≈ 2.58 Å)
      { id: 'K1', atomicNumber: 19, symbol: 'K', x: -3.55, y: -1.35, z: 0.0, role: 'K⁺ counterion' },
      { id: 'K2', atomicNumber: 19, symbol: 'K', x: 3.55, y: -1.35, z: 0.0, role: 'K⁺ counterion' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 1, to: 3, order: 2 },
      { from: 1, to: 4, order: 2 },
      { from: 1, to: 5, order: 1 },
      { from: 2, to: 6, order: 2 },
      { from: 2, to: 7, order: 2 },
      { from: 2, to: 8, order: 1 },
      { from: 9, to: 5, order: 'ionic' },
      { from: 10, to: 8, order: 'ionic' },
    ],
  },

  k2cro4: {
    compoundId: 'k2cro4',
    representation: 'ionic_lattice',
    geometrySummary: 'Symmetrical tetrahedral CrO₄²⁻ anion (Cr–O 1.65 Å) balanced by two K⁺ cations',
    unitCellNote: 'Orthombic β-K₂CrO₄ formula motif with tetrahedral chromate(VI) ion.',
    source: 'CSD Potassium Chromate / PubChem CID 24597',
    atoms: [
      { id: 'Cr1', atomicNumber: 24, symbol: 'Cr', x: 0.0, y: 0.0, z: 0.0, role: 'Cr(VI) tetrahedral center' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.95, y: 0.95, z: 0.95, role: 'Chromate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.95, y: -0.95, z: -0.95, role: 'Chromate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -0.95, y: 0.95, z: -0.95, role: 'Chromate O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -0.95, y: -0.95, z: 0.95, role: 'Chromate O' },
      { id: 'K1', atomicNumber: 19, symbol: 'K', x: 2.65, y: 0.0, z: 0.0, role: 'K⁺ counterion' },
      { id: 'K2', atomicNumber: 19, symbol: 'K', x: -2.65, y: 0.0, z: 0.0, role: 'K⁺ counterion' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 2 },
      { from: 0, to: 4, order: 1 },
      { from: 5, to: 1, order: 'ionic' },
      { from: 5, to: 2, order: 'ionic' },
      { from: 6, to: 3, order: 'ionic' },
      { from: 6, to: 4, order: 'ionic' },
    ],
  },

  fecl3: {
    compoundId: 'fecl3',
    representation: 'covalent',
    geometrySummary: 'Chloride-bridged Fe₂Cl₆ dimer with two tetrahedral Fe(III) centers (Fe–Cl 2.13–2.28 Å)',
    source: 'ICSD Iron(III) Chloride / PubChem CID 24380',
    atoms: [
      { id: 'Fe1', atomicNumber: 26, symbol: 'Fe', x: -1.62, y: 0.0, z: 0.0, role: 'Fe(III) Lewis acid center' },
      { id: 'Fe2', atomicNumber: 26, symbol: 'Fe', x: 1.62, y: 0.0, z: 0.0, role: 'Fe(III) Lewis acid center' },
      { id: 'Clb1', atomicNumber: 17, symbol: 'Cl', x: 0.0, y: 1.56, z: 0.0, role: 'Bridging μ-Cl' },
      { id: 'Clb2', atomicNumber: 17, symbol: 'Cl', x: 0.0, y: -1.56, z: 0.0, role: 'Bridging μ-Cl' },
      { id: 'Cl1', atomicNumber: 17, symbol: 'Cl', x: -2.92, y: 0.0, z: 1.66, role: 'Terminal Cl' },
      { id: 'Cl2', atomicNumber: 17, symbol: 'Cl', x: -2.92, y: 0.0, z: -1.66, role: 'Terminal Cl' },
      { id: 'Cl3', atomicNumber: 17, symbol: 'Cl', x: 2.92, y: 0.0, z: 1.66, role: 'Terminal Cl' },
      { id: 'Cl4', atomicNumber: 17, symbol: 'Cl', x: 2.92, y: 0.0, z: -1.66, role: 'Terminal Cl' },
    ],
    bonds: [
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 1, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 0, to: 5, order: 1 },
      { from: 1, to: 6, order: 1 },
      { from: 1, to: 7, order: 1 },
    ],
  },

  niso4: {
    compoundId: 'niso4',
    representation: 'ionic_lattice',
    geometrySummary: 'Ni²⁺ cation coordinated to tetrahedral SO₄²⁻ anion (S–O 1.49 Å, Ni···O 2.18 Å)',
    unitCellNote: 'Representative ionic NiSO₄ formula unit; forms emerald [Ni(H₂O)₆]²⁺ in solution.',
    source: 'ICSD Nickel(II) Sulfate / PubChem CID 24586',
    atoms: [
      { id: 'Ni1', atomicNumber: 28, symbol: 'Ni', x: -1.78, y: 0.0, z: 0.0, role: 'Ni²⁺ transition cation' },
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 0.92, y: 0.0, z: 0.0, role: 'Sulfate S(VI)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.06, y: 0.86, z: 0.86, role: 'Coordinating O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.06, y: -0.86, z: -0.86, role: 'Coordinating O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.78, y: 0.86, z: -0.86, role: 'Terminal S=O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 1.78, y: -0.86, z: 0.86, role: 'Terminal S=O' },
    ],
    bonds: [
      { from: 1, to: 2, order: 1 },
      { from: 1, to: 3, order: 1 },
      { from: 1, to: 4, order: 2 },
      { from: 1, to: 5, order: 2 },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
    ],
  },

  cocl2: {
    compoundId: 'cocl2',
    representation: 'ionic_lattice',
    geometrySummary: 'Edge-sharing octahedral CoCl₂ layered ribbon motif (Co–Cl ≈ 2.42 Å)',
    unitCellNote: 'CdCl₂-type layered CoCl₂ fragment; hydrates readily to magenta [Co(H₂O)₆]Cl₂.',
    source: 'ICSD Cobalt(II) Chloride / PubChem CID 24288',
    atoms: [
      { id: 'Co1', atomicNumber: 27, symbol: 'Co', x: -2.4, y: 0.0, z: 0.0, role: 'Co²⁺ center' },
      { id: 'Co2', atomicNumber: 27, symbol: 'Co', x: 0.0, y: 0.0, z: 0.0, role: 'Co²⁺ central node' },
      { id: 'Co3', atomicNumber: 27, symbol: 'Co', x: 2.4, y: 0.0, z: 0.0, role: 'Co²⁺ center' },
      { id: 'Cl1', atomicNumber: 17, symbol: 'Cl', x: -1.2, y: 1.5, z: 1.2, role: 'Bridging Cl⁻' },
      { id: 'Cl2', atomicNumber: 17, symbol: 'Cl', x: -1.2, y: -1.5, z: -1.2, role: 'Bridging Cl⁻' },
      { id: 'Cl3', atomicNumber: 17, symbol: 'Cl', x: 1.2, y: 1.5, z: -1.2, role: 'Bridging Cl⁻' },
      { id: 'Cl4', atomicNumber: 17, symbol: 'Cl', x: 1.2, y: -1.5, z: 1.2, role: 'Bridging Cl⁻' },
      { id: 'Cl5', atomicNumber: 17, symbol: 'Cl', x: -3.6, y: 0.0, z: -1.8, role: 'Terminal Cl⁻' },
      { id: 'Cl6', atomicNumber: 17, symbol: 'Cl', x: 3.6, y: 0.0, z: 1.8, role: 'Terminal Cl⁻' },
    ],
    bonds: [
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 0, to: 7, order: 'ionic' },
      { from: 1, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 5, order: 'ionic' },
      { from: 1, to: 6, order: 'ionic' },
      { from: 2, to: 5, order: 'ionic' },
      { from: 2, to: 6, order: 'ionic' },
      { from: 2, to: 8, order: 'ionic' },
    ],
  },

  cucl2: {
    compoundId: 'cucl2',
    representation: 'ionic_lattice',
    geometrySummary: 'Jahn-Teller distorted square-planar polymeric CuCl₂ ribbon (Cu–Cl 2.28 Å)',
    unitCellNote: 'Planar edge-sharing CuCl₄ chain characteristic of anhydrous & dihydrate CuCl₂.',
    source: 'ICSD Copper(II) Chloride / PubChem CID 24014',
    atoms: [
      { id: 'Cu1', atomicNumber: 29, symbol: 'Cu', x: -2.4, y: 0.0, z: 0.0, role: 'Cu²⁺ square-planar' },
      { id: 'Cu2', atomicNumber: 29, symbol: 'Cu', x: 0.0, y: 0.0, z: 0.0, role: 'Cu²⁺ square-planar' },
      { id: 'Cu3', atomicNumber: 29, symbol: 'Cu', x: 2.4, y: 0.0, z: 0.0, role: 'Cu²⁺ square-planar' },
      { id: 'Cl1', atomicNumber: 17, symbol: 'Cl', x: -1.2, y: 1.85, z: 0.0, role: 'Bridging Cl⁻' },
      { id: 'Cl2', atomicNumber: 17, symbol: 'Cl', x: -1.2, y: -1.85, z: 0.0, role: 'Bridging Cl⁻' },
      { id: 'Cl3', atomicNumber: 17, symbol: 'Cl', x: 1.2, y: 1.85, z: 0.0, role: 'Bridging Cl⁻' },
      { id: 'Cl4', atomicNumber: 17, symbol: 'Cl', x: 1.2, y: -1.85, z: 0.0, role: 'Bridging Cl⁻' },
      { id: 'Cl5', atomicNumber: 17, symbol: 'Cl', x: -3.6, y: 1.85, z: 0.0, role: 'Edge Cl⁻' },
      { id: 'Cl6', atomicNumber: 17, symbol: 'Cl', x: 3.6, y: -1.85, z: 0.0, role: 'Edge Cl⁻' },
    ],
    bonds: [
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 0, to: 7, order: 'ionic' },
      { from: 1, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 5, order: 'ionic' },
      { from: 1, to: 6, order: 'ionic' },
      { from: 2, to: 5, order: 'ionic' },
      { from: 2, to: 6, order: 'ionic' },
      { from: 2, to: 8, order: 'ionic' },
    ],
  },

  pbi2: {
    compoundId: 'pbi2',
    representation: 'ionic_lattice',
    geometrySummary: 'Hexagonal layered CdI₂-type PbI₆ octahedral motif (Pb–I ≈ 3.18 Å)',
    unitCellNote: 'Weak van der Waals gaps between I–Pb–I sheets create glittering golden platelets.',
    source: 'ICSD 2H-PbI₂ / PubChem CID 24931',
    atoms: [
      { id: 'Pb1', atomicNumber: 82, symbol: 'Pb', x: 0.0, y: 0.0, z: 0.0, role: 'Pb²⁺ octahedral center' },
      { id: 'I1', atomicNumber: 53, symbol: 'I', x: 2.45, y: 1.98, z: 0.0, role: 'Upper I⁻ sheet' },
      { id: 'I2', atomicNumber: 53, symbol: 'I', x: -1.22, y: 1.98, z: 2.12, role: 'Upper I⁻ sheet' },
      { id: 'I3', atomicNumber: 53, symbol: 'I', x: -1.22, y: 1.98, z: -2.12, role: 'Upper I⁻ sheet' },
      { id: 'I4', atomicNumber: 53, symbol: 'I', x: -2.45, y: -1.98, z: 0.0, role: 'Lower I⁻ sheet' },
      { id: 'I5', atomicNumber: 53, symbol: 'I', x: 1.22, y: -1.98, z: 2.12, role: 'Lower I⁻ sheet' },
      { id: 'I6', atomicNumber: 53, symbol: 'I', x: 1.22, y: -1.98, z: -2.12, role: 'Lower I⁻ sheet' },
    ],
    bonds: [
      { from: 0, to: 1, order: 'ionic' },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 0, to: 5, order: 'ionic' },
      { from: 0, to: 6, order: 'ionic' },
    ],
  },

  hgs: {
    compoundId: 'hgs',
    representation: 'covalent_network',
    geometrySummary: 'Cinnabar (α-HgS) chiral helical –Hg–S–Hg–S– chain (Hg–S 2.37 Å, S–Hg–S 172°)',
    unitCellNote: 'Trigonal α-HgS helical chain giving cinnabar its intense vermilion pigment.',
    source: 'ICSD Cinnabar α-HgS / PubChem CID 62402',
    atoms: [
      { id: 'Hg1', atomicNumber: 80, symbol: 'Hg', x: -3.2, y: 0.0, z: 0.85, role: 'Linear 2-coord Hg(II)' },
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: -1.85, y: 1.35, z: -0.45, role: 'Bent bridging S' },
      { id: 'Hg2', atomicNumber: 80, symbol: 'Hg', x: -0.45, y: 0.0, z: -1.75, role: 'Linear 2-coord Hg(II)' },
      { id: 'S2', atomicNumber: 16, symbol: 'S', x: 0.9, y: -1.35, z: -0.45, role: 'Bent bridging S' },
      { id: 'Hg3', atomicNumber: 80, symbol: 'Hg', x: 2.25, y: 0.0, z: 0.85, role: 'Linear 2-coord Hg(II)' },
      { id: 'S3', atomicNumber: 16, symbol: 'S', x: 3.55, y: 1.35, z: -0.45, role: 'Terminal chain S' },
    ],
    bonds: [
      { from: 0, to: 1, order: 'network' },
      { from: 1, to: 2, order: 'network' },
      { from: 2, to: 3, order: 'network' },
      { from: 3, to: 4, order: 'network' },
      { from: 4, to: 5, order: 'network' },
    ],
  },

  cr2o3: {
    compoundId: 'cr2o3',
    representation: 'ionic_lattice',
    geometrySummary: 'Corundum-type face-sharing Cr₂O₉ dioctahedral cluster (Cr–O ≈ 1.98 Å)',
    unitCellNote: 'Refractory α-Cr₂O₃ corundum motif responsible for chrome-green pigment stability.',
    source: 'ICSD Eskolaite Cr₂O₃ / PubChem CID 517277',
    atoms: [
      { id: 'Cr1', atomicNumber: 24, symbol: 'Cr', x: 0.0, y: 1.32, z: 0.0, role: 'Octahedral Cr(III)' },
      { id: 'Cr2', atomicNumber: 24, symbol: 'Cr', x: 0.0, y: -1.32, z: 0.0, role: 'Octahedral Cr(III)' },
      // 3 shared equatorial bridging O (Cr-O = 1.98 Å)
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 1.48, y: 0.0, z: 0.0, role: 'Face-sharing O²⁻' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -0.74, y: 0.0, z: 1.28, role: 'Face-sharing O²⁻' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -0.74, y: 0.0, z: -1.28, role: 'Face-sharing O²⁻' },
      // 3 outer O on Cr1
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -1.48, y: 2.64, z: 0.0, role: 'Octahedral O²⁻' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 0.74, y: 2.64, z: 1.28, role: 'Octahedral O²⁻' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 0.74, y: 2.64, z: -1.28, role: 'Octahedral O²⁻' },
      // 3 outer O on Cr2
      { id: 'O7', atomicNumber: 8, symbol: 'O', x: -1.48, y: -2.64, z: 0.0, role: 'Octahedral O²⁻' },
      { id: 'O8', atomicNumber: 8, symbol: 'O', x: 0.74, y: -2.64, z: 1.28, role: 'Octahedral O²⁻' },
      { id: 'O9', atomicNumber: 8, symbol: 'O', x: 0.74, y: -2.64, z: -1.28, role: 'Octahedral O²⁻' },
    ],
    bonds: [
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 0, to: 5, order: 'ionic' },
      { from: 0, to: 6, order: 'ionic' },
      { from: 0, to: 7, order: 'ionic' },
      { from: 1, to: 2, order: 'ionic' },
      { from: 1, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 8, order: 'ionic' },
      { from: 1, to: 9, order: 'ionic' },
      { from: 1, to: 10, order: 'ionic' },
    ],
  },

  mno2: {
    compoundId: 'mno2',
    representation: 'ionic_lattice',
    geometrySummary: 'Rutile-type edge-sharing MnO₆ octahedral chain (Mn–O ≈ 1.89 Å)',
    unitCellNote: 'Pyrolusite β-MnO₂ chain motif active in battery cathodes and H₂O₂ catalysis.',
    source: 'ICSD Pyrolusite MnO₂ / PubChem CID 14801',
    atoms: [
      { id: 'Mn1', atomicNumber: 25, symbol: 'Mn', x: -2.4, y: 0.0, z: 0.0, role: 'Octahedral Mn(IV)' },
      { id: 'Mn2', atomicNumber: 25, symbol: 'Mn', x: 0.0, y: 0.0, z: 0.0, role: 'Octahedral Mn(IV)' },
      { id: 'Mn3', atomicNumber: 25, symbol: 'Mn', x: 2.4, y: 0.0, z: 0.0, role: 'Octahedral Mn(IV)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.2, y: 1.46, z: 0.0, role: 'Bridging O²⁻' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -1.2, y: -1.46, z: 0.0, role: 'Bridging O²⁻' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.2, y: 1.46, z: 0.0, role: 'Bridging O²⁻' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 1.2, y: -1.46, z: 0.0, role: 'Bridging O²⁻' },
      { id: 'O5', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.0, z: 1.89, role: 'Apical O²⁻' },
      { id: 'O6', atomicNumber: 8, symbol: 'O', x: 0.0, y: 0.0, z: -1.89, role: 'Apical O²⁻' },
    ],
    bonds: [
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 1, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 5, order: 'ionic' },
      { from: 1, to: 6, order: 'ionic' },
      { from: 1, to: 7, order: 'ionic' },
      { from: 1, to: 8, order: 'ionic' },
      { from: 2, to: 5, order: 'ionic' },
      { from: 2, to: 6, order: 'ionic' },
    ],
  },

  cuo: {
    compoundId: 'cuo',
    representation: 'ionic_lattice',
    geometrySummary: 'Tenorite square-planar CuO₄ ribbon linked through tetrahedral oxygen nodes (Cu–O 1.95 Å)',
    unitCellNote: 'Monoclinic tenorite CuO fragment showing square-planar Cu²⁺ coordination.',
    source: 'ICSD Tenorite CuO / PubChem CID 14829',
    atoms: [
      { id: 'Cu1', atomicNumber: 29, symbol: 'Cu', x: -2.4, y: 0.0, z: 0.0, role: 'Square-planar Cu(II)' },
      { id: 'Cu2', atomicNumber: 29, symbol: 'Cu', x: 0.0, y: 0.0, z: 0.0, role: 'Square-planar Cu(II)' },
      { id: 'Cu3', atomicNumber: 29, symbol: 'Cu', x: 2.4, y: 0.0, z: 0.0, role: 'Square-planar Cu(II)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -1.2, y: 1.54, z: 0.0, role: 'Bridging O²⁻' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -1.2, y: -1.54, z: 0.0, role: 'Bridging O²⁻' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.2, y: 1.54, z: 0.0, role: 'Bridging O²⁻' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 1.2, y: -1.54, z: 0.0, role: 'Bridging O²⁻' },
    ],
    bonds: [
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 1, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 5, order: 'ionic' },
      { from: 1, to: 6, order: 'ionic' },
      { from: 2, to: 5, order: 'ionic' },
      { from: 2, to: 6, order: 'ionic' },
    ],
  },

  cuco3: {
    compoundId: 'cuco3',
    representation: 'ionic_lattice',
    geometrySummary: 'Cu²⁺ cations bridged by trigonal-planar CO₃²⁻ carbonate ions (C–O 1.28 Å, Cu–O 1.96 Å)',
    unitCellNote: 'Representative malachite-type carbonate coordination motif.',
    source: 'ICSD Copper(II) Carbonate / PubChem CID 14452',
    atoms: [
      { id: 'Cu1', atomicNumber: 29, symbol: 'Cu', x: -2.05, y: 0.0, z: 0.0, role: 'Cu²⁺ cation' },
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.55, y: 0.0, z: 0.0, role: 'Trigonal planar C' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: -0.1, y: 1.11, z: 0.0, role: 'Coordinating carbonate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -0.1, y: -1.11, z: 0.0, role: 'Coordinating carbonate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.83, y: 0.0, z: 0.0, role: 'Carbonyl C=O' },
    ],
    bonds: [
      { from: 1, to: 2, order: 1 },
      { from: 1, to: 3, order: 1 },
      { from: 1, to: 4, order: 2 },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
    ],
  },

  k3fecn6: {
    compoundId: 'k3fecn6',
    representation: 'ionic_lattice',
    geometrySummary: 'Octahedral [Fe(CN)₆]³⁻ coordination complex (Fe–C 1.94 Å, C≡N 1.16 Å) with three K⁺ ions',
    unitCellNote: 'Low-spin d⁵ octahedral hexacyanoferrate(III) complex salt.',
    source: 'CSD Potassium Ferricyanide / PubChem CID 26250',
    atoms: [
      { id: 'Fe1', atomicNumber: 26, symbol: 'Fe', x: 0.0, y: 0.0, z: 0.0, role: 'Octahedral Fe(III) center' },
      // 6 C atoms at ±1.94 Å
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 1.94, y: 0.0, z: 0.0, role: 'Cyanide C' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -1.94, y: 0.0, z: 0.0, role: 'Cyanide C' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: 0.0, y: 1.94, z: 0.0, role: 'Cyanide C' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: 0.0, y: -1.94, z: 0.0, role: 'Cyanide C' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.0, z: 1.94, role: 'Cyanide C' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.0, z: -1.94, role: 'Cyanide C' },
      // 6 N atoms at ±3.10 Å (C≡N = 1.16 Å)
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: 3.1, y: 0.0, z: 0.0, role: 'Cyanide N' },
      { id: 'N2', atomicNumber: 7, symbol: 'N', x: -3.1, y: 0.0, z: 0.0, role: 'Cyanide N' },
      { id: 'N3', atomicNumber: 7, symbol: 'N', x: 0.0, y: 3.1, z: 0.0, role: 'Cyanide N' },
      { id: 'N4', atomicNumber: 7, symbol: 'N', x: 0.0, y: -3.1, z: 0.0, role: 'Cyanide N' },
      { id: 'N5', atomicNumber: 7, symbol: 'N', x: 0.0, y: 0.0, z: 3.1, role: 'Cyanide N' },
      { id: 'N6', atomicNumber: 7, symbol: 'N', x: 0.0, y: 0.0, z: -3.1, role: 'Cyanide N' },
      // 3 K+ counterions bridging adjacent cyanide N atoms (dist ≈ 2.65 Å)
      { id: 'K1', atomicNumber: 19, symbol: 'K', x: 2.4, y: 2.4, z: 0.0, role: 'K⁺ counterion' },
      { id: 'K2', atomicNumber: 19, symbol: 'K', x: -2.4, y: 2.4, z: 0.0, role: 'K⁺ counterion' },
      { id: 'K3', atomicNumber: 19, symbol: 'K', x: 0.0, y: -2.4, z: 2.4, role: 'K⁺ counterion' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
      { from: 0, to: 5, order: 1 },
      { from: 0, to: 6, order: 1 },
      { from: 1, to: 7, order: 3 },
      { from: 2, to: 8, order: 3 },
      { from: 3, to: 9, order: 3 },
      { from: 4, to: 10, order: 3 },
      { from: 5, to: 11, order: 3 },
      { from: 6, to: 12, order: 3 },
      { from: 13, to: 7, order: 'ionic' },
      { from: 13, to: 9, order: 'ionic' },
      { from: 14, to: 8, order: 'ionic' },
      { from: 14, to: 9, order: 'ionic' },
      { from: 15, to: 10, order: 'ionic' },
      { from: 15, to: 11, order: 'ionic' },
    ],
  },

  s8: {
    compoundId: 's8',
    representation: 'covalent',
    geometrySummary: 'Puckered D₄d crown ring of eight sulfur atoms (S–S 2.06 Å, S–S–S 108°)',
    source: 'CSD Orthorhombic α-Octasulfur / PubChem CID 5362487',
    atoms: [
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 2.34, y: 0.51, z: 0.0, role: 'Upper crown S' },
      { id: 'S2', atomicNumber: 16, symbol: 'S', x: 1.655, y: -0.51, z: 1.655, role: 'Lower crown S' },
      { id: 'S3', atomicNumber: 16, symbol: 'S', x: 0.0, y: 0.51, z: 2.34, role: 'Upper crown S' },
      { id: 'S4', atomicNumber: 16, symbol: 'S', x: -1.655, y: -0.51, z: 1.655, role: 'Lower crown S' },
      { id: 'S5', atomicNumber: 16, symbol: 'S', x: -2.34, y: 0.51, z: 0.0, role: 'Upper crown S' },
      { id: 'S6', atomicNumber: 16, symbol: 'S', x: -1.655, y: -0.51, z: -1.655, role: 'Lower crown S' },
      { id: 'S7', atomicNumber: 16, symbol: 'S', x: 0.0, y: 0.51, z: -2.34, role: 'Upper crown S' },
      { id: 'S8', atomicNumber: 16, symbol: 'S', x: 1.655, y: -0.51, z: -1.655, role: 'Lower crown S' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 1 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 1 },
      { from: 5, to: 6, order: 1 },
      { from: 6, to: 7, order: 1 },
      { from: 7, to: 0, order: 1 },
    ],
  },

  i2: {
    compoundId: 'i2',
    representation: 'covalent',
    geometrySummary: 'Linear nonpolar diatomic halogen molecule (I–I single bond 2.67 Å)',
    source: 'NIST CCCBDB / PubChem CID 807',
    atoms: [
      { id: 'I1', atomicNumber: 53, symbol: 'I', x: -1.335, y: 0.0, z: 0.0, role: 'Iodine atom' },
      { id: 'I2', atomicNumber: 53, symbol: 'I', x: 1.335, y: 0.0, z: 0.0, role: 'Iodine atom' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
  },

  br2: {
    compoundId: 'br2',
    representation: 'covalent',
    geometrySummary: 'Linear nonpolar diatomic liquid halogen molecule (Br–Br single bond 2.28 Å)',
    source: 'NIST CCCBDB / PubChem CID 24408',
    atoms: [
      { id: 'Br1', atomicNumber: 35, symbol: 'Br', x: -1.14, y: 0.0, z: 0.0, role: 'Bromine atom' },
      { id: 'Br2', atomicNumber: 35, symbol: 'Br', x: 1.14, y: 0.0, z: 0.0, role: 'Bromine atom' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
  },

  cl2: {
    compoundId: 'cl2',
    representation: 'covalent',
    geometrySummary: 'Linear nonpolar diatomic halogen gas molecule (Cl–Cl single bond 1.99 Å)',
    source: 'NIST CCCBDB / PubChem CID 24526',
    atoms: [
      { id: 'Cl1', atomicNumber: 17, symbol: 'Cl', x: -0.995, y: 0.0, z: 0.0, role: 'Chlorine atom' },
      { id: 'Cl2', atomicNumber: 17, symbol: 'Cl', x: 0.995, y: 0.0, z: 0.0, role: 'Chlorine atom' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
  },

  c20h14o4: {
    compoundId: 'c20h14o4',
    representation: 'covalent',
    geometrySummary: 'Tetrahedral sp³ central carbon linking two p-hydroxyphenyl rings and an isobenzofuranone lactone ring',
    source: 'CSD Phenolphthalein / PubChem CID 4764',
    atoms: [
      // Central sp3 carbon (0)
      { id: 'C0', atomicNumber: 6, symbol: 'C', x: 0.0, y: 0.0, z: 0.0, role: 'Central sp³ spiro-lactone C' },
      // Lactone 5-ring + fused benzene ring along +y (1..10)
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.96, y: 0.92, z: 0.45, role: 'Lactone ring O (opens in base)' },
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: 0.48, y: 2.22, z: 0.3, role: 'Lactone carbonyl C=O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.18, y: 3.22, z: 0.52, role: 'Lactone carbonyl =O' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -0.92, y: 2.12, z: -0.15, role: 'Fused aryl C' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: -1.16, y: 0.76, z: -0.32, role: 'Fused aryl C' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: -2.42, y: 0.34, z: -0.74, role: 'Phthalide aryl C' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: -3.4, y: 1.3, z: -0.96, role: 'Phthalide aryl C' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: -3.14, y: 2.66, z: -0.78, role: 'Phthalide aryl C' },
      { id: 'C7', atomicNumber: 6, symbol: 'C', x: -1.88, y: 3.08, z: -0.38, role: 'Phthalide aryl C' },
      // Phenol ring A extending (-x, -y, +z) (10..16)
      { id: 'C8', atomicNumber: 6, symbol: 'C', x: -0.42, y: -0.96, z: 1.12, role: 'Phenol A ipso-C' },
      { id: 'C9', atomicNumber: 6, symbol: 'C', x: -1.68, y: -1.56, z: 1.16, role: 'Phenol A C' },
      { id: 'C10', atomicNumber: 6, symbol: 'C', x: -2.02, y: -2.46, z: 2.18, role: 'Phenol A C' },
      { id: 'C11', atomicNumber: 6, symbol: 'C', x: -1.08, y: -2.76, z: 3.16, role: 'Phenol A para-C' },
      { id: 'C12', atomicNumber: 6, symbol: 'C', x: 0.18, y: -2.16, z: 3.12, role: 'Phenol A C' },
      { id: 'C13', atomicNumber: 6, symbol: 'C', x: 0.52, y: -1.26, z: 2.1, role: 'Phenol A C' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -1.42, y: -3.64, z: 4.16, role: 'Phenolic –OH' },
      // Phenol ring B extending (+x, -y, -z) (17..23)
      { id: 'C14', atomicNumber: 6, symbol: 'C', x: 0.68, y: -0.78, z: -1.12, role: 'Phenol B ipso-C' },
      { id: 'C15', atomicNumber: 6, symbol: 'C', x: 2.02, y: -1.16, z: -1.04, role: 'Phenol B C' },
      { id: 'C16', atomicNumber: 6, symbol: 'C', x: 2.66, y: -1.86, z: -2.06, role: 'Phenol B C' },
      { id: 'C17', atomicNumber: 6, symbol: 'C', x: 1.94, y: -2.18, z: -3.22, role: 'Phenol B para-C' },
      { id: 'C18', atomicNumber: 6, symbol: 'C', x: 0.6, y: -1.8, z: -3.3, role: 'Phenol B C' },
      { id: 'C19', atomicNumber: 6, symbol: 'C', x: -0.04, y: -1.1, z: -2.28, role: 'Phenol B C' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 2.58, y: -2.88, z: -4.22, role: 'Phenolic –OH' },
    ],
    bonds: [
      // Lactone + phthalide
      { from: 0, to: 1, order: 1 },
      { from: 1, to: 2, order: 1 },
      { from: 2, to: 3, order: 2 },
      { from: 2, to: 4, order: 1 },
      { from: 4, to: 5, order: 2 },
      { from: 5, to: 0, order: 1 },
      { from: 5, to: 6, order: 1 },
      { from: 6, to: 7, order: 2 },
      { from: 7, to: 8, order: 1 },
      { from: 8, to: 9, order: 2 },
      { from: 9, to: 4, order: 1 },
      // Phenol A
      { from: 0, to: 10, order: 1 },
      { from: 10, to: 11, order: 2 },
      { from: 11, to: 12, order: 1 },
      { from: 12, to: 13, order: 2 },
      { from: 13, to: 14, order: 1 },
      { from: 14, to: 15, order: 2 },
      { from: 15, to: 10, order: 1 },
      { from: 13, to: 16, order: 1 },
      // Phenol B
      { from: 0, to: 17, order: 1 },
      { from: 17, to: 18, order: 2 },
      { from: 18, to: 19, order: 1 },
      { from: 19, to: 20, order: 2 },
      { from: 20, to: 21, order: 1 },
      { from: 21, to: 22, order: 2 },
      { from: 22, to: 17, order: 1 },
      { from: 20, to: 23, order: 1 },
    ],
  },

  c14h14n3nao3s: {
    compoundId: 'c14h14n3nao3s',
    representation: 'covalent',
    geometrySummary: 'Extended planar trans-azobenzene chromophore linking dimethylamino donor and sulfonate–Na⁺ acceptor',
    source: 'PubChem CID 23673835 (Methyl Orange)',
    atoms: [
      // Trans azo bridge N=N (0..1)
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: -0.58, y: 0.24, z: 0.0, role: 'Azo chromophore N=N' },
      { id: 'N2', atomicNumber: 7, symbol: 'N', x: 0.58, y: -0.24, z: 0.0, role: 'Azo chromophore N=N' },
      // Left benzene ring (2..7)
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -1.86, y: -0.38, z: 0.0, role: 'Aryl C' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -2.02, y: -1.78, z: 0.0, role: 'Aryl C' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: -3.28, y: -2.38, z: 0.0, role: 'Aryl C' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: -4.42, y: -1.58, z: 0.0, role: 'Para-amino C' },
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: -4.26, y: -0.18, z: 0.0, role: 'Aryl C' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: -3.0, y: 0.42, z: 0.0, role: 'Aryl C' },
      // Dimethylamino donor (8..10)
      { id: 'N3', atomicNumber: 7, symbol: 'N', x: -5.68, y: -2.18, z: 0.0, role: 'Dimethylamino N' },
      { id: 'C7', atomicNumber: 6, symbol: 'C', x: -5.84, y: -3.62, z: 0.0, role: 'Methyl –CH₃' },
      { id: 'C8', atomicNumber: 6, symbol: 'C', x: -6.88, y: -1.36, z: 0.0, role: 'Methyl –CH₃' },
      // Right benzene ring (11..16)
      { id: 'C9', atomicNumber: 6, symbol: 'C', x: 1.86, y: 0.38, z: 0.0, role: 'Aryl C' },
      { id: 'C10', atomicNumber: 6, symbol: 'C', x: 2.02, y: 1.78, z: 0.0, role: 'Aryl C' },
      { id: 'C11', atomicNumber: 6, symbol: 'C', x: 3.28, y: 2.38, z: 0.0, role: 'Aryl C' },
      { id: 'C12', atomicNumber: 6, symbol: 'C', x: 4.42, y: 1.58, z: 0.0, role: 'Para-sulfonate C' },
      { id: 'C13', atomicNumber: 6, symbol: 'C', x: 4.26, y: 0.18, z: 0.0, role: 'Aryl C' },
      { id: 'C14', atomicNumber: 6, symbol: 'C', x: 3.0, y: -0.42, z: 0.0, role: 'Aryl C' },
      // Sulfonate group + Na+ (17..21)
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 6.02, y: 2.34, z: 0.0, role: 'Sulfonate S' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 6.86, y: 1.72, z: 1.05, role: 'Sulfonate =O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 6.86, y: 1.72, z: -1.05, role: 'Sulfonate =O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 5.88, y: 3.8, z: 0.0, role: 'Sulfonate –O⁻' },
      { id: 'Na1', atomicNumber: 11, symbol: 'Na', x: 7.75, y: 4.75, z: 0.0, role: 'Na⁺ counterion' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 1 },
      { from: 2, to: 3, order: 2 },
      { from: 3, to: 4, order: 1 },
      { from: 4, to: 5, order: 2 },
      { from: 5, to: 6, order: 1 },
      { from: 6, to: 7, order: 2 },
      { from: 7, to: 2, order: 1 },
      { from: 5, to: 8, order: 1 },
      { from: 8, to: 9, order: 1 },
      { from: 8, to: 10, order: 1 },
      { from: 1, to: 11, order: 1 },
      { from: 11, to: 12, order: 2 },
      { from: 12, to: 13, order: 1 },
      { from: 13, to: 14, order: 2 },
      { from: 14, to: 15, order: 1 },
      { from: 15, to: 16, order: 2 },
      { from: 16, to: 11, order: 1 },
      { from: 14, to: 17, order: 1 },
      { from: 17, to: 18, order: 2 },
      { from: 17, to: 19, order: 2 },
      { from: 17, to: 20, order: 1 },
      { from: 20, to: 21, order: 'ionic' },
    ],
  },

  c16h18cln3s: {
    compoundId: 'c16h18cln3s',
    representation: 'covalent',
    geometrySummary: 'Planar conjugated tricyclic phenothiazine cation with symmetric dimethylamino auxochromes and Cl⁻ counterion',
    source: 'CSD Methylene Blue / PubChem CID 6099',
    atoms: [
      // Central thiazine ring (0..5)
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: 0.0, y: 1.38, z: 0.0, role: 'Central imine N' },
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 0.0, y: -1.48, z: 0.0, role: 'Thiazine ring S⁺' },
      { id: 'C1', atomicNumber: 6, symbol: 'C', x: -1.22, y: 0.68, z: 0.0, role: 'Fused core C' },
      { id: 'C2', atomicNumber: 6, symbol: 'C', x: -1.24, y: -0.72, z: 0.0, role: 'Fused core C' },
      { id: 'C3', atomicNumber: 6, symbol: 'C', x: 1.22, y: 0.68, z: 0.0, role: 'Fused core C' },
      { id: 'C4', atomicNumber: 6, symbol: 'C', x: 1.24, y: -0.72, z: 0.0, role: 'Fused core C' },
      // Left benzene ring (6..9)
      { id: 'C5', atomicNumber: 6, symbol: 'C', x: -2.44, y: 1.38, z: 0.0, role: 'Aryl C' },
      { id: 'C6', atomicNumber: 6, symbol: 'C', x: -3.64, y: 0.68, z: 0.0, role: 'Aryl C' },
      { id: 'C7', atomicNumber: 6, symbol: 'C', x: -3.64, y: -0.72, z: 0.0, role: 'Aryl C' },
      { id: 'C8', atomicNumber: 6, symbol: 'C', x: -2.44, y: -1.42, z: 0.0, role: 'Aryl C' },
      // Right benzene ring (10..13)
      { id: 'C9', atomicNumber: 6, symbol: 'C', x: 2.44, y: 1.38, z: 0.0, role: 'Aryl C' },
      { id: 'C10', atomicNumber: 6, symbol: 'C', x: 3.64, y: 0.68, z: 0.0, role: 'Aryl C' },
      { id: 'C11', atomicNumber: 6, symbol: 'C', x: 3.64, y: -0.72, z: 0.0, role: 'Aryl C' },
      { id: 'C12', atomicNumber: 6, symbol: 'C', x: 2.44, y: -1.42, z: 0.0, role: 'Aryl C' },
      // Left & Right –N(CH3)2 auxochromes (14..19)
      { id: 'N2', atomicNumber: 7, symbol: 'N', x: -4.88, y: -1.38, z: 0.0, role: 'Dimethylamino N' },
      { id: 'C13', atomicNumber: 6, symbol: 'C', x: -6.08, y: -0.56, z: 0.0, role: 'Methyl –CH₃' },
      { id: 'C14', atomicNumber: 6, symbol: 'C', x: -4.92, y: -2.84, z: 0.0, role: 'Methyl –CH₃' },
      { id: 'N3', atomicNumber: 7, symbol: 'N', x: 4.88, y: -1.38, z: 0.0, role: 'Dimethylamino N' },
      { id: 'C15', atomicNumber: 6, symbol: 'C', x: 6.08, y: -0.56, z: 0.0, role: 'Methyl –CH₃' },
      { id: 'C16', atomicNumber: 6, symbol: 'C', x: 4.92, y: -2.84, z: 0.0, role: 'Methyl –CH₃' },
      // Cl- counterion (20)
      { id: 'Cl1', atomicNumber: 17, symbol: 'Cl', x: 0.0, y: -4.15, z: 0.8, role: 'Cl⁻ counterion' },
    ],
    bonds: [
      { from: 0, to: 2, order: 2 },
      { from: 0, to: 4, order: 1 },
      { from: 1, to: 3, order: 1 },
      { from: 1, to: 5, order: 1 },
      { from: 2, to: 3, order: 1 },
      { from: 4, to: 5, order: 2 },
      { from: 2, to: 6, order: 1 },
      { from: 6, to: 7, order: 2 },
      { from: 7, to: 8, order: 1 },
      { from: 8, to: 9, order: 2 },
      { from: 9, to: 3, order: 1 },
      { from: 4, to: 10, order: 1 },
      { from: 10, to: 11, order: 2 },
      { from: 11, to: 12, order: 1 },
      { from: 12, to: 13, order: 2 },
      { from: 13, to: 5, order: 1 },
      { from: 8, to: 14, order: 1 },
      { from: 14, to: 15, order: 1 },
      { from: 14, to: 16, order: 1 },
      { from: 12, to: 17, order: 1 },
      { from: 17, to: 18, order: 1 },
      { from: 17, to: 19, order: 1 },
      { from: 1, to: 20, order: 'ionic' },
    ],
  },

  cacl2: {
    compoundId: 'cacl2',
    representation: 'ionic_lattice',
    geometrySummary: 'Distorted rutile-type CaCl₆ octahedral chain (Ca–Cl ≈ 2.74 Å)',
    unitCellNote: 'Orthorhombic anhydrous CaCl₂ desiccant crystal fragment.',
    source: 'ICSD Calcium Chloride / PubChem CID 5284359',
    atoms: [
      { id: 'Ca1', atomicNumber: 20, symbol: 'Ca', x: -2.8, y: 0.0, z: 0.0, role: 'Ca²⁺ octahedral cation' },
      { id: 'Ca2', atomicNumber: 20, symbol: 'Ca', x: 0.0, y: 0.0, z: 0.0, role: 'Ca²⁺ octahedral cation' },
      { id: 'Ca3', atomicNumber: 20, symbol: 'Ca', x: 2.8, y: 0.0, z: 0.0, role: 'Ca²⁺ octahedral cation' },
      { id: 'Cl1', atomicNumber: 17, symbol: 'Cl', x: -1.4, y: 2.32, z: 0.0, role: 'Bridging Cl⁻' },
      { id: 'Cl2', atomicNumber: 17, symbol: 'Cl', x: -1.4, y: -2.32, z: 0.0, role: 'Bridging Cl⁻' },
      { id: 'Cl3', atomicNumber: 17, symbol: 'Cl', x: 1.4, y: 2.32, z: 0.0, role: 'Bridging Cl⁻' },
      { id: 'Cl4', atomicNumber: 17, symbol: 'Cl', x: 1.4, y: -2.32, z: 0.0, role: 'Bridging Cl⁻' },
      { id: 'Cl5', atomicNumber: 17, symbol: 'Cl', x: 0.0, y: 0.0, z: 2.72, role: 'Apical Cl⁻' },
      { id: 'Cl6', atomicNumber: 17, symbol: 'Cl', x: 0.0, y: 0.0, z: -2.72, role: 'Apical Cl⁻' },
    ],
    bonds: [
      { from: 0, to: 3, order: 'ionic' },
      { from: 0, to: 4, order: 'ionic' },
      { from: 1, to: 3, order: 'ionic' },
      { from: 1, to: 4, order: 'ionic' },
      { from: 1, to: 5, order: 'ionic' },
      { from: 1, to: 6, order: 'ionic' },
      { from: 1, to: 7, order: 'ionic' },
      { from: 1, to: 8, order: 'ionic' },
      { from: 2, to: 5, order: 'ionic' },
      { from: 2, to: 6, order: 'ionic' },
    ],
  },

  kno3: {
    compoundId: 'kno3',
    representation: 'ionic_lattice',
    geometrySummary: 'Trigonal-planar NO₃⁻ anion (N–O 1.25 Å, 120°) coordinated to K⁺ cation',
    unitCellNote: 'Aragonite-type KNO₃ ion-pair motif with resonant nitrate anion.',
    source: 'ICSD Potassium Nitrate / PubChem CID 24434',
    atoms: [
      { id: 'N1', atomicNumber: 7, symbol: 'N', x: -0.6, y: 0.0, z: 0.0, role: 'Trigonal planar N(V)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.025, y: 1.08, z: 0.0, role: 'Nitrate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.025, y: -1.08, z: 0.0, role: 'Nitrate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -1.85, y: 0.0, z: 0.0, role: 'Nitrate =O' },
      { id: 'K1', atomicNumber: 19, symbol: 'K', x: 2.35, y: 0.0, z: 0.0, role: 'K⁺ cation' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 2 },
      { from: 4, to: 1, order: 'ionic' },
      { from: 4, to: 2, order: 'ionic' },
    ],
  },

  na2s2o3: {
    compoundId: 'na2s2o3',
    representation: 'ionic_lattice',
    geometrySummary: 'Tetrahedral thiosulfate S₂O₃²⁻ (S–S 2.01 Å, S–O 1.47 Å) balanced by two Na⁺ cations',
    unitCellNote: 'Sulfate analogue with one oxygen substituted by a terminal sulfur atom.',
    source: 'CSD Sodium Thiosulfate / PubChem CID 24477',
    atoms: [
      { id: 'Sc', atomicNumber: 16, symbol: 'S', x: 0.0, y: 0.0, z: 0.0, role: 'Central S(+6) tetrahedral' },
      { id: 'St', atomicNumber: 16, symbol: 'S', x: 0.0, y: 2.01, z: 0.0, role: 'Terminal thio S(-2)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 1.38, y: -0.52, z: 0.0, role: 'Thiosulfate O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: -0.69, y: -0.52, z: 1.2, role: 'Thiosulfate O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -0.69, y: -0.52, z: -1.2, role: 'Thiosulfate O' },
      { id: 'Na1', atomicNumber: 11, symbol: 'Na', x: 2.55, y: -1.75, z: 0.85, role: 'Na⁺ counterion' },
      { id: 'Na2', atomicNumber: 11, symbol: 'Na', x: -2.35, y: -1.65, z: 0.0, role: 'Na⁺ counterion' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 2 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 2 },
      { from: 5, to: 2, order: 'ionic' },
      { from: 6, to: 3, order: 'ionic' },
      { from: 6, to: 4, order: 'ionic' },
    ],
  },

  zno: {
    compoundId: 'zno',
    representation: 'covalent_network',
    geometrySummary: 'Hexagonal wurtzite tetrahedral ZnO₄/OZn₄ semiconductor network (Zn–O 1.98 Å)',
    unitCellNote: 'Wurtzite ZnO cage fragment; wide 3.37 eV bandgap absorbs UV-A & UV-B radiation.',
    source: 'ICSD Wurtzite ZnO / PubChem CID 14806',
    atoms: [
      { id: 'Zn1', atomicNumber: 30, symbol: 'Zn', x: 0.0, y: 1.15, z: 0.0, role: 'Tetrahedral Zn(II)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.0, y: -0.83, z: 0.0, role: 'Tetrahedral O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 1.86, y: 1.81, z: 0.0, role: 'Tetrahedral O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: -0.93, y: 1.81, z: 1.61, role: 'Tetrahedral O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: -0.93, y: 1.81, z: -1.61, role: 'Tetrahedral O' },
      { id: 'Zn2', atomicNumber: 30, symbol: 'Zn', x: 1.86, y: -1.49, z: 0.0, role: 'Tetrahedral Zn(II)' },
      { id: 'Zn3', atomicNumber: 30, symbol: 'Zn', x: -0.93, y: -1.49, z: 1.61, role: 'Tetrahedral Zn(II)' },
      { id: 'Zn4', atomicNumber: 30, symbol: 'Zn', x: -0.93, y: -1.49, z: -1.61, role: 'Tetrahedral Zn(II)' },
    ],
    bonds: [
      { from: 0, to: 1, order: 'network' },
      { from: 0, to: 2, order: 'network' },
      { from: 0, to: 3, order: 'network' },
      { from: 0, to: 4, order: 'network' },
      { from: 1, to: 5, order: 'network' },
      { from: 1, to: 6, order: 'network' },
      { from: 1, to: 7, order: 'network' },
    ],
  },

  baso4: {
    compoundId: 'baso4',
    representation: 'ionic_lattice',
    geometrySummary: 'Heavy Ba²⁺ cation tightly bound to tetrahedral SO₄²⁻ anion (S–O 1.49 Å, Ba···O 2.44 Å)',
    unitCellNote: 'Barite orthorhombic BaSO₄ motif; high lattice energy makes it practically insoluble.',
    source: 'ICSD Barite BaSO₄ / PubChem CID 24414',
    atoms: [
      { id: 'Ba1', atomicNumber: 56, symbol: 'Ba', x: -1.96, y: 0.0, z: 0.0, role: 'Heavy Ba²⁺ radiopaque ion' },
      { id: 'S1', atomicNumber: 16, symbol: 'S', x: 1.05, y: 0.0, z: 0.0, role: 'Sulfate S(VI)' },
      { id: 'O1', atomicNumber: 8, symbol: 'O', x: 0.19, y: 0.86, z: 0.86, role: 'Coordinating O' },
      { id: 'O2', atomicNumber: 8, symbol: 'O', x: 0.19, y: -0.86, z: -0.86, role: 'Coordinating O' },
      { id: 'O3', atomicNumber: 8, symbol: 'O', x: 1.91, y: 0.86, z: -0.86, role: 'Terminal S=O' },
      { id: 'O4', atomicNumber: 8, symbol: 'O', x: 1.91, y: -0.86, z: 0.86, role: 'Terminal S=O' },
    ],
    bonds: [
      { from: 1, to: 2, order: 1 },
      { from: 1, to: 3, order: 1 },
      { from: 1, to: 4, order: 2 },
      { from: 1, to: 5, order: 2 },
      { from: 0, to: 2, order: 'ionic' },
      { from: 0, to: 3, order: 'ionic' },
    ],
  },
};

export function getCompoundStructure3D(compoundId: string): CompoundStructure3D | null {
  return COMPOUND_STRUCTURES[compoundId] ?? null;
}
