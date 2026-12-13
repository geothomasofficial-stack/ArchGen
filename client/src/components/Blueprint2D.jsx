import { useMemo, useState } from 'react';

function renderDoorArc(room, door, idx, px, py, scale) {
  const rx = px(room.x);
  const ry = py(room.y);
  const rw = room.w * scale;
  const rd = room.d * scale;
  const off = door.offset * scale;
  const r = Math.max(8, Math.min(door.width * scale, 34));

  let hx;
  let hy;
  let leafX;
  let leafY;
  let endX;
  let endY;
  let sweepFlag = 1;

  if (door.wall === 'N') {
    hx = rx + off;
    hy = ry;
    leafX = hx;
    leafY = hy + r;
    endX = hx + r;
    endY = hy;
    sweepFlag = 0;
  } else if (door.wall === 'S') {
    hx = rx + off;
    hy = ry + rd;
    leafX = hx;
    leafY = hy - r;
    endX = hx + r;
    endY = hy;
    sweepFlag = 1;
  } else if (door.wall === 'W') {
    hx = rx;
    hy = ry + off;
    leafX = hx + r;
    leafY = hy;
    endX = hx;
    endY = hy + r;
    sweepFlag = 1;
  } else {
    hx = rx + rw;
    hy = ry + off;
    leafX = hx - r;
    leafY = hy;
    endX = hx;
    endY = hy + r;
    sweepFlag = 0;
  }

  return (
    <g key={`${room.id}-door-${idx}`} pointerEvents="none">
      <line x1={hx} y1={hy} x2={leafX} y2={leafY} stroke="#F1F5F9" strokeWidth="1.6" />
      <path
        d={`M ${leafX} ${leafY} A ${r} ${r} 0 0 ${sweepFlag} ${endX} ${endY}`}
        fill="none"
        stroke="#06B6D4"
        strokeWidth="1.1"
        strokeDasharray="3 2.5"
      />
    </g>
  );
}

function renderWindowBar(room, win, idx, px, py, scale) {
  const rx = px(room.x);
  const ry = py(room.y);
  const rw = room.w * scale;
  const rd = room.d * scale;
  const off = win.offset * scale;
  const wLen = Math.max(10, win.width * scale);

  let x1;
  let y1;
  let x2;
  let y2;

  if (win.wall === 'N') {
    x1 = rx + off;
    y1 = ry;
    x2 = x1 + wLen;
    y2 = ry;
  } else if (win.wall === 'S') {
    x1 = rx + off;
    y1 = ry + rd;
    x2 = x1 + wLen;
    y2 = ry + rd;
  } else if (win.wall === 'W') {
    x1 = rx;
    y1 = ry + off;
    x2 = rx;
    y2 = y1 + wLen;
  } else {
    x1 = rx + rw;
    y1 = ry + off;
    x2 = rx + rw;
    y2 = y1 + wLen;
  }

  return (
    <line
      key={`${room.id}-win-${idx}`}
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke="#38BDF8"
      strokeWidth="4"
      strokeLinecap="butt"
      pointerEvents="none"
    />
  );
}

