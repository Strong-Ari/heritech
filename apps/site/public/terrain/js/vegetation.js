import * as THREE from 'three';
import { groundY, soilWeights, rand, smooth, pitD, waterAt, trackK, campK, SITE_C, vnoise, fbm, decapK } from './monde.js';

/* ═════════ herbe : touffes de brins animées par le vent ═════════ */
function tuftGeometry(rnd) {
  const p = [], uv = [], n = [], idx = [];
  const blades = 11;
  for (let b = 0; b < blades; b++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.25, h = 0.35 + rnd() * 0.7, w = 0.012 + rnd() * 0.014;
    const bend = 0.15 + rnd() * 0.35, ox = Math.cos(a) * r, oz = Math.sin(a) * r, dir = rnd() * Math.PI * 2;
    const dx = Math.cos(dir), dz = Math.sin(dir), sx = -dz, sz = dx;
    const base = p.length / 3, S = 3;
    for (let k = 0; k <= S; k++) {
      const t = k / S, ww = w * (1 - t * 0.85), y = t * h, off = bend * t * t * h;
      for (const s of [-1, 1]) {
        p.push(ox + dx * off + sx * ww * s, y, oz + dz * off + sz * ww * s);
        uv.push(s < 0 ? 0 : 1, t);
        n.push(dx * 0.3, 1, dz * 0.3);
      }
    }
    for (let k = 0; k < S; k++) { const a0 = base + k * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.normalizeNormals?.();
  return g;
}

export function makeGrass(scene, U, count) {
  const rnd = rand(42);
  const geo = tuftGeometry(rnd);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uWind = U.wind; sh.uniforms.uPlayer = U.player;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform vec3 uPlayer; varying float vT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vT = uv.y;
        vec3 ip = instanceMatrix[3].xyz;
        float ph = uTime * 1.6 + ip.x * 0.21 + ip.z * 0.17;
        float gust = 0.6 + 0.4 * sin(uTime * 0.35 + ip.x * 0.02);
        float k = uv.y * uv.y;
        transformed.x += (sin(ph) * 0.12 + sin(ph * 2.3 + position.z * 4.0) * 0.04) * k * uWind * gust;
        transformed.z += cos(ph * 0.9) * 0.08 * k * uWind * gust;
        // on écarte l'herbe en marchant dedans
        vec3 d = ip - uPlayer; float dd = length(d.xz);
        if (dd < 1.4) { vec2 pd = normalize(d.xz + 1e-4) * (1.4 - dd) * 0.45 * k; transformed.xz += pd; transformed.y -= (1.4 - dd) * 0.25 * k; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vT;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(0.05, 0.09, 0.02), vec3(0.22, 0.36, 0.07), smoothstep(0.0, 1.0, vT));
        diffuseColor.rgb *= 0.55 + 0.45 * vT;`)
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
        vec3 normal = normalize( vNormal );
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.04 * vT;`);
  };
  mat.customProgramCacheKey = () => 'herbe-v2';
  const im = new THREE.InstancedMesh(geo, mat, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), W = new Float32Array(6);
  let n = 0, tries = 0;
  while (n < count && tries++ < count * 30) {
    const x = (rnd() - 0.5) * 250, z = (rnd() - 0.5) * 250;
    const y = groundY(x, z);
    if (waterAt(x, z) > y - 0.2) continue;
    soilWeights(x, z, y, 0, W);
    let g = W[4];
    const r = Math.hypot(x - SITE_C.x, z - SITE_C.z);
    if (r > 112) g *= 0.25; // sous la forêt, sol plus nu
    if (rnd() > g * 1.1) continue;
    const big = 0.8 + rnd() * 0.8 + smooth(0.6, 1, g) * 0.5;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
    s.set(big, big * (0.8 + rnd() * 0.6), big); p.set(x, y - 0.05, z);
    m4.compose(p, q, s); im.setMatrixAt(n, m4);
    c.setHSL(0.17 + rnd() * 0.08, 0.35 + rnd() * 0.25, 0.4 + rnd() * 0.2);
    if (rnd() < 0.12) c.setHSL(0.13 + rnd() * 0.03, 0.45, 0.55); // brins secs
    im.setColorAt(n, c); n++;
  }
  im.count = n; im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false;
  scene.add(im);
  return im;
}

