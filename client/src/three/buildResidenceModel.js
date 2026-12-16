import * as THREE from 'three';
import {
  createCalloutLabelTexture,
  createContactShadowTexture,
  createFloorTextureSet,
} from './proceduralTextures';

const DOOR_HEIGHT = 7.2;
const WIN_SILL = 2.6;
const WIN_HEIGHT = 4.5;
const GROUND_BASE_Y = 0.6;
const GROUND_WALL_H = 9.0;
const UPPER_BASE_Y = 10.2;
const UPPER_WALL_H = 8.6;

function roundHalf(val) {
  return Math.round(val * 2) / 2;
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
        ...bl, ...br, ...r2, ...bl, ...r2, ...r1, // South slope
        ...br, ...tr, ...r2, // East hip
        ...tr, ...tl, ...r1, ...tr, ...r1, ...r2, // North slope
        ...tl, ...bl, ...r1, // West hip
        ...bl, ...tl, ...tr, ...bl, ...tr, ...br, // Soffit bottom
      ]
    : [
        ...bl, ...br, ...r2, // South hip
        ...br, ...tr, ...r1, ...br, ...r1, ...r2, // East slope
        ...tr, ...tl, ...r1, // North hip
        ...tl, ...bl, ...r2, ...tl, ...r2, ...r1, // West slope
        ...bl, ...tl, ...tr, ...bl, ...tr, ...br, // Soffit bottom
      ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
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

  const exteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E2E8F0'),
      roughness: 0.72,
      metalness: 0.04,
    }),
  );

  const upperExteriorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E2E8F0'),
      roughness: 0.72,
      metalness: 0.04,
      transparent: false,
      opacity: 1,
    }),
  );

  const interiorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F8FAFC'),
      roughness: 0.85,
      metalness: 0.02,
    }),
  );

  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1E293B'),
      roughness: 0.62,
      metalness: 0.18,
    }),
  );

  const initialFloorTex = createFloorTextureSet('wood', maxAnisotropy);
  trackTex(initialFloorTex.map);
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: initialFloorTex.map,
      roughness: initialFloorTex.roughness,
      metalness: initialFloorTex.metalness,
    }),
  );

  const frameDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1E293B'),
      roughness: 0.35,
      metalness: 0.65,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#7DD3FC'),
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.75,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.78,
      ior: 1.5,
      thickness: 0.25,
      clearcoat: 1,
      depthWrite: false,
    }),
  );

  const woodAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7C5338'),
      roughness: 0.6,
      metalness: 0.05,
    }),
  );

  const fixtureSoftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#CBD5E1'),
      roughness: 0.8,
      metalness: 0.04,
    }),
  );

  const stairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#334155'),
      roughness: 0.55,
      metalness: 0.15,
    }),
  );

  const cyanLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: new THREE.Color('#06B6D4'),
      transparent: true,
      opacity: 0.65,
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
      const line = new THREE.LineSegments(edges, cyanLineMat);
      line.position.copy(mesh.position);
      parent.add(line);
    }
    return mesh;
  };

  const roomsList = normalizeRoomsInput(initialRooms, layout);
  const maxRoomX = roomsList.reduce((m, r) => Math.max(m, r.x + r.w), 0);
  const maxRoomY = roomsList.reduce((m, r) => Math.max(m, r.y + r.d), 0);
  const plotWidth = Number(layout?.plotWidth) || Math.max(24, maxRoomX + 4);
  const plotLength = Number(layout?.plotLength) || Math.max(24, maxRoomY + 5);
  const hasUpperFloor =
    Number(layout?.floors) === 2 || roomsList.some((r) => r.floor === 2);
  const roofStyle = layout?.roofStyle || 'Flat Modern';
  const ox = -plotWidth / 2;
  const oz = -plotLength / 2;

  // 1. Dynamic Plot Pad, Contact Shadow & Dimension Callout
  const plotGroup = new THREE.Group();
  root.add(plotGroup);

  const contactTex = trackTex(createContactShadowTexture());
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(plotWidth + 14, plotLength + 14)),
    contactShadowMat,
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.02;
  plotGroup.add(shadowPlane);

  const plotPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0D1526'),
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  addBox(plotGroup, plotWidth, 0.2, plotLength, 0, -0.1, 0, plotPadMat, {
    castShadow: false,
    receiveShadow: true,
  });

  const plotEdgesGeo = trackGeo(new THREE.BoxGeometry(plotWidth, 0.22, plotLength));
  const plotWire = new THREE.LineSegments(
    trackGeo(new THREE.EdgesGeometry(plotEdgesGeo)),
    trackMat(
      new THREE.LineDashedMaterial({
        color: '#334155',
        dashSize: 1.2,
        gapSize: 0.8,
      }),
    ),
  );
  plotWire.computeLineDistances();
  plotWire.position.y = -0.09;
  plotGroup.add(plotWire);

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
      cyanLineMat,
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
        const wallT = isExterior ? 0.6 : 0.32;
        const mat = isExterior ? extWallMat : interiorMat;
        const cx = axis === 'H' ? ox + mid : ox + coord;
        const cz = axis === 'H' ? oz + coord : oz + mid;

        const placeSegment = (h, yCenter, segMat = mat, opts = {}) => {
          const bw = axis === 'H' ? segLen : opts.thickness ?? wallT;
          const bd = axis === 'H' ? opts.thickness ?? wallT : segLen;
          addBox(targetGroup, bw, h, bd, cx, yCenter, cz, segMat, opts);
        };

        const isDoor = pointCoveredByIntervals(mid, doors);
        const isWindow = !isDoor && pointCoveredByIntervals(mid, windows);

        if (isDoor) {
          const headerH = Math.max(0.4, wallH - DOOR_HEIGHT);
          placeSegment(headerH, baseY + DOOR_HEIGHT + headerH / 2, mat, { edgeHighlight: false });
          // Door leaf + trim
          placeSegment(DOOR_HEIGHT - 0.1, baseY + (DOOR_HEIGHT - 0.1) / 2, woodAccentMat, {
            thickness: 0.16,
            castShadow: true,
          });
          // Jamb posts
          const jPos1 = axis === 'H' ? [ox + s + 0.08, baseY + DOOR_HEIGHT / 2, cz] : [cx, baseY + DOOR_HEIGHT / 2, oz + s + 0.08];
          const jPos2 = axis === 'H' ? [ox + e - 0.08, baseY + DOOR_HEIGHT / 2, cz] : [cx, baseY + DOOR_HEIGHT / 2, oz + e - 0.08];
          addBox(targetGroup, 0.16, DOOR_HEIGHT, 0.42, jPos1[0], jPos1[1], jPos1[2], frameDarkMat);
          addBox(targetGroup, 0.16, DOOR_HEIGHT, 0.42, jPos2[0], jPos2[1], jPos2[2], frameDarkMat);
        } else if (isWindow) {
          const headerH = Math.max(0.4, wallH - (WIN_SILL + WIN_HEIGHT));
          placeSegment(WIN_SILL, baseY + WIN_SILL / 2, mat);
          placeSegment(headerH, baseY + WIN_SILL + WIN_HEIGHT + headerH / 2, mat);
          placeSegment(WIN_HEIGHT, baseY + WIN_SILL + WIN_HEIGHT / 2, glassMat, {
            thickness: 0.16,
            castShadow: false,
          });
          placeSegment(0.18, baseY + WIN_SILL + 0.09, frameDarkMat, { thickness: wallT + 0.12 });
          placeSegment(0.18, baseY + WIN_SILL + WIN_HEIGHT - 0.09, frameDarkMat, {
            thickness: wallT + 0.12,
          });
        } else {
          placeSegment(wallH, baseY + wallH / 2, mat, { edgeHighlight: isExterior });
        }
      }
    });
  };

  const buildRoomFixtures = (room, baseY, wallH, targetGroup) => {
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
        addBox(targetGroup, 0.45, colH, 0.45, px, baseY + colH / 2, pz, frameDarkMat);
      });
      if (room.floor === 1) {
        addBox(targetGroup, room.w + 0.4, 0.45, room.d + 0.4, cx, baseY + wallH - 0.2, cz, roofMat, {
          edgeHighlight: true,
        });
      } else {
        // Glass balcony balustrade for Upper Terrace
        addBox(targetGroup, room.w, 3.0, 0.14, cx, baseY + 1.5, oz + room.y + room.d - 0.1, glassMat, {
          castShadow: false,
        });
        addBox(targetGroup, 0.14, 3.0, room.d, ox + room.x + 0.1, baseY + 1.5, cz, glassMat, {
          castShadow: false,
        });
        addBox(targetGroup, 0.14, 3.0, room.d, ox + room.x + room.w - 0.1, baseY + 1.5, cz, glassMat, {
          castShadow: false,
        });
      }
      return;
    }

    if (room.type === 'staircase' && room.floor === 1 && hasUpperFloor) {
      const steps = 8;
      const stairW = Math.min(room.w - 0.8, Math.max(2.5, room.w * 0.72));
      const stepD = Math.max(0.6, (room.d - 0.8) / steps);
      const stepH = (UPPER_BASE_Y - baseY) / steps;
      for (let s = 0; s < steps; s += 1) {
        addBox(
          targetGroup,
          stairW,
          stepH * (s + 1),
          stepD * 0.92,
          cx,
          baseY + (stepH * (s + 1)) / 2,
          oz + room.y + 0.5 + s * stepD + stepD / 2,
          stairMat,
          { edgeHighlight: true },
        );
      }
      return;
    }

    // Minimal procedural fixtures scaled inside room bounds
    if (room.type === 'bedroom' && room.w >= 7 && room.d >= 7) {
      const bedW = Math.min(5.2, room.w * 0.48);
      const bedD = Math.min(6.2, room.d * 0.52);
      addBox(targetGroup, bedW, 1.4, bedD, cx, baseY + 0.7, cz, woodAccentMat);
      addBox(targetGroup, bedW * 0.92, 0.5, bedD * 0.88, cx, baseY + 1.65, cz + 0.2, fixtureSoftMat);
    } else if (room.type === 'living' && room.w >= 8 && room.d >= 8) {
      const sofaW = Math.min(6.4, room.w * 0.52);
      addBox(targetGroup, sofaW, 1.8, 2.4, cx, baseY + 0.9, cz - 1.2, fixtureSoftMat);
      addBox(targetGroup, Math.min(3.4, sofaW * 0.58), 1.1, 1.8, cx, baseY + 0.55, cz + 1.6, woodAccentMat);
    } else if (room.type === 'dining' && room.w >= 6 && room.d >= 6) {
      addBox(targetGroup, Math.min(4.6, room.w * 0.48), 2.3, Math.min(3.0, room.d * 0.42), cx, baseY + 1.15, cz, woodAccentMat);
    } else if (room.type === 'kitchen' && room.w >= 5 && room.d >= 5) {
      addBox(
        targetGroup,
        room.w - 1.4,
        2.8,
        Math.min(2.0, room.d * 0.24),
        cx,
        baseY + 1.4,
        oz + room.y + 1.2,
        fixtureSoftMat,
      );
    } else if (room.type === 'bathroom' && room.w >= 4 && room.d >= 4) {
      addBox(
        targetGroup,
        Math.min(2.2, room.w * 0.45),
        2.4,
        Math.min(1.6, room.d * 0.35),
        cx,
        baseY + 1.2,
        oz + room.y + 1.0,
        fixtureSoftMat,
      );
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

    addBox(targetGroup, spanW + 0.6, 0.6, spanD + 0.6, slabCx, baseY - 0.3, slabCz, frameDarkMat, {
      edgeHighlight: true,
    });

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
      buildRoomFixtures(room, baseY, wallH, targetGroup);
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

  // 2. Ground Floor (Floor 1)
  const groundGroup = new THREE.Group();
  root.add(groundGroup);
  const floor1Bounds = buildFloorAssembly(1, GROUND_BASE_Y, GROUND_WALL_H, exteriorMat, groundGroup);

  // 3. Upper Story (Floor 2, only if present)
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
    const rw = topBounds.maxX - topBounds.minX + 1.6;
    const rd = topBounds.maxY - topBounds.minY + 1.6;
    const rCx = ox + topBounds.minX + (topBounds.maxX - topBounds.minX) / 2;
    const rCz = oz + topBounds.minY + (topBounds.maxY - topBounds.minY) / 2;
    const roofY = topBounds.topY;

    // Eave slab
    addBox(roofGroup, rw, 0.55, rd, rCx, roofY + 0.28, rCz, frameDarkMat, { edgeHighlight: true });

    if (roofStyle === 'Flat Modern') {
      addBox(roofGroup, rw - 0.8, 0.18, rd - 0.8, rCx, roofY + 0.62, rCz, roofMat);
      addBox(roofGroup, rw, 0.85, 0.45, rCx, roofY + 0.95, rCz - rd / 2 + 0.22, roofMat, { edgeHighlight: true });
      addBox(roofGroup, rw, 0.85, 0.45, rCx, roofY + 0.95, rCz + rd / 2 - 0.22, roofMat, { edgeHighlight: true });
      addBox(roofGroup, 0.45, 0.85, rd, rCx - rw / 2 + 0.22, roofY + 0.95, rCz, roofMat, { edgeHighlight: true });
      addBox(roofGroup, 0.45, 0.85, rd, rCx + rw / 2 - 0.22, roofY + 0.95, rCz, roofMat, { edgeHighlight: true });
    } else if (roofStyle === 'Hip Roof') {
      const pitchH = Math.min(4.8, Math.min(rw, rd) * 0.24);
      const hipGeo = trackGeo(createHipRoofGeometry(rw + 0.6, rd + 0.6, pitchH));
      const hipMesh = new THREE.Mesh(hipGeo, roofMat);
      hipMesh.position.set(rCx, roofY + 0.55, rCz);
      hipMesh.castShadow = true;
      hipMesh.receiveShadow = true;
      roofGroup.add(hipMesh);
      const hipEdges = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(hipGeo)), cyanLineMat);
      hipEdges.position.copy(hipMesh.position);
      roofGroup.add(hipEdges);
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
      const bEdges = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(bGeo)), cyanLineMat);
      bEdges.position.copy(bMesh.position);
      roofGroup.add(bEdges);
    } else {
      // Gabled pitched roof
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
      const gEdges = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(gGeo)), cyanLineMat);
      gEdges.position.copy(gMesh.position);
      roofGroup.add(gEdges);
    }
  }

  // 5. Room Selection Highlighter & Click Proxies
  const highlightGroup = new THREE.Group();
  root.add(highlightGroup);

  const highlightBoxMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#06B6D4'),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  const highlightLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: new THREE.Color('#06B6D4'),
      transparent: true,
      opacity: 0.95,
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

  return {
    root,
    clickTargets,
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
      floorMat.map = next.map;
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
