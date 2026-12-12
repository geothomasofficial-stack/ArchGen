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

function createBoxFaces(cx, yBottom, cz, w, h, d, colors, stroke = '#06B6D4', strokeWidth = 1.2) {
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
    { points: [p010, p110, p111, p011], fill: colors.top, stroke, strokeWidth: strokeWidth + 0.2 },
  ];
}

function buildMassingFaces(project, showSetbacks) {
  const faces = [];
  const maxDim = Math.max(project.plotWidth, project.plotDepth);
  const pw = (project.plotWidth / maxDim) * 4.2;
  const pd = (project.plotDepth / maxDim) * 4.2;

  faces.push({
    points: [
      { x: -pw / 2, y: 0, z: -pd / 2 },
      { x: pw / 2, y: 0, z: -pd / 2 },
      { x: pw / 2, y: 0, z: pd / 2 },
      { x: -pw / 2, y: 0, z: pd / 2 },
    ],
    fill: 'rgba(15,23,42,0.72)',
    stroke: '#334155',
    strokeWidth: 1,
    dashed: true,
  });

  const scaleFactor = 4.2 / maxDim;
  const sbFront = project.setbacks.front * scaleFactor;
  const sbRear = project.setbacks.rear * scaleFactor;
  const sbLeft = project.setbacks.left * scaleFactor;
  const sbRight = project.setbacks.right * scaleFactor;

  const bw = Math.max(1.4, pw - sbLeft - sbRight);
  const bd = Math.max(1.4, pd - sbFront - sbRear);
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
      fill: 'rgba(6,182,212,0.06)',
      stroke: 'rgba(6,182,212,0.55)',
      strokeWidth: 1,
      dashed: true,
    });
  }

  const wallColors = {
    top: '#1E293B',
    front: '#E2E8F0',
    right: '#CBD5E1',
    left: '#CBD5E1',
    back: '#94A3B8',
  };

  const upperColors = {
    top: '#1E293B',
    front: '#F1F5F9',
    right: '#CBD5E1',
    left: '#E2E8F0',
    back: '#94A3B8',
  };

  if (project.roofStyle === 'Butterfly') {
    faces.push(...createBoxFaces(bCx, 0, bCz, bw * 0.92, 0.95, bd * 0.86, wallColors));
    const hw = (bw * 0.96) / 2;
    const hd = (bd * 0.9) / 2;
    faces.push({
      points: [
        { x: bCx - hw, y: 1.48, z: bCz - hd },
        { x: bCx, y: 0.95, z: bCz - hd },
        { x: bCx, y: 0.95, z: bCz + hd },
        { x: bCx - hw, y: 1.48, z: bCz + hd },
      ],
      fill: '#1E293B',
      stroke: '#06B6D4',
      strokeWidth: 1.4,
    });
    faces.push({
      points: [
        { x: bCx, y: 0.95, z: bCz - hd },
        { x: bCx + hw, y: 1.48, z: bCz - hd },
        { x: bCx + hw, y: 1.48, z: bCz + hd },
        { x: bCx, y: 0.95, z: bCz + hd },
      ],
      fill: '#283548',
      stroke: '#06B6D4',
      strokeWidth: 1.4,
    });
  } else if (project.roofStyle === 'Gabled' || project.roofStyle === 'Hip Roof') {
    faces.push(...createBoxFaces(bCx, 0, bCz, bw * 0.88, 0.72, bd * 0.82, wallColors));
    const hw = (bw * 0.96) / 2;
    const hd = (bd * 0.9) / 2;
    const yEave = 0.72;
    const yRidge = 1.28;
    const ridgeW = project.roofStyle === 'Hip Roof' ? hw * 0.55 : hw;
    faces.push({
      points: [
        { x: bCx - hw, y: yEave, z: bCz + hd },
        { x: bCx + hw, y: yEave, z: bCz + hd },
        { x: bCx + ridgeW, y: yRidge, z: bCz },
        { x: bCx - ridgeW, y: yRidge, z: bCz },
      ],
      fill: '#1E293B',
      stroke: '#06B6D4',
      strokeWidth: 1.3,
    });
    faces.push({
      points: [
        { x: bCx - hw, y: yEave, z: bCz - hd },
        { x: bCx + hw, y: yEave, z: bCz - hd },
        { x: bCx + ridgeW, y: yRidge, z: bCz },
        { x: bCx - ridgeW, y: yRidge, z: bCz },
      ],
      fill: '#283548',
      stroke: '#06B6D4',
      strokeWidth: 1.3,
    });
  } else {
    faces.push(...createBoxFaces(bCx, 0, bCz, bw * 0.92, 0.72, bd * 0.88, wallColors));
    if (project.floors !== 'Ground') {
      faces.push(
        ...createBoxFaces(bCx - bw * 0.05, 0.72, bCz - bd * 0.04, bw * 0.78, 0.68, bd * 0.72, upperColors),
      );
    }
    faces.push(
      ...createBoxFaces(bCx + bw * 0.25, 0.65, bCz + bd * 0.34, bw * 0.42, 0.09, bd * 0.26, {
        ...upperColors,
        top: '#004E5C',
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
    const groundFaces = rawFaces.slice(0, showSetbacks ? 2 : 1);
    const massFaces = rawFaces.slice(showSetbacks ? 2 : 1);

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
    <div className="rounded-md cad-grid-subtle border border-[#1E293B] p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-0.5 rounded bg-dark-surface-container border border-[#1E293B]">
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
                  ? 'bg-dark-primary-container text-dark-on-primary-container border border-[#06B6D4]/60'
                  : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowSetbacks((prev) => !prev)}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
            showSetbacks
              ? 'bg-dark-primary-container/60 border-[#06B6D4]/60 text-dark-on-primary-container'
              : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:text-[#F1F5F9]'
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
              strokeWidth={face.strokeWidth ?? 1.2}
              strokeDasharray={face.dashed ? '4 3' : undefined}
              strokeLinejoin="round"
            />
          ))}
        </svg>
        <span className="pointer-events-none absolute bottom-1 right-1 font-mono text-[10px] text-dark-on-surface-variant/80">
          Drag to orbit · {Math.round(((yaw % 360) + 360) % 360)}°
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[12px] text-[#F1F5F9] tabular-nums">
          {project.plotSize} · {project.totalSqFt.toLocaleString()} Sq.Ft
        </span>
        <span className="font-mono text-[12px] text-[#06B6D4] whitespace-nowrap">
          {project.floors} · {project.roofStyle}
        </span>
      </div>
    </div>
  );
}
