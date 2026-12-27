// Mini-jeu de pilotage (Chloé) : le Destinée plonge dans une étoile. On vise les passages calmes, en vert d'eau.
// Chaque passage recharge le vaisseau. Un passage raté secoue, mais on ne perd pas : il en arrive d'autres.
import * as THREE from 'three';
import './minijeux.css';
import { el, amortir, borner, attendre, vibrer } from '../noyau/outils.js';
import { Entrees } from '../noyau/entrees.js';
import { Ressources } from '../noyau/ressources.js';
import { creerDestinee, detaillerDestinee } from '../monde/espace.js';

const BRUIT = /* glsl */`float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }`;
const LARG = 11, HAUT = 5.5, ECART = 46, VITESSE = 25;

export function jouerPilotage(app) {
  return new Promise((resoudre) => {
    const scene3d = new THREE.Scene(); scene3d.background = new THREE.Color().setRGB(0.5, 0.1, 0); const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900), geo = [], mats = [];
    const suivre = (g, m) => { geo.push(g); mats.push(m); return new THREE.Mesh(g, m); };
    // La surface de l'étoile, dessous et dessus : on vole entre deux couches de plasma.
    const plasma = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uZ: { value: 0 }, uHaut: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; varying vec3 vP; uniform float uT, uZ, uHaut; ${BRUIT}
        void main(){ vec2 q = vec2(vP.x, vP.z - uZ) * 0.045; vec2 d = vec2(fbm(q * 1.7 + uT * 0.12), fbm(q * 1.7 + 9.0 - uT * 0.1)); float c = fbm(q + d * 1.9); float cel = 1.0 - abs(2.0 * fbm(q * 3.1 + d * 2.2 + uT * 0.15) - 1.0);
          float v = smoothstep(0.25, 0.8, c * 0.65 + cel * 0.42); vec3 col = mix(vec3(0.07, 0.004, 0.0), vec3(0.42, 0.055, 0.0), v); col = mix(col, vec3(1.25, 0.42, 0.02), smoothstep(0.72, 1.0, v));
          float loin = smoothstep(40.0, 330.0, length(vP.xz)); col = mix(col, vec3(0.5, 0.1, 0.0), loin); gl_FragColor = vec4(col * mix(1.0, 0.5, uHaut * (1.0 - loin)), 1.0); }` });
    const bas = suivre(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), plasma); bas.position.y = -13; scene3d.add(bas);
    const plasmaH = plasma.clone(); plasmaH.uniforms.uHaut.value = 1; const haut = suivre(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), plasmaH); haut.position.y = 30; scene3d.add(haut);
    // Le vaisseau, vu de derrière.
    const v = creerDestinee(), porteur = new THREE.Group(); detaillerDestinee(v, Ressources.pour(app.moteur.rendu)); v.scale.setScalar(0.5); porteur.add(v); scene3d.add(porteur); v.userData.materiaux.lueur.color.setRGB(1, 0.7, 0.35).multiplyScalar(4);
    scene3d.add(new THREE.HemisphereLight(0xffa860, 0xff5a18, 1.1)); const sol = new THREE.DirectionalLight(0xffd9a0, 3); sol.position.set(4, 8, -10); scene3d.add(sol);
    // Filaments qui filent.
    const nb = 420, pos = new Float32Array(nb * 6), gl = new THREE.BufferGeometry(); for (let i = 0; i < nb; i++) { const a = Math.random() * 6.3, r = 5 + Math.random() * 26, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.6 + 3, z = -Math.random() * 240 + 20; pos.set([x, y, z, x, y, z - 2 - Math.random() * 6], i * 6); }
    gl.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const ml = new THREE.LineBasicMaterial({ color: new THREE.Color(2.2, 1.2, 0.5), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }); const filets = new THREE.LineSegments(gl, ml); filets.frustumCulled = false; geo.push(gl); mats.push(ml); scene3d.add(filets);
    // Les passages calmes.
    const gAnneau = new THREE.TorusGeometry(3.1, 0.09, 8, 48), gVoile = new THREE.RingGeometry(2.2, 3.1, 48); geo.push(gAnneau, gVoile);
    const passages = Array.from({ length: 5 }, (_, i) => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.6, 2.2) }), mv = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.4, 1.2), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); mats.push(m, mv); g.add(new THREE.Mesh(gAnneau, m), new THREE.Mesh(gVoile, mv)); g.userData = { m, mv }; g.position.z = -70 - i * ECART; scene3d.add(g); return g; });
    let phase = Math.random() * 9, rang = 0; const placer = (g) => { phase += 0.55 + Math.random() * 0.5; rang++; g.position.x = Math.sin(phase) * LARG * 0.8; g.position.y = 0.5 + Math.sin(phase * 1.63) * HAUT * 0.7; g.userData.passe = false; g.userData.m.color.setRGB(0.35, 2.6, 2.2); g.scale.setScalar(1); }; passages.forEach(placer);
    // Interface.
    const jauge = el('i'), txt = el('small', { texte: 'Énergie · 3 %' }), aide = el('div.aide', { texte: 'Passe dans les anneaux. Flèches, ZQSD, souris ou doigt.' }), ecran = el('div.pilotage', { 'data-mj': 'pilotage' }, [el('div.haut', null, [txt, el('div.barre', null, [jauge])]), aide]); app.racine.append(ecran);
    app.scene?.hud?.racine.style.setProperty('visibility', 'hidden');
    const entrees = new Entrees(ecran), but = new THREE.Vector2(0, 0.5), p = new THREE.Vector2(0, 0.5), vit = new THREE.Vector2(); let energie = 3, choc = 0, fini = false, t0 = null, souris = false;
    const viser = (e) => { const r = ecran.getBoundingClientRect(); souris = true; but.set(((e.clientX - r.left) / r.width * 2 - 1) * LARG * 1.25, (-(e.clientY - r.top) / r.height * 2 + 1) * HAUT * 1.3 + 0.6); }; ecran.addEventListener('pointermove', viser); ecran.addEventListener('pointerdown', viser);
    setTimeout(() => aide.classList.add('parti'), 5000); const son = app.audio.boucle('grondement', { volume: 0.25, bus: 'effets' });
    const mettre = (e) => { energie = borner(e, 0, 100); jauge.style.width = energie + '%'; txt.textContent = `Énergie · ${Math.round(energie)} %`; if (energie >= 100 && !fini) gagner(); };
    const scene = { nom: 'pilotage', scene3d, camera, bloom: { force: 0.4, rayon: 0.6, seuil: 1.1 }, exposition: 0.9, vignette: 1,
      redimensionner(l, h) { camera.fov = l / h > 1.2 ? 58 : 74; },
      maj(dt, t) {
        if (t0 === null) t0 = t; const k = t - t0, a = entrees.axe(); plasma.uniforms.uT.value = plasmaH.uniforms.uT.value = k; plasma.uniforms.uZ.value = plasmaH.uniforms.uZ.value = k * VITESSE;
        if (Math.hypot(a.x, a.y) > 0.1 && !entrees.stick) { if (souris) { but.copy(p); souris = false; } but.x += a.x * dt * 17; but.y += a.y * dt * 13; }
        but.x = borner(but.x, -LARG, LARG); but.y = borner(but.y, -HAUT, HAUT + 1.5); const ax = p.x, ay = p.y; p.x = amortir(p.x, but.x, 5, dt); p.y = amortir(p.y, but.y, 5, dt); if (dt > 0) vit.set((p.x - ax) / dt, (p.y - ay) / dt);
        porteur.position.set(p.x, p.y, 0); porteur.rotation.z = amortir(porteur.rotation.z, borner(-vit.x * 0.055, -0.8, 0.8), 6, dt); porteur.rotation.x = amortir(porteur.rotation.x, borner(vit.y * 0.03, -0.35, 0.35), 6, dt); porteur.rotation.y = amortir(porteur.rotation.y, borner(-vit.x * 0.02, -0.3, 0.3), 6, dt);
        const A = gl.attributes.position.array; for (let i = 0; i < nb; i++) { A[i * 6 + 2] += dt * VITESSE * 4; A[i * 6 + 5] += dt * VITESSE * 4; if (A[i * 6 + 5] > 20) { A[i * 6 + 2] -= 260; A[i * 6 + 5] -= 260; } } gl.attributes.position.needsUpdate = true;
        for (const g of passages) {
          g.position.z += dt * VITESSE; g.rotation.z = k * 0.6; g.userData.mv.opacity = 0.25 + 0.12 * Math.sin(k * 6);
          if (!g.userData.passe && g.position.z > 0) { g.userData.passe = true; const d = Math.hypot(g.position.x - p.x, g.position.y - p.y); if (d < 2.9) { mettre(energie + 8.1); g.userData.m.color.setRGB(1.3, 1.9, 1.6); app.audio.jouer('courant', { volume: 0.5, hauteur: 0.8 + energie * 0.006 }); } else { choc = 1; vibrer(60, app.reglages); app.audio.jouer('grondement', { volume: 0.5, hauteur: 1.3 }); } }
          if (g.userData.passe) g.scale.multiplyScalar(1 + dt * 1.5); if (g.position.z > 14) { g.position.z -= ECART * passages.length; placer(g); }
        }
        choc = amortir(choc, 0, 2.5, dt); const s = 0.03 + choc * 0.35; camera.position.set(p.x * 0.72 + Math.sin(t * 43) * s, p.y * 0.7 + 2.6 + Math.sin(t * 57) * s, 10.5); camera.lookAt(p.x * 0.85, p.y * 0.85 + 0.6, -14); camera.rotation.z += porteur.rotation.z * 0.12;
      } };
    const revenir = app.moteur.intermede(scene); app.fondu(false, { blanc: true, duree: 700 });
    async function gagner() {
      fini = true; await attendre(600); await app.fondu(true, { blanc: true, duree: 900 }); son.arreter(0.6); entrees.liberer(); ecran.remove(); app.scene?.hud?.racine.style.removeProperty('visibility'); revenir();
      for (const g of geo) g.dispose(); for (const m of mats) m.dispose(); plasmaH.dispose(); v.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); resoudre(true);
    }
    window.__minijeu = { nom: 'pilotage', etat: () => { const g = passages.filter((q) => !q.userData.passe).sort((q, r) => r.position.z - q.position.z)[0]; return { energie, x: p.x, y: p.y, bx: but.x, by: but.y, cx: g.position.x, cy: g.position.y }; }, resoudre: () => mettre(100), abandonner: () => mettre(100) };
  });
}
