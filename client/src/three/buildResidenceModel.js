import * as THREE from 'three';
import {
  createCalloutLabelTexture,
  createContactShadowTexture,
  createFloorTextureSet,
  createLawnTextureSet,
  createPlasterBumpTexture,
  createRoofTextureSet,
  createStoneTextureSet,
} from './proceduralTextures';

const DOOR_HEIGHT = 7.2;
const WIN_SILL = 2.6;
const WIN_HEIGHT = 4.5;
const PLINTH_HEIGHT = 1.5;
const GROUND_BASE_Y = PLINTH_HEIGHT;
const GROUND_WALL_H = 9.0;
const UPPER_SLAB_H = 0.6;
const UPPER_BASE_Y = GROUND_BASE_Y + GROUND_WALL_H + UPPER_SLAB_H; // 11.1
const UPPER_WALL_H = 8.6;

function roundHalf(val) {
  return Math.round(val * 2) / 2;
}

function inferTypeFromName(name = '') {
  const lower = String(name).toLowerCase();
  if (lower.includes('bath') || lower.includes('toilet') || lower.includes('wc')) return 'bathroom';
  if (lower.includes('kitchen')) return 'kitchen';
  if (lower.includes('dining') || lower.includes('hall')) return 'dining';
  if (lower.includes('stair')) return 'staircase';
  if (lower.includes('porch') || lower.includes('sit-out') || lower.includes('terrace')) return 'porch';
  if (lower.includes('bed')) return 'bedroom';
  return 'living';
}

function normalizeRoomsInput(rooms = [], layout = null) {
  const source = Array.isArray(layout?.rooms) && layout.rooms.length > 0 ? layout.rooms : rooms;
  return (source || []).map((r) => {
    const x = Number(r.x ?? r.planRect?.x ?? 0);
    const y = Number(r.y ?? r.planRect?.y ?? 0);
    const w = Math.max(2, Number(r.w ?? r.planRect?.w ?? r.widthFt ?? 8));
    const d = Math.max(2, Number(r.d ?? r.planRect?.h ?? r.lengthFt ?? 8));
    const floorNum = r.floor === 2 || r.floor === 'upper' ? 2 : 1;
    return {
      id: r.id,
      name: r.name || 'Room',
      type: r.type || inferTypeFromName(r.name),
      floor: floorNum,
      x,
      y,
      w,
      d,
      doors: Array.isArray(r.doors) ? r.doors : [],
      windows: Array.isArray(r.windows) ? r.windows : [],
    };
  });
}

function pointCoveredByIntervals(mid, intervals) {
  for (const [a, b] of intervals) {
    if (mid > a + 0.01 && mid < b - 0.01) return true;
  }
  return false;
}

