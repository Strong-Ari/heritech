import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundY, rand, trackX, SUMP, WATER } from './monde.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const shadowy = (o) => { o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

/* ───────── textures dessinées ───────── */
function canvasTex(w, h, draw, srgb = true, rep = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
/** Tôle ondulée galvanisée, un peu rouillée. */
function tole(rust = 0.35) {
  const r = rand(3);
  const map = canvasTex(512, 512, (x, w, h) => {
    for (let i = 0; i < w; i++) { const s = 0.5 + 0.5 * Math.sin(i / w * Math.PI * 2 * 16); const v = 150 + s * 70; x.fillStyle = `rgb(${v},${v + 3},${v + 6})`; x.fillRect(i, 0, 1, h); }
    for (let k = 0; k < 90 * rust; k++) { const cx = r() * w, cy = r() * h, rr = 6 + r() * 40; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, `rgba(${120 + r() * 40},${60 + r() * 20},30,${0.35 + r() * 0.4})`); g.addColorStop(1, 'rgba(120,60,30,0)'); x.fillStyle = g; x.fillRect(cx - rr, cy - rr * 3, rr * 2, rr * 6); }
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 4; k++) x.fillRect(0, (k + 1) * h / 5, w, 3);
  });
  const nrm = canvasTex(512, 8, (x, w, h) => { for (let i = 0; i < w; i++) { const d = Math.cos(i / w * Math.PI * 2 * 16); x.fillStyle = `rgb(${Math.round(128 + d * 110)},128,255)`; x.fillRect(i, 0, 1, h); } }, false);
  return new THREE.MeshStandardMaterial({ map, normalMap: nrm, normalScale: new THREE.Vector2(1.6, 1.6), metalness: 0.65, roughness: 0.42, side: THREE.DoubleSide });
}
function stripes(a, b, n) { return canvasTex(256, 16, (x, w, h) => { for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * w / n, 0, w / n + 1, h); } }); }

/* ───────── matériaux communs ───────── */
const M = {};
function mats(planks) {
  if (M.wood) return M;
  M.wood = new THREE.MeshStandardMaterial({ map: planks, color: 0x9a8064, roughness: 0.92 });
  M.post = new THREE.MeshStandardMaterial({ map: planks, color: 0xc4ab8c, roughness: 0.95 });
  M.tole = tole(0.4); M.tole2 = tole(0.15);
  M.paint = new THREE.MeshPhysicalMaterial({ color: 0xf3f3ef, roughness: 0.32, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.12 });
  M.glass = new THREE.MeshStandardMaterial({ color: 0x0e1216, roughness: 0.06, metalness: 0.4 });
  M.tyre = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.92 });
  M.rim = new THREE.MeshStandardMaterial({ color: 0xb5b8bb, roughness: 0.3, metalness: 0.85 });
  M.plastic = new THREE.MeshStandardMaterial({ color: 0xece9df, roughness: 0.55, emissive: 0x111111 });
  M.cage = new THREE.MeshStandardMaterial({ color: 0xa3a8ac, roughness: 0.38, metalness: 0.85 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.7, metalness: 0.3 });
  M.yellow = new THREE.MeshStandardMaterial({ color: 0xf0b21a, roughness: 0.45, metalness: 0.2 });
  M.beige = new THREE.MeshStandardMaterial({ color: 0xe7e0cf, roughness: 0.8, metalness: 0.1 });
  M.blue = new THREE.MeshStandardMaterial({ color: 0x2d6b8f, roughness: 0.55, metalness: 0.4 });
  M.tape = new THREE.MeshStandardMaterial({ map: stripes('#d42a1e', '#f4f4f0', 24), roughness: 0.6, side: THREE.DoubleSide });
  M.orange = new THREE.MeshStandardMaterial({ color: 0xff6a13, roughness: 0.6 });
  return M;
}

