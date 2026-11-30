import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { groundY, pitD, WATER, PONDS, SITE_C, CAMP, campK, trackK, trackX, fbm, vnoise, smooth, rand, farY, waterAt, SUMP, decapK } from './monde.js';
import { loadSoilArrays, noiseTexture, soilMaterial, buildGround, buildFar, heightTexture } from './sol.js';
import { makeSky, HAZE } from './ciel.js';
import { makeWaters } from './eau.js';
import { makeTree, makePalm, makeBanana, treeMaterials, bakeImpostors, Forest } from './arbres.js';
import { makeGrass, scatterModels, plantPlaces } from './vegetation.js';
import { buildDecor, placeModel, buildWorksite } from './decor.js';
import { Guide, STEPS } from './guide.js';

/* ═════════ qualité ═════════ */
const QUAL = {
  haute: { pr: 1.5, shadow: 4096, range: 70, grass: 22000, near: 68, maxNear: 90, msaa: 4, bloom: true, step: 0.5, tex: 1024, plants: 1 },
  moyenne: { pr: 1.0, shadow: 2048, range: 58, grass: 12000, near: 55, maxNear: 70, msaa: 2, bloom: true, step: 0.62, tex: 1024, plants: 0.65 },
  basse: { pr: 0.8, shadow: 1024, range: 45, grass: 6000, near: 45, maxNear: 60, msaa: 0, bloom: false, step: 0.85, tex: 512, plants: 0.35 },
};
const params = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer:coarse)').matches;
let qName = params.get('q') || localStorage.getItem('heritech-q') || (coarse ? 'moyenne' : 'haute');
if (!QUAL[qName]) qName = 'moyenne';
const Q = QUAL[qName];

const $ = (id) => document.getElementById(id);
const msg = (t, p) => { $('loadmsg').textContent = t; if (p != null) $('bar').style.width = Math.round(p * 100) + '%'; };
const tick = () => new Promise((r) => setTimeout(r, 0));

/* ═════════ moteur de rendu ═════════ */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(HAZE.clone(), 0.00105);
const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 12000);

