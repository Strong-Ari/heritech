import * as THREE from 'three';
import { groundY, soilWeights, farY, smooth, fbm, vnoise, waterAt, pitDepth } from './monde.js';

export const LAYERS = ['laterite', 'gravier', 'paroi', 'boue', 'herbe', 'saprolite'];
// taille d'une répétition de texture (m) et teinte de correction pour coller aux couleurs filmées
const TILE = [3.2, 2.6, 3.6, 3.4, 2.4, 2.8];
const TINT = [[1.08, 0.86, 0.74], [1.0, 0.82, 0.62], [1.06, 0.88, 0.72], [1.22, 0.92, 0.66], [0.55, 0.62, 0.4], [0.84, 0.68, 0.48]];

const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });

/** Charge les 6 couches en deux textures-tableaux : couleur+hauteur, normale+rugosité+AO. */
export async function loadSoilArrays(size, onStep) {
  const N = LAYERS.length, px = size * size;
  const alb = new Uint8Array(px * 4 * N), nrm = new Uint8Array(px * 4 * N);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const read = (img) => { ctx.clearRect(0, 0, size, size); ctx.drawImage(img, 0, 0, size, size); return ctx.getImageData(0, 0, size, size).data; };
  for (let l = 0; l < N; l++) {
    const name = LAYERS[l], b = `./assets/sol/${name}`;
    const [c, n, r, h] = await Promise.all([loadImg(`${b}_c.jpg`), loadImg(`${b}_n.jpg`), loadImg(`${b}_r.jpg`), loadImg(`${b}_h.jpg`)]);
    const C = read(c).slice(), H = read(h).slice(), Nn = read(n).slice(), R = read(r);
    const o = l * px * 4;
    for (let i = 0; i < px; i++) {
      const k = i * 4;
      alb[o + k] = C[k]; alb[o + k + 1] = C[k + 1]; alb[o + k + 2] = C[k + 2]; alb[o + k + 3] = H[k];
      nrm[o + k] = Nn[k]; nrm[o + k + 1] = Nn[k + 1]; nrm[o + k + 2] = R[k + 1]; nrm[o + k + 3] = R[k];
    }
    onStep?.(l + 1, N);
    await new Promise((r) => setTimeout(r, 0));
  }
  const mk = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, size, size, N);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true; return t;
  };
  return { alb: mk(alb, true), nrm: mk(nrm, false) };
}

