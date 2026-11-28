import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BENCH_HALF_H,
  BENCH_HALF_W,
  LaserSourceState,
  OpticalElement,
  OpticsTraceResult,
  clamp,
  computeElementFocalLengthCm,
  getElementOutlineWorld,
  isPointInsideElement,
  wavelengthToHex,
} from './opticsPhysics';

export interface OpticsBench2DProps {
  laser: LaserSourceState;
  elements: OpticalElement[];
  selectedElementId: string | null;
  n1Value: number;
  n2Value: number;
  showProtractor: boolean;
  showNormals: boolean;
  traceResult: OpticsTraceResult;
  onSelectElement: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<OpticalElement>) => void;
  onUpdateLaser: (patch: Partial<LaserSourceState>) => void;
}

type DragMode =
  | { kind: 'none' }
  | { kind: 'element'; id: string; offsetX: number; offsetY: number }
  | { kind: 'rotate'; id: string }
  | { kind: 'laser'; offsetX: number; offsetY: number }
  | { kind: 'laser_aim' };

export const OpticsBench2D: React.FC<OpticsBench2DProps> = ({
  laser,
  elements,
  selectedElementId,
  n1Value,
  n2Value,
  showProtractor,
  showNormals,
  traceResult,
  onSelectElement,
  onUpdateElement,
  onUpdateLaser,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragMode>({ kind: 'none' });
  const [cursorStyle, setCursorStyle] = useState<'crosshair' | 'grab' | 'grabbing'>('crosshair');
  const [hoverWorld, setHoverWorld] = useState<{ x: number; y: number } | null>(null);

  const worldToScreen = useCallback((wx: number, wy: number, width: number, height: number) => {
    const scaleX = width / (BENCH_HALF_W * 2);
    const scaleY = height / (BENCH_HALF_H * 2);
    const scale = Math.min(scaleX, scaleY);
    const cx = width * 0.5;
    const cy = height * 0.5;
    return {
      sx: cx + wx * scale,
      sy: cy - wy * scale,
      scale,
    };
  }, []);

  const screenToWorld = useCallback((sx: number, sy: number, width: number, height: number) => {
    const scaleX = width / (BENCH_HALF_W * 2);
    const scaleY = height / (BENCH_HALF_H * 2);
    const scale = Math.min(scaleX, scaleY);
    const cx = width * 0.5;
    const cy = height * 0.5;
    return {
      wx: (sx - cx) / scale,
      wy: -(sy - cy) / scale,
      scale,
    };
  }, []);

  // Render crisp 2D real-time optical bench canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width));
    const cssH = Math.max(300, Math.round(rect.height));

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Dark Optical Bench Surface
    const bgGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.5,
      24,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.72
    );
    bgGrad.addColorStop(0, '#0B1325');
    bgGrad.addColorStop(1, '#040711');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    const { scale } = worldToScreen(0, 0, cssW, cssH);

    // 2. Calibrated Metric Breadboard Grid (1 unit = 10 cm)
    ctx.lineWidth = 1;
    for (let gx = -6; gx <= 6; gx += 0.5) {
      const p = worldToScreen(gx, 0, cssW, cssH);
      const isMajor = Math.abs(gx - Math.round(gx)) < 0.01;
      ctx.strokeStyle = isMajor ? 'rgba(148, 163, 184, 0.13)' : 'rgba(148, 163, 184, 0.045)';
      ctx.beginPath();
      ctx.moveTo(p.sx, 0);
      ctx.lineTo(p.sx, cssH);
      ctx.stroke();
    }
    for (let gy = -3; gy <= 3; gy += 0.5) {
      const p = worldToScreen(0, gy, cssW, cssH);
      const isMajor = Math.abs(gy - Math.round(gy)) < 0.01;
      ctx.strokeStyle = isMajor ? 'rgba(148, 163, 184, 0.13)' : 'rgba(148, 163, 184, 0.045)';
      ctx.beginPath();
      ctx.moveTo(0, p.sy);
      ctx.lineTo(cssW, p.sy);
      ctx.stroke();
    }

    // Principal optical axis (y = 0)
    const axisY = worldToScreen(0, 0, cssW, cssH).sy;
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, axisY);
    ctx.lineTo(cssW, axisY);
    ctx.stroke();
    ctx.restore();

    // 3. Render Optical Elements (Prisms, Lenses, Mirrors, Fiber Core)
    for (const el of elements) {
      const outline = getElementOutlineWorld(el);
      const isSelected = el.id === selectedElementId;
      const center = worldToScreen(el.x, el.y, cssW, cssH);

      if (el.kind === 'flat_mirror' || el.kind === 'curved_mirror') {
        // Metallic backing + specular reflective front edge
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Back shadow housing
        ctx.beginPath();
        outline.forEach((pt, idx) => {
          const s = worldToScreen(pt.x, pt.y, cssW, cssH);
          if (idx === 0) ctx.moveTo(s.sx, s.sy);
          else ctx.lineTo(s.sx, s.sy);
        });
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 10;
        ctx.stroke();

        // Reflective silver-cyan front face
        ctx.strokeStyle = isSelected ? '#F59E0B' : '#E2E8F0';
        ctx.lineWidth = 4;
        ctx.shadowColor = isSelected ? 'rgba(245, 158, 11, 0.6)' : 'rgba(125, 211, 252, 0.55)';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();
      } else {
        // Refractive glass body (Prism, Convex/Concave Lens, Fiber Core)
        ctx.save();
        ctx.beginPath();
        outline.forEach((pt, idx) => {
          const s = worldToScreen(pt.x, pt.y, cssW, cssH);
          if (idx === 0) ctx.moveTo(s.sx, s.sy);
          else ctx.lineTo(s.sx, s.sy);
        });
        ctx.closePath();

        const glassGrad = ctx.createLinearGradient(
          center.sx - el.size * scale,
          center.sy - el.size * scale,
          center.sx + el.size * scale,
          center.sy + el.size * scale
        );
        glassGrad.addColorStop(0, 'rgba(125, 211, 252, 0.24)');
        glassGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
        glassGrad.addColorStop(1, 'rgba(186, 230, 253, 0.28)');
        ctx.fillStyle = glassGrad;
        ctx.fill();

        ctx.strokeStyle = isSelected ? '#F59E0B' : 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = isSelected ? 2.5 : 1.75;
        ctx.shadowColor = isSelected ? 'rgba(245, 158, 11, 0.5)' : 'rgba(56, 189, 248, 0.4)';
        ctx.shadowBlur = isSelected ? 12 : 7;
        ctx.stroke();
        ctx.restore();
      }

      // Draw focal point markers F / F' for lenses & curved mirrors
      const focalCm = computeElementFocalLengthCm(
        el,
        n1Value,
        el.useMediumN2 !== false ? n2Value : (el.customN ?? n2Value)
      );
      if (focalCm !== null && Math.abs(focalCm) < 55) {
        const fWorld = focalCm / 10;
        const rad = (el.angleDeg * Math.PI) / 180;
        const axX = Math.cos(rad);
        const axY = Math.sin(rad);
        const focalPoints =
          el.kind === 'curved_mirror'
            ? [{ x: el.x - axX * fWorld, y: el.y - axY * fWorld, tag: 'F' }]
            : [
                { x: el.x + axX * fWorld, y: el.y + axY * fWorld, tag: "F'" },
                { x: el.x - axX * fWorld, y: el.y - axY * fWorld, tag: 'F' },
              ];
        for (const fp of focalPoints) {
          const s = worldToScreen(fp.x, fp.y, cssW, cssH);
          if (s.sx > 8 && s.sx < cssW - 8 && s.sy > 8 && s.sy < cssH - 8) {
            ctx.save();
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.arc(s.sx, s.sy, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(s.sx, s.sy, 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
            ctx.fillStyle = '#FDE68A';
            ctx.fillText(`${fp.tag} (${focalCm > 0 ? '+' : ''}${focalCm.toFixed(1)} cm)`, s.sx + 9, s.sy - 6);
            ctx.restore();
          }
        }
      }

      // Element label & rotation handle if selected
      ctx.save();
      ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = isSelected ? '#FDE68A' : '#CBD5E1';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, center.sx, center.sy + (el.kind === 'fiber_core' ? el.thickness * 0.5 : el.size) * scale + 18);
      ctx.restore();

      if (isSelected) {
        const handleDist = (el.kind === 'fiber_core' ? el.thickness * 0.5 + 0.55 : el.size + 0.42);
        const rad = ((el.angleDeg + 90) * Math.PI) / 180;
        const hx = el.x + Math.cos(rad) * handleDist;
        const hy = el.y + Math.sin(rad) * handleDist;
        const hs = worldToScreen(hx, hy, cssW, cssH);

        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(center.sx, center.sy);
        ctx.lineTo(hs.sx, hs.sy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(hs.sx, hs.sy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Render Surface Normals & Angle Protractor at Primary Hit Point
    const primaryHit = traceResult.telemetry.primaryHit;
    if (showNormals) {
      const shownHits = traceResult.interactions.slice(0, 6);
      for (const hit of shownHits) {
        const hs = worldToScreen(hit.x, hit.y, cssW, cssH);
        const nLen = 58;
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = hit.isTir ? 'rgba(251, 191, 36, 0.65)' : 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(hs.sx - hit.nx * nLen, hs.sy + hit.ny * nLen);
        ctx.lineTo(hs.sx + hit.nx * nLen, hs.sy - hit.ny * nLen);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (showProtractor && primaryHit) {
      const hs = worldToScreen(primaryHit.x, primaryHit.y, cssW, cssH);
      const radius = 56;
      const normalAngleScreen = Math.atan2(-primaryHit.ny, primaryHit.nx);

      ctx.save();
      // Protractor circle & degree ticks
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hs.sx, hs.sy, radius, 0, Math.PI * 2);
      ctx.stroke();

      for (let deg = 0; deg < 360; deg += 15) {
        const a = normalAngleScreen + (deg * Math.PI) / 180;
        const inner = deg % 45 === 0 ? radius - 9 : radius - 5;
        ctx.beginPath();
        ctx.moveTo(hs.sx + Math.cos(a) * inner, hs.sy + Math.sin(a) * inner);
        ctx.lineTo(hs.sx + Math.cos(a) * radius, hs.sy + Math.sin(a) * radius);
        ctx.stroke();
      }

      // Highlight θ1 wedge (incoming vs normal)
      const inBackAngle = Math.atan2(primaryHit.inDy, -primaryHit.inDx);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.moveTo(hs.sx, hs.sy);
      let dAngle1 = inBackAngle - normalAngleScreen;
      while (dAngle1 > Math.PI) dAngle1 -= Math.PI * 2;
      while (dAngle1 < -Math.PI) dAngle1 += Math.PI * 2;
      ctx.arc(hs.sx, hs.sy, radius * 0.64, normalAngleScreen, normalAngleScreen + dAngle1, dAngle1 < 0);
      ctx.closePath();
      ctx.fill();

      // Highlight θ2 wedge (outgoing vs opposite normal or reflected normal)
      const outAngle = Math.atan2(-primaryHit.outDy, primaryHit.outDx);
      const refNormal = primaryHit.isReflection ? normalAngleScreen : normalAngleScreen + Math.PI;
      let dAngle2 = outAngle - refNormal;
      while (dAngle2 > Math.PI) dAngle2 -= Math.PI * 2;
      while (dAngle2 < -Math.PI) dAngle2 += Math.PI * 2;
      ctx.fillStyle = primaryHit.isTir ? 'rgba(245, 158, 11, 0.26)' : 'rgba(52, 211, 153, 0.24)';
      ctx.beginPath();
      ctx.moveTo(hs.sx, hs.sy);
      ctx.arc(hs.sx, hs.sy, radius * 0.58, refNormal, refNormal + dAngle2, dAngle2 < 0);
      ctx.closePath();
      ctx.fill();

      // Angle text callouts
      ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
      const mid1 = normalAngleScreen + dAngle1 * 0.5;
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText(
        `θ₁ ${primaryHit.theta1Deg.toFixed(1)}°`,
        hs.sx + Math.cos(mid1) * (radius + 14) - 18,
        hs.sy + Math.sin(mid1) * (radius + 14) + 4
      );

      const mid2 = refNormal + dAngle2 * 0.5;
      ctx.fillStyle = primaryHit.isTir ? '#FBBF24' : '#6EE7B7';
      ctx.fillText(
        primaryHit.isTir
          ? `TIR (${primaryHit.theta1Deg.toFixed(1)}°)`
          : `θ₂ ${(primaryHit.theta2Deg ?? primaryHit.theta1Deg).toFixed(1)}°`,
        hs.sx + Math.cos(mid2) * (radius + 14) - 18,
        hs.sy + Math.sin(mid2) * (radius + 14) + 4
      );
      ctx.restore();
    }

    // 5. Render Traced Laser & Rainbow Dispersion Beams (Multi-pass Additive Glow)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const seg of traceResult.segments) {
      const p1 = worldToScreen(seg.x1, seg.y1, cssW, cssH);
      const p2 = worldToScreen(seg.x2, seg.y2, cssW, cssH);

      // Outer luminous halo
      ctx.strokeStyle = seg.colorHex;
      ctx.globalAlpha = clamp(seg.intensity * 0.34, 0.12, 0.42);
      ctx.lineWidth = laser.isWhiteLight ? 8.5 : 9.5;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();

      // Mid saturated beam
      ctx.globalAlpha = clamp(seg.intensity * 0.85, 0.4, 0.95);
      ctx.lineWidth = laser.isWhiteLight ? 3.2 : 3.6;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();

      // White-hot core
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = clamp(seg.intensity * 0.72, 0.25, 0.82);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();
    }

    // Impact glow sparks at hit points
    for (const hit of traceResult.interactions.slice(0, 12)) {
      const hs = worldToScreen(hit.x, hit.y, cssW, cssH);
      const sparkGrad = ctx.createRadialGradient(hs.sx, hs.sy, 1, hs.sx, hs.sy, 10);
      sparkGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      sparkGrad.addColorStop(0.5, hit.isTir ? 'rgba(251, 191, 36, 0.55)' : 'rgba(125, 211, 252, 0.45)');
      sparkGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = sparkGrad;
      ctx.beginPath();
      ctx.arc(hs.sx, hs.sy, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 6. Render Interactive Laser Emitter Body
    const ls = worldToScreen(laser.x, laser.y, cssW, cssH);
    const lRad = (-laser.angleDeg * Math.PI) / 180;
    const emitterHex = laser.isWhiteLight ? '#F8FAFC' : wavelengthToHex(laser.wavelengthNm);

    ctx.save();
    ctx.translate(ls.sx, ls.sy);
    ctx.rotate(lRad);

    // Anodized housing
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-34, -14, 42, 28, 5);
    ctx.fill();
    ctx.stroke();

    // Aperture collar
    ctx.fillStyle = '#334155';
    ctx.fillRect(6, -9, 8, 18);

    // Glowing emitter lens
    ctx.fillStyle = emitterHex;
    ctx.shadowColor = emitterHex;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(14, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Accent strip
    ctx.fillStyle = emitterHex;
    ctx.fillRect(-26, -2.5, 20, 5);
    ctx.restore();

    // Laser aim handle
    const aimX = laser.x + Math.cos((laser.angleDeg * Math.PI) / 180) * 0.95;
    const aimY = laser.y + Math.sin((laser.angleDeg * Math.PI) / 180) * 0.95;
    const as = worldToScreen(aimX, aimY, cssW, cssH);
    ctx.save();
    ctx.fillStyle = emitterHex;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(as.sx, as.sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [
    laser,
    elements,
    selectedElementId,
    n1Value,
    n2Value,
    showProtractor,
    showNormals,
    traceResult,
    worldToScreen,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { wx, wy } = screenToWorld(sx, sy, rect.width, rect.height);

    // 1. Check selected element rotation handle first
    if (selectedElementId) {
      const sel = elements.find((el) => el.id === selectedElementId);
      if (sel) {
        const handleDist = sel.kind === 'fiber_core' ? sel.thickness * 0.5 + 0.55 : sel.size + 0.42;
        const rad = ((sel.angleDeg + 90) * Math.PI) / 180;
        const hx = sel.x + Math.cos(rad) * handleDist;
        const hy = sel.y + Math.sin(rad) * handleDist;
        if (Math.hypot(wx - hx, wy - hy) < 0.36) {
          dragRef.current = { kind: 'rotate', id: sel.id };
          setCursorStyle('grabbing');
          canvas.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // 2. Check laser aim handle
    const aimX = laser.x + Math.cos((laser.angleDeg * Math.PI) / 180) * 0.95;
    const aimY = laser.y + Math.sin((laser.angleDeg * Math.PI) / 180) * 0.95;
    if (Math.hypot(wx - aimX, wy - aimY) < 0.34) {
      dragRef.current = { kind: 'laser_aim' };
      setCursorStyle('grabbing');
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // 3. Check laser emitter body
    if (Math.hypot(wx - laser.x, wy - laser.y) < 0.55) {
      dragRef.current = { kind: 'laser', offsetX: wx - laser.x, offsetY: wy - laser.y };
      setCursorStyle('grabbing');
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // 4. Check optical elements (reverse order so top-most wins)
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      const hitDist = el.kind === 'flat_mirror' || el.kind === 'curved_mirror' ? 0.5 : el.size * 0.9;
      if (isPointInsideElement(el, wx, wy) || Math.hypot(wx - el.x, wy - el.y) < hitDist) {
        onSelectElement(el.id);
        dragRef.current = {
          kind: 'element',
          id: el.id,
          offsetX: wx - el.x,
          offsetY: wy - el.y,
        };
        setCursorStyle('grabbing');
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }

    onSelectElement(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { wx, wy } = screenToWorld(sx, sy, rect.width, rect.height);
    setHoverWorld({ x: wx, y: wy });

    const drag = dragRef.current;
    if (drag.kind === 'none') {
      const nearInteractive =
        Math.hypot(wx - laser.x, wy - laser.y) < 0.55 ||
        elements.some((el) => isPointInsideElement(el, wx, wy) || Math.hypot(wx - el.x, wy - el.y) < 0.5);
      setCursorStyle(nearInteractive ? 'grab' : 'crosshair');
      return;
    }

    if (drag.kind === 'laser') {
      onUpdateLaser({
        x: clamp(wx - drag.offsetX, -BENCH_HALF_W + 0.5, BENCH_HALF_W - 0.8),
        y: clamp(wy - drag.offsetY, -BENCH_HALF_H + 0.4, BENCH_HALF_H - 0.4),
      });
    } else if (drag.kind === 'laser_aim') {
      const deg = (Math.atan2(wy - laser.y, wx - laser.x) * 180) / Math.PI;
      onUpdateLaser({ angleDeg: clamp(Math.round(deg * 2) / 2, -65, 65) });
    } else if (drag.kind === 'element') {
      onUpdateElement(drag.id, {
        x: clamp(wx - drag.offsetX, -BENCH_HALF_W + 0.6, BENCH_HALF_W - 0.6),
        y: clamp(wy - drag.offsetY, -BENCH_HALF_H + 0.5, BENCH_HALF_H - 0.5),
      });
    } else if (drag.kind === 'rotate') {
      const el = elements.find((item) => item.id === drag.id);
      if (el) {
        const deg = (Math.atan2(wy - el.y, wx - el.x) * 180) / Math.PI - 90;
        let norm = ((deg + 180) % 360 + 360) % 360 - 180;
        norm = Math.round(norm);
        onUpdateElement(el.id, { angleDeg: norm });
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.kind !== 'none') {
      dragRef.current = { kind: 'none' };
      setCursorStyle('crosshair');
      canvasRef.current?.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="relative w-full h-[460px] sm:h-[510px] rounded-xl overflow-hidden border border-white/12 bg-[#040711]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoverWorld(null);
          if (dragRef.current.kind === 'none') setCursorStyle('crosshair');
        }}
        style={{ cursor: cursorStyle, touchAction: 'none' }}
        className="w-full h-full block"
      />

      {/* Top-Left Subtle Instructional Caption */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#070B16]/90 border border-white/10 text-[11px] text-[#CBD5E1]">
        Seret <span className="text-[#7DD3FC] font-semibold">Laser</span> atau{' '}
        <span className="text-[#FDE68A] font-semibold">Elemen Optik</span> langsung di meja · Gunakan titik kuning untuk memutar
      </div>

      {/* Bottom-Right Calibrated Coordinate Readout */}
      {hoverWorld && (
        <div className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#070B16]/90 border border-white/10 text-[11px] font-mono tabular-nums text-[#94A3B8]">
          x: {(hoverWorld.x * 10).toFixed(1)} cm · y: {(hoverWorld.y * 10).toFixed(1)} cm
        </div>
      )}
    </div>
  );
};
