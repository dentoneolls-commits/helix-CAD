import * as THREE from 'three';
import { MaterialPresetId, RenderMode, RenderQuality, SimHeatmapMode } from '../types/cad';

export const simHeatmapUniforms = {
  uSimTime: { value: 0 },
  uSimMode: { value: 0 }, // 0=off, 1=stress, 2=thermal, 3=moment, 4=shear, 5=deflection
};

export type ProceduralTextureKind =
  | 'brushed'
  | 'wood'
  | 'bark'
  | 'foliage'
  | 'concrete'
  | 'brick'
  | 'stone'
  | 'rooftile'
  | 'slate'
  | 'stucco'
  | 'siding'
  | 'paver'
  | 'asphalt'
  | 'grass'
  | 'terrain'
  | 'solar'
  | 'water'
  | 'polymer'
  | 'carbon_fiber'
  | 'none';

export type TextureMapRole = 'color' | 'roughness' | 'normal';

export interface MaterialPresetSpec {
  id: MaterialPresetId;
  label: string;
  defaultColor: string;
  metalness: number;
  roughness: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  anisotropy?: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: string;
  transparent?: boolean;
  opacity?: number;
  ior?: number;
  transmission?: number;
  normalScale?: number;
  envMapIntensity?: number;
  textureKind?: ProceduralTextureKind;
}

