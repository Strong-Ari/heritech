import * as THREE from 'three';
import { rand } from './monde.js';

/* ═════════ fabrication procédurale des arbres de la forêt ivoirienne ═════════
   fromager (Ceiba, émergent à contreforts), arbre de canopée, arbre élancé, arbuste,
   palmier à huile et bananier. Écorces et feuilles viennent de photos réelles. */

class Acc { // accumulateur de géométrie
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.ao = []; this.sw = []; this.i = []; }
  get count() { return this.p.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aAO', new THREE.Float32BufferAttribute(this.ao, 1));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sw, 1));
    g.setIndex(this.i);
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** Tube le long d'une polyligne : rayon variable, repères transportés, UV d'écorce en mètres. */
function tube(acc, pts, radii, sides, col, H, buttress = 0) {
  const base = acc.count;
  let T = pts[1].clone().sub(pts[0]).normalize();
  let N = Math.abs(T.y) < 0.9 ? V(0, 1, 0).cross(T).normalize() : V(1, 0, 0).cross(T).normalize();
  let vAcc = 0;
  for (let k = 0; k < pts.length; k++) {
    if (k > 0) {
      const t2 = (k < pts.length - 1 ? pts[k + 1].clone().sub(pts[k - 1]) : pts[k].clone().sub(pts[k - 1])).normalize();
      const axis = T.clone().cross(t2); const s = axis.length();
      if (s > 1e-5) N.applyAxisAngle(axis.normalize(), Math.asin(Math.min(1, s)));
      T = t2; vAcc += pts[k].distanceTo(pts[k - 1]);
    }
    const B = T.clone().cross(N).normalize();
    const r = radii[k];
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      let rr = r;
      if (buttress > 0) { // contreforts du fromager
        const h = Math.max(0, 1 - pts[k].y / (H * 0.12));
        rr *= 1 + buttress * h * h * Math.pow(Math.abs(Math.sin(a * 2.5 + 0.4)), 6) + 0.25 * h;
      }
      const dir = N.clone().multiplyScalar(Math.cos(a)).add(B.clone().multiplyScalar(Math.sin(a)));
      const p = pts[k].clone().addScaledVector(dir, rr);
      acc.p.push(p.x, p.y, p.z); acc.n.push(dir.x, dir.y, dir.z);
      acc.uv.push((s / sides) * Math.max(1, Math.round(r * 2 * Math.PI / 0.9)), vAcc / 1.4);
      acc.c.push(col.r, col.g, col.b); acc.ao.push(0.55 + 0.45 * Math.min(1, pts[k].y / (H * 0.5)));
      acc.sw.push(Math.min(1, pts[k].y / H) * 0.15);
    }
  }
  for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < sides; s++) {
    const a = base + k * (sides + 1) + s, b = a + sides + 1;
    acc.i.push(a, b, a + 1, a + 1, b, b + 1);
  }
}

/** Grappe de feuilles : 3 cartes croisées, normales « sphériques » pour un ombrage doux du houppier. */
function cluster(acc, c, size, tile, crownC, crownR, rnd, tint, H, tiles = 2) {
  const toOut = c.clone().sub(crownC); const dist = toOut.length(); toOut.normalize();
  const n0 = toOut.clone().lerp(UP, 0.35).normalize();
  const ao = 0.35 + 0.65 * Math.min(1, dist / crownR) * (0.7 + 0.3 * Math.max(0, toOut.y));
  const tx = tile % tiles, ty = Math.floor(tile / tiles), du = 1 / tiles;
  for (let q = 0; q < 3; q++) {
    const yaw = rnd() * Math.PI * 2, tilt = q === 2 ? -Math.PI / 2 + (rnd() - 0.5) * 0.6 : (rnd() - 0.5) * 0.7;
    const m = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationX(tilt));
    const s = size * (0.85 + rnd() * 0.3);
    const b = acc.count;
    const corners = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
    const flip = rnd() < 0.5;
    for (const [x, y, u, v] of corners) {
      const p = V(x * s, y * s, 0).applyMatrix4(m).add(c);
      acc.p.push(p.x, p.y, p.z); acc.n.push(n0.x, n0.y, n0.z);
      acc.uv.push((tx + (flip ? 1 - u : u)) * du, 1 - (ty + 1 - v) * du);
      acc.c.push(tint.r, tint.g, tint.b); acc.ao.push(ao); acc.sw.push(Math.min(1, c.y / H));
    }
    acc.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
}

