// L'interface en jeu : objectif, jauges, compte à rebours, pensées d'Eli, menu d'actions en cercle,
// écrans des consoles, souvenirs, journal, pause.
import './hud.css';
import { el, attendre, Emetteur, formatDuree, borner, ecrireTexte } from '../noyau/outils.js';
import { bouton, montrer, ICONES, confirmer, basculerPleinEcran } from './kit.js';
import { texteEnGlyphes, glyphesHasard } from './glyphes.js';
import { DECORS } from './decors.js';
import { ouvrirReglages } from './reglages-ui.js';

export class Hud extends Emetteur {
  constructor(app) {
    super();
    this.app = app; this.audio = app.audio; this.reglages = app.reglages; this.modales = 0;
    this._file = []; this._enCours = false; this._passer = null;
    this.eCap = el('em.cap', null, [el('i', { html: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .8 10.6 11 6 8.4 1.4 11Z" fill="currentColor"/></svg>' }), el('u')]); this.eCap.hidden = true;
    this.eObjectif = el('div.hud-objectif', null, [el('small', null, ['Objectif', this.eCap]), el('span')]);
    this.eFaim = this._jauge('faim', 'Faim'); this.eAir = this._jauge('air', 'Air');
    this.eJauges = el('div.hud-jauges', null, [this.eFaim.racine, this.eAir.racine]);
    this.eCompte = el('div.hud-compte', null, [el('small', { texte: 'Départ dans' }), el('b', { texte: '00:00' })]);
    this.eListe = el('div.hud-liste');
    this.ePensee = el('div.hud-pensee', { 'aria-live': 'polite' });
    this.eTuto = el('div.hud-tuto'); this.eNotifs = el('div.hud-notifs');
    this.eBoutons = el('div.hud-boutons', null, [
      bouton('', { classe: 'rond', icone: 'plein', titre: 'Plein écran', action: () => basculerPleinEcran(app) }),
      bouton('', { classe: 'rond', icone: 'pause', titre: 'Pause', action: () => this.emettre('pause') }),
      bouton('', { classe: 'rond', icone: 'journal', titre: 'Journal', action: () => this.emettre('journal') }),
      bouton('', { classe: 'rond', icone: 'saut', titre: 'Sauter', action: () => this.emettre('saut') }),
    ]);
    this.ePerso = el('button.hud-perso', { type: 'button', title: 'Changer de personnage', hidden: true, onclick: () => this.emettre('perso') }, [el('small'), el('b')]);
    this.racine = el('div.hud.bandes-cinema', null, [
      el('div.hud-haut', null, [this.eObjectif, el('div.hud-droite', null, [this.eJauges, this.eCompte])]),
      this.eListe, this.eTuto, this.eNotifs, this.ePensee, this.eBoutons, this.ePerso,
    ]);
    app.racine.prepend(this.racine);
    this._taille = () => this.racine.style.setProperty('--taille-st', this.reglages.lire('jeu.tailleSousTitres'));
    this._taille(); this._off = this.reglages.sur('change', this._taille);
    this._objectif = null; this._compteAff = null; this._jv = [null, null, null];
  }
  _jauge(classe, nom) { const i = el('i'), val = el('span.val'); return { racine: el('div.jauge.' + classe, null, [el('span', { texte: nom }), el('div.barre', null, [i]), val]), i, val }; }
  liberer() { this._off?.(); this.fermerRadial(); this.racine.remove(); this._file = []; this._passer?.(); }

  /** Mode cinéma : cache l'interface et pose deux bandes noires. */
  cinema(actif, bandes = true) { this.racine.classList.toggle('cinema', actif); this.racine.classList.toggle('bandes-cinema', bandes); }
  get occupe() { return this.modales > 0; }

  // ---------- Éléments permanents ----------
  objectif(texte, immediat = false) {
    if (!texte || texte === this._objectif) return; this._objectif = texte;
    this.eObjectif.lastChild.textContent = texte;
    if (!immediat) { this.eObjectif.classList.remove('change'); void this.eObjectif.offsetWidth; this.eObjectif.classList.add('change'); this.audio.jouer('ui_valide', { volume: 0.35 }); }
  }
  jauges(visible, faim, air) {
    const v = this._jv; if (v[0] === visible && Math.abs(v[1] - faim) < 0.004 && Math.abs(v[2] - air) < 0.004) return; this._jv = [visible, faim, air];
    this.eJauges.classList.toggle('visible', !!visible);
    for (const [j, x, seuil] of [[this.eFaim, faim, 0.15], [this.eAir, air, 0.4]]) { j.i.style.width = Math.round(x * 100) + '%'; j.val.textContent = Math.round(x * 100) + ' %'; j.racine.classList.toggle('bas', x < seuil); }
  }
  compte(secondes) {
    const aff = secondes === null || secondes === undefined ? null : formatDuree(secondes);
    if (aff === this._compteAff) return; this._compteAff = aff;
    this.eCompte.classList.toggle('visible', aff !== null);
    if (aff !== null) { this.eCompte.lastChild.textContent = aff; this.eCompte.classList.toggle('urgent', secondes <= 60); }
  }
  liste(titre, elements = []) {
    this.eListe.classList.toggle('visible', !!titre); if (!titre) return;
    this.eListe.replaceChildren(el('h4', { texte: titre }), el('ul', null, elements.map((e) => el('li' + (e.fait ? '.fait' : ''), { texte: e.texte }))));
  }
  tuto(texte, duree = 6500) { this.eTuto.textContent = texte; this.eTuto.classList.add('visible'); clearTimeout(this._tTuto); this._tTuto = setTimeout(() => this.eTuto.classList.remove('visible'), duree); }
  notif(titre, sur = null) { const n = el('div.notif', null, [sur ? el('small', { texte: sur }) : null, el('span', { texte: titre })]); this.eNotifs.append(n); setTimeout(() => n.remove(), 3700); }

  // ---------- Pensées d'Eli (sous-titres) ----------
  /** Affiche une pensée, lettre par lettre. La promesse se résout quand elle a été lue. */
  pensee(texte, duree = null, { voix = false, nom = null, qui = null } = {}) {
    return new Promise((res) => { this._file.push({ texte, duree, voix, nom, qui, res }); if (!this._enCours) this._suivante(); });
  }
  async _suivante() {
    const p = this._file.shift(); if (!p) { this._enCours = false; return; }
    this._enCours = true;
    const v = this.reglages.lire('jeu.vitesseTexte'), vu = el('span'), reste = el('span.fantome', { texte: p.texte }), ligne = el('p' + (p.qui ? '.qui-' + p.qui : ''), null, [p.nom ? el('b.locuteur', { texte: p.nom }) : null, vu, reste]);
    this.ePensee.classList.toggle('voix', !!p.voix); this.ePensee.replaceChildren(ligne);
    let saute = false; this._passer = () => { saute = true; };
    const pas = 1000 / (42 * v);
    await ecrireTexte(p.texte.length, pas, (i) => { vu.textContent = p.texte.slice(0, i); reste.textContent = p.texte.slice(i); }, () => !saute, () => this.audio.jouer('texte', { volume: 0.12, hasard: 0.2 }));
    vu.textContent = p.texte; reste.textContent = '';
    const tenue = p.duree ? p.duree * 1000 : (1100 + p.texte.length * 38) / Math.sqrt(v);
    const fin = performance.now() + tenue; saute = false;
    while (performance.now() < fin && !saute) await attendre(60);
    this._passer = null;
    if (!this._file.length) { ligne.style.transition = 'opacity .35s'; ligne.style.opacity = '0'; await attendre(280); if (!this._file.length) this.ePensee.replaceChildren(); }
    p.res(); this._suivante();
  }
  /** Un toucher pendant une pensée la fait passer plus vite. */
  accelerer() { if (this._passer) { this._passer(); return true; } return false; }

  // ---------- Menu d'actions en cercle ----------
  /** @returns Promise<string|null> l'identifiant de l'action choisie */
  radial({ x, y, nom, actions }) {
    this.fermerRadial();
    return new Promise((res) => {
      const r = this.app.racine.getBoundingClientRect(), em = parseFloat(getComputedStyle(this.racine).fontSize) || 16, marge = em * 5.6;
      const cx = borner(x, marge, r.width - marge), cy = borner(y, marge + em, r.height - marge - em * 0.6);
      const racine = el('div.radial', { style: { left: cx + 'px', top: cy + 'px' }, role: 'menu', 'aria-label': nom });
      racine.append(el('div.nom', { texte: nom }));
      const n = actions.length, rayon = Math.max(64, em * 4.3);
      actions.forEach((a, i) => {
        const ang = -Math.PI / 2 + (n === 1 ? 0 : (i / n) * Math.PI * 2);
        const b = el('button', { type: 'button', role: 'menuitem', style: { '--dx': Math.cos(ang) * rayon + 'px', '--dy': Math.sin(ang) * rayon + 'px' }, html: (ICONES[a.icone] || ICONES[a.id] || ICONES.utiliser) + `<span>${a.texte}</span>` });
        b.style.setProperty('--dx', Math.cos(ang) * rayon + 'px'); b.style.setProperty('--dy', Math.sin(ang) * rayon + 'px');
        b.addEventListener('click', (e) => { e.stopPropagation(); finir(a.id); });
        racine.append(b);
      });
      const finir = (v) => { if (!this._radial) return; this._radial = null; racine.classList.remove('ouvert'); setTimeout(() => racine.remove(), 200); res(v); };
      this._radial = { finir, racine };
      this.racine.append(racine); this.audio.jouer('ui_ouvrir', { volume: 0.35, hauteur: 1.3 });
      requestAnimationFrame(() => requestAnimationFrame(() => racine.classList.add('ouvert')));
    });
  }
  fermerRadial() { if (this._radial) { this._radial.finir(null); return true; } return false; }
  get radialOuvert() { return !!this._radial; }

  /** Le petit point au milieu de l'écran, qui montre où on regarde. */
  /** Les paupières du personnage : 0 = yeux ouverts, 1 = fermés. */
  paupieres(k, duree = 600) {
    if (!this.ePaup) { this.ePaup = el('div.hud-paupieres', null, [el('i'), el('i')]); this.ePaup.style.setProperty('--p', 0); this.racine.prepend(this.ePaup); this.ePaup.offsetWidth; }
    this.ePaup.style.setProperty('--d', duree + 'ms'); this.ePaup.style.setProperty('--p', k);
  }
  /** La boussole : un ruban qui défile, avec les lieux utiles. lacet en radians, null pour la cacher. */
  boussole(lacet, reperes = []) {
    if (!this.eBouss) {
      this.eRuban = el('div.ruban'); this.eBouss = el('div.hud-boussole', { 'aria-hidden': 'true' }, [this.eRuban]);
      for (let a = -360; a < 720; a += 15) { const q = ((a % 360) + 360) % 360, n = { 0: 'N', 90: 'E', 180: 'S', 270: 'O' }[q]; this.eRuban.append(el(n ? 'b' : 'i', { texte: n || (q % 45 ? '' : q), style: { left: `${((a + 360) / 1080) * 100}%` } })); }
      this.racine.append(this.eBouss); this._reperes = [];
    }
    const vu = lacet !== null; if (vu !== this._boussVue) { this._boussVue = vu; this.eBouss.classList.toggle('visible', vu); } if (!vu) return;
    const deg = ((-lacet * 180 / Math.PI) % 360 + 360) % 360; if (Math.abs(deg - (this._boussCap ?? -9)) > 0.15) { this._boussCap = deg; this.eRuban.style.transform = `translateX(${-((deg + 360) / 1080) * 100}%)`; }
    reperes?.forEach((p, i) => { let e = this._reperes[i]; if (!e) { e = this._reperes[i] = el('span', null, [el('u'), el('em')]); this.eBouss.append(e); }
      let da = ((lacet - p.angle) * 180 / Math.PI) % 360; if (da > 180) da -= 360; if (da < -180) da += 360; const g = Math.max(-50, Math.min(50, da / 1.2)); e.style.left = 50 + g * 0.96 + '%'; e.classList.toggle('bord', Math.abs(g) >= 50); const m = Math.round(p.d); if (m !== e._m) { e._m = m; } const tx = `${p.nom} · ${m} m`; if (tx !== e._tx) { e._tx = tx; e.lastChild.textContent = tx; } });
    this._reperes.forEach((e, i) => { e.hidden = i >= (reperes?.length || 0); });
  }
  /** À côté du mot « Objectif » : une flèche vers le chemin à prendre, et la distance qui reste. null pour la cacher. */
  cap(lacet, but) {
    if (this.eCap.hidden === !!but) this.eCap.hidden = !but; if (!but) return;
    const a = Math.round((lacet - but.angle) * 180 / Math.PI), m = Math.round(but.d); if (a !== this._capA) { this._capA = a; this.eCap.firstChild.style.transform = `rotate(${a}deg)`; } if (m !== this._capM) { this._capM = m; this.eCap.lastChild.textContent = m + ' m'; }
  }
  reticule(v) { if (!this.eRet) { this.eRet = el('div.hud-reticule'); this.racine.append(this.eRet); } if (v !== this._ret) { this._ret = v; this.eRet.classList.toggle('visible', v); } }
  /** L'invite d'action au-dessus de l'objet proche : « E · Examiner ». Un bouton au doigt. */
  invite(i) {
    if (!this.eInvite) { this.eInvite = el('button.hud-invite', { type: 'button' }, [el('kbd', { texte: 'E' }), el('span', null, [el('b'), el('small')])]); this.eInvite.addEventListener('click', () => this._agir?.()); this.racine.append(this.eInvite); }
    const v = !!i && i.devant && !this.radialOuvert && !this.occupe; this.eInvite.classList.toggle('visible', v); if (!v) return; this._agir = i.agir;
    const r = this.app.moteur, x = borner(i.x, 90, r.largeur - (this.ePerso.hidden ? 160 : 230)); // à droite : la colonne de boutons
    // Sous le nom de la zone tant qu'il est affiché au milieu.
    const haut = this.eNotifs.childElementCount && Math.abs(x - r.largeur / 2) < 190 ? this.eNotifs.offsetTop + this.eNotifs.offsetHeight + 62 : 126;
    this.eInvite.style.transform = `translate(-50%,-100%) translate(${x}px,${borner(i.y, haut, r.hauteur - 40)}px)`;
    const cle = i.nom + i.action; if (cle !== this._cleInvite) { this._cleInvite = cle; this.eInvite.querySelector('b').textContent = i.action || ''; this.eInvite.querySelector('small').textContent = i.nom || ''; }
  }
  /** Le joystick au doigt : deux ronds, là où le pouce est posé. */
  stick(e) {
    if (!this.eStick) { this.eStick = el('div.hud-stick', null, [el('i')]); this.racine.append(this.eStick); }
    this.eStick.classList.toggle('visible', !!e); this.eStick.classList.toggle('court', !!e?.court); if (!e) return; this.eStick.style.left = e.x0 + 'px'; this.eStick.style.top = e.y0 + 'px'; this.eStick.firstChild.style.transform = `translate(${e.dx}px,${e.dy}px)`;
  }

  /** Le bouton qui montre qui on dirige. noms : { actif, autre }, ou null pour le cacher. */
  perso(noms) { this.ePerso.hidden = !noms; if (!noms) return; this.ePerso.querySelector('b').textContent = noms.actif; this.ePerso.querySelector('small').textContent = 'Passer à ' + noms.autre; }
  /** Des signes extraterrestres qui envahissent la vue pendant un spasme de Chloé. */
  signes(html, duree = 1800) { const e = el('div.hud-signes', { html }); this.app.racine.append(e); setTimeout(() => e.remove(), duree); }

  // ---------- Moments forts ----------
  async competence(def) {
    this.audio.jouer('competence', { volume: 0.8 });
    const e = el('div.competence', null, [el('small', { texte: 'Compétence débloquée' }), el('b', { texte: def.nom }), el('span', { texte: def.texte })]);
    this.racine.append(e); await attendre(3600); setTimeout(() => e.remove(), 900);
  }
  /** Flash souvenir : image désaturée, son étouffé, quelques lignes. */
  async souvenir(def, { rejoue = false } = {}) {
    this.modales++; this.audio.jouer('souvenir', { volume: 0.9 });
    const texte = el('div.texte'), e = el('div.souvenir', null, [el('div.image', { html: DECORS[def.decor] || DECORS.voix }), el('div.titre', { texte: 'Souvenir · ' + def.titre }), texte]);
    this.app.racine.append(e); this.app.moteur.effet('desat', 1);
    const bus = this.audio.bus?.ambiance, c = this.audio.ctx; if (bus && c) bus.gain.setTargetAtTime(this.reglages.lire('audio.ambiance') * 0.2, c.currentTime, 0.1);
    const par = (def.duree * 1000) / def.lignes.length;
    for (const l of def.lignes) { texte.style.opacity = '0'; await attendre(180); texte.textContent = l; texte.style.opacity = '1'; await attendre(par - 180); }
    e.classList.add('sortie'); this.audio.jouer('souffle', { volume: 0.5 });
    if (bus && c) bus.gain.setTargetAtTime(this.reglages.lire('audio.ambiance'), c.currentTime, 0.4);
    await attendre(650); e.remove(); this.app.moteur.effet('desat', 0); this.modales--;
    if (!rejoue) this.notif(def.titre, 'Souvenir retrouvé');
  }
  /** Micro-flash de deux secondes : image floue et une phrase entendue. */
  async microflash(def) {
    this.modales++; this.audio.jouer('souvenir', { volume: 0.5, hauteur: 1.4 });
    const e = el('div.souvenir.micro', null, [el('div.image', { html: DECORS[def.decor] || DECORS.voix }), el('div.texte', { texte: def.flash })]);
    this.app.racine.append(e); await attendre(2100); e.classList.add('sortie'); await attendre(600); e.remove(); this.modales--;
  }

  // ---------- Écrans plein cadre ----------
  async ecran(nom, def) {
    this.modales++; this.fermerRadial();
    try {
      if (nom === 'distributeur') return await this._distributeur(def);
      if (nom === 'kino_planete') return await this._kinoPlanete(def);
      if (nom.startsWith('fin_')) return await this._finChapitre(def);
      if (nom === 'echec') return await this._echec(def);
      return await this._console(def);
    } finally { this.modales--; }
  }
  _console(def) {
    return new Promise((resoudre) => {
      const v = this.reglages.lire('jeu.vitesseTexte');
      const lignes = el('div.lignes'), pensee = el('div.pensee-ecran'), pages = el('span.pages'), suivant = bouton('Suivant', { classe: 'centre' });
      const cadre = def.video ? el('div.cadre', { html: DECORS.message }) : null, voix = def.video ? el('div.voix') : null;
      if (cadre) cadre.append(el('span.rec', { texte: '● Enregistrement · date illisible' }));
      const panneau = el('div.panneau.console' + (def.video ? '.video' : ''), null, [
        el('div.entete', null, [el('h2', { texte: def.titre }), el('span.glyphes', { html: glyphesHasard(9, def.titre.length) })]),
        cadre, def.video ? voix : lignes, def.video ? null : pensee, el('div.actions', null, [pages, suivant]),
      ]);
      const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true', 'aria-label': def.titre }, [panneau]);
      const fermer = montrer(this.app.racine, ecran, this.audio);
      let page = -1, jeton = 0;
      const montrerPage = async () => {
        page++; const moi = ++jeton;
        if (page >= def.pages.length) { await fermer(); resoudre(); return; }
        const p = def.pages[page]; pages.textContent = `${page + 1} / ${def.pages.length}`;
        suivant.lastChild.textContent = page === def.pages.length - 1 ? 'Fermer' : 'Suivant';
        panneau.classList.toggle('alerte', p.ton === 'alerte'); panneau.classList.toggle('ok', p.ton === 'ok');
        if (def.video) {
          voix.textContent = ''; await ecrireTexte(p.voix.length, 26 / v, (i) => { if (moi === jeton) voix.textContent = p.voix.slice(0, i); }, () => moi === jeton, () => this.audio.jouer('texte', { volume: 0.1, hauteur: 0.7 }));
          return;
        }
        lignes.replaceChildren(); pensee.classList.remove('visible'); pensee.textContent = p.pensee || '';
        const toutes = [...(p.lignes || []).map((t) => ({ t })), ...(p.accent ? [{ t: p.accent, accent: true }] : [])];
        for (const l of toutes) {
          if (moi !== jeton) return;
          const d = el('div.ligne' + (l.accent ? '.accent' : ''));
          if (p.glyphes) { d.innerHTML = `<span class="glyphes">${texteEnGlyphes(l.t)}</span>`; lignes.append(d); this.audio.jouer('donnees', { volume: 0.12 }); await attendre(520 / v); if (moi !== jeton) return; d.textContent = l.t; }
          else { d.textContent = l.t; lignes.append(d); this.audio.jouer(l.accent ? 'ui_valide' : 'texte', { volume: l.accent ? 0.4 : 0.25 }); }
          await attendre((l.accent ? 500 : 260) / v);
        }
        if (p.pensee && moi === jeton) { await attendre(300); pensee.classList.add('visible'); }
      };
      suivant.addEventListener('click', montrerPage);
      montrerPage();
    });
  }
  _distributeur(def) {
    return new Promise((resoudre) => {
      const corps = el('div');
      const panneau = el('div.panneau.console', null, [el('div.entete', null, [el('h2', { texte: def.titre }), el('span.glyphes', { html: glyphesHasard(7, 3) })]), corps]);
      const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true' }, [panneau]);
      const fermer = montrer(this.app.racine, ecran, this.audio);
      const servir = async () => {
        const barre = el('i'); corps.replaceChildren(el('div.attente', null, [el('span', { texte: def.attente }), el('div.barre', null, [barre])]));
        this.audio.jouer('distributeur', { volume: 0.8 });
        barre.animate([{ width: '0%' }, { width: '100%' }], { duration: 2800, fill: 'forwards' });
        await attendre(2900);
        corps.replaceChildren(el('div.doses', null, [bouton(def.pret, { classe: 'centre', icone: 'manger', action: async () => { await fermer(); resoudre(); } })]));
      };
      corps.replaceChildren(el('div.doses', null, def.doses.map((d) => bouton(d, { classe: 'centre', action: servir }))));
    });
  }
  /** L'écran du kino : la planète « en direct » (petit rendu 2D) et les mesures qui tombent une à une. */
  _kinoPlanete(def) {
    return new Promise((resoudre) => {
      const cv = el('canvas', { width: 480, height: 270, style: { width: '100%', height: '100%', display: 'block' } });
      const dl = el('dl');
      const suivant = bouton('Fermer', { classe: 'centre' });
      const panneau = el('div.panneau.console', null, [
        el('div.entete', null, [el('h2', { texte: def.titre }), el('span.glyphes', { html: glyphesHasard(8, 5) })]),
        el('div.kino-vue', null, [el('div.fenetre-kino', null, [cv]), dl]), el('div.actions', null, [el('span.pages', { texte: 'Liaison stable' }), suivant]),
      ]);
      const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true' }, [panneau]);
      const fermer = montrer(this.app.racine, ecran, this.audio);
      let vivant = true; const c = cv.getContext('2d'), t0 = performance.now();
      const dessiner = () => {
        if (!vivant) return; requestAnimationFrame(dessiner);
        const t = (performance.now() - t0) / 1000, W = 480, H = 270;
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#cfd9dc'); g.addColorStop(0.55, '#f2e3c4'); g.addColorStop(1, '#e8c98f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        const sx = 330 - t * 3, sy = 64; const s = c.createRadialGradient(sx, sy, 0, sx, sy, 120); s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(0.12, 'rgba(255,255,255,.95)'); s.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = s; c.fillRect(0, 0, W, H);
        const dunes = [[150, 16, 0.006, '#d9bb84', 4], [172, 22, 0.009, '#cfa96c', 9], [200, 30, 0.013, '#b88f52', 18], [236, 26, 0.02, '#9c7640', 34]];
        for (const [y0, amp, f, col, vit] of dunes) {
          c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
          for (let x = 0; x <= W; x += 6) { const xx = x + t * vit; c.lineTo(x, y0 + Math.sin(xx * f) * amp + Math.sin(xx * f * 2.7 + 1.3) * amp * 0.4 + Math.sin(x * 0.2 + t * 6) * 0.6); }
          c.lineTo(W, H); c.closePath(); c.fill();
        }
        c.fillStyle = 'rgba(255,245,220,.5)'; for (let i = 0; i < 40; i++) { const px = ((i * 71 + t * (120 + (i % 5) * 40)) % (W + 40)) - 20, py = 150 + ((i * 37) % 110) + Math.sin(t * 3 + i) * 3; c.fillRect(px, py, 9 + (i % 4) * 4, 1); }
        c.strokeStyle = 'rgba(20,40,50,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(W / 2 - 14, H / 2); c.lineTo(W / 2 + 14, H / 2); c.moveTo(W / 2, H / 2 - 14); c.lineTo(W / 2, H / 2 + 14); c.stroke(); c.strokeRect(10, 10, W - 20, H - 20);
        if (Math.sin(t * 9) > 0.96) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(0, (t * 97) % H, W, 5); }
      };
      dessiner();
      (async () => {
        this.audio.jouer('kino', { volume: 0.6 });
        for (const [k, val] of def.donnees) { await attendre(1100); if (!vivant) return; dl.append(el('dt', { texte: k }), el('dd', { texte: val })); this.audio.jouer('mesure', { volume: 0.4 }); }
      })();
      suivant.addEventListener('click', async () => { vivant = false; await fermer(); resoudre(); });
    });
  }
  _finChapitre(def) {
    return new Promise((resoudre) => {
      const b = this.app.partie.bilan();
      this.audio.jouer('fin_chapitre', { volume: 0.9 });
      const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true' }, [el('div.fin-chapitre', null, [
        el('h1', { texte: def.titre }), el('div.trait'), el('h2', { texte: def.sous_titre }),
        el('dl', null, [el('dd', { texte: `${b.souvenirs} / ${def.souvenirs}` }), el('dt', { texte: 'Souvenirs retrouvés' }), el('dd', { texte: `${b.equipage} / 5` }), el('dt', { texte: 'Objets de l\'équipage' }), el('dd', { texte: formatDuree(b.temps) }), el('dt', { texte: 'Temps de jeu' })]),
        el('div.suite', { texte: def.suite }),
        bouton(def.bouton, { classe: 'centre', action: async () => { await fermer(); resoudre(); } }),
      ])]);
      const fermer = montrer(this.app.racine, ecran, this.audio, null);
    });
  }
  _echec(def) {
    return new Promise((resoudre) => {
      const ecran = el('div.ecran.voile', { role: 'alertdialog', 'aria-modal': 'true' }, [el('div.fin-chapitre.echec', null, [
        el('h1', { texte: def.titre }), el('div.trait'), el('p.suite', { texte: def.texte }),
        bouton(def.bouton, { classe: 'centre', action: async () => { await fermer(); resoudre(); } }),
      ])]);
      const fermer = montrer(this.app.racine, ecran, this.audio, null);
    });
  }

  // ---------- Journal ----------
  /** @param infos { plan, position: {x, z}, piece } pour dessiner le plan du vaisseau */
  journal(partie, infos = {}) {
    return new Promise((resoudre) => {
      this.modales++;
      const d = partie.donnees, s = partie.etat, corps = el('div.corps');
      const pages = {
        objectifs: () => [el('ul.objectifs-liste', null, partie.etapes.slice(0, s.etape + 1).map((e, i) => el('li' + (i === s.etape ? '.actuel' : '.fait'), null, [el('small', { texte: String(i + 1).padStart(2, '0') }), el('span', { texte: i === s.etape ? (s.objectif || e.objectif) : e.titre })])).reverse())],
        souvenirs: () => [el('div.grille', null, Object.entries(d.souvenirs).map(([id, v]) => s.souvenirs.includes(id)
          ? el('div.carte', null, [el('h4', { texte: v.titre }), el('p', { texte: v.lignes[0] }), bouton('Revoir', { icone: 'lire', action: () => this.souvenir(v, { rejoue: true }) })])
          : el('div.carte.vide', null, [el('h4', { texte: 'Souvenir perdu' }), el('em', { texte: 'Pas encore retrouvé.' })])))],
        equipage: () => [el('p.sous-titre-ecran', { texte: `Objets trouvés : ${s.equipage.length} / 5` }), el('div.grille', null, Object.entries(d.equipage).map(([id, v]) => s.equipage.includes(id)
          ? el('div.carte', null, [el('h4', { texte: v.nom }), el('p', { texte: v.objet }), el('em', { texte: '« ' + v.pensee + ' »' })])
          : el('div.carte.vide', null, [el('h4', { texte: '?' }), el('em', { texte: 'Une chambre à fouiller.' })])))],
        competences: () => [el('div.grille', null, s.competences.length ? s.competences.map((id) => el('div.carte', null, [el('h4', { texte: d.competences[id].nom }), el('p', { texte: d.competences[id].texte })])) : [el('div.carte.vide', null, [el('h4', { texte: 'Aucune' }), el('em', { texte: 'Tes souvenirs réveillent ce que tu sais faire.' })])])],
        sac: () => [el('div.grille', null, s.inventaire.length ? s.inventaire.map((id) => el('div.carte', null, [el('h4', { texte: d.inventaire[id]?.nom || id }), el('p', { texte: d.inventaire[id]?.texte || '' })])) : [el('div.carte.vide', null, [el('h4', { texte: 'Vide' }), el('em', { texte: 'Tu n\'as rien sur toi.' })])])],
        plan: () => [s.drapeaux.plan && infos.plan ? this._plan(infos) : el('div.carte.vide', null, [el('h4', { texte: 'Plan indisponible' }), el('em', { texte: 'Les consoles de la salle de contrôle le connaissent peut-être.' })])],
      };
      const noms = { objectifs: 'Objectifs', souvenirs: 'Souvenirs', equipage: 'Équipage', competences: 'Compétences', sac: 'Sac', plan: 'Plan' };
      const onglets = el('div.onglets', { role: 'tablist' });
      const aller = (k) => { for (const o of onglets.children) o.classList.toggle('actif', o.dataset.k === k); corps.replaceChildren(...pages[k]()); corps.scrollTop = 0; };
      for (const k of Object.keys(pages)) onglets.append(el('button.onglet', { type: 'button', role: 'tab', 'data-k': k, texte: noms[k], onclick: () => aller(k) }));
      let fermer;
      const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Journal' }, [el('div.panneau.journal', null, [
        el('div.entete', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [el('h2.titre-ecran', { texte: 'Journal' }), bouton('', { classe: 'rond', icone: 'fermer', titre: 'Fermer', action: () => fermer().then(() => { this.modales--; resoudre(); }) })]),
        onglets, corps,
      ])]);
      aller(infos.onglet || 'objectifs');
      fermer = montrer(this.app.racine, ecran, this.audio);
    });
  }
  _plan({ plan, position, piece }) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of plan.pieces) { x0 = Math.min(x0, p.rect[0]); z0 = Math.min(z0, p.rect[1]); x1 = Math.max(x1, p.rect[2]); z1 = Math.max(z1, p.rect[3]); }
    const noms = { stases: 'Stases', filtres: 'Filtres', couloir: 'Couloir', controle: 'Contrôle', quartiers: 'Quartiers', refectoire: 'Réfectoire', armurerie: 'Armurerie', embarquement: 'Embarquement', infirmerie: 'Infirmerie', observatoire: 'Observatoire', serres: 'Serres' };
    let svg = `<svg class="plan-vaisseau" viewBox="${x0 - 2} ${z0 - 2} ${x1 - x0 + 4} ${z1 - z0 + 4}" role="img" aria-label="Plan du vaisseau">`;
    for (const p of plan.pieces) svg += `<rect class="piece${piece === p.id ? ' ici' : ''}" x="${p.rect[0]}" y="${p.rect[1]}" width="${p.rect[2] - p.rect[0]}" height="${p.rect[3] - p.rect[1]}"/>`;
    for (const d of plan.portes) if (d.etiquette && d.etat === 'verrouillee') svg += `<circle class="v2" cx="${d.pos[0]}" cy="${d.pos[1]}" r=".9"/>`;
    for (const p of plan.pieces) if (!p.gabarit && noms[p.id]) svg += `<text x="${(p.rect[0] + p.rect[2]) / 2}" y="${(p.rect[1] + p.rect[3]) / 2 + 0.5}" text-anchor="middle">${noms[p.id]}</text>`;
    if (position) svg += `<circle class="eli" cx="${position.x}" cy="${position.z}" r=".8"><animate attributeName="r" values=".6;1.1;.6" dur="1.6s" repeatCount="indefinite"/></circle>`;
    return el('div', { html: svg + '</svg>' });
  }

  // ---------- Pause ----------
  /** @returns Promise<'reprendre'|'quitter'> */
  pause() {
    return new Promise((resoudre) => {
      this.modales++;
      let fermer; const finir = (v) => fermer().then(() => { this.modales--; resoudre(v); });
      const ecran = el('div.ecran.voile', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pause' }, [el('div.panneau.pause-menu', null, [
        el('h2.titre-ecran', { texte: 'Pause', style: { textAlign: 'center' } }), el('div.filet'),
        bouton('Reprendre', { action: () => finir('reprendre') }),
        bouton('Réglages', { action: () => ouvrirReglages(this.app) }),
        bouton('Plein écran', { icone: 'plein', action: () => basculerPleinEcran(this.app) }),
        bouton('Retour au lanceur', { classe: 'secondaire', action: async () => { if (await confirmer(this.app, { titre: 'Quitter', texte: 'Ta partie est sauvegardée au début de l\'étape en cours.', oui: 'Quitter', non: 'Rester' })) finir('quitter'); } }),
      ])]);
      fermer = montrer(this.app.racine, ecran, this.audio);
    });
  }
}
