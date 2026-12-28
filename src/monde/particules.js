// Particules légères, entièrement animées dans le shader (aucun calcul par image côté JavaScript).
import * as THREE from 'three';
import { alea } from '../noyau/outils.js';

function textureDouce() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv);
}
let _tex = null; const tex = () => _tex || (_tex = textureDouce());

/**
 * Poussière en suspension (ou sable porté par le vent) : un nuage de points qui suit la caméra en se répétant.
 * @param vent vitesse du vent (vecteur) ; 0 pour de la poussière qui flotte.
 */
export function creerPoussiere({ nb = 400, boite = [18, 4, 18], couleur = 0xbfa98a, taille = 0.05, opacite = 0.5, vent = new THREE.Vector3(0.05, 0.01, 0.03), etire = 0, additif = true } = {}) {
  const R = alea(11), pos = new Float32Array(nb * 3), al = new Float32Array(nb);
  for (let i = 0; i < nb; i++) { pos.set([R(), R(), R()], i * 3); al[i] = R(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aAlea', new THREE.BufferAttribute(al, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uAdd: { value: additif ? 1 : 0 }, uTemps: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uBoite: { value: new THREE.Vector3(...boite) }, uVent: { value: vent }, uTaille: { value: taille }, uCouleur: { value: new THREE.Color(couleur) }, uOpacite: { value: opacite }, uCarte: { value: tex() }, uEchelle: { value: 600 }, uEtire: { value: etire } },
    vertexShader: /* glsl */`
      attribute float aAlea; uniform float uTemps, uTaille, uEchelle, uEtire; uniform vec3 uCentre, uBoite, uVent; varying float vA;
      void main(){
        vec3 p = position * uBoite + uVent * uTemps * (0.5 + aAlea);
        p.x += sin(uTemps * 0.3 + aAlea * 40.0) * 0.25; p.y += sin(uTemps * 0.21 + aAlea * 70.0) * 0.15;
        p = mod(p - uCentre + uBoite * 0.5, uBoite) - uBoite * 0.5 + uCentre;
        p.y = mod(position.y * uBoite.y + uVent.y * uTemps * (0.5 + aAlea), uBoite.y) + 0.05;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vec3 d = abs(p - uCentre) / (uBoite * 0.5); float bord = 1.0 - smoothstep(0.7, 1.0, max(d.x, d.z));
        vA = bord * (0.35 + 0.65 * aAlea);
        gl_PointSize = uTaille * (0.5 + aAlea) * uEchelle / max(-mv.z, 0.5) * (1.0 + uEtire);
      }`,
    fragmentShader: /* glsl */`uniform sampler2D uCarte; uniform vec3 uCouleur; uniform float uOpacite, uEtire, uAdd; varying float vA;
      void main(){ vec2 q = gl_PointCoord; q.y = (q.y - 0.5) * (1.0 + uEtire * 3.0) + 0.5; if (q.y < 0.0 || q.y > 1.0) discard; float a = texture2D(uCarte, q).a * vA * uOpacite; gl_FragColor = vec4(uCouleur * mix(1.0, a, uAdd), a); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5;
  p.userData.maj = (t, centre, hauteurEcran) => { m.uniforms.uTemps.value = t; m.uniforms.uCentre.value.copy(centre); m.uniforms.uEchelle.value = hauteurEcran * 0.9; };
  return p;
}

/**
 * Jets de vapeur qui s'échappent par à-coups.
 * @param jets [{ x, y, z, dir (radians, dans le plan du sol) }]
 */
export function creerVapeur(jets, { parJet = 26 } = {}) {
  const n = jets.length * parJet, R = alea(23), orig = new Float32Array(n * 3), dir = new Float32Array(n * 3), par = new Float32Array(n * 3);
  jets.forEach((j, k) => {
    for (let i = 0; i < parJet; i++) {
      const id = k * parJet + i, a = j.dir + (R() - 0.5) * 0.5;
      orig.set([j.x, j.y ?? 1.3, j.z], id * 3); dir.set([Math.sin(a), 0.25 + R() * 0.5, Math.cos(a)], id * 3); par.set([i / parJet, 0.7 + R() * 0.6, k * 1.7 + R() * 0.1], id * 3);
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(orig, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3)); g.setAttribute('aPar', new THREE.BufferAttribute(par, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTemps: { value: 0 }, uCarte: { value: tex() }, uEchelle: { value: 600 }, uCouleur: { value: new THREE.Color(0xa9b4bb) } },
    vertexShader: /* glsl */`attribute vec3 aDir, aPar; uniform float uTemps, uEchelle; varying float vA;
      void main(){
        float age = fract(uTemps * 0.55 * aPar.y + aPar.x);
        float souffle = smoothstep(0.15, 0.6, sin(uTemps * 0.7 + aPar.z * 3.0) * 0.5 + 0.5);
        vec3 p = position + aDir * age * 1.7 * aPar.y + vec3(0.0, age * age * 0.9, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = (1.0 - age) * smoothstep(0.0, 0.1, age) * souffle * 0.34 * smoothstep(0.7, 2.4, -mv.z); // s'efface tout près des yeux
        gl_PointSize = (0.16 + age * 0.95) * uEchelle / max(-mv.z, 0.5);
      }`,
    fragmentShader: /* glsl */`uniform sampler2D uCarte; uniform vec3 uCouleur; varying float vA; void main(){ float a = texture2D(uCarte, gl_PointCoord).a * vA; gl_FragColor = vec4(uCouleur, a); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 4;
  p.userData.maj = (t, hauteurEcran) => { m.uniforms.uTemps.value = t; m.uniforms.uEchelle.value = hauteurEcran * 0.9; };
  return p;
}

/** Une bouffée de vapeur, une seule fois, quand une porte se déverrouille. souffler(x, z, long, sens) */
export function creerSouffle({ nb = 48 } = {}) {
  const R = alea(31), pos = new Float32Array(nb * 3), par = new Float32Array(nb * 3); for (let i = 0; i < nb; i++) { pos.set([R() * 2 - 1, R(), i % 2 ? 1 : -1], i * 3); par.set([R(), 0.6 + R() * 0.8, R()], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aPar', new THREE.BufferAttribute(par, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uAge: { value: 9 }, uLong: { value: 1 }, uCarte: { value: tex() }, uEchelle: { value: 600 }, uCouleur: { value: new THREE.Color(0x8d989f) } },
    vertexShader: /* glsl */`attribute vec3 aPar; uniform float uAge, uLong, uEchelle; varying float vA;
      void main(){ float a = clamp((uAge - aPar.x * 0.35) / (0.9 * aPar.y), 0.0, 1.0), d = 1.0 - pow(1.0 - a, 3.0); bool haut = aPar.z > 0.55; // d'en haut elle tombe, d'en bas elle roule
        vec3 p = vec3(position.x * uLong, haut ? 2.45 - d * 0.7 * aPar.y : 0.06 + position.y * 0.15 + d * 0.25, position.z * (0.14 + d * (haut ? 0.45 : 0.95) * aPar.y)); p.x += (aPar.x - 0.5) * d * 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vA = (1.0 - a) * smoothstep(0.0, 0.12, a) * 0.3 * smoothstep(0.5, 1.8, -mv.z); gl_PointSize = (0.18 + d * 0.8) * uEchelle / max(-mv.z, 0.5); }`,
    fragmentShader: /* glsl */`uniform sampler2D uCarte; uniform vec3 uCouleur; varying float vA; void main(){ gl_FragColor = vec4(uCouleur, texture2D(uCarte, gl_PointCoord).a * vA); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 4; p.visible = false;
  p.userData.souffler = (x, z, long, sens) => { p.position.set(x, 0, z); p.rotation.y = sens === 'z' ? Math.PI / 2 : 0; m.uniforms.uLong.value = long / 2; m.uniforms.uAge.value = 0; p.visible = true; };
  p.userData.maj = (dt, hauteurEcran) => { if (!p.visible) return; m.uniforms.uAge.value += dt; m.uniforms.uEchelle.value = hauteurEcran * 0.9; if (m.uniforms.uAge.value > 1.9) p.visible = false; };
  return p;
}

/** Anneau lumineux posé au sol : montre où Eli va, ou attire l'œil vers un endroit. */
export function creerMarqueur(couleur = 0xffb454) {
  const g = new THREE.RingGeometry(0.22, 0.3, 32); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false }));
  m.renderOrder = 6; m.userData.t = 9;
  m.userData.poser = (x, y, z) => { m.position.set(x, y + 0.03, z); m.userData.t = 0; };
  m.userData.maj = (dt) => { m.userData.t += dt; const k = m.userData.t; m.visible = k < 0.9; if (m.visible) { m.scale.setScalar(0.6 + k * 1.6); m.material.opacity = (1 - k / 0.9) * 0.9; } };
  return m;
}
