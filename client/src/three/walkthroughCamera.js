const DEFAULT_BOUNDS = { minX: -12, maxX: 12, minZ: -12, maxZ: 12 };

export function clampValue(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function computeWalkBounds(rooms = []) {
  const groundRooms = rooms.filter((r) => r && r.floor !== 'upper' && r.floor !== 2);
  const source = groundRooms.length > 0 ? groundRooms : rooms.filter(Boolean);

  if (source.length === 0) {
    return { ...DEFAULT_BOUNDS };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const room of source) {
    const cx = Number(room.center3D?.[0]) || 0;
    const cz = Number(room.center3D?.[2]) || 0;
    const halfW = (Number(room.widthFt) || Number(room.planRect?.w) || Number(room.w) || 8) / 2;
    const halfD = (Number(room.lengthFt) || Number(room.planRect?.h) || Number(room.d) || 8) / 2;
    minX = Math.min(minX, cx - halfW);
    maxX = Math.max(maxX, cx + halfW);
    minZ = Math.min(minZ, cz - halfD);
    maxZ = Math.max(maxZ, cz + halfD);
  }

  // Inset by 1ft wall clearance around the real buildable room footprint
  const insetMinX = minX + 1.0;
  const insetMaxX = maxX - 1.0;
  const insetMinZ = minZ + 1.0;
  const insetMaxZ = maxZ - 1.0;

  if (insetMinX >= insetMaxX || insetMinZ >= insetMaxZ) {
    return {
      minX,
      maxX,
      minZ,
      maxZ,
    };
  }

  return {
    minX: insetMinX,
    maxX: insetMaxX,
    minZ: insetMinZ,
    maxZ: insetMaxZ,
  };
}

export function clampWalkPosition(x, z, bounds) {
  return {
    x: clampValue(x, bounds.minX, bounds.maxX),
    z: clampValue(z, bounds.minZ, bounds.maxZ),
  };
}

export function getCameraPresetForState(mode, room, rooms = []) {
  const fallbackRoom =
    room ||
    rooms.find((r) => r.id === 'living' || /living/i.test(r.name || '')) ||
    rooms[0] || { id: 'living', floor: 'ground', center3D: [-8, 4.5, 4] };

  const rx = Number(fallbackRoom.center3D?.[0]) || 0;
  const rz = Number(fallbackRoom.center3D?.[2]) || 0;

  if (mode === 'walk') {
    const eyeY = fallbackRoom.floor === 'upper' ? 15.5 : 5.5;
    const bounds = computeWalkBounds(rooms.length ? rooms : [fallbackRoom]);
    const clampedPos = clampWalkPosition(rx, rz, bounds);

    // Aim inward toward the house center so the camera opens into the room rather than a wall
    const dirX = Math.abs(clampedPos.x) > 1 ? -Math.sign(clampedPos.x) * 4.5 : 2.5;
    const dirZ = Math.abs(clampedPos.z) > 1 ? -Math.sign(clampedPos.z) * 5.5 : -5.5;
    const lookTarget = clampWalkPosition(clampedPos.x + dirX, clampedPos.z + dirZ, bounds);

    return {
      pos: [clampedPos.x, eyeY, clampedPos.z],
      look: [lookTarget.x, eyeY - 0.2, lookTarget.z],
    };
  }

  if (mode === 'dollhouse') {
    return {
      pos: [rx * 0.35 + 24, 36, rz * 0.35 + 28],
      look: [rx * 0.45, 5.5, rz * 0.45],
    };
  }

  const signX = rx >= 0 ? 1 : -1;
  return {
    pos: [signX * 32 + rx * 0.25, 24, 38 + rz * 0.15],
    look: [rx * 0.28, 7.5, rz * 0.25],
  };
}
