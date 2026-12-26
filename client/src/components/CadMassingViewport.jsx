import { useMemo, useRef, useState } from 'react';

function projectPoint(p, yawDeg, pitchDeg, scale, cx, cy) {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;

  const x1 = p.x * Math.cos(yaw) - p.z * Math.sin(yaw);
  const z1 = p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
  const y1 = p.y;

  const y2 = y1 * Math.cos(pitch) - z1 * Math.sin(pitch);

  return [cx + x1 * scale, cy - y2 * scale];
}

function faceDepth(points, yawDeg, pitchDeg) {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  let sum = 0;
  for (const p of points) {
    const z1 = p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
    const z2 = p.y * Math.sin(pitch) + z1 * Math.cos(pitch);
    sum += z2;
  }
  return sum / points.length;
}

function createBoxFaces(cx, yBottom, cz, w, h, d, colors, stroke = '#1C1917', strokeWidth = 1.1) {
  const hw = w / 2;
  const hd = d / 2;
  const yTop = yBottom + h;

  const p000 = { x: cx - hw, y: yBottom, z: cz - hd };
  const p100 = { x: cx + hw, y: yBottom, z: cz - hd };
  const p101 = { x: cx + hw, y: yBottom, z: cz + hd };
  const p001 = { x: cx - hw, y: yBottom, z: cz + hd };

  const p010 = { x: cx - hw, y: yTop, z: cz - hd };
  const p110 = { x: cx + hw, y: yTop, z: cz - hd };
  const p111 = { x: cx + hw, y: yTop, z: cz + hd };
  const p011 = { x: cx - hw, y: yTop, z: cz + hd };

  return [
    { points: [p001, p101, p111, p011], fill: colors.front, stroke, strokeWidth },
    { points: [p100, p101, p111, p110], fill: colors.right, stroke, strokeWidth },
    { points: [p000, p001, p011, p010], fill: colors.left, stroke, strokeWidth },
    { points: [p000, p100, p110, p010], fill: colors.back, stroke, strokeWidth },
    { points: [p010, p110, p111, p011], fill: colors.top, stroke, strokeWidth: strokeWidth + 0.15 },
  ];
}

