import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  groundNormal: THREE.CanvasTexture;
  wetRoughnessMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  sandbagMap: THREE.CanvasTexture;
  metalMap: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  gunmetalMap: THREE.CanvasTexture;
  gunmetalBump: THREE.CanvasTexture;
  cliffMap: THREE.CanvasTexture;
  cliffBump: THREE.CanvasTexture;
  cliffNormal: THREE.CanvasTexture;
  shutterDoorMap: THREE.CanvasTexture;
  hazardMap: THREE.CanvasTexture;
  containerRedMap: THREE.CanvasTexture;
  containerBlueMap: THREE.CanvasTexture;
  safeGateSign: THREE.CanvasTexture;
}

let cachedTextures: ProceduralTextureSet | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

// Convert a grayscale height canvas into a true tangent-space RGB Normal Map via Sobel filter
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [outCanvas, outCtx] = makeCanvas(w, h);
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dstImg, 0, 0);
  return outCanvas;
}

function makeContainerTexture(
  baseHex: string,
  darkHex: string,
  lightHex: string,
  rand: () => number
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Corrugated steel ribs with realistic directional shading
  for (let x = 0; x < 512; x += 24) {
    const grad = ctx.createLinearGradient(x, 0, x + 24, 0);
    grad.addColorStop(0, darkHex);
    grad.addColorStop(0.24, lightHex);
    grad.addColorStop(0.55, baseHex);
    grad.addColorStop(0.82, darkHex);
    grad.addColorStop(1, darkHex);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 24, 512);
  }
  // Structural steel rails top & bottom
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillRect(0, 488, 512, 24);
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(494, 0, 18, 512);

  // Rain streaks & lower mud/rust weathering
  const grime = ctx.createLinearGradient(0, 320, 0, 512);
  grime.addColorStop(0, 'rgba(16,14,12,0)');
  grime.addColorStop(1, 'rgba(16,14,12,0.52)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 320, 512, 192);

  for (let i = 0; i < 80; i++) {
    const rx = rand() * 512;
    ctx.fillStyle = 'rgba(20,16,12,0.16)';
    ctx.fillRect(rx, 24, 2 + rand() * 4, 90 + rand() * 260);
  }

  // Faded industrial cargo stencil
  ctx.fillStyle = 'rgba(235, 232, 222, 0.52)';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('SEC-04', 42, 86);
  ctx.fillRect(42, 98, 92, 5);
  return canvas;
}

