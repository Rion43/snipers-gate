import * as THREE from 'three';

export interface DaytimeTextureSet {
  // Toy Room PBR textures
  parquetMap: THREE.CanvasTexture;
  parquetNormal: THREE.CanvasTexture;
  parquetRoughness: THREE.CanvasTexture;
  playmatMap: THREE.CanvasTexture;
  wallpaperMap: THREE.CanvasTexture;
  plasterNormal: THREE.CanvasTexture;
  wainscotMap: THREE.CanvasTexture;
  wainscotNormal: THREE.CanvasTexture;
  posterSpaceMap: THREE.CanvasTexture;
  posterDinoMap: THREE.CanvasTexture;
  abcBlockMap: THREE.CanvasTexture;
  rubikMap: THREE.CanvasTexture;
  cardboardMap: THREE.CanvasTexture;
  toyGateSign: THREE.CanvasTexture;

  // Kitchen Counter PBR textures
  marbleMap: THREE.CanvasTexture;
  marbleNormal: THREE.CanvasTexture;
  marbleRoughness: THREE.CanvasTexture;
  ginghamMap: THREE.CanvasTexture;
  tileMap: THREE.CanvasTexture;
  tileNormal: THREE.CanvasTexture;
  tileRoughness: THREE.CanvasTexture;
  chalkboardMap: THREE.CanvasTexture;
  cerealMap: THREE.CanvasTexture;
  milkMap: THREE.CanvasTexture;
  chocolateMap: THREE.CanvasTexture;
  cookieMap: THREE.CanvasTexture;
  kitchenGateSign: THREE.CanvasTexture;
}

let cachedDaytimeTextures: DaytimeTextureSet | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  return [canvas, ctx];
}