/* ───────── abri en bois et tôle ───────── */
function shelter(w, d, h, slope = 0.35, mat = M.tole) {
  const g = new THREE.Group();
  const post = new THREE.CylinderGeometry(0.07, 0.09, 1, 7);
  for (const [px, pz, ph] of [[-w / 2, -d / 2, h], [w / 2, -d / 2, h], [-w / 2, d / 2, h - slope], [w / 2, d / 2, h - slope], [0, -d / 2, h], [0, d / 2, h - slope]]) {
    const m = new THREE.Mesh(post, M.post); m.scale.y = ph; m.position.set(px, ph / 2, pz); m.rotation.z = (Math.random() - 0.5) * 0.04; g.add(m);
  }
  const beam = new THREE.BoxGeometry(w + 0.3, 0.12, 0.1);
  for (const [pz, ph] of [[-d / 2, h], [d / 2, h - slope]]) { const b = new THREE.Mesh(beam, M.post); b.position.set(0, ph, pz); g.add(b); }
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.8, Math.hypot(d + 0.8, slope)), mat);
  roof.material.map.repeat.set((w + 0.8) / 2.2, 1);
  roof.rotation.x = -Math.PI / 2 + Math.atan2(slope, d); roof.position.set(0, h - slope / 2 + 0.08, 0); g.add(roof);
  return g;
}

/* ───────── cuve IBC (1000 L) en cage métallique ───────── */
function ibc() {
  const g = new THREE.Group();
  const tank = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.98, 0.92, 2, 2, 2), M.plastic); tank.position.y = 0.66; g.add(tank);
  const bars = [];
  for (let i = 0; i <= 4; i++) { const x = -0.58 + i * 0.29; for (const z of [-0.48, 0.48]) { const b = new THREE.BoxGeometry(0.025, 1.04, 0.025); b.translate(x, 0.66, z); bars.push(b); } }
  for (let i = 0; i <= 4; i++) { const z = -0.48 + i * 0.24; for (const x of [-0.58, 0.58]) { const b = new THREE.BoxGeometry(0.025, 1.04, 0.025); b.translate(x, 0.66, z); bars.push(b); } }
  for (let j = 0; j <= 3; j++) { const y = 0.16 + j * 0.34; for (const z of [-0.48, 0.48]) { const b = new THREE.BoxGeometry(1.18, 0.025, 0.025); b.translate(0, y, z); bars.push(b); } for (const x of [-0.58, 0.58]) { const b = new THREE.BoxGeometry(0.025, 0.025, 0.98); b.translate(x, y, 0); bars.push(b); } }
  g.add(new THREE.Mesh(mergeGeometries(bars), M.cage));
  const pal = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 1.0), M.dark); pal.position.y = 0.075; g.add(pal);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16), M.dark); cap.position.y = 1.18; g.add(cap);
  return g;
}

/* ───────── pick-up double cabine blanc ───────── */
function pickup() {
  const g = new THREE.Group();
  const prof = [[0, 0.52], [0, 1.12], [1.62, 1.12], [1.7, 1.18], [1.82, 1.83], [3.18, 1.85], [3.78, 1.27], [4.95, 1.12], [5.3, 0.98], [5.32, 0.55], [4.6, 0.48], [4.35, 0.75], [3.75, 0.75], [3.5, 0.48], [1.55, 0.48], [1.3, 0.75], [0.7, 0.75], [0.45, 0.5]];
  const sh = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x, y)));
  const body = new THREE.ExtrudeGeometry(sh, { depth: 1.72, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 4 });
  body.translate(-2.66, 0, -0.86);
  g.add(new THREE.Mesh(body, M.paint));
  const gl = new THREE.Shape([[1.86, 1.2], [1.95, 1.76], [3.12, 1.78], [3.66, 1.28]].map(([x, y]) => new THREE.Vector2(x, y)));
  const glass = new THREE.ExtrudeGeometry(gl, { depth: 1.86, bevelEnabled: false }); glass.translate(-2.66, 0, -0.93);
  g.add(new THREE.Mesh(glass, M.glass));
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 1.62), M.dark); bed.position.set(-1.86, 0.72, 0); g.add(bed);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.25, 1.3), M.dark); grille.position.set(2.66, 0.86, 0); g.add(grille);
  for (const [x, z] of [[-1.67, 0.82], [-1.67, -0.82], [1.38, 0.82], [1.38, -0.82]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.27, 24), M.tyre); t.rotation.x = Math.PI / 2; t.position.set(x, 0.39, z); g.add(t);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12), M.rim); r.rotation.x = Math.PI / 2; r.position.set(x, 0.39, z); g.add(r);
  }
  for (const z of [0.62, -0.62]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x666666, roughness: 0.1 })); l.position.set(2.67, 1.02, z); g.add(l); }
  return g;
}

