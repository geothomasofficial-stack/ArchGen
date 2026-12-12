import * as THREE from 'three';

export function createFloorTextureSet(id, maxAnisotropy) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    const fallbackTex = new THREE.CanvasTexture(canvas);
    return { map: fallbackTex, roughness: 0.5, metalness: 0.05 };
  }

  if (id === 'wood') {
    ctx.fillStyle = '#6A462F';
    ctx.fillRect(0, 0, size, size);

    const plankRows = 8;
    const plankH = size / plankRows;

    for (let r = 0; r < plankRows; r++) {
      const offset = (r % 2) * (size * 0.35);
      const planks = 2;
      const plankW = size / planks;
      for (let c = -1; c <= planks; c++) {
        const x = c * plankW + offset;
        const y = r * plankH;
        const shade = ((r * 7 + c * 13) % 5) - 2;
        const baseR = 98 + shade * 5;
        const baseG = 64 + shade * 4;
        const baseB = 42 + shade * 3;
        ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
        ctx.fillRect(x, y, plankW - 2, plankH - 2);

        ctx.strokeStyle = 'rgba(42, 24, 14, 0.24)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          const gy = y + 6 + (g * (plankH - 12)) / 5;
          ctx.beginPath();
          ctx.moveTo(x + 2, gy);
          ctx.bezierCurveTo(
            x + plankW * 0.33,
            gy + (g % 2 === 0 ? 1 : -1) * 2,
            x + plankW * 0.66,
            gy - (g % 2 === 0 ? 1 : -1) * 2,
            x + plankW - 4,
            gy,
          );
          ctx.stroke();
        }
      }

      ctx.fillStyle = '#3B2314';
      ctx.fillRect(0, (r + 1) * plankH - 2, size, 2);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 3);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAnisotropy;
    return { map: texture, roughness: 0.52, metalness: 0.04 };
  }

  if (id === 'tile') {
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 0, size, size);

    const grid = 4;
    const cell = size / grid;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const delta = ((r + c * 2) % 3) * 4;
        const v = 204 + delta;
        ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 18})`;
        ctx.fillRect(c * cell + 2, r * cell + 2, cell - 4, cell - 4);
      }
    }

    for (let i = 0; i < 900; i++) {
      const px = (i * 73) % size;
      const py = (i * 137) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(148,163,184,0.2)' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(px, py, 2, 2);
    }

    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    for (let i = 0; i <= grid; i++) {
      const pos = i * cell;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(5, 4);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAnisotropy;
    return { map: texture, roughness: 0.32, metalness: 0.05 };
  }

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  const slab = 256;
  for (let i = 0; i < 3600; i++) {
    const px = (i * 97 + (i % 7) * 19) % size;
    const py = (i * 53 + (i % 11) * 23) % size;
    const r = (i % 3) + 1;
    if (i % 5 === 0) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
    } else if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    } else {
      ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
    }
    ctx.fillRect(px, py, r, r);
  }

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3;
  for (let p = 0; p <= size; p += slab) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return { map: texture, roughness: 0.44, metalness: 0.12 };
}

export function createContactShadowTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.12,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.65)');
    grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.28)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCalloutLabelTexture(text, maxAnisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '600 32px "Spline Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#06B6D4';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}
