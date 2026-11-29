import React, { useMemo, useState } from 'react';
import { Calculator, Eye, Glasses, Microscope, SlidersHorizontal, Sparkles } from 'lucide-react';

export type OpticalDeviceKind =
  | 'concave_mirror'
  | 'convex_mirror'
  | 'convex_lens'
  | 'concave_lens';

export type VisionDefectKind = 'miopi' | 'hipermetropi';

export interface GeometricOpticsResult {
  device: OpticalDeviceKind;
  deviceLabel: string;
  isMirror: boolean;
  isConverging: boolean;
  focalLengthCm: number;
  objectDistCm: number;
  objectHeightCm: number;
  imageDistCm: number | null;
  isAtInfinity: boolean;
  magnificationSigned: number | null;
  magnificationAbs: number | null;
  imageHeightCm: number | null;
  powerDioptri: number;
  objectRoomLabel: string;
  imageRoomLabel: string;
  esbachSumNote: string;
  isReal: boolean;
  isUpright: boolean;
  sizeLabel: string;
  propertiesSummary: string;
  steps: string[];
}

export interface VisionDefectInput {
  defect: VisionDefectKind;
  punctumRemotumCm?: number; // Titik jauh penderita Miopi (cm)
  punctumProximumCm?: number; // Titik dekat penderita Hipermetropi (cm)
  normalReadingCm?: number; // Jarak baca normal s_n (default 25 cm)
}

export interface VisionDefectResult {
  defect: VisionDefectKind;
  title: string;
  lensType: string;
  powerDioptri: number;
  focalLengthCm: number | null;
  formulaLabel: string;
  steps: string[];
}

export const OPTICAL_DEVICE_META: Array<{
  id: OpticalDeviceKind;
  label: string;
  shortLabel: string;
  signTag: string;
  isMirror: boolean;
  isConverging: boolean;
  accentHex: string;
}> = [
  {
    id: 'concave_mirror',
    label: 'Cermin Cekung (Konkaf)',
    shortLabel: 'Cermin Cekung',
    signTag: 'f (+)',
    isMirror: true,
    isConverging: true,
    accentHex: '#38BDF8',
  },
  {
    id: 'convex_mirror',
    label: 'Cermin Cembung (Konveks)',
    shortLabel: 'Cermin Cembung',
    signTag: 'f (−)',
    isMirror: true,
    isConverging: false,
    accentHex: '#F59E0B',
  },
  {
    id: 'convex_lens',
    label: 'Lensa Cembung (Positif)',
    shortLabel: 'Lensa Cembung',
    signTag: 'f (+)',
    isMirror: false,
    isConverging: true,
    accentHex: '#34D399',
  },
  {
    id: 'concave_lens',
    label: 'Lensa Cekung (Negatif)',
    shortLabel: 'Lensa Cekung',
    signTag: 'f (−)',
    isMirror: false,
    isConverging: false,
    accentHex: '#A78BFA',
  },
];

function fmtSigned(val: number, digits = 2): string {
  const fixed = Math.abs(val) < 1e-9 ? (0).toFixed(digits) : val.toFixed(digits);
  return val > 0 ? `+${fixed}` : fixed;
}

export function computeGeometricOpticsState(
  device: OpticalDeviceKind,
  focalMagCm: number,
  objectDistCm: number,
  objectHeightCm = 4
): GeometricOpticsResult {
  const meta = OPTICAL_DEVICE_META.find((m) => m.id === device) ?? OPTICAL_DEVICE_META[0];
  const safeFMag = Math.max(1, Math.abs(focalMagCm));
  const s = Math.max(1, objectDistCm);
  const h = Math.max(0.5, objectHeightCm);
  const f = meta.isConverging ? safeFMag : -safeFMag;
  const powerDioptri = 100 / f;

  // Focal singularity: s == f on converging mirror/lens -> image at infinity
  const isAtInfinity = meta.isConverging && Math.abs(s - f) < 0.05;

  if (isAtInfinity) {
    return {
      device,
      deviceLabel: meta.label,
      isMirror: meta.isMirror,
      isConverging: meta.isConverging,
      focalLengthCm: f,
      objectDistCm: s,
      objectHeightCm: h,
      imageDistCm: null,
      isAtInfinity: true,
      magnificationSigned: null,
      magnificationAbs: null,
      imageHeightCm: null,
      powerDioptri,
      objectRoomLabel: 'Tepat di Titik Fokus (F)',
      imageRoomLabel: 'Di Tak Hingga (∞)',
      esbachSumNote: 'Sinar pantul/bias sejajar — tidak berpotongan (s′ = ∞)',
      isReal: false,
      isUpright: false,
      sizeLabel: 'Tak Terhingga',
      propertiesSummary: 'Bayangan di Tak Hingga (Sinar Sejajar)',
      steps: [
        `Diketahui: f = ${fmtSigned(f, 1)} cm, s = ${s.toFixed(1)} cm, h = ${h.toFixed(1)} cm`,
        `1/s′ = 1/f − 1/s = 1/(${f.toFixed(1)}) − 1/(${s.toFixed(1)}) = 0`,
        `Karena 1/s′ = 0, maka s′ = ∞ (berkas sinar keluar sejajar seperti lampu sorot).`,
      ],
    };
  }

  const sPrime = (f * s) / (s - f);
  const magSigned = -sPrime / s;
  const magAbs = Math.abs(magSigned);
  const hPrime = magSigned * h;

  const isReal = sPrime > 0;
  const isUpright = magSigned > 0;
  const sizeLabel =
    magAbs > 1.03 ? 'Diperbesar' : magAbs < 0.97 ? 'Diperkecil' : 'Sama Besar';
  const natureLabel = isReal ? 'Nyata' : 'Maya';
  const orientLabel = isUpright ? 'Tegak' : 'Terbalik';
  const propertiesSummary = `${natureLabel}, ${orientLabel}, ${sizeLabel}`;

  let objectRoomLabel = 'Depan Elemen';
  let imageRoomLabel = 'Ruang IV';
  let esbachSumNote = 'Divergen: selalu membentuk bayangan Maya, Tegak, Diperkecil';

  if (meta.isConverging) {
    const eps = 0.08;
    if (s < f - eps) {
      objectRoomLabel = 'Ruang I (0 < s < f)';
      imageRoomLabel = 'Ruang IV (Maya)';
      esbachSumNote = 'Dalil Esbach: Ruang Benda (I) + Ruang Bayangan (IV) = 5';
    } else if (s < 2 * f - eps) {
      objectRoomLabel = 'Ruang II (f < s < 2f)';
      imageRoomLabel = 'Ruang III (s′ > 2f)';
      esbachSumNote = 'Dalil Esbach: Ruang Benda (II) + Ruang Bayangan (III) = 5';
    } else if (Math.abs(s - 2 * f) <= eps) {
      objectRoomLabel = meta.isMirror ? 'Tepat di R (s = 2f)' : 'Tepat di 2F (s = 2f)';
      imageRoomLabel = meta.isMirror ? 'Tepat di R (s′ = 2f)' : 'Tepat di 2F′ (s′ = 2f)';
      esbachSumNote = 'Benda tepat di jari-jari kelengkungan (2f) → bayangan sama besar (M = 1×)';
    } else {
      objectRoomLabel = 'Ruang III (s > 2f)';
      imageRoomLabel = 'Ruang II (f < s′ < 2f)';
      esbachSumNote = 'Dalil Esbach: Ruang Benda (III) + Ruang Bayangan (II) = 5';
    }
  } else {
    objectRoomLabel = meta.isMirror ? 'Di Depan Cermin (Ruang IV)' : 'Di Depan Lensa';
    imageRoomLabel = meta.isMirror
      ? 'Ruang I (Belakang Cermin, |s′| < |f|)'
      : 'Ruang IV (Depan Lensa, |s′| < |f|)';
    esbachSumNote = meta.isMirror
      ? 'Cermin Cembung (f < 0): bayangan selalu di belakang cermin antara O dan F'
      : 'Lensa Cekung (f < 0): bayangan selalu di sisi benda antara O dan F';
  }

  const steps = [
    `Diketahui: f = ${fmtSigned(f, 1)} cm, s = ${s.toFixed(1)} cm, h = ${h.toFixed(1)} cm`,
    `1/s′ = 1/f − 1/s = 1/(${f.toFixed(1)}) − 1/(${s.toFixed(1)}) = ${(1 / f - 1 / s).toFixed(4)} cm⁻¹`,
    `s′ = (f · s) / (s − f) = (${f.toFixed(1)} × ${s.toFixed(1)}) / (${(s - f).toFixed(1)}) = ${fmtSigned(sPrime, 2)} cm (${natureLabel})`,
    `M = |−s′ / s| = |${fmtSigned(magSigned, 2)}| = ${magAbs.toFixed(2)}×  →  h′ = M · h = ${fmtSigned(hPrime, 2)} cm`,
    meta.isMirror
      ? `Jari-jari kelengkungan: R = 2f = ${fmtSigned(2 * f, 1)} cm`
      : `Kekuatan Lensa: P = 100 / f = 100 / (${f.toFixed(1)}) = ${fmtSigned(powerDioptri, 2)} Dioptri`,
  ];

  return {
    device,
    deviceLabel: meta.label,
    isMirror: meta.isMirror,
    isConverging: meta.isConverging,
    focalLengthCm: f,
    objectDistCm: s,
    objectHeightCm: h,
    imageDistCm: sPrime,
    isAtInfinity: false,
    magnificationSigned: magSigned,
    magnificationAbs: magAbs,
    imageHeightCm: hPrime,
    powerDioptri,
    objectRoomLabel,
    imageRoomLabel,
    esbachSumNote,
    isReal,
    isUpright,
    sizeLabel,
    propertiesSummary,
    steps,
  };
}

