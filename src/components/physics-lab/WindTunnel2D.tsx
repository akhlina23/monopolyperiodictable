import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  Box,
  Brush,
  Check,
  Eraser,
  Gauge,
  Layers,
  Pause,
  Pentagon,
  Play,
  RotateCcw,
  Thermometer,
  Trash2,
  Upload,
  Wind,
} from 'lucide-react';
import {
  CfdLegendMode,
  CfdTelemetry,
  VelocityLegendBar,
  sampleCfdPressureRgb,
  sampleCfdThermalCss,
  sampleCfdThermalRgb,
  sampleCfdVelocityCss,
  sampleCfdVelocityRgb,
  sampleCfdVorticityRgb,
} from './cfdColorMap';
import {
  PRESET_2D_LIST,
  Point2D,
  Preset2DId,
  VisualLayer2D,
  WindTunnel2DSolver,
} from './windTunnel2DSolver';

export type DrawTool2D = 'none' | 'brush' | 'eraser' | 'polygon';

export interface WindTunnel2DProps {
  windSpeedMs: number;
  onWindSpeedChange: (speedMs: number) => void;
  ambientTempC: number;
  onAmbientTempChange: (tempC: number) => void;
  rideHeightMm: number;
  onRideHeightChange: (mm: number) => void;
  onExtrudeTo3D: (contour: Point2D[], label: string) => void;
  onContourSnapshotChange?: (contour: Point2D[], label: string) => void;
}

const VISUAL_LAYERS: Array<{ id: VisualLayer2D; label: string }> = [
  { id: 'streamlines', label: 'Streamlines' },
  { id: 'pressure', label: 'Pressure (kPa)' },
  { id: 'thermal', label: 'Suhu / Thermal' },
  { id: 'smoke', label: 'Smoke' },
  { id: 'vorticity', label: 'Vorticity' },
];