function buildMassingFaces(project, showSetbacks) {
  const faces = [];
  const plotW = Math.max(1, Number(project.plotWidth) || Number(project.layoutJson?.plotWidth) || 40);
  const plotD = Math.max(1, Number(project.plotDepth) || Number(project.layoutJson?.plotLength) || 60);
  const maxDim = Math.max(plotW, plotD);
  const scaleFactor = 4.2 / maxDim;
  const pw = plotW * scaleFactor;
  const pd = plotD * scaleFactor;

  faces.push({
    points: [
      { x: -(pw + 0.5) / 2, y: -0.01, z: -(pd + 0.5) / 2 },
      { x: (pw + 0.5) / 2, y: -0.01, z: -(pd + 0.5) / 2 },
      { x: (pw + 0.5) / 2, y: -0.01, z: (pd + 0.5) / 2 },
      { x: -(pw + 0.5) / 2, y: -0.01, z: (pd + 0.5) / 2 },
    ],
    fill: 'rgba(115, 130, 92, 0.18)',
    stroke: '#A8A29E',
    strokeWidth: 0.8,
  });

  faces.push({
    points: [
      { x: -pw / 2, y: 0, z: -pd / 2 },
      { x: pw / 2, y: 0, z: -pd / 2 },
      { x: pw / 2, y: 0, z: pd / 2 },
      { x: -pw / 2, y: 0, z: pd / 2 },
    ],
    fill: '#FFFDF9',
    stroke: '#A8A29E',
    strokeWidth: 1,
    dashed: true,
  });

  const setbacks = project.setbacks ?? project.layoutJson?.buildable?.margins ?? {
    front: 3,
    rear: 2,
    left: 2,
    right: 2,
  };
  const sbFront = (setbacks.front ?? 3) * scaleFactor;
  const sbRear = (setbacks.rear ?? 2) * scaleFactor;
  const sbLeft = (setbacks.left ?? setbacks.sides ?? 2) * scaleFactor;
  const sbRight = (setbacks.right ?? setbacks.sides ?? 2) * scaleFactor;

  const bw = Math.max(1.2, pw - sbLeft - sbRight);
  const bd = Math.max(1.2, pd - sbFront - sbRear);
  const bCx = (sbLeft - sbRight) / 2;
  const bCz = (sbRear - sbFront) / 2;

  if (showSetbacks) {
    faces.push({
      points: [
        { x: bCx - bw / 2, y: 0.01, z: bCz - bd / 2 },
        { x: bCx + bw / 2, y: 0.01, z: bCz - bd / 2 },
        { x: bCx + bw / 2, y: 0.01, z: bCz + bd / 2 },
        { x: bCx - bw / 2, y: 0.01, z: bCz + bd / 2 },
      ],
      fill: 'rgba(194, 65, 12, 0.08)',
      stroke: 'rgba(194, 65, 12, 0.6)',
      strokeWidth: 1,
      dashed: true,
    });
  }

  const wallColors = {
    top: '#D6D3D1',
    front: '#FFFFFF',
    right: '#F3F1EC',
    left: '#EFECE6',
    back: '#E7E5E4',
  };

  const upperColors = {
    top: '#D6D3D1',
    front: '#FAF9F6',
    right: '#E7E5E4',
    left: '#F3F1EC',
    back: '#D6D3D1',
  };

  const plinthColors = {
    top: '#78716C',
    front: '#A8A29E',
    right: '#78716C',
    left: '#8C847E',
    back: '#57534E',
  };

  const rooms = project.layoutJson?.rooms;
  const hasSecondFloor =
    project.floors === 'G+1' ||
    project.floors === 2 ||
    (Array.isArray(rooms) && rooms.some((r) => r.floor === 2));

  let roofCx = bCx;
  let roofCz = bCz;
  let roofW = bw;
  let roofD = bd;
  const plinthH = 0.12;
  const roofBaseY = hasSecondFloor ? 1.52 : 0.84;

  faces.push(...createBoxFaces(bCx, 0, bCz, bw * 1.02, plinthH, bd * 1.02, plinthColors, '#57534E', 1));

  if (Array.isArray(rooms) && rooms.length > 0) {
    const topFloorNum = hasSecondFloor ? 2 : 1;
    let tMinX = Infinity;
    let tMaxX = -Infinity;
    let tMinZ = Infinity;
    let tMaxZ = -Infinity;

    rooms.forEach((r) => {
      const rx = (Number(r.x) + Number(r.w) / 2 - plotW / 2) * scaleFactor;
      const rz = (Number(r.y) + Number(r.d) / 2 - plotD / 2) * scaleFactor;
      const rw = Math.max(0.15, Number(r.w) * scaleFactor);
      const rd = Math.max(0.15, Number(r.d) * scaleFactor);
      const isUpper = r.floor === 2;
      const isPorch = r.type === 'porch';
      const yBottom = isUpper ? 0.84 : plinthH;
      const h = isPorch ? 0.14 : isUpper ? 0.68 : 0.72;
      const colors = isPorch
        ? { ...upperColors, top: '#FFEDD5', front: '#FFF7ED' }
        : isUpper
          ? upperColors
          : wallColors;

      faces.push(...createBoxFaces(rx, yBottom, rz, rw, h, rd, colors));

      if ((r.floor ?? 1) === topFloorNum && !isPorch) {
        tMinX = Math.min(tMinX, rx - rw / 2);
        tMaxX = Math.max(tMaxX, rx + rw / 2);
        tMinZ = Math.min(tMinZ, rz - rd / 2);
        tMaxZ = Math.max(tMaxZ, rz + rd / 2);
      }
    });

    if (Number.isFinite(tMinX)) {
      roofCx = (tMinX + tMaxX) / 2;
      roofCz = (tMinZ + tMaxZ) / 2;
      roofW = Math.max(0.8, tMaxX - tMinX);
      roofD = Math.max(0.8, tMaxZ - tMinZ);
    }
  } else {
    faces.push(...createBoxFaces(bCx, plinthH, bCz, bw, 0.72, bd, wallColors));
    if (hasSecondFloor) {
      faces.push(...createBoxFaces(bCx, 0.84, bCz, bw * 0.92, 0.68, bd * 0.92, upperColors));
    }
  }

  const hw = (roofW * 1.04) / 2;
  const hd = (roofD * 1.04) / 2;
  if (project.roofStyle === 'Butterfly') {
    faces.push({
      points: [
        { x: roofCx - hw, y: roofBaseY + 0.5, z: roofCz - hd },
        { x: roofCx, y: roofBaseY, z: roofCz - hd },
        { x: roofCx, y: roofBaseY, z: roofCz + hd },
        { x: roofCx - hw, y: roofBaseY + 0.5, z: roofCz + hd },
      ],
      fill: '#9A3412',
      stroke: '#1C1917',
      strokeWidth: 1.2,
    });
    faces.push({
      points: [
        { x: roofCx, y: roofBaseY, z: roofCz - hd },
        { x: roofCx + hw, y: roofBaseY + 0.5, z: roofCz - hd },
        { x: roofCx + hw, y: roofBaseY + 0.5, z: roofCz + hd },
        { x: roofCx, y: roofBaseY, z: roofCz + hd },
      ],
      fill: '#C2410C',
      stroke: '#1C1917',
      strokeWidth: 1.2,
    });
  } else if (project.roofStyle === 'Gabled' || project.roofStyle === 'Hip Roof') {
    const yEave = roofBaseY;
    const yRidge = roofBaseY + 0.54;
    const ridgeW = project.roofStyle === 'Hip Roof' ? hw * 0.55 : hw;
    faces.push({
      points: [
        { x: roofCx - hw, y: yEave, z: roofCz + hd },
        { x: roofCx + hw, y: yEave, z: roofCz + hd },
        { x: roofCx + ridgeW, y: yRidge, z: roofCz },
        { x: roofCx - ridgeW, y: yRidge, z: roofCz },
      ],
      fill: '#C2410C',
      stroke: '#1C1917',
      strokeWidth: 1.2,
    });
    faces.push({
      points: [
        { x: roofCx - hw, y: yEave, z: roofCz - hd },
        { x: roofCx + hw, y: yEave, z: roofCz - hd },
        { x: roofCx + ridgeW, y: yRidge, z: roofCz },
        { x: roofCx - ridgeW, y: yRidge, z: roofCz },
      ],
      fill: '#9A3412',
      stroke: '#1C1917',
      strokeWidth: 1.2,
    });
  } else {
    faces.push(
      ...createBoxFaces(roofCx, roofBaseY, roofCz, roofW * 1.03, 0.1, roofD * 1.03, {
        ...upperColors,
        top: '#57534E',
      }),
    );
  }

  return faces;
}