export function computeVisionDefectCorrection(input: VisionDefectInput): VisionDefectResult {
  if (input.defect === 'miopi') {
    const pr = Math.max(15, input.punctumRemotumCm ?? 200);
    const powerDioptri = -100 / pr;
    const focalLengthCm = -pr;
    return {
      defect: 'miopi',
      title: 'Koreksi Miopi (Rabun Jauh)',
      lensType: 'Lensa Cekung (Negatif / Divergen)',
      powerDioptri,
      focalLengthCm,
      formulaLabel: 'P = −100 / PR',
      steps: [
        `Diketahui titik jauh mata penderita (PR) = ${pr.toFixed(0)} cm (s = ∞, s′ = −PR).`,
        `P = −100 / PR = −100 / ${pr.toFixed(0)} = ${fmtSigned(powerDioptri, 2)} Dioptri`,
        `Jarak fokus lensa: f = 100 / P = ${focalLengthCm.toFixed(1)} cm (Lensa Cekung).`,
      ],
    };
  }

  const sn = Math.max(20, input.normalReadingCm ?? 25);
  const pp = Math.max(sn + 1, input.punctumProximumCm ?? 50);
  const powerDioptri = 100 / sn - 100 / pp;
  const focalLengthCm = Math.abs(powerDioptri) > 1e-6 ? 100 / powerDioptri : null;
  return {
    defect: 'hipermetropi',
    title: 'Koreksi Hipermetropi (Rabun Dekat)',
    lensType: 'Lensa Cembung (Positif / Konvergen)',
    powerDioptri,
    focalLengthCm,
    formulaLabel: 'P = 100/sₙ − 100/PP',
    steps: [
      `Diketahui jarak baca normal sₙ = ${sn.toFixed(0)} cm, titik dekat mata (PP) = ${pp.toFixed(0)} cm.`,
      `P = (100 / ${sn.toFixed(0)}) − (100 / ${pp.toFixed(0)}) = ${(100 / sn).toFixed(2)} − ${(100 / pp).toFixed(2)} = ${fmtSigned(powerDioptri, 2)} Dioptri`,
      focalLengthCm !== null
        ? `Jarak fokus lensa: f = 100 / P = +${focalLengthCm.toFixed(1)} cm (Lensa Cembung).`
        : 'Tidak memerlukan koreksi daya lensa.',
    ],
  };
}

