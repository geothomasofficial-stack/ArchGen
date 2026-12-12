import * as THREE from 'three';
import {
  createCalloutLabelTexture,
  createContactShadowTexture,
  createFloorTextureSet,
} from './proceduralTextures';

export function buildResidenceModel(isSoftwareGl, maxAnisotropy, initialRooms) {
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

  // 1. Plot Pad & Contact Shadow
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
  const shadowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(58, 48)), contactShadowMat);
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
  addBox(plotGroup, 52, 0.2, 44, 0, -0.1, 0, plotPadMat, {
    castShadow: false,
    receiveShadow: true,
  });

  const plotEdgesGeo = trackGeo(new THREE.BoxGeometry(52, 0.22, 44));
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

  for (let i = 0; i < 3; i += 1) {
    addBox(plotGroup, 6.2, 0.14, 1.5, 11, 0.08, 17.5 + i * 2.0, stairMat, {
      castShadow: false,
      receiveShadow: true,
    });
  }

  const dimGroup = new THREE.Group();
  plotGroup.add(dimGroup);
  const dimPoints = [
    new THREE.Vector3(-20, 0.06, 19.8),
    new THREE.Vector3(-20, 0.06, 21.4),
    new THREE.Vector3(-20, 0.06, 20.6),
    new THREE.Vector3(20, 0.06, 20.6),
    new THREE.Vector3(20, 0.06, 19.8),
    new THREE.Vector3(20, 0.06, 21.4),
  ];
  const dimGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(dimPoints));
  dimGroup.add(new THREE.LineSegments(dimGeo, cyanLineMat));

  const calloutTex = trackTex(createCalloutLabelTexture('40.0 ft FRONTAGE', maxAnisotropy));
  const calloutMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: calloutTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const calloutPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 2.6)), calloutMat);
  calloutPlane.rotation.x = -Math.PI / 2;
  calloutPlane.position.set(0, 0.08, 22.8);
  dimGroup.add(calloutPlane);

  // 2. Ground Floor (40 x 32 ft architectural shell & partition walls)
  const groundGroup = new THREE.Group();
  root.add(groundGroup);

  addBox(groundGroup, 40.4, 0.6, 32.4, 0, 0.3, 0, frameDarkMat, { edgeHighlight: true });
  addBox(groundGroup, 39.2, 0.08, 31.2, 0, 0.64, 0, floorMat, {
    castShadow: false,
    receiveShadow: true,
  });
  addBox(groundGroup, 17.6, 0.12, 9.6, 11, 0.68, 11, woodAccentMat, {
    castShadow: false,
    receiveShadow: true,
  });

  const gWallH = 9.4;
  const gWallY = 0.6 + gWallH / 2;
  const wallT = 0.7;

  // Back North Wall with window
  addBox(groundGroup, 14, gWallH, wallT, -13, gWallY, -15.65, exteriorMat, { edgeHighlight: true });
  addBox(groundGroup, 6, 3.2, wallT, -3, 2.2, -15.65, exteriorMat);
  addBox(groundGroup, 6, 2.0, wallT, -3, 9.0, -15.65, exteriorMat);
  addBox(groundGroup, 6, 4.2, 0.2, -3, 5.9, -15.65, glassMat, { castShadow: false });
  addBox(groundGroup, 20, gWallH, wallT, 10, gWallY, -15.65, exteriorMat, { edgeHighlight: true });

  // Left West Wall with window
  addBox(groundGroup, wallT, gWallH, 10, -19.65, gWallY, -11, exteriorMat, { edgeHighlight: true });
  addBox(groundGroup, wallT, 2.0, 12, -19.65, 1.6, 0, exteriorMat);
  addBox(groundGroup, wallT, 1.6, 12, -19.65, 9.2, 0, exteriorMat);
  addBox(groundGroup, 0.2, 5.8, 12, -19.65, 5.5, 0, glassMat, { castShadow: false });
  addBox(groundGroup, 0.4, 5.8, 0.25, -19.65, 5.5, -2, frameDarkMat);
  addBox(groundGroup, 0.4, 5.8, 0.25, -19.65, 5.5, 2, frameDarkMat);
  addBox(groundGroup, wallT, gWallH, 10, -19.65, gWallY, 11, exteriorMat, { edgeHighlight: true });

  // Front South Wall + Porch Entry Door
  addBox(groundGroup, 4, gWallH, wallT, -18, gWallY, 15.65, exteriorMat, { edgeHighlight: true });
  addBox(groundGroup, 14, 1.8, wallT, -9, 1.5, 15.65, exteriorMat);
  addBox(groundGroup, 14, 1.6, wallT, -9, 9.2, 15.65, exteriorMat);
  addBox(groundGroup, 14, 6.0, 0.22, -9, 5.4, 15.65, glassMat, { castShadow: false });
  addBox(groundGroup, 0.28, 6.0, 0.4, -12, 5.4, 15.65, frameDarkMat);
  addBox(groundGroup, 0.28, 6.0, 0.4, -6, 5.4, 15.65, frameDarkMat);
  addBox(groundGroup, 4, gWallH, wallT, 0, gWallY, 15.65, exteriorMat, { edgeHighlight: true });

  addBox(groundGroup, 6, gWallH, wallT, 5, gWallY, 6.0, exteriorMat);
  addBox(groundGroup, 3.6, 7.6, 0.25, 9.8, 4.4, 6.0, woodAccentMat);
  addBox(groundGroup, 1.4, 7.6, 0.2, 12.3, 4.4, 6.0, glassMat, { castShadow: false });
  addBox(groundGroup, 6, 1.8, wallT, 10.5, 9.1, 6.0, exteriorMat);
  addBox(groundGroup, 7, gWallH, wallT, 16.5, gWallY, 6.0, exteriorMat);

  addBox(groundGroup, 18, 0.65, 10, 11, 9.7, 11, roofMat, { edgeHighlight: true });
  addBox(groundGroup, 0.65, 9.0, 0.65, 3.0, 5.1, 15.2, frameDarkMat);
  addBox(groundGroup, 0.65, 9.0, 0.65, 19.0, 5.1, 15.2, frameDarkMat);

  // Right East Wall with window
  addBox(groundGroup, wallT, gWallH, 8, 19.65, gWallY, -12, exteriorMat, { edgeHighlight: true });
  addBox(groundGroup, wallT, 2.4, 6, 19.65, 1.8, -5, exteriorMat);
  addBox(groundGroup, wallT, 1.8, 6, 19.65, 9.1, -5, exteriorMat);
  addBox(groundGroup, 0.2, 5.2, 6, 19.65, 5.6, -5, glassMat, { castShadow: false });
  addBox(groundGroup, wallT, gWallH, 8, 19.65, gWallY, 2, exteriorMat, { edgeHighlight: true });

  // Interior Partition Walls & Simple Staircase Block
  const intWallH = 8.8;
  const intWallY = 0.6 + intWallH / 2;
  addBox(groundGroup, 14, intWallH, 0.45, -12.2, intWallY, -5.5, interiorMat);
  addBox(groundGroup, 0.45, intWallH, 7.5, 2.0, intWallY, -11.5, interiorMat);
  addBox(groundGroup, 0.45, intWallH, 6.5, 2.0, intWallY, 2.5, interiorMat);
  addBox(groundGroup, 13, intWallH, 0.45, 12.7, intWallY, -2.0, interiorMat);

  // Simple Staircase Block connecting Ground and G+1
  for (let s = 0; s < 8; s += 1) {
    addBox(groundGroup, 3.6, 1.15, 1.1, -1.5, 1.1 + s * 1.15, -4.5 + s * 0.95, stairMat, {
      edgeHighlight: true,
    });
  }

  // 3. Upper Story (G+1)
  const upperGroup = new THREE.Group();
  root.add(upperGroup);

  const upperWallsGroup = new THREE.Group();
  upperGroup.add(upperWallsGroup);

  addBox(upperGroup, 36.4, 0.6, 24.4, 0, 10.3, -2, frameDarkMat, { edgeHighlight: true });
  addBox(upperGroup, 35.4, 0.08, 23.4, 0, 10.64, -2, floorMat, {
    castShadow: false,
    receiveShadow: true,
  });

  // Balcony Terrace
  addBox(upperGroup, 20.0, 0.5, 5.2, -8, 10.3, 12.6, frameDarkMat, { edgeHighlight: true });
  addBox(upperGroup, 19.4, 0.06, 4.6, -8, 10.58, 12.6, woodAccentMat, { castShadow: false });
  addBox(upperGroup, 19.6, 3.2, 0.16, -8, 12.2, 15.0, glassMat, { castShadow: false });
  addBox(upperGroup, 0.16, 3.2, 4.8, -17.8, 12.2, 12.6, glassMat, { castShadow: false });
  addBox(upperGroup, 0.16, 3.2, 4.8, 1.8, 12.2, 12.6, glassMat, { castShadow: false });

  const uWallH = 8.6;
  const uWallY = 10.6 + uWallH / 2;

  addBox(upperWallsGroup, 36, uWallH, wallT, 0, uWallY, -13.65, upperExteriorMat, { edgeHighlight: true });
  addBox(upperWallsGroup, wallT, uWallH, 24, -17.65, uWallY, -2, upperExteriorMat, { edgeHighlight: true });
  addBox(upperWallsGroup, wallT, uWallH, 8, 17.65, uWallY, -10, upperExteriorMat, { edgeHighlight: true });
  addBox(upperWallsGroup, wallT, 2.2, 8, 17.65, 11.7, -2, upperExteriorMat);
  addBox(upperWallsGroup, wallT, 1.6, 8, 17.65, 18.4, -2, upperExteriorMat);
  addBox(upperWallsGroup, 0.2, 4.8, 8, 17.65, 15.2, -2, glassMat, { castShadow: false });
  addBox(upperWallsGroup, wallT, uWallH, 8, 17.65, uWallY, 6, upperExteriorMat, { edgeHighlight: true });

  addBox(upperWallsGroup, 4, uWallH, wallT, -16, uWallY, 9.65, upperExteriorMat, { edgeHighlight: true });
  addBox(upperWallsGroup, 13, 1.4, wallT, -7.5, 11.3, 9.65, upperExteriorMat);
  addBox(upperWallsGroup, 13, 1.4, wallT, -7.5, 18.5, 9.65, upperExteriorMat);
  addBox(upperWallsGroup, 13, 5.8, 0.2, -7.5, 14.9, 9.65, glassMat, { castShadow: false });
  addBox(upperWallsGroup, 19, uWallH, wallT, 8.5, uWallY, 9.65, upperExteriorMat, { edgeHighlight: true });

  // Upper Interior Partition Walls
  addBox(upperGroup, 0.45, 8.2, 23, 2.0, 14.7, -2.0, interiorMat);
  addBox(upperGroup, 15.0, 8.2, 0.45, 9.5, 14.7, 1.5, interiorMat);
  addBox(upperGroup, 18.8, 8.2, 0.45, -8.0, 14.7, -5.0, interiorMat);

  // 4. Roof Assembly
  const roofGroup = new THREE.Group();
  root.add(roofGroup);

  addBox(roofGroup, 38.6, 0.7, 26.6, 0, 19.55, -2, frameDarkMat, { edgeHighlight: true });

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-19.8, 0);
  roofShape.lineTo(0, 4.4);
  roofShape.lineTo(19.8, 0);
  roofShape.lineTo(19.8, -0.45);
  roofShape.lineTo(0, 3.9);
  roofShape.lineTo(-19.8, -0.45);
  roofShape.closePath();

  const roofGeo = trackGeo(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 27.6,
      bevelEnabled: true,
      bevelThickness: 0.15,
      bevelSize: 0.15,
      bevelSegments: 2,
    }),
  );
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.set(0, 19.9, -15.8);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofGroup.add(roofMesh);

  const roofEdges = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(roofGeo)), cyanLineMat);
  roofEdges.position.copy(roofMesh.position);
  roofGroup.add(roofEdges);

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

  initialRooms.forEach((room) => {
    const cx = room.planRect.x + room.planRect.w / 2 - 20;
    const cz = room.planRect.y + room.planRect.h / 2 - 16;
    const cy = room.floor === 'upper' ? 14.5 : 5.0;
    const h = room.floor === 'both' ? 16.0 : 8.2;

    const proxy = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(room.planRect.w * 0.92, h, room.planRect.h * 0.92)),
      proxyMat,
    );
    proxy.position.set(cx, cy, cz);
    proxy.layers.set(1);
    proxy.userData.roomId = room.id;
    root.add(proxy);
    clickTargets.push(proxy);
  });

  const updateRoomHighlight = (roomId, rooms) => {
    const room = rooms.find((r) => r.id === roomId) ?? rooms[0];
    if (!room) return;
    const cx = room.planRect.x + room.planRect.w / 2 - 20;
    const cz = room.planRect.y + room.planRect.h / 2 - 16;
    const cy = room.floor === 'upper' ? 14.2 : room.floor === 'both' ? 9.5 : 4.6;
    const h = room.floor === 'both' ? 16.4 : 7.6;

    const w = Math.max(4, room.planRect.w - 0.6);
    const d = Math.max(4, room.planRect.h - 0.6);

    highlightMesh.scale.set(w, h, d);
    highlightMesh.position.set(cx, cy, cz);
    highlightEdges.scale.set(w, h, d);
    highlightEdges.position.set(cx, cy, cz);
  };

  updateRoomHighlight(initialRooms[0]?.id ?? 'living', initialRooms);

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
    setSelectedRoom: (roomId, rooms) => {
      updateRoomHighlight(roomId, rooms);
    },
    setModeAppearance: (mode) => {
      const isDollhouse = mode === 'dollhouse';
      const isWalk = mode === 'walk';

      roofGroup.visible = !isDollhouse;
      dimGroup.visible = mode === 'orbit';
      highlightGroup.visible = !isWalk;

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
