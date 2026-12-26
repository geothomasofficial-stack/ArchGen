import * as THREE from 'three';

function createCanvas(size, height = size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, maxAnisotropy = 1, color = true } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  if (color) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createPlasterBumpTexture(maxAnisotropy = 1) {
  const size = 256;
  const { canvas, ctx } = createCanvas(size);
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 4200; i += 1) {
      const px = (i * 79 + (i % 13) * 29) % size;
      const py = (i * 47 + (i % 17) * 31) % size;
      const shade = 112 + ((i * 19) % 36);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      ctx.fillRect(px, py, (i % 3) + 1, (i % 2) + 1);
    }

    ctx.strokeStyle = 'rgba(105, 105, 105, 0.25)';
    ctx.lineWidth = 1;
    for (let s = 0; s < 28; s += 1) {
      const sx = (s * 43) % size;
      const sy = (s * 71) % size;
      ctx.beginPath();
      ctx.arc(sx, sy, 12 + (s % 10), 0.2, 1.8);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, { repeatX: 3, repeatY: 2, maxAnisotropy, color: false });
}

export function createRoofTextureSet(roofStyle = 'Gabled', maxAnisotropy = 1) {
  const size = 256;
  const { canvas: mapCanvas, ctx: mapCtx } = createCanvas(size);
  const { canvas: bumpCanvas, ctx: bumpCtx } = createCanvas(size);

  if (mapCtx && bumpCtx) {
    const isFlat = roofStyle === 'Flat Modern';
    mapCtx.fillStyle = '#DCDCDC';
    mapCtx.fillRect(0, 0, size, size);
    bumpCtx.fillStyle = '#808080';
    bumpCtx.fillRect(0, 0, size, size);

    if (isFlat) {
      for (let i = 0; i < 1800; i += 1) {
        const px = (i * 67) % size;
        const py = (i * 109) % size;
        const v = 205 + (i % 28);
        mapCtx.fillStyle = `rgb(${v}, ${v}, ${v})`;
        mapCtx.fillRect(px, py, 2, 2);
        const bv = 115 + (i % 26);
        bumpCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
        bumpCtx.fillRect(px, py, 2, 2);
      }
    } else {
      const rows = 8;
      const cols = 8;
      const rowH = size / rows;
      const colW = size / cols;

      for (let r = 0; r < rows; r += 1) {
        const y = r * rowH;
        const rowGrad = mapCtx.createLinearGradient(0, y, 0, y + rowH);
        rowGrad.addColorStop(0, '#EBEBEB');
        rowGrad.addColorStop(0.78, '#CFCFCF');
        rowGrad.addColorStop(1, '#9E9E9E');
        mapCtx.fillStyle = rowGrad;
        mapCtx.fillRect(0, y, size, rowH);

        const bumpGrad = bumpCtx.createLinearGradient(0, y, 0, y + rowH);
        bumpGrad.addColorStop(0, '#D8D8D8');
        bumpGrad.addColorStop(0.85, '#969696');
        bumpGrad.addColorStop(1, '#444444');
        bumpCtx.fillStyle = bumpGrad;
        bumpCtx.fillRect(0, y, size, rowH);

        for (let c = 0; c < cols; c += 1) {
          const x = c * colW;
          const arch = mapCtx.createLinearGradient(x, 0, x + colW, 0);
          arch.addColorStop(0, 'rgba(0,0,0,0.22)');
          arch.addColorStop(0.45, 'rgba(255,255,255,0.14)');
          arch.addColorStop(1, 'rgba(0,0,0,0.22)');
          mapCtx.fillStyle = arch;
          mapCtx.fillRect(x, y, colW, rowH);

          const bArch = bumpCtx.createLinearGradient(x, 0, x + colW, 0);
          bArch.addColorStop(0, 'rgba(40,40,40,0.45)');
          bArch.addColorStop(0.5, 'rgba(240,240,240,0.35)');
          bArch.addColorStop(1, 'rgba(40,40,40,0.45)');
          bumpCtx.fillStyle = bArch;
          bumpCtx.fillRect(x, y, colW, rowH);
        }
      }
    }
  }

  return {
    map: finalizeTexture(mapCanvas, { repeatX: 4, repeatY: 3, maxAnisotropy, color: true }),
    bumpMap: finalizeTexture(bumpCanvas, { repeatX: 4, repeatY: 3, maxAnisotropy, color: false }),
    bumpScale: roofStyle === 'Flat Modern' ? 0.03 : 0.12,
    roughness: roofStyle === 'Flat Modern' ? 0.78 : 0.64,
    metalness: roofStyle === 'Flat Modern' ? 0.08 : 0.14,
  };
}

