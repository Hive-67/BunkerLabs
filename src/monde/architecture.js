// Construit le vaisseau à partir du plan (donnees/vaisseau.json) : sols, murs, pilastres, portes, lampes.
// Les pièces répétées (modules de mur, pilastres, bandes, appliques) sont dessinées en instancing.
import * as THREE from 'three';
import { alea } from '../noyau/outils.js';
import { lueur, reglerLueur } from './materiaux.js';

const EP = 0.32;          // épaisseur des murs
const H_PORTE = 2.5;      // hauteur du passage des portes
const MODULE = 2;         // largeur d'un module de mur (la texture fait 2 m)

function boiteMur(H) {
  const g = new THREE.BoxGeometry(MODULE, H, EP); g.translate(0, H / 2, 0);
  // Faces +x, -x, +y, -y : on les envoie dans un coin sombre de la texture (ce sont les tranches).
  const uv = g.attributes.uv;
  for (let face = 0; face < 6; face++) {
    if (face === 4 || face === 5) { for (let k = 0; k < 4; k++) { const i = face * 4 + k; uv.setX(i, uv.getX(i) * 0.5); } continue; } // +z et -z : un des deux motifs de 2 m de la texture
    for (let k = 0; k < 4; k++) { const i = face * 4 + k; uv.setXY(i, 0.01 + uv.getX(i) * 0.02, 0.02 + uv.getY(i) * 0.03); }
  }
  return g;
}

/** Texte peint au sol devant une porte (lisible vu de dessus). */
function etiquetteSol(texte, couleur = '#ffb454') {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const c = cv.getContext('2d');
  c.fillStyle = couleur; c.globalAlpha = 0.85; c.font = '600 44px "Exo 2 Variable", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(texte.split('').join('\u200a'), 256, 52);
  c.globalAlpha = 0.5; c.fillRect(40, 10, 432, 3); c.fillRect(40, 84, 432, 3);
  // Usure : on gratte la peinture.
  c.globalCompositeOperation = 'destination-out'; const R = alea(texte.length * 97 + texte.charCodeAt(0));
  for (let i = 0; i < 260; i++) { c.globalAlpha = R() * 0.7; c.fillRect(R() * 512, R() * 96, 1 + R() * 14, 1 + R() * 3); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, color: new THREE.Color(1.6, 1.6, 1.6) }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 2;
  return m;
}

/** Le faisceau d'un plafonnier dans la poussière : un cône qui s'efface vers le bas et sur ses bords. */
function matiereFaisceau() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { uC: { value: new THREE.Color(1, 1, 1) }, uF: { value: 0 } },
    vertexShader: 'varying float vH, vB; void main(){ vH = -position.y; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(normal.x, 0.0, normal.z)), v = normalize(cameraPosition - w.xyz); vB = abs(dot(n, normalize(vec3(v.x, 0.0, v.z)))); vB *= smoothstep(0.4, 1.8, distance(cameraPosition, w.xyz)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 uC; uniform float uF; varying float vH, vB; void main(){ float k = pow(clamp(1.0 - vH, 0.0, 1.0), 1.7) * pow(clamp(vB, 0.0, 1.0), 1.6) * uF; gl_FragColor = vec4(uC * k, k); }' });
}