const rtOpts = { type: THREE.HalfFloatType, samples: Q.msaa };
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, rtOpts));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.55, 0.92);
if (Q.bloom) composer.addPass(bloom);
// étalonnage : un peu de contraste et de chaleur, vignettage léger (comme une photo de terrain)
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uSat: { value: 0.98 }, uCon: { value: 1.06 }, uWarm: { value: new THREE.Vector3(1.03, 1.0, 0.95) }, uVig: { value: 0.22 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat; uniform float uCon; uniform vec3 uWarm; uniform float uVig; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb * uWarm;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, uSat);
      col = pow(max(col, 0.0) / 0.18, vec3(uCon)) * 0.18;
      vec2 d = vUv - 0.5; col *= 1.0 - uVig * dot(d, d) * 2.2;
      gl_FragColor = vec4(col, c.a); }`,
});
composer.addPass(grade);
composer.addPass(new OutputPass());

const resize = () => {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
};
addEventListener('resize', resize); resize();

/* uniformes partagés (vent, temps, joueur) */
const U = { time: { value: 0 }, wind: { value: 1 }, sunDir: { value: new THREE.Vector3() }, player: { value: new THREE.Vector3() } };

/* ═════════ lieux de la visite ═════════ */
const PUMP = { x: 29, z: -40 };
const SAMPLE = { x: -12, z: -38 };
const YT = 'EszxsskG1K4';
const SPOTS = [
  { t: 'Arrivée au camp', x: 9, z: 90, video: 'arrivee-camp', text: 'Filmé depuis la voiture en arrivant : la plateforme en latérite, l’abri des cuves d’eau, les pick-up de l’équipe.', yt: [296, 330], ytLabel: 'Le site présenté par le géologue' },
  { t: 'Le chantier vu du bord', x: 3, z: 8, video: 'vue-fosse', text: 'Au bord de la fosse : les tas de sable et de graviers, l’eau jaune chargée de terre, la forêt tout autour.', yt: [326, 346], ytLabel: 'Le chantier dans le reportage' },
  { t: 'Bassins et déblais', x: -29, z: -18, video: 'bassins-deblais', text: 'Les boues reposent dans les bassins. Les grands tas sont les déblais sortis de la fosse.', yt: [494, 506], ytLabel: 'Vue du drone' },
  { t: 'Le géologue explique', x: -13, z: 36, video: 'geologue-explique', extra: 'carte-permis', text: 'Sur la zone décapée, le géologue montre la carte du permis Anta Mining et explique comment on prélève.', yt: [585, 640], ytLabel: 'Explications sur le terrain' },
  { t: 'Les pelles hydrauliques', x: -22, z: -21, text: 'La pelle creuse la fosse et charge la terre pour le lavage.', yt: [476, 493], ytLabel: 'Les pelles dans le reportage' },
  { t: 'Sacs d’échantillons', x: -8, z: -35, video: 'sacs-echantillons', text: 'Chaque prélèvement part dans un sac étiqueté. La fiche est remplie sur la tablette, même sans réseau.' },
  { t: 'Un morceau de roche', x: 9, z: -46, video: 'roche-quartz', text: 'Un fragment de quartz trouvé au fond de la fosse : c’est dans ce type de roche que l’or peut se loger.' },
];
const LIEUX = { entree: [1, 116, 0], decape: [-6, 40, Math.atan2(14, 0)], bassin: [-33, -20, Math.atan2(13, -12)], prelevement: [-6, -31, Math.atan2(6, 7)] };

/* ═════════ construction ═════════ */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gl = (u) => loader.loadAsync(u);
let forest, waterMats = [], grass, sun, dome;

async function build() {
  msg('Ciel et lumière…', 0.03);
  const ROT = 1.06;
  const sky = await makeSky(renderer, scene, ROT); dome = sky.dome;
  U.sunDir.value.copy(sky.sunDir);
  sun = new THREE.DirectionalLight(0xfff0dc, 3.3);
  sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const sc = sun.shadow.camera; sc.left = -Q.range; sc.right = Q.range; sc.top = Q.range; sc.bottom = -Q.range; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xd5e6ff, 0x7a4b2e, 0.35));

  msg('Textures du sol (photos réelles)…', 0.06);
  const noise = noiseTexture();
  const arrays = await loadSoilArrays(Q.tex, (i, n) => msg(`Textures du sol… ${i}/${n}`, 0.06 + 0.14 * i / n));
  msg('Relief du site…', 0.22);
  const CORE = 260;
  const ground = await buildGround(CORE, Q.step, (p) => msg('Relief du site…', 0.22 + 0.2 * p));
  const soil = new THREE.Mesh(ground.geometry, soilMaterial(arrays, noise, qName !== 'basse'));
  soil.receiveShadow = true; scene.add(soil);
  msg('Collines et forêt lointaine…', 0.44); await tick();
  scene.add(buildFar(CORE / 2, noise));

  // eau
  const hTex = heightTexture(ground);
  const wopts = { skyTex: sky.skyTex, rot: ROT, sunDir: sky.sunDir, noiseTex: noise, heightTex: hTex, h0: ground.h0, size: CORE };
  waterMats = makeWaters(scene, wopts, [
    { x: SUMP.x, z: SUMP.z, r: SUMP.r * 1.5, y: WATER.pit, color: 0xd6a83c, deep: 0xb98a28 },
    ...WATER.ponds.map((p, i) => ({ x: p.x, z: p.z, r: p.r * 1.45, y: p.y, color: [0xb89a4c, 0xc49a3e, 0x9e9a7a, 0xb8913e][i], deep: [0x8f7536, 0xa07a30, 0x7f8270, 0x8c6c2e][i] })),
  ]);

  msg('Arbres de la forêt…', 0.5); await tick();
  const tmats = await treeMaterials(U, Q.tex > 512 ? 8 : 4);
  const variants = [];
  const kinds = [['fromager', 3], ['canopee', 5], ['elance', 4], ['arbuste', 3]];
  let seed = 1;
  for (const [k, n] of kinds) for (let i = 0; i < n; i++) { variants.push({ ...makeTree(k, seed++), kind: k }); }
  for (let i = 0; i < 3; i++) variants.push({ ...makePalm(seed++), kind: 'palmier' });
  for (let i = 0; i < 2; i++) variants.push({ ...makeBanana(seed++), kind: 'bananier' });
  msg('Arbres lointains…', 0.58); await tick();
  const atlas = bakeImpostors(renderer, variants, tmats, scene, sky.sunDir);
  const byKind = {}; variants.forEach((v, i) => (byKind[v.kind] ??= []).push(i));
  const trees = placeTrees(byKind);
  forest = new Forest(scene, variants, tmats, atlas, U, trees, Q.near, Q.maxNear);

  msg('Herbes et plantes…', 0.66); await tick();
  grass = makeGrass(scene, U, Q.grass);
  const P = Q.plants;
  const plants = await Promise.all(['grass_medium_01', 'grass_medium_02', 'fern_02', 'weed_plant_02', 'nettle_plant', 'shrub_02', 'shrub_03', 'dry_branches_medium_01', 'tree_stump_01', 'plastic_jerrycan', 'barrel_03'].map((n) => gl(`./assets/vegetation/${n}.glb`)));
  const [g1, g2, fern, weed, nettle, s2, s3, branches, stump, jerry, barrel] = plants;
  const sized = (arr, a, b, k = 1) => arr.map((p) => ({ ...p, size: (a + (b - a) * p.rnd) * k }));
  msg('Herbes et plantes…', 0.72); await tick();
  scatterModels(scene, U, g1, sized(plantPlaces('herbes', 900 * P, 11), 1.2, 2.4), { wind: true, alpha: true, shadow: false, byHeight: false });
  scatterModels(scene, U, g2, sized(plantPlaces('clairiere', 500 * P, 12), 0.8, 1.4), { wind: true, alpha: true, shadow: false });
  scatterModels(scene, U, fern, sized(plantPlaces('lisiere', 380 * P, 13), 1.2, 2.2), { wind: true, alpha: true, shadow: true });
  scatterModels(scene, U, weed, sized(plantPlaces('herbes', 260 * P, 14), 0.8, 1.6), { wind: true, alpha: true, shadow: false });
  scatterModels(scene, U, nettle, sized(plantPlaces('fosse', 160 * P, 15), 0.7, 1.3), { wind: true, alpha: true, shadow: false });
  scatterModels(scene, U, s2, sized(plantPlaces('lisiere', 160 * P, 16), 2.2, 4.0), { wind: true, alpha: true, shadow: false });
  scatterModels(scene, U, s3, sized(plantPlaces('clairiere', 220 * P, 17), 1.0, 1.8), { wind: true, alpha: true, shadow: true });
  scatterModels(scene, U, branches, sized(plantPlaces('debris', 45, 19), 1.6, 3.2), { shadow: true });
  scatterModels(scene, U, stump, sized(plantPlaces('debris', 4, 21), 1.0, 1.6), { shadow: false });
  const jp = [[PUMP.x + 1.4, PUMP.z + 1.4], [PUMP.x + 1.9, PUMP.z + 1.1], [16.2, 72.4], [21.0, 75.0], [20.4, 75.6]].map(([x, z], i) => ({ x, z, y: groundY(x, z), r: i * 1.3, v: i, size: 0.45, rnd: 0 }));
  scatterModels(scene, U, jerry, jp, { shadow: true });
  const bp = [[PUMP.x - 1.2, PUMP.z - 1.6], [14.8, 75.4], [15.4, 76.2], [-18, 86.2]].map(([x, z], i) => ({ x, z, y: groundY(x, z), r: i, v: 0, size: 0.93, rnd: 0 }));
  scatterModels(scene, U, barrel, bp, { shadow: true });

  msg('Camp et engins…', 0.8); await tick();
  const planks = await new THREE.TextureLoader().loadAsync('./assets/ecorce/planches_c.jpg'); planks.colorSpace = THREE.SRGBColorSpace; planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
  buildDecor(scene, planks);
  buildWorksite(scene, PUMP, SAMPLE);
  const [pompe, pelle, lavage] = await Promise.all(['pompe', 'pelle', 'lavage'].map((n) => gl(`./modeles/${n}.glb`)));
  placeModel(scene, pompe, PUMP.x, PUMP.z, Math.PI * 0.5, 1.35, 0.22);
  placeModel(scene, pelle, -31, -30, Math.PI * 0.5, 9, 0);
  placeModel(scene, pelle, -30, 78, -0.4, 9, 0);   // pelle garée au camp, comme dans le reportage
  placeModel(scene, lavage, 27, -53, Math.PI * 0.5, 4.2, 0);
  buildSpots();
  birds();
  msg('Compilation des matériaux…', 0.92); await tick();
  forest.update(camera.position, true);
  renderer.compile(scene, camera);
  msg('Prêt.', 1);
}

/* ───────── forêt : où poussent les arbres ───────── */
function clearing(x, z) {
  const r = Math.hypot(x - SITE_C.x, (z - SITE_C.z) * 1.05);
  const edge = 96 + (fbm(x * 0.018, z * 0.018) - 0.5) * 36;
  let d = smooth(edge - 4, edge + 14, r);
  const c = Math.hypot((x - CAMP.x) / (CAMP.rx + 16), (z - CAMP.z) / (CAMP.rz + 14));
  d *= smooth(0.9, 1.25, c);
  if (z > 40 && Math.abs(x - trackX(z)) < 6 + (z > 120 ? 0 : 4)) d = 0; // la piste qui part vers le nord
  return d;
}
function placeTrees(K) {
  const rnd = rand(77), out = [];
  const pick = (r, x, z) => {
    const u = rnd();
    const edge = r < 130;
    if (edge && u < 0.07) return 'bananier';
    if (u < 0.17) return 'palmier';
    if (u < 0.27) return 'fromager';
    if (u < 0.58) return 'canopee';
    if (u < 0.78) return 'elance';
    return 'arbuste';
  };
  const add = (x, z, kind, s = 1) => {
    const list = K[kind]; const v = list[Math.floor(rnd() * list.length)];
    const y = Math.hypot(x, z) < 150 && Math.abs(x) < 129 && Math.abs(z) < 129 ? groundY(x, z) : farY(x, z);
    out.push({ v, x, y, z, r: rnd() * Math.PI * 2, s: s * (0.82 + rnd() * 0.36), sy: 0.9 + rnd() * 0.2 });
  };
  for (let gz = -640; gz < 640; gz += Math.abs(gz) < 270 ? 6.5 : 10) {
    for (let gx = -640; gx < 640;) {
      const step = Math.abs(gx) < 270 && Math.abs(gz) < 270 ? 6.5 : 10; gx += step;
      const x = gx + (rnd() - 0.5) * step * 0.9, z = gz + (rnd() - 0.5) * step * 0.9, r = Math.hypot(x, z);
      if (r > 640) continue;
      if (Math.abs(x) > 270 || Math.abs(z) > 270) { if (rnd() > 0.85) continue; } // un peu moins dense au loin
      if (rnd() > clearing(x, z)) continue;
      add(x, z, pick(r, x, z));
    }
  }
  // sous-bois dense à la lisière : la forêt forme un mur de végétation, pas un parc
  for (let z = -200; z < 200; z += 4) for (let x = -200; x < 200; x += 4) {
    const px = x + (rnd() - 0.5) * 3.5, pz = z + (rnd() - 0.5) * 3.5, c = clearing(px, pz);
    if (c < 0.12 || c > 0.97 || rnd() > 0.55) continue;
    add(px, pz, rnd() < 0.15 ? 'bananier' : 'arbuste', 1.1 + rnd() * 0.7);
  }
  // arbres restés debout dans la clairière et autour du camp (comme sur les vidéos)
  for (const [x, z, k, s] of [[-9, 64, 'elance', 1.15], [40, 64, 'elance', 1.1], [-42, 74, 'canopee', 0.9], [46, 96, 'fromager', 0.85], [-40, 110, 'elance', 1.0], [36, 112, 'canopee', 0.9], [-30, 6, 'elance', 1.0], [52, -6, 'palmier', 1], [-60, 10, 'palmier', 1.1], [58, -40, 'palmier', 1], [-66, -52, 'canopee', 0.9], [18, 30, 'arbuste', 1], [-44, 30, 'arbuste', 1.1], [-22, 108, 'bananier', 1], [-30, 112, 'bananier', 1.1], [42, 80, 'bananier', 1]]) add(x, z, k, s);
  return out;
}

/* ═════════ points vidéo ═════════ */
const spotObjs = [];
function spotSprite(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const x = cv.getContext('2d');
  x.fillStyle = 'rgba(11,13,16,.82)'; x.beginPath(); x.roundRect(6, 6, 500, 110, 55); x.fill();
  x.fillStyle = '#ffc800'; x.beginPath(); x.arc(62, 61, 38, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#0b0d10'; x.beginPath(); x.moveTo(52, 42); x.lineTo(80, 61); x.lineTo(52, 80); x.fill();
  x.fillStyle = '#fff'; x.font = '700 34px Figtree, Segoe UI, Arial'; x.textBaseline = 'middle'; x.fillText(text.length > 22 ? text.slice(0, 21) + '…' : text, 116, 62);
  x.fillStyle = 'rgba(11,13,16,.82)'; x.beginPath(); x.moveTo(236, 116); x.lineTo(256, 150); x.lineTo(276, 116); x.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.set(3.2, 1.0, 1); s.center.set(0.5, 0); s.renderOrder = 10;
  return s;
}
function buildSpots() {
  for (const sp of SPOTS) {
    const y = groundY(sp.x, sp.z);
    const g = new THREE.Group(); g.position.set(sp.x, y, sp.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 48), new THREE.MeshBasicMaterial({ color: 0xffc800, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
    const s = spotSprite(sp.t); s.position.y = 2.3; g.add(s);
    s.userData.spot = sp; sp.sprite = s; sp.ring = ring;
    scene.add(g); spotObjs.push(s);
  }
}

/* oiseaux qui tournent au-dessus de la forêt */
const flock = [];
function birds() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, -0.9, 0, -0.1, 0, 0, -0.2, 0.9, 0, -0.1, 0, 0, 0.3, 0, 0, -0.2], 3));
  const m = new THREE.MeshBasicMaterial({ color: 0x15181a, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(geo.clone(), m); b.userData = { r: 60 + i * 14, h: 38 + (i % 3) * 9, s: 0.12 + i * 0.012, o: i * 0.9, cx: -10 + (i % 2) * 30, cz: -40 - (i % 3) * 25 }; scene.add(b); flock.push(b); }
}
function updateBirds(t) {
  for (const b of flock) {
    const u = b.userData, a = t * u.s + u.o;
    b.position.set(u.cx + Math.cos(a) * u.r, u.h + Math.sin(t * 0.5 + u.o) * 3, u.cz + Math.sin(a) * u.r);
    b.rotation.y = -a; const f = Math.sin(t * 9 + u.o) * 0.6;
    const p = b.geometry.attributes.position; p.setY(1, f); p.setY(3, f); p.needsUpdate = true;
  }
}

/* ═════════ déplacement à la première personne ═════════ */
const player = { x: 1, z: 116, y: 0, yaw: 0, pitch: -0.04 };
{ const l = LIEUX[params.get('lieu')]; if (l) { player.x = l[0]; player.z = l[1]; player.yaw = l[2]; player.pitch = -0.08; } }
player.y = groundY(player.x, player.z) + 1.7;
const keys = {}; let tween = null, vx = 0, vz = 0, bob = 0;
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'KeyE' && nearSpot) openSpot(nearSpot); if (e.code === 'Escape') { if (modal.classList.contains('show')) closeVideo(); else if (guide.active) guide.stop(); } if (guide.active && e.code === 'Space') { e.preventDefault(); guide.togglePause(); } if (guide.active && e.code === 'KeyN') guide.skip(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
const look = (dx, dy) => { player.yaw -= dx * 0.0027; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - dy * 0.0027)); };
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; if (e.buttons) look(-e.movementX, -e.movementY); });
const stick = $('stick'), knob = stick.firstElementChild; let stickId = null, lookId = null, last = null; const joy = { x: 0, y: 0 };
stick.addEventListener('pointerdown', (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); });
stick.addEventListener('pointermove', (e) => { if (e.pointerId !== stickId) return; const r = stick.getBoundingClientRect(); let dx = (e.clientX - r.left - r.width / 2) / 50, dy = (e.clientY - r.top - r.height / 2) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy.x = dx; joy.y = dy; knob.style.transform = `translate(${dx * 30}px,${dy * 30}px)`; });
const stickEnd = (e) => { if (e.pointerId !== stickId) return; stickId = null; joy.x = joy.y = 0; knob.style.transform = ''; };
stick.addEventListener('pointerup', stickEnd); stick.addEventListener('pointercancel', stickEnd);
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { lookId = e.pointerId; last = [e.clientX, e.clientY]; } });
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' && e.pointerId === lookId && last) { look(-(e.clientX - last[0]), -(e.clientY - last[1])); last = [e.clientX, e.clientY]; } });
canvas.addEventListener('pointerup', (e) => { if (e.pointerId === lookId) { lookId = null; last = null; } });

// clic : sur un point vidéo on l'ouvre ; sur le sol on y marche
const ray = new THREE.Raycaster(); let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
  if (moved > 6 || tween) return;
  const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hitS = ray.intersectObjects(spotObjs, false)[0];
  if (hitS) return openSpot(hitS.object.userData.spot);
  const dir = ray.ray.direction, o = camera.position;
  let tPrev = 0, hit = null;
  for (let s = 0.5; s < 140; s += 0.5) { const x = o.x + dir.x * s, y = o.y + dir.y * s, z = o.z + dir.z * s; if (y <= groundY(x, z)) { let a = tPrev, b = s; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; (o.y + dir.y * m <= groundY(o.x + dir.x * m, o.z + dir.z * m)) ? (b = m) : (a = m); } hit = [o.x + dir.x * b, o.z + dir.z * b]; break; } tPrev = s; }
  if (!hit) return;
  const tx = Math.max(-125, Math.min(125, hit[0])), tz = Math.max(-125, Math.min(120, hit[1]));
  const dist = Math.hypot(tx - player.x, tz - player.z); if (dist < 0.8) return;
  tween = { t: 0, dur: Math.max(0.6, Math.min(5, dist / 7)), from: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch }, to: { x: tx, z: tz, yaw: player.yaw, pitch: player.pitch } };
});
function goTo(i) {
  const s = SPOTS[i]; if (!s) return;
  const tx = s.x + 2.5, tz = s.z + 2.5, yaw = Math.atan2(-(s.x - tx), -(s.z - tz));
  let dyaw = yaw - player.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
  tween = { t: 0, dur: Math.max(1, Math.min(6, Math.hypot(tx - player.x, tz - player.z) / 9)), from: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch }, to: { x: tx, z: tz, yaw: player.yaw + dyaw, pitch: -0.1 } };
}

/* ═════════ lecteur vidéo ═════════ */
const modal = $('vmodal'), vbox = $('vbox');
let nearSpot = null;
function openSpot(sp) {
  const vids = [sp.video, sp.extra].filter(Boolean);
  let html = `<div class="vhead"><div><div class="kicker">Filmé sur le site</div><h2>${sp.t}</h2></div><button class="x" id="vclose" aria-label="Fermer">✕</button></div><p class="vtext">${sp.text}</p>`;
  if (vids.length) html += `<div class="vgrid">${vids.map((v) => `<video src="./videos/${v}.mp4" poster="./videos/${v}.jpg" controls playsinline preload="metadata"></video>`).join('')}</div>`;
  if (sp.yt) html += `<button class="btn yt" id="ytbtn">▶ ${sp.ytLabel} · reportage « Au cœur de LEA »</button><div id="ytbox"></div>`;
  vbox.innerHTML = html;
  modal.classList.add('show');
  const first = vbox.querySelector('video'); if (first) { first.muted = false; first.play().catch(() => {}); }
  $('vclose').onclick = closeVideo;
  const yb = $('ytbtn'); if (yb) yb.onclick = () => {
    vbox.querySelectorAll('video').forEach((v) => v.pause());
    $('ytbox').innerHTML = `<iframe class="ytf" src="https://www.youtube-nocookie.com/embed/${YT}?start=${sp.yt[0]}&end=${sp.yt[1]}&autoplay=1&rel=0&modestbranding=1&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Au cœur de LEA"></iframe>`;
    yb.remove();
  };
}
function closeVideo() { modal.classList.remove('show'); vbox.querySelectorAll('video').forEach((v) => v.pause()); vbox.innerHTML = ''; }
modal.addEventListener('pointerdown', (e) => { if (e.target === modal) closeVideo(); });
$('prompt').addEventListener('click', () => nearSpot && openSpot(nearSpot));

// liste des points vidéo
const list = $('spots');
SPOTS.forEach((s, i) => { const b = document.createElement('button'); b.innerHTML = `<b>${i + 1}</b><span>${s.t}</span>`; b.onclick = () => goTo(i); list.appendChild(b); s.btn = b; });
$('spotsToggle').onclick = () => document.body.classList.toggle('spots-open');

// qualité
const qs = $('quality'); qs.value = qName;
qs.onchange = () => { localStorage.setItem('heritech-q', qs.value); const u = new URL(location.href); u.searchParams.set('q', qs.value); location.replace(u); };

/* ═════════ boucle ═════════ */
const clock = new THREE.Clock();
let frames = 0, ftAcc = 0, autoDone = !!params.get('q') || !!localStorage.getItem('heritech-q');
const shadowSnap = new THREE.Vector3();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  U.time.value = t; U.wind.value = 0.75 + 0.35 * Math.sin(t * 0.21) + 0.15 * Math.sin(t * 0.67);
  const guided = guide.update(dt);
  if (guided) { bob += dt * (guide.move ? 7 : 0); vx = vz = 0; tween = null; }
  else if (tween) {
    tween.t = Math.min(1, tween.t + dt / (tween.dur ?? 1.6)); const e = tween.t * tween.t * (3 - 2 * tween.t), f = tween.from, o = tween.to;
    player.x = f.x + (o.x - f.x) * e; player.z = f.z + (o.z - f.z) * e; player.yaw = f.yaw + (o.yaw - f.yaw) * e; player.pitch = f.pitch + (o.pitch - f.pitch) * e;
    if (tween.t >= 1) tween = null;
    bob += dt * 7;
  } else {
    const run = keys.ShiftLeft || keys.ShiftRight ? 2.0 : 1.0;
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
    const s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
    const inWater = waterAt(player.x, player.z) > player.y - 1.7 + 0.1;
    const sp = (inWater ? 1.5 : 3.4) * run;
    const wx = -Math.sin(player.yaw) * f + Math.cos(player.yaw) * s, wz = -Math.cos(player.yaw) * f - Math.sin(player.yaw) * s;
    vx += (wx * sp - vx) * Math.min(1, dt * 8); vz += (wz * sp - vz) * Math.min(1, dt * 8);
    player.x = Math.max(-125, Math.min(125, player.x + vx * dt)); player.z = Math.max(-125, Math.min(120, player.z + vz * dt));
    bob += Math.hypot(vx, vz) * dt * 2.1;
  }
  const gy = groundY(player.x, player.z) + 1.7; player.y += (gy - player.y) * Math.min(1, dt * 12);
  const moving = (guided && guide.move) || tween || Math.hypot(vx, vz) > 0.3;
  camera.position.set(player.x, player.y + (moving ? Math.sin(bob * 2) * 0.035 : 0), player.z);
  camera.rotation.set(player.pitch, player.yaw, moving ? Math.sin(bob) * 0.004 : 0, 'YXZ');
  U.player.value.set(player.x, player.y - 1.7, player.z);

  // ombres : le soleil suit le visiteur, recalé sur la grille de l'ombre pour éviter le scintillement
  if (sun) {
    const texel = (2 * Q.range) / Q.shadow;
    shadowSnap.set(Math.round(player.x / texel) * texel, 0, Math.round(player.z / texel) * texel);
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)).multiplyScalar(Q.range * 0.45);
    shadowSnap.x += Math.round(fwd.x / texel) * texel; shadowSnap.z += Math.round(fwd.z / texel) * texel;
    shadowSnap.y = groundY(shadowSnap.x, shadowSnap.z);
    sun.target.position.copy(shadowSnap); sun.position.copy(shadowSnap).addScaledVector(U.sunDir.value, 180);
  }
  forest?.update(camera.position);
  for (const m of waterMats) m.uniforms.uTime.value = t;
  if (forest) forest.imp.mesh.material.uniforms.uTime.value = t;
  updateBirds(t);

  // point vidéo le plus proche
  let best = null, bd = 1e9;
  for (const s of SPOTS) { const d = Math.hypot(s.x - player.x, s.z - player.z); if (d < 10 && d < bd) { bd = d; best = s; } if (s.sprite) { s.sprite.visible = s.ring.visible = Math.hypot(s.x - player.x, s.z - player.z) < 75; const k = 1 + Math.sin(t * 3 + s.x) * 0.05; s.ring.scale.setScalar(k); s.sprite.position.y = 2.3 + Math.sin(t * 1.5 + s.z) * 0.08; } }
  if (guide.active) best = null;
  if (best !== nearSpot) { nearSpot = best; const p = $('prompt'); if (best) { p.querySelector('span').textContent = (best.video ? 'Voir la vidéo filmée ici : ' : 'Voir la séquence du reportage : ') + best.t; p.classList.add('show'); } else p.classList.remove('show'); SPOTS.forEach((s) => s.btn.classList.toggle('on', s === best)); }

  composer.render(dt);

  // qualité automatique : si la machine peine, on baisse d'un cran (une seule fois)
  if (!autoDone && t > 4) { frames++; ftAcc += dt; if (frames === 120) { autoDone = true; const fps = frames / ftAcc; if (fps < 26 && qName !== 'basse') { $('lowfps').classList.add('show'); } } }
  requestAnimationFrame(frame);
}

/* ═════════ visite guidée : interface ═════════ */
const G = { panel: $('gpanel'), facts: $('gfacts'), start: $('gstart') };
const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const LAYERS_HTML = '<div class="glayers"><div><i style="background:#a5432a"></i><span><b>Latérite</b>terre rouge de surface</span></div><div><i style="background:#c9853f"></i><span><b>Graviers</b>brun-orangé, souvent riches</span></div><div><i style="background:#e4d3ae"></i><span><b>Roche altérée</b>la saprolite, plus claire</span></div><div><i style="background:#7b6a58"></i><span><b>Fond boueux</b>là où l’eau s’accumule</span></div></div>';
let nSample = 0;
const guide = new Guide({
  player, groundY,
  ui: {
    open() { document.body.classList.add('guided'); G.start.classList.remove('show'); G.panel.classList.add('show'); closeVideo(); },
    close() { document.body.classList.remove('guided'); G.panel.classList.remove('show'); G.facts.classList.remove('show'); },
    step(i, n, s) {
      $('gcount').textContent = `Étape ${i + 1} sur ${n}`; $('gtitle').textContent = s.title; $('gsub').textContent = '';
      $('gbar').style.width = `${(i / (n - 1)) * 100}%`;
      G.facts.classList.remove('show');
      setTimeout(() => {
        let html = `<div class="gk">${esc(s.title)}</div>`;
        if (s.layers) html += LAYERS_HTML;
        else if (s.fiche) { nSample++; html += `<div class="gfiche"><div class="gf-h"><span>Fiche de prélèvement</span><em>hors ligne</em></div><dl><dt>Référence</dt><dd>ANT-E2-${String(140 + nSample).padStart(3, '0')}</dd><dt>Couche</dt><dd>Graviers brun-orangé</dd><dt>Profondeur</dt><dd>1,2 m</dd><dt>Poids</dt><dd>2,1 kg</dd><dt>Position</dt><dd>GPS, précision 3 m</dd><dt>État</dt><dd class="ok">Enregistrée sur la tablette</dd></dl></div>`; }
        else html += `<dl class="gfl">${s.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
        if (s.spot != null && SPOTS[s.spot]) html += `<button class="gvid" data-spot="${s.spot}"><i></i>Voir ce qui a été filmé ici</button>`;
        G.facts.innerHTML = html;
        const b = G.facts.querySelector('.gvid'); if (b) b.onclick = () => { if (!guide.paused) guide.togglePause(); openSpot(SPOTS[+b.dataset.spot]); };
      }, 300);
    },
    say(text, k, s) {
      $('gsub').textContent = text;
      if (k === 0) G.facts.classList.add('show');
      // on révèle les informations au fil des phrases
      const items = G.facts.querySelectorAll('.gfl > div, .glayers > div, .gfiche dl > *');
      const per = Math.ceil(items.length / s.lines.length);
      items.forEach((el, j) => { if (j < (k + 1) * per) el.classList.add('on'); });
    },
    paused(p) { $('gpause').textContent = p ? 'Reprendre' : 'Pause'; G.panel.classList.toggle('is-paused', p); },
    voice(on) { $('gvoice').textContent = on ? 'Voix : oui' : 'Voix : non'; },
    done() { G.start.classList.add('show'); $('gstart-title').textContent = 'Visite terminée'; $('gstart-go').textContent = 'Recommencer la visite guidée'; },
  },
});
$('gpause').onclick = () => guide.togglePause();
$('gnext').onclick = () => guide.skip();
$('gquit').onclick = () => guide.stop();
$('gvoice').onclick = () => guide.toggleVoice();
$('gstart-go').onclick = () => { if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance('')); guide.start(0); };
$('gstart-free').onclick = () => G.start.classList.remove('show');
$('guideBtn').onclick = () => (guide.active ? guide.stop() : guide.start(0));
const _close = closeVideo;

build().then(() => {
  $('load').classList.add('hide');
  G.start.classList.add('show');
  frame();
  setTimeout(() => { const h = document.querySelector('.help'); if (h) { h.style.transition = 'opacity 1s'; h.style.opacity = 0; } }, 14000);
}).catch((e) => { console.error(e); msg('Erreur de chargement : ' + e.message); });

window.__visite = { player, goTo, SPOTS, groundY, renderer, scene, camera, Q, guide, get forest() { return forest; } };