export function createStoneTextureSet(maxAnisotropy = 1) {
  const size = 256;
  const { canvas: mapCanvas, ctx: mapCtx } = createCanvas(size);
  const { canvas: bumpCanvas, ctx: bumpCtx } = createCanvas(size);

  if (mapCtx && bumpCtx) {
    mapCtx.fillStyle = '#78716C';
    mapCtx.fillRect(0, 0, size, size);
    bumpCtx.fillStyle = '#A8A8A8';
    bumpCtx.fillRect(0, 0, size, size);

    const rows = 4;
    const rowH = size / rows;
    for (let r = 0; r < rows; r += 1) {
      const y = r * rowH;
      const cols = 3;
      const colW = size / cols;
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const x = c * colW + offset;
        const delta = ((r * 5 + c * 11) % 5) * 6;
        const base = 112 + delta;
        mapCtx.fillStyle = `rgb(${base + 6}, ${base + 2}, ${base - 4})`;
        mapCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
        bumpCtx.fillStyle = `rgb(${165 + delta}, ${165 + delta}, ${165 + delta})`;
        bumpCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
      mapCtx.fillStyle = '#57534E';
      mapCtx.fillRect(0, y, size, 2);
      bumpCtx.fillStyle = '#4A4A4A';
      bumpCtx.fillRect(0, y, size, 3);
    }

    for (let i = 0; i < 1600; i += 1) {
      const px = (i * 83) % size;
      const py = (i * 127) % size;
      mapCtx.fillStyle = i % 2 === 0 ? 'rgba(41,37,36,0.22)' : 'rgba(231,229,228,0.16)';
      mapCtx.fillRect(px, py, 2, 2);
    }
  }

  return {
    map: finalizeTexture(mapCanvas, { repeatX: 6, repeatY: 1, maxAnisotropy, color: true }),
    bumpMap: finalizeTexture(bumpCanvas, { repeatX: 6, repeatY: 1, maxAnisotropy, color: false }),
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.04,
  };
}

export function createLawnTextureSet(maxAnisotropy = 1) {
  const size = 256;
  const { canvas, ctx } = createCanvas(size);
  if (ctx) {
    ctx.fillStyle = '#73825C';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 5000; i += 1) {
      const px = (i * 59 + (i % 11) * 13) % size;
      const py = (i * 97 + (i % 7) * 17) % size;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(90, 108, 68, 0.45)'
          : i % 2 === 0
            ? 'rgba(134, 150, 104, 0.35)'
            : 'rgba(104, 120, 78, 0.35)';
      ctx.fillRect(px, py, 2, 3);
    }
  }
  return {
    map: finalizeTexture(canvas, { repeatX: 8, repeatY: 8, maxAnisotropy, color: true }),
    roughness: 0.94,
    metalness: 0.0,
  };
}

