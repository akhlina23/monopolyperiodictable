import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowLeftRight,
  Box,
  Brush,
  Check,
  ChevronDown,
  Download,
  Eraser,
  FileSpreadsheet,
  FileText,
  Gauge,
  Image as ImageIcon,
  Layers,
  Minus,
  Pause,
  Pentagon,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Thermometer,
  Trash2,
  Undo2,
  Upload,
  Wind,
  X,
  ZoomIn,
  ZoomOut,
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
  EXTRA_2D_PRESETS,
  ExtendedPreset2DId,
  PRESET_2D_LIST,
  Point2D,
  VisualLayer2D,
  WT200_CHAMBER_FRAC,
  WindTunnel2DSnapshot,
  WindTunnel2DSolver,
} from './windTunnel2DSolver';
import {
  CARBON_FIBER_UI_STYLE,
  WIND_TUNNEL_MATERIALS,
  WindTunnelMaterialId,
  getWindTunnelMaterialSpec,
  shouldPreserveRubberTires,
} from './windTunnelMaterials';
import type { LiveAeroTelemetry } from './WindTunnelAnalyticsDeck';

export type DrawTool2D = 'none' | 'brush' | 'eraser' | 'polygon';
type UnitSystem2D = 'SI' | 'Imperial';

export interface WindTunnel2DProps {
  windSpeedMs: number;
  onWindSpeedChange: (speedMs: number) => void;
  ambientTempC: number;
  onAmbientTempChange: (tempC: number) => void;
  rideHeightMm: number;
  onRideHeightChange: (mm: number) => void;
  onExtrudeTo3D: (contour: Point2D[], label: string) => void;
  onContourSnapshotChange?: (contour: Point2D[], label: string) => void;
  materialId?: WindTunnelMaterialId;
  onMaterialChange?: (matId: WindTunnelMaterialId) => void;
  onTelemetryChange?: (telemetry: LiveAeroTelemetry) => void;
}

const LAB_SHAPE_IDS: ExtendedPreset2DId[] = [
  'sphere',
  'cylinder',
  'cone',
  'flatplate',
  'streamlined',
  'naca0012',
];

const ALL_UI_PRESETS_2D = [...PRESET_2D_LIST, ...EXTRA_2D_PRESETS];
const LAB_SHAPE_PRESETS = LAB_SHAPE_IDS.map(
  (id) => ALL_UI_PRESETS_2D.find((p) => p.id === id)!
).filter(Boolean);
const VEHICLE_AERO_PRESETS = ALL_UI_PRESETS_2D.filter((p) => !LAB_SHAPE_IDS.includes(p.id));