// ---------------------------------------------------------------------------
// INTERACTIVE 4-ELEMENT RAY DIAGRAM SVG (HIGH CLARITY, MATHEMATICALLY EXACT)
// ---------------------------------------------------------------------------
const InteractiveRayDiagramSVG: React.FC<{
  device: OpticalDeviceKind;
  focalMagCm: number;
  objectDistCm: number;
  result: GeometricOpticsResult;
}> = ({ device, focalMagCm, objectDistCm, result }) => {
  const W = 760;
  const H = 310;
  const cx = 380; // Optical center O
  const cy = 166; // Optical axis Y
  const pxPerCm = 6.2; // 1 cm = 6.2 SVG units -> +-56 cm span

  const fPx = focalMagCm * pxPerCm;
  const twoFPx = 2 * fPx;
  const objHeightPx = 56;

  // Object always stands on the left side of the optical element (standard physics textbook convention)
  const objX = Math.max(36, cx - objectDistCm * pxPerCm);
  const objTopY = cy - objHeightPx;

  // Compute physical image X/Y in SVG coordinates
  // Mirrors: real image (s' > 0) is on the LEFT (cx - s'*scale), virtual (s' < 0) is on the RIGHT (cx - s'*scale)
  // Lenses:  real image (s' > 0) is on the RIGHT (cx + s'*scale), virtual (s' < 0) is on the LEFT (cx + s'*scale)
  const rawImgX =
    result.imageDistCm === null
      ? null
      : result.isMirror
        ? cx - result.imageDistCm * pxPerCm
        : cx + result.imageDistCm * pxPerCm;

  const rawImgTopY =
    result.magnificationSigned === null ? null : cy - result.magnificationSigned * objHeightPx;

  const imgInView =
    rawImgX !== null &&
    rawImgTopY !== null &&
    rawImgX >= 18 &&
    rawImgX <= W - 18 &&
    rawImgTopY >= 16 &&
    rawImgTopY <= H - 18;

  // Helper to extend a ray line from (x1, y1) through (x2, y2) to targetX
  const yAtX = (x1: number, y1: number, x2: number, y2: number, targetX: number): number => {
    const dx = x2 - x1;
    if (Math.abs(dx) < 1e-4) return y1;
    return y1 + ((y2 - y1) * (targetX - x1)) / dx;
  };

  // Focus positions in SVG
  const leftF = cx - fPx;
  const left2F = cx - twoFPx;
  const rightF = cx + fPx;
  const right2F = cx + twoFPx;

  // Build exact 3 special rays per device
  const renderRays = () => {
    const leftEdge = 24;
    const rightEdge = W - 24;

    if (device === 'concave_mirror') {
      // Sinar 1 (Sky): Parallel to axis -> hits mirror (cx, objTopY) -> reflects through leftF to leftEdge
      const r1OutY = yAtX(cx, objTopY, leftF, cy, leftEdge);
      const r1VirtY = yAtX(cx, objTopY, leftF, cy, rightEdge);

      // Sinar 2 (Emerald): Through leftF -> hits mirror -> reflects parallel to axis
      const hit2Y =
        Math.abs(objX - leftF) > 2 ? yAtX(objX, objTopY, leftF, cy, cx) : null;
      const showRay2 = hit2Y !== null && hit2Y > 24 && hit2Y < H - 24;

      // Sinar 3 (Amber): Through center of curvature R (left2F, cy) -> reflects back along same path
      const hit3Y =
        Math.abs(objX - left2F) > 2 ? yAtX(objX, objTopY, left2F, cy, cx) : null;
      const showRay3 = hit3Y !== null && hit3Y > 20 && hit3Y < H - 20;
      const r3VirtY = showRay3 && hit3Y !== null ? yAtX(left2F, cy, cx, hit3Y, rightEdge) : cy;

      return (
        <g>
          {/* Ray 1 */}
          <polyline
            points={`${objX},${objTopY} ${cx},${objTopY} ${leftEdge},${r1OutY}`}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.2"
          />
          {!result.isReal && !result.isAtInfinity && (
            <line
              x1={cx}
              y1={objTopY}
              x2={rightEdge}
              y2={r1VirtY}
              stroke="#38BDF8"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              strokeOpacity="0.8"
            />
          )}

          {/* Ray 2 */}
          {showRay2 && hit2Y !== null && (
            <>
              <polyline
                points={`${objX},${objTopY} ${cx},${hit2Y} ${leftEdge},${hit2Y}`}
                fill="none"
                stroke="#34D399"
                strokeWidth="2.1"
              />
              {!result.isReal && !result.isAtInfinity && (
                <line
                  x1={cx}
                  y1={hit2Y}
                  x2={rightEdge}
                  y2={hit2Y}
                  stroke="#34D399"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                  strokeOpacity="0.8"
                />
              )}
            </>
          )}

          {/* Ray 3 (via vertex O as fallback if R is too steep, using law of reflection) */}
          {showRay3 && hit3Y !== null ? (
            <>
              <line
                x1={objX}
                y1={objTopY}
                x2={cx}
                y2={hit3Y}
                stroke="#F59E0B"
                strokeWidth="1.9"
              />
              {!result.isReal && !result.isAtInfinity && (
                <line
                  x1={cx}
                  y1={hit3Y}
                  x2={rightEdge}
                  y2={r3VirtY}
                  stroke="#F59E0B"
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                  strokeOpacity="0.8"
                />
              )}
            </>
          ) : (
            // Law of reflection at vertex O (always valid & crystal clear!)
            <>
              <polyline
                points={`${objX},${objTopY} ${cx},${cy} ${leftEdge},${yAtX(cx, cy, objX, cy + objHeightPx, leftEdge)}`}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.9"
              />
              {!result.isReal && !result.isAtInfinity && (
                <line
                  x1={cx}
                  y1={cy}
                  x2={rightEdge}
                  y2={yAtX(cx, cy, objX, cy + objHeightPx, rightEdge)}
                  stroke="#F59E0B"
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                  strokeOpacity="0.8"
                />
              )}
            </>
          )}
        </g>
      );
    }

    if (device === 'convex_mirror') {
      // Sinar 1 (Sky): Parallel -> hits mirror (cx, objTopY) -> diverges as if from rightF
      const r1OutY = yAtX(rightF, cy, cx, objTopY, leftEdge);
      // Sinar 2 (Emerald): Aimed toward rightF -> hits mirror -> reflects parallel to leftEdge
      const hit2Y = yAtX(objX, objTopY, rightF, cy, cx);
      // Sinar 3 (Amber): Aimed toward right2F (R) -> reflects back along itself
      const hit3Y = yAtX(objX, objTopY, right2F, cy, cx);

      return (
        <g>
          {/* Ray 1 */}
          <polyline
            points={`${objX},${objTopY} ${cx},${objTopY} ${leftEdge},${r1OutY}`}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.2"
          />
          <line
            x1={cx}
            y1={objTopY}
            x2={rightF}
            y2={cy}
            stroke="#38BDF8"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            strokeOpacity="0.85"
          />

          {/* Ray 2 */}
          <polyline
            points={`${objX},${objTopY} ${cx},${hit2Y} ${leftEdge},${hit2Y}`}
            fill="none"
            stroke="#34D399"
            strokeWidth="2.1"
          />
          <line
            x1={cx}
            y1={hit2Y}
            x2={rightF}
            y2={hit2Y}
            stroke="#34D399"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            strokeOpacity="0.85"
          />
          <line
            x1={cx}
            y1={hit2Y}
            x2={rightF}
            y2={cy}
            stroke="#34D399"
            strokeWidth="1.1"
            strokeDasharray="2 3"
            strokeOpacity="0.45"
          />

          {/* Ray 3 */}
          <line x1={objX} y1={objTopY} x2={cx} y2={hit3Y} stroke="#F59E0B" strokeWidth="1.9" />
          <line
            x1={cx}
            y1={hit3Y}
            x2={right2F}
            y2={cy}
            stroke="#F59E0B"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            strokeOpacity="0.85"
          />
        </g>
      );
    }

    if (device === 'convex_lens') {
      // Sinar 1 (Sky): Parallel -> refracts through rightF (F2)
      const r1OutY = yAtX(cx, objTopY, rightF, cy, rightEdge);
      const r1VirtY = yAtX(cx, objTopY, rightF, cy, leftEdge);

      // Sinar 2 (Emerald): Straight through optical center O (cx, cy)
      const r2OutY = yAtX(objX, objTopY, cx, cy, rightEdge);
      const r2VirtY = yAtX(objX, objTopY, cx, cy, leftEdge);

      // Sinar 3 (Amber): Through leftF (F1) -> hits lens -> refracts parallel
      const hit3Y =
        Math.abs(objX - leftF) > 2 ? yAtX(objX, objTopY, leftF, cy, cx) : null;
      const showRay3 = hit3Y !== null && hit3Y > 24 && hit3Y < H - 24;

      return (
        <g>
          {/* Ray 1 */}
          <polyline
            points={`${objX},${objTopY} ${cx},${objTopY} ${rightEdge},${r1OutY}`}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.2"
          />
          {!result.isReal && !result.isAtInfinity && (
            <line
              x1={cx}
              y1={objTopY}
              x2={leftEdge}
              y2={r1VirtY}
              stroke="#38BDF8"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              strokeOpacity="0.85"
            />
          )}

          {/* Ray 2 */}
          <line
            x1={objX}
            y1={objTopY}
            x2={rightEdge}
            y2={r2OutY}
            stroke="#34D399"
            strokeWidth="2.1"
          />
          {!result.isReal && !result.isAtInfinity && (
            <line
              x1={objX}
              y1={objTopY}
              x2={leftEdge}
              y2={r2VirtY}
              stroke="#34D399"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              strokeOpacity="0.85"
            />
          )}

          {/* Ray 3 */}
          {showRay3 && hit3Y !== null && (
            <>
              <polyline
                points={`${objX},${objTopY} ${cx},${hit3Y} ${rightEdge},${hit3Y}`}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.9"
              />
              {!result.isReal && !result.isAtInfinity && (
                <line
                  x1={cx}
                  y1={hit3Y}
                  x2={leftEdge}
                  y2={hit3Y}
                  stroke="#F59E0B"
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                  strokeOpacity="0.8"
                />
              )}
            </>
          )}
        </g>
      );
    }

    // concave_lens
    // Sinar 1 (Sky): Parallel -> diverges as if from leftF (F1)
    const r1OutY = yAtX(leftF, cy, cx, objTopY, rightEdge);
    // Sinar 2 (Emerald): Straight through optical center O
    const r2OutY = yAtX(objX, objTopY, cx, cy, rightEdge);
    // Sinar 3 (Amber): Aimed toward rightF -> refracts parallel to axis
    const hit3Y = yAtX(objX, objTopY, rightF, cy, cx);

    return (
      <g>
        {/* Ray 1 */}
        <polyline
          points={`${objX},${objTopY} ${cx},${objTopY} ${rightEdge},${r1OutY}`}
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.2"
        />
        <line
          x1={leftF}
          y1={cy}
          x2={cx}
          y2={objTopY}
          stroke="#38BDF8"
          strokeWidth="1.5"
          strokeDasharray="5 4"
          strokeOpacity="0.85"
        />

        {/* Ray 2 */}
        <line
          x1={objX}
          y1={objTopY}
          x2={rightEdge}
          y2={r2OutY}
          stroke="#34D399"
          strokeWidth="2.1"
        />

        {/* Ray 3 */}
        <polyline
          points={`${objX},${objTopY} ${cx},${hit3Y} ${rightEdge},${hit3Y}`}
          fill="none"
          stroke="#F59E0B"
          strokeWidth="1.9"
        />
        <line
          x1={cx}
          y1={hit3Y}
          x2={leftF}
          y2={hit3Y}
          stroke="#F59E0B"
          strokeWidth="1.5"
          strokeDasharray="5 4"
          strokeOpacity="0.85"
        />
        <line
          x1={cx}
          y1={hit3Y}
          x2={rightF}
          y2={cy}
          stroke="#F59E0B"
          strokeWidth="1.1"
          strokeDasharray="2 3"
          strokeOpacity="0.45"
        />
      </g>
    );
  };

  // Room bands (Dalil Esbach)
  const renderRoomBands = () => {
    if (device === 'concave_mirror' || device === 'convex_lens') {
      return (
        <g fontSize="10" fontFamily="ui-monospace, monospace" fill="#64748B">
          <rect x="20" y="22" width={Math.max(10, left2F - 20)} height={H - 44} fill="#38BDF8" fillOpacity="0.03" />
          <rect x={left2F} y="22" width={fPx} height={H - 44} fill="#34D399" fillOpacity="0.04" />
          <rect x={leftF} y="22" width={fPx} height={H - 44} fill="#F59E0B" fillOpacity="0.05" />
          <rect x={cx} y="22" width={W - cx - 20} height={H - 44} fill="#A78BFA" fillOpacity="0.03" />

          <text x={Math.max(54, (20 + left2F) / 2)} y="37" textAnchor="middle" fill="#94A3B8">
            RUANG III
          </text>
          <text x={(left2F + leftF) / 2} y="37" textAnchor="middle" fill="#6EE7B7">
            RUANG II
          </text>
          <text x={(leftF + cx) / 2} y="37" textAnchor="middle" fill="#FDE68A">
            RUANG I
          </text>
          <text x={(cx + W - 20) / 2} y="37" textAnchor="middle" fill="#C4B5FD">
            {device === 'concave_mirror' ? 'RUANG IV (Belakang Cermin · Maya)' : 'SISI BAYANGAN NYATA (F′ / 2F′)'}
          </text>
        </g>
      );
    }

    return (
      <g fontSize="10" fontFamily="ui-monospace, monospace" fill="#94A3B8">
        <rect x="20" y="22" width={cx - 20} height={H - 44} fill="#38BDF8" fillOpacity="0.03" />
        <rect x={cx} y="22" width={W - cx - 20} height={H - 44} fill="#F59E0B" fillOpacity="0.04" />
        <text x={cx / 2} y="37" textAnchor="middle" fill="#94A3B8">
          {device === 'convex_mirror' ? 'DEPAN CERMIN (BENDA · RUANG IV)' : 'SISI BENDA & BAYANGAN MAYA'}
        </text>
        <text x={(cx + W - 20) / 2} y="37" textAnchor="middle" fill="#FDE68A">
          {device === 'convex_mirror' ? 'BELAKANG CERMIN (F & R MAYA)' : 'SISI TRANSMISI SINAR BIAS'}
        </text>
      </g>
    );
  };

  // Optical element graphic at cx
  const renderOpticalElement = () => {
    const top = 46;
    const bot = H - 36;
    if (device === 'concave_mirror') {
      // Reflective surface faces LEFT, hatched back on RIGHT
      return (
        <g>
          <path
            d={`M ${cx - 10} ${top} Q ${cx + 16} ${cy} ${cx - 10} ${bot}`}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {Array.from({ length: 13 }).map((_, i) => {
            const t = i / 12;
            const y = top + 10 + t * (bot - top - 20);
            const curveX = cx + 3 - Math.pow((t - 0.5) * 2, 2) * 11;
            return (
              <line
                key={i}
                x1={curveX + 2}
                y1={y}
                x2={curveX + 11}
                y2={y - 6}
                stroke="#64748B"
                strokeWidth="1.4"
              />
            );
          })}
          <line x1={cx} y1={top} x2={cx} y2={bot} stroke="#38BDF8" strokeOpacity="0.22" strokeDasharray="3 3" />
        </g>
      );
    }

    if (device === 'convex_mirror') {
      // Reflective surface bulges LEFT, hatched back on RIGHT
      return (
        <g>
          <path
            d={`M ${cx + 10} ${top} Q ${cx - 16} ${cy} ${cx + 10} ${bot}`}
            fill="none"
            stroke="#F59E0B"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {Array.from({ length: 13 }).map((_, i) => {
            const t = i / 12;
            const y = top + 10 + t * (bot - top - 20);
            const curveX = cx - 2 + Math.pow((t - 0.5) * 2, 2) * 11;
            return (
              <line
                key={i}
                x1={curveX + 2}
                y1={y}
                x2={curveX + 11}
                y2={y - 6}
                stroke="#64748B"
                strokeWidth="1.4"
              />
            );
          })}
          <line x1={cx} y1={top} x2={cx} y2={bot} stroke="#F59E0B" strokeOpacity="0.22" strokeDasharray="3 3" />
        </g>
      );
    }

    if (device === 'convex_lens') {
      return (
        <g>
          <path
            d={`M ${cx} ${top} Q ${cx + 22} ${cy} ${cx} ${bot} Q ${cx - 22} ${cy} ${cx} ${top} Z`}
            fill="#34D399"
            fillOpacity="0.18"
            stroke="#34D399"
            strokeWidth="2.4"
          />
          <line x1={cx} y1={top} x2={cx} y2={bot} stroke="#34D399" strokeOpacity="0.4" strokeDasharray="3 3" />
        </g>
      );
    }

    // concave_lens
    return (
      <g>
        <path
          d={`M ${cx - 14} ${top} L ${cx + 14} ${top} Q ${cx + 3} ${cy} ${cx + 14} ${bot} L ${cx - 14} ${bot} Q ${cx - 3} ${cy} ${cx - 14} ${top} Z`}
          fill="#A78BFA"
          fillOpacity="0.18"
          stroke="#A78BFA"
          strokeWidth="2.4"
        />
        <line x1={cx} y1={top} x2={cx} y2={bot} stroke="#A78BFA" strokeOpacity="0.4" strokeDasharray="3 3" />
      </g>
    );
  };

  // Focal markers on optical axis
  const markers = result.isMirror
    ? device === 'concave_mirror'
      ? [
          { x: left2F, lbl: 'R (2F)' },
          { x: leftF, lbl: 'F' },
          { x: cx, lbl: 'O' },
        ]
      : [
          { x: cx, lbl: 'O' },
          { x: rightF, lbl: 'F' },
          { x: right2F, lbl: 'R (2F)' },
        ]
    : [
        { x: left2F, lbl: '2F₁' },
        { x: leftF, lbl: 'F₁' },
        { x: cx, lbl: 'O' },
        { x: rightF, lbl: 'F₂' },
        { x: right2F, lbl: '2F₂' },
      ];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto rounded-xl bg-[#040914] border border-white/12 select-none"
      role="img"
      aria-label={`Diagram sinar istimewa ${result.deviceLabel}`}
    >
      <defs>
        <clipPath id="optics-diagram-clip">
          <rect x="16" y="16" width={W - 32} height={H - 32} rx="8" />
        </clipPath>
      </defs>

      {/* Subtle grid */}
      <g stroke="#1E293B" strokeWidth="0.7" opacity="0.55">
        {Array.from({ length: 18 }).map((_, idx) => (
          <line key={`vx-${idx}`} x1={40 * (idx + 1)} y1="16" x2={40 * (idx + 1)} y2={H - 16} />
        ))}
        {Array.from({ length: 7 }).map((_, idx) => (
          <line key={`hy-${idx}`} x1="16" y1={40 * (idx + 1)} x2={W - 16} y2={40 * (idx + 1)} />
        ))}
      </g>

      <g clipPath="url(#optics-diagram-clip)">
        {renderRoomBands()}

        {/* Optical Axis */}
        <line
          x1="16"
          y1={cy}
          x2={W - 16}
          y2={cy}
          stroke="#64748B"
          strokeWidth="1.5"
          strokeDasharray="6 4"
        />

        {/* Optical Element */}
        {renderOpticalElement()}

        {/* 3 Special Rays */}
        {renderRays()}

        {/* Focal & Center Markers */}
        {markers.map((m) =>
          m.x >= 24 && m.x <= W - 24 ? (
            <g key={m.lbl}>
              <circle
                cx={m.x}
                cy={cy}
                r={m.lbl === 'O' ? 3.5 : 4}
                fill={m.lbl === 'O' ? '#E2E8F0' : '#F59E0B'}
              />
              <text
                x={m.x}
                y={cy + 18}
                textAnchor="middle"
                fill={m.lbl === 'O' ? '#E2E8F0' : '#FDE68A'}
                fontSize="11"
                fontWeight="700"
                fontFamily="ui-monospace, monospace"
              >
                {m.lbl}
              </text>
            </g>
          ) : null
        )}

        {/* Object Arrow (Benda) */}
        <g>
          <line x1={objX} y1={cy} x2={objX} y2={objTopY + 6} stroke="#F8FAFC" strokeWidth="3.2" />
          <polygon
            points={`${objX},${objTopY} ${objX - 6},${objTopY + 11} ${objX + 6},${objTopY + 11}`}
            fill="#F8FAFC"
          />
          <rect x={objX - 24} y={objTopY - 22} width="48" height="16" rx="4" fill="#0F172A" fillOpacity="0.9" stroke="#F8FAFC" strokeOpacity="0.35" />
          <text
            x={objX}
            y={objTopY - 11}
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="10"
            fontWeight="700"
          >
            Benda
          </text>
        </g>

        {/* Image Arrow (Bayangan) */}
        {!result.isAtInfinity && rawImgX !== null && rawImgTopY !== null && (
          imgInView ? (
            <g>
              <line
                x1={rawImgX}
                y1={cy}
                x2={rawImgX}
                y2={rawImgTopY + (rawImgTopY < cy ? 6 : -6)}
                stroke={result.isReal ? '#FB7185' : '#C4B5FD'}
                strokeWidth="3.2"
                strokeDasharray={result.isReal ? undefined : '5 3'}
              />
              <polygon
                points={
                  rawImgTopY < cy
                    ? `${rawImgX},${rawImgTopY} ${rawImgX - 6},${rawImgTopY + 11} ${rawImgX + 6},${rawImgTopY + 11}`
                    : `${rawImgX},${rawImgTopY} ${rawImgX - 6},${rawImgTopY - 11} ${rawImgX + 6},${rawImgTopY - 11}`
                }
                fill={result.isReal ? '#FB7185' : '#C4B5FD'}
              />
              <rect
                x={rawImgX - 34}
                y={rawImgTopY < cy ? rawImgTopY - 22 : rawImgTopY + 7}
                width="68"
                height="16"
                rx="4"
                fill="#0F172A"
                fillOpacity="0.92"
                stroke={result.isReal ? '#FB7185' : '#C4B5FD'}
                strokeOpacity="0.55"
              />
              <text
                x={rawImgX}
                y={rawImgTopY < cy ? rawImgTopY - 11 : rawImgTopY + 18}
                textAnchor="middle"
                fill={result.isReal ? '#FDA4AF' : '#DDD6FE'}
                fontSize="10"
                fontWeight="700"
              >
                {result.isReal ? 'Bayangan' : 'Maya'}
              </text>
            </g>
          ) : (
            <g>
              <rect
                x={W - 246}
                y={H - 44}
                width="224"
                height="22"
                rx="6"
                fill="#0F172A"
                fillOpacity="0.92"
                stroke="#FB7185"
                strokeOpacity="0.5"
              />
              <text
                x={W - 134}
                y={H - 29}
                textAnchor="middle"
                fill="#FDA4AF"
                fontSize="10.5"
                fontFamily="ui-monospace, monospace"
              >
                Bayangan di luar frame (s′ = {fmtSigned(result.imageDistCm ?? 0, 1)} cm)
              </text>
            </g>
          )
        )}

        {result.isAtInfinity && (
          <g>
            <rect
              x={W / 2 - 148}
              y={H - 44}
              width="296"
              height="24"
              rx="6"
              fill="#0F172A"
              fillOpacity="0.94"
              stroke="#38BDF8"
              strokeOpacity="0.6"
            />
            <text
              x={W / 2}
              y={H - 28}
              textAnchor="middle"
              fill="#7DD3FC"
              fontSize="11"
              fontWeight="700"
            >
              Benda tepat di F → Sinar sejajar (Bayangan di ∞)
            </text>
          </g>
        )}
      </g>
    </svg>
  );
};

