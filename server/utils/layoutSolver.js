export class LayoutValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'LayoutValidationError';
    this.statusCode = 400;
  }
}

export const SETBACKS = {
  front: 3,
  sides: 2,
  rear: 2,
};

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
  const capitalized = formatted.charAt(0).toUpperCase() + formatted.slice(1).toLowerCase();
  return VALID_FACINGS.has(capitalized) ? capitalized : 'East';
}

export function computeBuildableFootprint(plotWidth, plotLength, facing = 'East') {
  const pw = Number(plotWidth);
  const pl = Number(plotLength);
  const dir = normalizeFacing(facing);

  if (!Number.isFinite(pw) || !Number.isFinite(pl) || pw <= 0 || pl <= 0) {
    throw new LayoutValidationError('Plot width and plot length must be positive numbers.');
  }

  let x = SETBACKS.sides;
  let y = SETBACKS.rear;
  let w = pw - SETBACKS.sides * 2;
  let d = pl - SETBACKS.front - SETBACKS.rear;

  if (dir === 'North') {
    x = SETBACKS.sides;
    y = SETBACKS.front;
  } else if (dir === 'East') {
    x = SETBACKS.rear;
    y = SETBACKS.sides;
    w = pw - SETBACKS.front - SETBACKS.rear;
    d = pl - SETBACKS.sides * 2;
  } else if (dir === 'West') {
    x = SETBACKS.front;
    y = SETBACKS.sides;
    w = pw - SETBACKS.front - SETBACKS.rear;
    d = pl - SETBACKS.sides * 2;
  }

  return {
    x: snapHalf(x),
    y: snapHalf(y),
    w: snapHalf(w),
    d: snapHalf(d),
    facing: dir,
    margins: { ...SETBACKS },
  };
}

function makeRoom(id, name, type, floor, rx, ry, rw, rd, doors = [], windows = []) {
  return {
    id,
    name,
    type,
    floor,
    x: snapHalf(rx),
    y: snapHalf(ry),
    w: snapHalf(rw),
    d: snapHalf(rd),
    sqft: Math.round(snapHalf(rw) * snapHalf(rd)),
    doors,
    windows,
  };
}

function clampOpeningOffset(wallLength, width, rawOffset) {
  const safeW = Math.min(width, Math.max(1.5, wallLength - 0.5));
  const maxOffset = Math.max(0.25, wallLength - safeW - 0.25);
  return {
    offset: snapHalf(clamp(rawOffset, 0.25, maxOffset)),
    width: snapHalf(safeW),
  };
}

function createDoor(wall, roomW, roomD, width = 3, preferredCenter = null) {
  const wallLen = wall === 'N' || wall === 'S' ? roomW : roomD;
  const center = preferredCenter ?? wallLen / 2;
  const clamped = clampOpeningOffset(wallLen, width, center - width / 2);
  return { wall, offset: clamped.offset, width: clamped.width };
}

function createWindow(wall, roomW, roomD, width = 4, preferredCenter = null) {
  const wallLen = wall === 'N' || wall === 'S' ? roomW : roomD;
  if (wallLen < 3) return null;
  const targetW = Math.min(width, Math.max(2, wallLen - 1.5));
  const center = preferredCenter ?? wallLen / 2;
  const clamped = clampOpeningOffset(wallLen, targetW, center - targetW / 2);
  return { wall, offset: clamped.offset, width: clamped.width };
}