/** Une porte coulissante à deux battants (ou une simple arche, ou une façade condamnée). */
export class Porte {
  constructor(def, plan, mat, pieces, kit) {
    this.def = def; this.id = def.id; this.etat = def.etat; this.largeur = def.largeur; this.sens = def.sens;
    this.x = def.pos[0]; this.z = def.pos[1]; this.ouverture = this.etat === 'arche' ? 1 : 0; this.cible = this.ouverture;
    this.facade = def.pieces[1] === null; this.interaction = def.interaction || null;
    const g = this.groupe = new THREE.Group(); g.position.set(this.x, 0, this.z); if (this.sens === 'z') g.rotation.y = Math.PI / 2;
    g.name = 'porte:' + this.id;
    const L = this.largeur, H = plan.hauteurMur;
    // Façade condamnée : posée contre le mur, du côté de la pièce.
    let dec = 0;
    if (this.facade) { const p = pieces.get(def.pieces[0]), cx = (p.rect[0] + p.rect[2]) / 2, cz = (p.rect[1] + p.rect[3]) / 2; const cote = this.sens === 'z' ? Math.sign(cx - this.x) : Math.sign(cz - this.z); dec = (this.sens === 'z' ? -cote : cote) * (EP / 2 + 0.03); this.cote = cote; }
    const cadre = new THREE.Group(); cadre.position.z = dec; g.add(cadre);
    // Cadre modélisé : deux montants, un linteau étiré à la largeur, et leurs voyants.
    this.matVoyant = lueur('#6fe3e1', 2, { coupe: true });
    const poser = (nom, x, rot, ex) => { const p = kit.get(nom), ez = this.facade ? 0.42 : 1; for (const [geo, m] of [[p.geo, mat.kitCoupe], [p.parts.sarcelle, this.matVoyant]]) { const o = new THREE.Mesh(geo, m); o.position.x = x; o.rotation.y = rot; o.scale.set(ex, 1, ez); o.castShadow = m === mat.kitCoupe; o.receiveShadow = true; cadre.add(o); } };
    poser('montant', -(L / 2 + 0.13), 0, 1); poser('montant', L / 2 + 0.13, Math.PI, 1); poser('linteau', 0, 0, L + 0.56);
    // Au-dessus du linteau, jusqu'en haut du mur.
    if (!this.facade) { const hb = H - 2.78, b = new THREE.Mesh(new THREE.BoxGeometry(L + 0.5, hb, EP), mat.metal); b.position.y = 2.78 + hb / 2; g.add(b); }
    // Seuil au sol.
    const seuil = new THREE.Mesh(new THREE.BoxGeometry(L, 0.03, EP + 0.3), mat.laiton); seuil.position.y = 0.015; if (!this.facade) g.add(seuil);
    this.battants = [];
    if (this.etat !== 'arche') {
      for (const s of [-1, 1]) {
        const b = new THREE.Mesh(kit.get('battant').geo, mat.kitCoupe); b.position.set(s * L / 4, 0, dec); b.rotation.y = s < 0 ? Math.PI : 0; b.scale.set(L / 2, 1, 1); b.castShadow = b.receiveShadow = true;
        b.userData.cote = s; g.add(b); this.battants.push(b);
      }
    }
    if (def.etiquette) {
      const e = etiquetteSol(def.etiquette, this.etat === 'verrouillee' ? '#ff6a5a' : '#ffb454');
      // L'étiquette est peinte dans le couloir, juste devant la porte.
      const p = pieces.get(def.pieces[0]), cx = (p.rect[0] + p.rect[2]) / 2, cz = (p.rect[1] + p.rect[3]) / 2;
      const vx = this.sens === 'z' ? Math.sign(cx - this.x) : 0, vz = this.sens === 'x' ? Math.sign(cz - this.z) : 0;
      e.position.set(this.x + vx * 1.15, 0.012, this.z + vz * 0.8);
      // Sur une porte de côté, le texte est tourné pour se lire dans le sens du couloir.
      if (this.sens === 'z') e.rotation.z = Math.PI / 2 * -vx;
      this.etiquette = e; this.pieceEtiquette = def.pieces[0];
    }
    this.majVoyant();
  }
  majVoyant() {
    const c = { auto: ['#6fe3e1', 1.6], ouverte: ['#6fe3e1', 1.6], morte: ['#3a1a10', 0.25], verrouillee: ['#ff4a3a', 1.8], fermee: ['#ffb454', 1.4], arche: ['#ffb454', 0.8] }[this.etat] || ['#ffffff', 1];
    reglerLueur(this.matVoyant, c[1], c[0]);
  }
  definirEtat(etat) { this.etat = etat; if (etat === 'ouverte') this.cible = 1; if (etat === 'fermee' || etat === 'morte' || etat === 'verrouillee') this.cible = 0; this.majVoyant(); }
  /** Vrai si on ne peut pas passer (porte fermée ou façade). */
  get bloque() { return this.facade || this.ouverture < 0.55; }
  /** Segment de la porte dans le plan, pour couper les chemins. */
  get segment() { const d = this.largeur / 2 + 0.2; return this.sens === 'x' ? [this.x - d, this.z, this.x + d, this.z] : [this.x, this.z - d, this.x, this.z + d]; }
  maj(dt, joueur, audio) {
    if (this.etat === 'auto' && joueur) {
      const d = Math.hypot(joueur.x - this.x, joueur.z - this.z), veut = d < 3.1 ? 1 : d > 4 ? 0 : this.cible;
      if (veut !== this.cible) { this.cible = veut; audio?.jouer(veut ? 'porte_ouvre' : 'porte_ferme', { volume: 0.5, hasard: 0.06 }); }
    }
    if (this.ouverture !== this.cible) {
      if (this.cible === 1 && !this._parti) { this._parti = true; this.surDepart?.(this); } if (this.cible === 0) this._parti = false;
      const v = this.etat === 'ouverte' && this.lente ? 0.3 : 1.35;
      this.ouverture = this.cible > this.ouverture ? Math.min(this.cible, this.ouverture + dt * v) : Math.max(this.cible, this.ouverture - dt * v);
      // D'abord les verrous lâchent : les battants s'écartent d'un doigt et tremblent. Puis ils glissent, vite, et se calent.
      const o = this.ouverture, u = Math.min(1, o / 0.22), w = Math.max(0, (o - 0.22) / 0.78), g = w < 0.5 ? 4 * w * w * w : 1 - (-2 * w + 2) ** 3 / 2, e = 0.03 * u * u * (3 - 2 * u) + 0.97 * g, tremble = o > 0.02 && w < 0.04 ? Math.sin(o * 260) * 0.003 : 0;
      for (const b of this.battants) b.position.x = b.userData.cote * (this.largeur / 4 + e * (this.largeur / 2 - 0.04)) + tremble;
      this.matVoyant.color.copy(this.matVoyant.userData.couleur).multiplyScalar(this.matVoyant.userData.intensite * (o > 0 && o < 1 ? 1.9 : 1));
    }
  }
}

/**
 * @returns l'architecture complète : groupes par zone, portes, lampes, murs (pour la navigation), fonctions utiles.
 */
