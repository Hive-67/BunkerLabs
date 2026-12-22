/* Application : accueil, bibliothèque, recherche, fiche série, téléchargements. */
(function () {
  'use strict';
  var Api = window.MangaApi;
  var Stock = window.MangaStockage;
  var etat = { vue: 'accueil', langue: 'fr', serie: null, chapitres: [], telecharges: {} };
  var GENRES_FR = {
    Action: 'Action', Adventure: 'Aventure', Comedy: 'Comédie', Drama: 'Drame',
    Fantasy: 'Fantastique', Horror: 'Horreur', Mystery: 'Mystère', Romance: 'Romance',
    'Sci-Fi': 'Science-fiction', 'Slice of Life': 'Tranche de vie', Sports: 'Sport',
    Supernatural: 'Surnaturel', Thriller: 'Thriller', Historical: 'Historique',
    'Martial Arts': 'Arts martiaux', Psychological: 'Psychologique', Tragedy: 'Tragédie',
    Mecha: 'Mecha', Music: 'Musique', 'Magical Girls': 'Magical girls', 'Boys\' Love': 'Boys love',
    'Girls\' Love': 'Girls love', Crime: 'Crime', Philosophical: 'Philosophique',
    'Medical': 'Médical', 'Wuxia': 'Wuxia', 'Isekai': 'Isekai'
  };

  function $(id) { return document.getElementById(id); }
  function echapper(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var minuteurToast = null;
  function toast(message) {
    var t = $('toast');
    t.textContent = message; t.hidden = false;
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function squelettes(conteneur, nombre) {
    conteneur.innerHTML = '';
    for (var i = 0; i < (nombre || 8); i++) {
      var d = document.createElement('div'); d.className = 'squelette'; conteneur.appendChild(d);
    }
  }

  /* Looks de l'ossature, choix mémorisé */
  function appliquerLook(look) {
    document.documentElement.dataset.look = look;
    document.querySelectorAll('[data-look-choix]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.lookChoix === look ? 'true' : 'false');
    });
    try { localStorage.setItem('manga-look', look); } catch (e) { /* ignore */ }
  }

  /* Navigation */
  function montrerVue(vue) {
    etat.vue = vue;
    ['accueil', 'recherche', 'serie', 'telechargements'].forEach(function (v) {
      $('vue-' + v).hidden = v !== vue;
    });
    document.querySelectorAll('.barre-bas [data-vue]').forEach(function (b) {
      if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    fermerMenu();
    window.scrollTo(0, 0);
    if (vue === 'accueil') rendreAccueil();
    if (vue === 'telechargements') rendreTelechargements();
  }
  function ouvrirMenu() {
    $('menu').hidden = false; $('voile').hidden = false;
    $('bouton-menu').setAttribute('aria-expanded', 'true');
  }
  function fermerMenu() {
    $('menu').hidden = true; $('voile').hidden = true;
    $('bouton-menu').setAttribute('aria-expanded', 'false');
  }

  /* Cartes série */
  function carteSerie(serie) {
    var b = document.createElement('button');
    b.className = 'carte-serie';
    b.innerHTML = '<img loading="lazy" alt="" src="' + echapper(serie.couverturePetite || serie.couverture) + '">' +
      '<div class="carte-corps"><div class="carte-titre">' + echapper(serie.titre) + '</div>' +
      '<div class="carte-meta">' + echapper(serie.statut || '') + (serie.annee ? ' · ' + serie.annee : '') + '</div></div>';
    b.addEventListener('click', function () { ouvrirSerie(serie.id, serie); });
    return b;
  }
  function remplirEtagere(conteneur, series) {
    conteneur.innerHTML = '';
    series.forEach(function (s) { conteneur.appendChild(carteSerie(s)); });
  }

  /* Accueil */
  function rendreAccueil() {
    var biblio = Stock.Bibliotheque.liste();
    remplirEtagere($('bibliotheque'), biblio);
    $('bibliotheque-vide').hidden = biblio.length > 0;
    var recentes = Stock.Progression.recentes(4);
    $('bloc-continuer').hidden = !recentes.length;
    var liste = $('continuer-liste');
    liste.innerHTML = '';
    recentes.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'continuer';
      var pct = p.totalPages ? Math.round((p.page + 1) / p.totalPages * 100) : 0;
      b.innerHTML = '<img alt="" src="' + echapper(p.couverture || '') + '"><span style="flex:1;min-width:0">' +
        '<b>' + echapper(p.serieTitre || 'Série') + '</b>' +
        '<span>Chapitre ' + echapper(p.numero || '?') + ' · page ' + (p.page + 1) + ' sur ' + p.totalPages + '</span>' +
        '<span class="jauge"><i style="width:' + pct + '%"></i></span></span>';
      b.addEventListener('click', function () {
        if (p.langue) definirLangue(p.langue);
        ouvrirSerie(p.serieId).then(function () {
          var chapitre = etat.chapitres.find(function (c) { return c.id === p.chapitreId; });
          if (chapitre) lireChapitre(chapitre, p.page);
        });
      });
      liste.appendChild(b);
    });
    if (!$('decouvrir').children.length) {
      squelettes($('decouvrir'), 10);
      Api.populaires(etat.langue).then(function (series) {
        remplirEtagere($('decouvrir'), series);
      }).catch(function (e) {
        $('decouvrir').innerHTML = '<p class="message erreur">' + echapper(e.message) + '</p>';
      });
    }
  }

  /* Recherche */
  function chargerGenres() {
    Api.genres().then(function (genres) {
      var select = $('champ-genre');
      genres.forEach(function (g) {
        var o = document.createElement('option');
        o.value = g.id; o.textContent = GENRES_FR[g.nom] || g.nom;
        select.appendChild(o);
      });
    }).catch(function () { /* filtre genre indisponible, la recherche reste possible */ });
  }
  function lancerRecherche() {
    var titre = $('champ-titre').value.trim();
    var genre = $('champ-genre').value;
    var message = $('message-recherche');
    message.className = 'message';
    message.textContent = 'Recherche en cours...';
    squelettes($('resultats'), 8);
    Api.rechercher(titre, etat.langue, genre).then(function (series) {
      remplirEtagere($('resultats'), series);
      message.textContent = series.length
        ? series.length + ' série' + (series.length > 1 ? 's' : '') + ' avec chapitres en ' + (etat.langue === 'fr' ? 'français' : 'anglais') + '.'
        : 'Aucune série trouvée. Essaie un autre titre ou l\'anglais.';
    }).catch(function (e) {
      $('resultats').innerHTML = '';
      message.className = 'message erreur';
      message.textContent = e.message;
    });
  }

  /* Fiche série */
  function ouvrirSerie(id, apercu) {
    montrerVue('serie');
    var fiche = $('fiche');
    fiche.innerHTML = '<p class="message">Chargement de la série...</p>';
    var promesseSerie = apercu && apercu.description !== undefined && apercu.genres
      ? Promise.resolve(apercu) : Api.serie(id);
    return promesseSerie.then(function (serie) {
      etat.serie = serie;
      rendreFiche(serie);
      return chargerChapitres();
    }).catch(function (e) {
      fiche.innerHTML = '<p class="message erreur">' + echapper(e.message) + '</p>';
    });
  }
  function rendreFiche(serie) {
    var dansBiblio = Stock.Bibliotheque.contient(serie.id);
    $('fiche').innerHTML =
      '<div class="fiche-tete"><img alt="" src="' + echapper(serie.couverture) + '"><div>' +
      '<h2>' + echapper(serie.titre) + '</h2>' +
      '<div class="pastilles"><span class="pastille accent">' + echapper(serie.statut || 'Statut inconnu') + '</span>' +
      (serie.annee ? '<span class="pastille">' + serie.annee + '</span>' : '') +
      serie.genres.map(function (g) { return '<span class="pastille">' + echapper(GENRES_FR[g] || g) + '</span>'; }).join('') +
      '</div><p class="source">Source : MangaDex</p></div></div>' +
      (serie.description ? '<p class="resume">' + echapper(serie.description) + '</p>' : '') +
      '<div class="fiche-actions">' +
      '<button class="bouton ' + (dansBiblio ? '' : 'bouton-accent') + '" id="bouton-biblio">' +
      (dansBiblio ? 'Retirer de ma bibliothèque' : 'Ajouter à ma bibliothèque') + '</button>' +
      '<div class="segment" role="group" aria-label="Langue des chapitres">' +
      '<button data-langue-fiche="fr" aria-pressed="' + (etat.langue === 'fr') + '">Français</button>' +
      '<button data-langue-fiche="en" aria-pressed="' + (etat.langue === 'en') + '">Anglais</button></div></div>' +
      '<h2>Chapitres</h2><p class="message" id="message-chapitres">Chargement des chapitres...</p>' +
      '<div class="chapitres" id="liste-chapitres"></div>';
    $('bouton-biblio').addEventListener('click', function () {
      if (Stock.Bibliotheque.contient(serie.id)) {
        Stock.Bibliotheque.retirer(serie.id); toast('Retirée de ta bibliothèque.');
      } else {
        Stock.Bibliotheque.ajouter(serie); toast('Ajoutée à ta bibliothèque.');
      }
      rendreFiche(serie); rendreChapitres();
    });
    document.querySelectorAll('[data-langue-fiche]').forEach(function (b) {
      b.addEventListener('click', function () {
        definirLangue(b.dataset.langueFiche);
        rendreFiche(serie); chargerChapitres();
      });
    });
  }
  function chargerChapitres() {
    if (!etat.serie) return Promise.resolve();
    var message = $('message-chapitres');
    if (message) message.textContent = 'Chargement des chapitres...';
    return Promise.all([
      Api.chapitres(etat.serie.id, etat.langue),
      Stock.Telechargements.liste()
    ]).then(function (resultats) {
      etat.chapitres = resultats[0];
      etat.telecharges = {};
      resultats[1].forEach(function (t) { etat.telecharges[t.chapitreId] = t; });
      rendreChapitres();
    }).catch(function (e) {
      var m = $('message-chapitres');
      if (m) { m.className = 'message erreur'; m.textContent = e.message; }
    });
  }
  function rendreChapitres() {
    var liste = $('liste-chapitres');
    var message = $('message-chapitres');
    if (!liste) return;
    liste.innerHTML = '';
    if (message) {
      message.className = 'message';
      message.textContent = etat.chapitres.length
        ? etat.chapitres.length + ' chapitre' + (etat.chapitres.length > 1 ? 's' : '') + ' en ' + (etat.langue === 'fr' ? 'français' : 'anglais') + '.'
        : 'Aucun chapitre lisible en ' + (etat.langue === 'fr' ? 'français' : 'anglais') + ' pour cette série.';
    }
    etat.chapitres.forEach(function (chapitre) {
      var progression = Stock.Progression.chapitre(chapitre.id);
      var lu = progression && progression.page >= progression.totalPages - 1;
      var telecharge = !!etat.telecharges[chapitre.id];
      var ligne = document.createElement('div');
      ligne.className = 'chapitre' + (lu ? ' lu' : '');
      ligne.innerHTML =
        '<span class="chapitre-num">' + echapper(chapitre.numero || '?') + '</span>' +
        '<span class="chapitre-corps"><b>' + echapper(chapitre.titre || ('Chapitre ' + (chapitre.numero || '?'))) + '</b>' +
        '<span>' + chapitre.pages + ' pages' +
        (chapitre.groupe ? ' · ' + echapper(chapitre.groupe) : '') +
        (telecharge ? ' · hors ligne' : '') +
        (progression && !lu ? ' · page ' + (progression.page + 1) : '') +
        (lu ? ' · lu' : '') + '</span>' +
        '<span class="progression-telechargement" hidden><i></i></span></span>' +
        '<button class="bouton-petit" data-action="lire">Lire</button>' +
        '<button class="bouton-petit" data-action="telecharger">' + (telecharge ? 'Supprimer' : 'Télécharger') + '</button>';
      ligne.querySelector('[data-action="lire"]').addEventListener('click', function () {
        lireChapitre(chapitre, progression && !lu ? progression.page : 0);
      });
      ligne.querySelector('[data-action="telecharger"]').addEventListener('click', function () {
        if (telecharge) {
          Stock.Telechargements.supprimer(chapitre.id).then(function () {
            delete etat.telecharges[chapitre.id]; rendreChapitres(); toast('Chapitre supprimé de l\'appareil.');
          });
        } else {
          telechargerChapitre(chapitre, ligne);
        }
      });
      liste.appendChild(ligne);
    });
  }

  /* Lecture */
  function lireChapitre(chapitre, pageDepart) {
    var serie = etat.serie;
    var titre = (serie ? serie.titre : 'Manga') + ' · chapitre ' + (chapitre.numero || '?');
    toast('Chargement du chapitre...');
    var promessePages = etat.telecharges[chapitre.id]
      ? Stock.Telechargements.pages(chapitre.id)
      : Api.pages(chapitre.id);
    promessePages.then(function (pages) {
      if (!pages.length) throw new Error('Ce chapitre n\'a pas de pages lisibles.');
      window.MangaLecteur.ouvrir({
        titre: titre, pages: pages, page: pageDepart || 0,
        rechargerPages: etat.telecharges[chapitre.id] ? null : function () { return Api.pages(chapitre.id); },
        surPage: function (page, total) {
          Stock.Progression.enregistrer(chapitre.id, {
            serieId: serie ? serie.id : '', serieTitre: serie ? serie.titre : '',
            couverture: serie ? (serie.couverturePetite || serie.couverture) : '',
            numero: chapitre.numero, langue: chapitre.langue || etat.langue, page: page, totalPages: total
          });
        },
        surFermer: function () { rendreChapitres(); }
      });
    }).catch(function (e) { toast(e.message); });
  }

  /* Téléchargement hors ligne */
  function telechargerChapitre(chapitre, ligne) {
    var barre = ligne.querySelector('.progression-telechargement');
    var remplie = barre.querySelector('i');
    var bouton = ligne.querySelector('[data-action="telecharger"]');
    barre.hidden = false; bouton.disabled = true; bouton.textContent = 'En cours...';
    Api.pages(chapitre.id).then(function (urls) {
      var blobs = new Array(urls.length);
      var faits = 0;
      var chaine = Promise.resolve();
      urls.forEach(function (url, i) {
        chaine = chaine.then(function () {
          return fetch(url).then(function (rep) {
            if (!rep.ok) throw new Error('Page ' + (i + 1) + ' impossible à télécharger.');
            return rep.blob();
          }).then(function (blob) {
            blobs[i] = blob; faits++;
            remplie.style.width = Math.round(faits / urls.length * 100) + '%';
          });
        });
      });
      return chaine.then(function () { return blobs; });
    }).then(function (blobs) {
      return Stock.Telechargements.enregistrerChapitre({
        chapitreId: chapitre.id, serieId: etat.serie.id, serieTitre: etat.serie.titre,
        couverture: etat.serie.couverturePetite || etat.serie.couverture,
        numero: chapitre.numero, titreChapitre: chapitre.titre, groupe: chapitre.groupe
      }, blobs);
    }).then(function () {
      etat.telecharges[chapitre.id] = true;
      rendreChapitres();
      toast('Chapitre téléchargé, lisible hors ligne.');
    }).catch(function (e) {
      barre.hidden = true; bouton.disabled = false; bouton.textContent = 'Télécharger';
      toast(e.message || 'Téléchargement impossible.');
    });
  }

  /* Écran téléchargements */
  function rendreTelechargements() {
    Stock.Telechargements.liste().then(function (liste) {
      var conteneur = $('liste-telechargements');
      conteneur.innerHTML = '';
      $('telechargements-vide').hidden = liste.length > 0;
      liste.forEach(function (t) {
        var ligne = document.createElement('div');
        ligne.className = 'telechargement';
        var mo = (t.taille / 1024 / 1024).toFixed(1).replace('.', ',');
        ligne.innerHTML = '<img alt="" src="' + echapper(t.couverture || '') + '">' +
          '<div class="telechargement-corps"><b>' + echapper(t.serieTitre) + '</b>' +
          '<span>Chapitre ' + echapper(t.numero || '?') + ' · ' + t.nombrePages + ' pages · ' + mo + ' Mo' +
          (t.groupe ? ' · ' + echapper(t.groupe) : '') + '</span></div>' +
          '<button class="bouton-petit" data-action="lire">Lire</button>' +
          '<button class="bouton-petit" data-action="supprimer">Supprimer</button>';
        ligne.querySelector('[data-action="lire"]').addEventListener('click', function () {
          etat.serie = { id: t.serieId, titre: t.serieTitre, couverturePetite: t.couverture, couverture: t.couverture };
          etat.telecharges[t.chapitreId] = t;
          var progression = Stock.Progression.chapitre(t.chapitreId);
          lireChapitre({ id: t.chapitreId, numero: t.numero }, progression ? progression.page : 0);
        });
        ligne.querySelector('[data-action="supprimer"]').addEventListener('click', function () {
          Stock.Telechargements.supprimer(t.chapitreId).then(function () {
            delete etat.telecharges[t.chapitreId];
            rendreTelechargements(); toast('Chapitre supprimé de l\'appareil.');
          });
        });
        conteneur.appendChild(ligne);
      });
    });
  }

  function definirLangue(langue) {
    etat.langue = langue;
    document.querySelectorAll('[data-langue]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.langue === langue ? 'true' : 'false');
    });
  }

  /* Barre de progression de lecture de page, ossature */
  function majProgression() {
    var hauteur = document.documentElement.scrollHeight - innerHeight;
    var pct = hauteur > 0 ? Math.min(100, scrollY / hauteur * 100) : 0;
    $('barre-progression').style.width = pct + '%';
  }

  function init() {
    appliquerLook(document.documentElement.dataset.look || 'braise');
    document.querySelectorAll('[data-look-choix]').forEach(function (b) {
      b.addEventListener('click', function () { appliquerLook(b.dataset.lookChoix); });
    });
    document.querySelectorAll('[data-vue]').forEach(function (b) {
      b.addEventListener('click', function () { montrerVue(b.dataset.vue); });
    });
    document.querySelectorAll('[data-retour]').forEach(function (b) {
      b.addEventListener('click', function () { montrerVue('accueil'); });
    });
    $('bouton-menu').addEventListener('click', function () {
      if ($('menu').hidden) ouvrirMenu(); else fermerMenu();
    });
    $('voile').addEventListener('click', fermerMenu);
    document.querySelectorAll('[data-langue]').forEach(function (b) {
      b.addEventListener('click', function () { definirLangue(b.dataset.langue); });
    });
    $('form-recherche').addEventListener('submit', function (ev) {
      ev.preventDefault(); lancerRecherche();
    });
    addEventListener('scroll', majProgression, { passive: true });
    window.MangaLecteur.init();
    chargerGenres();
    montrerVue('accueil');
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* PWA indisponible, appli utilisable quand même */ });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
