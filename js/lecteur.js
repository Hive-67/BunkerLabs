/* Lecteur plein écran : glisser, flèches, pincement, sens japonais inversable,
   mode page seule ou défilement vertical. Aucune animation décorative ici. */
(function () {
  'use strict';
  var el = {};
  var etat = null;
  var reglages = { sens: 'rtl', mode: 'page' };
  try {
    var r = JSON.parse(localStorage.getItem('manga-lecteur') || '{}');
    if (r.sens) reglages.sens = r.sens;
    if (r.mode) reglages.mode = r.mode;
  } catch (e) { /* défauts */ }

  function sauverReglages() {
    try { localStorage.setItem('manga-lecteur', JSON.stringify(reglages)); } catch (e) { /* ignore */ }
  }

  function init() {
    ['lecteur', 'lecteur-barre', 'lecteur-bas', 'lecteur-titre', 'lecteur-scene', 'lecteur-page-wrap',
     'lecteur-page', 'lecteur-vertical', 'lecteur-message', 'lecteur-compteur', 'lecteur-jauge-remplie',
     'lecteur-sens', 'lecteur-mode', 'lecteur-etat', 'lecteur-spinner', 'lecteur-etat-texte', 'lecteur-reessayer'].forEach(function (id) { el[id] = document.getElementById(id); });
    document.getElementById('lecteur-fermer').addEventListener('click', fermer);
    el['lecteur-reessayer'].addEventListener('click', function () { reessayerPage(); });
    el['lecteur-page'].addEventListener('load', function () {
      if (etat && reglages.mode === 'page') { etat.echecs = 0; cacherEtat(); el['lecteur-page'].style.opacity = '1'; }
    });
    el['lecteur-page'].addEventListener('error', function () {
      if (etat && reglages.mode === 'page') pageEnEchec();
    });
    document.getElementById('lecteur-precedent').addEventListener('click', function () { allerA(etat.page - 1); });
    document.getElementById('lecteur-suivant').addEventListener('click', function () { allerA(etat.page + 1); });
    el['lecteur-sens'].addEventListener('click', function () {
      reglages.sens = reglages.sens === 'rtl' ? 'ltr' : 'rtl';
      sauverReglages(); majBoutons();
    });
    el['lecteur-mode'].addEventListener('click', function () {
      reglages.mode = reglages.mode === 'page' ? 'vertical' : 'page';
      sauverReglages(); majBoutons(); afficher();
    });
    document.addEventListener('keydown', function (ev) {
      if (!etat) return;
      if (ev.key === 'Escape') fermer();
      if (reglages.mode !== 'page') return;
      if (ev.key === 'ArrowLeft') allerA(etat.page + (reglages.sens === 'rtl' ? 1 : -1));
      if (ev.key === 'ArrowRight') allerA(etat.page + (reglages.sens === 'rtl' ? -1 : 1));
    });
    gestes();
  }

  function majBoutons() {
    el['lecteur-sens'].textContent = reglages.sens === 'rtl' ? 'Droite vers gauche' : 'Gauche vers droite';
    el['lecteur-mode'].textContent = reglages.mode === 'page' ? 'Défilement' : 'Page seule';
  }

  function ouvrir(options) {
    etat = {
      titre: options.titre, pages: options.pages || [],
      page: Math.min(options.page || 0, Math.max(0, (options.pages || []).length - 1)),
      surPage: options.surPage || function () {},
      surFermer: options.surFermer || function () {},
      rechargerPages: options.rechargerPages || null, echecs: 0,
      zoom: 1, tx: 0, ty: 0
    };
    el['lecteur-titre'].textContent = options.titre;
    el.lecteur.hidden = false;
    el.lecteur.classList.remove('barres-cachees');
    document.body.style.overflow = 'hidden';
    majBoutons();
    afficher();
    if (el.lecteur.requestFullscreen) el.lecteur.requestFullscreen().catch(function () { /* plein écran refusé, on reste en surcouche */ });
  }

  function fermer() {
    if (!etat) return;
    var surFermer = etat.surFermer;
    etat = null;
    el.lecteur.hidden = true;
    document.body.style.overflow = '';
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    surFermer();
  }

  function allerA(page) {
    if (!etat || !etat.pages.length) return;
    var cible = Math.max(0, Math.min(etat.pages.length - 1, page));
    if (cible === etat.page && reglages.mode === 'page') return;
    etat.page = cible;
    etat.zoom = 1; etat.tx = 0; etat.ty = 0;
    afficher();
  }

  function montrerChargement() {
    el['lecteur-etat'].hidden = false;
    el['lecteur-spinner'].hidden = false;
    el['lecteur-reessayer'].hidden = true;
    el['lecteur-etat-texte'].textContent = 'Chargement de la page...';
  }
  function montrerErreur() {
    el['lecteur-etat'].hidden = false;
    el['lecteur-spinner'].hidden = true;
    el['lecteur-reessayer'].hidden = false;
    el['lecteur-etat-texte'].textContent = 'Cette page n\'a pas pu se charger. Vérifie ta connexion puis réessaie.';
  }
  function cacherEtat() { el['lecteur-etat'].hidden = true; }

  function pageEnEchec() {
    if (!etat) return;
    etat.echecs++;
    /* Premier echec : l'adresse at-home a pu expirer, on redemande les pages une fois. */
    if (etat.echecs === 1 && etat.rechargerPages) {
      montrerChargement();
      var pageVisee = etat.page;
      etat.rechargerPages().then(function (pages) {
        if (!etat || !pages.length) { montrerErreur(); return; }
        etat.pages = pages;
        etat.page = Math.min(pageVisee, pages.length - 1);
        delete el['lecteur-vertical'].dataset.chapitre;
        afficher();
      }).catch(function () { montrerErreur(); });
    } else {
      montrerErreur();
    }
  }
  function reessayerPage() {
    if (!etat) return;
    etat.echecs = 0;
    if (reglages.mode === 'vertical') { delete el['lecteur-vertical'].dataset.chapitre; }
    afficher();
  }

  function afficher() {
    if (!etat) return;
    var total = etat.pages.length;
    el['lecteur-message'].textContent = total ? '' : 'Aucune page dans ce chapitre.';
    if (reglages.mode === 'vertical') {
      el['lecteur-page-wrap'].hidden = true;
      el['lecteur-vertical'].hidden = false;
      if (el['lecteur-vertical'].dataset.chapitre !== etat.titre + '|' + (etat.pages[0] || '')) {
        el['lecteur-vertical'].dataset.chapitre = etat.titre + '|' + (etat.pages[0] || '');
        el['lecteur-vertical'].innerHTML = '';
        etat.pages.forEach(function (src, i) {
          var fig = document.createElement('figure');
          fig.className = 'lecteur-figure';
          var img = document.createElement('img');
          img.alt = ''; img.loading = i < 3 ? 'eager' : 'lazy';
          var note = document.createElement('figcaption');
          note.textContent = 'Chargement de la page ' + (i + 1) + '...';
          img.addEventListener('load', function () { note.hidden = true; fig.classList.add('chargee'); });
          img.addEventListener('error', function () {
            note.textContent = 'Page ' + (i + 1) + ' non chargée. ';
            var b = document.createElement('button');
            b.className = 'bouton-petit'; b.textContent = 'Réessayer';
            b.addEventListener('click', function () {
              note.textContent = 'Chargement de la page ' + (i + 1) + '...';
              img.src = src + (src.indexOf('blob:') === 0 ? '' : '&r=' + Date.now());
            });
            note.appendChild(b);
          });
          img.src = src;
          fig.appendChild(img); fig.appendChild(note);
          el['lecteur-vertical'].appendChild(fig);
        });
      }
      cacherEtat();
      var cible = el['lecteur-vertical'].children[etat.page];
      if (cible) el['lecteur-vertical'].scrollTop = cible.offsetTop;
    } else {
      el['lecteur-vertical'].hidden = true;
      el['lecteur-page-wrap'].hidden = false;
      if (total) {
        montrerChargement();
        el['lecteur-page'].style.opacity = '0';
        el['lecteur-page'].src = etat.pages[etat.page];
        appliquerZoom();
        /* Précharge la page suivante, sans rafale. */
        if (etat.page + 1 < total) { var pre = new Image(); pre.src = etat.pages[etat.page + 1]; }
      }
    }
    majCompteur();
    etat.surPage(etat.page, total);
  }

  function majCompteur() {
    var total = etat ? etat.pages.length : 0;
    el['lecteur-compteur'].textContent = total ? 'Page ' + (etat.page + 1) + ' sur ' + total : 'Aucune page';
    el['lecteur-jauge-remplie'].style.width = total ? ((etat.page + 1) / total * 100) + '%' : '0';
  }

  function appliquerZoom() {
    el['lecteur-page'].style.transform =
      'translate(' + etat.tx + 'px,' + etat.ty + 'px) scale(' + etat.zoom + ')';
  }

  function gestes() {
    var scene = el['lecteur-scene'];
    var pointeurs = new Map();
    var depart = null, distanceDepart = 0, zoomDepart = 1, bouge = false;

    scene.addEventListener('pointerdown', function (ev) {
      pointeurs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      bouge = false;
      if (pointeurs.size === 1) depart = { x: ev.clientX, y: ev.clientY, tx: etat ? etat.tx : 0, ty: etat ? etat.ty : 0, quand: Date.now() };
      if (pointeurs.size === 2) {
        var p = Array.from(pointeurs.values());
        distanceDepart = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        zoomDepart = etat ? etat.zoom : 1;
      }
    });

    scene.addEventListener('pointermove', function (ev) {
      if (!pointeurs.has(ev.pointerId) || !etat || reglages.mode !== 'page') return;
      pointeurs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointeurs.size === 2 && distanceDepart > 0) {
        var p = Array.from(pointeurs.values());
        var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        etat.zoom = Math.max(1, Math.min(4, zoomDepart * d / distanceDepart));
        if (etat.zoom === 1) { etat.tx = 0; etat.ty = 0; }
        appliquerZoom(); bouge = true;
      } else if (pointeurs.size === 1 && depart && etat.zoom > 1) {
        etat.tx = depart.tx + (ev.clientX - depart.x);
        etat.ty = depart.ty + (ev.clientY - depart.y);
        appliquerZoom(); bouge = true;
      } else if (depart && Math.abs(ev.clientX - depart.x) > 12) {
        bouge = true;
      }
    });

    function fin(ev) {
      var etaitSeul = pointeurs.size === 1;
      pointeurs.delete(ev.pointerId);
      if (!etat || !etaitSeul || !depart) return;
      var dx = ev.clientX - depart.x;
      var dy = ev.clientY - depart.y;
      var rapide = Date.now() - depart.quand < 600;
      if (reglages.mode === 'page' && etat.zoom === 1 && rapide && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        /* Glisser vers la gauche : page suivante en sens occidental, précédente en sens japonais. */
        allerA(etat.page + (dx < 0 ? (reglages.sens === 'rtl' ? -1 : 1) : (reglages.sens === 'rtl' ? 1 : -1)));
      } else if (!bouge && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        toucher(ev);
      }
      depart = null;
    }
    scene.addEventListener('pointerup', fin);
    scene.addEventListener('pointercancel', function (ev) { pointeurs.delete(ev.pointerId); depart = null; });

    /* Défilement vertical : suivre la page visible. */
    var minuteur = null;
    el['lecteur-vertical'].addEventListener('scroll', function () {
      if (!etat || reglages.mode !== 'vertical') return;
      clearTimeout(minuteur);
      minuteur = setTimeout(function () {
        var zone = el['lecteur-vertical'];
        var milieu = zone.scrollTop + zone.clientHeight / 2;
        var page = 0;
        for (var i = 0; i < zone.children.length; i++) {
          if (zone.children[i].offsetTop <= milieu) page = i;
        }
        if (page !== etat.page) { etat.page = page; majCompteur(); etat.surPage(page, etat.pages.length); }
      }, 120);
    }, { passive: true });
  }

  function toucher(ev) {
    var largeur = el['lecteur-scene'].clientWidth;
    var x = ev.clientX;
    if (reglages.mode === 'page' && etat.zoom === 1 && x < largeur * 0.28) {
      allerA(etat.page + (reglages.sens === 'rtl' ? 1 : -1));
    } else if (reglages.mode === 'page' && etat.zoom === 1 && x > largeur * 0.72) {
      allerA(etat.page + (reglages.sens === 'rtl' ? -1 : 1));
    } else {
      el.lecteur.classList.toggle('barres-cachees');
    }
  }

  window.MangaLecteur = { init: init, ouvrir: ouvrir, fermer: fermer };
})();