function createHipRoofGeometry(w, d, height) {
  const hw = w / 2;
  const hd = d / 2;
  const ridgeAlongX = w >= d;
  const ridgeHalf = ridgeAlongX ? Math.max(0.5, hw - hd * 0.65) : Math.max(0.5, hd - hw * 0.65);

  const bl = [-hw, 0, hd];
  const br = [hw, 0, hd];
  const tr = [hw, 0, -hd];
  const tl = [-hw, 0, -hd];
  const r1 = ridgeAlongX ? [-ridgeHalf, height, 0] : [0, height, -ridgeHalf];
  const r2 = ridgeAlongX ? [ridgeHalf, height, 0] : [0, height, ridgeHalf];

  const verts = ridgeAlongX
    ? [
        ...bl, ...br, ...r2, ...bl, ...r2, ...r1,
        ...br, ...tr, ...r2,
        ...tr, ...tl, ...r1, ...tr, ...r1, ...r2,
        ...tl, ...bl, ...r1,
        ...bl, ...tl, ...tr, ...bl, ...tr, ...br,
      ]
    : [
        ...bl, ...br, ...r2,
        ...br, ...tr, ...r1, ...br, ...r1, ...r2,
        ...tr, ...tl, ...r1,
        ...tl, ...bl, ...r2, ...tl, ...r2, ...r1,
        ...bl, ...tl, ...tr, ...bl, ...tr, ...br,
      ];

  const uvs = [];
  for (let i = 0; i < verts.length / 3; i += 1) {
    uvs.push((verts[i * 3] + hw) / Math.max(1, w), (verts[i * 3 + 2] + hd) / Math.max(1, d));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export function buildResidenceModel(isSoftwareGl, maxAnisotropy, initialRooms = [], layout = null) {
  const root = new THREE.Group();
  const geometries = [];
  const materials = [];
  const textures = [];

  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const trackTex = (t) => {
    textures.push(t);
    return t;
  };

  const plasterBump = trackTex(createPlasterBumpTexture(maxAnisotropy));

  const exteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E2E8F0'),
      roughness: 0.85,
      metalness: 0.02,
      bumpMap: plasterBump,
      bumpScale: 0.045,
    }),
  );

  const upperExteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E2E8F0'),
      roughness: 0.85,
      metalness: 0.02,
      bumpMap: plasterBump,
      bumpScale: 0.045,
      transparent: false,
      opacity: 1,
    }),
  );

  const interiorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F8FAFC'),
      roughness: 0.85,
      metalness: 0.01,
      bumpMap: plasterBump,
      bumpScale: 0.022,
    }),
  );

  const roomsList = normalizeRoomsInput(initialRooms, layout);
  const maxRoomX = roomsList.reduce((m, r) => Math.max(m, r.x + r.w), 0);
  const maxRoomY = roomsList.reduce((m, r) => Math.max(m, r.y + r.d), 0);
  const plotWidth = Number(layout?.plotWidth) || Math.max(24, maxRoomX + 4);
  const plotLength = Number(layout?.plotLength) || Math.max(24, maxRoomY + 5);
  const hasUpperFloor = Number(layout?.floors) === 2 || roomsList.some((r) => r.floor === 2);
  const roofStyle = layout?.roofStyle || 'Flat Modern';
  const facing = String(layout?.facing || 'East');
  const ox = -plotWidth / 2;
  const oz = -plotLength / 2;

  const initialRoofTex = createRoofTextureSet(roofStyle, maxAnisotropy);
  trackTex(initialRoofTex.map);
  trackTex(initialRoofTex.bumpMap);
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1E293B'),
      map: initialRoofTex.map,
      bumpMap: initialRoofTex.bumpMap,
      bumpScale: initialRoofTex.bumpScale,
      roughness: initialRoofTex.roughness,
      metalness: initialRoofTex.metalness,
    }),
  );

  const initialFloorTex = createFloorTextureSet('wood', maxAnisotropy);
  trackTex(initialFloorTex.map);
  trackTex(initialFloorTex.bumpMap);
  trackTex(initialFloorTex.roughnessMap);
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: initialFloorTex.map,
      bumpMap: initialFloorTex.bumpMap,
      bumpScale: initialFloorTex.bumpScale,
      roughnessMap: initialFloorTex.roughnessMap,
      roughness: initialFloorTex.roughness,
      metalness: initialFloorTex.metalness,
    }),
  );

  const stoneTex = createStoneTextureSet(maxAnisotropy);
  trackTex(stoneTex.map);
  trackTex(stoneTex.bumpMap);
  const stonePlinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: stoneTex.bumpScale,
      roughness: stoneTex.roughness,
      metalness: stoneTex.metalness,
    }),
  );

  const lawnTex = createLawnTextureSet(maxAnisotropy);
  trackTex(lawnTex.map);
  const lawnMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: lawnTex.map,
      roughness: lawnTex.roughness,
      metalness: lawnTex.metalness,
    }),
  );

  const paverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D6CFC2'),
      roughness: 0.88,
      metalness: 0.02,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.03,
    }),
  );

  const frameDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#292524'),
      roughness: 0.36,
      metalness: 0.62,
    }),
  );

  const baseboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E7E5E4'),
      roughness: 0.55,
      metalness: 0.05,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#93C5FD'),
      roughness: 0.06,
      metalness: 0.1,
      reflectivity: 0.92,
      envMapIntensity: 1.4,
      transmission: isSoftwareGl ? 0 : 0.68,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 0.62,
      ior: 1.5,
      thickness: 0.25,
      clearcoat: 1,
      depthWrite: false,
    }),
  );

  const woodAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7C5338'),
      roughness: 0.56,
      metalness: 0.05,
    }),
  );

  const woodDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6D4329'),
      roughness: 0.52,
      metalness: 0.06,
    }),
  );

  const metalHardwareMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D6D3D1'),
      roughness: 0.25,
      metalness: 0.88,
    }),
  );

  const cushionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#DDD6CC'),
      roughness: 0.88,
      metalness: 0.01,
    }),
  );

  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C4B5A2'),
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const linenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F5F5F4'),
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const blanketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C2410C'),
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const graniteCounterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#27272A'),
      roughness: 0.26,
      metalness: 0.18,
    }),
  );

  const warmFixtureMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FEF3C7'),
      emissive: new THREE.Color('#FDBA74'),
      emissiveIntensity: 0.85,
      roughness: 0.35,
    }),
  );

  const stairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#57534E'),
      roughness: 0.58,
      metalness: 0.12,
    }),
  );

  const accentLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: new THREE.Color('#C2410C'),
      transparent: true,
      opacity: 0.55,
    }),
  );

  const addBox = (parent, w, h, d, x, y, z, mat, options = {}) => {
    if (w <= 0.02 || h <= 0.02 || d <= 0.02) return null;
    const geo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = options.receiveShadow ?? true;
    parent.add(mesh);

    if (options.edgeHighlight) {
      const edges = trackGeo(new THREE.EdgesGeometry(geo));
      const line = new THREE.LineSegments(edges, accentLineMat);
      line.position.copy(mesh.position);
      parent.add(line);
    }
    return mesh;
  };

  // Compute Ground Building Bounds First for Grounding + Plinth + Contact Shadows
  const groundRoomsAll = roomsList.filter((r) => r.floor === 1);
  let gMinX = -plotWidth * 0.35;
  let gMaxX = plotWidth * 0.35;
  let gMinZ = -plotLength * 0.35;
  let gMaxZ = plotLength * 0.35;
  if (groundRoomsAll.length > 0) {
    gMinX = Infinity;
    gMaxX = -Infinity;
    gMinZ = Infinity;
    gMaxZ = -Infinity;
    groundRoomsAll.forEach((r) => {
      gMinX = Math.min(gMinX, ox + r.x);
      gMaxX = Math.max(gMaxX, ox + r.x + r.w);
      gMinZ = Math.min(gMinZ, oz + r.y);
      gMaxZ = Math.max(gMaxZ, oz + r.y + r.d);
    });
  }
  const bSpanW = Math.max(8, gMaxX - gMinX);
  const bSpanD = Math.max(8, gMaxZ - gMinZ);
  const bCx = (gMinX + gMaxX) / 2;
  const bCz = (gMinZ + gMaxZ) / 2;

  // 1. Landscaped Courtyard Lawn, Paved Walkway & Foundation Contact Shadow
  const plotGroup = new THREE.Group();
  root.add(plotGroup);

  addBox(plotGroup, plotWidth + 36, 0.14, plotLength + 36, 0, -0.1, 0, lawnMat, {
    castShadow: false,
    receiveShadow: true,
  });

  const sitePadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E5DFD5'),
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  addBox(plotGroup, plotWidth, 0.06, plotLength, 0, -0.01, 0, sitePadMat, {
    castShadow: false,
    receiveShadow: true,
  });

  const plotEdgesGeo = trackGeo(new THREE.BoxGeometry(plotWidth, 0.08, plotLength));
  const plotWire = new THREE.LineSegments(
    trackGeo(new THREE.EdgesGeometry(plotEdgesGeo)),
    trackMat(
      new THREE.LineDashedMaterial({
        color: '#A8A29E',
        dashSize: 1.2,
        gapSize: 0.8,
      }),
    ),
  );
  plotWire.computeLineDistances();
  plotWire.position.y = 0.01;
  plotGroup.add(plotWire);

  const contactTex = trackTex(createContactShadowTexture());
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(bSpanW + 8, bSpanD + 8)),
    contactShadowMat,
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(bCx, 0.025, bCz);
  plotGroup.add(shadowPlane);

  // Paved walkway + stone entrance steps oriented along porch or front facing
  const porchRoom = groundRoomsAll.find((r) => r.type === 'porch');
  const walkX = porchRoom ? ox + porchRoom.x + porchRoom.w / 2 : bCx;
  const walkZ = porchRoom ? oz + porchRoom.y + porchRoom.d / 2 : bCz;
  const normFacing = facing.toLowerCase();

  if (normFacing === 'east') {
    const startX = gMaxX + 0.6;
    const endX = plotWidth / 2 + 8;
    const walkLen = Math.max(4, endX - startX);
    addBox(plotGroup, walkLen, 0.08, 4.6, startX + walkLen / 2, 0.04, walkZ, paverMat, {
      castShadow: false,
      receiveShadow: true,
    });
    for (let s = 0; s < 3; s += 1) {
      addBox(plotGroup, 1.1, (3 - s) * 0.45, 5.2, startX + 0.55 + s * 1.05, ((3 - s) * 0.45) / 2, walkZ, stonePlinthMat);
    }
  } else if (normFacing === 'west') {
    const startX = gMinX - 0.6;
    const endX = -plotWidth / 2 - 8;
    const walkLen = Math.max(4, startX - endX);
    addBox(plotGroup, walkLen, 0.08, 4.6, endX + walkLen / 2, 0.04, walkZ, paverMat, {
      castShadow: false,
      receiveShadow: true,
    });
    for (let s = 0; s < 3; s += 1) {
      addBox(plotGroup, 1.1, (3 - s) * 0.45, 5.2, startX - 0.55 - s * 1.05, ((3 - s) * 0.45) / 2, walkZ, stonePlinthMat);
    }
  } else if (normFacing === 'north') {
    const startZ = gMinZ - 0.6;
    const endZ = -plotLength / 2 - 8;
    const walkLen = Math.max(4, startZ - endZ);
    addBox(plotGroup, 4.6, 0.08, walkLen, walkX, 0.04, endZ + walkLen / 2, paverMat, {
      castShadow: false,
      receiveShadow: true,
    });
    for (let s = 0; s < 3; s += 1) {
      addBox(plotGroup, 5.2, (3 - s) * 0.45, 1.1, walkX, ((3 - s) * 0.45) / 2, startZ - 0.55 - s * 1.05, stonePlinthMat);
    }
  } else {
    const startZ = gMaxZ + 0.6;
    const endZ = plotLength / 2 + 8;
    const walkLen = Math.max(4, endZ - startZ);
    addBox(plotGroup, 4.6, 0.08, walkLen, walkX, 0.04, startZ + walkLen / 2, paverMat, {
      castShadow: false,
      receiveShadow: true,
    });
    for (let s = 0; s < 3; s += 1) {
      addBox(plotGroup, 5.2, (3 - s) * 0.45, 1.1, walkX, ((3 - s) * 0.45) / 2, startZ + 0.55 + s * 1.05, stonePlinthMat);
    }
  }

  // Plot frontage dimension callout
  const dimGroup = new THREE.Group();
  plotGroup.add(dimGroup);
  const dimZ = plotLength / 2 + 2.4;
  const dimPoints = [
    new THREE.Vector3(-plotWidth / 2, 0.06, dimZ - 0.8),
    new THREE.Vector3(-plotWidth / 2, 0.06, dimZ + 0.8),
    new THREE.Vector3(-plotWidth / 2, 0.06, dimZ),
    new THREE.Vector3(plotWidth / 2, 0.06, dimZ),
    new THREE.Vector3(plotWidth / 2, 0.06, dimZ - 0.8),
    new THREE.Vector3(plotWidth / 2, 0.06, dimZ + 0.8),
  ];
  dimGroup.add(
    new THREE.LineSegments(
      trackGeo(new THREE.BufferGeometry().setFromPoints(dimPoints)),
      accentLineMat,
    ),
  );

  const calloutTex = trackTex(
    createCalloutLabelTexture(
      `${plotWidth.toFixed(1)} ft × ${plotLength.toFixed(1)} ft PLOT`,
      maxAnisotropy,
    ),
  );
  const calloutMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: calloutTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const calloutPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 2.8)), calloutMat);
  calloutPlane.rotation.x = -Math.PI / 2;
  calloutPlane.position.set(0, 0.08, dimZ + 2.2);
  dimGroup.add(calloutPlane);

  const buildWallsAlongAxis = (axis, floorRooms, baseY, wallH, extWallMat, targetGroup) => {
    const enclosed = floorRooms.filter((r) => r.type !== 'porch');
    if (enclosed.length === 0) return;

    const lineCoords = new Set();
    enclosed.forEach((r) => {
      if (axis === 'H') {
        lineCoords.add(roundHalf(r.y));
        lineCoords.add(roundHalf(r.y + r.d));
      } else {
        lineCoords.add(roundHalf(r.x));
        lineCoords.add(roundHalf(r.x + r.w));
      }
    });

    lineCoords.forEach((coord) => {
      const sideAIntervals = [];
      const sideBIntervals = [];
      const doors = [];
      const windows = [];
      const breaks = new Set();

      enclosed.forEach((r) => {
        const start = axis === 'H' ? r.x : r.y;
        const end = axis === 'H' ? r.x + r.w : r.y + r.d;
        const edgeA = axis === 'H' ? roundHalf(r.y + r.d) : roundHalf(r.x + r.w);
        const edgeB = axis === 'H' ? roundHalf(r.y) : roundHalf(r.x);
        const wallTagA = axis === 'H' ? 'S' : 'E';
        const wallTagB = axis === 'H' ? 'N' : 'W';

        if (Math.abs(edgeA - coord) < 0.05) {
          sideAIntervals.push([start, end]);
          breaks.add(roundHalf(start));
          breaks.add(roundHalf(end));
          r.doors
            .filter((d) => d.wall === wallTagA)
            .forEach((d) => {
              const ds = roundHalf(start + Number(d.offset || 0));
              const de = roundHalf(ds + Number(d.width || 3));
              doors.push([ds, de]);
              breaks.add(ds);
              breaks.add(de);
            });
          r.windows
            .filter((w) => w.wall === wallTagA)
            .forEach((w) => {
              const ws = roundHalf(start + Number(w.offset || 0));
              const we = roundHalf(ws + Number(w.width || 3));
              windows.push([ws, we]);
              breaks.add(ws);
              breaks.add(we);
            });
        }

        if (Math.abs(edgeB - coord) < 0.05) {
          sideBIntervals.push([start, end]);
          breaks.add(roundHalf(start));
          breaks.add(roundHalf(end));
          r.doors
            .filter((d) => d.wall === wallTagB)
            .forEach((d) => {
              const ds = roundHalf(start + Number(d.offset || 0));
              const de = roundHalf(ds + Number(d.width || 3));
              doors.push([ds, de]);
              breaks.add(ds);
              breaks.add(de);
            });
          r.windows
            .filter((w) => w.wall === wallTagB)
            .forEach((w) => {
              const ws = roundHalf(start + Number(w.offset || 0));
              const we = roundHalf(ws + Number(w.width || 3));
              windows.push([ws, we]);
              breaks.add(ws);
              breaks.add(we);
            });
        }
      });

      const sortedBreaks = Array.from(breaks).sort((a, b) => a - b);
      for (let i = 0; i < sortedBreaks.length - 1; i += 1) {
        const s = sortedBreaks[i];
        const e = sortedBreaks[i + 1];
        const segLen = e - s;
        if (segLen < 0.05) continue;
        const mid = (s + e) / 2;

        const hasA = pointCoveredByIntervals(mid, sideAIntervals);
        const hasB = pointCoveredByIntervals(mid, sideBIntervals);
        if (!hasA && !hasB) continue;

        const isExterior = !(hasA && hasB);
        const wallT = isExterior ? 0.62 : 0.34;
        const mat = isExterior ? extWallMat : interiorMat;
        const cx = axis === 'H' ? ox + mid : ox + coord;
        const cz = axis === 'H' ? oz + coord : oz + mid;

        const placeSegment = (h, yCenter, segMat = mat, opts = {}) => {
          const bw = axis === 'H' ? opts.length ?? segLen : opts.thickness ?? wallT;
          const bd = axis === 'H' ? opts.thickness ?? wallT : opts.length ?? segLen;
          addBox(targetGroup, bw, h, bd, cx, yCenter, cz, segMat, opts);
        };

        const isDoor = pointCoveredByIntervals(mid, doors);
        const isWindow = !isDoor && pointCoveredByIntervals(mid, windows);

        if (isDoor) {
          const headerH = Math.max(0.4, wallH - DOOR_HEIGHT);
          placeSegment(headerH, baseY + DOOR_HEIGHT + headerH / 2, mat);
          // Wooden door leaf + panel molding + metal lever handle
          placeSegment(DOOR_HEIGHT - 0.14, baseY + (DOOR_HEIGHT - 0.14) / 2, woodDoorMat, {
            thickness: 0.18,
            castShadow: true,
          });
          placeSegment(0.16, baseY + DOOR_HEIGHT - 0.06, frameDarkMat, { thickness: wallT + 0.08 });
          const jPos1 =
            axis === 'H'
              ? [ox + s + 0.09, baseY + DOOR_HEIGHT / 2, cz]
              : [cx, baseY + DOOR_HEIGHT / 2, oz + s + 0.09];
          const jPos2 =
            axis === 'H'
              ? [ox + e - 0.09, baseY + DOOR_HEIGHT / 2, cz]
              : [cx, baseY + DOOR_HEIGHT / 2, oz + e - 0.09];
          addBox(targetGroup, 0.18, DOOR_HEIGHT, wallT + 0.08, jPos1[0], jPos1[1], jPos1[2], frameDarkMat);
          addBox(targetGroup, 0.18, DOOR_HEIGHT, wallT + 0.08, jPos2[0], jPos2[1], jPos2[2], frameDarkMat);
          const handlePos =
            axis === 'H'
              ? [ox + e - 0.45, baseY + 3.2, cz]
              : [cx, baseY + 3.2, oz + e - 0.45];
          addBox(
            targetGroup,
            axis === 'H' ? 0.35 : 0.32,
            0.12,
            axis === 'H' ? 0.32 : 0.35,
            handlePos[0],
            handlePos[1],
            handlePos[2],
            metalHardwareMat,
          );
        } else if (isWindow) {
          const headerH = Math.max(0.4, wallH - (WIN_SILL + WIN_HEIGHT));
          placeSegment(WIN_SILL, baseY + WIN_SILL / 2, mat);
          placeSegment(0.42, baseY + 0.21, baseboardMat, { thickness: wallT + 0.06 });
          placeSegment(headerH, baseY + WIN_SILL + WIN_HEIGHT + headerH / 2, mat);
          // Glass pane + 3D perimeter frame + center mullion + transom
          placeSegment(WIN_HEIGHT - 0.2, baseY + WIN_SILL + WIN_HEIGHT / 2, glassMat, {
            thickness: 0.14,
            castShadow: false,
          });
          placeSegment(0.2, baseY + WIN_SILL + 0.08, frameDarkMat, { thickness: wallT + 0.18 });
          placeSegment(0.16, baseY + WIN_SILL + WIN_HEIGHT - 0.08, frameDarkMat, {
            thickness: wallT + 0.12,
          });
          placeSegment(0.1, baseY + WIN_SILL + WIN_HEIGHT * 0.68, frameDarkMat, {
            thickness: 0.24,
          });
          // Left, center, and right vertical mullions
          [s + 0.08, mid, e - 0.08].forEach((mPos) => {
            const mx = axis === 'H' ? ox + mPos : cx;
            const mz = axis === 'H' ? cz : oz + mPos;
            addBox(
              targetGroup,
              axis === 'H' ? 0.14 : 0.26,
              WIN_HEIGHT,
              axis === 'H' ? 0.26 : 0.14,
              mx,
              baseY + WIN_SILL + WIN_HEIGHT / 2,
              mz,
              frameDarkMat,
            );
          });
        } else {
          placeSegment(wallH, baseY + wallH / 2, mat);
          // Subtle interior/exterior skirting baseboard
          placeSegment(0.42, baseY + 0.21, baseboardMat, {
            thickness: wallT + 0.07,
            castShadow: false,
          });
        }
      }
    });
  };

  const buildRoomFixturesAndFurniture = (room, baseY, wallH, targetGroup) => {
    const cx = ox + room.x + room.w / 2;
    const cz = oz + room.y + room.d / 2;

    if (room.type === 'porch') {
      addBox(targetGroup, room.w, 0.12, room.d, cx, baseY + 0.06, cz, woodAccentMat, {
        castShadow: false,
        receiveShadow: true,
      });
      const colH = wallH - 0.4;
      const corners = [
        [ox + room.x + 0.4, oz + room.y + 0.4],
        [ox + room.x + room.w - 0.4, oz + room.y + 0.4],
        [ox + room.x + 0.4, oz + room.y + room.d - 0.4],
        [ox + room.x + room.w - 0.4, oz + room.y + room.d - 0.4],
      ];
      corners.forEach(([px, pz]) => {
        addBox(targetGroup, 0.48, colH, 0.48, px, baseY + colH / 2, pz, frameDarkMat);
        addBox(targetGroup, 0.72, 0.3, 0.72, px, baseY + 0.15, pz, stonePlinthMat);
      });
      if (room.floor === 1) {
        addBox(targetGroup, room.w + 0.4, 0.45, room.d + 0.4, cx, baseY + wallH - 0.2, cz, roofMat);
      } else {
        addBox(targetGroup, room.w, 3.1, 0.14, cx, baseY + 1.55, oz + room.y + room.d - 0.1, glassMat, {
          castShadow: false,
        });
        addBox(targetGroup, room.w, 0.16, 0.2, cx, baseY + 3.15, oz + room.y + room.d - 0.1, frameDarkMat);
        addBox(targetGroup, 0.14, 3.1, room.d, ox + room.x + 0.1, baseY + 1.55, cz, glassMat, {
          castShadow: false,
        });
        addBox(targetGroup, 0.14, 3.1, room.d, ox + room.x + room.w - 0.1, baseY + 1.55, cz, glassMat, {
          castShadow: false,
        });
      }
      return;
    }

    if (room.type === 'staircase' && room.floor === 1 && hasUpperFloor) {
      const steps = 9;
      const stairW = Math.min(room.w - 0.8, Math.max(2.6, room.w * 0.72));
      const stepD = Math.max(0.6, (room.d - 0.8) / steps);
      const stepH = (UPPER_BASE_Y - baseY) / steps;
      for (let s = 0; s < steps; s += 1) {
        const zPos = oz + room.y + 0.5 + s * stepD + stepD / 2;
        addBox(targetGroup, stairW, stepH * (s + 1), stepD * 0.92, cx, baseY + (stepH * (s + 1)) / 2, zPos, stairMat);
        addBox(targetGroup, stairW + 0.12, 0.12, stepD * 0.96, cx, baseY + stepH * (s + 1), zPos, woodAccentMat);
      }
      // Side handrail
      addBox(targetGroup, 0.1, 2.8, room.d - 1.0, cx + stairW / 2 + 0.15, baseY + (UPPER_BASE_Y - baseY) * 0.5 + 1.2, cz, frameDarkMat);
      return;
    }

    // Subtle warm ceiling light fixture in primary rooms
    if (room.type === 'living' || room.type === 'dining' || room.type === 'bedroom') {
      addBox(targetGroup, 1.4, 0.12, 1.4, cx, baseY + wallH - 0.16, cz, warmFixtureMat, {
        castShadow: false,
      });
    }

    // Detailed Multi-Primitive Furniture Assemblies
    if (room.type === 'bedroom' && room.w >= 7 && room.d >= 7) {
      const bedW = Math.min(5.2, room.w * 0.46);
      const bedD = Math.min(6.4, room.d * 0.52);
      // Area rug under bed
      addBox(targetGroup, bedW + 2.0, 0.05, bedD + 1.4, cx, baseY + 0.07, cz + 0.2, rugMat, {
        castShadow: false,
      });
      // Timber bed frame + tall headboard
      addBox(targetGroup, bedW, 0.95, bedD, cx, baseY + 0.52, cz, woodAccentMat);
      addBox(targetGroup, bedW + 0.2, 3.0, 0.32, cx, baseY + 1.5, cz - bedD / 2 + 0.16, woodDoorMat);
      // Mattress + accent folded throw blanket + dual pillows
      addBox(targetGroup, bedW - 0.24, 0.65, bedD - 0.35, cx, baseY + 1.25, cz + 0.12, linenMat);
      addBox(targetGroup, bedW - 0.18, 0.18, bedD * 0.42, cx, baseY + 1.62, cz + bedD * 0.18, blanketMat);
      addBox(targetGroup, bedW * 0.36, 0.32, 1.15, cx - bedW * 0.23, baseY + 1.72, cz - bedD / 2 + 0.95, cushionMat);
      addBox(targetGroup, bedW * 0.36, 0.32, 1.15, cx + bedW * 0.23, baseY + 1.72, cz - bedD / 2 + 0.95, cushionMat);
      // Nightstands on wide rooms
      if (room.w >= 11) {
        addBox(targetGroup, 1.35, 1.45, 1.35, cx - bedW / 2 - 1.0, baseY + 0.78, cz - bedD / 2 + 0.75, woodAccentMat);
        addBox(targetGroup, 1.35, 1.45, 1.35, cx + bedW / 2 + 1.0, baseY + 0.78, cz - bedD / 2 + 0.75, woodAccentMat);
      }
    } else if (room.type === 'living' && room.w >= 8 && room.d >= 8) {
      const sofaW = Math.min(6.8, room.w * 0.52);
      const sofaZ = cz - 1.4;
      // Woven living rug
      addBox(targetGroup, sofaW + 1.8, 0.05, 6.2, cx, baseY + 0.07, cz + 0.3, rugMat, {
        castShadow: false,
      });
      // Sofa assembly: base plinth, backrest, armrests, seat cushions
      addBox(targetGroup, sofaW, 0.85, 2.6, cx, baseY + 0.48, sofaZ, woodAccentMat);
      addBox(targetGroup, sofaW, 1.75, 0.55, cx, baseY + 1.65, sofaZ - 1.0, cushionMat);
      addBox(targetGroup, 0.5, 1.4, 2.6, cx - sofaW / 2 + 0.25, baseY + 1.35, sofaZ, cushionMat);
      addBox(targetGroup, 0.5, 1.4, 2.6, cx + sofaW / 2 - 0.25, baseY + 1.35, sofaZ, cushionMat);
      addBox(targetGroup, (sofaW - 1.1) / 2, 0.55, 1.95, cx - (sofaW - 1.1) / 4 - 0.04, baseY + 1.15, sofaZ + 0.22, linenMat);
      addBox(targetGroup, (sofaW - 1.1) / 2, 0.55, 1.95, cx + (sofaW - 1.1) / 4 + 0.04, baseY + 1.15, sofaZ + 0.22, linenMat);
      // Coffee table: wood top + dark metal frame + lower shelf
      const tblW = Math.min(3.6, sofaW * 0.55);
      const tblZ = cz + 1.5;
      addBox(targetGroup, tblW, 0.16, 1.85, cx, baseY + 1.25, tblZ, woodAccentMat);
      addBox(targetGroup, tblW - 0.4, 0.1, 1.45, cx, baseY + 0.55, tblZ, frameDarkMat);
      [
        [cx - tblW / 2 + 0.2, tblZ - 0.72],
        [cx + tblW / 2 - 0.2, tblZ - 0.72],
        [cx - tblW / 2 + 0.2, tblZ + 0.72],
        [cx + tblW / 2 - 0.2, tblZ + 0.72],
      ].forEach(([lx, lz]) => {
        addBox(targetGroup, 0.14, 1.2, 0.14, lx, baseY + 0.65, lz, frameDarkMat);
      });
    } else if (room.type === 'dining' && room.w >= 6 && room.d >= 6) {
      const tblW = Math.min(5.0, room.w * 0.48);
      const tblD = Math.min(3.2, room.d * 0.4);
      addBox(targetGroup, tblW, 0.18, tblD, cx, baseY + 2.4, cz, woodAccentMat);
      [
        [cx - tblW / 2 + 0.25, cz - tblD / 2 + 0.25],
        [cx + tblW / 2 - 0.25, cz - tblD / 2 + 0.25],
        [cx - tblW / 2 + 0.25, cz + tblD / 2 - 0.25],
        [cx + tblW / 2 - 0.25, cz + tblD / 2 - 0.25],
      ].forEach(([lx, lz]) => {
        addBox(targetGroup, 0.18, 2.32, 0.18, lx, baseY + 1.2, lz, frameDarkMat);
      });
      // 4 dining chairs tucked cleanly
      [-tblW * 0.26, tblW * 0.26].forEach((offsetX) => {
        [-1, 1].forEach((side) => {
          const chairZ = cz + side * (tblD / 2 + 0.62);
          addBox(targetGroup, 1.25, 0.14, 1.25, cx + offsetX, baseY + 1.45, chairZ, cushionMat);
          addBox(targetGroup, 1.25, 1.4, 0.16, cx + offsetX, baseY + 2.15, chairZ + side * 0.54, woodDoorMat);
          addBox(targetGroup, 1.05, 1.4, 1.05, cx + offsetX, baseY + 0.72, chairZ, frameDarkMat);
        });
      });
    } else if (room.type === 'kitchen' && room.w >= 5 && room.d >= 5) {
      const counterW = room.w - 1.4;
      const counterD = Math.min(2.1, room.d * 0.26);
      const counterZ = oz + room.y + 1.25;
      // Base cabinets + honed granite countertop + upper cabinets + sink basin
      addBox(targetGroup, counterW, 2.65, counterD, cx, baseY + 1.38, counterZ, linenMat);
      addBox(targetGroup, counterW + 0.12, 0.18, counterD + 0.14, cx, baseY + 2.78, counterZ, graniteCounterMat);
      addBox(targetGroup, Math.min(1.9, counterW * 0.28), 0.12, counterD * 0.62, cx - counterW * 0.22, baseY + 2.9, counterZ, metalHardwareMat);
      addBox(targetGroup, counterW * 0.75, 2.1, 1.15, cx, baseY + 6.3, oz + room.y + 0.75, woodAccentMat);
    } else if (room.type === 'bathroom' && room.w >= 4 && room.d >= 4) {
      const vanZ = oz + room.y + 1.0;
      addBox(targetGroup, Math.min(2.4, room.w * 0.45), 2.35, 1.5, cx - room.w * 0.15, baseY + 1.22, vanZ, linenMat);
      addBox(targetGroup, Math.min(2.5, room.w * 0.47), 0.14, 1.56, cx - room.w * 0.15, baseY + 2.45, vanZ, graniteCounterMat);
      addBox(targetGroup, 1.2, 0.22, 1.0, cx - room.w * 0.15, baseY + 2.6, vanZ, linenMat);
      addBox(targetGroup, 1.35, 1.25, 1.75, cx + room.w * 0.22, baseY + 0.68, vanZ + 0.25, linenMat);
      addBox(targetGroup, 1.35, 1.1, 0.55, cx + room.w * 0.22, baseY + 1.8, vanZ - 0.35, linenMat);
    }
  };

  const buildFloorAssembly = (floorNum, baseY, wallH, extWallMat, targetGroup) => {
    const floorRooms = roomsList.filter((r) => r.floor === floorNum);
    if (floorRooms.length === 0) return null;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    floorRooms.forEach((r) => {
      minX = Math.min(minX, r.x);
      maxX = Math.max(maxX, r.x + r.w);
      minY = Math.min(minY, r.y);
      maxY = Math.max(maxY, r.y + r.d);
    });

    const spanW = maxX - minX;
    const spanD = maxY - minY;
    const slabCx = ox + minX + spanW / 2;
    const slabCz = oz + minY + spanD / 2;

    if (floorNum === 1) {
      // 1.5 ft Ashlar Stone / Concrete Plinth Base beneath the building
      addBox(
        targetGroup,
        spanW + 1.1,
        PLINTH_HEIGHT,
        spanD + 1.1,
        slabCx,
        PLINTH_HEIGHT / 2,
        slabCz,
        stonePlinthMat,
      );
      addBox(targetGroup, spanW + 1.25, 0.14, spanD + 1.25, slabCx, PLINTH_HEIGHT - 0.04, slabCz, frameDarkMat);
    } else {
      addBox(targetGroup, spanW + 0.6, UPPER_SLAB_H, spanD + 0.6, slabCx, baseY - UPPER_SLAB_H / 2, slabCz, frameDarkMat);
    }

    floorRooms.forEach((room) => {
      if (room.type !== 'porch') {
        addBox(
          targetGroup,
          Math.max(0.5, room.w - 0.2),
          0.08,
          Math.max(0.5, room.d - 0.2),
          ox + room.x + room.w / 2,
          baseY + 0.04,
          oz + room.y + room.d / 2,
          floorMat,
          { castShadow: false, receiveShadow: true },
        );
      }
      buildRoomFixturesAndFurniture(room, baseY, wallH, targetGroup);
    });

    buildWallsAlongAxis('H', floorRooms, baseY, wallH, extWallMat, targetGroup);
    buildWallsAlongAxis('V', floorRooms, baseY, wallH, extWallMat, targetGroup);

    const enclosed = floorRooms.filter((r) => r.type !== 'porch');
    const roofTarget = enclosed.length > 0 ? enclosed : floorRooms;
    let rMinX = Infinity;
    let rMaxX = -Infinity;
    let rMinY = Infinity;
    let rMaxY = -Infinity;
    roofTarget.forEach((r) => {
      rMinX = Math.min(rMinX, r.x);
      rMaxX = Math.max(rMaxX, r.x + r.w);
      rMinY = Math.min(rMinY, r.y);
      rMaxY = Math.max(rMaxY, r.y + r.d);
    });

    return {
      minX: rMinX,
      maxX: rMaxX,
      minY: rMinY,
      maxY: rMaxY,
      topY: baseY + wallH,
    };
  };

  // 2. Ground Floor (Floor 1 on 1.5ft Plinth)
  const groundGroup = new THREE.Group();
  root.add(groundGroup);
  const floor1Bounds = buildFloorAssembly(1, GROUND_BASE_Y, GROUND_WALL_H, exteriorMat, groundGroup);

  // 3. Upper Story (Floor 2)
  const upperGroup = new THREE.Group();
  root.add(upperGroup);
  const upperWallsGroup = new THREE.Group();
  upperGroup.add(upperWallsGroup);
  const floor2Bounds = hasUpperFloor
    ? buildFloorAssembly(2, UPPER_BASE_Y, UPPER_WALL_H, upperExteriorMat, upperWallsGroup)
    : null;

  // 4. Procedural Roof Assembly Matching roofStyle & Top Floor Footprint
  const roofGroup = new THREE.Group();
  root.add(roofGroup);
  const topBounds = floor2Bounds || floor1Bounds;

  if (topBounds) {
    const rw = topBounds.maxX - topBounds.minX + 1.8;
    const rd = topBounds.maxY - topBounds.minY + 1.8;
    const rCx = ox + topBounds.minX + (topBounds.maxX - topBounds.minX) / 2;
    const rCz = oz + topBounds.minY + (topBounds.maxY - topBounds.minY) / 2;
    const roofY = topBounds.topY;

    addBox(roofGroup, rw, 0.55, rd, rCx, roofY + 0.28, rCz, frameDarkMat);

    if (roofStyle === 'Flat Modern') {
      addBox(roofGroup, rw - 0.8, 0.18, rd - 0.8, rCx, roofY + 0.62, rCz, roofMat);
      addBox(roofGroup, rw, 0.9, 0.45, rCx, roofY + 0.95, rCz - rd / 2 + 0.22, roofMat);
      addBox(roofGroup, rw, 0.9, 0.45, rCx, roofY + 0.95, rCz + rd / 2 - 0.22, roofMat);
      addBox(roofGroup, 0.45, 0.9, rd, rCx - rw / 2 + 0.22, roofY + 0.95, rCz, roofMat);
      addBox(roofGroup, 0.45, 0.9, rd, rCx + rw / 2 - 0.22, roofY + 0.95, rCz, roofMat);
    } else if (roofStyle === 'Hip Roof') {
      const pitchH = Math.min(4.8, Math.min(rw, rd) * 0.24);
      const hipGeo = trackGeo(createHipRoofGeometry(rw + 0.6, rd + 0.6, pitchH));
      const hipMesh = new THREE.Mesh(hipGeo, roofMat);
      hipMesh.position.set(rCx, roofY + 0.55, rCz);
      hipMesh.castShadow = true;
      hipMesh.receiveShadow = true;
      roofGroup.add(hipMesh);
    } else if (roofStyle === 'Butterfly') {
      const hw = (rw + 0.6) / 2;
      const peakH = Math.min(4.2, rw * 0.16);
      const bShape = new THREE.Shape();
      bShape.moveTo(-hw, peakH);
      bShape.lineTo(0, 0.25);
      bShape.lineTo(hw, peakH);
      bShape.lineTo(hw, peakH - 0.45);
      bShape.lineTo(0, -0.15);
      bShape.lineTo(-hw, peakH - 0.45);
      bShape.closePath();

      const bGeo = trackGeo(
        new THREE.ExtrudeGeometry(bShape, { depth: rd + 0.6, bevelEnabled: false }),
      );
      bGeo.computeVertexNormals();
      const bMesh = new THREE.Mesh(bGeo, roofMat);
      bMesh.position.set(rCx, roofY + 0.6, rCz - (rd + 0.6) / 2);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      roofGroup.add(bMesh);
    } else {
      const hw = (rw + 0.8) / 2;
      const ridgeH = Math.min(4.6, rw * 0.22);
      const gShape = new THREE.Shape();
      gShape.moveTo(-hw, 0);
      gShape.lineTo(0, ridgeH);
      gShape.lineTo(hw, 0);
      gShape.lineTo(hw, -0.45);
      gShape.lineTo(0, ridgeH - 0.5);
      gShape.lineTo(-hw, -0.45);
      gShape.closePath();

      const gGeo = trackGeo(
        new THREE.ExtrudeGeometry(gShape, {
          depth: rd + 0.8,
          bevelEnabled: true,
          bevelThickness: 0.12,
          bevelSize: 0.12,
          bevelSegments: 2,
        }),
      );
      gGeo.computeVertexNormals();
      const gMesh = new THREE.Mesh(gGeo, roofMat);
      gMesh.position.set(rCx, roofY + 0.55, rCz - (rd + 0.8) / 2);
      gMesh.castShadow = true;
      gMesh.receiveShadow = true;
      roofGroup.add(gMesh);
    }
  }

  // 5. Room Selection Highlighter & Click Proxies
  const highlightGroup = new THREE.Group();
  root.add(highlightGroup);

  const highlightBoxMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#C2410C'),
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  const highlightLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: new THREE.Color('#C2410C'),
      transparent: true,
      opacity: 0.9,
    }),
  );

  const highlightGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const highlightMesh = new THREE.Mesh(highlightGeo, highlightBoxMat);
  const highlightEdges = new THREE.LineSegments(
    trackGeo(new THREE.EdgesGeometry(highlightGeo)),
    highlightLineMat,
  );
  highlightGroup.add(highlightMesh);
  highlightGroup.add(highlightEdges);

  const clickTargets = [];
  const proxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  roomsList.forEach((room) => {
    const cx = ox + room.x + room.w / 2;
    const cz = oz + room.y + room.d / 2;
    const cy = room.floor === 2 ? UPPER_BASE_Y + UPPER_WALL_H / 2 : GROUND_BASE_Y + GROUND_WALL_H / 2;
    const h = room.floor === 2 ? UPPER_WALL_H - 0.6 : GROUND_WALL_H - 0.6;

    const proxy = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(room.w * 0.92, h, room.d * 0.92)),
      proxyMat,
    );
    proxy.position.set(cx, cy, cz);
    proxy.layers.set(1);
    proxy.userData.roomId = room.id;
    root.add(proxy);
    clickTargets.push(proxy);
  });

  const updateRoomHighlight = (roomId, candidateRooms) => {
    const normalized = candidateRooms?.length ? normalizeRoomsInput(candidateRooms, layout) : roomsList;
    const room = normalized.find((r) => r.id === roomId) ?? normalized[0];
    if (!room) {
      highlightGroup.visible = false;
      return;
    }

    const cx = ox + room.x + room.w / 2;
    const cz = oz + room.y + room.d / 2;
    const cy = room.floor === 2 ? UPPER_BASE_Y + 4.0 : GROUND_BASE_Y + 4.2;
    const h = room.floor === 2 ? 7.6 : 8.0;
    const w = Math.max(2.5, room.w - 0.5);
    const d = Math.max(2.5, room.d - 0.5);

    highlightMesh.scale.set(w, h, d);
    highlightMesh.position.set(cx, cy, cz);
    highlightEdges.scale.set(w, h, d);
    highlightEdges.position.set(cx, cy, cz);
  };

  if (roomsList.length > 0) {
    updateRoomHighlight(roomsList[0].id, roomsList);
  } else {
    highlightGroup.visible = false;
  }

  const livingOrFirst =
    groundRoomsAll.find((r) => r.type === 'living') || groundRoomsAll[0] || null;
  const upperRoomsAll = roomsList.filter((r) => r.floor === 2);
  const upperAnchorRoom =
    upperRoomsAll.find((r) => r.type === 'dining' || r.type === 'bedroom') || upperRoomsAll[0] || null;

  return {
    root,
    clickTargets,
    interiorLightAnchors: {
      ground: livingOrFirst
        ? [
            ox + livingOrFirst.x + livingOrFirst.w / 2,
            GROUND_BASE_Y + GROUND_WALL_H - 1.2,
            oz + livingOrFirst.y + livingOrFirst.d / 2,
          ]
        : [bCx, GROUND_BASE_Y + GROUND_WALL_H - 1.2, bCz],
      upper: upperAnchorRoom
        ? [
            ox + upperAnchorRoom.x + upperAnchorRoom.w / 2,
            UPPER_BASE_Y + UPPER_WALL_H - 1.2,
            oz + upperAnchorRoom.y + upperAnchorRoom.d / 2,
          ]
        : null,
      shadowHalfSpan: Math.max(36, Math.max(plotWidth, plotLength) * 0.72),
    },
    setExteriorColor: (hex) => {
      exteriorMat.color.set(hex);
      upperExteriorMat.color.set(hex);
    },
    setInteriorColor: (hex) => {
      interiorMat.color.set(hex);
    },
    setRoofColor: (hex) => {
      roofMat.color.set(hex);
    },
    setFloorTexture: (id) => {
      const next = createFloorTextureSet(id, maxAnisotropy);
      trackTex(next.map);
      trackTex(next.bumpMap);
      trackTex(next.roughnessMap);
      floorMat.map = next.map;
      floorMat.bumpMap = next.bumpMap;
      floorMat.bumpScale = next.bumpScale;
      floorMat.roughnessMap = next.roughnessMap;
      floorMat.roughness = next.roughness;
      floorMat.metalness = next.metalness;
      floorMat.needsUpdate = true;
    },
    setSelectedRoom: (roomId, candidateRooms) => {
      updateRoomHighlight(roomId, candidateRooms);
    },
    setModeAppearance: (mode) => {
      const isDollhouse = mode === 'dollhouse';
      const isWalk = mode === 'walk';

      roofGroup.visible = !isDollhouse;
      dimGroup.visible = mode === 'orbit';
      highlightGroup.visible = !isWalk && roomsList.length > 0;

      if (isDollhouse) {
        upperExteriorMat.transparent = true;
        upperExteriorMat.opacity = 0.36;
        upperExteriorMat.depthWrite = false;
      } else {
        upperExteriorMat.transparent = false;
        upperExteriorMat.opacity = 1;
        upperExteriorMat.depthWrite = true;
      }
      upperExteriorMat.needsUpdate = true;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