/** Branche récursive. */
function grow(ctx, start, dir, len, rad, depth) {
  const { rnd, bark, leaves, P } = ctx;
  const segs = Math.max(2, Math.round(len / 1.8));
  const pts = [start.clone()], radii = [rad];
  const d = dir.clone();
  for (let k = 1; k <= segs; k++) {
    d.add(V((rnd() - 0.5) * 0.35, P.rise * 0.18 + (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.35)).normalize();
    if (depth > 0 && P.droop) d.y -= P.droop * 0.08 * k / segs;
    d.normalize();
    pts.push(pts[k - 1].clone().addScaledVector(d, len / segs));
    radii.push(rad * (1 - 0.65 * k / segs));
  }
  tube(bark, pts, radii, depth <= 1 ? 6 : depth === 2 ? 4 : 3, ctx.barkCol, ctx.H, depth === 0 ? P.buttress : 0);
  if (depth >= P.depth) {
    // feuilles le long de l'extrémité et au bout
    const nl = P.leavesPerTwig;
    for (let k = 0; k < nl; k++) {
      const t = 0.45 + 0.55 * (k + rnd()) / nl;
      const idx = Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)));
      const c = pts[idx].clone().add(V((rnd() - 0.5) * P.leafSpread, (rnd() - 0.2) * P.leafSpread * 0.7, (rnd() - 0.5) * P.leafSpread));
      ctx.tint.setHSL(P.hue + (rnd() - 0.5) * 0.04, P.sat * (0.85 + rnd() * 0.3), 0.5 * (0.85 + rnd() * 0.3));
      const t2 = new THREE.Color(0.86, 0.86, 0.82).lerp(ctx.tint, 0.35);
      cluster(leaves, c, P.leafSize * (0.8 + rnd() * 0.4), P.tiles[Math.floor(rnd() * P.tiles.length)], ctx.crownC, ctx.crownR, rnd, t2, ctx.H);
    }
    return;
  }
  const kids = P.kids[depth];
  for (let k = 0; k < kids; k++) {
    const t = depth === 0 ? P.branchFrom + (1 - P.branchFrom) * (k + rnd() * 0.8) / kids : 0.35 + 0.6 * (k + rnd()) / kids;
    const idx = Math.min(pts.length - 2, Math.max(1, Math.round(t * (pts.length - 1))));
    const az = (k / kids) * Math.PI * 2 + rnd() * 1.2 + depth;
    const el = P.angles[depth] + (rnd() - 0.5) * 0.35;
    const nd = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).lerp(dir, 0.25).normalize();
    grow(ctx, pts[idx], nd, len * P.lenK[depth] * (0.75 + rnd() * 0.5), radii[idx] * P.radK, depth + 1);
  }
}

