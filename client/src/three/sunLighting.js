import * as THREE from 'three';

const MORNING_COLOR = new THREE.Color('#FFE8CC');
const NOON_COLOR = new THREE.Color('#FFFBF2');
const GOLDEN_COLOR = new THREE.Color('#FFB26B');

const MORNING_BG = new THREE.Color('#EAE6DF');
const NOON_BG = new THREE.Color('#EFECE6');
const GOLDEN_BG = new THREE.Color('#EDE1D4');

const _workColor = new THREE.Color();

export function computeSunLightParams(sunTime = 50) {
  const t = Math.max(0, Math.min(100, Number(sunTime) || 0)) / 100;

  // Azimuth sweeps East (+x, morning) through South/overhead (noon) to West (-x, golden hour)
  const azimuth = (0.5 - t) * Math.PI * 0.82;
  // Low morning (24deg), high noon (68deg), low golden hour (17deg)
  const elevationDeg = 17 + Math.sin(t * Math.PI) * 51;
  const elevation = (elevationDeg * Math.PI) / 180;
  const radius = 64;

  const horiz = Math.cos(elevation) * radius;
  const y = Math.sin(elevation) * radius;
  const x = Math.sin(azimuth) * horiz;
  const z = Math.cos(azimuth) * horiz * 0.85;

  if (t <= 0.5) {
    _workColor.copy(MORNING_COLOR).lerp(NOON_COLOR, t * 2);
  } else {
    _workColor.copy(NOON_COLOR).lerp(GOLDEN_COLOR, (t - 0.5) * 2);
  }
  const sunHex = _workColor.getHex();

  if (t <= 0.5) {
    _workColor.copy(MORNING_BG).lerp(NOON_BG, t * 2);
  } else {
    _workColor.copy(NOON_BG).lerp(GOLDEN_BG, (t - 0.5) * 2);
  }
  const bgHex = _workColor.getHex();

  const label = t < 0.34 ? 'Morning' : t < 0.67 ? 'Noon' : 'Golden Hour';
  const sunIntensity = 1.75 + Math.sin(t * Math.PI) * 0.55;
  const hemiIntensity = 0.85 + Math.sin(t * Math.PI) * 0.25;

  return {
    position: [x, y, z],
    sunHex,
    bgHex,
    sunIntensity,
    hemiIntensity,
    label,
  };
}

export function createApartmentEnvironmentScene() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xefe9df);

  // Soft ceiling diffuser + warm apartment daylight window bounce cards
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: 0xfffcf5, side: THREE.DoubleSide }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 18;
  envScene.add(ceiling);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: 0xc2b29b, side: THREE.DoubleSide }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -6;
  envScene.add(floor);

  const warmWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff2dc, side: THREE.DoubleSide }),
  );
  warmWindow.position.set(20, 6, 10);
  warmWindow.lookAt(0, 4, 0);
  envScene.add(warmWindow);

  const coolWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 14),
    new THREE.MeshBasicMaterial({ color: 0xe2effa, side: THREE.DoubleSide }),
  );
  coolWindow.position.set(-20, 8, -12);
  coolWindow.lookAt(0, 4, 0);
  envScene.add(coolWindow);

  const dispose = () => {
    envScene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
  };

  return { scene: envScene, dispose };
}
