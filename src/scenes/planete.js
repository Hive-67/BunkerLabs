// La planète des dunes : terrain généré, soleil blanc, porte posée sur une plateforme de pierre.
// Eli cherche du calcaire dans les taches blanches (certaines sont des pièges : gypse ou sel).
import * as THREE from 'three';
import monde from '../donnees/planete.json';
import { Exploration } from './exploration.js';
import { Ressources } from '../noyau/ressources.js';
import { attendre, alea, fbm2, lisseEntre, borner, vibrer } from '../noyau/outils.js';
import { U, matiereKit } from '../monde/materiaux.js';
import { Fabrique } from '../monde/accessoires.js';
import { PorteEtoiles } from '../monde/porte-etoiles.js';
import { Joueur } from '../monde/joueur.js';
import { creerPoussiere } from '../monde/particules.js';
import { CHAPITRE } from '../histoire/partie.js';
import { bouton } from '../ui/kit.js';
import { Telecommande } from '../ui/telecommande.js';
import '../minijeux/minijeux.css';

const T = CHAPITRE.planete;

/** Hauteur du sable en (x, z) : de longues dunes, à plat autour de la porte. */
export function hauteur(x, z) {
  const d = Math.hypot(x, z), w = fbm2(x * 0.004 + 3.1, z * 0.004 + 7.7, 3, 7) * 60;
  const a = Math.sin(x * 0.052 + z * 0.021 + w * 0.13), b = Math.sin(x * 0.11 - z * 0.16 + w * 0.2);
  let y = Math.pow(1 - Math.abs(a), 1.5) * 6.5 + Math.pow(1 - Math.abs(b), 2.0) * 1.1 + (fbm2(x * 0.012, z * 0.012, 4, 3) - 0.5) * 4 + (fbm2(x * 0.06, z * 0.06, 2, 9) - 0.5) * 0.5;
  return y * lisseEntre(9, 46, d);
}

/** Le sol sous les pieds : le sable, ou les marches de pierre devant la porte. */
const solMarche = (x, z) => { const d = Math.hypot(x, z); return d < 7 ? 0.22 : d < 8.2 ? 0.07 : Math.max(hauteur(x, z), d < 9.4 ? -0.08 : -99); };

/** La télécommande du kino marche quand on voit la porte de près : en mètres. */
const PORTEE_TELECOMMANDE = 26;

export async function creer(app, options = {}) {
  if (!app.partie) { const { Partie } = await import('../histoire/partie.js'); app.partie = new Partie(app, null); app.partie.allerEtape(13); }
  const s = new Planete(app); await s.charger(options); return s;
}