export const MATERIAL_PRESETS: Record<MaterialPresetId, MaterialPresetSpec> = {
  steel: {
    id: 'steel',
    label: 'Forged Steel',
    defaultColor: '#7f8a99',
    metalness: 0.94,
    roughness: 0.24,
    clearcoat: 0.14,
    clearcoatRoughness: 0.24,
    anisotropy: 0.82,
    ior: 2.5,
    normalScale: 0.34,
    envMapIntensity: 1.35,
    textureKind: 'brushed',
  },
  aluminum: {
    id: 'aluminum',
    label: 'Brushed Aluminum',
    defaultColor: '#d8dfe8',
    metalness: 0.95,
    roughness: 0.18,
    anisotropy: 0.88,
    ior: 1.44,
    normalScale: 0.24,
    envMapIntensity: 1.35,
    textureKind: 'brushed',
  },
  titanium: {
    id: 'titanium',
    label: 'Anodized Titanium',
    defaultColor: '#a6a096',
    metalness: 0.95,
    roughness: 0.17,
    clearcoat: 0.18,
    clearcoatRoughness: 0.16,
    anisotropy: 0.86,
    ior: 2.16,
    normalScale: 0.22,
    envMapIntensity: 1.4,
    textureKind: 'brushed',
  },
  chrome: {
    id: 'chrome',
    label: 'Polished Chrome',
    defaultColor: '#eef4fb',
    metalness: 1.0,
    roughness: 0.025,
    clearcoat: 0.45,
    clearcoatRoughness: 0.02,
    ior: 2.8,
    envMapIntensity: 1.65,
    textureKind: 'none',
  },
  copper: {
    id: 'copper',
    label: 'Brushed Copper',
    defaultColor: '#d47451',
    metalness: 0.96,
    roughness: 0.19,
    anisotropy: 0.8,
    normalScale: 0.24,
    envMapIntensity: 1.35,
    textureKind: 'brushed',
  },
  glass: {
    id: 'glass',
    label: 'Architectural Tinted Glass',
    defaultColor: '#bfe3f7',
    metalness: 0.0,
    roughness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.34,
    ior: 1.5,
    transmission: 0.94,
    envMapIntensity: 1.4,
    textureKind: 'none',
  },
  wood: {
    id: 'wood',
    label: 'Natural Hardwood',
    defaultColor: '#9c6c46',
    metalness: 0.0,
    roughness: 0.52,
    clearcoat: 0.28,
    clearcoatRoughness: 0.32,
    normalScale: 0.62,
    textureKind: 'wood',
  },
  concrete: {
    id: 'concrete',
    label: 'Cast Concrete',
    defaultColor: '#8d9095',
    metalness: 0.0,
    roughness: 0.89,
    normalScale: 0.84,
    textureKind: 'concrete',
  },
  car_paint: {
    id: 'car_paint',
    label: 'Glossy Automotive Paint',
    defaultColor: '#c81e2b',
    metalness: 0.62,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    ior: 1.56,
    sheen: 0.16,
    sheenRoughness: 0.35,
    sheenColor: '#ff7a85',
    normalScale: 0.1,
    envMapIntensity: 1.45,
    textureKind: 'polymer',
  },
  carbon_fiber: {
    id: 'carbon_fiber',
    label: 'Matte Carbon Fiber',
    defaultColor: '#252930',
    metalness: 0.16,
    roughness: 0.42,
    clearcoat: 0.48,
    clearcoatRoughness: 0.24,
    normalScale: 0.88,
    envMapIntensity: 1.25,
    textureKind: 'carbon_fiber',
  },
  polymer: {
    id: 'polymer',
    label: 'ABS Polymer',
    defaultColor: '#06b6d4',
    metalness: 0.02,
    roughness: 0.32,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    ior: 1.54,
    normalScale: 0.16,
    textureKind: 'polymer',
  },
  brick: {
    id: 'brick',
    label: 'Terracotta Brick',
    defaultColor: '#a84b38',
    metalness: 0.0,
    roughness: 0.86,
    normalScale: 1.15,
    textureKind: 'brick',
  },
  stone: {
    id: 'stone',
    label: 'Ashlar Stone',
    defaultColor: '#948f87',
    metalness: 0.0,
    roughness: 0.84,
    normalScale: 1.0,
    textureKind: 'stone',
  },
  rooftile: {
    id: 'rooftile',
    label: 'Clay Roof Tile',
    defaultColor: '#b55239',
    metalness: 0.02,
    roughness: 0.46,
    clearcoat: 0.26,
    clearcoatRoughness: 0.32,
    normalScale: 1.2,
    textureKind: 'rooftile',
  },
  slate: {
    id: 'slate',
    label: 'Charcoal Slate',
    defaultColor: '#3f4652',
    metalness: 0.04,
    roughness: 0.54,
    normalScale: 0.95,
    textureKind: 'slate',
  },
  stucco: {
    id: 'stucco',
    label: 'Exterior Stucco',
    defaultColor: '#dfd7c8',
    metalness: 0.0,
    roughness: 0.92,
    normalScale: 0.78,
    textureKind: 'stucco',
  },
  siding: {
    id: 'siding',
    label: 'Clapboard Siding',
    defaultColor: '#d8e0e9',
    metalness: 0.0,
    roughness: 0.52,
    clearcoat: 0.2,
    clearcoatRoughness: 0.38,
    normalScale: 0.9,
    textureKind: 'siding',
  },
  paver: {
    id: 'paver',
    label: 'Cobble Paver',
    defaultColor: '#847b73',
    metalness: 0.0,
    roughness: 0.84,
    normalScale: 1.05,
    textureKind: 'paver',
  },
  asphalt: {
    id: 'asphalt',
    label: 'Driveway Asphalt',
    defaultColor: '#2c2d31',
    metalness: 0.0,
    roughness: 0.91,
    normalScale: 0.85,
    textureKind: 'asphalt',
  },
  grass: {
    id: 'grass',
    label: 'Lawn Grass Turf',
    defaultColor: '#487f39',
    metalness: 0.0,
    roughness: 0.86,
    sheen: 0.42,
    sheenRoughness: 0.78,
    sheenColor: '#84c96b',
    normalScale: 0.9,
    textureKind: 'grass',
  },
  water: {
    id: 'water',
    label: 'Pool / Pond Water',
    defaultColor: '#12a5de',
    metalness: 0.02,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.333,
    transparent: true,
    opacity: 0.74,
    normalScale: 0.55,
    textureKind: 'water',
  },
};

const textureCache = new Map<string, THREE.CanvasTexture>();

export function clearMaterialTextureCache() {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}

