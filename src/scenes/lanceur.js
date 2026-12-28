// Le lanceur : la porte des étoiles, seule sur un pont ouvert sur l'espace. Le Destinée passe derrière l'anneau.
// Chaque choix du menu fait tourner l'anneau et allume un verrou ; commencer une partie ouvre la porte, et on la traverse.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { el, attendre, amortir } from '../noyau/outils.js';
import { Sauvegarde } from '../noyau/sauvegarde.js';
import { Ressources } from '../noyau/ressources.js';
import { creerDestinee, detaillerDestinee, fabriquerCiel, etoilesVives } from '../monde/espace.js';
import { PorteEtoiles, VERROUS } from '../monde/porte-etoiles.js';
import { matiereKit, lueur, U } from '../monde/materiaux.js';
import { bouton, montrer, confirmer, basculerPleinEcran } from '../ui/kit.js';
import { ouvrirReglages } from '../ui/reglages-ui.js';
import { texteEnGlyphes, glyphesHasard } from '../ui/glyphes.js';

const CENTRE = 2.86; // hauteur du centre de l'anneau

/** Le pont : un métal sombre et mouillé, qui renvoie une image tremblée de la porte. */
function creerPont(sol, densite) {
  const pont = new Reflector(new THREE.PlaneGeometry(60, 26), {
    textureWidth: Math.round(900 * densite), textureHeight: Math.round(506 * densite), multisample: 0,
    shader: {
      name: 'Pont', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tSol: { value: null }, tNor: { value: null }, uPorte: { value: 0 }, uTemps: { value: 0 } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vP; void main(){ vR = textureMatrix * vec4(position, 1.0); vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`uniform sampler2D tDiffuse, tSol, tNor; uniform float uPorte, uTemps; varying vec4 vR; varying vec3 vP;
        void main(){
          vec2 u = vP.xz * 0.25; vec3 s = texture2D(tSol, u).rgb, n = texture2D(tNor, u).xyz * 2.0 - 1.0; float d = length(vP.xz - vec2(0.0, 1.0));
          vec2 r = vR.xy / vR.w + n.xy * 0.018; float flou = 0.0016 + 0.0009 * abs(vP.z); vec3 m = vec3(0.0);
          for (int i = -2; i <= 2; i++) m += texture2D(tDiffuse, r + vec2(0.35 * float(i), float(i)) * flou).rgb; m /= 5.0;
          vec3 v = normalize(cameraPosition - vP); float fr = 0.16 + 0.84 * pow(1.0 - max(v.y, 0.0), 4.0);
          vec3 c = s * (vec3(0.05, 0.075, 0.1) + vec3(0.16, 0.46, 0.95) * uPorte * exp(-d * 0.32) * 1.6) + m * fr * (0.55 + 0.45 * dot(s, vec3(0.6)));
          gl_FragColor = vec4(c, smoothstep(30.0, 16.0, abs(vP.x))); }`,
    },
  });
  pont.material.transparent = true; pont.material.uniforms.tSol.value = sol.couleur; pont.material.uniforms.tNor.value = sol.normale;
  pont.rotation.x = -Math.PI / 2; pont.position.set(0, 0, 7.5); return pont;
}

/** Un arceau du pont : un gros anneau à gradins, avec des nervures. */
function arceau() {
  const g = new THREE.LatheGeometry([[2.8, -0.22], [2.86, -0.3], [2.98, -0.3], [3.0, -0.24], [3.1, -0.24], [3.12, -0.3], [3.2, -0.3], [3.26, -0.18], [3.26, 0.18], [3.2, 0.3], [3.12, 0.3], [3.1, 0.24], [3.0, 0.24], [2.98, 0.3], [2.86, 0.3], [2.8, 0.22], [2.8, -0.22]].map(([r, y]) => new THREE.Vector2(r, y)), 96).toNonIndexed(); g.rotateX(Math.PI / 2); g.computeVertexNormals();
  const morceaux = [g]; for (let i = 0; i < 36; i++) for (const z of [-0.27, 0.27]) { const b = new THREE.BoxGeometry(0.09, 0.42, 0.12).toNonIndexed(); b.translate(0, 3.04, z); b.rotateZ(i * Math.PI / 18); morceaux.push(b); }
  return mergeGeometries(morceaux);
}

/** De la brume basse : quelques grands voiles qui glissent lentement. */
function creerBrume() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTemps: { value: 0 }, uPorte: { value: 0 } },
    vertexShader: 'varying vec2 vU; varying float vI; void main(){ vU = uv; vI = float(gl_InstanceID); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vU; varying float vI; uniform float uTemps, uPorte;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 p = vU * vec2(7.0, 2.0) + vec2(uTemps * (0.05 + vI * 0.012) + vI * 9.0, uTemps * 0.02); float k = n(p) * 0.6 + n(p * 2.3) * 0.3 + n(p * 5.1) * 0.1;
        k = smoothstep(0.35, 0.9, k) * smoothstep(0.0, 0.12, vU.y) * pow(clamp(1.0 - vU.y, 0.0, 1.0), 1.8) * smoothstep(0.0, 0.2, vU.x) * smoothstep(1.0, 0.8, vU.x); gl_FragColor = vec4(mix(vec3(0.22, 0.3, 0.38), vec3(0.25, 0.6, 1.0), uPorte) * k * 0.34, 1.0); }` });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(34, 1.9), m, 5), o = new THREE.Object3D(); im.frustumCulled = false;
  for (let i = 0; i < 5; i++) { o.position.set((i % 2 ? 2 : -2), 0.93, -3.4 + i * 1.9); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } return im;
}

export async function creer(app) {
  const { moteur, audio } = app, res = Ressources.pour(moteur.rendu), p = moteur.profil;
  const [kit, usure, sol] = await Promise.all([res.kit(), res.matiere('usure', 4), res.matiere('sol', p.aniso)]);
  U.uCoupeActif.value = 0; U.uCarteForce.value = 0;
  const scene3d = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 2000);
  const ciel = fabriquerCiel(moteur.rendu, { taille: moteur.mobile ? 512 : 1024, centre: new THREE.Vector3(0.24, 0.2, -1), inclinaison: 0.5, etendue: 0.62, force: 1.15 });
  scene3d.background = ciel; scene3d.environment = ciel; scene3d.environmentIntensity = 1.1;
  const etoiles = etoilesVives(200, 700); scene3d.add(etoiles);

  // ----- La porte -----
  const mat = matiereKit(usure), porte = new PorteEtoiles(kit, mat, { coupe: false, pied: CENTRE - 2.5 }); scene3d.add(porte.groupe); porte.veiller(0.12);
  // Deux arceaux géants encadrent le pont : la même forme que l'anneau, noire, à contre-jour.
  const mArceau = new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.85, roughness: 0.45, envMapIntensity: 0.8 });
  const gArceau = arceau(); for (const [z, e] of [[4.6, 2.15], [-3.2, 1.95]]) { const a = new THREE.Mesh(gArceau, mArceau); a.scale.set(e, e, 1.6); a.position.set(0, CENTRE - 1.2, z); scene3d.add(a); }
  const veille = lueur('#ffb060', 2.2), rampe = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.03, 0.42), veille, 14), o = new THREE.Object3D();
  for (let i = 0; i < 14; i++) { o.position.set((i % 2 ? 1 : -1) * 1.75, 0.02, 1.4 + (i >> 1) * 0.95); o.updateMatrix(); rampe.setMatrixAt(i, o.matrix); } scene3d.add(rampe);
  const pont = creerPont(sol, moteur.mobile ? 0.6 : 1); scene3d.add(pont); const brume = creerBrume(); scene3d.add(brume);
  // Lumières : la galaxie en contre-jour froid, une rampe chaude au sol, un peu de face pour lire le relief.
  const contre = new THREE.DirectionalLight(0x9fd0ff, 4.2); contre.position.set(3, 6, -9); scene3d.add(contre);
  const chaude = new THREE.SpotLight(0xffa860, 130, 22, 0.62, 0.8, 1.6); chaude.position.set(-5.5, 0.6, 6.5); chaude.target.position.set(0.5, 3.2, 0); scene3d.add(chaude, chaude.target);
  const froide = new THREE.SpotLight(0x6fc4e8, 75, 22, 0.6, 0.9, 1.6); froide.position.set(6, 5.5, 6); froide.target.position.set(-0.5, 2.6, 0); scene3d.add(froide, froide.target);

  // ----- Le Destinée, au loin derrière l'anneau -----
  const vaisseau = creerDestinee(); detaillerDestinee(vaisseau, res).then(() => vaisseau.traverse((x) => x.layers.set(1))); vaisseau.scale.setScalar(2.1); scene3d.add(vaisseau); camera.layers.enable(1); const eclat = new THREE.PointLight(0xd8e6ff, 2300, 60, 1.6); eclat.position.set(-16, 27, -26); scene3d.add(eclat); const flanc = new THREE.PointLight(0xffa860, 1500, 42, 1.6); flanc.position.set(16, 2, -34); scene3d.add(flanc); // calque 1 : ce qui n'a pas besoin de se refléter dans le pont

  // ----- Interface -----
  const lettres = [...'DESTINÉ'].map((l) => el('span', { texte: l }));
  const amorce = el('div.amorce'), chapitre = el('div.chapitre', { texte: 'La suite de la saison 2' });
  const menu = el('nav.menu', { 'aria-label': 'Menu principal' });
  const ecran = el('div.ecran.lanceur', null, [
    el('div.cadre', { 'aria-hidden': 'true' }, [el('i'), el('i'), el('i'), el('i')]),
    el('div.marge.gauche', { 'aria-hidden': 'true', html: `<span class="glyphes">${glyphesHasard(9, 12)}</span>` }), el('div.marge.droite', { 'aria-hidden': 'true', html: `<span class="glyphes">${glyphesHasard(9, 47)}</span>` }),
    amorce,
    bouton('Plein écran', { classe: 'plein-ecran', icone: 'plein', action: () => basculerPleinEcran(app) }),
    el('div.bas', null, [el('div.tete', null, [el('h1', { 'aria-label': 'DESTINÉ' }, lettres), chapitre]), menu, el('div.pied', { texte: 'Jeu de fan, gratuit, sans lien officiel · Suite imaginée de Stargate Universe' })]),
  ]);

  let cap = 0, choix = -1, pris = false, force = 0, avance = 0, approche = 0;
  /** Un choix est regardé : l'anneau tourne jusqu'à lui, son verrou s'allume. */
  const viser = (i) => {
    if (pris || i === choix) return; choix = i; cap = i < 0 ? cap : -i * 0.7 - 0.35;
    const v = [0, 8, 1, 7][i]; for (let k = 0; k < 9; k++) porte.allumerChevron(k, i >= 0 && (k === v || k === (9 - v) % 9)); if (i >= 0) audio.jouer('ui_survol', { volume: 0.25 });
  };
  const peuplerMenu = () => {
    const suite = Sauvegarde.existe();
    menu.replaceChildren(...[
      suite ? bouton('Continuer', { classe: 'principal', glyphe: 2, action: () => partir(() => app.continuer()) }) : null,
      bouton('Nouvelle partie', { classe: suite ? '' : 'principal', glyphe: 13, action: nouvelle }),
      bouton('Réglages', { glyphe: 17, action: () => ouvrirReglages(app) }),
      bouton('Crédits', { glyphe: 26, action: credits }),
    ].filter(Boolean));
    [...menu.children].forEach((b, i) => { b.addEventListener('pointerenter', () => viser(i)); b.addEventListener('focus', () => viser(i)); });
    if (suite) import('../histoire/partie.js').then(({ CHAPITRE }) => { const e = CHAPITRE.etapes[(Sauvegarde.lire()?.etape || 0)]; if (e?.titre) menu.firstChild.append(el('small', { texte: e.titre })); }).catch(() => {});
  };
  async function nouvelle() {
    if (Sauvegarde.existe()) {
      const ok = await confirmer(app, { titre: 'Nouvelle partie', texte: 'Une partie est déjà sauvegardée. Si tu recommences, elle sera effacée.', oui: 'Recommencer', non: 'Garder ma partie', danger: true });
      if (!ok) return;
    }
    Sauvegarde.effacer(); partir(() => app.aller('intro', { blanc: true, duree: 380 }));
  }
  /** Les verrous s'enclenchent, l'horizon jaillit, et on passe à travers. */
  async function partir(suite) {
    if (pris) return; pris = true; ecran.classList.add('parti'); porte.veiller(0.7);
    for (let i = 0; i < 9; i++) porte.allumerChevron(i, false);
    for (const [k, i] of VERROUS.entries()) { if (!vivant) return; porte.vitesseAnneau = k % 2 ? -2.6 : 2.6; porte.fermerVerrou(i, audio, k); approche = (k + 1) / VERROUS.length; await attendre(170); }
    porte.vitesseAnneau = 0; porte.ouvrir(audio); await attendre(1150); avance = 1; await attendre(650); if (vivant) suite();
  }
  async function credits() {
    const { default: html } = await import('../donnees/credits.js');
    let fermer;
    const e = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Crédits' }, [
      el('div.panneau.fenetre', null, [
        el('div.entete', null, [el('h2.titre-ecran', { texte: 'Crédits' }), bouton('', { classe: 'rond', icone: 'fermer', titre: 'Fermer', action: () => fermer() })]),
        el('div.corps.credits', { html }),
      ]),
    ]);
    fermer = montrer(app.racine, e, audio);
  }

  let fermerEcran = null, vivant = true;
  async function sequenceTitre() {
    // Le vieux système redémarre : une ligne en glyphes, puis sa traduction, puis le titre.
    amorce.innerHTML = `<span class="glyphes">${texteEnGlyphes('systeme en veille')}</span>`; await attendre(700); if (!vivant) return;
    amorce.textContent = 'Système en veille · réveil demandé';
    lettres.forEach((s, i) => {
      const rang = Math.abs(i - 3); s.style.animationDelay = `${0.2 + rang * 0.2}s`; // du centre vers les bords
      setTimeout(() => { if (vivant) audio.jouer('etincelle', { volume: 0.14, hauteur: 0.7 + rang * 0.08 }); }, 200 + rang * 200);
    });
    await attendre(1000); if (!vivant) return; chapitre.classList.add('visible'); await attendre(300); if (!vivant) return; menu.classList.add('visible');
  }

  let t0 = 0, zoom = 0; const souris = { x: 0, y: 0, vx: 0, vy: 0 };
  const suivre = (e) => { if (e.pointerType !== 'mouse') return; souris.vx = (e.clientX / innerWidth) * 2 - 1; souris.vy = (e.clientY / innerHeight) * 2 - 1; };
  return {
    nom: 'lanceur', scene3d, camera,
    bloom: { force: 0.42, rayon: 0.65, seuil: 0.95 }, exposition: 1.1, vignette: 0.9,
    entrer() {
      t0 = moteur.temps; window.addEventListener('pointermove', suivre, { passive: true });
      peuplerMenu(); fermerEcran = montrer(app.racine, ecran, null, null); sequenceTitre();
      audio.musique('menu'); audio.ambiance(null);
    },
    sortir() { vivant = false; window.removeEventListener('pointermove', suivre); fermerEcran?.(null); porte.liberer(); },
    redimensionner(l, h) { camera.fov = l / h > 1.2 ? 40 : 62; },
    maj(dt, t) {
      const k = t - t0; souris.x = amortir(souris.x, souris.vx, 2, dt); souris.y = amortir(souris.y, souris.vy, 2, dt);
      const arrivee = 1 - Math.pow(1 - Math.min(1, k / 5), 3); zoom = amortir(zoom, approche, 2.2, dt); if (avance) avance = Math.min(3, avance + dt * 2.6);
      const plonge = avance ? Math.pow((avance - 1) / 2, 2) : 0;
      camera.position.set((Math.sin(k * 0.09) * 0.55 + souris.x * 0.55) * (1 - zoom * 0.8), 1.35 + (1 - arrivee) * 0.7 - souris.y * 0.18 + (CENTRE - 1.35) * Math.max(plonge, zoom * 0.55), 11.4 + (1 - arrivee) * 3.2 - zoom * 1.6 - plonge * 10.4);
      camera.lookAt(0, 2.05 + (CENTRE - 2.05) * Math.max(zoom, plonge), 0);
      // L'anneau cherche le glyphe du choix regardé.
      if (!pris) porte.anneau.rotation.z = amortir(porte.anneau.rotation.z, cap + Math.sin(k * 0.12) * 0.05, 1.6, dt);
      porte.maj(dt, t, moteur.hauteur * moteur.densite); force = amortir(force, porte.active ? 1 : 0, 3, dt);
      vaisseau.position.set(-1.5 + Math.sin(k * 0.05) * 5.0, 7.6 + Math.sin(k * 0.21) * 0.25, -46); vaisseau.rotation.set(0.62 + Math.sin(k * 0.1) * 0.03, -2.02 + k * 0.004, 0.16 + Math.sin(k * 0.13) * 0.03); vaisseau.visible = !porte.active;
      const u = pont.material.uniforms; u.uPorte.value = force; brume.material.uniforms.uTemps.value = t; brume.material.uniforms.uPorte.value = force;
      etoiles.material.uniforms.uTemps.value = t; etoiles.material.uniforms.uTaille.value = 3 * moteur.densite;
      vaisseau.userData.materiaux.lueur.color.setRGB(1.0, 0.55, 0.22).multiplyScalar(2.8 + Math.sin(k * 1.7) * 0.5);
      veille.color.copy(veille.userData.couleur).multiplyScalar(1.5 + 0.7 * Math.sin(k * 1.4));
    },
    liberer() {
      ciel.dispose(); gArceau.dispose(); pont.dispose(); pont.geometry.dispose(); brume.geometry.dispose(); brume.material.dispose(); rampe.geometry.dispose(); etoiles.geometry.dispose(); mat.dispose(); mArceau.dispose();
      vaisseau.traverse((x) => { if (x.isMesh && !x.geometry.userData.partage) x.geometry.dispose(); });
      for (const m of Object.values(vaisseau.userData.materiaux)) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }
    },
  };
}