const TYPES = {
  // fromager : grand, tronc clair à contreforts, couronne en parasol tout en haut
  fromager: { H: [36, 48], r: [0.85, 1.25], trunk: 0.74, depth: 2, kids: [6, 4], angles: [0.18, 0.35], lenK: [0.36, 0.5], radK: 0.42, branchFrom: 0.78, rise: 0.15, droop: 0.2, buttress: 1.4, leavesPerTwig: 7, leafSize: 3.4, leafSpread: 2.2, tiles: [1, 1, 0], hue: 0.27, sat: 0.45, bark: 0xb9b2a4, light: true },
  canopee: { H: [20, 32], r: [0.38, 0.6], trunk: 0.45, depth: 3, kids: [4, 3, 2], angles: [0.75, 0.55, 0.4], lenK: [0.42, 0.55, 0.6], radK: 0.55, branchFrom: 0.62, rise: 0.4, droop: 0.05, buttress: 0.5, leavesPerTwig: 5, leafSize: 2.7, leafSpread: 1.6, tiles: [0, 0, 1], hue: 0.28, sat: 0.5, bark: 0x7d6a58 },
  elance: { H: [16, 26], r: [0.22, 0.36], trunk: 0.62, depth: 2, kids: [5, 3], angles: [0.85, 0.5], lenK: [0.3, 0.55], radK: 0.5, branchFrom: 0.55, rise: 0.5, droop: 0.04, buttress: 0.2, leavesPerTwig: 6, leafSize: 2.3, leafSpread: 1.4, tiles: [2, 0, 2], hue: 0.25, sat: 0.55, bark: 0x9a8f80, light: true },
  arbuste: { H: [4.5, 8], r: [0.08, 0.15], trunk: 0.3, depth: 2, kids: [4, 3], angles: [0.95, 0.6], lenK: [0.55, 0.5], radK: 0.6, branchFrom: 0.3, rise: 0.55, droop: 0.0, buttress: 0, leavesPerTwig: 5, leafSize: 1.7, leafSpread: 1.0, tiles: [3, 1, 2], hue: 0.29, sat: 0.5, bark: 0x6e5d4c },
};

export function makeTree(type, seed) {
  const P = TYPES[type], rnd = rand(seed * 7919 + 13);
  const H = P.H[0] + (P.H[1] - P.H[0]) * rnd();
  const bark = new Acc(), leaves = new Acc();
  const ctx = { rnd, bark, leaves, P, H, barkCol: new THREE.Color(P.bark).offsetHSL(0, 0, (rnd() - 0.5) * 0.08), tint: new THREE.Color(), crownC: V(0, H * (P.trunk + (1 - P.trunk) * 0.55), 0), crownR: H * (type === 'fromager' ? 0.42 : 0.32) };
  const trunkLen = H * P.trunk;
  const r0 = P.r[0] + (P.r[1] - P.r[0]) * rnd();
  // tronc
  const segs = Math.round(trunkLen / 1.2), pts = [], radii = [];
  const lean = V((rnd() - 0.5) * 0.06, 1, (rnd() - 0.5) * 0.06).normalize();
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    pts.push(V(lean.x * t * trunkLen + Math.sin(t * 5 + seed) * 0.15 * t, t * trunkLen - 0.4, lean.z * t * trunkLen + Math.cos(t * 4 + seed) * 0.15 * t));
    radii.push(r0 * (1 - 0.45 * t) * (k === 0 ? 1.15 : 1));
  }
  tube(bark, pts, radii, 10, ctx.barkCol, H, P.buttress);
  const top = pts[pts.length - 1], topDir = pts[pts.length - 1].clone().sub(pts[pts.length - 2]).normalize();
  // charpentières depuis le haut du tronc
  const kids = P.kids[0];
  for (let k = 0; k < kids; k++) {
    const t = P.branchFrom + (1 - P.branchFrom) * (k + rnd() * 0.8) / kids;
    const idx = Math.min(pts.length - 1, Math.max(1, Math.round(t * (pts.length - 1))));
    const az = (k / kids) * Math.PI * 2 + rnd();
    const el = P.angles[0] + (rnd() - 0.5) * 0.3;
    const nd = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
    grow(ctx, pts[idx], nd, H * P.lenK[0] * (0.8 + rnd() * 0.4), radii[idx] * P.radK, 1);
  }
  // une flèche au sommet pour les arbres non parasol
  if (type !== 'fromager') grow(ctx, top, topDir.lerp(UP, 0.5).normalize(), H * (1 - P.trunk) * 0.8, radii[radii.length - 1] * 0.7, 1);
  const parts = [{ geo: bark.geometry(), mat: P.light ? 'barkLight' : 'bark' }, { geo: leaves.geometry(), mat: 'leaves' }];
  return { parts, H, W: ctx.crownR * 2.4 };
}

