// Le lanceur : le Destinée dérive devant une galaxie inconnue, le titre s'allume lettre par lettre.
import * as THREE from 'three';
import { el, attendre } from '../noyau/outils.js';
import { Sauvegarde } from '../noyau/sauvegarde.js';
import { Ressources } from '../noyau/ressources.js';
import { creerDestinee, detaillerDestinee, fabriquerCiel, etoilesVives } from '../monde/espace.js';
import { bouton, montrer, confirmer, basculerPleinEcran } from '../ui/kit.js';
import { ouvrirReglages } from '../ui/reglages-ui.js';
import { texteEnGlyphes } from '../ui/glyphes.js';

export async function creer(app) {
  const { moteur, audio } = app;
  const scene3d = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);
  const ciel = fabriquerCiel(moteur.rendu, { taille: moteur.mobile ? 512 : 1024 });
  scene3d.background = ciel; scene3d.environment = ciel; scene3d.environmentIntensity = 0.5;
  const etoiles = etoilesVives(220, 600); scene3d.add(etoiles);

  const vaisseau = creerDestinee(); detaillerDestinee(vaisseau, Ressources.pour(moteur.rendu));
  scene3d.add(vaisseau);
  const gal = ciel.userData.centre;
  // La galaxie éclaire le vaisseau en bleu froid ; un liseré chaud vient de l'arrière.
  const cle = new THREE.DirectionalLight(0x8fd4ff, 3.2); cle.position.copy(gal).multiplyScalar(30).add(new THREE.Vector3(0, 14, 0)); scene3d.add(cle);
  const lisere = new THREE.DirectionalLight(0xffa25a, 2.6); lisere.position.set(-gal.x * 20 + 8, 9, -gal.z * 20); scene3d.add(lisere);
  scene3d.add(new THREE.AmbientLight(0x2a3a48, 0.9));

  // Poussière d'étoiles qui défile très lentement : donne la sensation de dérive.
  const nb = 500, pos = new Float32Array(nb * 3);
  for (let i = 0; i < nb; i++) pos.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 60], i * 3);
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const poussiere = new THREE.Points(gp, new THREE.PointsMaterial({ color: 0x9fc4d8, size: 0.05, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene3d.add(poussiere);

  // ----- Interface -----
  const lettres = [...'DESTINÉ'].map((l) => el('span', { texte: l }));
  const amorce = el('div.amorce');
  const chapitre = el('div.chapitre', { texte: 'La suite de la saison 2' });
  const menu = el('nav.menu', { 'aria-label': 'Menu principal' });
  const ecran = el('div.ecran.lanceur', null, [
    el('div.balayage'),
    el('div.tete', null, [amorce, el('h1', { 'aria-label': 'DESTINÉ' }, lettres), chapitre]),
    menu,
    bouton('Plein écran', { classe: 'plein-ecran', icone: 'plein', action: () => basculerPleinEcran(app) }),
    el('div.pied', { html: 'Jeu de fan, gratuit, sans lien officiel<br>Suite imaginée de Stargate Universe' }),
  ]);

  const peuplerMenu = () => {
    menu.replaceChildren(...[
      bouton('Nouvelle partie', { glyphe: 13, action: nouvelle }),
      Sauvegarde.existe() ? bouton('Continuer', { glyphe: 2, action: continuer }) : null,
      bouton('Réglages', { glyphe: 17, action: () => ouvrirReglages(app) }),
      bouton('Crédits', { glyphe: 26, action: credits }),
    ].filter(Boolean));
  };
  async function nouvelle() {
    if (Sauvegarde.existe()) {
      const ok = await confirmer(app, { titre: 'Nouvelle partie', texte: 'Une partie est déjà sauvegardée. Si tu recommences, elle sera effacée.', oui: 'Recommencer', non: 'Garder ma partie', danger: true });
      if (!ok) return;
    }
    Sauvegarde.effacer();
    app.aller('intro');
  }
  function continuer() { app.continuer(); }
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
    amorce.innerHTML = `<span class="glyphes">${texteEnGlyphes('systeme en veille')}</span>`;
    await attendre(900); if (!vivant) return;
    amorce.textContent = 'Système en veille · réveil demandé';
    lettres.forEach((s, i) => {
      s.style.animationDelay = `${0.35 + i * 0.26}s`;
      setTimeout(() => { if (vivant) audio.jouer('etincelle', { volume: 0.16, hauteur: 0.7 + i * 0.06 }); }, 350 + i * 260);
      setTimeout(() => { s.style.animationDelay = `${-i * 0.4}s`; s.classList.add('fini'); }, 350 + i * 260 + 1600);
    });
    await attendre(350 + lettres.length * 260 + 500); if (!vivant) return;
    chapitre.classList.add('visible');
    await attendre(450); if (!vivant) return;
    menu.classList.add('visible');
  }

  let t0 = 0;
  return {
    nom: 'lanceur', scene3d, camera,
    bloom: { force: 0.38, rayon: 0.6, seuil: 1.0 }, exposition: 1.05, vignette: 1,
    entrer() {
      t0 = moteur.temps;
      peuplerMenu();
      fermerEcran = montrer(app.racine, ecran, null, null);
      sequenceTitre();
      audio.musique('menu');
      audio.ambiance(null);
    },
    sortir() { vivant = false; fermerEcran?.(null); },
    redimensionner(l, h) {
      // En paysage serré, on décale le vaisseau vers la droite pour laisser la place au menu.
      const a = l / h; camera.fov = a > 1.2 ? 38 : 52; camera.setViewOffset(l, h, -l * (a > 1.2 ? 0.17 : 0), h * 0.04, l, h);
    },
    maj(dt, t) {
      const k = t - t0;
      // La caméra tourne doucement autour du vaisseau, la galaxie toujours en fond.
      const base = Math.atan2(-gal.x, -gal.z), a = base + Math.sin(k * 0.045) * 0.42 + 0.1;
      const dist = 12.5 - Math.cos(k * 0.045) * 1.2;
      camera.position.set(Math.sin(a) * dist, 0.6 + Math.sin(k * 0.07) * 0.5, Math.cos(a) * dist);
      camera.lookAt(0, 1.3, 0);
      vaisseau.position.y = Math.sin(k * 0.23) * 0.12;
      vaisseau.rotation.set(0, base + 2.2 + k * 0.006, 0); vaisseau.rotateX(-0.12 + Math.sin(k * 0.13) * 0.02); vaisseau.rotateZ(0.5 + Math.sin(k * 0.17) * 0.03);
      poussiere.position.z = (k * 0.35) % 30; poussiere.rotation.y = k * 0.004;
      etoiles.material.uniforms.uTemps.value = t;
      etoiles.material.uniforms.uTaille.value = 3 * moteur.densite;
      const m = vaisseau.userData.materiaux;
      m.lueur.color.setRGB(1.0, 0.55, 0.22).multiplyScalar(2.4 + Math.sin(k * 1.7) * 0.5 + (Math.sin(k * 13.0) > 0.96 ? -1.6 : 0));
    },
    liberer() {
      ciel.dispose(); gp.dispose(); etoiles.geometry.dispose();
      vaisseau.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      for (const m of Object.values(vaisseau.userData.materiaux)) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }
    },
  };
}
