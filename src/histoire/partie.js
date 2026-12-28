// La partie en cours : l'état du joueur et le gestionnaire d'histoire.
// L'histoire est lue dans donnees/chapitre1.json : étapes, objectifs, déclencheurs, scripts. Aucun texte d'histoire ici.
import chapitre1 from '../donnees/chapitre1.json';
import chapitre2 from '../donnees/chapitre2.json';
import { Emetteur, attendre, borner, amortir, vibrer } from '../noyau/outils.js';
import { Sauvegarde } from '../noyau/sauvegarde.js';
import { DUREES_PORTE } from '../noyau/reglages.js';

const ABANDON = Symbol('abandon');
/** Réunit les chapitres : les étapes se suivent, les textes s'ajoutent. Une action du chapitre récent passe avant une action de même id plus ancienne. */
function reunir(a, b) {
  const r = { ...a, etapes: [...a.etapes, ...b.etapes], personnages: b.personnages };
  for (const k of ['scripts', 'competences', 'souvenirs', 'ecrans', 'zones']) r[k] = { ...a[k], ...b[k] };
  r.objets = { ...a.objets };
  for (const [id, o] of Object.entries(b.objets)) { const avant = a.objets[id]; r.objets[id] = avant ? { ...avant, ...o, actions: [...o.actions, ...avant.actions] } : o; }
  return r;
}
const chapitre = reunir(chapitre1, chapitre2);
export const CHAPITRE = chapitre;

function etatNeuf() {
  return { etape: 0, debutFait: false, drapeaux: {}, inventaire: [], competences: [], souvenirs: [], equipage: [], caches: [], vus: {}, faim: 0.5, air: 0.62, compte: null, conteneurs: 0, temps: 0, objectif: null, liste: null, hasard: 0, perso: 'eli' };
}

export class Partie extends Emetteur {
  constructor(app, sauvegarde) {
    super();
    this.app = app; this.donnees = chapitre; this.etapes = chapitre.etapes;
    this.etat = sauvegarde?.etat ? { ...etatNeuf(), ...sauvegarde.etat } : etatNeuf();
    this.scene = null; this.hud = null; this.pause = false; this._transition = false; this._alerteAir = 0; this.vivante = true; this._scripts = 0;
  }
  get etape() { return this.etapes[this.etat.etape]; }
  get numero() { return this.etat.etape + 1; }
  sceneCourante() { return this.etape.scene; }
  arreter() { this.vivante = false; }

  // ---------- Conditions ----------
  si(c) {
    if (!c) return true; const e = this.etat;
    if (c.etape_min !== undefined && this.numero < c.etape_min) return false;
    if (c.etape_max !== undefined && this.numero > c.etape_max) return false;
    if (c.drapeau && !e.drapeaux[c.drapeau]) return false;
    if (c.sans && e.drapeaux[c.sans]) return false;
    if (c.perso && (e.perso || 'eli') !== c.perso) return false;
    if (c.a && !e.inventaire.includes(c.a)) return false;
    if (c.pas && e.inventaire.includes(c.pas)) return false;
    if (c.competence && !e.competences.includes(c.competence)) return false;
    if (c.sans_competence && e.competences.includes(c.sans_competence)) return false;
    if (c.equipage_min !== undefined && e.equipage.length < c.equipage_min) return false;
    return true;
  }
  /** Change le personnage dirigé (Eli ou Chloé). */
  choisirPerso(p) { if (this.etat.perso === p) return; this.etat.perso = p; this.emettre('etat'); this.scene?.appliquerEtat?.(); }
  drapeau(n) { return !!this.etat.drapeaux[n]; }
  /** Le lieu de l'objectif (objet ou pièce), si Eli sait où aller. Dans les données : "repere": "nom", ou une liste [{ si, vers }]. */
  repere() { const r = this.etape.repere; return Array.isArray(r) ? r.find((x) => this.si(x.si))?.vers || null : r || null; }
  possede(n) { return this.etat.inventaire.includes(n); }

  // ---------- Branchement à une scène ----------
  /** La scène (vaisseau ou planète) se branche quand elle est prête : on lance ou on reprend l'étape. */
  async attacher(scene, hud) {
    this.scene = scene; this.hud = hud;
    hud.objectif(this.etat.objectif || this.etape.objectif, true);
    hud.jauges(this.drapeau('jauges'), this.etat.faim, this.etat.air);
    hud.compte(this.etat.compte);
    if (this.etat.liste) this._majListe();
    if (!this.etat.debutFait) await this._debut();
    this.verifier();
  }
  async _debut() {
    const e = this.etape; this.etat.objectif = e.objectif; this.sauver();
    // L'objectif s'affiche après la mise en scène d'ouverture de l'étape.
    const idx = this.etat.etape;
    await this.executer(e.debut || []);
    if (!this.vivante || this.etat.etape !== idx) return;
    this.hud?.objectif(this.etat.objectif || e.objectif);
    this.etat.debutFait = true; this.sauver();
  }