export function CadMassingViewport({ project }) {
  const [yaw, setYaw] = useState(42);
  const [pitch, setPitch] = useState(28);
  const [preset, setPreset] = useState('iso');
  const [showSetbacks, setShowSetbacks] = useState(true);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, baseYaw: 42, basePitch: 28 });

  const handlePreset = (nextPreset) => {
    setPreset(nextPreset);
    if (nextPreset === 'iso') {
      setYaw(42);
      setPitch(28);
    } else if (nextPreset === 'plan') {
      setYaw(0);
      setPitch(84);
    } else {
      setYaw(0);
      setPitch(8);
    }
  };

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseYaw: yaw,
      basePitch: pitch,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setYaw(dragRef.current.baseYaw + dx * 0.55);
    setPitch(Math.max(4, Math.min(86, dragRef.current.basePitch + dy * 0.45)));
    setPreset('iso');
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const projectedFaces = useMemo(() => {
    const rawFaces = buildMassingFaces(project, showSetbacks);
    const groundFaces = rawFaces.slice(0, showSetbacks ? 3 : 2);
    const massFaces = rawFaces.slice(showSetbacks ? 3 : 2);

    const sortedMass = [...massFaces].sort(
      (a, b) => faceDepth(b.points, yaw, pitch) - faceDepth(a.points, yaw, pitch),
    );

    const allOrdered = [...groundFaces, ...sortedMass];
    const scale = 40;
    const cx = 160;
    const cy = preset === 'plan' ? 88 : 112;

    return allOrdered.map((face) => ({
      ...face,
      svgPoints: face.points
        .map((p) => {
          const [sx, sy] = projectPoint(p, yaw, pitch, scale, cx, cy);
          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
        })
        .join(' '),
    }));
  }, [project, showSetbacks, yaw, pitch, preset]);

  return (
    <div className="rounded-lg cad-grid-subtle border border-warm-border p-3 flex flex-col gap-2 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-surface border border-warm-border">
          {[
            { id: 'iso', label: '3D Iso' },
            { id: 'plan', label: 'Plan' },
            { id: 'front', label: 'Elev' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePreset(item.id)}
              className={`px-2 py-0.5 rounded-sm font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                preset === item.id
                  ? 'bg-terracotta text-white'
                  : 'text-warm-slate hover:text-charcoal'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowSetbacks((prev) => !prev)}
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
            showSetbacks
              ? 'bg-terracotta-soft border-terracotta text-terracotta-hover'
              : 'bg-surface border-warm-border text-warm-slate hover:text-charcoal'
          }`}
        >
          <span>Setbacks</span>
        </button>
      </div>

      <div className="relative select-none">
        <svg
          viewBox="0 0 320 170"
          className="w-full h-auto cursor-grab active:cursor-grabbing touch-none"
          role="img"
          aria-label={`Interactive 3D massing preview for ${project.name}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {projectedFaces.map((face, idx) => (
            <polygon
              key={idx}
              points={face.svgPoints}
              fill={face.fill}
              stroke={face.stroke}
              strokeWidth={face.strokeWidth ?? 1.1}
              strokeDasharray={face.dashed ? '4 3' : undefined}
              strokeLinejoin="round"
            />
          ))}
        </svg>
        <span className="pointer-events-none absolute bottom-1 right-1 font-mono text-[10px] text-warm-slate">
          Drag to orbit · {Math.round(((yaw % 360) + 360) % 360)}°
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-warm-border">
        <span className="font-mono text-[12px] text-charcoal tabular-nums">
          {project.plotSize} · {project.totalSqFt.toLocaleString()} Sq.Ft
        </span>
        <span className="font-mono text-[12px] text-terracotta font-medium whitespace-nowrap">
          {project.floors} · {project.roofStyle}
        </span>
      </div>
    </div>
  );
}