function finalize(
  canvas: HTMLCanvasElement,
  rx: number,
  ry: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Sobel filter converting grayscale height canvas -> true tangent-space RGB Normal Map!
function heightToNormal(srcCanvas: HTMLCanvasElement, strength = 2.0): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const src = srcCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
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
      const inv = 1 / Math.hypot(dx, dy, dz);

      const i = (y * w + x) * 4;
      dst[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  outCtx.putImageData(dstImg, 0, 0);
  return outCanvas;
}

export function getDaytimeTextures(): DaytimeTextureSet {
  if (cachedDaytimeTextures) return cachedDaytimeTextures;

  let seed = 42197;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // === 1. WARM OAK WOOD PARQUET (Albedo + Height->Normal + Satin Varnish Roughness) ===
  const [pCanvas, pCtx] = makeCanvas(512, 512);
  const [phCanvas, phCtx] = makeCanvas(512, 512);
  const [prCanvas, prCtx] = makeCanvas(512, 512);
  pCtx.fillStyle = '#c48d55';
  pCtx.fillRect(0, 0, 512, 512);
  phCtx.fillStyle = '#909090';
  phCtx.fillRect(0, 0, 512, 512);
  prCtx.fillStyle = '#5a5a5a';
  prCtx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const y = row * plankH;
      const tone = 165 + Math.floor(rand() * 44);
      pCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.71)}, ${Math.floor(tone * 0.44)})`;
      pCtx.fillRect(x + 2, y + 2, 252, plankH - 4);

      const roughV = 72 + Math.floor(rand() * 45);
      prCtx.fillStyle = `rgb(${roughV},${roughV},${roughV})`;
      prCtx.fillRect(x + 3, y + 3, 250, plankH - 6);

      // Rich organic wood grain fibers in Albedo + Height
      for (let g = 0; g < 26; g++) {
        const gy = y + 4 + rand() * (plankH - 8);
        pCtx.fillStyle = `rgba(88, 48, 18, ${0.07 + rand() * 0.1})`;
        pCtx.fillRect(x + 4, gy, 244, 1.5 + rand() * 1.5);
        phCtx.fillStyle = `rgba(110, 110, 110, 0.35)`;
        phCtx.fillRect(x + 4, gy, 244, 1.5);
      }
      // Deep beveled plank seams
      pCtx.strokeStyle = 'rgba(66, 36, 14, 0.62)';
      pCtx.lineWidth = 3;
      pCtx.strokeRect(x + 1, y + 1, 254, plankH - 2);
      phCtx.strokeStyle = '#222222';
      phCtx.lineWidth = 4;
      phCtx.strokeRect(x + 1, y + 1, 254, plankH - 2);
      prCtx.strokeStyle = '#d8d8d8';
      prCtx.lineWidth = 4;
      prCtx.strokeRect(x + 1, y + 1, 254, plankH - 2);
    }
  }

  // === 2. COLORFUL FOAM PLAYMAT (ABC / 123 with bevel tile grooves) ===
  const [pmCanvas, pmCtx] = makeCanvas(512, 512);
  const matColors = ['#dc3e3e', '#2f6fd6', '#dca61e', '#269e56'];
  const letters = ['A', 'B', 'C', '1', '2', '3', 'D', 'E', 'F', '4', '5', '6', 'G', 'H', 'I', '7'];
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const idx = gy * 4 + gx;
      pmCtx.fillStyle = matColors[(gx + gy * 2) % matColors.length];
      pmCtx.fillRect(gx * 128, gy * 128, 128, 128);
      pmCtx.strokeStyle = 'rgba(0,0,0,0.22)';
      pmCtx.lineWidth = 4;
      pmCtx.strokeRect(gx * 128 + 2, gy * 128 + 2, 124, 124);
      pmCtx.strokeStyle = 'rgba(255,255,255,0.3)';
      pmCtx.lineWidth = 3;
      pmCtx.strokeRect(gx * 128 + 7, gy * 128 + 7, 114, 114);
      pmCtx.fillStyle = '#fffdf2';
      pmCtx.font = '800 66px Inter, Arial, sans-serif';
      pmCtx.textAlign = 'center';
      pmCtx.textBaseline = 'middle';
      pmCtx.fillText(letters[idx], gx * 128 + 64, gy * 128 + 68);
    }
  }

  // === 3. NURSERY WALLPAPER + SUBTLE PLASTER MICRO-NORMAL ===
  const [wpCanvas, wpCtx] = makeCanvas(512, 512);
  const wpGrad = wpCtx.createLinearGradient(0, 0, 0, 512);
  wpGrad.addColorStop(0, '#b5dff5');
  wpGrad.addColorStop(1, '#d6eefc');
  wpCtx.fillStyle = wpGrad;
  wpCtx.fillRect(0, 0, 512, 512);
  wpCtx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  for (let x = 0; x < 512; x += 64) {
    wpCtx.fillRect(x, 0, 26, 512);
  }
  const drawCloud = (cx: number, cy: number, s: number) => {
    wpCtx.fillStyle = 'rgba(255,255,255,0.88)';
    wpCtx.beginPath();
    wpCtx.arc(cx, cy, 22 * s, 0, Math.PI * 2);
    wpCtx.arc(cx - 20 * s, cy + 6 * s, 16 * s, 0, Math.PI * 2);
    wpCtx.arc(cx + 22 * s, cy + 6 * s, 17 * s, 0, Math.PI * 2);
    wpCtx.fill();
  };
  drawCloud(110, 110, 1.15);
  drawCloud(360, 220, 1.0);
  drawCloud(180, 380, 1.25);
  wpCtx.fillStyle = '#eab308';
  [
    [60, 240],
    [260, 95],
    [430, 80],
    [420, 380],
    [85, 450],
    [310, 440],
  ].forEach(([sx, sy]) => {
    wpCtx.beginPath();
    wpCtx.arc(sx, sy, 7, 0, Math.PI * 2);
    wpCtx.fill();
  });

  // Subtle Painted Plaster Height -> Normal
  const [plhCanvas, plhCtx] = makeCanvas(256, 256);
  plhCtx.fillStyle = '#808080';
  plhCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 114 + Math.floor(rand() * 28);
    plhCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    plhCtx.fillRect(rand() * 256, rand() * 256, 4, 4);
  }

  // === 4. CLASSIC WOOD WAINSCOTING / BEADBOARD WALL PANELING ===
  const [wsCanvas, wsCtx] = makeCanvas(256, 256);
  const [wshCanvas, wshCtx] = makeCanvas(256, 256);
  wsCtx.fillStyle = '#e7dfd4';
  wsCtx.fillRect(0, 0, 256, 256);
  wshCtx.fillStyle = '#909090';
  wshCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    wsCtx.fillStyle = 'rgba(0,0,0,0.12)';
    wsCtx.fillRect(x, 0, 3, 256);
    wsCtx.fillStyle = 'rgba(255,255,255,0.45)';
    wsCtx.fillRect(x + 3, 0, 2, 256);
    wshCtx.fillStyle = '#303030';
    wshCtx.fillRect(x, 0, 4, 256);
  }
  // Top chair-rail shadow
  const wsGrad = wsCtx.createLinearGradient(0, 0, 0, 32);
  wsGrad.addColorStop(0, 'rgba(0,0,0,0.2)');
  wsGrad.addColorStop(1, 'rgba(0,0,0,0)');
  wsCtx.fillStyle = wsGrad;
  wsCtx.fillRect(0, 0, 256, 32);

  // === 5. FRAMED BEDROOM WALL POSTERS (Space & Dino) ===
  const [psCanvas, psCtx] = makeCanvas(256, 320);
  psCtx.fillStyle = '#1e293b';
  psCtx.fillRect(0, 0, 256, 320);
  psCtx.fillStyle = '#facc15';
  psCtx.beginPath();
  psCtx.arc(178, 86, 32, 0, Math.PI * 2);
  psCtx.fill();
  psCtx.fillStyle = '#38bdf8';
  psCtx.beginPath();
  psCtx.arc(96, 175, 44, 0, Math.PI * 2);
  psCtx.fill();
  psCtx.strokeStyle = '#f97316';
  psCtx.lineWidth = 8;
  psCtx.beginPath();
  psCtx.ellipse(96, 175, 72, 18, -0.35, 0, Math.PI * 2);
  psCtx.stroke();
  psCtx.fillStyle = '#f8fafc';
  psCtx.font = '800 26px Inter, sans-serif';
  psCtx.textAlign = 'center';
  psCtx.fillText('EXPLORE SPACE', 128, 282);

  const [pdCanvas, pdCtx] = makeCanvas(256, 320);
  pdCtx.fillStyle = '#fef3c7';
  pdCtx.fillRect(0, 0, 256, 320);
  pdCtx.fillStyle = '#16a34a';
  pdCtx.beginPath();
  pdCtx.arc(128, 150, 68, 0, Math.PI * 2);
  pdCtx.fill();
  pdCtx.fillStyle = '#facc15';
  pdCtx.beginPath();
  pdCtx.arc(128, 150, 38, 0, Math.PI * 2);
  pdCtx.fill();
  pdCtx.fillStyle = '#1e293b';
  pdCtx.font = '800 28px Inter, sans-serif';
  pdCtx.textAlign = 'center';
  pdCtx.fillText('TOY PLANET', 128, 278);

  // === 6. GIANT ABC WOODEN BLOCK, RUBIK CUBE, CARDBOARD, TOY GATE ===
  const [abcCanvas, abcCtx] = makeCanvas(256, 256);
  abcCtx.fillStyle = '#ecc98d';
  abcCtx.fillRect(0, 0, 256, 256);
  abcCtx.strokeStyle = '#dc2626';
  abcCtx.lineWidth = 24;
  abcCtx.strokeRect(12, 12, 232, 232);
  abcCtx.fillStyle = '#2563eb';
  abcCtx.font = '900 132px Inter, Arial, sans-serif';
  abcCtx.textAlign = 'center';
  abcCtx.textBaseline = 'middle';
  abcCtx.fillText('A', 128, 136);

  const [rkCanvas, rkCtx] = makeCanvas(256, 256);
  rkCtx.fillStyle = '#111827';
  rkCtx.fillRect(0, 0, 256, 256);
  const rkColors = ['#ef4444', '#facc15', '#3b82f6', '#22c55e', '#f97316', '#f8fafc', '#3b82f6', '#ef4444', '#facc15'];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      rkCtx.fillStyle = rkColors[r * 3 + c];
      rkCtx.fillRect(c * 82 + 9, r * 82 + 9, 72, 72);
    }
  }

  const [cbCanvas, cbCtx] = makeCanvas(256, 256);
  cbCtx.fillStyle = '#be8f5a';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    cbCtx.fillStyle = `rgba(110, 68, 30, ${0.06 + rand() * 0.08})`;
    cbCtx.fillRect(rand() * 256, rand() * 256, 12, 2);
  }
  cbCtx.fillStyle = '#e5cfa9';
  cbCtx.fillRect(0, 114, 256, 28);
  cbCtx.strokeStyle = '#6f4821';
  cbCtx.lineWidth = 6;
  cbCtx.strokeRect(4, 4, 248, 248);

  const [tgCanvas, tgCtx] = makeCanvas(512, 128);
  tgCtx.fillStyle = '#1e1b4b';
  tgCtx.fillRect(0, 0, 512, 128);
  tgCtx.strokeStyle = '#fde047';
  tgCtx.lineWidth = 8;
  tgCtx.strokeRect(8, 8, 496, 112);
  tgCtx.fillStyle = '#fef08a';
  tgCtx.font = '800 36px Inter, Arial, sans-serif';
  tgCtx.textAlign = 'center';
  tgCtx.textBaseline = 'middle';
  tgCtx.fillText('SAFE / OYUNCAK KALESİ', 256, 66);

  // === 7. KITCHEN MARBLE COUNTERTOP (Albedo + Veined Normal + Polished Roughness) ===
  const [mbCanvas, mbCtx] = makeCanvas(512, 512);
  const [mbhCanvas, mbhCtx] = makeCanvas(512, 512);
  const [mbrCanvas, mbrCtx] = makeCanvas(512, 512);
  mbCtx.fillStyle = '#e4e2dc';
  mbCtx.fillRect(0, 0, 512, 512);
  mbhCtx.fillStyle = '#888888';
  mbhCtx.fillRect(0, 0, 512, 512);
  mbrCtx.fillStyle = '#484848';
  mbrCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 32; i++) {
    mbCtx.strokeStyle = `rgba(110, 122, 138, ${0.18 + rand() * 0.22})`;
    mbCtx.lineWidth = 1.5 + rand() * 3.5;
    mbhCtx.strokeStyle = 'rgba(95,95,95,0.5)';
    mbhCtx.lineWidth = 2;
    mbrCtx.strokeStyle = 'rgba(130,130,130,0.45)';
    mbrCtx.lineWidth = 3;
    mbCtx.beginPath();
    mbhCtx.beginPath();
    mbrCtx.beginPath();
    let x = rand() * 512;
    let y = rand() * 512;
    mbCtx.moveTo(x, y);
    mbhCtx.moveTo(x, y);
    mbrCtx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (rand() - 0.35) * 90;
      y += (rand() - 0.35) * 90;
      mbCtx.lineTo(x, y);
      mbhCtx.lineTo(x, y);
      mbrCtx.lineTo(x, y);
    }
    mbCtx.stroke();
    mbhCtx.stroke();
    mbrCtx.stroke();
  }

  // === 8. GINGHAM PICNIC RUNNER CLOTH ===
  const [ggCanvas, ggCtx] = makeCanvas(256, 256);
  ggCtx.fillStyle = '#fdf3e7';
  ggCtx.fillRect(0, 0, 256, 256);
  ggCtx.fillStyle = 'rgba(220, 56, 56, 0.38)';
  for (let i = 0; i < 256; i += 64) {
    ggCtx.fillRect(i, 0, 32, 256);
    ggCtx.fillRect(0, i, 256, 32);
  }

  // === 9. BEVELED SUBWAY CERAMIC TILES (Albedo + Deep Grout Normal + Glossy Tile / Matte Grout Roughness) ===
  const [tlCanvas, tlCtx] = makeCanvas(512, 512);
  const [tlhCanvas, tlhCtx] = makeCanvas(512, 512);
  const [tlrCanvas, tlrCtx] = makeCanvas(512, 512);
  tlCtx.fillStyle = '#9aa5b1';
  tlCtx.fillRect(0, 0, 512, 512);
  tlhCtx.fillStyle = '#202020'; // deep recessed grout
  tlhCtx.fillRect(0, 0, 512, 512);
  tlrCtx.fillStyle = '#e0e0e0'; // matte grout
  tlrCtx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 64;
    for (let c = -1; c < 5; c++) {
      const tx = c * 128 + off + 4;
      const ty = r * 64 + 4;
      tlCtx.fillStyle = (r + c) % 3 === 0 ? '#d2ebe7' : '#eceff2';
      tlCtx.fillRect(tx, ty, 120, 56);
      tlhCtx.fillStyle = '#d8d8d8'; // raised tile face
      tlhCtx.fillRect(tx + 2, ty + 2, 116, 52);
      tlrCtx.fillStyle = '#303030'; // glossy glazed ceramic
      tlrCtx.fillRect(tx, ty, 120, 56);
    }
  }

  // === 10. KITCHEN CHALKBOARD MENU ART ===
  const [chkCanvas, chkCtx] = makeCanvas(256, 192);
  chkCtx.fillStyle = '#1e2421';
  chkCtx.fillRect(0, 0, 256, 192);
  chkCtx.strokeStyle = '#926239';
  chkCtx.lineWidth = 14;
  chkCtx.strokeRect(7, 7, 242, 178);
  chkCtx.fillStyle = '#f1f5f9';
  chkCtx.font = '700 24px Inter, sans-serif';
  chkCtx.textAlign = 'center';
  chkCtx.fillText('MORNING CAFE', 128, 56);
  chkCtx.fillStyle = '#fde68a';
  chkCtx.font = '600 17px Inter, sans-serif';
  chkCtx.fillText('COFFEE · CROISSANT', 128, 102);
  chkCtx.fillText('FRESH COOKIES', 128, 134);

  // === 11. CEREAL, MILK, CHOCOLATE, COOKIE, KITCHEN GATE ===
  const [crCanvas, crCtx] = makeCanvas(256, 384);
  crCtx.fillStyle = '#facc15';
  crCtx.fillRect(0, 0, 256, 384);
  crCtx.fillStyle = '#dc2626';
  crCtx.fillRect(0, 0, 256, 95);
  crCtx.fillStyle = '#ffffff';
  crCtx.font = '900 38px Inter, Arial, sans-serif';
  crCtx.textAlign = 'center';
  crCtx.fillText('CRUNCH!', 128, 62);
  crCtx.fillStyle = '#2563eb';
  crCtx.beginPath();
  crCtx.arc(128, 230, 74, 0, Math.PI * 2);
  crCtx.fill();
  crCtx.fillStyle = '#fef08a';
  crCtx.beginPath();
  crCtx.arc(128, 224, 52, 0, Math.PI * 2);
  crCtx.fill();

  const [mkCanvas, mkCtx] = makeCanvas(256, 384);
  mkCtx.fillStyle = '#f8fafc';
  mkCtx.fillRect(0, 0, 256, 384);
  mkCtx.fillStyle = '#0284c7';
  mkCtx.fillRect(0, 0, 256, 110);
  mkCtx.fillRect(0, 310, 256, 74);
  mkCtx.fillStyle = '#ffffff';
  mkCtx.font = '900 44px Inter, Arial, sans-serif';
  mkCtx.textAlign = 'center';
  mkCtx.fillText('FRESH', 128, 72);
  mkCtx.fillStyle = '#0369a1';
  mkCtx.font = '800 34px Inter, Arial, sans-serif';
  mkCtx.fillText('MILK', 128, 220);

  const [chCanvas, chCtx] = makeCanvas(256, 256);
  chCtx.fillStyle = '#4a2511';
  chCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      chCtx.fillStyle = '#6b381a';
      chCtx.fillRect(c * 64 + 6, r * 64 + 6, 52, 52);
      chCtx.strokeStyle = '#2f1609';
      chCtx.lineWidth = 4;
      chCtx.strokeRect(c * 64 + 4, r * 64 + 4, 56, 56);
    }
  }

  const [ckCanvas, ckCtx] = makeCanvas(256, 256);
  ckCtx.fillStyle = '#d49a58';
  ckCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    ckCtx.fillStyle = '#3f2212';
    ckCtx.beginPath();
    ckCtx.arc(rand() * 256, rand() * 256, 5 + rand() * 8, 0, Math.PI * 2);
    ckCtx.fill();
  }

  const [kgCanvas, kgCtx] = makeCanvas(512, 128);
  kgCtx.fillStyle = '#0c231c';
  kgCtx.fillRect(0, 0, 512, 128);
  kgCtx.strokeStyle = '#34d399';
  kgCtx.lineWidth = 8;
  kgCtx.strokeRect(8, 8, 496, 112);
  kgCtx.fillStyle = '#6ee7b7';
  kgCtx.font = '800 40px Inter, Arial, sans-serif';
  kgCtx.textAlign = 'center';
  kgCtx.textBaseline = 'middle';
  kgCtx.fillText('SAFE / KİLER KAPISI', 256, 66);

  cachedDaytimeTextures = {
    parquetMap: finalize(pCanvas, 5, 16, true),
    parquetNormal: finalize(heightToNormal(phCanvas, 2.2), 5, 16, false),
    parquetRoughness: finalize(prCanvas, 5, 16, false),
    playmatMap: finalize(pmCanvas, 2, 5, true),
    wallpaperMap: finalize(wpCanvas, 8, 2, true),
    plasterNormal: finalize(heightToNormal(plhCanvas, 0.9), 12, 4, false),
    wainscotMap: finalize(wsCanvas, 22, 1, true),
    wainscotNormal: finalize(heightToNormal(wshCanvas, 2.4), 22, 1, false),
    posterSpaceMap: finalize(psCanvas, 1, 1, true),
    posterDinoMap: finalize(pdCanvas, 1, 1, true),
    abcBlockMap: finalize(abcCanvas, 1, 1, true),
    rubikMap: finalize(rkCanvas, 1, 1, true),
    cardboardMap: finalize(cbCanvas, 1, 1, true),
    toyGateSign: finalize(tgCanvas, 1, 1, true),

    marbleMap: finalize(mbCanvas, 5, 16, true),
    marbleNormal: finalize(heightToNormal(mbhCanvas, 1.2), 5, 16, false),
    marbleRoughness: finalize(mbrCanvas, 5, 16, false),
    ginghamMap: finalize(ggCanvas, 2, 10, true),
    tileMap: finalize(tlCanvas, 10, 3, true),
    tileNormal: finalize(heightToNormal(tlhCanvas, 2.6), 10, 3, false),
    tileRoughness: finalize(tlrCanvas, 10, 3, false),
    chalkboardMap: finalize(chkCanvas, 1, 1, true),
    cerealMap: finalize(crCanvas, 1, 1, true),
    milkMap: finalize(mkCanvas, 1, 1, true),
    chocolateMap: finalize(chCanvas, 2, 1, true),
    cookieMap: finalize(ckCanvas, 1, 1, true),
    kitchenGateSign: finalize(kgCanvas, 1, 1, true),
  };

  return cachedDaytimeTextures;
}

export function disposeDaytimeTextures() {
  if (!cachedDaytimeTextures) return;
  Object.values(cachedDaytimeTextures).forEach((tex) => tex.dispose());
  cachedDaytimeTextures = null;
}