export function getProceduralTextures(): ProceduralTextureSet {
  if (cachedTextures) return cachedTextures;

  let seed = 80809;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Weathered Warm-Drab Detention Concrete (512x512 — matches reference walls & Jersey barriers!)
  const [cCanvas, cCtx] = makeCanvas(512, 512);
  const cGrad = cCtx.createLinearGradient(0, 0, 0, 512);
  cGrad.addColorStop(0, '#857d70');
  cGrad.addColorStop(0.55, '#6e685d');
  cGrad.addColorStop(1, '#47433c');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 18000; i++) {
    const v = 82 + Math.floor(rand() * 58);
    cCtx.fillStyle = `rgba(${v + 5},${v + 2},${v - 4},0.16)`;
    const s = rand() > 0.8 ? 4 : 2;
    cCtx.fillRect(rand() * 512, rand() * 512, s, s);
  }
  // Rainwater vertical weathering streaks
  for (let i = 0; i < 70; i++) {
    const sx = rand() * 512;
    const sw = 2 + rand() * 9;
    const sh = 70 + rand() * 320;
    const dGrad = cCtx.createLinearGradient(0, 0, 0, sh);
    dGrad.addColorStop(0, 'rgba(22,20,18,0.38)');
    dGrad.addColorStop(1, 'rgba(22,20,18,0)');
    cCtx.fillStyle = dGrad;
    cCtx.fillRect(sx, 0, sw, sh);
  }
  // Precast panel seams & chamfer highlights
  cCtx.strokeStyle = 'rgba(20,18,16,0.58)';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(2, 2, 508, 252);
  cCtx.strokeRect(2, 258, 508, 252);
  cCtx.strokeStyle = 'rgba(235,224,205,0.16)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(6, 6, 500, 244);
  cCtx.strokeRect(6, 262, 500, 244);
  [72, 256, 440].forEach((x) => {
    [128, 384].forEach((y) => {
      cCtx.fillStyle = 'rgba(20,18,16,0.62)';
      cCtx.beginPath();
      cCtx.arc(x, y, 5, 0, Math.PI * 2);
      cCtx.fill();
    });
  });

  const [cbCanvas, cbCtx] = makeCanvas(512, 512);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const v = 86 + Math.floor(rand() * 82);
    cbCtx.fillStyle = `rgb(${v},${v},${v})`;
    cbCtx.fillRect(rand() * 512, rand() * 512, 3, 3);
  }
  cbCtx.strokeStyle = '#262626';
  cbCtx.lineWidth = 5;
  cbCtx.strokeRect(2, 2, 508, 252);
  cbCtx.strokeRect(2, 258, 508, 252);

  // 2. High-Detail Wet Rain-Slick Courtyard Concrete Slabs (1024x1024 — readable mid-grey wet concrete!)
  const [gCanvas, gCtx] = makeCanvas(1024, 1024);
  gCtx.fillStyle = '#757d86';
  gCtx.fillRect(0, 0, 1024, 1024);

  // Concrete slab tonal variation
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const shade = 114 + Math.floor(rand() * 24);
      gCtx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
      gCtx.fillRect(gx * 256 + 2, gy * 256 + 2, 252, 252);
    }
  }
  // Fine aggregate asphalt/concrete grain
  for (let i = 0; i < 65000; i++) {
    const v = 86 + Math.floor(rand() * 64);
    gCtx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.26)`;
    const s = rand() > 0.85 ? 3 : 2;
    gCtx.fillRect(rand() * 1024, rand() * 1024, s, s);
  }
  // Expansion joint seams (crisp dark wet grooves!)
  gCtx.strokeStyle = 'rgba(26,30,36,0.72)';
  gCtx.lineWidth = 4;
  for (let i = 0; i <= 1024; i += 256) {
    gCtx.beginPath();
    gCtx.moveTo(i, 0);
    gCtx.lineTo(i, 1024);
    gCtx.stroke();
    gCtx.beginPath();
    gCtx.moveTo(0, i);
    gCtx.lineTo(1024, i);
    gCtx.stroke();
  }
  // Subtle cracks & tire/boot stains
  gCtx.strokeStyle = 'rgba(18,20,24,0.48)';
  gCtx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    gCtx.beginPath();
    let x = rand() * 1024;
    let y = rand() * 1024;
    gCtx.moveTo(x, y);
    for (let j = 0; j < 7; j++) {
      x += (rand() - 0.5) * 65;
      y += (rand() - 0.5) * 65;
      gCtx.lineTo(x, y);
    }
    gCtx.stroke();
  }

  // 2a. Smooth Wet Asphalt Micro-Relief Height Map (soft blurred blotches -> ZERO white sparkle fireflies!)
  const [gbCanvas, gbCtx] = makeCanvas(512, 512);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    const v = 108 + Math.floor(rand() * 40);
    gbCtx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    const r = 4 + rand() * 14;
    gbCtx.beginPath();
    gbCtx.arc(rand() * 512, rand() * 512, r, 0, Math.PI * 2);
    gbCtx.fill();
  }
  gbCtx.strokeStyle = '#383838';
  gbCtx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    gbCtx.beginPath();
    gbCtx.moveTo(i, 0);
    gbCtx.lineTo(i, 512);
    gbCtx.stroke();
    gbCtx.beginPath();
    gbCtx.moveTo(0, i);
    gbCtx.lineTo(512, i);
    gbCtx.stroke();
  }

  // 2b. Organic Rain Puddle Roughness Map (1024x1024: black = mirror-glossy water puddle, mid-gray = wet concrete)
  const [wrCanvas, wrCtx] = makeCanvas(1024, 1024);
  wrCtx.fillStyle = 'rgb(155,155,155)';
  wrCtx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 24000; i++) {
    const v = 115 + Math.floor(rand() * 70);
    wrCtx.fillStyle = `rgba(${v},${v},${v},0.3)`;
    wrCtx.fillRect(rand() * 1024, rand() * 1024, 6, 6);
  }
  // Large connected mirror-wet puddles across the yard
  for (let i = 0; i < 34; i++) {
    const px = rand() * 1024;
    const py = rand() * 1024;
    const rx = 70 + rand() * 185;
    const ry = rx * (0.55 + rand() * 0.45);
    const rot = rand() * Math.PI;
    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        const cx = px + ox;
        const cy = py + oy;
        if (cx + rx < 0 || cx - rx > 1024 || cy + rx < 0 || cy - rx > 1024) continue;
        const pGrad = wrCtx.createRadialGradient(cx, cy, rx * 0.15, cx, cy, rx);
        pGrad.addColorStop(0, 'rgba(10,10,10,0.96)');
        pGrad.addColorStop(0.62, 'rgba(22,22,22,0.82)');
        pGrad.addColorStop(0.88, 'rgba(95,95,95,0.35)');
        pGrad.addColorStop(1, 'rgba(155,155,155,0)');
        wrCtx.fillStyle = pGrad;
        wrCtx.beginPath();
        wrCtx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
        wrCtx.fill();
      }
    }
  }

  // 3. Prison Fortress Outer Concrete Walls (512x512 warm-drab poured concrete with vertical form panels)
  const [clCanvas, clCtx] = makeCanvas(512, 512);
  const clGrad = clCtx.createLinearGradient(0, 0, 0, 512);
  clGrad.addColorStop(0, '#6a655c');
  clGrad.addColorStop(0.55, '#5b564e');
  clGrad.addColorStop(1, '#393733');
  clCtx.fillStyle = clGrad;
  clCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const v = 64 + Math.floor(rand() * 44);
    clCtx.fillStyle = `rgba(${v + 4},${v + 2},${v - 2},0.2)`;
    clCtx.fillRect(rand() * 512, rand() * 512, 3, 3);
  }
  clCtx.strokeStyle = 'rgba(20,19,18,0.62)';
  clCtx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    clCtx.beginPath();
    clCtx.moveTo(x, 0);
    clCtx.lineTo(x, 512);
    clCtx.stroke();
  }
  for (let y = 0; y <= 512; y += 170) {
    clCtx.beginPath();
    clCtx.moveTo(0, y);
    clCtx.lineTo(512, y);
    clCtx.stroke();
  }
  for (let i = 0; i < 85; i++) {
    const sx = rand() * 512;
    const sw = 3 + rand() * 12;
    const sh = 90 + rand() * 360;
    const stGrad = clCtx.createLinearGradient(0, 0, 0, sh);
    stGrad.addColorStop(0, 'rgba(18,17,15,0.44)');
    stGrad.addColorStop(1, 'rgba(18,17,15,0)');
    clCtx.fillStyle = stGrad;
    clCtx.fillRect(sx, 0, sw, sh);
  }

  const [clbCanvas, clbCtx] = makeCanvas(512, 512);
  clbCtx.fillStyle = '#808080';
  clbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10000; i++) {
    const v = 85 + Math.floor(rand() * 82);
    clbCtx.fillStyle = `rgb(${v},${v},${v})`;
    clbCtx.fillRect(rand() * 512, rand() * 512, 3, 3);
  }
  clbCtx.strokeStyle = '#252525';
  clbCtx.lineWidth = 5;
  for (let x = 0; x <= 512; x += 128) {
    clbCtx.beginPath();
    clbCtx.moveTo(x, 0);
    clbCtx.lineTo(x, 512);
    clbCtx.stroke();
  }

  // 4. Industrial Steel Roll-Up Detention Bay Shutter Door (256x256)
  const [shCanvas, shCtx] = makeCanvas(256, 256);
  shCtx.fillStyle = '#383d42';
  shCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    const g = shCtx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, '#22262a');
    g.addColorStop(0.3, '#4b5259');
    g.addColorStop(0.8, '#30353a');
    g.addColorStop(1, '#1a1d20');
    shCtx.fillStyle = g;
    shCtx.fillRect(0, y, 256, 16);
  }

  // 5. Damp Wooden Crate (512x512)
  const [wCanvas, wCtx] = makeCanvas(512, 512);
  wCtx.fillStyle = '#6c4d32';
  wCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    wCtx.fillStyle = y % 128 === 0 ? '#745336' : '#61442b';
    wCtx.fillRect(0, y, 512, 60);
    wCtx.fillStyle = '#2f1f12';
    wCtx.fillRect(0, y + 60, 512, 4);
  }
  wCtx.strokeStyle = '#48311e';
  wCtx.lineWidth = 40;
  wCtx.strokeRect(20, 20, 472, 472);

  const [wbCanvas, wbCtx] = makeCanvas(512, 512);
  wbCtx.fillStyle = '#888888';
  wbCtx.fillRect(0, 0, 512, 512);
  wbCtx.strokeStyle = '#2a2a2a';
  wbCtx.lineWidth = 5;
  for (let y = 64; y < 512; y += 64) {
    wbCtx.beginPath();
    wbCtx.moveTo(0, y);
    wbCtx.lineTo(512, y);
    wbCtx.stroke();
  }

  // 6. Damp Sandbag Burlap (256x256)
  const [sCanvas, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#7c6e58';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.fillStyle = 'rgba(42,36,26,0.26)';
  for (let y = 0; y < 256; y += 4) {
    for (let x = y % 8 === 0 ? 0 : 2; x < 256; x += 4) {
      sCtx.fillRect(x, y, 2, 2);
    }
  }

  // 7. Wet Industrial Steel & Brushed Gunmetal (512x512)
  const [mCanvas, mCtx] = makeCanvas(512, 512);
  mCtx.fillStyle = '#363c42';
  mCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    const v = 42 + Math.floor(rand() * 38);
    mCtx.fillStyle = `rgba(${v},${v + 3},${v + 6},0.42)`;
    mCtx.fillRect(rand() * 512, rand() * 512, 22, 2);
  }
  mCtx.strokeStyle = 'rgba(14,17,20,0.68)';
  mCtx.lineWidth = 5;
  mCtx.strokeRect(4, 4, 504, 504);

  const [mbCanvas, mbCtx] = makeCanvas(512, 512);
  mbCtx.fillStyle = '#808080';
  mbCtx.fillRect(0, 0, 512, 512);
  mbCtx.strokeStyle = '#303030';
  mbCtx.lineWidth = 6;
  mbCtx.strokeRect(4, 4, 504, 504);

  // Brushed gunmetal specifically for upgrading AWP rifle surfaces
  const [gmCanvas, gmCtx] = makeCanvas(256, 256);
  gmCtx.fillStyle = '#25292e';
  gmCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 26 + Math.floor(rand() * 34);
    gmCtx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.45)`;
    gmCtx.fillRect(rand() * 256, rand() * 256, 28, 1);
  }
  const [gmbCanvas, gmbCtx] = makeCanvas(256, 256);
  gmbCtx.fillStyle = '#808080';
  gmbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    const v = 90 + Math.floor(rand() * 75);
    gmbCtx.fillStyle = `rgb(${v},${v},${v})`;
    gmbCtx.fillRect(rand() * 256, rand() * 256, 18, 1);
  }

  // 8. Weathered Hazard Stripes (256x256)
  const [hCanvas, hCtx] = makeCanvas(256, 256);
  hCtx.fillStyle = '#bf9224';
  hCtx.fillRect(0, 0, 256, 256);
  hCtx.fillStyle = '#1b1d1f';
  for (let i = -256; i < 512; i += 48) {
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i + 24, 0);
    hCtx.lineTo(i + 280, 256);
    hCtx.lineTo(i + 256, 256);
    hCtx.closePath();
    hCtx.fill();
  }

  // 9. Shipping Containers: Rust-Orange & Military Olive-Drab
  const crCanvas = makeContainerTexture('#914526', '#5c2a17', '#ae5a36', rand);
  const cbContCanvas = makeContainerTexture('#474f3e', '#2c3126', '#5e6852', rand);

  // 10. Clean Tactical SAFE GATE Neon Sign (512x128)
  const [sgCanvas, sgCtx] = makeCanvas(512, 128);
  sgCtx.fillStyle = '#071410';
  sgCtx.fillRect(0, 0, 512, 128);
  sgCtx.strokeStyle = '#34d399';
  sgCtx.lineWidth = 8;
  sgCtx.strokeRect(8, 8, 496, 112);
  sgCtx.fillStyle = '#6ee7b7';
  sgCtx.font = '800 62px Inter, Arial, sans-serif';
  sgCtx.textAlign = 'center';
  sgCtx.textBaseline = 'middle';
  sgCtx.fillText('SAFE GATE', 256, 66);

  const concreteNormalCanvas = heightToNormalCanvas(cbCanvas, 1.35);
  const groundNormalCanvas = heightToNormalCanvas(gbCanvas, 1.45);
  const cliffNormalCanvas = heightToNormalCanvas(clbCanvas, 1.35);

  cachedTextures = {
    concreteMap: finalizeTexture(cCanvas, 2, 1, true),
    concreteBump: finalizeTexture(cbCanvas, 2, 1, false),
    concreteNormal: finalizeTexture(concreteNormalCanvas, 2, 1, false),
    groundMap: finalizeTexture(gCanvas, 6, 12, true),
    groundBump: finalizeTexture(gbCanvas, 6, 12, false),
    groundNormal: finalizeTexture(groundNormalCanvas, 6, 12, false),
    wetRoughnessMap: finalizeTexture(wrCanvas, 5, 10, false),
    woodMap: finalizeTexture(wCanvas, 1, 1, true),
    woodBump: finalizeTexture(wbCanvas, 1, 1, false),
    sandbagMap: finalizeTexture(sCanvas, 2, 2, true),
    metalMap: finalizeTexture(mCanvas, 2, 2, true),
    metalBump: finalizeTexture(mbCanvas, 2, 2, false),
    gunmetalMap: finalizeTexture(gmCanvas, 2, 2, true),
    gunmetalBump: finalizeTexture(gmbCanvas, 2, 2, false),
    cliffMap: finalizeTexture(clCanvas, 4, 1, true),
    cliffBump: finalizeTexture(clbCanvas, 4, 1, false),
    cliffNormal: finalizeTexture(cliffNormalCanvas, 4, 1, false),
    shutterDoorMap: finalizeTexture(shCanvas, 1, 1, true),
    hazardMap: finalizeTexture(hCanvas, 3, 1, true),
    containerRedMap: finalizeTexture(crCanvas, 1, 1, true),
    containerBlueMap: finalizeTexture(cbContCanvas, 1, 1, true),
    safeGateSign: finalizeTexture(sgCanvas, 1, 1, true),
  };

  return cachedTextures;
}