const SPECIAL_RAYS_TEXT: Record<OpticalDeviceKind, [string, string, string]> = {
  concave_mirror: [
    'Sinar 1 (Biru): Datang sejajar sumbu utama → dipantulkan melalui titik fokus (F).',
    'Sinar 2 (Hijau): Datang melalui titik fokus (F) → dipantulkan sejajar sumbu utama.',
    'Sinar 3 (Kuning): Datang melalui pusat kelengkungan (R) / titik puncak O → dipantulkan kembali simetris.',
  ],
  convex_mirror: [
    'Sinar 1 (Biru): Datang sejajar sumbu utama → dipantulkan seolah-olah berasal dari fokus maya (F).',
    'Sinar 2 (Hijau): Datang menuju titik fokus maya (F) → dipantulkan sejajar sumbu utama.',
    'Sinar 3 (Kuning): Datang menuju pusat kelengkungan (R) → dipantulkan kembali melalui jalur yang sama.',
  ],
  convex_lens: [
    'Sinar 1 (Biru): Datang sejajar sumbu utama → dibiaskan melalui titik fokus aktif (F₂).',
    'Sinar 2 (Hijau): Datang melalui pusat optik (O) → diteruskan lurus tanpa dibiaskan.',
    'Sinar 3 (Kuning): Datang melalui titik fokus depan (F₁) → dibiaskan sejajar sumbu utama.',
  ],
  concave_lens: [
    'Sinar 1 (Biru): Datang sejajar sumbu utama → dibiaskan menyebar seolah-olah berasal dari F₁.',
    'Sinar 2 (Hijau): Datang melalui pusat optik (O) → diteruskan lurus tanpa dibiaskan.',
    'Sinar 3 (Kuning): Datang menuju titik fokus belakang (F₂) → dibiaskan sejajar sumbu utama.',
  ],
};

