import * as THREE from 'three';

/** Eau boueuse des fosses : jaune-ocre et opaque (sédiments), reflets du ciel, rides du vent, bord fondu. */
export function waterMaterial({ skyTex, rot, sunDir, noiseTex, heightTex, h0, size, color, deepColor, fog }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uSky: { value: null }, uRot: { value: rot }, uSun: { value: sunDir.clone() },
      uNoise: { value: null }, uH: { value: null }, uHMeta: { value: new THREE.Vector2(h0, size) },
      uCol: { value: new THREE.Color(color) }, uDeep: { value: new THREE.Color(deepColor) },
      uSunCol: { value: new THREE.Color(1.0, 0.95, 0.86) },
    }]),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      varying vec3 vWP;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime; uniform sampler2D uSky; uniform float uRot; uniform vec3 uSun; uniform sampler2D uNoise; uniform sampler2D uH;
      uniform vec2 uHMeta; uniform vec3 uCol; uniform vec3 uDeep; uniform vec3 uSunCol;
      varying vec3 vWP;
      vec3 skyAt(vec3 d){
        float c = cos(uRot), s = sin(uRot);
        vec3 r = vec3(c * d.x - s * d.z, max(d.y, 0.02), s * d.x + c * d.z); r = normalize(r);
        float u = atan(r.z, r.x) * 0.15915494 + 0.5, v = asin(r.y) * 0.31830989 + 0.5;
        return texture2D(uSky, vec2(u, 1.0 - (1.0 - v) / 0.56)).rgb * 2.5;
      }
      vec2 grad(vec2 p, float t){
        vec2 a = texture2D(uNoise, p * 0.11 + vec2(t * 0.013, t * 0.008)).rg;
        vec2 b = texture2D(uNoise, p * 0.27 - vec2(t * 0.017, -t * 0.011)).gb;
        vec2 c = texture2D(uNoise, p * 0.9 + vec2(-t * 0.03, t * 0.021)).br;
        return (a - 0.5) * 0.5 + (b - 0.5) * 0.35 + (c - 0.5) * 0.18;
      }
      void main(){
        vec2 huv = (vWP.xz + uHMeta.x) / uHMeta.y;
        float ground = texture2D(uH, huv).r;
        float depth = vWP.y - ground;
        if (depth < -0.05) discard;
        vec2 g = grad(vWP.xz, uTime);
        vec3 n = normalize(vec3(-g.x * 0.55, 1.0, -g.y * 0.55));
        vec3 V = normalize(cameraPosition - vWP);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 R = reflect(-V, n);
        vec3 refl = skyAt(R);
        // eau chargée de sédiments : couleur de corps, plus claire et dorée au soleil
        float k = smoothstep(0.0, 1.4, depth);
        vec3 body = mix(uCol * 1.1, uDeep, k);
        // panaches de sédiments plus clairs et plus sombres
        float sed = texture2D(uNoise, vWP.xz * 0.03 + vec2(uTime * 0.002, 0.0)).g;
        body *= 0.82 + 0.3 * sed;
        float lb = dot(body, vec3(0.299, 0.587, 0.114)); body = mix(vec3(lb), body, 0.92);
        float sunL = max(dot(vec3(0.0, 1.0, 0.0), uSun), 0.0);
        vec3 lit = body * (0.45 + 1.25 * sunL) * uSunCol;
        vec3 H = normalize(uSun + V);
        float spec = pow(max(dot(n, H), 0.0), 380.0) * 30.0 + pow(max(dot(n, H), 0.0), 40.0) * 0.25;
        vec3 col = mix(lit, refl * 0.85, clamp(fres * 0.75 + 0.03, 0.0, 1.0)) + uSunCol * spec;
        // bord : fine ligne d'écume brunâtre et transparence vers la berge
        float edge = 1.0 - smoothstep(0.0, 0.12, depth);
        col = mix(col, uCol * 1.6, edge * 0.35 * (0.6 + 0.4 * texture2D(uNoise, vWP.xz * 0.6).r));
        float a = smoothstep(-0.05, 0.22, depth) * mix(0.82, 0.97, k);
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
      }`,
  });
}

export function makeWaters(scene, opts, list) {
  const mats = [];
  for (const w of list) {
    const m = waterMaterial({ ...opts, color: w.color, deepColor: w.deep });
    m.uniforms.uSky.value = opts.skyTex; m.uniforms.uNoise.value = opts.noiseTex; m.uniforms.uH.value = opts.heightTex;
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(w.r, 48), m);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(w.x, w.y, w.z); mesh.renderOrder = 2;
    scene.add(mesh); mats.push(m);
  }
  return mats;
}