/** Bruit en texture (variation à grande échelle, anti-répétition). */
export function noiseTexture() {
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    // bruit périodique : somme de sinus aléatoires sur le tore
    const u = x / S * Math.PI * 2, v = y / S * Math.PI * 2;
    let a = 0, b = 0, c = 0;
    for (let k = 1; k <= 6; k++) {
      const f = k, p = k * 1.7, q = k * 2.9;
      a += Math.sin(u * f + Math.cos(v * (7 - k)) * 0.8 + p) * Math.cos(v * f + q) / k;
      b += Math.sin(u * (7 - k) + q) * Math.sin(v * k + p * 2) / k;
      c += Math.cos(u * k * 2 + v * k + p) / (k * 1.5);
    }
    d[i] = (a * 0.35 + 0.5) * 255; d[i + 1] = (b * 0.35 + 0.5) * 255; d[i + 2] = (c * 0.35 + 0.5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/* ───────── matériau du sol : mélange de 6 couches, par hauteur, sans répétition visible ───────── */
export function soilMaterial(arrays, noiseTex, triplanar = true) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  if (triplanar) m.defines = { TRIPLANAR: '' };
  m.userData.uniforms = {
    uAlb: { value: arrays.alb }, uNrm: { value: arrays.nrm }, uNoise: { value: noiseTex },
    uTile: { value: TILE.map((t) => 1 / t) }, uTint: { value: TINT.map((c) => new THREE.Vector3(...c)) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aW0; attribute vec2 aW1; attribute float aAO; attribute float aWet; attribute vec2 aPit;
        varying vec4 vW0; varying vec2 vW1; varying float vAO; varying float vWet; varying vec2 vPit; varying vec3 vWP; varying vec3 vWN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vW0 = aW0; vW1 = aW1; vAO = aAO; vWet = aWet; vPit = aPit; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uAlb; uniform sampler2DArray uNrm; uniform sampler2D uNoise;
        uniform float uTile[6]; uniform vec3 uTint[6];
        varying vec4 vW0; varying vec2 vW1; varying float vAO; varying float vWet; varying vec2 vPit; varying vec3 vWP; varying vec3 vWN;
        vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c) * p; }
        // deux échantillons à des échelles/rotations différentes, mélangés par un bruit : la répétition disparaît
        void sampleLayer(int i, vec2 xz, float nz, out vec4 a, out vec4 n){
          float L = float(i);
          vec2 uv1 = xz * uTile[i];
          float ang = 1.7 + L;
          vec2 uv2 = rot(xz * uTile[i] * 0.43, ang) + vec2(0.37 * L, 0.71);
          vec4 a1 = texture(uAlb, vec3(uv1, L)), a2 = texture(uAlb, vec3(uv2, L));
          vec4 n1 = texture(uNrm, vec3(uv1, L)), n2 = texture(uNrm, vec3(uv2, L));
          float k = smoothstep(0.3, 0.7, nz);
          a = mix(a1, a2, k);
          n = mix(n1, n2, k);
          vec2 nn2 = rot(n2.xy * 2.0 - 1.0, -ang) * 0.5 + 0.5;
          n.xy = mix(n1.xy, nn2, k);
          a.rgb *= uTint[i];
        }`)
      .replace('#include <map_fragment>', `
        vec4 nzs = texture(uNoise, vWP.xz * 0.013);
        float nz = texture(uNoise, vWP.xz * 0.061 + nzs.xy).r;
        float W[6]; W[0]=vW0.x; W[1]=vW0.y; W[2]=vW0.z; W[3]=vW0.w; W[4]=vW1.x; W[5]=vW1.y;
        // couches horizontales dans les parois de la fosse : latérite, graviers, roche altérée claire, fond boueux
        if (vPit.y > 0.01) {
          float dep = vPit.x - vWP.y + (nzs.r - 0.5) * 0.9 + (nz - 0.5) * 0.35;
          float a = smoothstep(0.8, 1.3, dep), b = smoothstep(3.5, 4.0, dep), c = smoothstep(5.9, 6.5, dep);
          float B[6]; B[0] = 1.0 - a; B[1] = (a - b) * 0.55 + (b - c) * 0.2 + c * 0.6; B[2] = (a - b) * 0.45 + (b - c) * 0.35; B[3] = c * 0.4; B[4] = 0.0; B[5] = (b - c) * 0.45;
          for (int i = 0; i < 6; i++) W[i] = mix(W[i], B[i], vPit.y);
        }
        vec2 xz = vWP.xz;
        // parois raides : projection triplanaire (plans verticaux X et Z) pour ne pas étirer la texture
        float steep = smoothstep(0.42, 0.75, 1.0 - abs(vWN.y));
        vec2 bw = abs(vWN.xz); bw = pow(bw, vec2(4.0)); bw /= max(bw.x + bw.y, 1e-4);
        vec4 LA[6]; vec4 LN[6]; float LH[6]; float hmax = -1.0;
        for (int i = 0; i < 6; i++) {
          LH[i] = -1.0; LA[i] = vec4(0.0); LN[i] = vec4(0.5, 0.5, 1.0, 1.0);
          if (W[i] > 0.004) {
            vec4 a, n;
            sampleLayer(i, xz, nz, a, n);
            #ifdef TRIPLANAR
            if (steep > 0.001) {
              vec4 ax, nx, az, nzz;
              sampleLayer(i, vec2(vWP.z, vWP.y), nz, ax, nx);
              sampleLayer(i, vec2(vWP.x, vWP.y), nz, az, nzz);
              vec4 as = ax * bw.x + az * bw.y, ns = nx * bw.x + nzz * bw.y;
              a = mix(a, as, steep); n = mix(n, ns, steep);
            }
            #endif
            LA[i] = a; LN[i] = n;
            LH[i] = LA[i].a * 0.9 + W[i] * 1.5; hmax = max(hmax, LH[i]);
          }
        }
        // mélange par hauteur : les graviers ressortent entre les mottes, la boue remplit les creux
        vec4 sAlb = vec4(0.0), sNrm = vec4(0.0); float wsum = 0.0;
        for (int i = 0; i < 6; i++) { float f = max(0.0, LH[i] - (hmax - 0.3)); sAlb += LA[i] * f; sNrm += LN[i] * f; wsum += f; }
        sAlb /= max(wsum, 1e-4); sNrm /= max(wsum, 1e-4);
        // variations de couleur à grande échelle (taches d'humidité, d'oxydation)
        float macro = texture(uNoise, vWP.xz * 0.004).g;
        sAlb.rgb *= 0.86 + 0.28 * macro;
        sAlb.rgb = mix(sAlb.rgb, sAlb.rgb * vec3(1.05, 0.93, 0.85), smoothstep(0.55, 0.8, nzs.b) * 0.5);
        // sol mouillé près de l'eau : plus sombre et plus brillant
        float wet = vWet * smoothstep(0.25, 0.6, nz * 0.5 + vWet * 0.6);
        sAlb.rgb *= mix(1.0, 0.7, wet);
        diffuseColor.rgb *= sAlb.rgb * mix(1.0, vAO, 0.85);
      `)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(clamp(sNrm.b * 1.05, 0.55, 1.0), 0.18, wet * 0.9);`)
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 tn = vec3(sNrm.xy * 2.0 - 1.0, 0.0); tn.xy *= 1.15; tn.z = sqrt(max(0.0, 1.0 - dot(tn.xy, tn.xy)));
          vec3 N = normalize(vWN);
          vec3 T = normalize(mix(vec3(1.0, 0.0, 0.0), bw.x > bw.y ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), steep));
          T = normalize(T - N * dot(N, T)); vec3 B = cross(N, T);
          vec3 wn = normalize(T * tn.x + B * tn.y + N * tn.z);
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        }
      `)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(1.0, sNrm.a, 0.7) * vAO;`);
  };
  m.customProgramCacheKey = () => 'sol-v6';
  return m;
}

