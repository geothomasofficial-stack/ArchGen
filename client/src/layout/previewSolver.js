const SETBACKS = { front: 3, sides: 2, rear: 2 };
const VALID_FACINGS = new Set(['North', 'South', 'East', 'West']);

function snapHalf(val) {
  return Math.round(val * 2) / 2;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function normalizeFacing(raw) {
  if (!raw) return 'East';
  const formatted = String(raw).trim();
  const cap = formatted.charAt(0).toUpperCase() + formatted.slice(1).toLowerCase();
  return VALID_FACINGS.has(cap) ? cap : 'East';
}

function computeBuildable(plotWidth, plotLength, facing) {
  let x = SETBACKS.sides;
  let y = SETBACKS.rear;
  let w = plotWidth - SETBACKS.sides * 2;
  let d = plotLength - SETBACKS.front - SETBACKS.rear;

  if (facing === 'North') {
    y = SETBACKS.front;
  } else if (facing === 'East') {
    x = SETBACKS.rear;
    y = SETBACKS.sides;
    w = plotWidth - SETBACKS.front - SETBACKS.rear;
    d = plotLength - SETBACKS.sides * 2;
  } else if (facing === 'West') {
    x = SETBACKS.front;
    y = SETBACKS.sides;
    w = plotWidth - SETBACKS.front - SETBACKS.rear;
    d = plotLength - SETBACKS.sides * 2;
  }

  return { x: snapHalf(x), y: snapHalf(y), w: snapHalf(w), d: snapHalf(d), facing };
}

function createDoor(wall, roomW, roomD, width = 3) {
  const wallLen = wall === 'N' || wall === 'S' ? roomW : roomD;
  const safeW = Math.min(width, Math.max(1.5, wallLen - 0.5));
  const maxOff = Math.max(0.25, wallLen - safeW - 0.25);
  return {
    wall,
    offset: snapHalf(clamp(wallLen / 2 - safeW / 2, 0.25, maxOff)),
    width: snapHalf(safeW),
  };
}

function createWindow(wall, roomW, roomD, width = 4) {
  const wallLen = wall === 'N' || wall === 'S' ? roomW : roomD;
  if (wallLen < 3) return null;
  const targetW = Math.min(width, Math.max(2, wallLen - 1.5));
  const maxOff = Math.max(0.25, wallLen - targetW - 0.25);
  return {
    wall,
    offset: snapHalf(clamp(wallLen / 2 - targetW / 2, 0.25, maxOff)),
    width: snapHalf(targetW),
  };
}

function makeRoom(id, name, type, floor, rx, ry, rw, rd, doors = [], windows = []) {
  const w = snapHalf(rw);
  const d = snapHalf(rd);
  return {
    id,
    name,
    type,
    floor,
    x: snapHalf(rx),
    y: snapHalf(ry),
    w,
    d,
    sqft: Math.round(w * d),
    doors,
    windows,
  };
}

function transformRoom(room, facing, F, D) {
  const { x: rx, y: ry, w: rw, d: rd } = room;
  const mapOp = (op) => {
    const { wall, offset, width } = op;
    if (facing === 'South') return op;
    if (facing === 'North') {
      const wallMap = { N: 'S', S: 'N', E: 'W', W: 'E' };
      const wallLen = wall === 'N' || wall === 'S' ? rw : rd;
      return { wall: wallMap[wall], offset: snapHalf(wallLen - offset - width), width };
    }
    if (facing === 'East') {
      const wallMap = { S: 'E', N: 'W', E: 'N', W: 'S' };
      const newOffset = wall === 'N' || wall === 'S' ? rw - offset - width : offset;
      return { wall: wallMap[wall], offset: snapHalf(newOffset), width };
    }
    const wallMap = { S: 'W', N: 'E', W: 'N', E: 'S' };
    const newOffset = wall === 'E' || wall === 'W' ? rd - offset - width : offset;
    return { wall: wallMap[wall], offset: snapHalf(newOffset), width };
  };

  let x;
  let y;
  let w;
  let d;
  if (facing === 'South') {
    x = SETBACKS.sides + rx;
    y = SETBACKS.rear + ry;
    w = rw;
    d = rd;
  } else if (facing === 'North') {
    x = SETBACKS.sides + (F - rx - rw);
    y = SETBACKS.front + (D - ry - rd);
    w = rw;
    d = rd;
  } else if (facing === 'East') {
    x = SETBACKS.rear + ry;
    y = SETBACKS.sides + (F - rx - rw);
    w = rd;
    d = rw;
  } else {
    x = SETBACKS.front + (D - ry - rd);
    y = SETBACKS.sides + rx;
    w = rd;
    d = rw;
  }

  return {
    ...room,
    x: snapHalf(x),
    y: snapHalf(y),
    w: snapHalf(w),
    d: snapHalf(d),
    sqft: Math.round(snapHalf(w) * snapHalf(d)),
    doors: room.doors.map(mapOp),
    windows: room.windows.map(mapOp),
  };
}

export function generatePreviewLayout(inputs) {
  const plotWidth = Number(inputs.plotWidth);
  const plotLength = Number(inputs.plotLength);
  const floors = Number(inputs.floors) === 2 ? 2 : 1;
  const facing = normalizeFacing(inputs.facing);
  const bedrooms = Math.max(1, Math.min(5, Number(inputs.bedrooms) || 2));
  const attachedBaths = Math.max(0, Math.min(bedrooms, Number(inputs.attachedBaths) || 0));
  const commonBaths = Math.max(0, Math.min(2, Number(inputs.commonBaths) || 0));
  const kitchenType = String(inputs.kitchenType || 'open').toLowerCase() === 'closed' ? 'closed' : 'open';
  const hasPorch = inputs.hasPorch !== false;
  const roofStyle = inputs.roofStyle || 'Flat Modern';

  if (!Number.isFinite(plotWidth) || !Number.isFinite(plotLength) || plotWidth < 20 || plotLength < 22) {
    return { error: 'Plot width (>= 20 ft) and length (>= 22 ft) are required.', layout: null };
  }

  const buildable = computeBuildable(plotWidth, plotLength, facing);
  const F = facing === 'East' || facing === 'West' ? buildable.d : buildable.w;
  const D = facing === 'East' || facing === 'West' ? buildable.w : buildable.d;

  if (F < 16 || D < 18 || F * D < 320) {
    return {
      error: `Plot is too small after setbacks (3ft front, 2ft sides/rear). Buildable area is ${F} × ${D} ft (minimum 16 × 18 ft).`,
      layout: null,
    };
  }

  const floor1Beds = floors === 1 ? bedrooms : bedrooms <= 1 ? 0 : bedrooms <= 3 ? 1 : 2;
  const floor2Beds = floors === 2 ? bedrooms - floor1Beds : 0;
  const maxBedsPerBand = Math.floor((F - (commonBaths > 0 ? 4.5 : 0)) / 7);

  if (floor1Beds > maxBedsPerBand || (floors === 2 && floor2Beds > maxBedsPerBand * 2)) {
    return {
      error: `Buildable frontage (${F} ft) is too narrow for ${bedrooms} bedrooms on ${floors} floor(s). Enlarge plot or switch to G+1.`,
      layout: null,
    };
  }

  const floor1Attached = Math.min(attachedBaths, floor1Beds);
  const floor2Attached = Math.min(attachedBaths - floor1Attached, floor2Beds);
  const floor1Common = Math.min(1, commonBaths);
  const floor2Common = floors === 2 ? Math.max(0, commonBaths - floor1Common) : 0;

  const frontDepth = snapHalf(clamp(D * 0.29, 7, Math.max(7, D - 13)));
  const midDepth = snapHalf(clamp(D * 0.25, 6, Math.max(6, D - frontDepth - 7)));
  const y2 = snapHalf(D - frontDepth);
  const y1 = snapHalf(y2 - midDepth);

  const f1Rooms = [];
  if (hasPorch) {
    const porchW = snapHalf(clamp(F * 0.34, 6, F - 10));
    const livingW = snapHalf(F - porchW);
    f1Rooms.push(
      makeRoom('living', 'Living Room', 'living', 1, 0, y2, livingW, frontDepth, [
        createDoor('S', livingW, frontDepth, 3.5),
        createDoor('E', livingW, frontDepth, 3),
      ]),
      makeRoom('porch', 'Front Sit-Out', 'porch', 1, livingW, y2, porchW, frontDepth, [
        createDoor('S', porchW, frontDepth, 4),
        createDoor('W', porchW, frontDepth, 3),
      ]),
    );
  } else {
    f1Rooms.push(
      makeRoom('living', 'Living Room', 'living', 1, 0, y2, F, frontDepth, [
        createDoor('S', F, frontDepth, 3.5),
      ]),
    );
  }

  const kitchenW = snapHalf(clamp(F * 0.3, 6.5, F - (floors === 2 ? 12 : 7)));
  const stairW = floors === 2 ? snapHalf(clamp(F * 0.22, 5.5, F - kitchenW - 6.5)) : 0;
  const diningW = snapHalf(F - kitchenW - stairW);
  const kitchenDoorW = kitchenType === 'open' ? Math.min(5, Math.max(3, midDepth - 1)) : 3;

  f1Rooms.push(
    makeRoom('kitchen', `${kitchenType === 'open' ? 'Open ' : ''}Kitchen`, 'kitchen', 1, 0, y1, kitchenW, midDepth, [
      createDoor('E', kitchenW, midDepth, kitchenDoorW),
    ]),
    makeRoom('dining', 'Dining', 'dining', 1, kitchenW, y1, diningW, midDepth, [
      createDoor('S', diningW, midDepth, 4),
      createDoor('W', diningW, midDepth, kitchenDoorW),
    ]),
  );

  if (floors === 2) {
    f1Rooms.push(
      makeRoom('stair_f1', 'Staircase', 'staircase', 1, kitchenW + diningW, y1, stairW, midDepth, [
        createDoor('W', stairW, midDepth, 3),
      ]),
    );
  }

  if (floor1Beds + floor1Common === 0) {
    f1Rooms.push(
      makeRoom('study_f1', 'Family Lounge', 'living', 1, 0, 0, F, y1, [createDoor('S', F, y1, 3.5)]),
    );
  } else {
    const commonW = floor1Common > 0 ? snapHalf(clamp(F * 0.18, 4.5, Math.max(4.5, F - floor1Beds * 7.5))) : 0;
    const bedZoneW = snapHalf(F - commonW);
    let cursorX = 0;
    for (let i = 0; i < floor1Beds; i += 1) {
      const colW = i === floor1Beds - 1 ? snapHalf(bedZoneW - cursorX) : snapHalf(bedZoneW / floor1Beds);
      const bedLabel = i === 0 ? 'Master Bedroom' : `Bedroom ${i + 1}`;
      if (i < floor1Attached && y1 >= 10) {
        const bathD = snapHalf(clamp(y1 * 0.36, 4, 5.5));
        const bedD = snapHalf(y1 - bathD);
        f1Rooms.push(
          makeRoom(`bath_att_f1_${i + 1}`, `Attached Bath ${i + 1}`, 'bathroom', 1, cursorX, 0, colW, bathD, [
            createDoor('S', colW, bathD, 2.5),
          ]),
          makeRoom(`bed_f1_${i + 1}`, bedLabel, 'bedroom', 1, cursorX, bathD, colW, bedD, [
            createDoor('S', colW, bedD, 3),
            createDoor('N', colW, bedD, 2.5),
          ]),
        );
      } else {
        f1Rooms.push(
          makeRoom(`bed_f1_${i + 1}`, bedLabel, 'bedroom', 1, cursorX, 0, colW, y1, [
            createDoor('S', colW, y1, 3),
          ]),
        );
      }
      cursorX = snapHalf(cursorX + colW);
    }
    if (floor1Common > 0) {
      f1Rooms.push(
        makeRoom('bath_common_f1', 'Common Bath', 'bathroom', 1, bedZoneW, 0, commonW, y1, [
          createDoor('S', commonW, y1, 2.5),
        ]),
      );
    }
  }

  let canonicalRooms = [...f1Rooms];

  if (floors === 2) {
    const f2Rooms = [
      makeRoom('stair_f2', 'Staircase', 'staircase', 2, kitchenW + diningW, y1, stairW, midDepth, [
        createDoor('W', stairW, midDepth, 3),
      ]),
      makeRoom('upper_hall', 'Upper Hall', 'dining', 2, 0, y1, kitchenW + diningW, midDepth, [
        createDoor('E', kitchenW + diningW, midDepth, 3),
      ]),
    ];

    const rearBeds = Math.min(2, floor2Beds);
    const frontBeds = Math.max(0, floor2Beds - rearBeds);
    if (rearBeds > 0) {
      const rearCommon = floor2Common > 0 && frontBeds === 0 ? 1 : 0;
      const commonW = rearCommon > 0 ? snapHalf(clamp(F * 0.18, 4.5, F - rearBeds * 7.5)) : 0;
      const bedZoneW = snapHalf(F - commonW);
      let cursorX = 0;
      for (let i = 0; i < rearBeds; i += 1) {
        const colW = i === rearBeds - 1 ? snapHalf(bedZoneW - cursorX) : snapHalf(bedZoneW / rearBeds);
        const bedNum = floor1Beds + i + 1;
        if (i < floor2Attached && y1 >= 10) {
          const bathD = snapHalf(clamp(y1 * 0.36, 4, 5.5));
          const bedD = snapHalf(y1 - bathD);
          f2Rooms.push(
            makeRoom(`bath_att_f2_${i + 1}`, `Attached Bath ${bedNum}`, 'bathroom', 2, cursorX, 0, colW, bathD, [
              createDoor('S', colW, bathD, 2.5),
            ]),
            makeRoom(`bed_f2_${i + 1}`, `Bedroom ${bedNum}`, 'bedroom', 2, cursorX, bathD, colW, bedD, [
              createDoor('S', colW, bedD, 3),
              createDoor('N', colW, bedD, 2.5),
            ]),
          );
        } else {
          f2Rooms.push(
            makeRoom(`bed_f2_${i + 1}`, `Bedroom ${bedNum}`, 'bedroom', 2, cursorX, 0, colW, y1, [
              createDoor('S', colW, y1, 3),
            ]),
          );
        }
        cursorX = snapHalf(cursorX + colW);
      }
      if (rearCommon > 0) {
        f2Rooms.push(
          makeRoom('bath_common_f2', 'Upper Common Bath', 'bathroom', 2, bedZoneW, 0, commonW, y1, [
            createDoor('S', commonW, y1, 2.5),
          ]),
        );
      }
    }

    const frontD = snapHalf(D - y2);
    if (frontBeds > 0) {
      const commonW = floor2Common > 0 ? snapHalf(clamp(F * 0.18, 4.5, F - frontBeds * 7.5)) : 0;
      const bedZoneW = snapHalf(F - commonW);
      let cursorX = 0;
      for (let i = 0; i < frontBeds; i += 1) {
        const colW = i === frontBeds - 1 ? snapHalf(bedZoneW - cursorX) : snapHalf(bedZoneW / frontBeds);
        const bedNum = floor1Beds + rearBeds + i + 1;
        f2Rooms.push(
          makeRoom(`bed_f2_${rearBeds + i + 1}`, `Bedroom ${bedNum}`, 'bedroom', 2, cursorX, y2, colW, frontD, [
            createDoor('N', colW, frontD, 3),
          ]),
        );
        cursorX = snapHalf(cursorX + colW);
      }
      if (floor2Common > 0) {
        f2Rooms.push(
          makeRoom('bath_common_f2', 'Upper Common Bath', 'bathroom', 2, bedZoneW, y2, commonW, frontD, [
            createDoor('N', commonW, frontD, 2.5),
          ]),
        );
      }
    } else {
      f2Rooms.push(
        makeRoom('balcony_f2', 'Upper Terrace', 'porch', 2, 0, y2, F, frontD, [
          createDoor('N', F, frontD, 3.5),
        ]),
      );
    }

    canonicalRooms = canonicalRooms.concat(f2Rooms);
  }

  for (const room of canonicalRooms) {
    if (room.type === 'porch' || room.type === 'staircase') continue;
    if (Math.abs(room.y) < 0.01) {
      const w = createWindow('N', room.w, room.d, room.type === 'bathroom' ? 2 : 4);
      if (w) room.windows.push(w);
    } else if (Math.abs(room.x) < 0.01) {
      const w = createWindow('W', room.w, room.d, room.type === 'bathroom' ? 2 : 4);
      if (w) room.windows.push(w);
    }
  }

  const rooms = canonicalRooms.map((r) => transformRoom(r, facing, F, D));
  const totalSqFt = rooms.reduce((sum, r) => sum + r.sqft, 0);

  return {
    error: null,
    layout: {
      plotWidth,
      plotLength,
      floors,
      facing,
      roofStyle,
      kitchenType,
      hasPorch,
      buildable,
      rooms,
      totalSqFt,
    },
  };
}