  // ---------- Événements et étapes ----------
  /** Un événement du jeu : « interaction:objet:action », « zone:nom », « evt:nom ». */
  evenement(nom) {
    if (!this.vivante) return; this.emettre('evenement', nom);
    if (this._transition) return;
    const e = this.etape;
    if ((e.fin_si || []).includes(nom) && this.si(e.fin_cond)) return void this._terminer();
    const suiv = this.etapes[this.etat.etape + 1];
    if (suiv?.sautable && (suiv.fin_si || []).includes(nom)) return void this._terminer({ saut: true });
  }
  /** Revérifie les déclencheurs « permanents » (zone où l'on se trouve, compteurs) après un changement d'état. */
  verifier() {
    if (this._transition || !this.scene) return; const e = this.etape;
    // « deja » : ce que l'étape demande est déjà fait (le joueur a pris de l'avance) : elle se valide seule.
    if (e.deja && this.si(e.deja)) return void this._terminer();
    if (!this.si(e.fin_cond)) return;
    for (const t of e.fin_si || []) {
      if (t.startsWith('zone:') && this.scene.dansZone?.(t.slice(5))) return void this._terminer();
      if (t === 'evt:equipage' && e.fin_cond?.equipage_min) return void this._terminer();
    }
  }
  async _terminer({ saut = false } = {}) {
    if (this._transition) return; this._transition = true;
    let suite = false;
    try {
      const e = this.etape;
      if (!saut) await this.executer(e.fin || []);
      this._acquerir(e);
      if (saut) { this.etat.etape++; this._acquerir(this.etape); }
      if (this.etat.etape >= this.etapes.length - 1) return;
      this.etat.etape++; this.etat.debutFait = false; this.etat.objectif = null;
      const n = this.etape; this.emettre('etape', this.numero, n);
      if (n.scene !== this.scene.nom) { this.sauver(); this._transition = false; await this.app.aller(n.scene, { transition: n.transition }); return; }
      this._transition = false;
      await this._debut(); suite = true;
    } finally { this._transition = false; }
    // Une fois le verrou rendu : l'étape suivante est peut-être déjà remplie.
    if (suite) this.verifier();
  }
  _acquerir(e) {
    const a = e.acquis; if (!a) return; const s = this.etat;
    for (const d of a.drapeaux || []) s.drapeaux[d] = true;
    for (const d of a.retire || []) delete s.drapeaux[d];
    for (const k of ['inventaire', 'competences', 'souvenirs', 'equipage']) for (const v of a[k] || []) { if (k === 'equipage' && s.equipage.length >= 3) break; if (!s[k].includes(v)) s[k].push(v); }
    if (a.conteneurs) s.conteneurs = a.conteneurs;
    for (const i of s.inventaire) { const o = chapitre.inventaire[i]?.objet || i; if (!s.caches.includes(o)) s.caches.push(o); }
  }

  // ---------- Objets ----------
  /** Les actions possibles sur un objet, selon l'état de l'histoire. */
  actions(idObjet) {
    const o = chapitre.objets[idObjet]; if (!o) return [];
    const vues = new Set(), liste = [];
    for (const a of o.actions) { if (vues.has(a.id) || !this.si(a.si)) continue; vues.add(a.id); liste.push(a); }
    return liste;
  }
  nomObjet(idObjet) { return chapitre.objets[idObjet]?.nom || ''; }
  async interagir(idObjet, idAction, idInstance = null) {
    const o = chapitre.objets[idObjet]; const a = this.actions(idObjet).find((x) => x.id === idAction); if (!a) return;
    const fini = await this.executer(a.script || []);
    if (!fini) return;
    this.sauver();
    for (const n of [`interaction:${idInstance || idObjet}:${idAction}`, `interaction:${idObjet}:${idAction}`, `interaction:${idObjet}`, o.famille ? `interaction:${o.famille}` : null]) { if (n) this.evenement(n); if (this._transition) break; }
  }
  /** Scripts joués à la première entrée dans une zone ou une pièce. */
  async entreeZone(id) {
    this.evenement('zone:' + id);
    for (const r of chapitre.zones[id] || []) {
      if (r.une_fois && this.etat.vus[r.une_fois]) continue; if (!this.si(r.si)) continue;
      if (r.une_fois) this.etat.vus[r.une_fois] = true;
      this.executer(r.script);
    }
  }