const VISUAL_LAYERS: Array<{ id: VisualLayer2D; label: string }> = [
  { id: 'streamlines', label: 'Streamlines' },
  { id: 'pressure', label: 'Pressure' },
  { id: 'smoke', label: 'Velocity / Smoke' },
  { id: 'thermal', label: 'Thermal °C' },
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
  materialId: propMaterialId,
  onMaterialChange,
  onTelemetryChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const solverRef = useRef<WindTunnel2DSolver | null>(null);

  const [internalMaterialId, setInternalMaterialId] = useState<WindTunnelMaterialId>('carbon');
  const activeMaterialId = propMaterialId ?? internalMaterialId;
  const handleSelectMaterial = useCallback(
    (id: WindTunnelMaterialId) => {
      if (onMaterialChange) onMaterialChange(id);
      else setInternalMaterialId(id);
    },
    [onMaterialChange]
  );

  if (!solverRef.current) {
    solverRef.current = new WindTunnel2DSolver(180, 90);
    solverRef.current.setAmbientTempC(ambientTempC);
    solverRef.current.setRideHeightMm(rideHeightMm);
  }

  const [activePreset, setActivePreset] = useState<ExtendedPreset2DId | 'custom' | 'image'>('streamlined');
  const [pitchDeg, setPitchDeg] = useState<number>(0);
  const [objectSizeMm, setObjectSizeMm] = useState<number>(200);
  const [isFlippedX, setIsFlippedX] = useState<boolean>(false);
  const [unitSystem, setUnitSystem] = useState<UnitSystem2D>('SI');
  const [visualLayer, setVisualLayer] = useState<VisualLayer2D>('streamlines');

  // Display controls (WT-200 Lab Hardware toggles)
  const [displayMenuOpen, setDisplayMenuOpen] = useState<boolean>(false);
  const [showTunnelRig, setShowTunnelRig] = useState<boolean>(true);
  const [showSmokeRake, setShowSmokeRake] = useState<boolean>(true);
  const [showForceVectors, setShowForceVectors] = useState<boolean>(true);
  const [showPressureGlowOverlay, setShowPressureGlowOverlay] = useState<boolean>(false);
  const [showCalGrid, setShowCalGrid] = useState<boolean>(true);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [showVehicleDrawer, setShowVehicleDrawer] = useState<boolean>(true);

  const [spacexCutaway, setSpacexCutaway] = useState<boolean>(true);
  const [drawTool, setDrawTool] = useState<DrawTool2D>('none');
  const [brushRadius, setBrushRadius] = useState<number>(4);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [polygonDraft, setPolygonDraft] = useState<Point2D[]>([]);
  const [cursorGridPos, setCursorGridPos] = useState<Point2D | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [objectLabel, setObjectLabel] = useState<string>('Streamlined Body (Teardrop)');

  // Undo / Redo Snapshot Stacks
  const [undoStack, setUndoStack] = useState<Array<{ snap: WindTunnel2DSnapshot; label: string }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ snap: WindTunnel2DSnapshot; label: string }>>([]);

  // Initialize default preset to Streamlined Body (matching WT-200 Lab Reference)
  const didInitRef = useRef(false);
  if (!didInitRef.current && solverRef.current) {
    didInitRef.current = true;
    solverRef.current.loadPreset('streamlined');
    solverRef.current.setRideHeightMm(rideHeightMm);
    solverRef.current.setAmbientTempC(ambientTempC);
  }

  const [telemetry, setTelemetry] = useState<CfdTelemetry>(() =>
    solverRef.current!.computeTelemetry(windSpeedMs, ambientTempC)
  );

  // Synced refs for 60fps animation loop without recreating canvas
  const windSpeedRef = useRef(windSpeedMs);
  const ambientTempRef = useRef(ambientTempC);
  const rideHeightRef = useRef(rideHeightMm);
  const materialIdRef = useRef<WindTunnelMaterialId>(activeMaterialId);
  const visualLayerRef = useRef(visualLayer);
  const pressureOverlayRef = useRef(showPressureGlowOverlay);
  const showTunnelRigRef = useRef(showTunnelRig);
  const showSmokeRakeRef = useRef(showSmokeRake);
  const showForceVectorsRef = useRef(showForceVectors);
  const showCalGridRef = useRef(showCalGrid);
  const isZoomedRef = useRef(isZoomed);
  const unitSystemRef = useRef<UnitSystem2D>(unitSystem);
  const spacexCutawayRef = useRef(spacexCutaway);
  const isRunningRef = useRef(isRunning);
  const polygonDraftRef = useRef(polygonDraft);
  const cursorGridRef = useRef(cursorGridPos);
  const isDrawingRef = useRef(false);
  const lastDrawGridRef = useRef<Point2D | null>(null);
  const objectLabelRef = useRef(objectLabel);
  objectLabelRef.current = objectLabel;
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;
  const onTelemetryChangeRef = useRef(onTelemetryChange);
  onTelemetryChangeRef.current = onTelemetryChange;

  const pushUndoSnapshot = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    const snap = solver.exportSnapshot();
    setUndoStack((prev) => [...prev.slice(-19), { snap, label: objectLabelRef.current }]);
    setRedoStack([]);
  }, []);

  const publishTelemetry = useCallback((next: CfdTelemetry) => {
    setTelemetry(next);
    telemetryRef.current = next;
    const solver = solverRef.current;
    onTelemetryChangeRef.current?.({
      windSpeedMs: next.windSpeedMs,
      ambientTempC: next.ambientTempC,
      cd: next.cd,
      cl: next.cl,
      dragForceN: next.dragForceN,
      liftForceN: next.liftForceN,
      reynolds: next.reynolds,
      frontalAreaM2: next.frontalAreaM2,
      characteristicLengthM: solver?.characteristicLengthM ?? 0.2,
      pitchDeg: solver?.pitchDeg ?? 0,
      isGroundVehicle: solver?.isGroundVehicleActive() ?? false,
      groundEffectIntensity: solver?.getGroundEffectFactor() ?? 0,
      modelLabel: objectLabelRef.current,
      mode: '2d',
    });
  }, []);

  useEffect(() => {
    materialIdRef.current = activeMaterialId;
    if (solverRef.current) {
      const spec = getWindTunnelMaterialSpec(activeMaterialId);
      solverRef.current.setMaterialSkinFrictionFactor(spec.skinFrictionFactor);
      publishTelemetry(solverRef.current.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    }
  }, [activeMaterialId, publishTelemetry]);

  useEffect(() => {
    windSpeedRef.current = windSpeedMs;
    if (solverRef.current) {
      publishTelemetry(solverRef.current.computeTelemetry(windSpeedMs, ambientTempRef.current));
    }
  }, [windSpeedMs, publishTelemetry]);

  useEffect(() => {
    ambientTempRef.current = ambientTempC;
    if (solverRef.current) {
      solverRef.current.setAmbientTempC(ambientTempC);
      publishTelemetry(solverRef.current.computeTelemetry(windSpeedRef.current, ambientTempC));
    }
  }, [ambientTempC, publishTelemetry]);

  useEffect(() => {
    rideHeightRef.current = rideHeightMm;
    if (solverRef.current) {
      solverRef.current.setRideHeightMm(rideHeightMm);
      publishTelemetry(solverRef.current.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    }
  }, [rideHeightMm, publishTelemetry]);

  useEffect(() => {
    visualLayerRef.current = visualLayer;
  }, [visualLayer]);
  useEffect(() => {
    pressureOverlayRef.current = showPressureGlowOverlay;
  }, [showPressureGlowOverlay]);
  useEffect(() => {
    showTunnelRigRef.current = showTunnelRig;
  }, [showTunnelRig]);
  useEffect(() => {
    showSmokeRakeRef.current = showSmokeRake;
  }, [showSmokeRake]);
  useEffect(() => {
    showForceVectorsRef.current = showForceVectors;
  }, [showForceVectors]);
  useEffect(() => {
    showCalGridRef.current = showCalGrid;
  }, [showCalGrid]);
  useEffect(() => {
    isZoomedRef.current = isZoomed;
  }, [isZoomed]);
  useEffect(() => {
    unitSystemRef.current = unitSystem;
  }, [unitSystem]);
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
    syncContourSnapshot('Streamlined Body (Teardrop)');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPreset = useCallback(
    (presetId: ExtendedPreset2DId) => {
      const solver = solverRef.current;
      if (!solver) return;
      pushUndoSnapshot();
      solver.loadPreset(presetId);
      solver.setFlippedX(false);
      solver.setObjectScale(objectSizeMm / 200);
      solver.setRideHeightMm(rideHeightRef.current);
      solver.setAmbientTempC(ambientTempRef.current);
      setActivePreset(presetId);
      setPitchDeg(0);
      setIsFlippedX(false);
      setPolygonDraft([]);
      setUploadStatus(null);
      const label = ALL_UI_PRESETS_2D.find((p) => p.id === presetId)?.label ?? presetId;
      setObjectLabel(label);
      objectLabelRef.current = label;
      publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
      syncContourSnapshot(label);
    },
    [objectSizeMm, pushUndoSnapshot, syncContourSnapshot, publishTelemetry]
  );

  const handlePitchChange = useCallback(
    (nextPitch: number) => {
      const clamped = Math.max(-25, Math.min(25, nextPitch));
      const solver = solverRef.current;
      if (!solver) return;
      setPitchDeg(clamped);
      solver.setPitchDeg(clamped);
      publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
      syncContourSnapshot();
    },
    [publishTelemetry, syncContourSnapshot]
  );

  const handleObjectSizeChange = useCallback(
    (nextMm: number) => {
      const clamped = Math.max(110, Math.min(300, Math.round(nextMm)));
      const solver = solverRef.current;
      if (!solver) return;
      setObjectSizeMm(clamped);
      solver.setObjectScale(clamped / 200);
      publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
      syncContourSnapshot();
    },
    [publishTelemetry, syncContourSnapshot]
  );

  const handleFlipToggle = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    pushUndoSnapshot();
    const nextFlip = !isFlippedX;
    setIsFlippedX(nextFlip);
    solver.setFlippedX(nextFlip);
    publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    syncContourSnapshot();
  }, [isFlippedX, pushUndoSnapshot, publishTelemetry, syncContourSnapshot]);

  const handleUndo = useCallback(() => {
    const solver = solverRef.current;
    if (!solver || undoStack.length === 0) return;
    const currentSnap = { snap: solver.exportSnapshot(), label: objectLabelRef.current };
    const prevItem = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-19), currentSnap]);
    solver.restoreSnapshot(prevItem.snap);
    setActivePreset(prevItem.snap.activePreset);
    setPitchDeg(prevItem.snap.pitchDeg);
    setIsFlippedX(prevItem.snap.isFlippedX);
    setObjectSizeMm(Math.round(prevItem.snap.objectScale * 200));
    setObjectLabel(prevItem.label);
    objectLabelRef.current = prevItem.label;
    publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    syncContourSnapshot(prevItem.label);
  }, [undoStack, publishTelemetry, syncContourSnapshot]);

  const handleRedo = useCallback(() => {
    const solver = solverRef.current;
    if (!solver || redoStack.length === 0) return;
    const currentSnap = { snap: solver.exportSnapshot(), label: objectLabelRef.current };
    const nextItem = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-19), currentSnap]);
    solver.restoreSnapshot(nextItem.snap);
    setActivePreset(nextItem.snap.activePreset);
    setPitchDeg(nextItem.snap.pitchDeg);
    setIsFlippedX(nextItem.snap.isFlippedX);
    setObjectSizeMm(Math.round(nextItem.snap.objectScale * 200));
    setObjectLabel(nextItem.label);
    objectLabelRef.current = nextItem.label;
    publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    syncContourSnapshot(nextItem.label);
  }, [redoStack, publishTelemetry, syncContourSnapshot]);

  const handleClearCanvas = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    pushUndoSnapshot();
    solver.clearObstacles();
    setActivePreset('custom');
    setPitchDeg(0);
    setIsFlippedX(false);
    setPolygonDraft([]);
    setUploadStatus(null);
    setObjectLabel('Sketsa 2D Kustom');
    objectLabelRef.current = 'Sketsa 2D Kustom';
    setDrawTool('brush');
    publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    syncContourSnapshot('Sketsa 2D Kustom');
  }, [pushUndoSnapshot, publishTelemetry, syncContourSnapshot]);

  const handleResetFlow = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    solver.resetFlow();
    setPitchDeg(0);
    setIsFlippedX(false);
    setObjectSizeMm(200);
    solver.setPitchDeg(0);
    solver.setFlippedX(false);
    solver.setObjectScale(1.0);
    setIsZoomed(false);
    setIsRunning(true);
    publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
  }, [publishTelemetry]);

  const handleCommitPolygon = useCallback(() => {
    const solver = solverRef.current;
    if (!solver || polygonDraft.length < 3) {
      setPolygonDraft([]);
      return;
    }
    pushUndoSnapshot();
    solver.fillPolygon(polygonDraft, false);
    setActivePreset('custom');
    setObjectLabel('Poligon 2D Kustom');
    objectLabelRef.current = 'Poligon 2D Kustom';
    setPolygonDraft([]);
    publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
    syncContourSnapshot('Poligon 2D Kustom');
  }, [polygonDraft, pushUndoSnapshot, publishTelemetry, syncContourSnapshot]);

  const handleExportCsv = useCallback(() => {
    const t = telemetryRef.current;
    const matSpec = getWindTunnelMaterialSpec(materialIdRef.current);
    const rows = [
      ['Parameter', 'Value', 'Unit'],
      ['Model', objectLabelRef.current, '-'],
      ['Surface Material', matSpec.label, `ks=${matSpec.roughnessUm} um`],
      ['Air Speed', String(t.windSpeedMs), 'm/s'],
      ['Object Scale Size', String(objectSizeMm), 'mm'],
      ['Angle of Attack', String(pitchDeg), 'deg'],
      ['Air Density rho', t.airDensityKgM3.toFixed(4), 'kg/m3'],
      ['Dynamic Pressure q', (t.stagnationPressureKpa * 1000).toFixed(1), 'Pa'],
      ['Reynolds Number', t.reynolds.toExponential(3), '-'],
      ['Drag Coefficient Cd', t.cd.toFixed(4), '-'],
      ['Lift Coefficient Cl', t.cl.toFixed(4), '-'],
      ['Drag Force Fd', t.dragForceN.toFixed(4), 'N'],
      ['Lift Force Fl', t.liftForceN.toFixed(4), 'N'],
      ['Frontal Area A', t.frontalAreaM2.toFixed(4), 'm2'],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wt200_telemetry_${activePreset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [activePreset, objectSizeMm, pitchDeg]);

  const handleExportPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `wt200_windtunnel_${activePreset}.png`;
    a.click();
  }, [activePreset]);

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
          pushUndoSnapshot();
          const filled = solverRef.current?.applyImageSilhouette(imgData.data, w, h) ?? 0;

          if (filled > 10) {
            setActivePreset('image');
            setPitchDeg(0);
            setIsFlippedX(false);
            setPolygonDraft([]);
            const cleanName = file.name.replace(/\.[^.]+$/, '');
            setObjectLabel(`Siluet: ${cleanName}`);
            objectLabelRef.current = `Siluet: ${cleanName}`;
            setUploadStatus(`Siluet "${file.name}" aktif (${filled} sel solid)`);
            if (solverRef.current) {
              publishTelemetry(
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
    [pushUndoSnapshot, publishTelemetry, syncContourSnapshot]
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

    let normX = (e.clientX - rect.left) / rect.width;
    let normY = (e.clientY - rect.top) / rect.height;

    // Invert Zoom transform when zoomed into the WT-200 test section
    if (isZoomedRef.current) {
      const z = 1.65;
      const focusX = ((solver.obsMinX + solver.obsMaxX) * 0.5) / solver.nx;
      const focusY = ((solver.obsMinY + solver.obsMaxY) * 0.5) / solver.ny;
      normX = (normX - 0.5) / z + focusX;
      normY = (normY - 0.5) / z + focusY;
    }

    return {
      x: Math.max(0, Math.min(solver.nx - 1, normX * solver.nx)),
      y: Math.max(0, Math.min(solver.ny - 1, normY * solver.ny)),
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
      pushUndoSnapshot();
      e.currentTarget.setPointerCapture(e.pointerId);
      isDrawingRef.current = true;
      lastDrawGridRef.current = pt;
      solver.paintCircle(pt.x, pt.y, brushRadius, drawTool === 'brush');
      setActivePreset('custom');
      setObjectLabel('Sketsa 2D Kustom');
      objectLabelRef.current = 'Sketsa 2D Kustom';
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
        publishTelemetry(
          solverRef.current.computeTelemetry(windSpeedRef.current, ambientTempRef.current)
        );
        syncContourSnapshot('Sketsa 2D Kustom');
      }
    }
  };

  // Main real-time 60fps WT-200 Lab Wind Tunnel + Eulerian CFD Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    const solver = solverRef.current;
    if (!canvas || !solver) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const upW = solver.nx * 2;
    const upH = solver.ny * 2;
    const fieldCanvas = document.createElement('canvas');
    fieldCanvas.width = upW;
    fieldCanvas.height = upH;
    const fieldCtx = fieldCanvas.getContext('2d');
    const fieldImg = fieldCtx ? fieldCtx.createImageData(upW, upH) : null;

    const smoothSpeed = new Float32Array(solver.size);
    const smoothPress = new Float32Array(solver.size);
    const smoothAux = new Float32Array(solver.size);

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = solver.nx;
    maskCanvas.height = solver.ny;
    const maskCtx = maskCanvas.getContext('2d');
    const maskImg = maskCtx ? maskCtx.createImageData(solver.nx, solver.ny) : null;

    let rafId = 0;
    let lastMs = performance.now();
    let telemetryAccum = 0;
    let roadScrollPx = 0;
    let fanPhase = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.008, (now - lastMs) / 1000));
      lastMs = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(240, Math.floor(rect.height));

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      if (isRunningRef.current) {
        solver.step(windSpeedRef.current, dt);
        roadScrollPx = (roadScrollPx + windSpeedRef.current * dt * 8.5) % 44;
        fanPhase += dt * (4.5 + windSpeedRef.current * 0.42);
        telemetryAccum += dt;
        if (telemetryAccum >= 0.22) {
          telemetryAccum = 0;
          publishTelemetry(solver.computeTelemetry(windSpeedRef.current, ambientTempRef.current));
        }
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep lab engineering dark backdrop
      ctx.fillStyle = '#070C15';
      ctx.fillRect(0, 0, width, height);

      // Optional 1.65x test-section macro zoom
      if (isZoomedRef.current) {
        const z = 1.65;
        const focusX = ((solver.obsMinX + solver.obsMaxX) * 0.5 / solver.nx) * width;
        const focusY = ((solver.obsMinY + solver.obsMaxY) * 0.5 / solver.ny) * height;
        ctx.translate(width * 0.5, height * 0.5);
        ctx.scale(z, z);
        ctx.translate(-focusX, -focusY);
      }

      const layer = visualLayerRef.current;
      const rigOn = showTunnelRigRef.current;
      const nx = solver.nx;
      const ny = solver.ny;
      const scaleX = width / nx;
      const scaleY = height / ny;
      const isVehicle = solver.isGroundVehicleActive();
      const groundEffect = solver.getGroundEffectFactor();
      const roadPxY = solver.roadRowY * scaleY;

      // WT-200 duct geometry coordinates (synced 1:1 with solver safe chamber bounds!)
      const ductTopY = height * WT200_CHAMBER_FRAC.ductTopY;
      const ductBotY = height * WT200_CHAMBER_FRAC.ductBotY;
      const inletX = width * 0.025;
      const contractX0 = width * 0.125;
      const testX0 = width * WT200_CHAMBER_FRAC.testX0;
      const testX1 = width * WT200_CHAMBER_FRAC.testX1;
      const diffX1 = width * 0.875;
      const fanX = width * 0.905;
      const settleTopY = height * 0.045;
      const settleBotY = height * 0.855;
      const diffTopY = height * 0.085;
      const diffBotY = height * 0.82;

      // Subtle engineering calibration grid across background
      if (showCalGridRef.current) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
        ctx.lineWidth = 1;
        for (let gx = 28; gx < width; gx += 28) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, height);
          ctx.stroke();
        }
        for (let gy = 28; gy < height; gy += 28) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(width, gy);
          ctx.stroke();
        }
      }

      // Clip live fluid field cleanly inside the WT-200 duct interior when rig is active
      ctx.save();
      if (rigOn) {
        ctx.beginPath();
        ctx.moveTo(testX0 - 4, ductTopY);
        ctx.lineTo(testX1, ductTopY);
        ctx.lineTo(diffX1, diffTopY);
        ctx.lineTo(diffX1, diffBotY);
        ctx.lineTo(testX1, ductBotY);
        ctx.lineTo(testX0 - 4, ductBotY);
        ctx.closePath();
        ctx.clip();
      }

      // 1. Bilinearly smoothed & 2x upsampled background CFD scalar field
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
                  data[off + 3] = Math.round(Math.min(0.66, pMag * 0.72) * 255);
                } else {
                  data[off] = 0;
                  data[off + 1] = 0;
                  data[off + 2] = 0;
                  data[off + 3] = 0;
                }
              } else {
                const rgb = sampleCfdVelocityRgb(spdNorm);
                const wakeBoost = spd < 0.56 ? 0.24 : spd > 1.24 ? 0.22 : 0.04;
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
              data[off + 3] = 228;
            } else if (layer === 'thermal') {
              const tVal = Math.max(0, Math.min(1, Math.pow(Math.max(0, auxVal), 0.72)));
              const rgb = sampleCfdThermalRgb(tVal);
              data[off] = rgb.r;
              data[off + 1] = rgb.g;
              data[off + 2] = rgb.b;
              data[off + 3] = Math.round((0.36 + tVal * 0.64) * 255);
            } else if (layer === 'smoke') {
              const rgb = sampleCfdVelocityRgb(spdNorm);
              data[off] = rgb.r;
              data[off + 1] = rgb.g;
              data[off + 2] = rgb.b;
              data[off + 3] = 212;
            } else {
              const cNorm = Math.max(-1, Math.min(1, auxVal * 3.4));
              const rgb = sampleCfdVorticityRgb(cNorm);
              data[off] = rgb.r;
              data[off + 1] = rgb.g;
              data[off + 2] = rgb.b;
              data[off + 3] = 228;
            }
          }
        }

        fieldCtx.putImageData(fieldImg, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(fieldCanvas, 0, 0, width, height);
      }

      // 2. Underbody Venturi Ground Effect Glow for Ground Vehicles
      if (isVehicle && groundEffect > 0.05 && solver.solidCount > 12 && (layer === 'streamlines' || layer === 'pressure')) {
        const gx0 = solver.obsMinX * scaleX;
        const gx1 = (solver.obsMaxX + 9) * scaleX;
        const gyTop = Math.max(roadPxY - 36, solver.obsMaxY * scaleY - 3);
        const channelH = Math.max(10, roadPxY - gyTop);
        const glowGrad = ctx.createLinearGradient(gx0, gyTop, gx1, roadPxY);
        const aPeak = Math.min(0.82, 0.24 + groundEffect * 0.58);
        glowGrad.addColorStop(0, `rgba(56, 189, 248, ${(aPeak * 0.35).toFixed(3)})`);
        glowGrad.addColorStop(0.5, `rgba(37, 99, 235, ${aPeak.toFixed(3)})`);
        glowGrad.addColorStop(1, 'rgba(37, 99, 235, 0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(gx0, gyTop, gx1 - gx0, channelH);
      }

      // 3. Crisp WT-200 Laminar Smoke Rake Filaments (continuous integrated streamlines!)
      if (showSmokeRakeRef.current) {
        const rakeGridX = rigOn ? (testX0 + 8) / scaleX : 4;
        const endGridX = rigOn ? (diffX1 - 4) / scaleX : nx - 2;
        const topGridY = rigOn ? (ductTopY + 7) / scaleY : 4;
        const botGridY = rigOn ? (ductBotY - 7) / scaleY : (isVehicle ? solver.roadRowY - 2 : ny - 4);
        const rakeLines = 21;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let r = 0; r < rakeLines; r++) {
          const frac = r / (rakeLines - 1);
          let gx = rakeGridX;
          let gy = topGridY + frac * (botGridY - topGridY);
          const ptsX: number[] = [gx];
          const ptsY: number[] = [gy];
          let peakSpd = 1.0;

          const maxSteps = 128;
          for (let s = 0; s < maxSteps && gx < endGridX; s++) {
            const vel = solver.sampleVelocity(gx, gy);
            const spd = Math.hypot(vel.vx, vel.vy);
            if (spd > peakSpd) peakSpd = spd;
            const stepLen = 1.25;
            const dx = Math.max(0.28, vel.vx);
            const dy = vel.vy * 1.18;
            const norm = Math.max(0.25, Math.hypot(dx, dy));
            let nxPos = gx + (dx / norm) * stepLen;
            let nyPos = gy + (dy / norm) * stepLen;

            // Smooth wall-grazing offset (bounded to avoid sudden cross-wake jumps!)
            const ix = Math.max(1, Math.min(nx - 2, Math.round(nxPos)));
            const iy = Math.max(1, Math.min(ny - 2, Math.round(nyPos)));
            if (solver.solid[iy * nx + ix]) {
              const obsMidY = (solver.obsMinY + solver.obsMaxY) * 0.5;
              const pushDir = gy <= obsMidY ? -1 : 1;
              let escaped = false;
              for (let k = 1; k <= 2; k++) {
                const testY = Math.max(2, Math.min(ny - 3, iy + pushDir * k));
                if (!solver.solid[testY * nx + ix]) {
                  const candY = testY + pushDir * 0.2;
                  if (Math.abs(candY - gy) <= 2.2) {
                    nyPos = candY;
                    escaped = true;
                  }
                  break;
                }
              }
              if (!escaped) break;
            }
            if (Math.abs(nyPos - gy) > 2.6) break;
            nyPos = Math.max(topGridY - 1, Math.min(botGridY + 1, nyPos));
            gx = nxPos;
            gy = nyPos;
            ptsX.push(gx);
            ptsY.push(gy);
          }

          if (ptsX.length < 4) continue;
          ctx.beginPath();
          ctx.moveTo(ptsX[0] * scaleX, ptsY[0] * scaleY);
          for (let k = 1; k < ptsX.length - 1; k++) {
            const mx = ((ptsX[k] + ptsX[k + 1]) * 0.5) * scaleX;
            const my = ((ptsY[k] + ptsY[k + 1]) * 0.5) * scaleY;
            ctx.quadraticCurveTo(ptsX[k] * scaleX, ptsY[k] * scaleY, mx, my);
          }
          ctx.lineTo(ptsX[ptsX.length - 1] * scaleX, ptsY[ptsY.length - 1] * scaleY);

          if (layer === 'streamlines' && !pressureOverlayRef.current) {
            // Classic WT-200 bright laminar white smoke filaments!
            const isHighlighted = peakSpd > 1.18;
            ctx.strokeStyle = isHighlighted
              ? 'rgba(241, 245, 249, 0.88)'
              : 'rgba(226, 232, 240, 0.62)';
            ctx.lineWidth = isHighlighted ? 1.55 : 1.15;
          } else {
            ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)';
            ctx.lineWidth = 1.05;
          }
          ctx.stroke();

          // Subtle animated smoke pulse traveling along each streamline
          const pulseT = ((solver.timeSec * 0.55 + r * 0.09) % 1.0);
          const pIdx = Math.min(ptsX.length - 1, Math.floor(pulseT * (ptsX.length - 1)));
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.beginPath();
          ctx.arc(ptsX[pIdx] * scaleX, ptsY[pIdx] * scaleY, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Dynamic Flowing Velocity Ribbons (for CFD layers or wake visualization)
      const showVelocityRibbons = layer !== 'streamlines' || pressureOverlayRef.current || !showSmokeRakeRef.current;
      if (showVelocityRibbons) {
        const ribbonAlpha = layer === 'streamlines' ? 0.82 : 0.46;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const particles = solver.particles;
        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          if (pt.trailLen < 3) continue;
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
          const headNorm = Math.max(0, Math.min(1, (pt.trailSpd[headIdx] - 0.1) / 1.55));
          const midNorm = Math.max(0, Math.min(1, (pt.trailSpd[Math.floor(headIdx * 0.5)] - 0.1) / 1.55));
          const xStart = pt.trailX[0] * scaleX;
          const yStart = pt.trailY[0] * scaleY;
          const xEnd = pt.trailX[headIdx] * scaleX;
          const yEnd = pt.trailY[headIdx] * scaleY;

          const grad = ctx.createLinearGradient(xStart, yStart, xEnd, yEnd);
          if (layer === 'thermal') {
            const hx = Math.min(nx - 1, Math.max(0, Math.round(pt.trailX[headIdx])));
            const hy = Math.min(ny - 1, Math.max(0, Math.round(pt.trailY[headIdx])));
            const tVal = Math.min(1, Math.pow(solver.temp[hy * nx + hx], 0.65));
            grad.addColorStop(0, sampleCfdThermalCss(tVal * 0.5, 0.05));
            grad.addColorStop(1, sampleCfdThermalCss(Math.min(1, tVal + 0.16), ribbonAlpha));
          } else {
            grad.addColorStop(0, sampleCfdVelocityCss(midNorm, 0.04));
            grad.addColorStop(1, sampleCfdVelocityCss(headNorm, ribbonAlpha));
          }
          ctx.strokeStyle = grad;
          ctx.lineWidth = layer === 'streamlines' ? 1.8 : 1.25;
          ctx.beginPath();
          ctx.moveTo(xStart, yStart);
          for (let k = 1; k < validLen - 1; k++) {
            const cxP = pt.trailX[k] * scaleX;
            const cyP = pt.trailY[k] * scaleY;
            const nxP = ((pt.trailX[k] + pt.trailX[k + 1]) * 0.5) * scaleX;
            const nyP = ((pt.trailY[k] + pt.trailY[k + 1]) * 0.5) * scaleY;
            ctx.quadraticCurveTo(cxP, cyP, nxP, nyP);
          }
          ctx.lineTo(xEnd, yEnd);
          ctx.stroke();
        }
      }

      // 5. Integrated Rolling-Road Wind Tunnel Belt along the WT-200 Test Section Floor (Ground Vehicles)
      if (isVehicle) {
        const beltX0 = rigOn ? testX0 : 0;
        const beltX1 = rigOn ? testX1 : width;
        const beltY = rigOn ? ductBotY - 3.5 : roadPxY;
        const beltH = rigOn ? 7 : height - roadPxY;
        const roadGrad = ctx.createLinearGradient(0, beltY, 0, beltY + beltH);
        roadGrad.addColorStop(0, '#1E293B');
        roadGrad.addColorStop(0.5, '#0F172A');
        roadGrad.addColorStop(1, '#060A14');
        ctx.fillStyle = roadGrad;
        ctx.fillRect(beltX0, beltY, beltX1 - beltX0, beltH);

        ctx.strokeStyle = groundEffect > 0.4 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(148, 163, 184, 0.58)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(beltX0, beltY);
        ctx.lineTo(beltX1, beltY);
        ctx.stroke();

        ctx.fillStyle = groundEffect > 0.4 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(148, 163, 184, 0.34)';
        for (let rx = beltX0 - 44 + roadScrollPx; rx < beltX1 + 44; rx += 36) {
          const sx = Math.max(beltX0, rx);
          const ex = Math.min(beltX1, rx + 14);
          if (ex > sx) ctx.fillRect(sx, beltY + 2.2, ex - sx, 2.2);
        }
      }

      // Restore fluid duct clip before drawing sting, body & WT-200 hardware shell
      ctx.restore();

      // 6. WT-200 Wind Tunnel Hardware Apparatus Shell (Honeycomb, Contraction, Smoke Generator, Pitot, Balance, Diffuser, Fan)
      if (rigOn) {
        ctx.save();

        // 6a. Metallic Tunnel Outer Duct Silhouette (Inlet -> Contraction -> Test Section -> Diffuser)
        const wallGrad = ctx.createLinearGradient(0, settleTopY, 0, settleBotY);
        wallGrad.addColorStop(0, '#475569');
        wallGrad.addColorStop(0.18, '#64748B');
        wallGrad.addColorStop(0.5, '#1E293B');
        wallGrad.addColorStop(0.84, '#475569');
        wallGrad.addColorStop(1, '#334155');

        // Left Settling Chamber + Contraction Housing (fill outside interior)
        ctx.fillStyle = 'rgba(30, 41, 59, 0.88)';
        ctx.beginPath();
        ctx.moveTo(inletX, settleTopY);
        ctx.lineTo(contractX0, settleTopY);
        ctx.bezierCurveTo(contractX0 + 28, settleTopY, testX0 - 22, ductTopY, testX0, ductTopY);
        ctx.lineTo(testX0, ductBotY);
        ctx.bezierCurveTo(testX0 - 22, ductBotY, contractX0 + 28, settleBotY, contractX0, settleBotY);
        ctx.lineTo(inletX, settleBotY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Honeycomb + Screens inside Settling Chamber
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        const honeyX0 = inletX + 10;
        const honeyX1 = inletX + 26;
        ctx.strokeRect(honeyX0, settleTopY + 4, honeyX1 - honeyX0, settleBotY - settleTopY - 8);
        for (let hy = settleTopY + 10; hy < settleBotY - 6; hy += 7) {
          ctx.beginPath();
          ctx.moveTo(honeyX0, hy);
          ctx.lineTo(honeyX1, hy);
          ctx.stroke();
        }
        // Fine mesh screens
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
        ctx.setLineDash([2, 3]);
        for (let sx = honeyX1 + 10; sx <= contractX0 - 6; sx += 9) {
          ctx.beginPath();
          ctx.moveTo(sx, settleTopY + 5);
          ctx.lineTo(sx, settleBotY - 5);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Test Section Top & Bottom Glass Rails + Diffuser Duct Walls
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(testX0, ductTopY);
        ctx.lineTo(testX1, ductTopY);
        ctx.lineTo(diffX1, diffTopY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(testX0, ductBotY);
        ctx.lineTo(testX1, ductBotY);
        ctx.lineTo(diffX1, diffBotY);
        ctx.stroke();

        // Vertical glass window flange dividers
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(testX0, ductTopY - 6);
        ctx.lineTo(testX0, ductBotY + 6);
        ctx.moveTo(testX1, ductTopY - 6);
        ctx.lineTo(testX1, ductBotY + 6);
        ctx.stroke();

        // Top Smoke Generator Module + Vertical Smoke Rake Manifold
        const sgW = 68;
        const sgH = 18;
        const sgX = testX0 + 26;
        const sgY = ductTopY - sgH - 12;
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.2;
        ctx.fillRect(sgX, sgY, sgW, sgH);
        ctx.strokeRect(sgX, sgY, sgW, sgH);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = 'bold 7.5px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SMOKE GENERATOR', sgX + sgW * 0.5, sgY + 11.5);

        // Pipe from smoke generator down into vertical smoke rake
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sgX, sgY + sgH * 0.5);
        ctx.lineTo(testX0 + 8, sgY + sgH * 0.5);
        ctx.lineTo(testX0 + 8, ductBotY - 4);
        ctx.stroke();

        // Right Fan & Motor Turbine Unit
        const fanCenterY = (diffTopY + diffBotY) * 0.5;
        const fanH = (diffBotY - diffTopY) * 0.86;
        ctx.fillStyle = wallGrad;
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.4;
        ctx.fillRect(diffX1, diffTopY, fanX - diffX1, diffBotY - diffTopY);
        ctx.strokeRect(diffX1, diffTopY, fanX - diffX1, diffBotY - diffTopY);

        // Spinning Axial Fan Blades inside the shroud
        const bladeCount = 5;
        const fanMidX = (diffX1 + fanX) * 0.5;
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2.4;
        for (let b = 0; b < bladeCount; b++) {
          const ang = fanPhase + (b / bladeCount) * Math.PI * 2;
          const by = fanCenterY + Math.sin(ang) * (fanH * 0.44);
          ctx.beginPath();
          ctx.moveTo(fanMidX - 4, fanCenterY);
          ctx.lineTo(fanMidX + 4, by);
          ctx.stroke();
        }
        // Motor Dome Housing on the right
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(fanX, fanCenterY - 24, width * 0.068, 48, [4, 16, 16, 4]);
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Support Bench Rail & Steel Legs
        const railY = height * 0.945;
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(inletX, railY);
        ctx.lineTo(fanX + width * 0.06, railY);
        ctx.stroke();

        const legXs = [inletX + 24, testX0 + 4, testX1 - 4, diffX1 + 8, fanX + 18];
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2.5;
        for (const lx of legXs) {
          const topLegY = lx < testX0 ? settleBotY : lx <= testX1 ? ductBotY : diffBotY;
          ctx.beginPath();
          ctx.moveTo(lx, topLegY);
          ctx.lineTo(lx, railY);
          ctx.stroke();
        }

        // Pitot-Static Tube Probe + Digital MICROMANOMETER Panel (well clear of all models)
        const pitotX = testX0 + 22;
        const pitotTipY = ductBotY - 14;
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pitotX - 8, pitotTipY);
        ctx.lineTo(pitotX, pitotTipY);
        ctx.lineTo(pitotX, ductBotY + 12);
        ctx.stroke();

        const tLive = telemetryRef.current;
        const isImp = unitSystemRef.current === 'Imperial';
        const qPa = tLive.stagnationPressureKpa * 1000;
        const dpText = isImp ? `${(qPa * 0.000145038).toFixed(3)} psi` : `${qPa.toFixed(1)} Pa`;
        const vText = isImp ? `${(tLive.windSpeedMs * 2.23694).toFixed(1)} mph` : `${tLive.windSpeedMs.toFixed(1)} m/s`;
        const fdText = isImp ? `${(tLive.dragForceN * 0.224809).toFixed(3)} lbf` : `${tLive.dragForceN.toFixed(2)} N`;
        const flText = isImp ? `${(tLive.liftForceN * 0.224809).toFixed(3)} lbf` : `${tLive.liftForceN.toFixed(2)} N`;

        const boxY = Math.min(railY - 36, ductBotY + 11);
        const mmX = testX0 + 14;
        const mmW = 114;
        const mmH = 31;
        ctx.fillStyle = 'rgba(9, 14, 24, 0.94)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(mmX, boxY, mmW, mmH, 4);
        ctx.fill();
        ctx.stroke();
        ctx.font = 'bold 8.5px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('Δp', mmX + 6, boxY + 12);
        ctx.fillText('V', mmX + 6, boxY + 24);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#34D399';
        ctx.fillText(dpText, mmX + mmW - 6, boxY + 12);
        ctx.fillStyle = '#38BDF8';
        ctx.fillText(vText, mmX + mmW - 6, boxY + 24);

        // WIND TUNNEL BALANCE Digital Readout Box
        const balX = testX0 + 148;
        const balW = 124;
        ctx.fillStyle = 'rgba(9, 14, 24, 0.94)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.beginPath();
        ctx.roundRect(balX, boxY, balW, mmH, 4);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('DRAG', balX + 6, boxY + 12);
        ctx.fillText('LIFT', balX + 6, boxY + 24);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#4ADE80';
        ctx.fillText(fdText, balX + balW - 6, boxY + 12);
        ctx.fillStyle = tLive.liftForceN < 0 ? '#38BDF8' : '#4ADE80';
        ctx.fillText(flText, balX + balW - 6, boxY + 24);

        // Balance Sting connecting non-ground lab models cleanly to the balance floor
        if (!isVehicle && solver.solidCount > 8) {
          const stingX = ((solver.obsMinX + solver.obsMaxX) * 0.5) * scaleX;
          const stingTopY = solver.obsMaxY * scaleY - 1;
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(stingX, stingTopY);
          ctx.lineTo(stingX, ductBotY);
          ctx.stroke();
          ctx.fillStyle = '#CBD5E1';
          ctx.beginPath();
          ctx.arc(stingX, ((solver.obsMinY + solver.obsMaxY) * 0.5) * scaleY, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp Apparatus Engineering Labels
        ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
        ctx.font = '8.5px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TEST SECTION', (testX0 + testX1) * 0.5, ductTopY - 5);
        ctx.fillText('Contraction', (contractX0 + testX0) * 0.5, settleBotY - 10);
        ctx.fillText('Diffuser', (testX1 + diffX1) * 0.5, diffBotY + 11);
        ctx.fillText('Fan & motor', fanX + 20, diffBotY + 11);
        ctx.fillText('MICROMANOMETER', mmX + mmW * 0.5, boxY + mmH + 9);
        ctx.fillText('WIND TUNNEL BALANCE', balX + balW * 0.5, boxY + mmH + 9);

        // FLOW -> Arrow inside upper test section
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.7)';
        ctx.lineWidth = 1.2;
        const flArrX = testX0 + 28;
        const flArrY = ductTopY + 14;
        ctx.beginPath();
        ctx.moveTo(flArrX, flArrY);
        ctx.lineTo(flArrX + 54, flArrY);
        ctx.lineTo(flArrX + 48, flArrY - 3);
        ctx.moveTo(flArrX + 54, flArrY);
        ctx.lineTo(flArrX + 48, flArrY + 3);
        ctx.stroke();
        ctx.fillStyle = '#CBD5E1';
        ctx.font = 'bold 8px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText('FLOW', flArrX + 25, flArrY - 3);

        // WT-200 nameplate on inlet
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#64748B';
        ctx.fillRect(inletX + 10, settleBotY - 22, 86, 13);
        ctx.strokeRect(inletX + 10, settleBotY - 22, 86, 13);
        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 7.5px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText('WT-200 WIND TUNNEL', inletX + 53, settleBotY - 13);

        ctx.restore();
      }

      // 7. Crisp Anti-Aliased Solid Obstacle Silhouette (Uniform Raw Material + Rubber Tires!)
      const vectorPreset = solver.getTransformedPresetGraphics();
      if (vectorPreset && solver.solidCount > 0) {
        ctx.save();
        const topPx = solver.obsMinY * scaleY;
        const botPx = solver.obsMaxY * scaleY;
        const bodyGrad = ctx.createLinearGradient(0, topPx, 0, botPx);
        const curMatId = materialIdRef.current;
        if (curMatId === 'carbon') {
          bodyGrad.addColorStop(0, '#3B485E');
          bodyGrad.addColorStop(0.45, '#1E293B');
          bodyGrad.addColorStop(1, '#0B1120');
        } else if (curMatId === 'steel') {
          bodyGrad.addColorStop(0, '#DCE4EE');
          bodyGrad.addColorStop(0.48, '#94A3B8');
          bodyGrad.addColorStop(1, '#475569');
        } else if (curMatId === 'aluminium') {
          bodyGrad.addColorStop(0, '#EEF3F9');
          bodyGrad.addColorStop(0.5, '#CBD5E1');
          bodyGrad.addColorStop(1, '#64748B');
        } else if (curMatId === 'titanium') {
          bodyGrad.addColorStop(0, '#78879B');
          bodyGrad.addColorStop(0.5, '#475569');
          bodyGrad.addColorStop(1, '#1E293B');
        } else if (curMatId === 'clay') {
          bodyGrad.addColorStop(0, '#D1D5DB');
          bodyGrad.addColorStop(0.55, '#9CA3AF');
          bodyGrad.addColorStop(1, '#6B7280');
        } else {
          bodyGrad.addColorStop(0, '#94A3B8');
          bodyGrad.addColorStop(0.55, '#64748B');
          bodyGrad.addColorStop(1, '#334155');
        }

        ctx.shadowColor = 'rgba(15, 23, 42, 0.7)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.lineWidth = 1.45;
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
          if (curMatId === 'carbon') {
            ctx.save();
            ctx.clip();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
            ctx.lineWidth = 1;
            for (let sx = solver.obsMinX * scaleX - 40; sx < solver.obsMaxX * scaleX + 60; sx += 7) {
              ctx.beginPath();
              ctx.moveTo(sx, topPx - 6);
              ctx.lineTo(sx + 28, botPx + 6);
              ctx.stroke();
            }
            ctx.restore();
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;

        // Subtle recessed cockpit / glass silhouette lines (kept monochrome neutral!)
        for (const poly of vectorPreset.accentPolygons) {
          if (poly.length < 3) continue;
          ctx.beginPath();
          ctx.moveTo(poly[0].x * scaleX, poly[0].y * scaleY);
          for (let i = 1; i < poly.length; i++) {
            ctx.lineTo(poly[i].x * scaleX, poly[i].y * scaleY);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.52)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // SpaceX Cutaway Internal Satellite Bay (scaled proportionally inside payload fairing)
        if (solver.activePreset === 'spacex' && spacexCutawayRef.current) {
          const spanPxX = Math.max(24, (solver.obsMaxX - solver.obsMinX) * scaleX);
          const spanPxY = Math.max(12, (solver.obsMaxY - solver.obsMinY) * scaleY);
          const bayW = Math.min(34, spanPxX * 0.22);
          const bayH = Math.min(18, spanPxY * 0.42);
          const cxBay = solver.obsMinX * scaleX + spanPxX * 0.26;
          const cyBay = ((solver.obsMinY + solver.obsMaxY) * 0.5) * scaleY;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fillRect(cxBay - bayW * 0.5, cyBay - bayH * 0.5, bayW, bayH);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(cxBay - bayW * 0.12, cyBay - bayH * 0.3, bayW * 0.36, bayH * 0.6);
          ctx.fillStyle = '#2563EB';
          ctx.fillRect(cxBay - bayW * 0.42, cyBay - bayH * 0.36, bayW * 0.24, bayH * 0.18);
          ctx.fillRect(cxBay - bayW * 0.42, cyBay + bayH * 0.18, bayW * 0.24, bayH * 0.18);
        }

        // Wheels: Black Vulcanized Rubber Tires for Carbon/Steel/Aluminium/Titanium; plain clay/plastic otherwise
        const rubberWheel = shouldPreserveRubberTires(curMatId);
        for (const w of vectorPreset.wheels) {
          const wx = w.x * scaleX;
          const wy = w.y * scaleY;
          const wr = w.r * ((scaleX + scaleY) * 0.5);
          ctx.beginPath();
          ctx.arc(wx, wy, wr, 0, Math.PI * 2);
          ctx.fillStyle = rubberWheel ? '#0B0F17' : curMatId === 'clay' ? '#8B929D' : '#586477';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = rubberWheel ? '#334155' : '#CBD5E1';
          ctx.stroke();
          // Metallic wheel rim hub
          ctx.beginPath();
          ctx.arc(wx, wy, wr * 0.52, 0, Math.PI * 2);
          ctx.fillStyle = rubberWheel ? '#64748B' : curMatId === 'clay' ? '#B0B7C2' : '#7C8798';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(wx, wy, wr * 0.18, 0, Math.PI * 2);
          ctx.fillStyle = '#1E293B';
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
            mData[off] = Math.round(92 - yFrac * 35);
            mData[off + 1] = Math.round(104 - yFrac * 38);
            mData[off + 2] = Math.round(122 - yFrac * 42);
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
        ctx.drawImage(maskCanvas, 0, 0, width, height);
        ctx.restore();
      }

      // 8. Live Drag (Red) & Lift/Downforce (Cyan/Emerald) Force Vector Arrows anchored to Model!
      if (showForceVectorsRef.current && solver.solidCount > 8) {
        const tLive = telemetryRef.current;
        const isImp = unitSystemRef.current === 'Imperial';
        const anchorX = solver.obsMaxX * scaleX + 4;
        const anchorY = ((solver.obsMinY + solver.obsMaxY) * 0.5) * scaleY;
        const centerX = ((solver.obsMinX + solver.obsMaxX) * 0.5) * scaleX;

        // Drag arrow -> +X (clamped cleanly inside duct)
        const dLen = Math.max(18, Math.min(58, 16 + Math.log10(1 + tLive.dragForceN) * 16));
        const dEndX = Math.min(rigOn ? diffX1 - 80 : width - 80, anchorX + dLen);
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.fillStyle = '#EF4444';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(anchorX, anchorY);
        ctx.lineTo(dEndX, anchorY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(dEndX + 5, anchorY);
        ctx.lineTo(dEndX - 4, anchorY - 4);
        ctx.lineTo(dEndX - 4, anchorY + 4);
        ctx.closePath();
        ctx.fill();

        const dLabel = isImp
          ? `D ${(tLive.dragForceN * 0.224809).toFixed(2)} lbf`
          : `D ${tLive.dragForceN < 10 ? tLive.dragForceN.toFixed(3) : tLive.dragForceN.toFixed(1)} N`;
        const pillW = Math.max(66, dLabel.length * 6.4 + 10);
        const pillX = Math.min(rigOn ? diffX1 - pillW - 4 : width - pillW - 4, dEndX + 8);
        ctx.fillStyle = 'rgba(9, 14, 24, 0.88)';
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(pillX, anchorY - 9, pillW, 17, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FCA5A5';
        ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(dLabel, pillX + 5, anchorY + 3);

        // Lift / Downforce vertical arrow when significant (clamped strictly inside test section top/bottom glass!)
        if (Math.abs(tLive.liftForceN) > 0.05) {
          const isDown = tLive.liftForceN < 0;
          const lLen = Math.max(14, Math.min(40, 14 + Math.log10(1 + Math.abs(tLive.liftForceN)) * 12));
          const dirY = isDown ? 1 : -1;
          const rawStartY = isDown ? solver.obsMaxY * scaleY + 2 : solver.obsMinY * scaleY - 2;
          const minBoundY = rigOn ? ductTopY + 10 : 12;
          const maxBoundY = rigOn ? ductBotY - 10 : height - 12;
          const startY = Math.max(minBoundY, Math.min(maxBoundY, rawStartY));
          const endY = Math.max(minBoundY, Math.min(maxBoundY, startY + dirY * lLen));
          if (Math.abs(endY - startY) >= 6) {
            ctx.strokeStyle = isDown ? '#22C55E' : '#38BDF8';
            ctx.fillStyle = isDown ? '#22C55E' : '#38BDF8';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(centerX, startY);
            ctx.lineTo(centerX, endY);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(centerX, endY + dirY * 5);
            ctx.lineTo(centerX - 4, endY - dirY * 3);
            ctx.lineTo(centerX + 4, endY - dirY * 3);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 9. Interactive Polygon Draft Preview & Brush Ring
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

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawTool, brushRadius, publishTelemetry]);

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
    (ALL_UI_PRESETS_2D.find((p) => p.id === activePreset)?.isGroundVehicle ?? false);

  const isImp = unitSystem === 'Imperial';
  const displaySpeed = isImp ? (windSpeedMs * 2.23694).toFixed(1) : windSpeedMs.toFixed(1);
  const displaySize = isImp ? (objectSizeMm / 25.4).toFixed(2) : String(objectSizeMm);
  const displayDrag = isImp
    ? `${(telemetry.dragForceN * 0.224809).toFixed(3)} lbf`
    : `${telemetry.dragForceN < 10 ? telemetry.dragForceN.toFixed(3) : telemetry.dragForceN.toFixed(1)} N`;
  const matSpec = getWindTunnelMaterialSpec(activeMaterialId);

  return (
    <div className="space-y-3">
      {/* Main WT-200 Laboratory Wind Tunnel Viewport */}
      <div className="rounded-xl border border-slate-500/35 bg-[#070C15] overflow-hidden">
        <div className="relative h-[370px] sm:h-[430px] bg-[#070C15]">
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
              drawTool === 'polygon'
                ? 'cursor-crosshair'
                : drawTool === 'brush' || drawTool === 'eraser'
                ? 'cursor-cell'
                : 'cursor-default'
            }`}
            aria-label="Kanvas simulasi 2D WT-200 Wind Tunnel interaktif"
          />

          {/* Top-Left DISPLAY CONTROLS Dropdown (matching WT-200 Lab Reference) */}
          <div className="absolute top-2.5 left-2.5 z-20">
            <button
              type="button"
              onClick={() => setDisplayMenuOpen((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-[#0B1220]/95 border border-slate-500/40 text-[11px] font-mono font-bold text-[#E2E8F0] hover:border-[#38BDF8] flex items-center gap-1.5 cursor-pointer transition-colors"
              style={CARBON_FIBER_UI_STYLE}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>DISPLAY CONTROLS</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${displayMenuOpen ? 'rotate-180' : ''}`} />
            </button>
            {displayMenuOpen && (
              <div className="mt-1.5 w-56 rounded-xl bg-[#0B1220]/98 border border-slate-500/40 p-2.5 space-y-1.5 shadow-xl text-xs font-mono">
                {[
                  { label: 'WT-200 Tunnel Apparatus', value: showTunnelRig, set: setShowTunnelRig },
                  { label: 'Laminar Smoke Rake', value: showSmokeRake, set: setShowSmokeRake },
                  { label: 'Force Vectors (D & L)', value: showForceVectors, set: setShowForceVectors },
                  { label: 'Pressure Cp Overlay', value: showPressureGlowOverlay, set: setShowPressureGlowOverlay },
                  { label: 'Calibration Grid', value: showCalGrid, set: setShowCalGrid },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-md hover:bg-slate-800/70 cursor-pointer text-[#CBD5E1]"
                  >
                    <span className="text-[11px]">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.value}
                      onChange={(e) => item.set(e.target.checked)}
                      className="accent-[#38BDF8] cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Top-Right Inline Formula HUD (Fd = ½ρV²ACd, matching WT-200 Lab Reference) */}
          <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-lg bg-[#080E1B]/92 border border-slate-500/35 px-3 py-1.5 font-mono tabular-nums text-right">
            <div className="text-[11px] font-bold text-[#FDBA74]">
              F<sub>d</sub> = ½ρV²AC<sub>d</sub> = <span className="text-[#4ADE80]">{displayDrag}</span>
            </div>
            <div className="text-[10px] text-[#94A3B8]">
              C<sub>d</sub> = <span className="text-[#E2E8F0]">{telemetry.cd.toFixed(2)}</span> · V ={' '}
              <span className="text-[#7DD3FC]">
                {displaySpeed} {isImp ? 'mph' : 'm/s'}
              </span>{' '}
              · {matSpec.shortLabel}
            </div>
          </div>

          {/* Left Dynamic CFD Colorbar (visible in CFD heatmap layers or when Rig is hidden) */}
          {(visualLayer !== 'streamlines' || !showTunnelRig || showPressureGlowOverlay) && (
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
          )}

          {/* Bottom-Right Ground Effect Pill for Ground Vehicles */}
          {isGroundVehicle && (
            <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-lg bg-[#070B16]/94 border border-blue-400/35 px-2.5 py-1 text-[10px] font-mono text-[#93C5FD] flex items-center gap-2 tabular-nums">
              <span>Kolong {rideHeightMm} mm</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>Venturi Cp {telemetry.minUnderbodyCp.toFixed(2)}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-[#38BDF8] font-bold">+{telemetry.groundEffectBoostPct}% Downforce</span>
            </div>
          )}
        </div>

        {/* WT-200 Action Bar (Pause | Zoom | Undo | Redo | Reset | CSV | PNG | Report | Extrude 3D) */}
        <div
          className="border-t border-slate-500/25 bg-[#090F1D]/95 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
          style={CARBON_FIBER_UI_STYLE}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsRunning((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-[#F4F1EA] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5 text-[#38BDF8]" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
              <span>{isRunning ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsZoomed((z) => !z)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                isZoomed
                  ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                  : 'bg-slate-900 hover:bg-slate-800 border-white/15 text-[#E2E8F0]'
              }`}
            >
              {isZoomed ? <ZoomOut className="w-3.5 h-3.5 text-[#38BDF8]" /> : <ZoomIn className="w-3.5 h-3.5 text-[#38BDF8]" />}
              <span>Zoom</span>
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-white/15 text-[#E2E8F0] text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-white/15 text-[#E2E8F0] text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span>Redo</span>
            </button>
            <button
              type="button"
              onClick={handleResetFlow}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-[#E2E8F0] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-[#E2E8F0] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-[#E2E8F0] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="px-3 py-1.5 rounded-lg bg-[#0891B2]/25 hover:bg-[#0891B2]/40 border border-[#22D3EE]/60 text-[#E0F2FE] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span>Report</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExtrudeClick}
            className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Box className="w-3.5 h-3.5 shrink-0" />
            <span>Extrude ke 3D</span>
          </button>
        </div>
      </div>

      {/* WT-200 Lab Control Deck (Object Shapes, View Modes, Flip, Units, Sliders + Steppers) */}
      <div
        className="rounded-xl border border-slate-500/30 bg-[#090F1E]/95 p-3.5 space-y-3"
        style={CARBON_FIBER_UI_STYLE}
      >
        {/* Row 1: Classic Lab OBJECT Buttons + UNITS (SI / Imperial) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono font-bold text-[#94A3B8] mr-1">OBJECT</span>
            {LAB_SHAPE_PRESETS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#06B6D4] border-[#22D3EE] text-slate-950 font-bold'
                      : 'bg-slate-950/80 border-white/12 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowVehicleDrawer((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors flex items-center gap-1 whitespace-nowrap ${
                showVehicleDrawer || VEHICLE_AERO_PRESETS.some((p) => p.id === activePreset)
                  ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                  : 'bg-slate-950/80 border-white/12 text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Wind className="w-3 h-3 text-[#38BDF8]" />
              <span>Kendaraan &amp; Aero ({VEHICLE_AERO_PRESETS.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-mono font-bold text-[#94A3B8]">UNITS</span>
            <div className="inline-flex rounded-lg border border-white/15 bg-slate-950/85 p-0.5">
              {(['SI', 'Imperial'] as UnitSystem2D[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnitSystem(u)}
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold cursor-pointer transition-colors ${
                    unitSystem === u ? 'bg-[#06B6D4] text-slate-950' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Expandable Vehicle & Aerospace Presets Row */}
        {showVehicleDrawer && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
            <span className="text-[10.5px] font-mono font-bold text-[#7DD3FC] mr-1">PRESETS</span>
            {VEHICLE_AERO_PRESETS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#2563EB]/35 border-[#38BDF8] text-white'
                      : 'bg-slate-950/75 border-white/10 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
            {activePreset === 'spacex' && (
              <button
                type="button"
                onClick={() => setSpacexCutaway((v) => !v)}
                className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-mono font-semibold cursor-pointer ${
                  spacexCutaway
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                    : 'bg-slate-950/70 border-white/10 text-[#94A3B8]'
                }`}
              >
                {spacexCutaway ? 'Cutaway: ON' : 'Cutaway: OFF'}
              </button>
            )}
          </div>
        )}

        {/* Row 2: VIEW Modes + Flip Button + Material Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono font-bold text-[#94A3B8] mr-1 inline-flex items-center gap-1">
              <Layers className="w-3 h-3 text-[#22C55E]" />
              VIEW
            </span>
            {VISUAL_LAYERS.map((layer) => {
              const active = visualLayer === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setVisualLayer(layer.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#06B6D4] border-[#22D3EE] text-slate-950 font-bold'
                      : 'bg-slate-950/75 border-white/12 text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {layer.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleFlipToggle}
              className={`ml-1 px-3 py-1 rounded-lg border text-[11px] font-mono font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                isFlippedX
                  ? 'bg-amber-500 border-amber-300 text-slate-950'
                  : 'bg-amber-500/15 border-amber-400/55 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>Flip</span>
            </button>
          </div>

          {/* Material Selector (Raw Monochrome Surface + Rubber Tires on Carbon/Steel/Alu/Ti) */}
          <div className="flex flex-wrap items-center gap-1">
            {WIND_TUNNEL_MATERIALS.map((mat) => {
              const isSelected = activeMaterialId === mat.id;
              return (
                <button
                  key={mat.id}
                  type="button"
                  title={mat.description}
                  onClick={() => handleSelectMaterial(mat.id)}
                  className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-semibold border flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#2563EB]/30 border-[#38BDF8] text-white'
                      : 'bg-slate-950/80 border-white/10 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full border border-white/35 shrink-0"
                    style={{ backgroundColor: mat.swatchHex }}
                  />
                  <span>{mat.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 3: 3-Column Parameter Sliders with - / Numeric / + Steppers (matching WT-200 Lab Reference) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 border-t border-white/10">
          {/* AIR SPEED */}
          <div className="rounded-lg bg-slate-950/65 border border-white/10 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#94A3B8] font-bold inline-flex items-center gap-1">
                <Gauge className="w-3 h-3 text-[#38BDF8]" />
                AIR SPEED
              </span>
              <span className="font-bold text-[#38BDF8] tabular-nums">
                {displaySpeed} {isImp ? 'mph' : 'm/s'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="range"
                aria-label="Kecepatan angin 2D Wind Tunnel"
                min={5}
                max={100}
                step={1}
                value={windSpeedMs}
                onChange={(e) => onWindSpeedChange(Number(e.target.value))}
                className="flex-1 h-1.5 rounded-lg cursor-pointer accent-[#22D3EE]"
              />
              <button
                type="button"
                aria-label="Kurangi kecepatan angin"
                onClick={() => onWindSpeedChange(Math.max(5, windSpeedMs - 5))}
                className="w-6 h-6 rounded bg-slate-900 border border-white/15 flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-11 text-center text-[11px] font-mono font-bold text-white tabular-nums">
                {displaySpeed}
              </span>
              <button
                type="button"
                aria-label="Tambah kecepatan angin"
                onClick={() => onWindSpeedChange(Math.min(100, windSpeedMs + 5))}
                className="w-6 h-6 rounded bg-slate-900 border border-white/15 flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* OBJECT SIZE */}
          <div className="rounded-lg bg-slate-950/65 border border-white/10 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#94A3B8] font-bold">OBJECT SIZE</span>
              <span className="font-bold text-[#22D3EE] tabular-nums">
                {displaySize} {isImp ? 'in' : 'mm'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="range"
                aria-label="Ukuran model uji"
                min={110}
                max={300}
                step={5}
                value={objectSizeMm}
                onChange={(e) => handleObjectSizeChange(Number(e.target.value))}
                className="flex-1 h-1.5 rounded-lg cursor-pointer accent-[#22D3EE]"
              />
              <button
                type="button"
                aria-label="Perkecil objek"
                onClick={() => handleObjectSizeChange(objectSizeMm - 10)}
                className="w-6 h-6 rounded bg-slate-900 border border-white/15 flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-11 text-center text-[11px] font-mono font-bold text-white tabular-nums">
                {displaySize}
              </span>
              <button
                type="button"
                aria-label="Perbesar objek"
                onClick={() => handleObjectSizeChange(objectSizeMm + 10)}
                className="w-6 h-6 rounded bg-slate-900 border border-white/15 flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* ANGLE OF ATTACK */}
          <div className="rounded-lg bg-slate-950/65 border border-white/10 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#94A3B8] font-bold inline-flex items-center gap-1">
                <Activity className="w-3 h-3 text-[#F59E0B]" />
                ANGLE OF ATTACK
              </span>
              <span className="font-bold text-[#FDE047] tabular-nums">
                {pitchDeg > 0 ? `+${pitchDeg}°` : `${pitchDeg}°`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="range"
                aria-label="Sudut serang atau pitch objek"
                min={-25}
                max={25}
                step={1}
                value={pitchDeg}
                onChange={(e) => handlePitchChange(Number(e.target.value))}
                className="flex-1 h-1.5 rounded-lg cursor-pointer accent-[#F59E0B]"
              />
              <button
                type="button"
                aria-label="Kurangi sudut serang"
                onClick={() => handlePitchChange(pitchDeg - 2)}
                className="w-6 h-6 rounded bg-slate-900 border border-white/15 flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-11 text-center text-[11px] font-mono font-bold text-white tabular-nums">
                {pitchDeg}°
              </span>
              <button
                type="button"
                aria-label="Tambah sudut serang"
                onClick={() => handlePitchChange(pitchDeg + 2)}
                className="w-6 h-6 rounded bg-slate-900 border border-white/15 flex items-center justify-center text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Row 4: Drawing / Upload PNG-SVG + Ground Effect Kolong + Ambient Air Temperature */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 pt-1 border-t border-white/10 items-center">
          <div className="lg:col-span-6 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDrawTool((t) => (t === 'brush' ? 'none' : 'brush'));
                setPolygonDraft([]);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border ${
                drawTool === 'brush'
                  ? 'bg-[#2563EB] border-[#38BDF8] text-white'
                  : 'bg-slate-950/75 border-white/12 text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Brush className="w-3 h-3" />
              <span>Brush</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDrawTool((t) => (t === 'eraser' ? 'none' : 'eraser'));
                setPolygonDraft([]);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border ${
                drawTool === 'eraser'
                  ? 'bg-rose-600 border-rose-400 text-white'
                  : 'bg-slate-950/75 border-white/12 text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Eraser className="w-3 h-3" />
              <span>Eraser</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawTool((t) => (t === 'polygon' ? 'none' : 'polygon'))}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border ${
                drawTool === 'polygon'
                  ? 'bg-[#0891B2] border-[#22D3EE] text-white'
                  : 'bg-slate-950/75 border-white/12 text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Pentagon className="w-3 h-3" />
              <span>Polygon</span>
            </button>
            {drawTool === 'polygon' && polygonDraft.length >= 3 && (
              <button
                type="button"
                onClick={handleCommitPolygon}
                className="px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3 h-3" />
                <span>Isi ({polygonDraft.length})</span>
              </button>
            )}
            {(drawTool === 'brush' || drawTool === 'eraser') && (
              <input
                type="range"
                aria-label="Ukuran kuas"
                min={2}
                max={9}
                step={1}
                value={brushRadius}
                onChange={(e) => setBrushRadius(Number(e.target.value))}
                className="w-12 h-1.5 accent-[#38BDF8] cursor-pointer"
              />
            )}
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
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-950/80 hover:bg-slate-800 border border-white/12 text-[#E2E8F0] flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3 text-[#38BDF8]" />
              <span>Upload PNG/SVG</span>
            </button>
            <button
              type="button"
              onClick={handleClearCanvas}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-950/80 hover:bg-rose-950/70 border border-white/12 text-[#CBD5E1] hover:text-rose-200 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>

          {/* Ground Effect Kolong + Ambient Air Temperature */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <ArrowDownToLine className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
              <span className="text-[#94A3B8] whitespace-nowrap">Kolong</span>
              <input
                type="range"
                aria-label="Tinggi kolong mobil untuk Ground Effect"
                min={15}
                max={120}
                step={5}
                value={rideHeightMm}
                disabled={!isGroundVehicle}
                onChange={(e) => onRideHeightChange(Number(e.target.value))}
                className={`flex-1 h-1.5 accent-[#3B82F6] ${
                  isGroundVehicle ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'
                }`}
              />
              <span className="text-[#93C5FD] font-bold tabular-nums w-12 text-right">
                {isGroundVehicle ? `${rideHeightMm}mm` : '—'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <Thermometer className="w-3.5 h-3.5 text-[#FB923C] shrink-0" />
              <span className="text-[#94A3B8] whitespace-nowrap">Suhu</span>
              <input
                type="range"
                aria-label="Suhu udara lingkungan dalam derajat Celcius"
                min={-20}
                max={60}
                step={1}
                value={ambientTempC}
                onChange={(e) => onAmbientTempChange(Number(e.target.value))}
                className="flex-1 h-1.5 accent-[#FB923C] cursor-pointer"
              />
              <span className="text-[#FDBA74] font-bold tabular-nums w-12 text-right">
                {ambientTempC}°C
              </span>
            </div>
          </div>
        </div>

        {uploadStatus && (
          <div className="text-xs font-mono text-[#7DD3FC] bg-slate-950/75 border border-cyan-500/25 rounded-lg px-3 py-1.5">
            {uploadStatus}
          </div>
        )}
      </div>

      {/* Lab Test Report Modal */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-500/40 bg-[#0B1120] p-5 space-y-4 font-mono text-xs text-[#E2E8F0]"
            style={CARBON_FIBER_UI_STYLE}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <div className="text-sm font-bold text-white">WT-200 Wind Tunnel Lab Report</div>
                <div className="text-[11px] text-[#94A3B8]">{objectLabel}</div>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="p-1.5 rounded-lg bg-slate-900 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2.5">
                <div className="text-[10px] text-[#94A3B8]">Air Speed / Dynamic q</div>
                <div className="text-sm font-bold text-[#38BDF8]">
                  {telemetry.windSpeedMs} m/s · {(telemetry.stagnationPressureKpa * 1000).toFixed(0)} Pa
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2.5">
                <div className="text-[10px] text-[#94A3B8]">Reynolds Number</div>
                <div className="text-sm font-bold text-white">
                  {telemetry.reynolds.toExponential(2)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2.5">
                <div className="text-[10px] text-[#94A3B8]">Drag (Cd / Fd)</div>
                <div className="text-sm font-bold text-[#F59E0B]">
                  {telemetry.cd.toFixed(3)} · {telemetry.dragForceN.toFixed(3)} N
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2.5">
                <div className="text-[10px] text-[#94A3B8]">Lift (Cl / Fl)</div>
                <div className="text-sm font-bold text-[#34D399]">
                  {telemetry.cl.toFixed(3)} · {telemetry.liftForceN.toFixed(3)} N
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2.5 col-span-2">
                <div className="text-[10px] text-[#94A3B8]">Surface Material &amp; Conditions</div>
                <div className="text-xs text-[#CBD5E1] mt-0.5">
                  {matSpec.label} (k<sub>s</sub> = {matSpec.roughnessUm} µm) · ρ = {telemetry.airDensityKgM3.toFixed(3)} kg/m³ · T = {ambientTempC}°C · α = {pitchDeg}° · Size = {objectSizeMm} mm
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-[#E2E8F0] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Simpan PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