class Planete extends Exploration {
  constructor(app) {
    super(app, 'planete');
    this.bloom = { force: 0.32, rayon: 0.6, seuil: 1.15 }; this.exposition = 0.92; this.vignette = 0.75;
    this.zones = []; this._tPensee = 55; this._iPensee = 0;
  }
  async charger() {
    const { app, moteur } = this, res = Ressources.pour(moteur.rendu), p = moteur.profil;
    app.chargement(0.1, 'Traversée de la porte');
    const [sable, pierre, roche, usure, kit, gEli] = await Ressources.suivre([res.matiere('sable', p.aniso), res.matiere('pierre', p.aniso), res.matiere('roche', p.aniso), res.matiere('usure', 2), res.kit(), res.gltf('modeles/eli.glb')], (k) => app.chargement(0.1 + k * 0.5, 'Traversée de la porte'));
    U.uCarteForce.value = 0; // pas de carte de lumière ici
    const sc = this.scene3d, R = alea(31), etat = this.partie.etat;
    etat.zonesFaites = etat.zonesFaites || []; etat.zonesTestees = etat.zonesTestees || [];

    // ----- Ciel, soleil, brume de chaleur -----
    const brume = new THREE.Color(1.02, 0.78, 0.54);
    this.camera.far = 1200; this.camera.updateProjectionMatrix(); sc.background = brume; sc.fog = new THREE.Fog(brume, 60, 520);
    const dirSoleil = new THREE.Vector3(0.62, 0.6, 0.5).normalize();
    const ciel = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSoleil: { value: dirSoleil } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uSoleil;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        float f4(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.1 + 7.3; a *= 0.5; } return s; }
        // Une géante gazeuse et son anneau, pâles dans le jour.
        vec4 astre(vec3 d, vec3 c, float R, float bandes, vec3 ca, vec3 cb){ vec3 ax = normalize(cross(vec3(0.0, 1.0, 0.0), c)), ay = cross(c, ax); vec2 q = vec2(dot(d, ax), dot(d, ay)) / R; if (dot(d, c) < 0.0) return vec4(0.0);
          float r = length(q); vec4 o = vec4(0.0); if (r < 1.0) { vec3 nn = vec3(q, sqrt(1.0 - r * r)); vec3 so = normalize(vec3(dot(uSoleil, ax), dot(uSoleil, ay), 0.35)); float l = smoothstep(-0.15, 0.9, dot(nn, so)), b = 0.5 + 0.5 * sin((q.y * 0.92 + q.x * 0.38) * bandes + f4(q * 3.0) * 3.0); o = vec4(mix(ca, cb, b), l * smoothstep(1.0, 0.985, r) * 0.62); }
          return o; }
        void main(){ vec3 d = normalize(vD); float y = clamp(d.y, 0.0, 1.0), s = max(dot(d, uSoleil), 0.0);
          vec3 c = mix(vec3(1.02, 0.78, 0.54), vec3(0.62, 0.68, 0.72), smoothstep(0.0, 0.2, y)); c = mix(c, vec3(0.13, 0.30, 0.58), smoothstep(0.1, 0.75, y));
          vec3 cg = normalize(vec3(-0.55, 0.36, -0.95)); vec4 g = astre(d, cg, 0.25, 17.0, vec3(0.95, 0.74, 0.56), vec3(0.72, 0.52, 0.46)); c = mix(c, g.rgb, g.a);
          { vec3 ax = normalize(cross(vec3(0.0, 1.0, 0.0), cg)), ay = cross(cg, ax); vec2 q = vec2(dot(d, ax), dot(d, ay)) / 0.25; q = mat2(0.924, 0.383, -0.383, 0.924) * q; float r = length(vec2(q.x, q.y * 5.5)); float an = smoothstep(1.35, 1.42, r) * smoothstep(2.25, 2.15, r) * (0.35 + 0.65 * n(vec2(r * 26.0, 1.0))) * step(0.0, dot(d, cg)); if (length(q) < 1.0 && q.y > 0.0) an = 0.0; c = mix(c, vec3(0.98, 0.86, 0.72), an * 0.5); }
          vec4 l = astre(d, normalize(vec3(0.85, 0.52, -0.7)), 0.045, 4.0, vec3(0.9, 0.88, 0.86), vec3(0.75, 0.74, 0.76)); c = mix(c, l.rgb, l.a);
          vec2 pn = d.xz / (0.12 + y) * 0.9; float nu = f4(pn * vec2(0.7, 2.2) + f4(pn) * 0.8); c = mix(c, vec3(1.05, 0.95, 0.84), smoothstep(0.52, 0.85, nu) * 0.55 * smoothstep(0.04, 0.2, y));
          c += vec3(1.0, 0.9, 0.72) * (pow(s, 1400.0) * 40.0 + pow(s, 60.0) * 0.55 + pow(s, 7.0) * 0.22); gl_FragColor = vec4(c, 1.0); }` }));
    ciel.renderOrder = -2; sc.add(ciel); this.ciel = ciel;
    this.soleil = new THREE.DirectionalLight(0xffe6c0, 5.6); this.soleil.position.copy(dirSoleil).multiplyScalar(120); sc.add(this.soleil, this.soleil.target);
    this.soleil.castShadow = true; const om = this.soleil.shadow; om.mapSize.set(p.ombres >= 1024 ? 2048 : 1024, p.ombres >= 1024 ? 2048 : 1024); om.camera.left = om.camera.bottom = -34; om.camera.right = om.camera.top = 34; om.camera.near = 20; om.camera.far = 260; om.bias = -0.0006; om.normalBias = 0.06;
    this.dirSoleil = dirSoleil;
    sc.add(new THREE.HemisphereLight(0x9fc0ff, 0xd09a5c, 1.7));

    // ----- Terrain -----
    const N = 190, taille = 660, g = new THREE.PlaneGeometry(taille, taille, N, N); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, uv = g.attributes.uv, coul = new Float32Array(pos.count * 3), or = new THREE.Color(1.0, 0.68, 0.38), blanc = { calcaire: new THREE.Color(1.3, 1.32, 1.3), gypse: new THREE.Color(1.26, 1.32, 1.36), sel: new THREE.Color(1.34, 1.4, 1.46) }, c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = hauteur(x, z); pos.setY(i, y); uv.setXY(i, x / 4, z / 4);
      // Les crêtes sont plus claires, les creux plus sombres : le relief se lit d'en haut.
      c.copy(or).multiplyScalar(0.7 + fbm2(x * 0.03, z * 0.03, 3, 5) * 0.14 + Math.min(0.3, y * 0.04));
      for (const zn of monde.zones) { const d = Math.hypot(x - zn.pos[0], z - zn.pos[1]), k = lisseEntre(zn.rayon * 1.2, zn.rayon * 0.7, d + (fbm2(x * 0.25, z * 0.25, 2, 11) - 0.5) * 5); if (k > 0) c.lerp(blanc[zn.type], k * 0.95); }
      coul.set([c.r, c.g, c.b], i * 3);
    }
    g.computeVertexNormals();
    // La hauteur du terrain tel qu'il est dessiné (entre deux points de la grille, c'est une facette, pas la formule).
    const pasT = taille / N, hg = (i, k) => pos.getY(Math.min(N, Math.max(0, k)) * (N + 1) + Math.min(N, Math.max(0, i))), solVu = (x, z) => { const a = (x + taille / 2) / pasT, b = (z + taille / 2) / pasT, i = Math.floor(a), k = Math.floor(b), u = a - i, v = b - k; return u + v < 1 ? hg(i, k) + (hg(i + 1, k) - hg(i, k)) * u + (hg(i, k + 1) - hg(i, k)) * v : hg(i + 1, k + 1) + (hg(i, k + 1) - hg(i + 1, k + 1)) * (1 - u) + (hg(i + 1, k) - hg(i + 1, k + 1)) * (1 - v); };
    const poseSol = (x, z, r) => Math.min(solVu(x, z), solVu(x + r, z), solVu(x - r, z), solVu(x, z + r), solVu(x, z - r)); // le point le plus bas sous un rocher : rien ne flotte
    // On accentue le relief : le versant au soleil est éclairci, le versant à l'ombre assombri.
    const nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) { const k = nor.getX(i) * dirSoleil.x + nor.getY(i) * dirSoleil.y + nor.getZ(i) * dirSoleil.z, f = 0.66 + 0.5 * lisseEntre(0.42, 0.78, k); coul[i * 3] *= f; coul[i * 3 + 1] *= f; coul[i * 3 + 2] *= f * (0.96 + 0.04 * f); }
    g.setAttribute('color', new THREE.BufferAttribute(coul, 3));
    this.terrain = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: sable.couleur, normalMap: sable.normale, roughnessMap: sable.orm, aoMap: sable.orm, metalness: 0, roughness: 1, vertexColors: true, normalScale: new THREE.Vector2(1.3, 1.3) }));
    this.terrain.receiveShadow = true; sc.add(this.terrain);

    // La roche naturelle a sa propre matière : celle de la pierre taillée dessine des joints de maçon.
    const matRoche = (color) => new THREE.MeshStandardMaterial({ map: roche.couleur, normalMap: roche.normale, roughnessMap: roche.orm, metalness: 0, roughness: 1, vertexColors: true, color });
    // ----- La porte, sur sa plateforme de pierre à moitié ensablée -----
    const mPierre = new THREE.MeshStandardMaterial({ map: pierre.couleur, normalMap: pierre.normale, roughnessMap: pierre.orm, aoMap: pierre.orm, metalness: 0, roughness: 1 });
    const mRuine = new THREE.MeshStandardMaterial({ map: pierre.couleur, normalMap: pierre.normale, roughnessMap: pierre.orm, metalness: 0, roughness: 1, vertexColors: true, color: 0xf2cfa2 }), mSable = new THREE.MeshStandardMaterial({ color: 0x3a2716, roughness: 1 });
    const plat = new THREE.Mesh(kit.get('ruine_marches').geo, mRuine); plat.position.y = -0.08; plat.receiveShadow = true; plat.castShadow = true; sc.add(plat);
    const fond = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.3, 48), mSable); fond.position.y = -0.2; fond.receiveShadow = true; sc.add(fond);
    const mKit = matiereKit(usure); mKit.envMapIntensity = 0; mKit.metalness = 0.55;
    const mMetal = new THREE.MeshStandardMaterial({ color: 0x6a5c4c, metalness: 0.7, roughness: 0.5 }), mSombre = new THREE.MeshStandardMaterial({ color: 0x1a1816, metalness: 0.6, roughness: 0.6 }), mLaiton = new THREE.MeshStandardMaterial({ color: 0x8a6430, metalness: 0.85, roughness: 0.4 });
    const lire = (c) => app.reglages.lire(c); this.reperes = [{ x: 0, z: 0, nom: T.noms.porte, get but() { return etat.conteneurs >= 4 && lire('jeu.repere'); } }]; // la porte n'est l'objectif qu'au retour
    this.porteeContour = 60; // désert ouvert : on repère de loin
    this.porte = new PorteEtoiles(kit, mKit, { rayon: 2.5, pied: 0.2 }); this.porte.groupe.position.set(0, 0.22, 0); sc.add(this.porte.groupe); this.porte.ouvrirTout();
    this.porte.groupe.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.ronds = [[-3.2, 0, 1], [3.2, 0, 1]]; // ce qu'on contourne : [x, z, rayon]
    // Les ruines : un cercle de colonnes, deux stèles à l'entrée, des tambours renversés.
    const ruine = (nom, x, z, cap, { e = 1, y = 0, incl = 0, r = 0.8 } = {}) => { const m = new THREE.Mesh(kit.get(nom).geo, mRuine); m.position.set(x, poseSol(x, z, 0.7 * e) + y, z); m.rotation.set(incl, cap, incl * 0.6); m.scale.setScalar(e); m.castShadow = m.receiveShadow = true; sc.add(m); if (r) this.ronds.push([x, z, r * e]); return m; };
    for (let i = 0; i < 12; i++) {
      const a = 0.262 + i * Math.PI / 6, d = 11.6, x = Math.sin(a) * d, z = Math.cos(a) * d; if (i === 0 || i === 11) continue;
      const q = R(); ruine(q < 0.42 ? 'ruine_colonne' : 'ruine_souche', x, z, R() * 6, { incl: (R() - 0.5) * 0.1, y: -0.15 - R() * 0.2, e: 1.05 });
      if (q > 0.42) for (let k = 0; k < 2; k++) { const b = a + (R() - 0.5) * 0.4, dd = d + 1.8 + R() * 4; ruine('ruine_tambour', Math.sin(b) * dd, Math.cos(b) * dd, R() * 6, { incl: (R() - 0.5) * 0.3, y: -0.18, r: 0.9 }); }
    }
    ruine('ruine_stele', -4.4, 11.4, 0.25, { r: 0.95, incl: 0.05 }); ruine('ruine_stele', 4.6, 11.2, -0.3, { r: 0.95, incl: -0.07 });
    for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = 14 + R() * 22; ruine('ruine_dalle', Math.sin(a) * d, Math.cos(a) * d, R() * 6, { e: 0.8 + R() * 0.7, y: -0.2 - R() * 0.15, incl: (R() - 0.5) * 0.5, r: 1 }); }
    // Au loin, des mesas usées ferment l'horizon.
    { const o = new THREE.Object3D(), n = 26, mMesa = matRoche(0xf2cfa2); for (const nom of ['roche_a', 'roche_b', 'roche_c']) { const im = new THREE.InstancedMesh(kit.get(nom).geo, mMesa, n); for (let i = 0; i < n; i++) { const a = R() * 6.283, d = 285 + R() * 45, e = 14 + R() * 26; o.position.set(Math.sin(a) * d, hauteur(Math.sin(a) * d, Math.cos(a) * d) - 6, Math.cos(a) * d); o.rotation.set(0, R() * 6, 0); o.scale.set(e * (1 + R()), e * (0.5 + R() * 0.7), e * (1 + R())); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.frustumCulled = false; sc.add(im); } }
    sc.environment = null;

    // ----- Taches blanches : rochers clairs et croûtes -----
    const fab = this.fab = new Fabrique(kit, { metal: mMetal, sombre: mSombre, laiton: mLaiton, kit: mKit });
    const mRoche = matRoche(new THREE.Color(1.95, 1.88, 1.75));
    const modelesRoche = { calcaire: ['roche_a', 'roche_b', 'roche_c'], gypse: ['roche_plate', 'roche_c', 'cristaux'], sel: ['roche_plate', 'cristaux'] };
    for (const zn of monde.zones) {
      const groupe = new THREE.Group(), n = zn.type === 'sel' ? 6 : 9, maillages = [];
      for (let i = 0; i < n; i++) {
        const a = R() * Math.PI * 2, d = Math.sqrt(R()) * zn.rayon * 0.8, x = zn.pos[0] + Math.cos(a) * d, z = zn.pos[1] + Math.sin(a) * d;
        const m = new THREE.Group(); m.add(new THREE.Mesh(kit.get(R.choix(modelesRoche[zn.type])).geo, mRoche)); m.scale.setScalar(zn.type === 'sel' ? 1.0 + R() * 1.4 : 0.8 + R() * 2.0);
        const cap = R() * 6; this.ronds.push([x, z, 0.5 * m.scale.x + 0.3]); if (zn.type !== 'calcaire') m.scale.y *= 0.7; groupe.add(m);
        // Couché dans la pente, un peu enfoncé dans le sable : ni en l'air, ni enterré.
        const p = 0.45 * m.scale.x, pente = new THREE.Vector3(solVu(x - p, z) - solVu(x + p, z), 2 * p, solVu(x, z - p) - solVu(x, z + p)).normalize();
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pente).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), cap)); const tour = (solVu(x - p, z) + solVu(x + p, z) + solVu(x, z - p) + solVu(x, z + p)) / 4; m.position.set(x, Math.min(solVu(x, z), tour) - 0.07 * m.scale.y - 0.04, z); // sur une crête, le tour est plus bas que le milieu
        m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; maillages.push(o); } });
      }
      sc.add(groupe);
      const y = hauteur(zn.pos[0], zn.pos[1]);
      const zone = { ...zn, groupe, y, faite: etat.zonesFaites.includes(zn.id), testee: etat.zonesTestees.includes(zn.id) };
      // Un petit fanion planté quand la tache a été testée.
      zone.fanion = this._fanion(zone); sc.add(zone.fanion);
      this.zones.push(zone);
      groupe.updateMatrixWorld(true);
      this.ajouterInteractif({ id: zn.id, nom: T.noms.tache, objet3D: groupe, contour: maillages.slice(0, 6), position: new THREE.Vector3(zn.pos[0], y + 0.4, zn.pos[1]), approche: { x: zn.pos[0], z: zn.pos[1] + 1.2 }, portee: zn.rayon * 0.85,
        boite: new THREE.Box3(new THREE.Vector3(zn.pos[0] - zn.rayon * 0.75, y - 1.5, zn.pos[1] - zn.rayon * 0.75), new THREE.Vector3(zn.pos[0] + zn.rayon * 0.75, y + 1.6, zn.pos[1] + zn.rayon * 0.75)),
        actions: () => [{ id: 'analyser', texte: 'Prélever', icone: 'analyser' }], surAction: () => this.analyser(zone) });
    }

    // ----- Le vieux kino ensablé (accroche pour la suite) -----
    const vk = fab.kino(), kp = monde.vieux_kino.pos; vk.position.set(kp[0], hauteur(kp[0], kp[1]) + 0.02, kp[1]); vk.rotation.set(0.7, 1.2, 0.3); vk.traverse((o) => { if (o.isMesh) o.castShadow = true; }); vk.userData.lentille.color.setRGB(0.1, 0.25, 0.25); sc.add(vk); vk.updateMatrixWorld(true);
    this.ajouterInteractif({ id: 'vieux_kino', nom: T.noms.kino, objet3D: vk, position: vk.position.clone().setY(vk.position.y + 0.2), approche: { x: kp[0] + 0.9, z: kp[1] + 0.6 }, actions: () => [{ id: 'examiner', texte: 'Examiner', icone: 'examiner' }], surAction: () => this.partie.executer(T.vieux_kino) });
    // ----- La porte, pour rentrer -----
    this.ajouterInteractif({ id: 'porte', nom: T.noms.porte, objet3D: this.porte.groupe, contour: [this.porte.corps], position: new THREE.Vector3(0, 2.8, 0), approche: { x: 0, z: 1.6 },
      boite: new THREE.Box3(new THREE.Vector3(-3.2, 0, -0.7), new THREE.Vector3(3.2, 6, 0.7)),
      actions: () => (this.porte.active && etat.drapeaux.porte_planete ? [{ id: 'traverser', texte: 'Traverser', icone: 'traverser' }] : etat.conteneurs >= 4 ? [{ id: 'telecommande', texte: T.telecommande.action, icone: 'kino' }] : [{ id: 'examiner', texte: 'Examiner', icone: 'examiner' }]),
      surAction: (id) => (id === 'traverser' ? this.partie.evenement('evt:retour') : id === 'telecommande' ? this.telecommande() : this.hud.pensee(T.porte_sans_calcaire)) });

    // ----- Sable porté par le vent -----
    this.sable = creerPoussiere({ nb: Math.round(520 * p.particules), boite: [70, 2.4, 70], couleur: 0xf3dcae, taille: 0.085, opacite: 0.55, vent: new THREE.Vector3(7.5, 0.0, 2.8), etire: 1.4, additif: false }); sc.add(this.sable);

    // ----- Eli -----
    app.chargement(0.85, 'Premiers pas');
    this.joueur = new Joueur(gEli, { audio: this.audio, sol: 'sable' }); this.joueur.hauteurSol = solMarche; this.joueur.halo.intensity = 0; this.joueur.lampe.visible = false; sc.add(this.joueur.objet);
    this.joueur.placer(monde.arrivee[0], monde.arrivee[1], monde.arrivee[2]);
    this.boutonPrelever = bouton(T.bouton_prelever, { classe: 'bouton-terrain', icone: 'analyser', action: () => { if (this.libre) this.analyser(this._zoneSous()); } });
    this.boutonTelecommande = bouton(T.telecommande.bouton, { classe: 'bouton-terrain', icone: 'kino', action: () => { if (this.libre) this.telecommande(); } }); this.boutonTelecommande.hidden = true;
    this.hud.racine.append(this.boutonPrelever, this.boutonTelecommande);
    if (!etat.inventaire.includes('telecommande')) etat.inventaire.push('telecommande'); // une partie commencée avant le lot 12
    this.calerCamera(); this._majObjectif(true);
    moteur.rendu.compile(sc, this.camera);
    // La porte n'est ouverte qu'à l'arrivée (elle s'éteint sous nos yeux), ou une fois rouverte à la télécommande.
    if (!etat.drapeaux.porte_planete && (this.partie.numero !== 13 || etat.debutFait)) this.porte.couper();
    app.chargement(1, 'Prêt');
  }
  _fanion(zone) {
    const g = new THREE.Group(), ok = zone.type === 'calcaire';
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x2a2620 })); m.position.y = 0.75; g.add(m);
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshBasicMaterial({ color: ok ? 0x49c9c4 : 0xd9503c, side: THREE.DoubleSide })); d.position.set(0.26, 1.33, 0); g.add(d);
    g.position.set(zone.pos[0] + 0.6, zone.y, zone.pos[1] - 0.6); g.visible = zone.faite || zone.testee; return g;
  }
  solEn(x, z) { return solMarche(x, z); }
  pieceEn() { return { id: 'planete', zone: 'planete' }; }
  pointSol(rayon) { this.rayon.ray.copy(rayon); const t = this.rayon.intersectObject(this.terrain, false)[0]; return t ? t.point : null; }
  cheminVers(a, b) {
    const d = Math.hypot(b.x, b.z);
    if (d > monde.limite) { const k = monde.limite / d; b = { x: b.x * k, z: b.z * k }; if (!this._tropLoin || performance.now() - this._tropLoin > 20000) { this._tropLoin = performance.now(); this.hud.pensee(T.trop_loin); } }
    // On découpe la ligne droite en petits pas, pour suivre le relief.
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3)), pts = [];
    for (let i = 1; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n; if (Math.abs(x) < 3.6 && Math.abs(z) < 0.9 && !(i === n && Math.abs(z - 1.6) < 0.3)) continue; pts.push({ x, z }); }
    return { points: pts.length ? pts : [{ x: b.x, z: b.z }] };
  }
  /** Déplacement direct : pas plus loin que la limite, et on contourne la porte et les rochers. */
  contraindre(p, q) {
    const d = Math.hypot(q.x, q.z); if (d > monde.limite) { const k = monde.limite / d; q = { x: q.x * k, z: q.z * k }; if (!this._tropLoin || performance.now() - this._tropLoin > 20000) { this._tropLoin = performance.now(); this.hud.pensee(T.trop_loin); } }
    for (const [x, z, r] of this.ronds) { const dx = q.x - x, dz = q.z - z, l = Math.hypot(dx, dz); if (l < r && l > 0.001) q = { x: x + (dx / l) * r, z: z + (dz / l) * r }; }
    return q;
  }
  _zoneSous() { const j = this.joueur; return this.zones.find((z) => Math.hypot(j.x - z.pos[0], j.z - z.pos[1]) < z.rayon * 0.95) || null; }
  _majObjectif(immediat = false) { if (this.partie.numero === 13) { const t = T.objectif.replace('{n}', this.partie.etat.conteneurs); this.partie.etat.objectif = t; this.hud.objectif(t, immediat); } }

  /** Le test du calcaire, à l'endroit où se trouve Eli. zone = null : du sable ordinaire. */
  async analyser(zone) {
    if (this._enAnalyse) return; const etat = this.partie.etat;
    if (zone?.faite) return void this.hud.pensee(T.zone_epuisee);
    if (zone?.testee && zone.type !== 'calcaire') return void this.hud.pensee(T.zone_piege);
    this._enAnalyse = true; this.verrouiller(true);
    try {
      const a = this.joueur.forcer('chute', { une_fois: true, fondu: 0.2 }); await attendre(600); if (a) a.paused = true;
      const { jouerCalcaire } = await import('../minijeux/calcaire.js');
      const r = await jouerCalcaire(this.app, zone ? zone.type : 'sable', T.analyses, { peutRemplir: etat.conteneurs < 4 });
      if (a) { a.paused = false; a.timeScale = -0.8; await attendre(800); } this.joueur.forcer(null);
      if (!zone) return;
      if (r.rempli) {
        zone.faite = true; zone.fanion.visible = true; etat.zonesFaites.push(zone.id); etat.conteneurs++;
        this.hud.notif(`${T.conteneur} · ${etat.conteneurs} / 4`, 'Calcaire'); this._majObjectif();
        if (etat.conteneurs >= 4) { if (!etat.inventaire.includes('calcaire')) etat.inventaire.push('calcaire'); this.partie.sauver(); this.partie.evenement('evt:conteneurs_pleins'); }
        else this.partie.sauver();
      } else if (zone.type !== 'calcaire' && !zone.testee && r.observe) { zone.testee = true; zone.fanion.visible = true; etat.zonesTestees.push(zone.id); this.partie.sauver(); }
      this._majContours();
    } finally { this._enAnalyse = false; this.verrouiller(false); }
  }
  async minijeu() { return false; }

  // ---------- La porte s'éteint, puis on la rouvre ----------
  /** On vient de sortir de la porte : les dunes, puis Eli se retourne, et la porte s'éteint. */
  async _cine_arrivee() {
    const V = THREE.Vector3, j = this.joueur; this.verrouiller(true); this.hud.cinema(true);
    await attendre(1100);
    const cap0 = this.cam.lacet, capJ = j.cap * 180 / Math.PI, tourner = async (de, vers, duree) => { const t0 = performance.now(); while (this.vivante) { const k = Math.min(1, (performance.now() - t0) / (duree * 1000)); this.cam.lacet = this.cam.lacetVoulu = de + (vers - de) * k * k * (3 - 2 * k); this.cam.tangage = this.cam.tangageVoulu = 0.05 - 0.3 * (vers > de ? k : 1 - k); if (k >= 1) break; await attendre(16); } };
    await tourner(cap0, cap0 + Math.PI, 1.5); j.regarder(0, 0); await attendre(500);
    this.porte.fermer(this.audio); this.secousse = 0.4; vibrer([120], this.app.reglages);
    await this._tourner(new V(0, 2.8, 0), 64, 2.6); this.camCine = null;
    await attendre(200); await tourner(cap0 + Math.PI, cap0, 1.4); j.placer(j.x, j.z, capJ);
    this.hud.cinema(false); this.verrouiller(false);
  }
  /** La télécommande du kino : on choisit l'adresse, six verrous se ferment, la porte s'ouvre. Le compte à rebours attend pendant ce temps. */
  async telecommande() {
    const T = CHAPITRE.planete.telecommande, V = THREE.Vector3, j = this.joueur; if (this._compose || this.porte.active) return;
    if (Math.hypot(j.x, j.z) > PORTEE_TELECOMMANDE) return void this.hud.pensee(T.trop_loin);
    this._compose = this.compteSuspendu = true; this.verrouiller(true); this.entrees.relacher(); const tc = new Telecommande(this.app, T);
    try {
      const adresse = await tc.choisir(); if (!adresse || !this.vivante) return;
      // Trop près, ou derrière l'anneau, on recule : le jaillissement avance de plusieurs mètres.
      this.hud.cinema(true);
      if (Math.hypot(j.x, j.z) < 8 || j.z < 3) j.placer(1.2, 9, 187);
      j.regarder(0, 0); this.calerCamera(); const loin = Math.hypot(j.x, j.z), large = borner(Math.atan(5.2 / loin) * 115, 26, 68), serre = large * 0.94, centre = new V(0, 2.4, 0); // la porte un peu haut dans l'image : le boîtier est en bas
      tc.suivre(adresse); await this._tourner(centre, large, 1);
      const seq = this.porte.sequenceActivation(this.audio, { adresse, verrou: (k) => { tc.allumer(k); vibrer(40, this.app.reglages); }, jaillit: () => { const p = this._poseCine(this.camera.fov), recul = p.pos.clone(); recul.addScaledVector(new V(j.x, 0, j.z).normalize(), 0.7); this.travelling(p, { pos: recul, cible: centre, fov: large }, 0.45); } });
      attendre(2600).then(() => { if (!this.porte.active) this._tourner(new V(0, 2.5, 0), serre, 7); });
      await seq; tc.ouverte(); this.secousse = 0.6; vibrer([300], this.app.reglages);
      this.porte._boucle?.arreter(0.8); this.porte._boucle = null; // le bruit de l'eau suit la distance, comme à l'arrivée
      await attendre(1200); tc.ranger(); await this.travelling(this._poseCine(this.camera.fov), this.poseJeu(), 1); this.camCine = null;
      await this.partie.executer(T.fin); this.partie.sauver();
    } finally { tc.ranger(); this.camCine = null; this.compteSuspendu = false; this._compose = false; this.hud.cinema(false); this.verrouiller(false); this._majContours(); this._reprendreSouris(); }
  }
  appliquerEtat() {}
  surEchec() { this.verrouiller(true); this.porte.fermer(this.audio); }
  /** De loin, on peut agir sur la porte tant qu'elle attend la télécommande. */
  _majPorte() { const attend = this.partie.etat.conteneurs >= 4 && !this.porte.active; this.interactifs.get('porte').portee = attend ? PORTEE_TELECOMMANDE : undefined; this.boutonTelecommande.hidden = !this.libre || !attend; }
  infosJournal() { return {}; }

  entrer() {
    U.uCarteForce.value = 0;
    this.audio.ambiance('planete'); this.audio.musique('planete', { fondu: 3 });
    this.audio.preparer(['pas_sable', 'rafale', 'goutte', 'secouer', 'petillement', 'porte_etoiles_ferme', 'porte_reveil', 'chevron', 'vortex']);
    this._horizon = this.audio.boucle('horizon', { volume: 0, bus: 'effets' });
    this.moteur.effet('chaleur', 1);
    this.partie.attacher(this, this.hud).then(() => this._majObjectif(true));
  }
  maj(dt, t) {
    this.majBase(dt, t);
    const j = this.joueur;
    this.porte.maj(dt, t, this.moteur.hauteur * this.moteur.densite);
    if (this.libre && this.porte.active && Math.abs(j.x) < 2.2 && Math.abs(j.z) < 0.95) this._passerPorte('porte', 0, 0); // marcher dans l'horizon, c'est traverser
    // L'ombre du soleil suit Eli.
    this.soleil.target.position.set(j.x, hauteur(j.x, j.z), j.z); this.soleil.position.copy(this.soleil.target.position).addScaledVector(this.dirSoleil, 130);
    this.ciel.position.copy(this.camera.position);
    this.sable.userData.maj(t, this.cam.cible, this.moteur.hauteur * this.moteur.densite);
    this._horizon?.volume(this.porte.active ? borner(1 - Math.hypot(j.x, j.z) / 40, 0, 1) * 0.4 : 0, 0.4); if (this.porte.secousse) { this.secousse = Math.max(this.secousse, this.porte.secousse); this.porte.secousse = 0; } this._majPorte();
    this.boutonPrelever.hidden = !this.libre || this.partie.numero > 13 && this.partie.etat.conteneurs >= 4;
    // Quelques pensées sous le soleil.
    this._tPensee -= dt; if (this._tPensee <= 0 && this.libre) { this._tPensee = 75 + Math.random() * 40; this.hud.pensee(T.pensees_chaleur[this._iPensee++ % T.pensees_chaleur.length]); }
  }
  sortir() { super.sortir(); this._horizon?.arreter(0.3); this.porte.liberer(); this.moteur.effet('chaleur', 0); }
  liberer() { this.libererBase(); }
}