  // ---------- Scripts ----------
  /** Joue une suite de commandes. Retourne false si le script a été abandonné (mini-jeu quitté, condition fausse). */
  async executer(script) {
    this._scripts++;
    try { for (const cmd of script) { if (!this.vivante) return false; await this._commande(cmd); } return true; }
    catch (e) { if (e === ABANDON) return false; console.error('Script interrompu :', e); return false; }
    finally { this._scripts--; }
  }
  async _commande([nom, a, b]) {
    const s = this.etat, hud = this.hud, scene = this.scene, audio = this.app.audio;
    switch (nom) {
      // À deux, on précise que c'est Eli qui parle.
      case 'pensee': return hud.pensee(a, b, { nom: s.drapeaux.duo ? chapitre.personnages.eli.nom : null });
      case 'pensee_hasard': return this._commande(['pensee', a[(s.hasard++) % a.length]]);
      case 'dit': return hud.pensee(b, null, { nom: chapitre.personnages[a].nom, qui: a });
      case 'perso': this.choisirPerso(a); return;
      case 'attendre': return attendre(a * 1000);
      case 'son': audio.jouer(a, { volume: b ?? 0.8 }); return;
      case 'musique': audio.musique(a); return;
      case 'drapeau': s.drapeaux[a] = true; this.emettre('etat'); scene?.appliquerEtat?.(); if (a === 'jauges') hud.jauges(true, s.faim, s.air); this.verifier(); return;
      case 'retirer_drapeau': delete s.drapeaux[a]; this.emettre('etat'); scene?.appliquerEtat?.(); return;
      case 'donner': if (!s.inventaire.includes(a)) { s.inventaire.push(a); audio.jouer('prendre', { volume: 0.7 }); hud.notif(chapitre.inventaire[a]?.nom || a, 'Ajouté au sac'); vibrer(20, this.app.reglages); this._majListe(true); } return;
      case 'cacher': if (!s.caches.includes(a)) s.caches.push(a); scene?.cacher?.(a); return;
      case 'competence': if (!s.competences.includes(a)) { s.competences.push(a); await hud.competence(chapitre.competences[a]); } return;
      case 'souvenir': if (!s.souvenirs.includes(a)) s.souvenirs.push(a); return hud.souvenir(chapitre.souvenirs[a]);
      case 'equipage': {
        const d = chapitre.equipage[a], nouveau = !s.equipage.includes(a);
        await hud.pensee(d.objet);
        if (nouveau) { s.equipage.push(a); await hud.microflash(d); }
        await hud.pensee(d.pensee);
        if (nouveau) { hud.notif(d.nom, `Journal · Équipage ${s.equipage.length}/5`); this.sauver(); this.evenement('evt:equipage'); }
        return;
      }
      case 'ecran': { const d = chapitre.ecrans[a], v = (d.variantes || []).find((x) => this.si(x.si)); return hud.ecran(a, v ? { ...d, suite: `${v.texte} ${d.suite}` } : d); }
      case 'cinematique': return scene?.cinematique?.(a);
      case 'objectif': s.objectif = a; hud.objectif(a); return;
      case 'objectif_si': if (this.numero === a) { s.objectif = b; hud.objectif(b); } return;
      case 'tuto': hud.tuto(a); return;
      case 'notif': hud.notif(a); return;
      case 'jauge': s[a] = b; return;
      case 'evenement': this.evenement('evt:' + a); return;
      case 'script': { const ok = await this.executer(chapitre.scripts[a] || []); if (!ok) throw ABANDON; return; }
      case 'minijeu': { const ok = await scene.minijeu(a); if (!ok) throw ABANDON; return; }
      case 'verifier': if (!this.si(a)) { await hud.pensee(b); throw ABANDON; } return;
      case 'liste': s.liste = a; this._majListe(); return;
      case 'compte':
        if (a === 'demarrer') { s.compte = DUREES_PORTE[this.app.reglages.lire('jeu.compteARebours')] || DUREES_PORTE.normal; hud.compte(s.compte); }
        else { s.compte = null; hud.compte(null); }
        return;
      default: console.warn('Commande inconnue :', nom);
    }
  }
  _majListe(verifierComplet = false) {
    const s = this.etat; if (!s.liste) return; const l = chapitre.listes[s.liste]; if (!l) return;
    const faits = l.elements.map((e) => s.inventaire.includes(e));
    if (faits.every(Boolean)) {
      this.hud?.liste(null);
      if (verifierComplet && !s.vus['liste_' + s.liste]) { s.vus['liste_' + s.liste] = true; this.executer(l.complet || []); }
      return;
    }
    this.hud?.liste(l.titre, l.elements.map((e, i) => ({ texte: chapitre.inventaire[e]?.nom || e, fait: faits[i] })));
  }