export const WindTunnel2D: React.FC<WindTunnel2DProps> = ({
  windSpeedMs,
  onWindSpeedChange,
  ambientTempC,
  onAmbientTempChange,
  rideHeightMm,
  onRideHeightChange,
  onExtrudeTo3D,
  onContourSnapshotChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const solverRef = useRef<WindTunnel2DSolver | null>(null);

  if (!solverRef.current) {
    solverRef.current = new WindTunnel2DSolver(180, 90);
    solverRef.current.setAmbientTempC(ambientTempC);
    solverRef.current.setRideHeightMm(rideHeightMm);
  }

  const [activePreset, setActivePreset] = useState<Preset2DId | 'custom' | 'image'>('f1');
  const [pitchDeg, setPitchDeg] = useState<number>(0);
  const [visualLayer, setVisualLayer] = useState<VisualLayer2D>('streamlines');
  const [showPressureGlowOverlay, setShowPressureGlowOverlay] = useState<boolean>(true);
  const [spacexCutaway, setSpacexCutaway] = useState<boolean>(true);
  const [drawTool, setDrawTool] = useState<DrawTool2D>('brush');
  const [brushRadius, setBrushRadius] = useState<number>(4);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [polygonDraft, setPolygonDraft] = useState<Point2D[]>([]);
  const [cursorGridPos, setCursorGridPos] = useState<Point2D | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [objectLabel, setObjectLabel] = useState<string>('Formula 1 (Ground Effect)');

  // Initialize default preset to F1 so Ground Effect & winged Pressure/Vortices are immediately showcased
  const didInitRef = useRef(false);
  if (!didInitRef.current && solverRef.current) {
    didInitRef.current = true;
    solverRef.current.loadPreset('f1');
    solverRef.current.setRideHeightMm(rideHeightMm);
    solverRef.current.setAmbientTempC(ambientTempC);
  }

  const [telemetry, setTelemetry] = useState<CfdTelemetry>(() =>
    solverRef.current!.computeTelemetry(windSpeedMs, ambientTempC)
  );

  // Synced refs for the smooth animation loop without tearing down solver
  const windSpeedRef = useRef(windSpeedMs);
  const ambientTempRef = useRef(ambientTempC);
  const rideHeightRef = useRef(rideHeightMm);
  const visualLayerRef = useRef(visualLayer);
  const pressureOverlayRef = useRef(showPressureGlowOverlay);
  const spacexCutawayRef = useRef(spacexCutaway);
  const isRunningRef = useRef(isRunning);
  const polygonDraftRef = useRef(polygonDraft);
  const cursorGridRef = useRef(cursorGridPos);
  const isDrawingRef = useRef(false);
  const lastDrawGridRef = useRef<Point2D | null>(null);

  useEffect(() => {
    windSpeedRef.current = windSpeedMs;
    if (solverRef.current) {
      setTelemetry(solverRef.current.computeTelemetry(windSpeedMs, ambientTempRef.current));
    }
  }, [windSpeedMs]);

  useEffect(() => {
    ambientTempRef.current = ambientTempC;
    if (solverRef.current) {
      solverRef.current.setAmbientTempC(ambientTempC);
      setTelemetry(solverRef.current.computeTelemetry(windSpeedRef.current, ambientTempC));
    }
  }, [ambientTempC]);

  useEffect(() => {
    rideHeightRef.current = rideHeightMm;
    if (solverRef.current) {
      solverRef.current.setRideHeightMm(rideHeightMm);
      setTelemetry(solverRef.current.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    }
  }, [rideHeightMm]);

  useEffect(() => {
    visualLayerRef.current = visualLayer;
  }, [visualLayer]);

  useEffect(() => {
    pressureOverlayRef.current = showPressureGlowOverlay;
  }, [showPressureGlowOverlay]);

  useEffect(() => {
    spacexCutawayRef.current = spacexCutaway;
  }, [spacexCutaway]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    polygonDraftRef.current = polygonDraft;
  }, [polygonDraft]);

  useEffect(() => {
    cursorGridRef.current = cursorGridPos;
  }, [cursorGridPos]);

  const syncContourSnapshot = useCallback(
    (labelOverride?: string) => {
      const solver = solverRef.current;
      if (!solver || !onContourSnapshotChange) return;
      const contour = solver.extractContourFor3D();
      onContourSnapshotChange(contour, labelOverride ?? objectLabel);
    },
    [objectLabel, onContourSnapshotChange]
  );

  useEffect(() => {
    syncContourSnapshot('Formula 1 (Ground Effect)');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPreset = useCallback(
    (presetId: Preset2DId) => {
      const solver = solverRef.current;
      if (!solver) return;
      solver.loadPreset(presetId);
      solver.setRideHeightMm(rideHeightRef.current);
      solver.setAmbientTempC(ambientTempRef.current);
      setActivePreset(presetId);
      setPitchDeg(0);
      setPolygonDraft([]);
      setUploadStatus(null);
      const label = PRESET_2D_LIST.find((p) => p.id === presetId)?.label ?? presetId;
      setObjectLabel(label);
      setTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
      syncContourSnapshot(label);
    },
    [syncContourSnapshot]
  );

  const handlePitchChange = useCallback(
    (nextPitch: number) => {
      const solver = solverRef.current;
      if (!solver) return;
      setPitchDeg(nextPitch);
      solver.setPitchDeg(nextPitch);
      setTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
      syncContourSnapshot();
    },
    [syncContourSnapshot]
  );

  const handleClearCanvas = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    solver.clearObstacles();
    setActivePreset('custom');
    setPitchDeg(0);
    setPolygonDraft([]);
    setUploadStatus(null);
    setObjectLabel('Sketsa 2D Kustom');
    setDrawTool('brush');
    setTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    syncContourSnapshot('Sketsa 2D Kustom');
  }, [syncContourSnapshot]);

  const handleResetFlow = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    solver.resetFlow();
    setIsRunning(true);
    setTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
  }, []);

  const handleCommitPolygon = useCallback(() => {
    const solver = solverRef.current;
    if (!solver || polygonDraft.length < 3) {
      setPolygonDraft([]);
      return;
    }
    solver.fillPolygon(polygonDraft, false);
    setActivePreset('custom');
    setObjectLabel('Poligon 2D Kustom');
    setPolygonDraft([]);
    setTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    syncContourSnapshot('Poligon 2D Kustom');
  }, [polygonDraft, syncContourSnapshot]);

  const handleImageUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 256;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
          const w = Math.max(16, Math.round(img.width * scale));
          const h = Math.max(16, Math.round(img.height * scale));
          const off = document.createElement('canvas');
          off.width = w;
          off.height = h;
          const ctx = off.getContext('2d');
          if (!ctx) return;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          const filled = solverRef.current?.applyImageSilhouette(imgData.data, w, h) ?? 0;

          if (filled > 10) {
            setActivePreset('image');
            setPitchDeg(0);
            setPolygonDraft([]);
            const cleanName = file.name.replace(/\.[^.]+$/, '');
            setObjectLabel(`Siluet: ${cleanName}`);
            setUploadStatus(`Siluet "${file.name}" aktif (${filled} sel solid)`);
            if (solverRef.current) {
              setTelemetry(
                solverRef.current.computeTelemetry(windSpeedRef.current, ambientTempRef.current)
              );
            }
            syncContourSnapshot(`Siluet: ${cleanName}`);
          } else {
            setUploadStatus(
              'Gagal mengekstrak siluet. Gunakan gambar dengan kontras jelas atau latar transparan.'
            );
          }
        };
        img.onerror = () => {
          setUploadStatus('File gambar tidak dapat dibaca. Gunakan format PNG, JPG, atau SVG.');
        };
        if (typeof reader.result === 'string') {
          img.src = reader.result;
        }
      };
      reader.readAsDataURL(file);
    },
    [syncContourSnapshot]
  );

  const handleExtrudeClick = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    const contour = solver.extractContourFor3D();
    if (contour.length < 3) {
      setUploadStatus('Gambar atau pilih objek 2D terlebih dahulu sebelum di-extrude ke 3D.');
      return;
    }
    onExtrudeTo3D(contour, objectLabel);
  }, [objectLabel, onExtrudeTo3D]);

  const pointerToGrid = (e: React.PointerEvent<HTMLCanvasElement>): Point2D | null => {
    const canvas = canvasRef.current;
    const solver = solverRef.current;
    if (!canvas || !solver) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const gx = ((e.clientX - rect.left) / rect.width) * solver.nx;
    const gy = ((e.clientY - rect.top) / rect.height) * solver.ny;
    return {
      x: Math.max(0, Math.min(solver.nx - 1, gx)),
      y: Math.max(0, Math.min(solver.ny - 1, gy)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = pointerToGrid(e);
    const solver = solverRef.current;
    if (!pt || !solver) return;

    if (drawTool === 'polygon') {
      setPolygonDraft((prev) => [...prev, pt]);
      return;
    }

    if (drawTool === 'brush' || drawTool === 'eraser') {
      e.currentTarget.setPointerCapture(e.pointerId);
      isDrawingRef.current = true;
      lastDrawGridRef.current = pt;
      solver.paintCircle(pt.x, pt.y, brushRadius, drawTool === 'brush');
      setActivePreset('custom');
      setObjectLabel('Sketsa 2D Kustom');
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = pointerToGrid(e);
    setCursorGridPos(pt);
    const solver = solverRef.current;
    if (!pt || !solver || !isDrawingRef.current) return;

    if (drawTool === 'brush' || drawTool === 'eraser') {
      const prev = lastDrawGridRef.current ?? pt;
      solver.paintStroke(prev.x, prev.y, pt.x, pt.y, brushRadius, drawTool === 'brush');
      lastDrawGridRef.current = pt;
    }
  };

  const handlePointerUp = () => {
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      lastDrawGridRef.current = null;
      if (solverRef.current) {
        setTelemetry(
          solverRef.current.computeTelemetry(windSpeedRef.current, ambientTempRef.current)
        );
        syncContourSnapshot('Sketsa 2D Kustom');
      }
    }
  };

  // Main real-time fluid simulation & crisp continuous ribbon + silhouette renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    const solver = solverRef.current;
    if (!canvas || !solver) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 2x upsampled offscreen scalar field canvas (360x180) with bilinear interpolation + smoothing
    // to eliminate blocky/pixelated wake noise completely
    const upW = solver.nx * 2;
    const upH = solver.ny * 2;
    const fieldCanvas = document.createElement('canvas');
    fieldCanvas.width = upW;
    fieldCanvas.height = upH;
    const fieldCtx = fieldCanvas.getContext('2d');
    const fieldImg = fieldCtx ? fieldCtx.createImageData(upW, upH) : null;

    // Reusable 1-pass smoothed scalar buffers (avoids GC allocations in RAF loop)
    const smoothSpeed = new Float32Array(solver.size);
    const smoothPress = new Float32Array(solver.size);
    const smoothAux = new Float32Array(solver.size);

    // Separate offscreen silhouette canvas for smooth anti-aliased custom/uploaded solid rendering
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = solver.nx;
    maskCanvas.height = solver.ny;
    const maskCtx = maskCanvas.getContext('2d');
    const maskImg = maskCtx ? maskCtx.createImageData(solver.nx, solver.ny) : null;

    let rafId = 0;
    let lastMs = performance.now();
    let telemetryAccum = 0;
    let roadScrollPx = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.008, (now - lastMs) / 1000));
      lastMs = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(220, Math.floor(rect.height));

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      if (isRunningRef.current) {
        solver.step(windSpeedRef.current, dt);
        roadScrollPx = (roadScrollPx + windSpeedRef.current * dt * 8.5) % 44;
        telemetryAccum += dt;
        if (telemetryAccum >= 0.18) {
          telemetryAccum = 0;
          setTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
        }
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep dark CFD tunnel background
      ctx.fillStyle = '#060A14';
      ctx.fillRect(0, 0, width, height);

      const layer = visualLayerRef.current;
      const nx = solver.nx;
      const ny = solver.ny;
      const scaleX = width / nx;
      const scaleY = height / ny;
      const isVehicle = solver.isGroundVehicleActive();
      const groundEffect = solver.getGroundEffectFactor();
      const roadPxY = solver.roadRowY * scaleY;

      // 1. Bilinearly smoothed & 2x upsampled background CFD field (zero jagged wake pixelation)
      if (fieldCtx && fieldImg) {
        const data = fieldImg.data;
        const u = solver.u;
        const v = solver.v;
        const p = solver.p;
        const curl = solver.curl;
        const smoke = solver.smoke;
        const temp = solver.temp;
        const solid = solver.solid;
        const pressureOverlayOn = pressureOverlayRef.current;

        // 1a. Gentle 5-point fluid-only spatial smoothing filter on scalar fields
        for (let y = 0; y < ny; y++) {
          const row = y * nx;
          const yUp = y > 0 ? y - 1 : 0;
          const yDn = y < ny - 1 ? y + 1 : ny - 1;
          for (let x = 0; x < nx; x++) {
            const i = row + x;
            if (solid[i]) {
              smoothSpeed[i] = 0;
              smoothPress[i] = 0;
              smoothAux[i] = 0;
              continue;
            }
            const xL = x > 0 ? x - 1 : 0;
            const xR = x < nx - 1 ? x + 1 : nx - 1;
            const iL = row + xL;
            const iR = row + xR;
            const iU = yUp * nx + x;
            const iD = yDn * nx + x;

            let wSum = 2.0;
            let spdSum = Math.hypot(u[i], v[i]) * 2.0;
            let pSum = p[i] * 2.0;
            let aSum =
              (layer === 'thermal' ? temp[i] : layer === 'smoke' ? smoke[i] : curl[i]) * 2.0;

            const neighbors = [iL, iR, iU, iD];
            for (let n = 0; n < 4; n++) {
              const ni = neighbors[n];
              if (!solid[ni]) {
                wSum += 1.0;
                spdSum += Math.hypot(u[ni], v[ni]);
                pSum += p[ni];
                aSum +=
                  layer === 'thermal' ? temp[ni] : layer === 'smoke' ? smoke[ni] : curl[ni];
              }
            }
            smoothSpeed[i] = spdSum / wSum;
            smoothPress[i] = pSum / wSum;
            smoothAux[i] = aSum / wSum;
          }
        }

        // 1b. Bilinear 2x upsample directly into 360x180 RGBA buffer
        for (let uy = 0; uy < upH; uy++) {
          const fy = uy * 0.5;
          const y0 = Math.min(ny - 2, Math.floor(fy));
          const ty = fy - y0;
          const belowRoad = isVehicle && fy >= solver.roadRowY;
          const uRow = uy * upW;
          const r0 = y0 * nx;
          const r1 = (y0 + 1) * nx;

          for (let ux = 0; ux < upW; ux++) {
            const fx = ux * 0.5;
            const x0 = Math.min(nx - 2, Math.floor(fx));
            const tx = fx - x0;
            const off = (uRow + ux) * 4;

            if (belowRoad) {
              data[off] = 0;
              data[off + 1] = 0;
              data[off + 2] = 0;
              data[off + 3] = 0;
              continue;
            }

            const i00 = r0 + x0;
            const i10 = i00 + 1;
            const i01 = r1 + x0;
            const i11 = i01 + 1;

            if (solid[i00] && solid[i10] && solid[i01] && solid[i11]) {
              data[off] = 0;
              data[off + 1] = 0;
              data[off + 2] = 0;
              data[off + 3] = 0;
              continue;
            }

            const w00 = (1 - tx) * (1 - ty);
            const w10 = tx * (1 - ty);
            const w01 = (1 - tx) * ty;
            const w11 = tx * ty;

            const spd =
              smoothSpeed[i00] * w00 +
              smoothSpeed[i10] * w10 +
              smoothSpeed[i01] * w01 +
              smoothSpeed[i11] * w11;
            const pVal =
              smoothPress[i00] * w00 +
              smoothPress[i10] * w10 +
              smoothPress[i01] * w01 +
              smoothPress[i11] * w11;
            const auxVal =
              smoothAux[i00] * w00 +
              smoothAux[i10] * w10 +
              smoothAux[i01] * w01 +
              smoothAux[i11] * w11;

            const spdNorm = Math.max(0, Math.min(1, (spd - 0.1) / 1.55));
            const pNorm = Math.max(-1, Math.min(1, pVal * 4.2));

            if (layer === 'streamlines') {
              if (pressureOverlayOn) {
                const pMag = Math.abs(pNorm);
                if (pMag > 0.12) {
                  const prgb = sampleCfdPressureRgb(pNorm);
                  data[off] = prgb.r;
                  data[off + 1] = prgb.g;
                  data[off + 2] = prgb.b;
                  data[off + 3] = Math.round(Math.min(0.7, pMag * 0.74) * 255);
                } else {
                  const rgb = sampleCfdVelocityRgb(spdNorm);
                  const wakeBoost = spd < 0.58 ? 0.25 : spd > 1.2 ? 0.28 : 0.08;
                  data[off] = rgb.r;
                  data[off + 1] = rgb.g;
                  data[off + 2] = rgb.b;
                  data[off + 3] = Math.round(wakeBoost * 255);
                }
              } else {
                const rgb = sampleCfdVelocityRgb(spdNorm);
                const wakeBoost = spd < 0.58 ? 0.32 : spd > 1.2 ? 0.34 : 0.1;
                data[off] = rgb.r;
                data[off + 1] = rgb.g;
                data[off + 2] = rgb.b;
                data[off + 3] = Math.round(wakeBoost * 255);
              }
            } else if (layer === 'pressure') {
              const rgb = sampleCfdPressureRgb(pNorm);
              data[off] = rgb.r;
              data[off + 1] = rgb.g;
              data[off + 2] = rgb.b;
              data[off + 3] = 232;
            } else if (layer === 'thermal') {
              const tVal = Math.max(0, Math.min(1, Math.pow(Math.max(0, auxVal), 0.72)));
              const rgb = sampleCfdThermalRgb(tVal);
              data[off] = rgb.r;
              data[off + 1] = rgb.g;
              data[off + 2] = rgb.b;
              data[off + 3] = Math.round((0.36 + tVal * 0.64) * 255);
            } else if (layer === 'smoke') {
              const sm = Math.max(0, Math.min(1, auxVal));
              const rgb = sampleCfdVelocityRgb(spdNorm);
              data[off] = Math.round(rgb.r * 0.65 + 225 * 0.35);
              data[off + 1] = Math.round(rgb.g * 0.65 + 235 * 0.35);
              data[off + 2] = Math.round(rgb.b * 0.65 + 250 * 0.35);
              data[off + 3] = Math.round(Math.pow(sm, 0.7) * 235);
            } else {
              const cNorm = Math.max(-1, Math.min(1, auxVal * 3.4));
              const rgb = sampleCfdVorticityRgb(cNorm);
              data[off] = rgb.r;
              data[off + 1] = rgb.g;
              data[off + 2] = rgb.b;
              data[off + 3] = 232;
            }
          }
        }

        fieldCtx.putImageData(fieldImg, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(fieldCanvas, 0, 0, width, height);
      }

      // 2. Highlight Underbody Ground Effect Venturi Suction Zone (Deep Glowing Blue/Cyan under chassis & diffuser)
      if (isVehicle && groundEffect > 0.05 && solver.solidCount > 12 && (layer === 'streamlines' || layer === 'pressure')) {
        const gx0 = solver.obsMinX * scaleX;
        const gx1 = (solver.obsMaxX + 9) * scaleX;
        const gyTop = Math.max(roadPxY - 38, solver.obsMaxY * scaleY - 3);
        const channelH = Math.max(10, roadPxY - gyTop);
        const glowGrad = ctx.createLinearGradient(gx0, gyTop, gx1, roadPxY);
        const aPeak = Math.min(0.85, 0.25 + groundEffect * 0.62);
        glowGrad.addColorStop(0, `rgba(56, 189, 248, ${(aPeak * 0.35).toFixed(3)})`);
        glowGrad.addColorStop(0.45, `rgba(37, 99, 235, ${aPeak.toFixed(3)})`);
        glowGrad.addColorStop(0.78, `rgba(88, 28, 220, ${(aPeak * 0.92).toFixed(3)})`);
        glowGrad.addColorStop(1, 'rgba(37, 99, 235, 0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(gx0, gyTop, gx1 - gx0, channelH);
      }

      // 3. Subtle engineering calibration grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = 48; gx < width; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, isVehicle ? roadPxY : height);
        ctx.stroke();
      }
      for (let gy = 48; gy < (isVehicle ? roadPxY : height); gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // 4. Smooth Continuous Curved Velocity Ribbons + Luminous Flowing Head Particles (Zero Choppy Dots!)
      const showRichRibbons = layer === 'streamlines';
      const ribbonAlpha = showRichRibbons ? 0.92 : layer === 'thermal' ? 0.52 : 0.42;
      const baseWidth = showRichRibbons ? 2.25 : 1.25;

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const particles = solver.particles;
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        if (pt.trailLen < 3) continue;

        // Check for wrap/teleport jumps inside trail
        let validLen = pt.trailLen;
        for (let k = 1; k < pt.trailLen; k++) {
          const d = Math.hypot(
            (pt.trailX[k] - pt.trailX[k - 1]) * scaleX,
            (pt.trailY[k] - pt.trailY[k - 1]) * scaleY
          );
          if (d > 38) {
            validLen = 0;
            break;
          }
        }
        if (validLen < 3) continue;

        const headIdx = validLen - 1;
        const headSpd = pt.trailSpd[headIdx];
        const midSpd = pt.trailSpd[Math.floor(headIdx * 0.5)];
        const headNorm = Math.max(0, Math.min(1, (headSpd - 0.1) / 1.55));
        const midNorm = Math.max(0, Math.min(1, (midSpd - 0.1) / 1.55));

        const xStart = pt.trailX[0] * scaleX;
        const yStart = pt.trailY[0] * scaleY;
        const xEnd = pt.trailX[headIdx] * scaleX;
        const yEnd = pt.trailY[headIdx] * scaleY;

        // Smooth continuous quadratic spline gradient from translucent tail to luminous head
        const grad = ctx.createLinearGradient(xStart, yStart, xEnd, yEnd);
        if (layer === 'thermal') {
          const hx = Math.min(nx - 1, Math.max(0, Math.round(pt.trailX[headIdx])));
          const hy = Math.min(ny - 1, Math.max(0, Math.round(pt.trailY[headIdx])));
          const tVal = Math.min(1, Math.pow(solver.temp[hy * nx + hx], 0.65));
          grad.addColorStop(0, sampleCfdThermalCss(tVal * 0.5, 0.05));
          grad.addColorStop(0.55, sampleCfdThermalCss(tVal, ribbonAlpha * 0.72));
          grad.addColorStop(1, sampleCfdThermalCss(Math.min(1, tVal + 0.18), ribbonAlpha));
        } else {
          grad.addColorStop(0, sampleCfdVelocityCss(midNorm, 0.04));
          grad.addColorStop(0.5, sampleCfdVelocityCss(midNorm, ribbonAlpha * 0.72));
          grad.addColorStop(1, sampleCfdVelocityCss(headNorm, ribbonAlpha));
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = baseWidth * (headNorm > 0.68 ? 1.18 : 0.92);
        ctx.beginPath();
        ctx.moveTo(xStart, yStart);
        for (let k = 1; k < validLen - 1; k++) {
          const cx = pt.trailX[k] * scaleX;
          const cy = pt.trailY[k] * scaleY;
          const nxPt = ((pt.trailX[k] + pt.trailX[k + 1]) * 0.5) * scaleX;
          const nyPt = ((pt.trailY[k] + pt.trailY[k + 1]) * 0.5) * scaleY;
          ctx.quadraticCurveTo(cx, cy, nxPt, nyPt);
        }
        ctx.lineTo(xEnd, yEnd);
        ctx.stroke();

        // Luminous flowing head spark dot makes fluid speed unmistakably dynamic!
        if (showRichRibbons && i % 2 === 0) {
          ctx.fillStyle = sampleCfdVelocityCss(Math.min(1, headNorm + 0.08), 0.95);
          ctx.beginPath();
          ctx.arc(xEnd, yEnd, headNorm > 0.7 ? 2.1 : 1.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Rolling-Road Wind Tunnel Conveyor Surface for Ground Vehicles (moves at windSpeedMs!)
      if (isVehicle) {
        const roadH = height - roadPxY;
        const roadGrad = ctx.createLinearGradient(0, roadPxY, 0, height);
        roadGrad.addColorStop(0, '#1E293B');
        roadGrad.addColorStop(0.25, '#0F172A');
        roadGrad.addColorStop(1, '#060A14');
        ctx.fillStyle = roadGrad;
        ctx.fillRect(0, roadPxY, width, roadH);

        // Luminous road surface edge line
        ctx.strokeStyle = groundEffect > 0.4 ? 'rgba(56, 189, 248, 0.75)' : 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, roadPxY);
        ctx.lineTo(width, roadPxY);
        ctx.stroke();

        // Scrolling moving-belt tread markers
        ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
        for (let rx = -44 + roadScrollPx; rx < width + 44; rx += 44) {
          ctx.fillRect(rx, roadPxY + 6, 18, 2.5);
        }
      }

      // 6. Crisp Anti-Aliased Solid Obstacle Silhouette:
      // Vector polygons for the 8 presets (zero jagged edges!) + smooth rasterized fallback for custom/uploaded shapes
      const vectorPreset = solver.getTransformedPresetGraphics();
      if (vectorPreset && solver.solidCount > 0) {
        ctx.save();
        const edgeGlow =
          layer === 'thermal'
            ? 'rgba(251, 146, 60, 0.72)'
            : layer === 'pressure'
            ? 'rgba(248, 250, 252, 0.68)'
            : 'rgba(125, 211, 252, 0.62)';

        const topPx = solver.obsMinY * scaleY;
        const botPx = solver.obsMaxY * scaleY;
        const bodyGrad = ctx.createLinearGradient(0, topPx, 0, botPx);
        if (solver.activePreset === 'spacex') {
          bodyGrad.addColorStop(0, '#E2E8F0');
          bodyGrad.addColorStop(0.55, '#CBD5E1');
          bodyGrad.addColorStop(1, '#64748B');
        } else if (solver.activePreset === 'f22') {
          bodyGrad.addColorStop(0, '#64748B');
          bodyGrad.addColorStop(0.5, '#334155');
          bodyGrad.addColorStop(1, '#1E293B');
        } else if (solver.activePreset === 'f1' || solver.activePreset === 'lemans') {
          bodyGrad.addColorStop(0, '#3B82F6');
          bodyGrad.addColorStop(0.42, '#1E293B');
          bodyGrad.addColorStop(1, '#0F172A');
        } else if (solver.activePreset === 'corvette' || solver.activePreset === 'nascar') {
          bodyGrad.addColorStop(0, '#F59E0B');
          bodyGrad.addColorStop(0.48, '#1E293B');
          bodyGrad.addColorStop(1, '#0F172A');
        } else {
          bodyGrad.addColorStop(0, '#475569');
          bodyGrad.addColorStop(0.5, '#1E293B');
          bodyGrad.addColorStop(1, '#0F172A');
        }

        ctx.shadowColor = edgeGlow;
        ctx.shadowBlur = 7;
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
        ctx.lineWidth = 1.35;
        ctx.lineJoin = 'round';

        for (const poly of vectorPreset.bodyPolygons) {
          if (poly.length < 3) continue;
          ctx.beginPath();
          ctx.moveTo(poly[0].x * scaleX, poly[0].y * scaleY);
          for (let i = 1; i < poly.length; i++) {
            ctx.lineTo(poly[i].x * scaleX, poly[i].y * scaleY);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.shadowBlur = 0;

        // Cockpit / Canopy / Interstage accent polygons
        for (const poly of vectorPreset.accentPolygons) {
          if (poly.length < 3) continue;
          ctx.beginPath();
          ctx.moveTo(poly[0].x * scaleX, poly[0].y * scaleY);
          for (let i = 1; i < poly.length; i++) {
            ctx.lineTo(poly[i].x * scaleX, poly[i].y * scaleY);
          }
          ctx.closePath();
          ctx.fillStyle =
            solver.activePreset === 'spacex'
              ? '#0F172A'
              : solver.activePreset === 'missile'
              ? '#EA580C'
              : 'rgba(56, 189, 248, 0.35)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // SpaceX Cutaway Fairing Internal Gold Satellite Detail (when enabled)
        if (solver.activePreset === 'spacex' && spacexCutawayRef.current) {
          const cxBay = (solver.obsMinX + 16) * scaleX;
          const cyBay = ((solver.obsMinY + solver.obsMaxY) * 0.5) * scaleY;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(cxBay - 24, cyBay - 12, 42, 24);
          // Gold MLI Satellite bus + solar wings + dish
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(cxBay - 8, cyBay - 7, 16, 14);
          ctx.fillStyle = '#2563EB';
          ctx.fillRect(cxBay - 20, cyBay - 9, 10, 4);
          ctx.fillRect(cxBay - 20, cyBay + 5, 10, 4);
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cxBay + 12, cyBay, 5, -Math.PI * 0.45, Math.PI * 0.45);
          ctx.stroke();
        }

        // Crisp wheels for the 5 ground vehicles (zero wheels/stands for floating aerospace)
        for (const w of vectorPreset.wheels) {
          const wx = w.x * scaleX;
          const wy = w.y * scaleY;
          const wr = w.r * ((scaleX + scaleY) * 0.5);
          ctx.beginPath();
          ctx.arc(wx, wy, wr, 0, Math.PI * 2);
          ctx.fillStyle = '#090D16';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#94A3B8';
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(wx, wy, wr * 0.48, 0, Math.PI * 2);
          ctx.fillStyle = '#334155';
          ctx.fill();
        }

        ctx.restore();
      } else if (maskCtx && maskImg && solver.solidCount > 0) {
        const mData = maskImg.data;
        const solid = solver.solid;
        for (let i = 0; i < solver.size; i++) {
          const off = i * 4;
          if (solid[i]) {
            const yFrac = Math.floor(i / nx) / ny;
            mData[off] = Math.round(32 - yFrac * 12);
            mData[off + 1] = Math.round(45 - yFrac * 14);
            mData[off + 2] = Math.round(68 - yFrac * 16);
            mData[off + 3] = 255;
          } else {
            mData[off] = 0;
            mData[off + 1] = 0;
            mData[off + 2] = 0;
            mData[off + 3] = 0;
          }
        }
        maskCtx.putImageData(maskImg, 0, 0);

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.shadowColor =
          layer === 'thermal'
            ? 'rgba(251, 146, 60, 0.65)'
            : layer === 'pressure'
            ? 'rgba(248, 250, 252, 0.55)'
            : 'rgba(125, 211, 252, 0.55)';
        ctx.shadowBlur = 6;
        ctx.drawImage(maskCanvas, 0, 0, width, height);
        ctx.shadowBlur = 0;
        ctx.drawImage(maskCanvas, 0, 0, width, height);
        ctx.restore();
      }

      // 7. Interactive Polygon Draft Preview
      const draft = polygonDraftRef.current;
      if (draft.length > 0) {
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(draft[0].x * scaleX, draft[0].y * scaleY);
        for (let i = 1; i < draft.length; i++) {
          ctx.lineTo(draft[i].x * scaleX, draft[i].y * scaleY);
        }
        if (cursorGridRef.current) {
          ctx.lineTo(cursorGridRef.current.x * scaleX, cursorGridRef.current.y * scaleY);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        draft.forEach((pt, idx) => {
          ctx.fillStyle = idx === 0 ? '#FACC15' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(pt.x * scaleX, pt.y * scaleY, 4, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      // 8. Brush / Eraser cursor ring preview
      if (cursorGridRef.current && (drawTool === 'brush' || drawTool === 'eraser')) {
        ctx.save();
        ctx.strokeStyle =
          drawTool === 'brush' ? 'rgba(56, 189, 248, 0.85)' : 'rgba(248, 113, 113, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(
          cursorGridRef.current.x * scaleX,
          cursorGridRef.current.y * scaleY,
          brushRadius * scaleX,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      // 9. Upwind intake direction bar
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.fillRect(0, 0, 3, isVehicle ? roadPxY : height);

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawTool, brushRadius]);

  const legendMode: CfdLegendMode =
    visualLayer === 'pressure'
      ? 'pressure'
      : visualLayer === 'thermal'
      ? 'thermal'
      : visualLayer === 'vorticity'
      ? 'vorticity'
      : 'velocity';

  const isGroundVehicle =
    activePreset !== 'custom' &&
    activePreset !== 'image' &&
    (PRESET_2D_LIST.find((p) => p.id === activePreset)?.isGroundVehicle ?? false);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: Live 2D Eulerian CFD Tunnel Viewport + Dynamic Legend + Live Telemetry */}
        <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
          {/* Drawing & Input Quick Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDrawTool('brush');
                  setPolygonDraft([]);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  drawTool === 'brush'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-950/70 text-[#CBD5E1] hover:text-white border border-white/10'
                }`}
              >
                <Brush className="w-3.5 h-3.5" />
                <span>Brush</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawTool('eraser');
                  setPolygonDraft([]);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  drawTool === 'eraser'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-950/70 text-[#CBD5E1] hover:text-white border border-white/10'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Eraser</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawTool('polygon')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  drawTool === 'polygon'
                    ? 'bg-[#0891B2] text-white'
                    : 'bg-slate-950/70 text-[#CBD5E1] hover:text-white border border-white/10'
                }`}
              >
                <Pentagon className="w-3.5 h-3.5" />
                <span>Polygon</span>
              </button>

              {drawTool === 'polygon' && polygonDraft.length >= 3 && (
                <button
                  type="button"
                  onClick={handleCommitPolygon}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Isi Poligon ({polygonDraft.length})</span>
                </button>
              )}

              {(drawTool === 'brush' || drawTool === 'eraser') && (
                <div className="flex items-center gap-1.5 pl-2 text-[11px] font-mono text-[#94A3B8]">
                  <span>Size</span>
                  <input
                    type="range"
                    aria-label="Ukuran kuas"
                    min={2}
                    max={9}
                    step={1}
                    value={brushRadius}
                    onChange={(e) => setBrushRadius(Number(e.target.value))}
                    className="w-14 h-1.5 accent-[#38BDF8] cursor-pointer"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-950/80 hover:bg-slate-800 border border-white/12 text-[#E2E8F0] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Upload PNG/SVG</span>
              </button>
              <button
                type="button"
                onClick={handleClearCanvas}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-950/80 hover:bg-rose-950/70 border border-white/12 text-[#CBD5E1] hover:text-rose-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* 2D Fluid Canvas with Dynamic Left Legend Bar */}
          <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#060A14] h-[380px] sm:h-[440px]">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => {
                setCursorGridPos(null);
                handlePointerUp();
              }}
              onDoubleClick={() => {
                if (drawTool === 'polygon') handleCommitPolygon();
              }}
              className={`w-full h-full block touch-none ${
                drawTool === 'polygon' ? 'cursor-crosshair' : 'cursor-cell'
              }`}
              aria-label="Kanvas simulasi 2D CFD Wind Tunnel interaktif"
            />

            {/* Left Vertical Dynamic CFD Color Legend Bar */}
            <div className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10">
              <VelocityLegendBar
                mode={legendMode}
                maxSpeedMs={windSpeedMs * 1.65}
                freestreamMs={windSpeedMs}
                stagnationPressureKpa={telemetry.stagnationPressureKpa}
                ambientTempC={ambientTempC}
                maxSurfaceTempC={telemetry.maxSurfaceTempC}
              />
            </div>

            {/* Top-Right Active Object & Regime Readout */}
            <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/90 border border-white/15 px-3 py-1.5 text-[11px] font-mono text-[#E2E8F0] flex items-center gap-2">
              <span className="font-bold text-[#7DD3FC]">{objectLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-[#CBD5E1] hidden sm:inline">{telemetry.flowRegime}</span>
            </div>

            {/* Bottom-Right Ground Effect Underbody Suction Indicator for Ground Vehicles */}
            {isGroundVehicle && (
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/92 border border-blue-400/35 px-2.5 py-1 text-[10px] font-mono text-[#93C5FD] flex items-center gap-2 tabular-nums">
                <span>Kolong {rideHeightMm} mm</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Venturi Cp {telemetry.minUnderbodyCp.toFixed(2)}</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-[#38BDF8] font-bold">+{telemetry.groundEffectBoostPct}% Downforce</span>
              </div>
            )}
          </div>

          {uploadStatus && (
            <div className="text-xs font-mono text-[#7DD3FC] bg-slate-900/70 border border-cyan-500/25 rounded-lg px-3 py-2">
              {uploadStatus}
            </div>
          )}

          {/* Live 7-Metric Aerodynamic + Thermodynamic Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 font-mono tabular-nums">
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Wind Speed</div>
              <div className="mt-0.5 text-sm font-bold text-[#38BDF8]">{telemetry.windSpeedMs} m/s</div>
              <div className="text-[10px] text-[#64748B]">{telemetry.windSpeedKmh} km/h</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Drag (Cd)</div>
              <div className="mt-0.5 text-sm font-bold text-[#F59E0B]">{telemetry.cd.toFixed(3)}</div>
              <div className="text-[10px] text-[#64748B]">A = {telemetry.frontalAreaM2} m²</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">
                {telemetry.isDownforce ? 'Downforce' : 'Lift (FL)'}
              </div>
              <div
                className={`mt-0.5 text-sm font-bold ${
                  telemetry.isDownforce ? 'text-[#22C55E]' : 'text-[#60A5FA]'
                }`}
              >
                {telemetry.liftForceN > 0 ? `+${telemetry.liftForceN}` : telemetry.liftForceN} N
              </div>
              <div className="text-[10px] text-[#64748B]">CL = {telemetry.cl.toFixed(2)}</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Drag (FD)</div>
              <div className="mt-0.5 text-sm font-bold text-[#FB7185]">
                {telemetry.dragForceN.toLocaleString('id-ID')} N
              </div>
              <div className="text-[10px] text-[#64748B]">q = {telemetry.stagnationPressureKpa} kPa</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Air Density ρ</div>
              <div className="mt-0.5 text-sm font-bold text-[#A5B4FC]">
                {telemetry.airDensityKgM3.toFixed(3)}
              </div>
              <div className="text-[10px] text-[#64748B]">kg/m³ ({ambientTempC}°C)</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Max Surf Temp</div>
              <div className="mt-0.5 text-sm font-bold text-[#FDBA74]">
                {telemetry.maxSurfaceTempC.toFixed(1)}°C
              </div>
              <div className="text-[10px] text-[#64748B]">
                +{(telemetry.maxSurfaceTempC - ambientTempC).toFixed(1)}°C stag
              </div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-2.5 col-span-2 sm:col-span-1">
              <div className="text-[10px] text-[#94A3B8]">Reynolds</div>
              <div className="mt-0.5 text-sm font-bold text-[#F4F1EA]">
                {(telemetry.reynolds / 1e6).toFixed(2)}×10⁶
              </div>
              <div className="text-[10px] text-[#64748B]">
                {telemetry.reynolds > 5e5 ? 'Turbulen' : 'Transisi'}
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: 2D Presets, Flow, Ground Effect, Air Temperature & Visual Layers */}
        <div className="lg:col-span-4 rounded-xl bg-slate-900/70 border border-white/10 p-4 flex flex-col justify-between gap-3.5">
          <div className="space-y-3.5">
            {/* 8 Realistic Vehicle & Aerospace Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#F4F1EA]">
                <span className="inline-flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Preset Kendaraan &amp; Dirgantara
                </span>
                <span className="font-mono text-[10px] text-[#94A3B8]">8 Preset</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_2D_LIST.map((preset) => {
                  const active = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`px-2.5 py-1.5 rounded-lg border text-left text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#2563EB]/28 border-[#38BDF8] text-white'
                          : 'bg-slate-950/65 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="truncate">{preset.shortLabel}</div>
                    </button>
                  );
                })}
              </div>
              {activePreset === 'spacex' && (
                <button
                  type="button"
                  onClick={() => setSpacexCutaway((v) => !v)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer transition-colors ${
                    spacexCutaway
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                      : 'bg-slate-950/70 border-white/10 text-[#94A3B8]'
                  }`}
                >
                  {spacexCutaway ? 'Fairing Cutaway Satelit: TERBUKA' : 'Fairing Cutaway Satelit: TERTUTUP'}
                </button>
              )}
            </div>

            {/* Visual Layer Switcher (including Pressure kPa & Suhu / Thermal) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#F4F1EA]">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#22C55E]" />
                  Visual Layer CFD
                </span>
                {visualLayer === 'streamlines' && (
                  <button
                    type="button"
                    onClick={() => setShowPressureGlowOverlay((v) => !v)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer border transition-colors ${
                      showPressureGlowOverlay
                        ? 'bg-blue-500/25 border-blue-400/60 text-blue-200'
                        : 'bg-slate-950/70 border-white/10 text-slate-400'
                    }`}
                  >
                    {showPressureGlowOverlay ? 'Overlay Tekanan: ON' : 'Overlay Tekanan: OFF'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {VISUAL_LAYERS.map((layer) => {
                  const active = visualLayer === layer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setVisualLayer(layer.id)}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap truncate ${
                        active
                          ? layer.id === 'thermal'
                            ? 'bg-orange-500/25 border-orange-400/75 text-orange-100'
                            : layer.id === 'pressure'
                            ? 'bg-blue-600/30 border-blue-400/80 text-blue-100'
                            : 'bg-emerald-500/20 border-emerald-400/70 text-emerald-100'
                          : 'bg-slate-950/65 border-white/10 text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {layer.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Wind Speed Slider (5 - 100 m/s) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                  <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Wind Speed
                </span>
                <span className="font-mono font-bold text-[#7DD3FC] tabular-nums">
                  {windSpeedMs} m/s ({Math.round(windSpeedMs * 3.6)} km/h)
                </span>
              </div>
              <input
                type="range"
                aria-label="Kecepatan angin 2D Wind Tunnel"
                min={5}
                max={100}
                step={1}
                value={windSpeedMs}
                onChange={(e) => onWindSpeedChange(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg cursor-pointer accent-[#38BDF8]"
              />
            </div>

            {/* Interactive Ground Effect / Ride Height Control */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                  <ArrowDownToLine className="w-3.5 h-3.5 text-[#60A5FA]" />
                  Tinggi Kolong / Ground Effect
                </span>
                <span className="font-mono font-bold text-[#93C5FD] tabular-nums">
                  {rideHeightMm} mm
                </span>
              </div>
              <input
                type="range"
                aria-label="Tinggi kolong mobil untuk Ground Effect"
                min={15}
                max={120}
                step={5}
                value={rideHeightMm}
                disabled={!isGroundVehicle}
                onChange={(e) => onRideHeightChange(Number(e.target.value))}
                className={`w-full h-1.5 rounded-lg accent-[#3B82F6] ${
                  isGroundVehicle ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'
                }`}
              />
              <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                <span>15 mm (Hisap Max)</span>
                <span>{isGroundVehicle ? `Venturi +${telemetry.groundEffectBoostPct}%` : 'Pilih Mobil'}</span>
                <span>120 mm</span>
              </div>
            </div>

            {/* Ambient Air Temperature Slider (-20°C to +60°C) -> Real Ideal Gas Density rho(T) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                  <Thermometer className="w-3.5 h-3.5 text-[#FB923C]" />
                  Suhu Udara (ρ = P/RT)
                </span>
                <span className="font-mono font-bold text-[#FDBA74] tabular-nums">
                  {ambientTempC > 0 ? `+${ambientTempC}°C` : `${ambientTempC}°C`} · {telemetry.airDensityKgM3.toFixed(3)} kg/m³
                </span>
              </div>
              <input
                type="range"
                aria-label="Suhu udara lingkungan dalam derajat Celcius"
                min={-20}
                max={60}
                step={1}
                value={ambientTempC}
                onChange={(e) => onAmbientTempChange(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg cursor-pointer accent-[#FB923C]"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                <span>-20°C (Padat)</span>
                <span>+20°C</span>
                <span>+60°C (Tipis)</span>
              </div>
            </div>

            {/* Angle of Attack / Pitch Slider (-25° to +25°) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                  <Activity className="w-3.5 h-3.5 text-[#F59E0B]" />
                  Angle of Attack / Pitch
                </span>
                <span className="font-mono font-bold text-[#FDE047] tabular-nums">
                  {pitchDeg > 0 ? `+${pitchDeg}°` : `${pitchDeg}°`}
                </span>
              </div>
              <input
                type="range"
                aria-label="Sudut serang atau pitch objek"
                min={-25}
                max={25}
                step={1}
                value={pitchDeg}
                onChange={(e) => handlePitchChange(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg cursor-pointer accent-[#F59E0B]"
              />
            </div>
          </div>

          {/* Bottom Actions: Extrude 2D to 3D + Play/Pause/Reset */}
          <div className="space-y-2 pt-2.5 border-t border-white/10">
            <button
              type="button"
              onClick={handleExtrudeClick}
              className="w-full px-3 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Box className="w-4 h-4 shrink-0" />
              <span>Uji Bentuk 2D di 3D (Extrude)</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsRunning((v) => !v)}
                className="px-3 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isRunning ? 'Jeda' : 'Lanjutkan'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetFlow}
                className="px-3 py-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-white/12 text-[#E2E8F0] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Aliran</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
