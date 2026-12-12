import { useState } from 'react';

export function Blueprint2D({
  rooms,
  selectedRoomId,
  exteriorHex,
  interiorHex,
  floorTexture,
  onSelectRoom,
}) {
  const [activeFloor, setActiveFloor] = useState('ground');

  const patternUrl = `url(#bp-tex-${floorTexture})`;
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  const renderRoomBox = (id, x, y, w, h, isPorch = false) => {
    const room = roomMap.get(id);
    if (!room) return null;
    const isSelected = selectedRoomId === id;

    return (
      <g
        key={id}
        onClick={() => onSelectRoom(id)}
        className="cursor-pointer group"
        role="button"
        tabIndex={0}
        aria-label={`Select ${room.name}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectRoom(id);
          }
        }}
      >
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill={isPorch ? 'rgba(6,182,212,0.1)' : patternUrl}
          fillOpacity={isPorch ? 1 : isSelected ? 0.55 : 0.35}
          stroke={isSelected ? '#06B6D4' : '#334155'}
          strokeWidth={isSelected ? 2.5 : 1.5}
          strokeDasharray={isPorch && !isSelected ? '5 4' : undefined}
        />
        {isSelected && (
          <rect
            x={x + 2}
            y={y + 2}
            width={w - 4}
            height={h - 4}
            fill="rgba(6, 182, 212, 0.12)"
            stroke="none"
            pointerEvents="none"
          />
        )}
        <text
          x={x + w / 2}
          y={y + h / 2 - 8}
          textAnchor="middle"
          fill={isSelected ? '#ACEDFF' : '#F1F5F9'}
          fontFamily="Instrument Sans, sans-serif"
          fontSize="13"
          fontWeight="600"
        >
          {room.name.toUpperCase()}
        </text>
        <text
          x={x + w / 2}
          y={y + h / 2 + 10}
          textAnchor="middle"
          fill={isSelected ? '#06B6D4' : '#94A3B8'}
          fontFamily="Spline Sans Mono, monospace"
          fontSize="11"
        >
          {`${room.dimensionsLabel} · ${room.sqft} Sq.Ft`}
        </text>
      </g>
    );
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 pt-16 pb-20">
      <div className="mb-3 inline-flex items-center gap-1 rounded bg-dark-surface-container-low border border-[#1E293B] p-1">
        <button
          type="button"
          onClick={() => setActiveFloor('ground')}
          className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeFloor === 'ground'
              ? 'bg-dark-primary-container text-dark-on-primary-container border border-[#06B6D4]'
              : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
          }`}
        >
          Ground Floor Plan
        </button>
        <button
          type="button"
          onClick={() => setActiveFloor('upper')}
          className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeFloor === 'upper'
              ? 'bg-dark-primary-container text-dark-on-primary-container border border-[#06B6D4]'
              : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
          }`}
        >
          Upper Level (G+1)
        </button>
      </div>

      <svg
        viewBox="0 0 680 420"
        className="w-full max-w-2xl h-auto select-none"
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

        <rect
          x="120"
          y="40"
          width="440"
          height="320"
          fill="#0F172A"
          stroke={exteriorHex}
          strokeWidth="6"
        />
        <rect
          x="123"
          y="43"
          width="434"
          height="314"
          fill="none"
          stroke="#06B6D4"
          strokeWidth="1"
          strokeOpacity="0.6"
        />

        {activeFloor === 'ground' ? (
          <g>
            {renderRoomBox('kitchen', 130, 50, 220, 105)}
            {renderRoomBox('living', 130, 160, 220, 190)}
            {renderRoomBox('bed3', 355, 50, 195, 130)}
            {renderRoomBox('baths', 355, 185, 195, 75)}
            {renderRoomBox('porch', 355, 265, 195, 85, true)}

            <line x1="130" y1="157" x2="348" y2="157" stroke={interiorHex} strokeWidth="3" />
            <line x1="352" y1="50" x2="352" y2="350" stroke={interiorHex} strokeWidth="3" />
            <line x1="355" y1="182" x2="550" y2="182" stroke={interiorHex} strokeWidth="3" />

            <line x1="175" y1="360" x2="305" y2="360" stroke="#06B6D4" strokeWidth="4" />
            <line x1="120" y1="185" x2="120" y2="285" stroke="#06B6D4" strokeWidth="4" />

            <path
              d="M 425 265 A 28 28 0 0 0 453 237"
              fill="none"
              stroke="#06B6D4"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <line x1="425" y1="265" x2="425" y2="237" stroke="#F1F5F9" strokeWidth="2" />
          </g>
        ) : (
          <g>
            {renderRoomBox('master', 130, 50, 220, 215)}
            <rect
              x="130"
              y="270"
              width="220"
              height="80"
              fill="rgba(6, 182, 212, 0.08)"
              stroke="#475569"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <text
              x="240"
              y="314"
              textAnchor="middle"
              fill="#94A3B8"
              fontFamily="Spline Sans Mono, monospace"
              fontSize="11"
            >
              CANTILEVERED BALCONY DECK
            </text>
            {renderRoomBox('bed2', 355, 50, 195, 190)}
            {renderRoomBox('baths', 355, 245, 195, 105)}

            <line x1="352" y1="50" x2="352" y2="350" stroke={interiorHex} strokeWidth="3" />
            <line x1="355" y1="242" x2="550" y2="242" stroke={interiorHex} strokeWidth="3" />
            <line x1="165" y1="267" x2="300" y2="267" stroke="#06B6D4" strokeWidth="4" />
          </g>
        )}

        <line x1="120" y1="384" x2="560" y2="384" stroke="#06B6D4" strokeWidth="1" />
        <line x1="120" y1="378" x2="120" y2="390" stroke="#06B6D4" strokeWidth="1" />
        <line x1="560" y1="378" x2="560" y2="390" stroke="#06B6D4" strokeWidth="1" />
        <text
          x="340"
          y="402"
          textAnchor="middle"
          fill="#06B6D4"
          fontFamily="Spline Sans Mono, monospace"
          fontSize="11"
        >
          40.0 ft FRONTAGE · 32.0 ft DEPTH
        </text>
      </svg>
    </div>
  );
}