function addExteriorWindows(room, F, D) {
  const wins = [];
  if (room.type === 'porch' || room.type === 'staircase') return wins;
  const winWidth = room.type === 'bathroom' ? 2 : room.type === 'kitchen' ? 3 : 4;

  if (Math.abs(room.y) < 0.01) {
    const w = createWindow('N', room.w, room.d, winWidth);
    if (w) wins.push(w);
  }
  if (Math.abs(room.y + room.d - D) < 0.01 && room.type !== 'living') {
    const w = createWindow('S', room.w, room.d, winWidth);
    if (w) wins.push(w);
  }
  if (Math.abs(room.x) < 0.01 && wins.length === 0) {
    const w = createWindow('W', room.w, room.d, winWidth);
    if (w) wins.push(w);
  }
  if (Math.abs(room.x + room.w - F) < 0.01 && wins.length === 0) {
    const w = createWindow('E', room.w, room.d, winWidth);
    if (w) wins.push(w);
  }

  // Living room gets a generous front/side window away from the front door
  if (room.type === 'living') {
    if (Math.abs(room.x) < 0.01) {
      const w = createWindow('W', room.w, room.d, 4);
      if (w) wins.push(w);
    } else if (Math.abs(room.x + room.w - F) < 0.01) {
      const w = createWindow('E', room.w, room.d, 4);
      if (w) wins.push(w);
    }
  }
  return wins;
}

function transformRoomToPlot(room, facing, F, D, plotWidth, plotLength) {
  const { x: rx, y: ry, w: rw, d: rd } = room;

  const mapOpening = (op) => {
    const { wall, offset, width } = op;
    if (facing === 'South') {
      return { wall, offset: snapHalf(offset), width: snapHalf(width) };
    }
    if (facing === 'North') {
      const wallMap = { N: 'S', S: 'N', E: 'W', W: 'E' };
      const wallLen = wall === 'N' || wall === 'S' ? rw : rd;
      return {
        wall: wallMap[wall],
        offset: snapHalf(wallLen - offset - width),
        width: snapHalf(width),
      };
    }
    if (facing === 'East') {
      const wallMap = { S: 'E', N: 'W', E: 'N', W: 'S' };
      const newOffset = wall === 'N' || wall === 'S' ? rw - offset - width : offset;
      return {
        wall: wallMap[wall],
        offset: snapHalf(newOffset),
        width: snapHalf(width),
      };
    }
    // West
    const wallMap = { S: 'W', N: 'E', W: 'N', E: 'S' };
    const newOffset = wall === 'E' || wall === 'W' ? rd - offset - width : offset;
    return {
      wall: wallMap[wall],
      offset: snapHalf(newOffset),
      width: snapHalf(width),
    };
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
    // West
    x = SETBACKS.front + (D - ry - rd);
    y = SETBACKS.sides + rx;
    w = rd;
    d = rw;
  }

  return {
    ...room,
    x: snapHalf(clamp(x, 0, plotWidth)),
    y: snapHalf(clamp(y, 0, plotLength)),
    w: snapHalf(w),
    d: snapHalf(d),
    sqft: Math.round(snapHalf(w) * snapHalf(d)),
    doors: room.doors.map(mapOpening),
    windows: room.windows.map(mapOpening),
  };
}

export function roomsOverlap(a, b) {
  if (a.floor !== b.floor) return false;
  const eps = 0.01;
  return (
    a.x < b.x + b.w - eps &&
    a.x + a.w > b.x + eps &&
    a.y < b.y + b.d - eps &&
    a.y + a.d > b.y + eps
  );
}