/* ───────── palmier à huile ───────── */
export function makePalm(seed) {
  const rnd = rand(seed * 131 + 7), H = 6 + rnd() * 7;
  const bark = new Acc(), fr = new Acc();
  const pts = [], radii = [], bend = (rnd() - 0.5) * 0.12;
  for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(V(Math.sin(t * 1.5) * bend * H, t * H - 0.3, 0)); radii.push(0.34 - 0.05 * t); }
  tube(bark, pts, radii, 10, new THREE.Color(0x8d7a5e), H);
  const top = pts[10];
  const n = 18 + Math.floor(rnd() * 6), col = new THREE.Color();
  for (let f = 0; f < n; f++) {
    const az = f * 2.39996 + rnd() * 0.3, el = 0.25 + rnd() * 0.75 - (f % 3) * 0.12, L = 4.2 + rnd() * 1.6, W = 1.3 + rnd() * 0.4;
    const dir = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const side = V(-Math.sin(az), 0, Math.cos(az));
    const segs = 10, b = fr.count;
    col.setHSL(0.25 + rnd() * 0.04, 0.4, 0.45).lerp(new THREE.Color(1, 1, 1), 0.5);
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, droop = t * t * 1.6 * (1.1 - el);
      const c = top.clone().addScaledVector(dir, t * L); c.y -= droop * L * 0.45;
      const w = W * Math.sin(Math.min(1, t * 1.15 + 0.05) * Math.PI) * 0.5;
      for (const [u, lift] of [[0, -0.18], [0.5, 0.12], [1, -0.18]]) {
        const p = c.clone().addScaledVector(side, (u - 0.5) * 2 * w); p.y += lift * w;
        fr.p.push(p.x, p.y, p.z); const nn = V(0, 1, 0).lerp(dir, 0.2).normalize(); fr.n.push(nn.x, nn.y, nn.z);
        fr.uv.push(u, 1 - t); fr.c.push(col.r, col.g, col.b); fr.ao.push(0.6 + 0.4 * t); fr.sw.push(0.4 + 0.6 * t);
      }
    }
    for (let k = 0; k < segs; k++) for (let s = 0; s < 2; s++) { const a = b + k * 3 + s, c2 = a + 3; fr.i.push(a, c2, a + 1, a + 1, c2, c2 + 1); }
  }
  return { parts: [{ geo: bark.geometry(), mat: 'palmTrunk' }, { geo: fr.geometry(), mat: 'palm' }], H, W: 10 };
}

/* ───────── bananier ───────── */
export function makeBanana(seed) {
  const rnd = rand(seed * 977 + 3);
  const bark = new Acc(), lv = new Acc();
  const stems = 2 + Math.floor(rnd() * 3);
  let H = 0;
  for (let s = 0; s < stems; s++) {
    const h = 2.2 + rnd() * 2.2; H = Math.max(H, h);
    const o = V((rnd() - 0.5) * 1.2, 0, (rnd() - 0.5) * 1.2);
    const pts = [o.clone().setY(-0.2), o.clone().setY(h * 0.5), o.clone().setY(h)];
    tube(bark, pts, [0.16, 0.13, 0.1], 8, new THREE.Color(0x7e8a4a), h);
    const n = 6 + Math.floor(rnd() * 3);
    for (let f = 0; f < n; f++) {
      const az = f * 2.4 + rnd(), el = 0.5 + rnd() * 0.7, L = 1.6 + rnd() * 1.0, W = 0.55 + rnd() * 0.15;
      const dir = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), side = V(-Math.sin(az), 0, Math.cos(az));
      const b = lv.count, segs = 8, top = pts[2].clone();
      for (let k = 0; k <= segs; k++) {
        const t = k / segs, c = top.clone().addScaledVector(dir, 0.3 + t * L); c.y -= t * t * L * 0.6 * (1.3 - el);
        const w = W * Math.sin(Math.min(1, 0.08 + t * 0.95) * Math.PI);
        for (const [u, lift] of [[0, -0.1], [0.5, 0.06], [1, -0.1]]) {
          const p = c.clone().addScaledVector(side, (u - 0.5) * w); p.y += lift * w;
          lv.p.push(p.x, p.y, p.z); lv.n.push(0, 1, 0); lv.uv.push(u, 1 - t); lv.c.push(1, 1, 1); lv.ao.push(0.7 + 0.3 * t); lv.sw.push(0.5 + 0.5 * t);
        }
      }
      for (let k = 0; k < segs; k++) for (let s2 = 0; s2 < 2; s2++) { const a = b + k * 3 + s2, c2 = a + 3; lv.i.push(a, c2, a + 1, a + 1, c2, c2 + 1); }
    }
  }
  return { parts: [{ geo: bark.geometry(), mat: 'bananaStem' }, { geo: lv.geometry(), mat: 'banana' }], H: H + 1.5, W: 5 };
}