/* ───────── conteneur-bureau ───────── */
function container(color = 0xe7e0cf) {
  const g = new THREE.Group();
  const m = M.beige.clone(); m.color.set(color);
  const box = new THREE.Mesh(new THREE.BoxGeometry(6.06, 2.59, 2.44), m); box.position.y = 1.3 + 0.15; g.add(box);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.2), M.tole2); roof.rotation.x = -Math.PI / 2 + 0.06; roof.position.y = 2.95; g.add(roof);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.0), M.dark); door.position.set(-1.6, 1.15, 1.23); g.add(door);
  for (const x of [0.4, 1.9]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), M.glass); w.position.set(x, 1.7, 1.23); g.add(w); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.3, 2.6), M.dark); base.position.y = 0.1; g.add(base);
  return g;
}

/* ───────── groupe électrogène sous abri ───────── */
function generator() {
  const g = new THREE.Group();
  const s = shelter(3.2, 2.6, 2.4, 0.3, M.tole);
  g.add(s);
  for (const [w, x, z, ry] of [[2.6, 0, -1.3, 0], [2.6, -1.6, 0, Math.PI / 2]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.1), M.tole); p.position.set(x, 1.05, z); p.rotation.y = ry; g.add(p); }
  const gen = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.05, 0.95), M.yellow); gen.position.set(0.1, 0.62, -0.2); g.add(gen);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 0.7), M.dark); panel.position.set(0.96, 0.7, -0.2); g.add(panel);
  const sk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 1.05), M.dark); sk.position.set(0.1, 0.06, -0.2); g.add(sk);
  return g;
}

/* ───────── rubalise rouge et blanche sur piquets ───────── */
function tape(points) {
  const g = new THREE.Group();
  const pts = [], post = new THREE.CylinderGeometry(0.03, 0.035, 1.25, 6);
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i], y = groundY(x, z);
    const p = new THREE.Mesh(post, M.post); p.position.set(x, y + 0.6, z); p.rotation.z = (Math.random() - 0.5) * 0.12; g.add(p);
    if (i > 0) { const [x0, z0] = points[i - 1], y0 = groundY(x0, z0); for (let k = 1; k <= 6; k++) { const t = k / 6; pts.push(V(x0 + (x - x0) * t, y0 + (y - y0) * t + 1.0 - Math.sin(t * Math.PI) * 0.12, z0 + (z - z0) * t)); } }
    else pts.push(V(x, y + 1.0, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const N = pts.length * 3, pos = [], uv = [], idx = [];
  let len = 0, prev = curve.getPoint(0);
  for (let i = 0; i <= N; i++) {
    const p = curve.getPoint(i / N); len += p.distanceTo(prev); prev = p;
    pos.push(p.x, p.y + 0.04, p.z, p.x, p.y - 0.04, p.z); uv.push(len / 0.6, 1, len / 0.6, 0);
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
  const tm = new THREE.Mesh(tg, M.tape); tm.castShadow = true; g.add(tm);
  return g;
}

/* ───────── panneau d'entrée ───────── */
function sign() {
  const tex = canvasTex(1024, 512, (x) => {
    x.fillStyle = '#0d0d0d'; x.fillRect(0, 0, 1024, 512); x.strokeStyle = '#ffc800'; x.lineWidth = 14; x.strokeRect(14, 14, 996, 484);
    x.fillStyle = '#ffc800'; x.font = '700 76px Arial'; x.textAlign = 'center'; x.fillText('SITE D’ORPAILLAGE', 512, 170);
    x.fillStyle = '#fff'; x.font = '600 54px Arial'; x.fillText('Accès réservé · Port du casque', 512, 262);
    x.fillStyle = '#9bb7cf'; x.font = '500 42px Arial'; x.fillText('Circulation au pas · Vitesse limitée', 512, 360);
    x.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 300; i++) x.fillRect(Math.random() * 1024, Math.random() * 512, 2, 2);
  }, true, false);
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 0.06), [M.dark, M.dark, M.dark, M.dark, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), M.dark]);
  board.position.y = 3.3; g.add(board);
  for (const dx of [-2.3, 2.3]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.6, 8), M.post); p.position.set(dx, 2.3, -0.06); g.add(p); }
  return g;
}