export function validateLayoutGeometry(layout) {
  const errors = [];
  const { buildable, rooms } = layout;

  for (let i = 0; i < rooms.length; i += 1) {
    const r = rooms[i];
    if (r.w <= 0 || r.d <= 0) {
      errors.push(`Room "${r.name}" has non-positive dimensions.`);
    }
    if (
      r.x < buildable.x - 0.01 ||
      r.y < buildable.y - 0.01 ||
      r.x + r.w > buildable.x + buildable.w + 0.01 ||
      r.y + r.d > buildable.y + buildable.d + 0.01
    ) {
      errors.push(`Room "${r.name}" exceeds buildable setback bounds.`);
    }
    if (!Array.isArray(r.doors) || r.doors.length === 0) {
      errors.push(`Room "${r.name}" has no door.`);
    }
    for (let j = i + 1; j < rooms.length; j += 1) {
      if (roomsOverlap(r, rooms[j])) {
        errors.push(`Rooms "${r.name}" and "${rooms[j].name}" overlap on floor ${r.floor}.`);
      }
    }
  }

  const buildableArea = buildable.w * buildable.d;
  const floorsPresent = [...new Set(rooms.map((r) => r.floor))];
  for (const fl of floorsPresent) {
    const floorArea = rooms
      .filter((r) => r.floor === fl)
      .reduce((sum, r) => sum + r.w * r.d, 0);
    if (floorArea > buildableArea + 0.1) {
      errors.push(`Total room area on floor ${fl} exceeds buildable footprint.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function buildFloor1Canonical(F, D, config) {
  const {
    floors,
    floor1Beds,
    floor1Attached,
    floor1Common,
    kitchenType,
    hasPorch,
  } = config;

  const rooms = [];

  // Depth bands: [0..y1] Private rear, [y1..y2] Central Dining/Kitchen/Stair, [y2..D] Front Living/Porch
  const frontDepth = snapHalf(clamp(D * 0.29, 7, Math.max(7, D - 13)));
  const midDepth = snapHalf(clamp(D * 0.25, 6, Math.max(6, D - frontDepth - 7)));
  const y2 = snapHalf(D - frontDepth);
  const y1 = snapHalf(y2 - midDepth);

  // Band 3 (Front): Living + optional Porch
  if (hasPorch) {
    const porchW = snapHalf(clamp(F * 0.34, 6, F - 10));
    const livingW = snapHalf(F - porchW);
    const livingDoors = [
      createDoor('S', livingW, frontDepth, 3.5),
      createDoor('E', livingW, frontDepth, 3),
    ];
    const porchDoors = [
      createDoor('S', porchW, frontDepth, 4),
      createDoor('W', porchW, frontDepth, 3),
    ];
    rooms.push(
      makeRoom('living', 'Living Room', 'living', 1, 0, y2, livingW, frontDepth, livingDoors),
      makeRoom('porch', 'Front Sit-Out', 'porch', 1, livingW, y2, porchW, frontDepth, porchDoors),
    );
  } else {
    rooms.push(
      makeRoom('living', 'Living Room', 'living', 1, 0, y2, F, frontDepth, [
        createDoor('S', F, frontDepth, 3.5),
      ]),
    );
  }

  // Band 2 (Middle): Kitchen + Central Dining + optional Staircase (when floors === 2)
  const kitchenW = snapHalf(clamp(F * 0.3, 6.5, F - (floors === 2 ? 12 : 7)));
  const stairW = floors === 2 ? snapHalf(clamp(F * 0.22, 5.5, F - kitchenW - 6.5)) : 0;
  const diningW = snapHalf(F - kitchenW - stairW);
  const kitchenDoorW = kitchenType === 'open' ? Math.min(5, Math.max(3, midDepth - 1)) : 3;

  rooms.push(
    makeRoom('kitchen', `${kitchenType === 'open' ? 'Open ' : ''}Kitchen`, 'kitchen', 1, 0, y1, kitchenW, midDepth, [
      createDoor('E', kitchenW, midDepth, kitchenDoorW),
    ]),
    makeRoom('dining', 'Dining', 'dining', 1, kitchenW, y1, diningW, midDepth, [
      createDoor('S', diningW, midDepth, 4),
      createDoor('W', diningW, midDepth, kitchenDoorW),
    ]),
  );

  if (floors === 2) {
    rooms.push(
      makeRoom('stair_f1', 'Staircase', 'staircase', 1, kitchenW + diningW, y1, stairW, midDepth, [
        createDoor('W', stairW, midDepth, 3),
      ]),
    );
  }

  // Band 1 (Rear, 0..y1): Bedrooms (+ attached baths) + Common Bath
  const totalCols = floor1Beds + floor1Common;
  if (totalCols === 0) {
    // Fallback utility/lounge if 0 bedrooms & 0 common baths on floor 1
    rooms.push(
      makeRoom('study_f1', 'Family Lounge', 'living', 1, 0, 0, F, y1, [
        createDoor('S', F, y1, 3.5),
      ]),
    );
  } else {
    const commonW = floor1Common > 0 ? snapHalf(clamp(F * 0.18, 4.5, Math.max(4.5, F - floor1Beds * 7.5))) : 0;
    const bedZoneW = snapHalf(F - commonW);

    let cursorX = 0;
    for (let i = 0; i < floor1Beds; i += 1) {
      const isLastBed = i === floor1Beds - 1;
      const colW = isLastBed
        ? snapHalf(bedZoneW - cursorX)
        : snapHalf(bedZoneW / floor1Beds);
      const hasAttached = i < floor1Attached;
      const bedId = `bed_f1_${i + 1}`;
      const bedLabel = i === 0 ? 'Master Bedroom' : `Bedroom ${i + 1}`;

      if (hasAttached && y1 >= 10) {
        const bathD = snapHalf(clamp(y1 * 0.36, 4, 5.5));
        const bedD = snapHalf(y1 - bathD);
        rooms.push(
          makeRoom(`bath_att_f1_${i + 1}`, `Attached Bath ${i + 1}`, 'bathroom', 1, cursorX, 0, colW, bathD, [
            createDoor('S', colW, bathD, 2.5),
          ]),
          makeRoom(bedId, bedLabel, 'bedroom', 1, cursorX, bathD, colW, bedD, [
            createDoor('S', colW, bedD, 3),
            createDoor('N', colW, bedD, 2.5),
          ]),
        );
      } else {
        rooms.push(
          makeRoom(bedId, bedLabel, 'bedroom', 1, cursorX, 0, colW, y1, [
            createDoor('S', colW, y1, 3),
          ]),
        );
      }
      cursorX = snapHalf(cursorX + colW);
    }

    if (floor1Common > 0) {
      rooms.push(
        makeRoom('bath_common_f1', 'Common Bath', 'bathroom', 1, bedZoneW, 0, commonW, y1, [
          createDoor('S', commonW, y1, 2.5),
        ]),
      );
    }
  }

  for (const room of rooms) {
    room.windows = addExteriorWindows(room, F, D);
  }

  return {
    rooms,
    stairBox: floors === 2 ? { x: kitchenW + diningW, y: y1, w: stairW, d: midDepth } : null,
    cuts: { y1, y2, kitchenW, diningW, stairW },
  };
}

function buildFloor2Canonical(F, D, stairBox, cuts, config) {
  const { floor2Beds, floor2Attached, floor2Common, startBedNum } = config;
  const rooms = [];
  const { y1, y2 } = cuts;

  // Aligned staircase on Floor 2
  rooms.push(
    makeRoom('stair_f2', 'Staircase', 'staircase', 2, stairBox.x, stairBox.y, stairBox.w, stairBox.d, [
      createDoor('W', stairBox.w, stairBox.d, 3),
    ]),
  );

  // Upper Hall / Lobby spanning left of Staircase in middle band (0..stairBox.x, y1..y2)
  const hallW = stairBox.x;
  const hallD = snapHalf(y2 - y1);
  rooms.push(
    makeRoom('upper_hall', 'Upper Hall', 'dining', 2, 0, y1, hallW, hallD, [
      createDoor('E', hallW, hallD, 3),
    ]),
  );

  // Rear Band (0..y1): Upper Bedrooms (up to 2) + Attached Baths
  const rearBeds = Math.min(2, floor2Beds);
  const frontBeds = Math.max(0, floor2Beds - rearBeds);

  if (rearBeds > 0) {
    let cursorX = 0;
    const rearCommon = floor2Common > 0 && frontBeds === 0 ? 1 : 0;
    const commonW = rearCommon > 0 ? snapHalf(clamp(F * 0.18, 4.5, F - rearBeds * 7.5)) : 0;
    const bedZoneW = snapHalf(F - commonW);

    for (let i = 0; i < rearBeds; i += 1) {
      const colW = i === rearBeds - 1 ? snapHalf(bedZoneW - cursorX) : snapHalf(bedZoneW / rearBeds);
      const bedNum = startBedNum + i;
      const hasAttached = i < floor2Attached;

      if (hasAttached && y1 >= 10) {
        const bathD = snapHalf(clamp(y1 * 0.36, 4, 5.5));
        const bedD = snapHalf(y1 - bathD);
        rooms.push(
          makeRoom(`bath_att_f2_${i + 1}`, `Attached Bath ${bedNum}`, 'bathroom', 2, cursorX, 0, colW, bathD, [
            createDoor('S', colW, bathD, 2.5),
          ]),
          makeRoom(`bed_f2_${i + 1}`, `Bedroom ${bedNum}`, 'bedroom', 2, cursorX, bathD, colW, bedD, [
            createDoor('S', colW, bedD, 3),
            createDoor('N', colW, bedD, 2.5),
          ]),
        );
      } else {
        rooms.push(
          makeRoom(`bed_f2_${i + 1}`, `Bedroom ${bedNum}`, 'bedroom', 2, cursorX, 0, colW, y1, [
            createDoor('S', colW, y1, 3),
          ]),
        );
      }
      cursorX = snapHalf(cursorX + colW);
    }

    if (rearCommon > 0) {
      rooms.push(
        makeRoom('bath_common_f2', 'Upper Common Bath', 'bathroom', 2, bedZoneW, 0, commonW, y1, [
          createDoor('S', commonW, y1, 2.5),
        ]),
      );
    }
  }

  // Front Band (y2..D): Open Terrace / Sit-out or extra Upper Bedrooms
  const frontD = snapHalf(D - y2);
  if (frontBeds > 0) {
    let cursorX = 0;
    const needCommonHere = floor2Common > 0;
    const commonW = needCommonHere ? snapHalf(clamp(F * 0.18, 4.5, F - frontBeds * 7.5)) : 0;
    const bedZoneW = snapHalf(F - commonW);

    for (let i = 0; i < frontBeds; i += 1) {
      const colW = i === frontBeds - 1 ? snapHalf(bedZoneW - cursorX) : snapHalf(bedZoneW / frontBeds);
      const bedNum = startBedNum + rearBeds + i;
      const attachedIdx = rearBeds + i;
      const hasAttached = attachedIdx < floor2Attached;

      if (hasAttached && frontD >= 10) {
        const bathD = snapHalf(clamp(frontD * 0.36, 4, 5));
        const bedD = snapHalf(frontD - bathD);
        rooms.push(
          makeRoom(`bed_f2_${attachedIdx + 1}`, `Bedroom ${bedNum}`, 'bedroom', 2, cursorX, y2, colW, bedD, [
            createDoor('N', colW, bedD, 3),
            createDoor('S', colW, bedD, 2.5),
          ]),
          makeRoom(`bath_att_f2_${attachedIdx + 1}`, `Attached Bath ${bedNum}`, 'bathroom', 2, cursorX, y2 + bedD, colW, bathD, [
            createDoor('N', colW, bathD, 2.5),
          ]),
        );
      } else {
        rooms.push(
          makeRoom(`bed_f2_${attachedIdx + 1}`, `Bedroom ${bedNum}`, 'bedroom', 2, cursorX, y2, colW, frontD, [
            createDoor('N', colW, frontD, 3),
          ]),
        );
      }
      cursorX = snapHalf(cursorX + colW);
    }

    if (needCommonHere) {
      rooms.push(
        makeRoom('bath_common_f2', 'Upper Common Bath', 'bathroom', 2, bedZoneW, y2, commonW, frontD, [
          createDoor('N', commonW, frontD, 2.5),
        ]),
      );
    }
  } else {
    rooms.push(
      makeRoom('balcony_f2', 'Upper Terrace', 'porch', 2, 0, y2, F, frontD, [
        createDoor('N', F, frontD, 3.5),
      ]),
    );
  }

  for (const room of rooms) {
    room.windows = addExteriorWindows(room, F, D);
  }

  return rooms;
}

export function solveDeterministicLayout(rawInputs) {
  const plotWidth = Number(rawInputs?.plotWidth);
  const plotLength = Number(rawInputs?.plotLength);
  const floors = Number(rawInputs?.floors ?? 1);
  const facing = normalizeFacing(rawInputs?.facing ?? 'East');
  const bedrooms = Number(rawInputs?.bedrooms ?? 2);
  const attachedBaths = Number(rawInputs?.attachedBaths ?? 1);
  const commonBaths = Number(rawInputs?.commonBaths ?? 1);
  const kitchenType = String(rawInputs?.kitchenType ?? 'open').toLowerCase() === 'closed' ? 'closed' : 'open';
  const hasPorch = rawInputs?.hasPorch !== false;
  const roofStyle = String(rawInputs?.roofStyle ?? 'Flat Modern').trim() || 'Flat Modern';

  if (![1, 2].includes(floors)) {
    throw new LayoutValidationError('Floors must be 1 or 2.');
  }
  if (!Number.isInteger(bedrooms) || bedrooms < 1 || bedrooms > 5) {
    throw new LayoutValidationError('Bedrooms must be an integer between 1 and 5.');
  }
  if (!Number.isInteger(attachedBaths) || attachedBaths < 0 || attachedBaths > bedrooms) {
    throw new LayoutValidationError('Attached baths must be between 0 and the number of bedrooms.');
  }
  if (!Number.isInteger(commonBaths) || commonBaths < 0 || commonBaths > 2) {
    throw new LayoutValidationError('Common baths must be between 0 and 2.');
  }

  const buildable = computeBuildableFootprint(plotWidth, plotLength, facing);
  const F = facing === 'East' || facing === 'West' ? buildable.d : buildable.w;
  const D = facing === 'East' || facing === 'West' ? buildable.w : buildable.d;

  if (F < 16 || D < 18 || F * D < 320) {
    throw new LayoutValidationError(
      `Plot is too small after setbacks (3ft front, 2ft sides/rear). Buildable area is ${F} × ${D} ft; minimum 16 × 18 ft required.`,
    );
  }

  let floor1Beds;
  let floor2Beds = 0;
  if (floors === 1) {
    floor1Beds = bedrooms;
  } else {
    floor1Beds = bedrooms <= 1 ? 0 : bedrooms <= 3 ? 1 : 2;
    floor2Beds = bedrooms - floor1Beds;
  }

  const maxBedsPerBand = Math.floor((F - (commonBaths > 0 ? 4.5 : 0)) / 7);
  if (floor1Beds > maxBedsPerBand) {
    throw new LayoutValidationError(
      `Plot frontage (${F} ft buildable) is too narrow for ${floor1Beds} ground-floor bedroom(s). Increase plot size or switch to 2 floors.`,
    );
  }
  if (floors === 2 && floor2Beds > maxBedsPerBand * 2) {
    throw new LayoutValidationError(
      `Plot buildable width (${F} ft) cannot accommodate ${floor2Beds} upper-floor bedrooms.`,
    );
  }

  const floor1Attached = Math.min(attachedBaths, floor1Beds);
  const floor2Attached = Math.min(attachedBaths - floor1Attached, floor2Beds);
  const floor1Common = Math.min(1, commonBaths);
  const floor2Common = floors === 2 ? Math.max(0, commonBaths - floor1Common) : 0;

  const floor1Result = buildFloor1Canonical(F, D, {
    floors,
    floor1Beds,
    floor1Attached,
    floor1Common,
    kitchenType,
    hasPorch,
  });

  let canonicalRooms = [...floor1Result.rooms];
  if (floors === 2) {
    const floor2Rooms = buildFloor2Canonical(F, D, floor1Result.stairBox, floor1Result.cuts, {
      floor2Beds,
      floor2Attached,
      floor2Common,
      startBedNum: floor1Beds + 1,
    });
    canonicalRooms = canonicalRooms.concat(floor2Rooms);
  }

  const plotRooms = canonicalRooms.map((r) =>
    transformRoomToPlot(r, facing, F, D, plotWidth, plotLength),
  );

  const totalSqFt = plotRooms.reduce((sum, r) => sum + r.sqft, 0);
  const estimatedCost = Math.round(totalSqFt * 1850);

  const layout = {
    plotWidth,
    plotLength,
    floors,
    facing,
    roofStyle,
    kitchenType,
    hasPorch,
    buildable,
    rooms: plotRooms,
    totalSqFt,
    estimatedCost,
    generator: 'deterministic-zone-solver',
  };

  const check = validateLayoutGeometry(layout);
  if (!check.valid) {
    throw new LayoutValidationError(check.errors[0]);
  }

  return layout;
}

function clampAndVerifyRefinedRooms(rawRefinedRooms, baseLayout) {
  if (!Array.isArray(rawRefinedRooms) || rawRefinedRooms.length !== baseLayout.rooms.length) {
    return null;
  }

  const { buildable } = baseLayout;
  const baseById = new Map(baseLayout.rooms.map((r) => [r.id, r]));
  const clampedRooms = [];

  for (const candidate of rawRefinedRooms) {
    const base = baseById.get(candidate?.id);
    if (!base) return null;

    const x = snapHalf(clamp(Number(candidate.x), buildable.x, buildable.x + buildable.w - 4));
    const y = snapHalf(clamp(Number(candidate.y), buildable.y, buildable.y + buildable.d - 4));
    const maxW = buildable.x + buildable.w - x;
    const maxD = buildable.y + buildable.d - y;
    const w = snapHalf(clamp(Number(candidate.w), 4, maxW));
    const d = snapHalf(clamp(Number(candidate.d), 4, maxD));

    clampedRooms.push({
      ...base,
      x,
      y,
      w,
      d,
      sqft: Math.round(w * d),
    });
  }

  const candidateLayout = {
    ...baseLayout,
    rooms: clampedRooms,
    totalSqFt: clampedRooms.reduce((sum, r) => sum + r.sqft, 0),
    generator: 'deterministic+gemini-clamped',
  };

  const check = validateLayoutGeometry(candidateLayout);
  return check.valid ? candidateLayout : null;
}

export async function solveLayout(rawInputs) {
  const baseLayout = solveDeterministicLayout(rawInputs);
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return baseLayout;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const prompt = {
      instruction:
        'Optionally adjust room rectangle coordinates inside the buildable bounds to improve proportions while keeping zero overlaps and keeping every room connected. Return JSON: { "rooms": [{ "id": string, "x": number, "y": number, "w": number, "d": number }] }.',
      buildable: baseLayout.buildable,
      rooms: baseLayout.rooms.map((r) => ({
        id: r.id,
        type: r.type,
        floor: r.floor,
        x: r.x,
        y: r.y,
        w: r.w,
        d: r.d,
      })),
    };

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: JSON.stringify(prompt) }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      },
    );
    clearTimeout(timeout);

    if (!res.ok) return baseLayout;
    const body = await res.json();
    const rawText = body?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return baseLayout;

    const parsed = JSON.parse(rawText);
    const refined = clampAndVerifyRefinedRooms(parsed?.rooms, baseLayout);
    return refined || baseLayout;
  } catch {
    return baseLayout;
  }
}