export function construireArchitecture(plan, mat, kit) {
  const H = plan.hauteurMur, R = alea(2026);
  const racine = new THREE.Group(); racine.name = 'vaisseau';
  const pieces = new Map(), zones = new Map();
  for (const [id, z] of Object.entries(plan.zones)) { const g = new THREE.Group(); g.name = 'zone:' + id; racine.add(g); zones.set(id, { id, ...z, groupe: g, pieces: [], voisines: new Set(), lampes: [], murs: [] }); }
  for (const p of plan.pieces) { const piece = { ...p, cx: (p.rect[0] + p.rect[2]) / 2, cz: (p.rect[1] + p.rect[3]) / 2 }; pieces.set(p.id, piece); zones.get(p.zone).pieces.push(piece); }
  for (const d of plan.portes) { const [a, b] = d.pieces; if (a && b) { const za = pieces.get(a).zone, zb = pieces.get(b).zone; if (za !== zb) { zones.get(za).voisines.add(zb); zones.get(zb).voisines.add(za); } } }

  // ----- Sols -----
  for (const p of pieces.values()) {
    const [x0, z0, x1, z1] = p.rect, g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate(p.cx, 0, p.cz);
    const pos = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 4, pos.getZ(i) / 4);
    const m = new THREE.Mesh(g, mat.sol); m.receiveShadow = true; m.name = 'sol:' + p.id; m.userData.sol = true;
    zones.get(p.zone).groupe.add(m); p.sol = m;
  }

  // ----- Murs : on découpe chaque ligne de mur en tronçons, on retire les portes -----
  const lignes = new Map();
  const ajouter = (type, coord, a, b, piece) => { const k = type + ':' + coord; if (!lignes.has(k)) lignes.set(k, { type, coord, inter: [] }); lignes.get(k).inter.push({ a, b, piece }); };
  for (const p of pieces.values()) { const [x0, z0, x1, z1] = p.rect; ajouter('h', z0, x0, x1, p); ajouter('h', z1, x0, x1, p); ajouter('v', x0, z0, z1, p); ajouter('v', x1, z0, z1, p); }
  const troncons = []; // { type, coord, a, b, pieces:[...], baie }
  for (const l of lignes.values()) {
    const bornes = [...new Set(l.inter.flatMap((i) => [i.a, i.b]))].sort((x, y) => x - y);
    for (let i = 0; i < bornes.length - 1; i++) {
      const a = bornes[i], b = bornes[i + 1], mi = (a + b) / 2, prop = l.inter.filter((t) => t.a < mi && t.b > mi).map((t) => t.piece);
      if (!prop.length) continue;
      // Les ouvertures (portes qui traversent) sur ce tronçon.
      const trous = plan.portes.filter((d) => d.pieces[1] !== null && (d.sens === 'x' ? 'h' : 'v') === l.type && Math.abs((l.type === 'h' ? d.pos[1] : d.pos[0]) - l.coord) < 0.01)
        .map((d) => { const c = l.type === 'h' ? d.pos[0] : d.pos[1]; return [c - d.largeur / 2 - 0.24, c + d.largeur / 2 + 0.24]; }).filter(([ta, tb]) => tb > a && ta < b).sort((x, y) => x[0] - y[0]);
      let debut = a; const baie = prop.some((p) => (p.baie === 'nord' && l.type === 'h' && l.coord === p.rect[1]));
      for (const [ta, tb] of trous) { if (ta > debut + 0.05) troncons.push({ type: l.type, coord: l.coord, a: debut, b: ta, pieces: prop, baie }); debut = Math.max(debut, tb); }
      if (b > debut + 0.05) troncons.push({ type: l.type, coord: l.coord, a: debut, b, pieces: prop, baie });
    }
  }
  // Modules par groupe de zones (un mur mitoyen appartient à deux zones).
  // Rien ne doit couper ce qui est accroché ou écrit sur un mur : pas de pilastre devant.
  const muraux = plan.objets.filter((o) => o.mur).map((o) => [o.mur[0], o.mur[2]]);
  for (const p of plan.pieces) { const e = plan.chambres[p.occupant]?.extras || [], [x0, z0, x1, z1] = p.rect; if (e.includes('calculs')) muraux.push([x0, (z0 + z1) / 2]); if (e.includes('dessins')) muraux.push([(x0 + x1) / 2 - 0.6, z0]); }
  const lots = new Map(), murs = [], modules = [];
  for (const t of troncons) {
    const zs = [...new Set(t.pieces.map((p) => p.zone))].sort(), cle = zs.join('|');
    if (!lots.has(cle)) lots.set(cle, { zones: zs, murs: [], pilastres: [], baies: [] });
    const lot = lots.get(cle), L = t.b - t.a, n = Math.max(1, Math.round(L / MODULE)), pas = L / n;
    murs.push(t.type === 'h' ? { x0: t.a, z0: t.coord - EP / 2, x1: t.b, z1: t.coord + EP / 2, baie: t.baie } : { x0: t.coord - EP / 2, z0: t.a, x1: t.coord + EP / 2, z1: t.b, baie: t.baie });
    for (let i = 0; i < n; i++) {
      const c = t.a + pas * (i + 0.5), mod = { type: t.type, x: t.type === 'h' ? c : t.coord, z: t.type === 'h' ? t.coord : c, long: pas, pieces: t.pieces, baie: t.baie };
      (t.baie ? lot.baies : lot.murs).push(mod); modules.push(mod);
      const xp = t.type === 'h' ? t.a + pas * i : t.coord, zp = t.type === 'h' ? t.coord : t.a + pas * i, devant = muraux.some(([x, z]) => Math.hypot(x - xp, z - zp) < 1.3);
      if (i > 0 && !t.baie && !devant) lot.pilastres.push({ type: t.type, x: t.type === 'h' ? t.a + pas * i : t.coord, z: t.type === 'h' ? t.coord : t.a + pas * i });
    }
  }
  const gMur0 = boiteMur(H), gPil = kit.get('pilastre').geo;
  const gAllege = new THREE.BoxGeometry(MODULE, 0.85, EP + 0.1); gAllege.translate(0, 0.425, 0);
  const gMeneau = new THREE.BoxGeometry(0.01, 0.01, 0.01); // les montants de la baie sont posés par la scène
  const tmp = new THREE.Object3D();
  const instancier = (geo, matiere, liste, placer) => { if (!liste.length) return null; const im = new THREE.InstancedMesh(geo, matiere, liste.length); liste.forEach((e, i) => { placer(e); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix); }); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); return im; };
  const groupesMurs = [];
  for (const lot of lots.values()) {
    const g = new THREE.Group(); g.name = 'murs:' + lot.zones.join('|');
    const gMur = gMur0.clone(); gMur.setAttribute('aDecal', new THREE.InstancedBufferAttribute(new Float32Array(lot.murs.map((m) => (Math.abs(Math.round(m.x * 7.3 + m.z * 3.7)) % 5 < 2 ? 0.5 : 0))), 1));
    const a = instancier(gMur, mat.mur, lot.murs, (m) => { tmp.position.set(m.x, 0, m.z); tmp.rotation.set(0, m.type === 'h' ? 0 : Math.PI / 2, 0); tmp.scale.set(m.long / MODULE, 1, 1); });
    const b = instancier(gPil, mat.kitCoupe, lot.pilastres, (m) => { tmp.position.set(m.x, 0, m.z); tmp.rotation.set(0, m.type === 'h' ? 0 : Math.PI / 2, 0); tmp.scale.set(1, 1, 1); });
    const c = instancier(gAllege, mat.metal, lot.baies, (m) => { tmp.position.set(m.x, 0, m.z); tmp.rotation.set(0, m.type === 'h' ? 0 : Math.PI / 2, 0); tmp.scale.set(m.long / MODULE, 1, 1); });
    const d = instancier(gMeneau, mat.metalCoupe, lot.baies, (m) => { tmp.position.set(m.x - m.long / 2, 0, m.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(1, 1, 1); });
    for (const o of [a, b, c, d]) if (o) g.add(o);
    racine.add(g); groupesMurs.push({ groupe: g, zones: lot.zones });
  }

  // ----- Portes -----
  const portes = new Map(), groupePortes = new THREE.Group(); groupePortes.name = 'portes'; racine.add(groupePortes);
  for (const d of plan.portes) {
    const p = new Porte(d, plan, mat, pieces, kit); portes.set(d.id, p); groupePortes.add(p.groupe);
    if (p.etiquette) zones.get(pieces.get(p.pieceEtiquette).zone).groupe.add(p.etiquette);
    p.zones = [...new Set(d.pieces.filter(Boolean).map((id) => pieces.get(id).zone))];
    if (!p.facade) { // les montants gênent le passage : on les signale à la navigation
      const e = p.largeur / 2 + 0.12;
      for (const s of [-1, 1]) murs.push(p.sens === 'x' ? { x0: p.x + s * e - 0.12, z0: p.z - 0.25, x1: p.x + s * e + 0.12, z1: p.z + 0.25 } : { x0: p.x - 0.25, z0: p.z + s * e - 0.12, x1: p.x + 0.25, z1: p.z + s * e + 0.12 });
    }
  }

  // ----- Lampes : appliques sur les murs, et bandes lumineuses au sol dans les couloirs -----
  const lampes = [], appliques = [], bandes = new Map();
  const gApplique = new THREE.BoxGeometry(0.66, 0.07, 0.09), gBande = new THREE.BoxGeometry(1, 0.025, 0.028);
  for (const p of pieces.values()) {
    const zone = zones.get(p.zone), [x0, z0, x1, z1] = p.rect;
    const cotes = [['h', z0, x0, x1, 1], ['h', z1, x0, x1, -1], ['v', x0, z0, z1, 1], ['v', x1, z0, z1, -1]];
    // Budget : environ une lampe pour 26 m², réparties sur les murs les plus longs.
    const aire = (x1 - x0) * (z1 - z0), budget = Math.max(1, Math.round(aire / 26)), perim = 2 * (x1 - x0 + z1 - z0), ecart = Math.max(4.2, perim / budget);
    // Deux passes : si aucun mur ne convient au premier tour, la pièce reçoit quand même une lampe, qui marche.
    let posees = 0;
    for (const secours of [false, true]) for (const [type, coord, a, b, dedans] of cotes) {
      if (secours && posees) break;
      const L = b - a, n = secours ? 2 : p.gabarit === 'chambre' ? (type === 'h' && dedans > 0 ? 1 : 0) : L < Math.min(x1 - x0, z1 - z0) + 0.01 && budget < 3 && type === 'h' ? 0 : Math.max(aire < 40 ? 0 : 1, Math.round(L / ecart));
      for (let i = 0; i < n; i++) {
        const c = a + (L / n) * (i + 0.5);
        // Pas de lampe sur une porte ni sur la baie.
        const surPorte = plan.portes.some((d) => (d.sens === 'x' ? 'h' : 'v') === type && Math.abs((type === 'h' ? d.pos[1] : d.pos[0]) - coord) < 0.01 && Math.abs((type === 'h' ? d.pos[0] : d.pos[1]) - c) < d.largeur / 2 + 0.7);
        if (surPorte || (secours && posees) || (p.baie === 'nord' && type === 'h' && coord === z0)) continue;
        posees++; const h = secours ? 1 : R(), base = h < 0.16 ? 'morte' : h < 0.34 ? 'gresille' : 'ok';
        const mx = type === 'h' ? c : coord + dedans * (EP / 2 + 0.035), mz = type === 'h' ? coord + dedans * (EP / 2 + 0.035) : c;
        const lx = type === 'h' ? c : coord + dedans * 1.5, lz = type === 'h' ? coord + dedans * 1.5 : c;
        const lampe = { x: lx, z: lz, mx, mz, type, piece: p, zone: p.zone, couleur: zone.lampe, base, force: 0, rayon: Math.min(5.5, Math.max(3.4, Math.min(x1 - x0, z1 - z0) * 0.8)), secours: (lampes.length % 2) === 0, indice: appliques.length, phase: R() * 100 };
        lampes.push(lampe); zone.lampes.push(lampe); appliques.push(lampe);
      }
      if (p.bandes && !secours) {
        // Bandes au sol le long de ce côté, interrompues par les portes.
        const trous = plan.portes.filter((d) => (d.sens === 'x' ? 'h' : 'v') === type && Math.abs((type === 'h' ? d.pos[1] : d.pos[0]) - coord) < 0.01).map((d) => { const cc = type === 'h' ? d.pos[0] : d.pos[1]; return [cc - d.largeur / 2 - 0.3, cc + d.largeur / 2 + 0.3]; }).sort((u, v) => u[0] - v[0]);
        let debut = a + 0.3; const fin = b - 0.3, segs = [];
        for (const [ta, tb] of trous) { if (ta > debut + 0.2) segs.push([debut, Math.min(ta, fin)]); debut = Math.max(debut, tb); }
        if (fin > debut + 0.2) segs.push([debut, fin]);
        if (!bandes.has(p.zone)) bandes.set(p.zone, []);
        for (const [sa, sb] of segs) bandes.get(p.zone).push({ type, x: type === 'h' ? (sa + sb) / 2 : coord + dedans * (EP / 2 + 0.2), z: type === 'h' ? coord + dedans * (EP / 2 + 0.2) : (sa + sb) / 2, long: sb - sa });
      }
    }
  }
  const matApplique = lueur('#ffffff', 1, { coupe: true });
  const imAppliques = new THREE.InstancedMesh(gApplique, matApplique, appliques.length); imAppliques.frustumCulled = false;
  appliques.forEach((l, i) => { tmp.position.set(l.mx, 2.25, l.mz); tmp.rotation.set(0, l.type === 'h' ? 0 : Math.PI / 2, 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix(); imAppliques.setMatrixAt(i, tmp.matrix); imAppliques.setColorAt(i, new THREE.Color(0, 0, 0)); });
  racine.add(imAppliques);
  // Le boîtier de chaque applique, tourné vers sa pièce.
  const imBoitiers = instancier(kit.get('applique').geo, mat.kitCoupe, appliques, (l) => { const s = Math.sign(l.type === 'h' ? l.z - l.mz : l.x - l.mx); tmp.position.set(l.mx - (l.type === 'v' ? s * 0.01 : 0), 2.25, l.mz - (l.type === 'h' ? s * 0.01 : 0)); tmp.rotation.set(0, l.type === 'h' ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2, 0); tmp.scale.set(1, 1, 1); }); imBoitiers.castShadow = false; racine.add(imBoitiers);
  const matBandes = new Map();
  for (const [zid, liste] of bandes) {
    const m = lueur(zones.get(zid).lampe, 0.5); matBandes.set(zid, m);
    const im = instancier(gBande, m, liste, (s) => { tmp.position.set(s.x, 0.014, s.z); tmp.rotation.set(0, s.type === 'h' ? 0 : Math.PI / 2, 0); tmp.scale.set(s.long, 1, 1); });
    im.castShadow = false; zones.get(zid).groupe.add(im);
  }

  // ----- Relief : un panneau modélisé devant chaque face de mur, du côté de la salle -----
  const faceDe = (type, coord, p) => (type === 'h' ? (p.rect[1] === coord ? 1 : -1) : (p.rect[0] === coord ? 1 : -1));
  const poserFace = (type, x, z, s, y = 0, ex = 1, ey = 1) => { tmp.position.set(x + (type === 'v' ? s * EP / 2 : 0), y, z + (type === 'h' ? s * EP / 2 : 0)); tmp.rotation.set(0, type === 'h' ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2, 0); tmp.scale.set(ex, ey, 1); };
  const plafonniers = [], encombre = plan.objets.filter((o) => o.mur && o.type === 'compteur'), matFaisceaux = new Map(), VARIANTES = ['relief_a', 'relief_b', 'relief_c', 'relief_d', 'relief_e', 'relief_f', 'relief_g'];
  const SUITE = [6, 6, 0, 6, 4, 6, 6, 2, 6, 5, 6, 1, 6, 6, 3, 4]; // surtout des grandes plaques calmes : le détail se remarque parce qu'il est rare
  // Les lignes de lumière moulées dans les grandes formes. Elles éclairent vraiment (scripts/lumiere.mjs). force : secours, normal, stable, plein.
  const lueurs = [], matLueurs = new Map([['veilleuse', ['#ffb060', [0.5, 1.5, 1.7, 2]]], ['ligne', ['#ffcfa0', [0.12, 1.5, 1.9, 2.3]]], ['froide', ['#bfe0ff', [0.35, 2.2, 2.5, 2.9]]]].map(([n, [couleur, force]]) => [n, { couleur, force, mat: lueur(couleur, 1) }]));
  // Où poser les arceaux d'un couloir : tous les quatre mètres, en évitant les portes, les lampes et ce qui est accroché au mur.
  const arcs = (p, travers) => {
    const [x0, z0, x1, z1] = p.rect, long = travers ? z1 - z0 : x1 - x0, o = travers ? z0 : x0, n = Math.max(1, Math.round(long / 4)), res = [];
    const libre = (c) => (travers ? [x0, x1] : [z0, z1]).every((coord) => !plan.portes.some((d) => Math.abs((travers ? d.pos[0] : d.pos[1]) - coord) < 0.01 && Math.abs((travers ? d.pos[1] : d.pos[0]) - c) < d.largeur / 2 + 0.52)
      && !lampes.some((l) => l.piece === p && Math.abs((travers ? l.mx : l.mz) - coord) < 0.4 && Math.abs((travers ? l.mz : l.mx) - c) < 0.62) && !muraux.some(([x, z]) => Math.abs((travers ? x : z) - coord) < 0.5 && Math.abs((travers ? z : x) - c) < 0.9));
    for (let i = 0; i <= n; i++) { const c0 = o + 0.42 + ((long - 0.84) * i) / n; for (let e = 0; e < 1.5; e += 0.1) { const c = [c0 + e, c0 - e].find((v) => v > o + 0.4 && v < o + long - 0.4 && libre(v) && !res.some((r) => Math.abs(r - v) < 2)); if (c !== undefined) { res.push(c); break; } } }
    return res;
  };
  for (const zone of zones.values()) {
    const faces = new Map(VARIANTES.map((v) => [v, []])), hauts = [], dalles = { dalle_a: [], dalle_b: [], dalle_lampe: [] }, nervures = [], goussets = [], gaines = [], colliers = [], voutes = [], arceaux = [];
    for (const m of modules) for (const p of m.pieces) {
      if (p.zone !== zone.id || m.baie) continue; const s = faceDe(m.type, m.type === 'h' ? m.z : m.x, p);
      if (encombre.some((o) => Math.hypot(o.mur[0] - m.x, o.mur[2] - m.z) < 2.6)) continue;
      const k = Math.abs(Math.round((m.type === 'h' ? m.x : m.z) / 2) + (m.type === 'h' ? 4 : 0) + (s > 0 ? 7 : 0) + Math.round((m.type === 'h' ? m.z : m.x) * 1.3)); faces.get(p.gabarit === 'chambre' ? ['relief_e', 'relief_g', 'relief_c'][k % 3] : VARIANTES[SUITE[k % 16]]).push({ ...m, s });
    }
    for (const p of zone.pieces) {
      const [x0, z0, x1, z1] = p.rect, h = p.hauteur || H, l = x1 - x0, d = z1 - z0, nx = Math.max(1, Math.round(l / 2)), nz = Math.max(1, Math.round(d / 2)), px = l / nx, pz = d / nz;
      const travers = l <= d, portee = travers ? l : d, longueur = travers ? d : l, V = p.verriere;
      if (p.voute) { // un couloir : la voûte couvre les deux côtés, le plafond plat ne garde que le milieu
        const w = portee - 2 * (EP / 2 + 0.98) + 0.06, n = Math.round(longueur / 2), pas = longueur / n, centre = travers ? p.cx : p.cz, o = travers ? z0 : x0;
        for (let i = 0; i < n; i++) {
          const c = o + pas * (i + 0.5); dalles[i % 3 === 1 ? 'dalle_lampe' : i % 4 === 0 ? 'dalle_b' : 'dalle_a'].push({ x: travers ? centre : c, z: travers ? c : centre, y: h, ex: (travers ? w : pas) / 2, ez: (travers ? pas : w) / 2 });
          for (const s of [1, -1]) { const v = { type: travers ? 'v' : 'h', x: travers ? (s > 0 ? x0 : x1) : c, z: travers ? c : (s > 0 ? z0 : z1), s, ex: pas / 2 }; voutes.push(v); lueurs.push({ x: travers ? v.x + s * (EP / 2 + 0.93) : c, y: h - 0.1, z: travers ? c : v.z + s * (EP / 2 + 0.93), dx: travers ? s * 0.5 : 0, dy: -1, dz: travers ? 0 : s * 0.5, l: 1.7 * pas / 2, h: 0.04, axe: travers ? 'z' : 'x', nom: 'ligne', puissance: 9 }); }
        }
        for (const c of arcs(p, travers)) { nervures.push({ x: travers ? p.cx : c, z: travers ? c : p.cz, y: h - 0.02, rot: travers ? 0 : Math.PI / 2, ex: w + 0.1 }); for (const s of [1, -1]) arceaux.push({ type: travers ? 'v' : 'h', x: travers ? (s > 0 ? x0 : x1) : c, z: travers ? c : (s > 0 ? z0 : z1), s }); }
        for (const [type, coord, a, b, s] of travers ? [['h', z0, x0, x1, 1], ['h', z1, x0, x1, -1]] : [['v', x0, z0, z1, 1], ['v', x1, z0, z1, -1]]) { const m = Math.round((b - a) / MODULE), pm = (b - a) / m; for (let i = 0; i < m; i++) { const c = a + pm * (i + 0.5); hauts.push({ type, x: type === 'h' ? c : coord, z: type === 'h' ? coord : c, s, ex: pm / MODULE, h: h - H }); } }
        continue;
      }
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const X = x0 + px * (i + 0.5), Z = z0 + pz * (k + 0.5); if (V && X > V[0] && X < V[2] && Z > V[1] && Z < V[3]) continue;
        const lampe = l < 6 || d < 6 ? (l < d ? i === nx >> 1 && k % 3 === 1 : k === nz >> 1 && i % 3 === 1) : i % 3 === 1 && k % 3 === 1;
        dalles[lampe ? 'dalle_lampe' : (i * 7 + k * 5) % 4 === 0 ? 'dalle_b' : 'dalle_a'].push({ x: X, z: Z, y: h, ex: px / 2, ez: pz / 2 });
      }
      // Murs au-dessus de 3,2 m dans les grandes salles.
      if (h > H) for (const [type, coord, a, b, s] of [['h', z0, x0, x1, 1], ['h', z1, x0, x1, -1], ['v', x0, z0, z1, 1], ['v', x1, z0, z1, -1]]) {
        if (p.baie === 'nord' && type === 'h' && s > 0) continue; const n = Math.round((b - a) / MODULE), pas = (b - a) / n;
        for (let i = 0; i < n; i++) { const c = a + pas * (i + 0.5); hauts.push({ type, x: type === 'h' ? c : coord, z: type === 'h' ? coord : c, s, ex: pas / MODULE, h: h - H }); }
      }
      // Nervures en travers de la salle, tous les quatre mètres, avec un gousset à chaque bout.
      const n = Math.floor((longueur - 0.5) / 4);
      if (p.gabarit !== 'chambre' && !p.colonnes) for (let i = 1; i <= Math.max(1, n); i++) {
        const c = (travers ? z0 : x0) + (longueur * i) / (Math.max(1, n) + 1); nervures.push({ x: travers ? p.cx : c, z: travers ? c : p.cz, y: h - 0.14, rot: travers ? 0 : Math.PI / 2, ex: portee });
        for (const s of [1, -1]) goussets.push(travers ? { x: s > 0 ? x0 + EP / 2 : x1 - EP / 2, z: c, y: h, rot: s > 0 ? 0 : Math.PI } : { x: c, z: s > 0 ? z0 + EP / 2 : z1 - EP / 2, y: h, rot: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
      }
      const gx = travers ? x0 + EP / 2 + 0.75 : p.cx, gz = travers ? p.cz : z0 + EP / 2 + 0.75;
      if (p.gabarit !== 'chambre' && p.baie !== 'nord' && !p.colonnes) { gaines.push({ x: gx, z: gz, y: h, rot: travers ? 0 : Math.PI / 2, ez: longueur }); for (let c = 1; c < longueur; c += 2.5) colliers.push(travers ? { x: gx, z: z0 + c, y: h, rot: 0 } : { x: x0 + c, z: gz, y: h, rot: Math.PI / 2 }); }
    }
    const ajoute = (nom, liste, placer, ombre = false) => { const im = instancier(kit.get(nom).geo, mat.kit, liste, placer); if (im) { im.castShadow = ombre; im.name = 'relief:' + nom; zone.groupe.add(im); } };
    for (const [v, liste] of faces) ajoute(v, liste, (m) => poserFace(m.type, m.x, m.z, m.s, 0, m.long / MODULE));
    ajoute('relief_haut', hauts, (m) => poserFace(m.type, m.x, m.z, m.s, H, m.ex, m.h));
    const poserPlat = (e) => { tmp.position.set(e.x, e.y, e.z); tmp.rotation.set(0, e.rot || 0, 0); tmp.scale.set(e.ex || 1, 1, e.ez || 1); };
    for (const [v, liste] of Object.entries(dalles)) ajoute(v, liste, poserPlat);
    ajoute('voute', voutes, (m) => poserFace(m.type, m.x, m.z, m.s, 0, m.ex)); ajoute('arceau', arceaux, (m) => poserFace(m.type, m.x, m.z, m.s, 0));
    { const im = instancier(kit.get('voute').parts.ambre, matLueurs.get('ligne').mat, voutes, (m) => poserFace(m.type, m.x, m.z, m.s, 0, m.ex)); if (im) { im.castShadow = im.receiveShadow = false; zone.groupe.add(im); } }
    ajoute('nervure', nervures, poserPlat); ajoute('gousset', goussets, poserPlat); ajoute('gaine', gaines, poserPlat); ajoute('collier', colliers, poserPlat);
    // Chaque plafonnier a son état : le vaisseau est vieux, certains ne marchent plus. Leur lumière est calculée dans Blender (scripts/lumiere.mjs).
    const imp = instancier(kit.get('dalle_lampe').parts.niveau, new THREE.MeshBasicMaterial({ color: 0xffffff }), dalles.dalle_lampe, poserPlat);
    if (imp) { imp.castShadow = imp.receiveShadow = false; imp.name = 'plafonniers'; zone.groupe.add(imp); dalles.dalle_lampe.forEach((e, i) => { const h = Math.abs(Math.sin(e.x * 12.9898 + e.z * 78.233) * 43758.5453) % 1; plafonniers.push({ x: e.x, y: e.y, z: e.z, zone: zone.id, etat: dalles.dalle_lampe.length > 2 && h < 0.18 ? 'mort' : h < 0.42 ? 'faible' : 'bon', im: imp, i, faisceau: null }); imp.setColorAt(i, new THREE.Color(0, 0, 0)); }); }
    const mf = matiereFaisceau(); matFaisceaux.set(zone.id, mf); const gf = new THREE.CylinderGeometry(0.42, 1.0, 1, 20, 1, true); gf.translate(0, -0.5, 0); const imf = instancier(gf, mf, dalles.dalle_lampe, (e) => { tmp.position.set(e.x, e.y + 0.04, e.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(1.35, Math.min(e.y, 3.6), 0.8); }); if (imf) { imf.castShadow = imf.receiveShadow = false; imf.renderOrder = 3; zone.groupe.add(imf); }
  }

  // ----- Les grandes formes : colonnes, galerie, piliers de lumière, verrière (salles.py) -----
  for (const p of pieces.values()) {
    if (!p.colonnes && !p.galerie && !p.pylones && !p.verriere) continue;
    const g = zones.get(p.zone).groupe, [x0, z0, x1, z1] = p.rect, h = p.hauteur || H;
    const grand = (nom, liste, part, lum, y = 0) => { const placer = (e) => { tmp.position.set(e.x, y, e.z); tmp.rotation.set(0, e.rot, 0); tmp.scale.set(1, 1, 1); }; const a = instancier(kit.get(nom).geo, mat.kit, liste, placer), b = instancier(kit.get(nom).parts[part], matLueurs.get(lum).mat, liste, placer); a.name = 'forme:' + nom; b.castShadow = b.receiveShadow = false; g.add(a, b); };
    if (p.colonnes) {
      const l = p.colonnes.flatMap((z) => [{ x: x0 + EP / 2 + 0.4, z, rot: Math.PI / 2, s: 1 }, { x: x1 - EP / 2 - 0.4, z, rot: -Math.PI / 2, s: -1 }]); grand('colonne', l, 'ambre', 'veilleuse');
      for (const c of l) { murs.push({ x0: c.x - 0.42, z0: c.z - 0.5, x1: c.x + 0.42, z1: c.z + 0.5 }); lueurs.push({ x: c.x + c.s * 0.3, y: 2.05, z: c.z, dx: c.s, dy: 0, dz: 0, l: 0.06, h: 2, axe: 'z', nom: 'veilleuse', puissance: 14 }); }
    }
    if (p.pylones) {
      const z = z0 + EP / 2 + 0.46; grand('pylone', p.pylones.map((x) => ({ x, z, rot: 0 })), 'glace', 'froide', 0.3); // debout sur l'estrade
      for (const x of p.pylones) { murs.push({ x0: x - 0.6, z0, x1: x + 0.6, z1: z + 0.6 }); lueurs.push({ x, y: 3.8, z: z + 0.42, dx: 0, dy: 0, dz: 1, l: 0.5, h: 5, axe: 'x', nom: 'froide', puissance: 60 }); }
    }
    if (p.galerie === 'sud') { const z = z1 - EP / 2; grand('galerie', [{ x: p.cx, z, rot: Math.PI }], 'ambre', 'veilleuse'); lueurs.push({ x: p.cx, y: 2.9, z: z - 2.36, dx: 0, dy: -1, dz: 0.35, l: 17, h: 0.06, axe: 'x', nom: 'veilleuse', puissance: 110 }); }
    if (p.verriere) {
      const [a, b, c, d] = p.verriere; grand('verriere', [{ x: (a + c) / 2, z: (b + d) / 2, rot: 0 }], 'glace', 'froide', h);
      // Les poutres du plafond suivent les colonnes, et s'arrêtent au bord de la verrière.
      const poutres = (p.colonnes || []).flatMap((z) => (z > b - 0.3 && z < d + 0.3 ? [[x0, a - 0.2], [c + 0.2, x1]] : [[x0, x1]]).map(([u, v]) => ({ x: (u + v) / 2, z, ex: v - u })));
      const im = instancier(kit.get('nervure').geo, mat.kit, poutres, (e) => { tmp.position.set(e.x, h - 0.14, e.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(e.ex, 1, 1); }); if (im) g.add(im);
      for (const [x, s] of [[a + 0.1, 1], [c - 0.1, -1]]) lueurs.push({ x, y: h + 0.32, z: (b + d) / 2, dx: s, dy: -0.4, dz: 0, l: d - b - 0.8, h: 0.04, axe: 'z', nom: 'froide', puissance: 60 });
    }
  }

  /** La pièce qui contient le point (x, z), ou null. */
  const pieceEn = (x, z) => { for (const p of pieces.values()) { const r = p.rect; if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return p; } return null; };

  /** Géométrie d'entrée pour le calcul du maillage de navigation : sols + murs (boîtes) + obstacles. */
  const geometrieNav = (obstacles = []) => {
    const pos = [], idx = [];
    const quad = (x0, z0, x1, z1, y) => { const b = pos.length / 3; pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); };
    const boite = (x0, z0, x1, z1, h) => {
      const b = pos.length / 3; pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1, x0, h, z0, x1, h, z0, x1, h, z1, x0, h, z1);
      for (const [a, c, d, e] of [[4, 7, 6, 5], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) idx.push(b + a, b + c, b + d, b + a, b + d, b + e);
    };
    for (const p of pieces.values()) quad(p.rect[0], p.rect[1], p.rect[2], p.rect[3], 0);
    for (const m of murs) boite(m.x0, m.z0, m.x1, m.z1, H);
    for (const o of obstacles) boite(o.x0, o.z0, o.x1, o.z1, o.h ?? 1.2);
    return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
  };

  const limites = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pieces.values()) { limites[0] = Math.min(limites[0], p.rect[0]); limites[1] = Math.min(limites[1], p.rect[1]); limites[2] = Math.max(limites[2], p.rect[2]); limites[3] = Math.max(limites[3], p.rect[3]); }

  return { racine, pieces, zones, portes, lampes, plafonniers, projecteurs: plan.projecteurs || [], lueurs, matLueurs, murs, modules, groupesMurs, imAppliques, matBandes, matFaisceaux, pieceEn, geometrieNav, limites: [limites[0] - 2, limites[1] - 2, limites[2] + 2, limites[3] + 2], H, EP };
}