const ESBACH_ROWS = [
  {
    posisi: 'Ruang III (s > 2f / > R)',
    bayangan: 'Ruang II (f < s′ < 2f)',
    sifat: 'Nyata, Terbalik, Diperkecil',
    contoh: 'Kamera, Mata manusia',
  },
  {
    posisi: 'Tepat di 2f (s = 2f = R)',
    bayangan: 'Tepat di 2f (s′ = 2f)',
    sifat: 'Nyata, Terbalik, Sama Besar',
    contoh: 'Mesin fotokopi 1:1',
  },
  {
    posisi: 'Ruang II (f < s < 2f)',
    bayangan: 'Ruang III (s′ > 2f)',
    sifat: 'Nyata, Terbalik, Diperbesar',
    contoh: 'Proyektor, Lensa objektif mikroskop',
  },
  {
    posisi: 'Tepat di Fokus (s = f)',
    bayangan: 'Tak Hingga (s′ = ∞)',
    sifat: 'Sinar sejajar (tidak berpotongan)',
    contoh: 'Lampu sorot / Mercusuar',
  },
  {
    posisi: 'Ruang I (s < f)',
    bayangan: 'Ruang IV (Maya)',
    sifat: 'Maya, Tegak, Diperbesar',
    contoh: 'Lup (Kaca pembesar), Cermin rias',
  },
  {
    posisi: 'Cermin Cembung / Lensa Cekung',
    bayangan: 'Ruang IV (0 < |s′| < |f|)',
    sifat: 'Selalu Maya, Tegak, Diperkecil',
    contoh: 'Spion kendaraan, Kacamata miopi',
  },
];