/* ───────── maillage du site (zone où l'on marche) ───────── */
export async function buildGround(size, step, onProgress) {
  const seg = Math.round(size / step), n = seg + 1, h0 = size / 2;
  const pos = new Float32Array(n * n * 3), w0 = new Float32Array(n * n * 4), w1 = new Float32Array(n * n * 2), ao = new Float32Array(n * n), wet = new Float32Array(n * n), pit = new Float32Array(n * n * 2);
  const H = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -h0 + i * step, z = -h0 + j * step, k = j * n + i;
    H[k] = groundY(x, z);
    pos[k * 3] = x; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = z;
    if (i === n - 1 && j % 60 === 0) { onProgress?.(0.45 * j / n); await new Promise((r) => setTimeout(r, 0)); }
  }
  onProgress?.(0.5);
  // occlusion : creux par rapport au voisinage (pied des tas, fond de fosse)
  const R = Math.max(2, Math.round(3.5 / step)), blur = new Float32Array(n * n), tmp = new Float32Array(n * n);
  for (let j = 0; j < n; j++) { let s = 0, c = 0; for (let i = -R; i < n + R; i++) { if (i + R < n) { s += H[j * n + i + R]; c++; } if (i - R - 1 >= 0) { s -= H[j * n + i - R - 1]; c--; } if (i >= 0 && i < n) tmp[j * n + i] = s / c; } }
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = -R; j < n + R; j++) { if (j + R < n) { s += tmp[(j + R) * n + i]; c++; } if (j - R - 1 >= 0) { s -= tmp[(j - R - 1) * n + i]; c--; } if (j >= 0 && j < n) blur[j * n + i] = s / c; } }
  const W = new Float32Array(6);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = pos[k * 3], z = pos[k * 3 + 2], y = H[k];
    const ix0 = Math.max(0, i - 1), ix1 = Math.min(n - 1, i + 1), jz0 = Math.max(0, j - 1), jz1 = Math.min(n - 1, j + 1);
    const gx = (H[j * n + ix1] - H[j * n + ix0]) / ((ix1 - ix0) * step), gz = (H[jz1 * n + i] - H[jz0 * n + i]) / ((jz1 - jz0) * step);
    const slope = 1 - 1 / Math.sqrt(1 + gx * gx + gz * gz); // 0 plat … 1 vertical
    soilWeights(x, z, y, slope * 2.2, W);
    { const pd = pitDepth(x, z); pit[k * 2] = y + pd; pit[k * 2 + 1] = smooth(0.4, 1.2, pd) * (1 - Math.min(1, W[3] * 1.5)); }
    w0[k * 4] = W[0]; w0[k * 4 + 1] = W[1]; w0[k * 4 + 2] = W[2]; w0[k * 4 + 3] = W[3]; w1[k * 2] = W[4]; w1[k * 2 + 1] = W[5];
    if (i === n - 1 && j % 60 === 0) { onProgress?.(0.5 + 0.45 * j / n); await new Promise((r) => setTimeout(r, 0)); }
    const cav = Math.max(0, blur[k] - y);
    ao[k] = 1 - Math.min(0.5, cav * 0.16);
    const wl = waterAt(x, z); wet[k] = wl > -1e8 ? 1 - smooth(0.05, 1.6, y - wl) : 0;
    if (W[3] > 0.3) wet[k] = Math.max(wet[k], (W[3] - 0.3) * 0.7);
  }
  onProgress?.(0.9);
  const idx = new Uint32Array(seg * seg * 6); let p = 0;
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aW0', new THREE.BufferAttribute(w0, 4));
  g.setAttribute('aW1', new THREE.BufferAttribute(w1, 2));
  g.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  g.setAttribute('aWet', new THREE.BufferAttribute(wet, 1));
  g.setAttribute('aPit', new THREE.BufferAttribute(pit, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return { geometry: g, heights: H, n, step, h0 };
}

/* ───────── relief lointain : collines et canopée ───────── */
export function buildFar(coreHalf, noiseTex) {
  const S = 6000, seg = 300, n = seg + 1, h0 = S / 2;
  const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3);
  const c = new THREE.Color(), dark = new THREE.Color(0x1f3318), mid = new THREE.Color(0x2f4a22), light = new THREE.Color(0x4f6a32), soil = new THREE.Color(0x6b4a33);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    // grille plus serrée près du site
    const u = -1 + 2 * i / seg, v = -1 + 2 * j / seg;
    const x = Math.sign(u) * Math.pow(Math.abs(u), 1.6) * h0, z = Math.sign(v) * Math.pow(Math.abs(v), 1.6) * h0;
    const k = j * n + i, r = Math.hypot(x, z);
    let y = farY(x, z);
    const inside = Math.abs(x) < coreHalf - 4 && Math.abs(z) < coreHalf - 4;
    if (inside) y = groundY(x, z) - 30; else if (Math.abs(x) < coreHalf + 30 && Math.abs(z) < coreHalf + 30) y = Math.min(y, groundY(Math.max(-coreHalf, Math.min(coreHalf, x)), Math.max(-coreHalf, Math.min(coreHalf, z))) - 0.3);
    // canopée lointaine : une « peau » bosselée au-dessus du sol, au-delà des arbres
    const can = smooth(430, 620, r);
    const bump = (fbm(x * 0.05, z * 0.05) * 0.7 + vnoise(x * 0.15, z * 0.15) * 0.3);
    y += can * (18 + bump * 12);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    const t = fbm(x * 0.01 + 3, z * 0.01);
    c.copy(dark).lerp(mid, bump).lerp(light, Math.max(0, t - 0.55) * 1.6);
    if (can < 0.5) c.lerp(soil, 0.0).lerp(dark, 0.4);
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  const idx = new Uint32Array(seg * seg * 6); let p = 0;
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
    const a = j * n + i, b = a + 1, cc = a + n, d = cc + 1;
    idx[p++] = a; idx[p++] = cc; idx[p++] = b; idx[p++] = b; idx[p++] = cc; idx[p++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noiseTex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; varying vec3 vFP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cn = texture(uNoise, vFP.xz * 0.02).r * 0.6 + texture(uNoise, vFP.xz * 0.11).g * 0.4;
        diffuseColor.rgb *= 0.55 + 0.75 * cn;`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = false;
  return mesh;
}

/** Hauteur du sol en texture (pour la profondeur de l'eau). */
export function heightTexture(ground) {
  const { heights, n } = ground;
  const data = new Uint16Array(n * n);
  for (let i = 0; i < n * n; i++) data[i] = THREE.DataUtils.toHalfFloat(heights[i]);
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