function createRng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function seedForKind(kind: string): number {
  let h = 2166136261;
  for (let i = 0; i < kind.length; i++) {
    h ^= kind.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Fast deterministic periodic 2D hash + fBm noise (seamlessly tileable on [0, period))
function hash2(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function tileNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, freq, seed);
  const b = hash2(ix + 1, iy, freq, seed);
  const c = hash2(ix, iy + 1, freq, seed);
  const d = hash2(ix + 1, iy + 1, freq, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

function fbmTile(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += tileNoise(u, v, freq, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function clamp255(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function heightCanvasToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d');
  if (!hCtx || !oCtx) return out;

  const src = hCtx.getImageData(0, 0, w, h).data;
  const dst = oCtx.createImageData(w, h);
  const d = dst.data;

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
      const len = Math.hypot(dx, dy, dz) || 1;

      const nx = -dx / len;
      const ny = -dy / len;
      const nz = dz / len;

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }

  oCtx.putImageData(dst, 0, 0);
  return out;
}

function drawSurfaceCanvas(
  kind: Exclude<ProceduralTextureKind, 'none'>,
  role: 'color' | 'height_or_rough'
): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const isColor = role === 'color';
  const baseSeed = seedForKind(kind);
  const rand = createRng(baseSeed + (isColor ? 17 : 91));

  if (kind === 'brushed') {
    ctx.fillStyle = isColor ? '#dcdcdc' : '#707070';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const band = Math.sin(y * 0.44) * 14 + Math.cos(y * 0.14) * 10;
      const v = clamp255((isColor ? 208 : 118) + band + (rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 850; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 30 + rand() * 170;
      const v = isColor ? Math.round(182 + rand() * 64) : Math.round(70 + rand() * 100);
      ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
      ctx.fillRect(x, y, len, 1);
    }
  } else if (kind === 'wood' || kind === 'bark') {
    const isBark = kind === 'bark';
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n1 = fbmTile(u, v, isBark ? 8 : 4, 4, baseSeed);
        const n2 = fbmTile(u, v, isBark ? 24 : 16, 3, baseSeed + 503);
        const warp = (n1 - 0.5) * (isBark ? 0.55 : 0.38);
        const ring = Math.sin((u * (isBark ? 14 : 9) + warp) * Math.PI * 2) * 0.5 + 0.5;
        const pore = Math.sin((u * 90 + v * 6 + n2 * 6) * Math.PI) * 0.5 + 0.5;
        const grain = ring * 0.58 + n1 * 0.28 + pore * 0.14;

        const idx = (y * size + x) * 4;
        if (isColor) {
          if (isBark) {
            // Deep organic bark fissures + warm brown ridges + faint moss lichen tint
            const fissure = Math.pow(grain, 1.35);
            const moss = n2 > 0.64 ? (n2 - 0.64) * 90 : 0;
            data[idx] = clamp255(44 + fissure * 76 - moss * 0.25);
            data[idx + 1] = clamp255(33 + fissure * 56 + moss * 0.55);
            data[idx + 2] = clamp255(25 + fissure * 40);
          } else {
            // Natural walnut cathedral grain + pore lines
            const rich = Math.pow(grain, 1.15);
            data[idx] = clamp255(86 + rich * 94);
            data[idx + 1] = clamp255(52 + rich * 64);
            data[idx + 2] = clamp255(29 + rich * 38);
          }
        } else {
          const val = isBark ? 45 + grain * 195 : 105 + grain * 95;
          data[idx] = data[idx + 1] = data[idx + 2] = clamp255(val);
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'brick') {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const rows = 10;
    const cols = 4;
    const bh = size / rows;
    const bw = size / cols;
    const mortarPx = 5.5;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      const row = Math.floor(y / bh);
      const rowY = y - row * bh;
      const stagger = (row % 2) * (bw * 0.5);

      for (let x = 0; x < size; x++) {
        const u = x / size;
        const sx = (x + stagger) % size;
        const col = Math.floor(sx / bw);
        const colX = sx - col * bw;

        const micro = fbmTile(u, v, 16, 4, baseSeed);
        const grit = tileNoise(u, v, 64, baseSeed + 71);

        const edgeDist = Math.min(colX, bw - colX, rowY, bh - rowY);
        const bevel = Math.min(1, Math.max(0, (edgeDist - mortarPx * 0.55) / 4.5));

        const idx = (y * size + x) * 4;
        if (bevel <= 0.05) {
          // Sandy recessed mortar joint
          if (isColor) {
            const mTone = 158 + (micro - 0.5) * 34 + (grit - 0.5) * 20;
            data[idx] = clamp255(mTone + 6);
            data[idx + 1] = clamp255(mTone + 2);
            data[idx + 2] = clamp255(mTone - 8);
          } else {
            data[idx] = data[idx + 1] = data[idx + 2] = clamp255(42 + grit * 26);
          }
        } else {
          // Kiln-fired brick variation per brick ID + natural clay blotch + mortar lip AO
          const bRand = hash2(col, row, 32, baseSeed + 13);
          const bWarm = hash2(col + 7, row + 11, 32, baseSeed + 29);
          const ao = 0.78 + 0.22 * bevel;
          if (isColor) {
            const rBase = 138 + bRand * 48 + (micro - 0.5) * 34 + (grit - 0.5) * 16;
            const gBase = 58 + bWarm * 26 + (micro - 0.5) * 20 + (grit - 0.5) * 10;
            const bBase = 42 + bWarm * 18 + (micro - 0.5) * 14;
            data[idx] = clamp255(rBase * ao);
            data[idx + 1] = clamp255(gBase * ao);
            data[idx + 2] = clamp255(bBase * ao);
          } else {
            const hVal = 175 + bevel * 52 + (micro - 0.5) * 28 + (grit - 0.5) * 14;
            data[idx] = data[idx + 1] = data[idx + 2] = clamp255(hVal);
          }
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'stone' || kind === 'paver') {
    const isPaver = kind === 'paver';
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const rows = isPaver ? 6 : 5;
    const cols = isPaver ? 6 : 4;
    const bh = size / rows;
    const bw = size / cols;
    const joint = isPaver ? 4.5 : 4.0;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      const row = Math.floor(y / bh);
      const rowY = y - row * bh;
      const stagger = (row % 2) * (bw * 0.5);
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const sx = (x + stagger) % size;
        const col = Math.floor(sx / bw);
        const colX = sx - col * bw;
        const n1 = fbmTile(u, v, 10, 4, baseSeed);
        const vein = Math.abs(fbmTile(u, v, 20, 3, baseSeed + 313) - 0.5) * 2;
        const edgeDist = Math.min(colX, bw - colX, rowY, bh - rowY);
        const bevel = Math.min(1, Math.max(0, (edgeDist - joint * 0.55) / 5));

        const idx = (y * size + x) * 4;
        if (bevel <= 0.05) {
          if (isColor) {
            const m = 72 + n1 * 28;
            data[idx] = clamp255(m + 4);
            data[idx + 1] = clamp255(m + 2);
            data[idx + 2] = clamp255(m - 3);
          } else {
            data[idx] = data[idx + 1] = data[idx + 2] = 40;
          }
        } else {
          const sRand = hash2(col, row, 16, baseSeed + 5);
          const sWarm = hash2(col + 3, row + 9, 16, baseSeed + 19);
          const ao = 0.8 + 0.2 * bevel;
          if (isColor) {
            const base = (isPaver ? 105 : 122) + sRand * 42 + (n1 - 0.5) * 32 - (1 - vein) * 18;
            data[idx] = clamp255((base + (sWarm - 0.5) * 18) * ao);
            data[idx + 1] = clamp255((base + (sWarm - 0.5) * 6) * ao);
            data[idx + 2] = clamp255((base - 8 - (sWarm - 0.5) * 10) * ao);
          } else {
            const hVal = 165 + bevel * 55 + (n1 - 0.5) * 35;
            data[idx] = data[idx + 1] = data[idx + 2] = clamp255(hVal);
          }
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'rooftile') {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const cols = 10;
    const rows = 7;
    const cw = size / cols;
    const rh = size / rows;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      const row = Math.floor(y / rh);
      const ry = (y - row * rh) / rh;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const col = Math.floor(x / cw);
        const cx = (x - col * cw) / cw;
        const arch = Math.sin(cx * Math.PI);
        const n = fbmTile(u, v, 14, 3, baseSeed);
        const overlapAo = ry > 0.86 ? 0.58 : 0.85 + 0.15 * (1 - ry);
        const tileShift = (hash2(col, row, 16, baseSeed + 37) - 0.5) * 26;

        const idx = (y * size + x) * 4;
        if (isColor) {
          const light = 0.65 + 0.42 * arch;
          data[idx] = clamp255((172 + tileShift + (n - 0.5) * 26) * light * overlapAo);
          data[idx + 1] = clamp255((76 + tileShift * 0.45 + (n - 0.5) * 16) * light * overlapAo);
          data[idx + 2] = clamp255((52 + tileShift * 0.3 + (n - 0.5) * 12) * light * overlapAo);
        } else {
          const hVal = (55 + arch * 185) * (ry > 0.88 ? 0.55 : 1);
          data[idx] = data[idx + 1] = data[idx + 2] = clamp255(hVal);
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'slate') {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const rows = 8;
    const cols = 5;
    const rh = size / rows;
    const cw = size / cols;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      const row = Math.floor(y / rh);
      const ry = y - row * rh;
      const off = (row % 2) * (cw * 0.5);
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const sx = (x + off) % size;
        const col = Math.floor(sx / cw);
        const cx = sx - col * cw;
        const cleft = fbmTile(u, v, 12, 4, baseSeed);
        const idTint = hash2(col, row, 16, baseSeed + 51) * 22;
        const lap = ry > rh - 4 || cx < 2 || cx > cw - 2;
        const idx = (y * size + x) * 4;
        if (isColor) {
          const vBase = (lap ? 34 : 56 + idTint + (cleft - 0.5) * 24);
          data[idx] = clamp255(vBase);
          data[idx + 1] = clamp255(vBase + 5);
          data[idx + 2] = clamp255(vBase + 13);
        } else {
          data[idx] = data[idx + 1] = data[idx + 2] = clamp255(
            lap ? 65 : 165 + cleft * 65
          );
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'stucco' || kind === 'concrete' || kind === 'asphalt' || kind === 'polymer') {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const macro = fbmTile(u, v, 6, 4, baseSeed);
        const fine = tileNoise(u, v, 64, baseSeed + 99);
        const idx = (y * size + x) * 4;
        if (kind === 'stucco') {
          const val = 204 + (macro - 0.5) * 26 + (fine - 0.5) * 22;
          if (isColor) {
            data[idx] = clamp255(val + 12);
            data[idx + 1] = clamp255(val + 4);
            data[idx + 2] = clamp255(val - 12);
          } else {
            data[idx] = data[idx + 1] = data[idx + 2] = clamp255(150 + (fine - 0.5) * 90 + (macro - 0.5) * 40);
          }
        } else if (kind === 'asphalt') {
          const speck = fine > 0.78 ? 40 : 0;
          if (isColor) {
            const val = 32 + macro * 26 + fine * 18 + speck * 0.4;
            data[idx] = clamp255(val);
            data[idx + 1] = clamp255(val);
            data[idx + 2] = clamp255(val + 4);
          } else {
            data[idx] = data[idx + 1] = data[idx + 2] = clamp255(120 + fine * 115);
          }
        } else if (kind === 'polymer') {
          const val = 170 + (fine - 0.5) * 34;
          data[idx] = data[idx + 1] = data[idx + 2] = clamp255(isColor ? 245 : val);
        } else {
          // Architectural cast concrete
          const seam = x < 2 || y < 2 || Math.abs(y - size / 2) < 1.5 ? -22 : 0;
          const val = 132 + (macro - 0.5) * 38 + (fine - 0.5) * 20 + seam;
          if (isColor) {
            data[idx] = clamp255(val + 2);
            data[idx + 1] = clamp255(val + 3);
            data[idx + 2] = clamp255(val + 6);
          } else {
            data[idx] = data[idx + 1] = data[idx + 2] = clamp255(135 + (macro - 0.5) * 65 + (fine - 0.5) * 55 + seam);
          }
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'siding') {
    ctx.fillStyle = isColor ? '#cbd5e1' : '#c0c0c0';
    ctx.fillRect(0, 0, size, size);
    const planks = 12;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const grad = ctx.createLinearGradient(0, p * ph, 0, (p + 1) * ph);
      if (isColor) {
        grad.addColorStop(0, '#eef2f6');
        grad.addColorStop(0.84, '#d0d9e3');
        grad.addColorStop(0.94, '#94a3b8');
        grad.addColorStop(1, '#475569');
      } else {
        grad.addColorStop(0, '#e2e2e2');
        grad.addColorStop(0.86, '#969696');
        grad.addColorStop(1, '#282828');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, p * ph, size, ph);
    }
  } else if (kind === 'grass' || kind === 'foliage' || kind === 'terrain') {
    const isFoliage = kind === 'foliage';
    const isTerrain = kind === 'terrain';
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const patch = fbmTile(u, v, isTerrain ? 5 : 8, 4, baseSeed);
        const tufts = tileNoise(u, v, isFoliage ? 36 : 48, baseSeed + 173);
        const idx = (y * size + x) * 4;
        if (isColor) {
          if (isTerrain) {
            // Natural muted soil & sunlit meadow earth blend
            const g = 74 + patch * 44 + (tufts - 0.5) * 20;
            const r = 64 + patch * 34 + (1 - patch) * 16;
            const b = 46 + patch * 18;
            data[idx] = clamp255(r);
            data[idx + 1] = clamp255(g);
            data[idx + 2] = clamp255(b);
          } else if (isFoliage) {
            const g = 78 + patch * 68 + (tufts - 0.5) * 34;
            data[idx] = clamp255(g * 0.45 + patch * 10);
            data[idx + 1] = clamp255(g);
            data[idx + 2] = clamp255(g * 0.36);
          } else {
            const g = 92 + patch * 58 + (tufts - 0.5) * 36;
            data[idx] = clamp255(g * 0.54);
            data[idx + 1] = clamp255(g);
            data[idx + 2] = clamp255(g * 0.38);
          }
        } else {
          data[idx] = data[idx + 1] = data[idx + 2] = clamp255(
            80 + tufts * 145 + (patch - 0.5) * 40
          );
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Layer crisp organic blades or leaves on top
    const count = isFoliage ? 2200 : isTerrain ? 1800 : 4200;
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      if (isColor) {
        const g = Math.round((isFoliage ? 72 : isTerrain ? 68 : 88) + rand() * 75);
        ctx.fillStyle = `rgba(${Math.round(g * 0.52)},${g},${Math.round(g * 0.36)},0.55)`;
      } else {
        const hv = Math.round(90 + rand() * 155);
        ctx.fillStyle = `rgba(${hv},${hv},${hv},0.55)`;
      }
      if (isFoliage) {
        ctx.beginPath();
        ctx.ellipse(x, y, 4 + rand() * 5, 2.2 + rand() * 3, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, 1.5, 4 + rand() * 5);
      }
    }
  } else if (kind === 'solar') {
    ctx.fillStyle = isColor ? '#091428' : '#323232';
    ctx.fillRect(0, 0, size, size);
    const cols = 6;
    const rows = 10;
    const cw = size / cols;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * rh;
        if (isColor) {
          const grad = ctx.createLinearGradient(x, y, x + cw, y + rh);
          grad.addColorStop(0, '#0f2858');
          grad.addColorStop(0.5, '#1d448f');
          grad.addColorStop(1, '#0c1f46');
          ctx.fillStyle = grad;
          ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
          ctx.fillStyle = 'rgba(203,234,255,0.42)';
          ctx.fillRect(x + cw * 0.49, y + 3, 1.5, rh - 6);
          ctx.fillStyle = 'rgba(203,234,255,0.16)';
          ctx.fillRect(x + cw * 0.25, y + 3, 1, rh - 6);
          ctx.fillRect(x + cw * 0.75, y + 3, 1, rh - 6);
        } else {
          ctx.fillStyle = '#e5e5e5';
          ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
        }
      }
    }
  } else if (kind === 'water') {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      const va = v * Math.PI * 2;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const ua = u * Math.PI * 2;
        const w1 = Math.sin(ua * 4 + Math.cos(va * 3) * 0.9);
        const w2 = Math.cos(va * 5 - Math.sin(ua * 3) * 0.8);
        const w3 = Math.sin((ua + va) * 6) * 0.45;
        const n = fbmTile(u, v, 8, 3, baseSeed) - 0.5;
        const wave = (w1 + w2 + w3) * 0.16 + 0.5 + n * 0.3;
        const idx = (y * size + x) * 4;
        if (isColor) {
          data[idx] = clamp255(10 + wave * 34);
          data[idx + 1] = clamp255(142 + wave * 64);
          data[idx + 2] = clamp255(212 + wave * 36);
        } else {
          data[idx] = data[idx + 1] = data[idx + 2] = clamp255(50 + wave * 165);
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  } else if (kind === 'carbon_fiber') {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const cell = 16; // 2x2 twill carbon weave cell
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / cell);
        const cy = Math.floor(y / cell);
        const lx = (x % cell) / cell;
        const ly = (y % cell) / cell;
        const warp = ((cx + cy) % 4) < 2;
        const arch = warp ? Math.sin(lx * Math.PI) : Math.sin(ly * Math.PI);
        const strand = warp
          ? Math.sin(ly * Math.PI * 6) * 0.08
          : Math.sin(lx * Math.PI * 6) * 0.08;
        const val = 0.24 + 0.58 * arch + strand;
        const idx = (y * size + x) * 4;
        if (isColor) {
          const base = clamp255(18 + val * (warp ? 38 : 26));
          data[idx] = base;
          data[idx + 1] = clamp255(base + 2);
          data[idx + 2] = clamp255(base + 5);
        } else {
          data[idx] = data[idx + 1] = data[idx + 2] = clamp255(60 + val * 175);
        }
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  return canvas;
}

export function createProceduralTexture(
  kind: Exclude<ProceduralTextureKind, 'none'>,
  maxAnisotropy: number,
  roleOrIsColor: boolean | TextureMapRole,
  repeatX = 2,
  repeatY = 2
): THREE.CanvasTexture {
  const role: TextureMapRole =
    roleOrIsColor === true
      ? 'color'
      : roleOrIsColor === false
      ? 'roughness'
      : roleOrIsColor;

  const key = `${kind}-${role}-${repeatX}x${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  let canvas: HTMLCanvasElement;
  if (role === 'normal') {
    const heightCanvas = drawSurfaceCanvas(kind, 'height_or_rough');
    const strength =
      kind === 'brick' || kind === 'rooftile' || kind === 'paver'
        ? 3.4
        : kind === 'carbon_fiber'
        ? 2.8
        : kind === 'water'
        ? 1.7
        : kind === 'brushed' || kind === 'polymer'
        ? 0.95
        : 2.4;
    canvas = heightCanvasToNormalCanvas(heightCanvas, strength);
  } else {
    canvas = drawSurfaceCanvas(kind, role === 'color' ? 'color' : 'height_or_rough');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, maxAnisotropy || 1);
  if (role === 'color') {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function applySimHeatmapShader(
  mat: THREE.MeshPhysicalMaterial,
  simMode: SimHeatmapMode
) {
  if (simMode === 'none') return;
  mat.customProgramCacheKey = () => `helix-sim-heatmap-${simMode}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSimTime = simHeatmapUniforms.uSimTime;
    shader.uniforms.uSimMode = simHeatmapUniforms.uSimMode;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vHeatWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vHeatWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSimTime;
        uniform float uSimMode;
        varying vec3 vHeatWorldPos;
        vec3 helixHeatRamp(float t) {
          float x = clamp(t, 0.0, 1.0);
          vec3 c0 = vec3(0.08, 0.24, 0.78);
          vec3 c1 = vec3(0.02, 0.71, 0.83);
          vec3 c2 = vec3(0.16, 0.78, 0.42);
          vec3 c3 = vec3(0.96, 0.65, 0.08);
          vec3 c4 = vec3(0.95, 0.16, 0.14);
          if (x < 0.25) return mix(c0, c1, x * 4.0);
          if (x < 0.50) return mix(c1, c2, (x - 0.25) * 4.0);
          if (x < 0.75) return mix(c2, c3, (x - 0.50) * 4.0);
          return mix(c3, c4, (x - 0.75) * 4.0);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uSimMode > 0.5) {
          float phase = uSimTime * 1.4;
          float radial = length(vHeatWorldPos.xz);
          float hVal = 0.0;
          if (uSimMode < 1.5) {
            // Structural Load Stress: higher near load-bearing bases & geometric joints
            float baseLoad = exp(-max(vHeatWorldPos.y, 0.0) * 0.42);
            float jointWave = 0.5 + 0.5 * sin(vHeatWorldPos.x * 2.1 + vHeatWorldPos.z * 1.9);
            float pulse = 0.72 + 0.28 * sin(phase * 1.6 - radial * 0.8);
            hVal = clamp((baseLoad * 0.65 + jointWave * 0.35) * pulse, 0.05, 0.98);
          } else if (uSimMode < 2.5) {
            // Thermal Distribution: core heat radiating outward over time
            float coreDist = length(vHeatWorldPos - vec3(0.0, 1.1, 0.0));
            float wave = 0.5 + 0.5 * sin(uSimTime * 1.2 - coreDist * 1.15);
            float core = exp(-coreDist * 0.28);
            hVal = clamp(core * 0.78 + wave * 0.28, 0.04, 0.99);
          } else if (uSimMode < 3.5) {
            // Bending Moment (wL^2/8 peak mid-span, parabolic envelope)
            float spanNorm = clamp(abs(sin(vHeatWorldPos.x * 0.65)), 0.0, 1.0);
            float sag = 1.0 - spanNorm * spanNorm;
            float pulse = 0.88 + 0.12 * sin(phase);
            hVal = clamp(sag * 0.92 * pulse, 0.06, 0.98);
          } else if (uSimMode < 4.5) {
            // Shear Force (maximum at supports, zero at mid-span)
            float supportShear = clamp(abs(cos(vHeatWorldPos.x * 0.65)), 0.0, 1.0);
            float colShear = clamp(1.0 - abs(vHeatWorldPos.y - 1.5) * 0.2, 0.25, 1.0);
            hVal = clamp(supportShear * colShear * 0.95, 0.05, 0.98);
          } else {
            // Deflection Envelope (max vertical sag mid-span)
            float spanSag = clamp(cos(vHeatWorldPos.x * 0.52) * cos(vHeatWorldPos.z * 0.52), 0.0, 1.0);
            hVal = clamp(spanSag * 0.94, 0.05, 0.98);
          }
          vec3 heatCol = helixHeatRamp(hVal);
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.2, heatCol, 0.86);
        }`
      );
  };
}

export function buildCadMaterial(
  presetId: MaterialPresetId,
  colorHex: string,
  renderMode: RenderMode,
  isSelected: boolean,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  renderQuality: RenderQuality = 'ultra',
  simHeatmapMode: SimHeatmapMode = 'none'
): THREE.Material {
  const spec = MATERIAL_PRESETS[presetId] ?? MATERIAL_PRESETS.steel;
  const baseColor = new THREE.Color(colorHex || spec.defaultColor);

  if (renderMode === 'wireframe') {
    return new THREE.MeshBasicMaterial({
      color: isSelected ? 0x22d3ee : baseColor,
      wireframe: true,
    });
  }

  if (renderMode === 'xray') {
    return new THREE.MeshPhysicalMaterial({
      color: isSelected ? 0x22d3ee : baseColor,
      metalness: 0.1,
      roughness: 0.3,
      transparent: true,
      opacity: isSelected ? 0.42 : 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  const isPbr = renderMode === 'pbr';
  const isDraft = renderQuality === 'draft';
  const baseEnv = spec.envMapIntensity ?? (isPbr ? 1.25 : 1.0);
  const params: THREE.MeshPhysicalMaterialParameters = {
    color: baseColor,
    metalness: spec.metalness,
    roughness: spec.roughness,
    emissive: isSelected ? new THREE.Color(0x083344) : new THREE.Color(0x000000),
    emissiveIntensity: isSelected ? 0.5 : 0,
    envMapIntensity: isDraft ? baseEnv * 0.78 : isPbr ? baseEnv : 1.0,
  };

  if (spec.clearcoat && !isDraft) {
    params.clearcoat = spec.clearcoat;
    params.clearcoatRoughness = spec.clearcoatRoughness ?? 0.1;
  }

  if (spec.ior) {
    params.ior = spec.ior;
  }

  if (spec.sheen && !isDraft) {
    params.sheen = spec.sheen;
    params.sheenRoughness = spec.sheenRoughness ?? 0.8;
    if (spec.sheenColor) {
      params.sheenColor = new THREE.Color(spec.sheenColor);
    }
  }

  if (spec.anisotropy && !isSoftwareGl && !isDraft) {
    params.anisotropy = spec.anisotropy;
  }

  if (spec.id === 'glass') {
    if (!isSoftwareGl && !isDraft && spec.transmission) {
      params.transmission = spec.transmission;
      params.thickness = 0.72;
      params.attenuationColor = baseColor.clone().lerp(new THREE.Color(0xffffff), 0.35);
      params.attenuationDistance = 3.2;
      params.ior = spec.ior ?? 1.5;
      params.transparent = true;
      params.opacity = 1;
    } else {
      params.transparent = true;
      params.opacity = spec.opacity ?? 0.36;
      params.depthWrite = false;
    }
  } else if (spec.id === 'water') {
    if (!isSoftwareGl && !isDraft && isPbr) {
      params.transmission = 0.72;
      params.thickness = 1.2;
      params.attenuationColor = new THREE.Color(0x0284c7);
      params.attenuationDistance = 2.2;
      params.transparent = true;
      params.opacity = 0.94;
    } else {
      params.transparent = true;
      params.opacity = spec.opacity ?? 0.76;
    }
  }

  if (spec.textureKind && spec.textureKind !== 'none' && (!isDraft || simHeatmapMode === 'none')) {
    const k = spec.textureKind;
    if (k === 'brushed') {
      params.roughnessMap = createProceduralTexture(k, maxAnisotropy, 'roughness', 2, 2);
      params.normalMap = createProceduralTexture(k, maxAnisotropy, 'normal', 2, 2);
    } else if (k === 'polymer') {
      params.normalMap = createProceduralTexture(k, maxAnisotropy, 'normal', 3, 3);
    } else if (k === 'carbon_fiber') {
      params.map = createProceduralTexture(k, maxAnisotropy, 'color', 4, 4);
      params.normalMap = createProceduralTexture(k, maxAnisotropy, 'normal', 4, 4);
      params.roughnessMap = createProceduralTexture(k, maxAnisotropy, 'roughness', 4, 4);
    } else if (k === 'water') {
      params.normalMap = createProceduralTexture(k, maxAnisotropy, 'normal', 3, 3);
      params.map = createProceduralTexture(k, maxAnisotropy, 'color', 3, 3);
    } else {
      params.map = createProceduralTexture(k, maxAnisotropy, 'color', 2, 2);
      params.normalMap = createProceduralTexture(k, maxAnisotropy, 'normal', 2, 2);
      params.roughnessMap = createProceduralTexture(k, maxAnisotropy, 'roughness', 2, 2);
      if (!colorHex || colorHex.toLowerCase() === spec.defaultColor.toLowerCase()) {
        params.color = new THREE.Color(0xffffff);
      }
    }

    if (params.normalMap && spec.normalScale) {
      const s = isPbr ? spec.normalScale : spec.normalScale * 0.75;
      params.normalScale = new THREE.Vector2(s, s);
    }
  }

  const mat = new THREE.MeshPhysicalMaterial(params);
  if (simHeatmapMode !== 'none') {
    applySimHeatmapShader(mat, simHeatmapMode);
  }
  return mat;
}