/* ═════════ plantes et débris photographiés (Poly Haven, CC0) ═════════ */
function plantShader(m, U, h) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uWind = U.wind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xyz;
        #endif
        float k = clamp(position.y / ${h.toFixed(3)}, 0.0, 1.0); k *= k;
        float ph = uTime * 1.5 + ip.x * 0.3 + ip.z * 0.2;
        transformed.x += sin(ph) * 0.08 * k * uWind; transformed.z += cos(ph * 0.8) * 0.05 * k * uWind;`);
  };
  m.customProgramCacheKey = () => 'plante' + h.toFixed(3);
}

/** Sépare un glTF en variantes (une par maillage), recentrées et posées sur y = 0. */
export function variantsOf(gltf) {
  const out = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3());
    g.translate(-c.x, -b.min.y, -c.z); g.computeBoundingBox(); g.computeBoundingSphere();
    out.push({ geo: g, mat: o.material, size: b.getSize(new THREE.Vector3()) });
  });
  return out;
}

export function scatterModels(scene, U, gltf, place, opts) {
  const vars = variantsOf(gltf);
  const per = vars.map(() => []);
  for (const p of place) per[p.v % vars.length].push(p);
  const meshes = [];
  vars.forEach((v, i) => {
    if (!per[i].length) return;
    const mat = v.mat.clone();
    if (opts.wind) plantShader(mat, U, Math.max(0.2, v.size.y));
    if (mat.map) mat.map.anisotropy = 4;
    if (opts.alpha) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; }
    mat.color.multiply(new THREE.Color(opts.tint ?? (opts.wind ? 0x7f9a4a : 0xffffff)));
    const im = new THREE.InstancedMesh(v.geo, mat, per[i].length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pp = new THREE.Vector3();
    per[i].forEach((p, k) => {
      const sc = (p.size ?? 1) / Math.max(v.size.x, v.size.z, v.size.y) * (opts.byHeight ? Math.max(v.size.x, v.size.z, v.size.y) / v.size.y : 1);
      q.setFromEuler(new THREE.Euler(p.tilt ?? 0, p.r, 0)); s.setScalar(sc); pp.set(p.x, p.y + (p.lift ?? 0), p.z);
      m4.compose(pp, q, s); im.setMatrixAt(k, m4);
    });
    im.castShadow = opts.shadow ?? true; im.receiveShadow = true;
    im.computeBoundingSphere();
    scene.add(im); meshes.push(im);
  });
  return meshes;
}

/** Positions pour chaque type de plante. */
export function plantPlaces(kind, count, seed) {
  const rnd = rand(seed), out = [], W = new Float32Array(6);
  let tries = 0;
  while (out.length < count && tries++ < count * 60) {
    const x = (rnd() - 0.5) * 250, z = (rnd() - 0.5) * 250, y = groundY(x, z);
    if (waterAt(x, z) > y - 0.3) continue;
    const r = Math.hypot(x - SITE_C.x, z - SITE_C.z), tr = trackK(x, z), camp = campK(x, z);
    if (tr > 0.3 || camp > 0.4) continue;
    soilWeights(x, z, y, 0, W);
    let ok = false;
    if (kind === 'herbes') ok = W[4] > 0.45 && rnd() < W[4];
    else if (kind === 'lisiere') ok = r > 84 && r < 125 && rnd() < smooth(84, 104, r);
    else if (kind === 'clairiere') ok = W[4] > 0.3 && r < 100 && rnd() < 0.5;
    else if (kind === 'fosse') ok = pitD(x, z) > 0.55 && pitD(x, z) < 2.2 && rnd() < 0.6 && W[1] + W[5] + W[0] > 0.3;
    else if (kind === 'debris') ok = r < 95 && pitD(x, z) > 0.8 && decapK(x, z) < 0.5;
    if (!ok) continue;
    out.push({ x, y, z, r: rnd() * Math.PI * 2, v: Math.floor(rnd() * 64), size: 1, rnd: rnd() });
  }
  return out;
}
