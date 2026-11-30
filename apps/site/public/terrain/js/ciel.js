import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

// position du soleil dans l'image du ciel (calculée depuis l'HDR)
const SUN_UV = { u: 0.5950927734375, v: 0.234130859375 };
export const HAZE = new THREE.Color(0xbfcdd8);

/** Direction d'un point de l'image équirectangulaire, dans la convention de three.js, tournée de `rot` autour de Y. */
export function dirFromUV(u, v, rot) {
  const v3 = 1 - v, lat = (v3 - 0.5) * Math.PI, lon = (u - 0.5) * 2 * Math.PI;
  const d = new THREE.Vector3(Math.cos(lon) * Math.cos(lat), Math.sin(lat), Math.sin(lon) * Math.cos(lat));
  return d.applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
}

export async function makeSky(renderer, scene, rot) {
  const tex = await new THREE.TextureLoader().loadAsync('./assets/ciel/ciel_4k.jpg');
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.wrapS = THREE.RepeatWrapping;
  const sunDir = dirFromUV(SUN_UV.u, SUN_UV.v, rot).normalize();

  const mat = new THREE.ShaderMaterial({
    uniforms: { uSky: { value: tex }, uRot: { value: rot }, uHaze: { value: HAZE.clone() }, uSun: { value: sunDir }, uGain: { value: 2.5 } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uSky; uniform float uRot; uniform vec3 uHaze; uniform vec3 uSun; uniform float uGain;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float c = cos(uRot), s = sin(uRot);
        vec3 r = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);
        float u = atan(r.z, r.x) * 0.15915494 + 0.5;
        float v = asin(clamp(r.y, -1.0, 1.0)) * 0.31830989 + 0.5;
        float t = 1.0 - (1.0 - v) / 0.56;
        vec3 col = texture2D(uSky, vec2(u, clamp(t, 0.004, 1.0))).rgb * uGain;
        // brume humide sur l'horizon, comme dans les vidéos
        float hz = 1.0 - smoothstep(-0.02, 0.22, d.y);
        col = mix(col, uHaze * 1.05, hz * 0.8);
        if (d.y < 0.0) col = uHaze;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
  dome.scale.setScalar(9000); dome.frustumCulled = false; dome.renderOrder = -10;
  dome.onBeforeRender = (r, s, cam) => dome.position.copy(cam.position);
  scene.add(dome);

  // éclairage d'ambiance : le vrai ciel HDR
  const hdr = await new HDRLoader().loadAsync('./assets/ciel/ciel_1k.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
  scene.environment = env;
  scene.environmentRotation.set(0, rot, 0);
  scene.environmentIntensity = 0.75;
  return { dome, sunDir, skyTex: tex, env };
}