/** Texture de feuille de bananier dessinée (nervures parallèles, déchirures). */
export function bananaTexture() {
  const W = 256, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#5f8a2c'); g.addColorStop(0.5, '#7fa83c'); g.addColorStop(1, '#5a8128');
  x.fillStyle = g; x.beginPath(); x.ellipse(W / 2, H / 2, W / 2 - 2, H / 2 - 2, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(40,60,20,.25)'; x.lineWidth = 1;
  for (let y = 10; y < H; y += 7) { x.beginPath(); x.moveTo(W / 2, y); x.lineTo(4, y + 26); x.moveTo(W / 2, y); x.lineTo(W - 4, y + 26); x.stroke(); }
  x.fillStyle = '#cfd59a'; x.fillRect(W / 2 - 4, 0, 8, H);
  x.globalCompositeOperation = 'destination-out';
  const r = rand(5);
  for (let i = 0; i < 26; i++) { const y = 60 + r() * (H - 120), side = r() < 0.5 ? -1 : 1; x.beginPath(); x.moveTo(W / 2 + side * 8, y); x.lineTo(W / 2 + side * W, y + 18 + r() * 10); x.lineTo(W / 2 + side * W, y + 20 + r() * 12); x.lineTo(W / 2 + side * 10, y + 2.5); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ═════════ matériaux : vent, translucidité des feuilles ═════════ */
export function foliageShader(m, U, { translucency = 0.5, flip = false } = {}) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uWind = U.wind; sh.uniforms.uSunDir = U.sunDir;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uWind; attribute float aAO; attribute float aSway; varying float vAO;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAO = aAO;
        vec2 ip = vec2(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xz;
        #endif
        float ph = uTime * 1.3 + ip.x * 0.11 + ip.y * 0.07;
        float sway = aSway * aSway * uWind;
        transformed.x += (sin(ph) * 0.6 + sin(ph * 2.7 + position.y) * 0.25) * sway * 0.35;
        transformed.z += cos(ph * 0.8 + 1.0) * sway * 0.25;
        transformed += normal * sin(uTime * 6.0 + position.x * 3.0 + position.z * 2.0) * 0.03 * aSway * uWind;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uSunDir; varying float vAO;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= vAO;`)
      .replace('#include <normal_fragment_begin>', flip ? '#include <normal_fragment_begin>' : `
        float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
        vec3 normal = normalize( vNormal );
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // lumière qui traverse les feuilles quand on regarde vers le soleil
        { vec3 vd = normalize(vViewPosition); vec3 sd = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          float tr = pow(max(dot(vd, sd), 0.0), 5.0) * ${translucency.toFixed(2)} + 0.05;
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.95, 0.7) * tr * vAO; }`);
  };
  m.customProgramCacheKey = () => 'feuillage' + translucency + flip;
  return m;
}

export async function treeMaterials(U, aniso) {
  const L = new THREE.TextureLoader();
  const tex = async (u, srgb = true, rep = true) => { const t = await L.loadAsync(u); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
  const [leafTex, barkC, barkN, bark2C, bark2N, palmTex] = await Promise.all([
    tex('./assets/vegetation/feuilles.webp', true, false), tex('./assets/ecorce/ecorce_c.jpg'), tex('./assets/ecorce/ecorce_n.jpg', false),
    tex('./assets/ecorce/ecorce_claire_c.jpg'), tex('./assets/ecorce/ecorce_claire_n.jpg', false), tex('./assets/vegetation/palme.webp', true, false),
  ]);
  const barkM = (c, n) => foliageShader(new THREE.MeshStandardMaterial({ map: c, normalMap: n, normalScale: new THREE.Vector2(1.4, 1.4), vertexColors: true, roughness: 0.95 }), U, { translucency: 0, flip: true });
  const leafM = (map, opts = {}) => foliageShader(new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.78, metalness: 0, ...opts }), U, { translucency: 0.55 });
  return {
    bark: barkM(barkC, barkN), barkLight: barkM(bark2C, bark2N), palmTrunk: barkM(barkC, barkN), bananaStem: barkM(bark2C, bark2N),
    leaves: leafM(leafTex), palm: leafM(palmTex, { alphaTest: 0.35 }), banana: leafM(bananaTexture(), { alphaTest: 0.4 }),
  };
}

/* ═════════ imposteurs : chaque arbre photographié de côté dans un atlas ═════════ */
export function bakeImpostors(renderer, variants, mats, scene, sunDir) {
  const CW = 256, CH = 512, COLS = 8, ROWS = Math.ceil(variants.length / COLS);
  const rt = new THREE.WebGLRenderTarget(CW * COLS, CH * ROWS, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const s = new THREE.Scene(); s.environment = scene.environment; s.environmentRotation.copy(scene.environmentRotation); s.environmentIntensity = scene.environmentIntensity;
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.2); s.add(sun, sun.target);
  s.add(new THREE.HemisphereLight(0xcfe3ff, 0x5a4a35, 0.5));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearAlpha(), cc = new THREE.Color(); renderer.getClearColor(cc);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x3d5230, 0); renderer.clear();
  const cells = [];
  variants.forEach((v, i) => {
    const g = new THREE.Group(); v.parts.forEach((p) => g.add(new THREE.Mesh(p.geo, mats[p.mat])));
    s.add(g);
    const box = new THREE.Box3().setFromObject(g), sz = box.getSize(V()), ctr = box.getCenter(V());
    const half = Math.max(sz.x, sz.z) * 0.5 * 1.04, hh = Math.max(sz.y * 0.5 * 1.02, half);
    cam.left = -half; cam.right = half; cam.top = hh; cam.bottom = -hh; cam.updateProjectionMatrix();
    // le bas de la cellule = le pied de l'arbre
    cam.position.set(ctr.x, box.min.y + hh, ctr.z + 100); cam.lookAt(ctr.x, box.min.y + hh, ctr.z);
    sun.position.copy(cam.position).add(V(40, 60, 20)); sun.target.position.set(ctr.x, ctr.y, ctr.z);
    const cx = i % COLS, cy = Math.floor(i / COLS);
    rt.viewport.set(cx * CW, cy * CH, CW, CH); rt.scissor.set(cx * CW, cy * CH, CW, CH); rt.scissorTest = true;
    renderer.setRenderTarget(rt);
    renderer.render(s, cam);
    s.remove(g);
    cells.push({ u0: cx / COLS, v0: cy / ROWS, du: 1 / COLS, dv: 1 / ROWS, w: half * 2, h: hh * 2, y0: box.min.y });
  });
  rt.scissorTest = false;
  renderer.setRenderTarget(prevRT); renderer.setClearColor(cc, prevClear);
  return { tex: rt.texture, cells, rt };
}

/** Panneaux face caméra pour les arbres lointains. */
export function impostorMesh(atlas, max, U) {
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1, 1, 1); quad.translate(0, 0.5, 0);
  g.index = quad.index; g.attributes.position = quad.attributes.position; g.attributes.uv = quad.attributes.uv;
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const aSize = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
  const aCell = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aPos', aPos); g.setAttribute('aSize', aSize); g.setAttribute('aCell', aCell);
  g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uAtlas: { value: null }, uTime: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } }]),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      attribute vec3 aPos; attribute vec2 aSize; attribute vec4 aCell; uniform float uTime;
      varying vec2 vUv; varying float vShade;
      void main(){
        vec3 toCam = cameraPosition - aPos; toCam.y = 0.0; toCam = normalize(toCam);
        vec3 right = vec3(toCam.z, 0.0, -toCam.x);
        float sway = sin(uTime * 0.9 + aPos.x * 0.05) * 0.01 * position.y;
        vec3 wp = aPos + right * (position.x + sway) * aSize.x + vec3(0.0, position.y * aSize.y, 0.0);
        vUv = vec2(aCell.x + uv.x * aCell.z, aCell.y + uv.y * aCell.w);
        vShade = 0.9 + 0.2 * fract(sin(dot(aPos.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform sampler2D uAtlas; uniform vec3 uTint; varying vec2 vUv; varying float vShade;
      void main(){
        vec4 c = texture2D(uAtlas, vUv);
        if (c.a < 0.5) discard;
        gl_FragColor = vec4(c.rgb * vShade * uTint, 1.0);
        #include <fog_fragment>
      }`,
  });
  m.uniforms.uAtlas.value = atlas.tex; m.uniforms.uTime = U.time;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  return { mesh, aPos, aSize, aCell, geometry: g };
}