  // ---------- Temps, jauges, compte à rebours ----------
  maj(dt) {
    if (this.pause || !this.vivante || !this.hud) return;
    const s = this.etat; s.temps += dt;
    // La faim baisse lentement. L'air suit la cible de l'étape, et se répare à la fin du chapitre.
    s.faim = borner(s.faim - dt * 0.00035, 0.03, 1);
    const cibleAir = s.drapeaux.air_repare ? 0.96 : this.etape.air ?? s.air;
    s.air = s.drapeaux.air_repare ? amortir(s.air, cibleAir, 0.35, dt) : Math.max(0.22, s.air > cibleAir ? s.air - dt * 0.004 : s.air - dt * 0.00012);
    this.hud.jauges(!!s.drapeaux.jauges, s.faim, s.air);
    if (s.drapeaux.jauges && s.air < 0.4 && !s.drapeaux.air_repare) {
      this._alerteAir -= dt; if (this._alerteAir <= 0) { this._alerteAir = 26; this.app.audio.jouer('alerte_temps', { volume: 0.3, hauteur: 0.7 }); }
    }
    if (s.compte !== null && !this.scene?.compteSuspendu) {
      const avant = s.compte; s.compte = Math.max(0, s.compte - dt); this.hud.compte(s.compte);
      for (const seuil of [300, 120, 60, 30, 10]) if (avant > seuil && s.compte <= seuil) { this.app.audio.jouer('alerte_temps', { volume: 0.6 }); vibrer([60, 60, 60], this.app.reglages); }
      if (s.compte <= 10 && Math.floor(avant) !== Math.floor(s.compte)) this.app.audio.jouer('tic', { volume: 0.6 });
      if (s.compte <= 0) this._echec();
    }
  }
  /** Le compte à rebours est tombé à zéro : le vaisseau repart. On reprend juste avant l'ouverture de la porte. */
  async _echec() {
    if (this._enEchec) return; this._enEchec = true; this.pause = true;
    this.app.audio.jouer('echec', { volume: 0.9 });
    const surPlanete = this.scene?.nom === 'planete';
    this.scene?.surEchec?.();
    await this.hud.ecran('echec', chapitre.ecrans[surPlanete ? 'echec_planete' : 'echec_vaisseau']);
    const garde = { equipage: [...this.etat.equipage], vus: { ...this.etat.vus }, temps: this.etat.temps };
    this.allerEtape(11); Object.assign(this.etat, { temps: garde.temps }); this.etat.equipage = garde.equipage; this.etat.vus = { ...garde.vus };
    delete this.etat.vus.liste_preparation;
    this.sauver(); this.pause = false; this._enEchec = false;
    await this.app.aller('vaisseau', { reprise: true });
  }

  // ---------- Sauvegarde et saut d'étape ----------
  sauver() { Sauvegarde.ecrire({ version: 1, etat: this.etat, etape: this.etape.id }); }
  /** Reconstruit l'état tel qu'il est au début de l'étape n. Sert au mode debug et à la reprise après un échec. */
  allerEtape(n) {
    n = borner(n, 1, this.etapes.length);
    const s = this.etat = etatNeuf();
    for (let i = 0; i < n - 1; i++) { s.etape = i; this._acquerir(this.etapes[i]); }
    s.etape = n - 1; const e = this.etape;
    s.faim = e.faim ?? 0.5; s.air = e.air ?? 0.5; s.debutFait = false; s.perso = e.perso || 'eli';
    if (n >= 12 && n <= 14) { s.compte = DUREES_PORTE[this.app.reglages.lire('jeu.compteARebours')] || DUREES_PORTE.normal; }
    if (n === 12) s.liste = null;
    if (n >= 13) s.vus.liste_preparation = true;
    if (n === 13) { s.conteneurs = 0; s.inventaire = s.inventaire.filter((i) => i !== 'calcaire'); }
    for (const z of Object.keys(chapitre.zones)) for (const r of chapitre.zones[z]) if (r.une_fois && (n < 17 || chapitre1.zones[z])) s.vus[r.une_fois] = true;
    this._transition = false; this._enEchec = false;
  }
  /** Résumé pour l'écran de fin. */
  bilan() { const s = this.etat; return { souvenirs: s.souvenirs.length, equipage: s.equipage.length, temps: s.temps }; }
}