export function Blueprint2D({
  layout,
  selectedRoomId,
  onSelectRoom,
  exteriorHex = '#E2E8F0',
  interiorHex = '#F8FAFC',
  floorTexture = 'wood',
  zoom = 100,
  compact = false,
}) {
  const [activeFloor, setActiveFloor] = useState(1);

  const hasSecondFloor = useMemo(
    () => Boolean(layout?.floors === 2 || layout?.rooms?.some((r) => r.floor === 2)),
    [layout],
  );
  const currentFloor = hasSecondFloor ? activeFloor : 1;

  const floorRooms = useMemo(
    () => (layout?.rooms || []).filter((r) => (r.floor ?? 1) === currentFloor),
    [layout, currentFloor],
  );

  if (!layout || !layout.plotWidth || !layout.plotLength) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6 font-mono text-[13px] text-dark-on-surface-variant">
        No blueprint layout loaded yet.
      </div>
    );
  }

  const vw = 680;
  const vh = 460;
  const padLeft = 86;
  const padRight = 80;
  const padTop = 58;
  const padBottom = 56;
  const availW = vw - padLeft - padRight;
  const availH = vh - padTop - padBottom;

  const scale = Math.min(availW / layout.plotWidth, availH / layout.plotLength);
  const plotPxW = layout.plotWidth * scale;
  const plotPxH = layout.plotLength * scale;
  const originX = padLeft + (availW - plotPxW) / 2;
  const originY = padTop + (availH - plotPxH) / 2;

  const px = (ftX) => originX + ftX * scale;
  const py = (ftY) => originY + ftY * scale;

  const buildable = layout.buildable ?? {
    x: 2,
    y: 2,
    w: layout.plotWidth - 4,
    d: layout.plotLength - 5,
  };

  const patternUrl = `url(#bp-tex-${floorTexture})`;
  const facingLabel = (layout.facing || 'East')[0].toUpperCase();
  const entryX =
    layout.facing === 'East'
      ? originX + plotPxW + 8
      : layout.facing === 'West'
        ? originX - 66
        : originX + plotPxW / 2 - 30;
  const entryY =
    layout.facing === 'North'
      ? originY - 26
      : layout.facing === 'South'
        ? originY + plotPxH + 10
        : originY + plotPxH / 2 - 11;

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center ${
        compact ? 'p-3' : 'p-6 pt-16 pb-20'
      }`}
    >
      {/* Top Controls: Floor Switcher + Total Sq.Ft Pill */}
      <div className="mb-3 flex flex-wrap items-center justify-center gap-3 z-10">
        {hasSecondFloor && (
          <div className="inline-flex items-center gap-1 rounded bg-dark-surface-container-low border border-[#1E293B] p-1">
            <button
              type="button"
              onClick={() => setActiveFloor(1)}
              className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                currentFloor === 1
                  ? 'bg-dark-primary-container text-dark-on-primary-container border border-[#06B6D4]'
                  : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
              }`}
            >
              Floor 1 (Ground)
            </button>
            <button
              type="button"
              onClick={() => setActiveFloor(2)}
              className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                currentFloor === 2
                  ? 'bg-dark-primary-container text-dark-on-primary-container border border-[#06B6D4]'
                  : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
              }`}
            >
              Floor 2 (G+1)
            </button>
          </div>
        )}

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-dark-surface-container border border-[#1E293B] font-mono text-[12px] text-[#06B6D4] tabular-nums">
          <span>TOTAL: {(layout.totalSqFt ?? 0).toLocaleString()} Sq.Ft</span>
          <span className="text-dark-on-surface-variant">·</span>
          <span className="text-dark-on-surface-variant">{layout.rooms?.length ?? 0} Zones</span>
        </div>
      </div>

      <div
        style={{ transform: `scale(${zoom / 100})` }}
        className="transition-transform duration-150 w-full max-w-2xl flex items-center justify-center"
      >
        <svg
          viewBox={`0 0 ${vw} ${vh}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label="Interactive 2D CAD architectural floorplan"
        >
          <defs>
            <pattern id="bp-tex-wood" width="20" height="8" patternUnits="userSpaceOnUse">
              <rect width="20" height="8" fill="#5C3D28" />
              <line x1="0" y1="4" x2="20" y2="4" stroke="#3E2718" strokeWidth="0.8" />
              <line x1="10" y1="0" x2="10" y2="4" stroke="#3E2718" strokeWidth="0.8" />
            </pattern>
            <pattern id="bp-tex-tile" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="16" fill="#CBD5E1" />
              <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#94A3B8" strokeWidth="0.8" />
            </pattern>
            <pattern id="bp-tex-granite" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#334155" />
              <circle cx="3" cy="3" r="0.8" fill="#64748B" />
              <circle cx="9" cy="8" r="0.9" fill="#1E293B" />
              <circle cx="6" cy="5" r="0.6" fill="#94A3B8" />
            </pattern>
          </defs>

          {/* Outer Plot Boundary */}
          <rect
            x={originX}
            y={originY}
            width={plotPxW}
            height={plotPxH}
            fill="rgba(15, 23, 42, 0.78)"
            stroke="#334155"
            strokeWidth="1.5"
            strokeDasharray="6 4"
            rx="2"
          />

          {/* Plot Width Dimension Line (Top) */}
          <line x1={originX} y1={originY - 18} x2={originX + plotPxW} y2={originY - 18} stroke="#06B6D4" strokeWidth="1" />
          <line x1={originX} y1={originY - 24} x2={originX} y2={originY - 12} stroke="#06B6D4" strokeWidth="1" />
          <line x1={originX + plotPxW} y1={originY - 24} x2={originX + plotPxW} y2={originY - 12} stroke="#06B6D4" strokeWidth="1" />
          <rect x={originX + plotPxW / 2 - 36} y={originY - 29} width="72" height="20" rx="4" fill="#0F172A" stroke="#1E293B" />
          <text
            x={originX + plotPxW / 2}
            y={originY - 15}
            textAnchor="middle"
            fill="#06B6D4"
            fontFamily="Spline Sans Mono, monospace"
            fontSize="11"
          >
            {Number(layout.plotWidth).toFixed(1)} ft
          </text>

          {/* Plot Length Dimension Line (Left) */}
          <line x1={originX - 20} y1={originY} x2={originX - 20} y2={originY + plotPxH} stroke="#06B6D4" strokeWidth="1" />
          <line x1={originX - 26} y1={originY} x2={originX - 14} y2={originY} stroke="#06B6D4" strokeWidth="1" />
          <line x1={originX - 26} y1={originY + plotPxH} x2={originX - 14} y2={originY + plotPxH} stroke="#06B6D4" strokeWidth="1" />
          <rect x={originX - 58} y={originY + plotPxH / 2 - 10} width="66" height="20" rx="4" fill="#0F172A" stroke="#1E293B" />
          <text
            x={originX - 25}
            y={originY + plotPxH / 2 + 4}
            textAnchor="middle"
            fill="#06B6D4"
            fontFamily="Spline Sans Mono, monospace"
            fontSize="11"
          >
            {Number(layout.plotLength).toFixed(1)} ft
          </text>

          {/* Buildable Setback Footprint with Outer Wall Thickness */}
          <rect
            x={px(buildable.x)}
            y={py(buildable.y)}
            width={buildable.w * scale}
            height={buildable.d * scale}
            fill="#0F172A"
            stroke={exteriorHex}
            strokeWidth="5"
          />
          <rect
            x={px(buildable.x)}
            y={py(buildable.y)}
            width={buildable.w * scale}
            height={buildable.d * scale}
            fill="none"
            stroke="#06B6D4"
            strokeWidth="1"
            strokeOpacity="0.6"
          />

          {/* Rooms */}
          {floorRooms.map((room) => {
            const rx = px(room.x);
            const ry = py(room.y);
            const rw = room.w * scale;
            const rd = room.d * scale;
            const isSelected = selectedRoomId === room.id;
            const isPorch = room.type === 'porch';
            const isStair = room.type === 'staircase';
            const smallRoom = rw < 78 || rd < 44;

            return (
              <g
                key={room.id}
                onClick={() => onSelectRoom?.(room.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Select ${room.name}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRoom?.(room.id);
                  }
                }}
              >
                <rect
                  x={rx}
                  y={ry}
                  width={rw}
                  height={rd}
                  fill={isPorch ? 'rgba(6,182,212,0.1)' : isStair ? 'rgba(51,65,85,0.55)' : patternUrl}
                  fillOpacity={isPorch || isStair ? 1 : isSelected ? 0.55 : 0.35}
                  stroke={isSelected ? '#06B6D4' : interiorHex}
                  strokeOpacity={isSelected ? 1 : 0.55}
                  strokeWidth={isSelected ? 2.5 : 2}
                  strokeDasharray={isPorch && !isSelected ? '5 4' : undefined}
                />

                {/* Staircase treads */}
                {isStair &&
                  Array.from({ length: 6 }).map((_, sIdx) => {
                    const stepY = ry + ((sIdx + 1) * rd) / 7;
                    return (
                      <line
                        key={sIdx}
                        x1={rx + 4}
                        y1={stepY}
                        x2={rx + rw - 4}
                        y2={stepY}
                        stroke="#94A3B8"
                        strokeWidth="1"
                        strokeOpacity="0.6"
                      />
                    );
                  })}

                {isSelected && (
                  <rect
                    x={rx + 2}
                    y={ry + 2}
                    width={Math.max(0, rw - 4)}
                    height={Math.max(0, rd - 4)}
                    fill="rgba(6, 182, 212, 0.14)"
                    pointerEvents="none"
                  />
                )}

                <text
                  x={rx + rw / 2}
                  y={ry + rd / 2 - (smallRoom ? 2 : 6)}
                  textAnchor="middle"
                  fill={isSelected ? '#ACEDFF' : '#F1F5F9'}
                  fontFamily="Instrument Sans, sans-serif"
                  fontSize={smallRoom ? '9.5' : '11.5'}
                  fontWeight="600"
                  pointerEvents="none"
                >
                  {room.name.toUpperCase()}
                </text>
                <text
                  x={rx + rw / 2}
                  y={ry + rd / 2 + (smallRoom ? 10 : 10)}
                  textAnchor="middle"
                  fill={isSelected ? '#06B6D4' : '#94A3B8'}
                  fontFamily="Spline Sans Mono, monospace"
                  fontSize={smallRoom ? '8.5' : '10'}
                  pointerEvents="none"
                >
                  {`${room.w}'×${room.d}' · ${room.sqft}sf`}
                </text>

                {(room.windows || []).map((w, wIdx) => renderWindowBar(room, w, wIdx, px, py, scale))}
                {(room.doors || []).map((d, dIdx) => renderDoorArc(room, d, dIdx, px, py, scale))}
              </g>
            );
          })}

          {/* Entrance Facing Badge */}
          <g pointerEvents="none">
            <rect
              x={entryX}
              y={entryY}
              width="62"
              height="20"
              rx="4"
              fill="#004E5C"
              stroke="#06B6D4"
              strokeWidth="1"
            />
            <text
              x={entryX + 31}
              y={entryY + 13}
              textAnchor="middle"
              fill="#ACEDFF"
              fontFamily="Spline Sans Mono, monospace"
              fontSize="10"
            >
              ENTRY:{facingLabel}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