// ---------------------------------------------------------------------------
// MAIN EXPANDED OPTICS THEORY, INTERACTIVE DIAGRAMS & DUAL-TAB CALCULATOR
// ---------------------------------------------------------------------------
export const OpticsTheorySection: React.FC = () => {
  // Interactive Diagram state
  const [diagramDevice, setDiagramDevice] = useState<OpticalDeviceKind>('convex_lens');
  const [diagramFocalCm, setDiagramFocalCm] = useState<number>(14);
  const [diagramObjDistCm, setDiagramObjDistCm] = useState<number>(36);

  // Dual-Tab Calculator state
  const [calcTab, setCalcTab] = useState<'lens_mirror' | 'vision'>('lens_mirror');
  const [calcDevice, setCalcDevice] = useState<OpticalDeviceKind>('convex_lens');
  const [calcFocalCm, setCalcFocalCm] = useState<number>(12);
  const [calcObjDistCm, setCalcObjDistCm] = useState<number>(20);
  const [calcObjHeightCm, setCalcObjHeightCm] = useState<number>(4);

  // Eyeglass Defect Calculator state
  const [visionDefect, setVisionDefect] = useState<VisionDefectKind>('miopi');
  const [prCm, setPrCm] = useState<number>(200);
  const [ppCm, setPpCm] = useState<number>(50);
  const [snCm, setSnCm] = useState<number>(25);

  const diagramResult = useMemo(
    () => computeGeometricOpticsState(diagramDevice, diagramFocalCm, diagramObjDistCm, 4),
    [diagramDevice, diagramFocalCm, diagramObjDistCm]
  );

  const calcResult = useMemo(
    () => computeGeometricOpticsState(calcDevice, calcFocalCm, calcObjDistCm, calcObjHeightCm),
    [calcDevice, calcFocalCm, calcObjDistCm, calcObjHeightCm]
  );

  const visionResult = useMemo(
    () =>
      computeVisionDefectCorrection({
        defect: visionDefect,
        punctumRemotumCm: prCm,
        punctumProximumCm: ppCm,
        normalReadingCm: snCm,
      }),
    [visionDefect, prCm, ppCm, snCm]
  );

  const quickObjectZones = useMemo(() => {
    const f = diagramFocalCm;
    if (diagramDevice === 'concave_mirror' || diagramDevice === 'convex_lens') {
      return [
        { label: 'Ruang I (s < f)', value: Math.max(4, Math.round(f * 0.6)) },
        { label: 'Tepat di F', value: f },
        { label: 'Ruang II (f < s < 2f)', value: Math.round(f * 1.45) },
        { label: 'Tepat di 2F/R', value: f * 2 },
        { label: 'Ruang III (s > 2f)', value: Math.min(54, Math.round(f * 2.6)) },
      ];
    }
    return [
      { label: 'Dekat (0.7f)', value: Math.max(5, Math.round(f * 0.7)) },
      { label: 'Sedang (1.6f)', value: Math.round(f * 1.6) },
      { label: 'Jauh (2.8f)', value: Math.min(54, Math.round(f * 2.8)) },
    ];
  }, [diagramDevice, diagramFocalCm]);

  return (
    <div className="space-y-5">
      {/* ================================================================= */}
      {/* A. ENLARGED INTERACTIVE 4-ELEMENT RAY DIAGRAM STUDIO              */}
      {/* ================================================================= */}
      <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <SlidersHorizontal className="w-4 h-4 text-[#38BDF8]" />
            <span>Diagram Sinar Istimewa &amp; Pembentukan Bayangan Interaktif</span>
          </div>

          {/* 4 Switchable Optical Device Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {OPTICAL_DEVICE_META.map((item) => {
              const active = diagramDevice === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDiagramDevice(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#2563EB]/25 border-[#38BDF8]/75 text-[#E0F2FE]'
                      : 'bg-slate-900/75 border-white/10 text-[#94A3B8] hover:text-white hover:border-white/25'
                  }`}
                >
                  <span>{item.shortLabel}</span>
                  <span className="ml-1.5 font-mono text-[10px] opacity-80">{item.signTag}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Sliders + Quick Zone Presets */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center bg-slate-900/60 border border-white/8 rounded-xl p-3">
          <div className="lg:col-span-5 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD5E1]">Posisi Benda (s)</span>
              <span className="font-mono tabular-nums font-bold text-[#7DD3FC]">
                s = {diagramObjDistCm} cm
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={54}
              step={1}
              value={diagramObjDistCm}
              onChange={(e) => setDiagramObjDistCm(Number(e.target.value))}
              className="w-full accent-[#38BDF8] cursor-pointer"
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD5E1]">Jarak Fokus (|f|)</span>
              <span className="font-mono tabular-nums font-bold text-[#FDE68A]">
                f = {diagramResult.isConverging ? '+' : '−'}
                {diagramFocalCm} cm
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={20}
              step={1}
              value={diagramFocalCm}
              onChange={(e) => setDiagramFocalCm(Number(e.target.value))}
              className="w-full accent-[#F59E0B] cursor-pointer"
            />
          </div>

          <div className="lg:col-span-4 flex flex-wrap gap-1.5 justify-start lg:justify-end">
            {quickObjectZones.map((zone) => (
              <button
                key={zone.label}
                type="button"
                onClick={() => setDiagramObjDistCm(zone.value)}
                className={`px-2.5 py-1 rounded-md text-[10.5px] font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                  Math.abs(diagramObjDistCm - zone.value) <= 1
                    ? 'bg-[#38BDF8]/20 border-[#38BDF8]/70 text-[#E0F2FE]'
                    : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                }`}
              >
                {zone.label}
              </button>
            ))}
          </div>
        </div>

        {/* Enlarged Crisp SVG Ray Diagram */}
        <InteractiveRayDiagramSVG
          device={diagramDevice}
          focalMagCm={diagramFocalCm}
          objectDistCm={diagramObjDistCm}
          result={diagramResult}
        />

        {/* Live Telemetry Readout Under Diagram */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
          <div className="rounded-lg bg-slate-900/75 border border-white/10 px-3 py-2">
            <div className="text-[10.5px] text-[#94A3B8]">Jarak Bayangan (s′)</div>
            <div className="font-mono tabular-nums text-sm font-bold text-[#7DD3FC]">
              {diagramResult.isAtInfinity
                ? '∞ (Tak Hingga)'
                : `${fmtSigned(diagramResult.imageDistCm ?? 0, 1)} cm`}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/75 border border-white/10 px-3 py-2">
            <div className="text-[10.5px] text-[#94A3B8]">Perbesaran (M)</div>
            <div className="font-mono tabular-nums text-sm font-bold text-[#6EE7B7]">
              {diagramResult.magnificationAbs !== null
                ? `${diagramResult.magnificationAbs.toFixed(2)}× (${diagramResult.sizeLabel})`
                : '∞'}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/75 border border-white/10 px-3 py-2">
            <div className="text-[10.5px] text-[#94A3B8]">Letak Ruang</div>
            <div className="text-xs font-semibold text-[#FDE68A] leading-snug">
              {diagramResult.objectRoomLabel} → {diagramResult.imageRoomLabel}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/75 border border-white/10 px-3 py-2">
            <div className="text-[10.5px] text-[#94A3B8]">Sifat Bayangan</div>
            <div
              className={`text-xs font-bold ${
                diagramResult.isReal ? 'text-[#FDA4AF]' : 'text-[#DDD6FE]'
              }`}
            >
              {diagramResult.propertiesSummary}
            </div>
          </div>
        </div>

        {/* 3 Special Rays Legend + Esbach Quick Reference Table */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 pt-1">
          <div className="xl:col-span-5 rounded-xl bg-slate-900/65 border border-white/10 p-3 space-y-2">
            <div className="text-[11px] font-mono font-bold text-[#7DD3FC]">
              Aturan 3 Sinar Istimewa · {diagramResult.deviceLabel}
            </div>
            <ul className="space-y-1.5 text-[11.5px] text-[#CBD5E1] leading-snug">
              <li className="flex items-start gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#38BDF8] mt-1 shrink-0" />
                <span>{SPECIAL_RAYS_TEXT[diagramDevice][0]}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#34D399] mt-1 shrink-0" />
                <span>{SPECIAL_RAYS_TEXT[diagramDevice][1]}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B] mt-1 shrink-0" />
                <span>{SPECIAL_RAYS_TEXT[diagramDevice][2]}</span>
              </li>
            </ul>
            <div className="text-[11px] text-[#94A3B8] pt-1 border-t border-white/8">
              {diagramResult.esbachSumNote}. Garis <span className="text-[#CBD5E1] font-semibold">putus-putus</span> menandakan perpanjangan sinar maya.
            </div>
          </div>

          <div className="xl:col-span-7 overflow-x-auto rounded-xl bg-slate-900/65 border border-white/10 p-3">
            <div className="text-[11px] font-mono font-bold text-[#7DD3FC] mb-1.5">
              Ringkasan Dalil Esbach (Ruang Benda + Ruang Bayangan = 5)
            </div>
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-white/12 text-[#94A3B8] font-mono">
                  <th className="py-1.5 pr-3">Posisi Benda</th>
                  <th className="py-1.5 pr-3">Letak Bayangan</th>
                  <th className="py-1.5 pr-3">Sifat Bayangan</th>
                  <th className="py-1.5">Contoh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-[#CBD5E1]">
                {ESBACH_ROWS.map((r) => (
                  <tr key={r.posisi} className="hover:bg-white/[0.03]">
                    <td className="py-1.5 pr-3 font-semibold text-[#F4F1EA]">{r.posisi}</td>
                    <td className="py-1.5 pr-3 font-mono text-[10.5px]">{r.bayangan}</td>
                    <td className="py-1.5 pr-3 text-[#6EE7B7]">{r.sifat}</td>
                    <td className="py-1.5 text-[#94A3B8]">{r.contoh}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* B. MATERI MATA, CACAT MATA & ALAT OPTIK (RUANGGURU CURRICULUM)    */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Mata & 4 Cacat Mata */}
        <div className="xl:col-span-6 rounded-xl bg-slate-950/75 border border-white/10 p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <Eye className="w-4 h-4 text-[#38BDF8]" />
            <span>Mata Manusia &amp; 4 Jenis Cacat Mata (Koreksi Lensa)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-slate-900/75 border border-[#38BDF8]/30 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#F4F1EA]">Miopi (Rabun Jauh)</span>
                <span className="font-mono text-[10.5px] font-bold text-[#38BDF8]">Lensa Cekung (−)</span>
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-snug">
                Lensa mata terlalu cembung/bola mata terlalu panjang sehingga bayangan benda jauh jatuh <strong className="text-[#CBD5E1]">di depan retina</strong>.
              </p>
              <div className="font-mono text-[11px] text-[#7DD3FC] pt-1">P = −100 / PR (cm)</div>
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-[#34D399]/30 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#F4F1EA]">Hipermetropi (Rabun Dekat)</span>
                <span className="font-mono text-[10.5px] font-bold text-[#34D399]">Lensa Cembung (+)</span>
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-snug">
                Lensa mata terlalu pipih/bola mata terlalu pendek sehingga bayangan benda dekat jatuh <strong className="text-[#CBD5E1]">di belakang retina</strong>.
              </p>
              <div className="font-mono text-[11px] text-[#6EE7B7] pt-1">P = 100/sₙ − 100/PP (sₙ = 25 cm)</div>
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-[#F59E0B]/30 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#F4F1EA]">Presbiopi (Mata Tua)</span>
                <span className="font-mono text-[10.5px] font-bold text-[#F59E0B]">Lensa Bifokal</span>
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-snug">
                Elastisitas otot siliaris melemah seiring usia sehingga jarak dekat &amp; jauh sama-sama bergeser.
              </p>
              <div className="font-mono text-[11px] text-[#FDE68A] pt-1">Atas: Cekung (−) · Bawah: Cembung (+)</div>
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-[#A78BFA]/30 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#F4F1EA]">Astigmatisme (Silinder)</span>
                <span className="font-mono text-[10.5px] font-bold text-[#C4B5FD]">Lensa Silindris</span>
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-snug">
                Kelengkungan kornea tidak simetris sehingga garis vertikal dan horizontal tidak fokus bersamaan.
              </p>
              <div className="font-mono text-[11px] text-[#DDD6FE] pt-1">Koreksi sumbu silinder (Axis 0°–180°)</div>
            </div>
          </div>
        </div>

        {/* Alat Optik: Lup, Mikroskop, Teropong */}
        <div className="xl:col-span-6 rounded-xl bg-slate-950/75 border border-white/10 p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <Microscope className="w-4 h-4 text-[#34D399]" />
            <span>Alat Optik: Perbesaran (M) Akomodasi Maksimum vs. Tak Berakomodasi</span>
          </div>
          <div className="space-y-2.5">
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#F4F1EA]">1. Lup (Kaca Pembesar · 1 Lensa Cembung)</span>
                <span className="text-[10.5px] text-[#94A3B8]">Benda di Ruang I (s ≤ f)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                <div className="rounded-lg bg-slate-950/75 px-2.5 py-1.5 text-[#7DD3FC]">
                  Akomodasi Maks: M = (sₙ / f) + 1
                </div>
                <div className="rounded-lg bg-slate-950/75 px-2.5 py-1.5 text-[#6EE7B7]">
                  Tak Berakomodasi: M = sₙ / f
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#F4F1EA]">2. Mikroskop (Lensa Objektif + Lensa Okuler)</span>
                <span className="font-mono text-[10.5px] text-[#FDE68A]">M_tot = M_ob × M_ok</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                <div className="rounded-lg bg-slate-950/75 px-2.5 py-1.5 text-[#7DD3FC]">
                  Maks: M = |s′_ob/s_ob| × (sₙ/f_ok + 1)
                </div>
                <div className="rounded-lg bg-slate-950/75 px-2.5 py-1.5 text-[#6EE7B7]">
                  Tak Akom: M = |s′_ob/s_ob| × (sₙ/f_ok)
                </div>
              </div>
              <div className="text-[10.5px] font-mono text-[#94A3B8]">
                Panjang tubus: d = s′_ob + s_ok (tak berakomodasi: d = s′_ob + f_ok)
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#F4F1EA]">3. Teropong / Teleskop (Bintang &amp; Bumi)</span>
                <span className="text-[10.5px] text-[#94A3B8]">Benda jauh (s_ob = ∞)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                <div className="rounded-lg bg-slate-950/75 px-2.5 py-1.5 text-[#6EE7B7]">
                  Tak Akom: M = f_ob / f_ok  |  d = f_ob + f_ok
                </div>
                <div className="rounded-lg bg-slate-950/75 px-2.5 py-1.5 text-[#7DD3FC]">
                  Maks: M = f_ob / s_ok  |  d = f_ob + s_ok
                </div>
              </div>
              <div className="text-[10.5px] font-mono text-[#94A3B8]">
                Teropong Bumi (+lensa pembalik f_p): d = f_ob + 4·f_p + f_ok
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* C. DUAL-TAB INTERACTIVE OPTICS CALCULATOR                         */}
      {/* ================================================================= */}
      <div className="rounded-xl bg-slate-950/80 border border-white/12 p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <Calculator className="w-4 h-4 text-[#F59E0B]" />
            <span>Kalkulator Optik Interaktif (Substitusi Langkah-demi-Langkah)</span>
          </div>

          <div className="inline-flex rounded-lg bg-slate-900/90 border border-white/12 p-1 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setCalcTab('lens_mirror')}
              className={`px-3 py-1 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                calcTab === 'lens_mirror'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Lensa &amp; Cermin (f, s, h)</span>
            </button>
            <button
              type="button"
              onClick={() => setCalcTab('vision')}
              className={`px-3 py-1 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                calcTab === 'vision'
                  ? 'bg-[#0D9488] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Glasses className="w-3 h-3" />
              <span>Kacamata Cacat Mata</span>
            </button>
          </div>
        </div>

        {calcTab === 'lens_mirror' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Inputs */}
            <div className="lg:col-span-5 space-y-3 rounded-xl bg-slate-900/70 border border-white/10 p-3.5">
              <div className="grid grid-cols-2 gap-1.5">
                {OPTICAL_DEVICE_META.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCalcDevice(item.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer text-left transition-colors whitespace-nowrap ${
                      calcDevice === item.id
                        ? 'bg-[#38BDF8]/20 border-[#38BDF8]/70 text-[#E0F2FE]'
                        : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {item.shortLabel} ({item.signTag})
                  </button>
                ))}
              </div>

              <div className="space-y-2.5 pt-1">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#CBD5E1]">Jarak Fokus |f| (cm)</span>
                    <span className="font-mono tabular-nums font-bold text-[#FDE68A]">
                      f = {calcResult.isConverging ? '+' : '−'}
                      {calcFocalCm} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={50}
                    step={1}
                    value={calcFocalCm}
                    onChange={(e) => setCalcFocalCm(Number(e.target.value))}
                    className="w-full accent-[#F59E0B] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#CBD5E1]">Jarak Benda s (cm)</span>
                    <span className="font-mono tabular-nums font-bold text-[#7DD3FC]">
                      s = {calcObjDistCm} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={100}
                    step={1}
                    value={calcObjDistCm}
                    onChange={(e) => setCalcObjDistCm(Number(e.target.value))}
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#CBD5E1]">Tinggi Benda h (cm)</span>
                    <span className="font-mono tabular-nums font-bold text-[#6EE7B7]">
                      h = {calcObjHeightCm} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    step={0.5}
                    value={calcObjHeightCm}
                    onChange={(e) => setCalcObjHeightCm(Number(e.target.value))}
                    className="w-full accent-[#34D399] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Outputs + Step-by-Step */}
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                  <div className="text-[10.5px] text-[#94A3B8]">Jarak Bayangan (s′)</div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#7DD3FC]">
                    {calcResult.isAtInfinity
                      ? '∞'
                      : `${fmtSigned(calcResult.imageDistCm ?? 0, 2)} cm`}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                  <div className="text-[10.5px] text-[#94A3B8]">Perbesaran (M)</div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#6EE7B7]">
                    {calcResult.magnificationAbs !== null
                      ? `${calcResult.magnificationAbs.toFixed(2)}×`
                      : '∞'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                  <div className="text-[10.5px] text-[#94A3B8]">Tinggi Bayangan (h′)</div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#FDA4AF]">
                    {calcResult.imageHeightCm !== null
                      ? `${fmtSigned(calcResult.imageHeightCm, 2)} cm`
                      : '∞'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
                  <div className="text-[10.5px] text-[#94A3B8]">
                    {calcResult.isMirror ? 'Kelengkungan (R)' : 'Daya Lensa (P)'}
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#FDE68A]">
                    {calcResult.isMirror
                      ? `${fmtSigned(calcResult.focalLengthCm * 2, 1)} cm`
                      : `${fmtSigned(calcResult.powerDioptri, 2)} D`}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-white/8">
                  <span className="text-[11px] font-mono font-bold text-[#7DD3FC]">
                    Langkah Substitusi Rumus
                  </span>
                  <span className="text-[11px] font-bold text-[#6EE7B7]">
                    Sifat: {calcResult.propertiesSummary}
                  </span>
                </div>
                <ol className="space-y-1 font-mono text-[11px] text-[#CBD5E1]">
                  {calcResult.steps.map((st, idx) => (
                    <li key={idx} className="leading-relaxed">
                      <span className="text-[#64748B] mr-1.5">{idx + 1}.</span>
                      {st}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Vision Defect Inputs */}
            <div className="lg:col-span-5 space-y-3 rounded-xl bg-slate-900/70 border border-white/10 p-3.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setVisionDefect('miopi')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    visionDefect === 'miopi'
                      ? 'bg-[#38BDF8]/20 border-[#38BDF8]/75 text-[#E0F2FE]'
                      : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Miopi (Rabun Jauh)
                </button>
                <button
                  type="button"
                  onClick={() => setVisionDefect('hipermetropi')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    visionDefect === 'hipermetropi'
                      ? 'bg-[#34D399]/20 border-[#34D399]/75 text-[#D1FAE5]'
                      : 'bg-slate-950/70 border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Hipermetropi (Rabun Dekat)
                </button>
              </div>

              {visionDefect === 'miopi' ? (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#CBD5E1]">Titik Jauh Mata (PR)</span>
                    <span className="font-mono tabular-nums font-bold text-[#7DD3FC]">
                      {prCm} cm ({(prCm / 100).toFixed(2)} m)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={500}
                    step={5}
                    value={prCm}
                    onChange={(e) => setPrCm(Number(e.target.value))}
                    className="w-full accent-[#38BDF8] cursor-pointer"
                  />
                  <p className="text-[11px] text-[#94A3B8]">
                    Batas terjauh benda yang masih dapat dilihat jelas tanpa kacamata.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#CBD5E1]">Titik Dekat Mata (PP)</span>
                      <span className="font-mono tabular-nums font-bold text-[#6EE7B7]">
                        {ppCm} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={150}
                      step={5}
                      value={ppCm}
                      onChange={(e) => setPpCm(Number(e.target.value))}
                      className="w-full accent-[#34D399] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#CBD5E1]">Jarak Baca Normal (sₙ)</span>
                      <span className="font-mono tabular-nums font-bold text-[#FDE68A]">
                        {snCm} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={30}
                      step={1}
                      value={snCm}
                      onChange={(e) => setSnCm(Number(e.target.value))}
                      className="w-full accent-[#F59E0B] cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Vision Defect Outputs */}
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Kekuatan Kacamata (P)</div>
                  <div className="font-mono tabular-nums text-base font-bold text-[#7DD3FC]">
                    {fmtSigned(visionResult.powerDioptri, 2)} Dioptri
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Jarak Fokus Lensa (f)</div>
                  <div className="font-mono tabular-nums text-base font-bold text-[#FDE68A]">
                    {visionResult.focalLengthCm !== null
                      ? `${fmtSigned(visionResult.focalLengthCm, 1)} cm`
                      : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
                  <div className="text-[10.5px] text-[#94A3B8]">Jenis Lensa</div>
                  <div className="text-xs font-bold text-[#6EE7B7] mt-0.5">
                    {visionResult.lensType}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-900/70 border border-white/10 p-3 space-y-1.5">
                <div className="flex items-center justify-between pb-1 border-b border-white/8">
                  <span className="text-[11px] font-mono font-bold text-[#6EE7B7]">
                    {visionResult.title}
                  </span>
                  <span className="text-[11px] font-mono text-[#FDE68A]">
                    {visionResult.formulaLabel}
                  </span>
                </div>
                <ol className="space-y-1 font-mono text-[11px] text-[#CBD5E1]">
                  {visionResult.steps.map((st, idx) => (
                    <li key={idx} className="leading-relaxed">
                      <span className="text-[#64748B] mr-1.5">{idx + 1}.</span>
                      {st}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