function place(scene, o, x, z, ry = 0, lift = 0) { o.position.set(x, groundY(x, z) + lift, z); o.rotation.y = ry; scene.add(shadowy(o)); return o; }

export function buildDecor(scene, planks, models) {
  mats(planks);
  // ── camp à l'entrée (vidéo « arrivée au camp ») ──
  const shed = shelter(6, 4, 2.7, 0.35); place(scene, shed, 18, 74, -0.25);
  const ibcs = [[16.6, 73.8, 0], [17.9, 73.6, 0], [16.6, 73.8, 1.32], [19.3, 74.2, 0]];
  for (const [x, z, h] of ibcs) { const t = ibc(); t.position.set(x, groundY(18, 74) + h, z); t.rotation.y = -0.25; scene.add(shadowy(t)); }
  place(scene, generator(), -20, 84, 0.6);
  place(scene, pickup(), 30, 82, -1.9);
  place(scene, pickup(), 26.5, 89, -2.05);
  place(scene, container(0xe9e3d2), -26, 98, 0.15);
  place(scene, container(0xdbe3e6), -19, 104, 0.15);
  const long = shelter(12, 5, 3.0, 0.4, M.tole2); place(scene, long, 8, 104, 0.05);
  place(scene, sign(), -6, 106, 0.1);
  // ── rubalise au bord de la fosse, là où l'on regarde le chantier ──
  const tp = []; for (let a = -0.9; a <= 0.9; a += 0.15) tp.push([Math.sin(a) * 30, -40 + Math.cos(a) * 46]);
  scene.add(tape(tp));
  const tp2 = []; for (let a = -0.5; a <= 0.6; a += 0.18) tp2.push([-19 + Math.sin(a) * 14, 40 + Math.cos(a) * 18]);
  scene.add(tape(tp2));
  return { pickupPos: V(30, groundY(30, 82), 82) };
}

/** Modèles 3D du chantier (pompe, pelle, rampe de lavage), compressés. */
export function placeModel(scene, gltf, x, z, rotY, size, lift = 0) {
  const o = gltf.scene.clone(true);
  const b = new THREE.Box3().setFromObject(o), sz = b.getSize(V()), k = size / Math.max(sz.x, sz.y, sz.z);
  o.scale.setScalar(k); o.rotation.y = rotY; o.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(o), cn = b2.getCenter(V());
  o.position.set(x - cn.x, groundY(x, z) + lift - b2.min.y, z - cn.z);
  o.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; if (c.material) { c.material.envMapIntensity = 1; } } });
  scene.add(o); return o;
}

/** Tuyau de la motopompe jusqu'à l'eau, piquets et sacs du point de prélèvement. */
export function buildWorksite(scene, PUMP, SAMPLE) {
  const pumpY = groundY(PUMP.x, PUMP.z);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 3.2), M.wood); plat.position.set(PUMP.x, pumpY + 0.1, PUMP.z); scene.add(shadowy(plat));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), M.dark); pole.position.set(PUMP.x + 1.3, pumpY + 1.4, PUMP.z - 1.1); scene.add(shadowy(pole));
  const umb = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.6, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x1f6fb2, roughness: 0.8, side: THREE.DoubleSide })); umb.position.set(PUMP.x + 1.3, pumpY + 2.8, PUMP.z - 1.1); scene.add(shadowy(umb));
  const end = V(SUMP.x + 9, 0, SUMP.z + 4), pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, hx = PUMP.x - 1.6 + (end.x - PUMP.x + 1.6) * t, hz = PUMP.z + 0.9 + (end.z - PUMP.z) * t + Math.sin(t * 5) * 1.2; pts.push(V(hx, Math.max(groundY(hx, hz) + 0.12, WATER.pit - 0.15), hz)); }
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.55 }));
  scene.add(shadowy(hose));
  for (let i = 0; i < 3; i++) {
    const px = SAMPLE.x + 1.6 + i * 0.9, pz = SAMPLE.z - 0.8 + i * 0.3, py = groundY(px, pz);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6), M.orange); st.position.set(px, py + 0.6, pz); scene.add(shadowy(st));
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xe8d7a8, roughness: 0.25, transmission: 0, clearcoat: 0.6 })); bag.scale.set(1, 0.75, 0.8); bag.position.set(px + 0.5, py + 0.14, pz + 0.3); bag.rotation.y = i; scene.add(shadowy(bag));
  }
}
