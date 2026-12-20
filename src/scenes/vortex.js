// Le court tunnel de vortex entre deux portes : un tube de lumière qui défile.
import * as THREE from 'three';

export async function creer(app) {
  const scene3d = new THREE.Scene(); scene3d.background = new THREE.Color(0x02060c);
  const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 200);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uTemps: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; uniform float uTemps;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 q = vec2(vUv.x * 14.0, vUv.y * 3.0 - uTemps * 2.6);
        float v = n(q) * 0.6 + n(q * vec2(2.0, 0.6) + 7.0) * 0.4; float filets = pow(n(vec2(vUv.x * 60.0, vUv.y * 1.2 - uTemps * 5.0)), 5.0);
        vec3 c = mix(vec3(0.02, 0.1, 0.3), vec3(0.35, 0.75, 1.0), smoothstep(0.3, 0.8, v)) + vec3(0.8, 0.95, 1.0) * filets * 2.2;
        float fond = smoothstep(0.0, 0.5, vUv.y); gl_FragColor = vec4(c * (0.5 + 1.3 * fond) + vec3(1.0) * pow(fond, 6.0) * 2.0, 1.0); }`,
  });
  const g = new THREE.CylinderGeometry(3.2, 1.2, 120, 40, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -60);
  const tube = new THREE.Mesh(g, mat); scene3d.add(tube);
  let t0 = null;
  return {
    nom: 'vortex', scene3d, camera, bloom: { force: 0.9, rayon: 0.8, seuil: 0.6 }, exposition: 1.1, vignette: 0.6,
    entrer() { app.audio.jouer('traversee', { volume: 1 }); },
    maj(dt, t) { if (t0 === null) t0 = t; const k = t - t0; mat.uniforms.uTemps.value = k * (1 + k * 0.5); camera.position.set(Math.sin(k * 2.1) * 0.25, Math.cos(k * 1.7) * 0.2, 0); camera.rotation.z = k * 0.5; camera.fov = 72 + k * 8; camera.updateProjectionMatrix(); },
    liberer() { g.dispose(); mat.dispose(); },
  };
}