export function createFloorTextureSet(id, maxAnisotropy = 1) {
  const size = 512;
  const { canvas, ctx } = createCanvas(size);
  const { canvas: bumpCanvas, ctx: bumpCtx } = createCanvas(size);
  const { canvas: roughCanvas, ctx: roughCtx } = createCanvas(size);

  if (!ctx || !bumpCtx || !roughCtx) {
    return {
      map: new THREE.CanvasTexture(canvas),
      bumpMap: new THREE.CanvasTexture(bumpCanvas),
      roughnessMap: new THREE.CanvasTexture(roughCanvas),
      roughness: 0.5,
      metalness: 0.05,
      bumpScale: 0.02,
    };
  }

  if (id === 'wood') {
    ctx.fillStyle = '#7C5338';
    ctx.fillRect(0, 0, size, size);
    bumpCtx.fillStyle = '#C8C8C8';
    bumpCtx.fillRect(0, 0, size, size);
    roughCtx.fillStyle = '#9C9C9C';
    roughCtx.fillRect(0, 0, size, size);

    const plankRows = 8;
    const plankH = size / plankRows;

    for (let r = 0; r < plankRows; r += 1) {
      const offset = (r % 2) * (size * 0.35);
      const planks = 2;
      const plankW = size / planks;
      for (let c = -1; c <= planks; c += 1) {
        const x = c * plankW + offset;
        const y = r * plankH;
        const shade = ((r * 7 + c * 13) % 5) - 2;
        const baseR = 122 + shade * 6;
        const baseG = 82 + shade * 4;
        const baseB = 54 + shade * 3;
        ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
        ctx.fillRect(x, y, plankW - 2, plankH - 2);

        const rTone = 148 + shade * 6;
        roughCtx.fillStyle = `rgb(${rTone}, ${rTone}, ${rTone})`;
        roughCtx.fillRect(x, y, plankW - 2, plankH - 2);

        ctx.strokeStyle = 'rgba(54, 30, 16, 0.24)';
        ctx.lineWidth = 1;
        bumpCtx.strokeStyle = 'rgba(130, 130, 130, 0.45)';
        bumpCtx.lineWidth = 1;
        for (let g = 0; g < 6; g += 1) {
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

          bumpCtx.beginPath();
          bumpCtx.moveTo(x + 2, gy);
          bumpCtx.lineTo(x + plankW - 4, gy);
          bumpCtx.stroke();
        }
      }

      ctx.fillStyle = '#4A2D1A';
      ctx.fillRect(0, (r + 1) * plankH - 2, size, 2);
      bumpCtx.fillStyle = '#383838';
      bumpCtx.fillRect(0, (r + 1) * plankH - 2, size, 2);
      roughCtx.fillStyle = '#EAEAEA';
      roughCtx.fillRect(0, (r + 1) * plankH - 2, size, 2);
    }

    return {
      map: finalizeTexture(canvas, { repeatX: 4, repeatY: 3, maxAnisotropy, color: true }),
      bumpMap: finalizeTexture(bumpCanvas, { repeatX: 4, repeatY: 3, maxAnisotropy, color: false }),
      roughnessMap: finalizeTexture(roughCanvas, { repeatX: 4, repeatY: 3, maxAnisotropy, color: false }),
      roughness: 0.62,
      metalness: 0.04,
      bumpScale: 0.03,
    };
  }

  if (id === 'tile') {
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 0, size, size);
    bumpCtx.fillStyle = '#DEDEDE';
    bumpCtx.fillRect(0, 0, size, size);
    roughCtx.fillStyle = '#3E3E3E';
    roughCtx.fillRect(0, 0, size, size);

    const grid = 4;
    const cell = size / grid;
    for (let r = 0; r < grid; r += 1) {
      for (let c = 0; c < grid; c += 1) {
        const delta = ((r + c * 2) % 3) * 4;
        const v = 222 + delta;
        ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v - 6})`;
        ctx.fillRect(c * cell + 3, r * cell + 3, cell - 6, cell - 6);
      }
    }

    for (let i = 0; i < 900; i += 1) {
      const px = (i * 73) % size;
      const py = (i * 137) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(168,162,158,0.18)' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(px, py, 2, 2);
    }

    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4;
    bumpCtx.strokeStyle = '#303030';
    bumpCtx.lineWidth = 4;
    roughCtx.strokeStyle = '#E8E8E8';
    roughCtx.lineWidth = 4;
    for (let i = 0; i <= grid; i += 1) {
      const pos = i * cell;
      [ctx, bumpCtx, roughCtx].forEach((target) => {
        target.beginPath();
        target.moveTo(pos, 0);
        target.lineTo(pos, size);
        target.stroke();
        target.beginPath();
        target.moveTo(0, pos);
        target.lineTo(size, pos);
        target.stroke();
      });
    }

    return {
      map: finalizeTexture(canvas, { repeatX: 5, repeatY: 4, maxAnisotropy, color: true }),
      bumpMap: finalizeTexture(bumpCanvas, { repeatX: 5, repeatY: 4, maxAnisotropy, color: false }),
      roughnessMap: finalizeTexture(roughCanvas, { repeatX: 5, repeatY: 4, maxAnisotropy, color: false }),
      roughness: 0.24,
      metalness: 0.08,
      bumpScale: 0.035,
    };
  }

  ctx.fillStyle = '#3B424C';
  ctx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = '#C0C0C0';
  bumpCtx.fillRect(0, 0, size, size);
  roughCtx.fillStyle = '#686868';
  roughCtx.fillRect(0, 0, size, size);

  const slab = 256;
  for (let i = 0; i < 3600; i += 1) {
    const px = (i * 97 + (i % 7) * 19) % size;
    const py = (i * 53 + (i % 11) * 23) % size;
    const r = (i % 3) + 1;
    if (i % 5 === 0) {
      ctx.fillStyle = 'rgba(168, 162, 158, 0.34)';
    } else if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(28, 25, 23, 0.45)';
    } else {
      ctx.fillStyle = 'rgba(120, 113, 108, 0.28)';
    }
    ctx.fillRect(px, py, r, r);
  }

  ctx.strokeStyle = '#1C1917';
  ctx.lineWidth = 3;
  bumpCtx.strokeStyle = '#404040';
  bumpCtx.lineWidth = 3;
  roughCtx.strokeStyle = '#D8D8D8';
  roughCtx.lineWidth = 3;
  for (let p = 0; p <= size; p += slab) {
    [ctx, bumpCtx, roughCtx].forEach((target) => {
      target.beginPath();
      target.moveTo(p, 0);
      target.lineTo(p, size);
      target.stroke();
      target.beginPath();
      target.moveTo(0, p);
      target.lineTo(size, p);
      target.stroke();
    });
  }

  return {
    map: finalizeTexture(canvas, { repeatX: 4, repeatY: 3, maxAnisotropy, color: true }),
    bumpMap: finalizeTexture(bumpCanvas, { repeatX: 4, repeatY: 3, maxAnisotropy, color: false }),
    roughnessMap: finalizeTexture(roughCanvas, { repeatX: 4, repeatY: 3, maxAnisotropy, color: false }),
    roughness: 0.36,
    metalness: 0.14,
    bumpScale: 0.025,
  };
}

export function createContactShadowTexture() {
  const size = 512;
  const { canvas, ctx } = createCanvas(size);
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.18,
      size / 2,
      size / 2,
      size * 0.49,
    );
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.62)');
    grad.addColorStop(0.58, 'rgba(15, 23, 42, 0.28)');
    grad.addColorStop(0.84, 'rgba(15, 23, 42, 0.09)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCalloutLabelTexture(text, maxAnisotropy = 1) {
  const { canvas, ctx } = createCanvas(512, 96);
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '600 30px "Spline Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#C2410C';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}