/* ═════════ forêt : niveaux de détail selon la distance ═════════ */
export class Forest {
  constructor(scene, variants, mats, atlas, U, trees, nearDist, maxNear) {
    this.trees = trees; this.variants = variants; this.atlas = atlas; this.near = nearDist;
    this.meshes = variants.map((v) => {
      const list = v.parts.map((p) => { const im = new THREE.InstancedMesh(p.geo, mats[p.mat], maxNear); im.castShadow = true; im.receiveShadow = true; im.count = 0; im.frustumCulled = false; scene.add(im); return im; });
      for (let k = 1; k < list.length; k++) list[k].instanceMatrix = list[0].instanceMatrix;
      list[0].instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return list;
    });
    this.maxNear = maxNear;
    this.imp = impostorMesh(atlas, trees.length, U); scene.add(this.imp.mesh);
    this.last = new THREE.Vector3(1e9, 0, 0);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.sv = new THREE.Vector3(); this.pv = new THREE.Vector3();
  }
  update(cam, force = false) {
    if (!force && cam.distanceToSquared(this.last) < 9) return;
    this.last.copy(cam);
    const n2 = this.near * this.near, counts = new Array(this.variants.length).fill(0);
    const { aPos, aSize, aCell } = this.imp; let k = 0;
    for (const t of this.trees) {
      const dx = t.x - cam.x, dz = t.z - cam.z, d2 = dx * dx + dz * dz;
      if (d2 < n2 && counts[t.v] < this.maxNear) {
        const im = this.meshes[t.v][0];
        this.q.setFromAxisAngle(UP, t.r); this.sv.set(t.s, t.s * t.sy, t.s); this.pv.set(t.x, t.y, t.z);
        this.m4.compose(this.pv, this.q, this.sv); im.setMatrixAt(counts[t.v]++, this.m4);
      } else {
        const c = this.atlas.cells[t.v];
        aPos.array[k * 3] = t.x; aPos.array[k * 3 + 1] = t.y + c.y0 * t.s * t.sy; aPos.array[k * 3 + 2] = t.z;
        aSize.array[k * 2] = c.w * t.s; aSize.array[k * 2 + 1] = c.h * t.s * t.sy;
        aCell.array[k * 4] = c.u0; aCell.array[k * 4 + 1] = c.v0; aCell.array[k * 4 + 2] = c.du; aCell.array[k * 4 + 3] = c.dv;
        k++;
      }
    }
    this.meshes.forEach((list, v) => { for (const im of list) im.count = counts[v]; list[0].instanceMatrix.needsUpdate = true; });
    this.imp.geometry.instanceCount = k;
    aPos.needsUpdate = aSize.needsUpdate = aCell.needsUpdate = true;
  }
}
