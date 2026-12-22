/* Accès MangaDex via le relais Netlify.
   Conditions de l'API : relais obligatoire (pas de CORS, images comprises),
   crédit MangaDex et des groupes, environ 5 appels par seconde maximum.
   Ici : file d'attente espacée, cache mémoire, contenus safe et suggestive. */
(function () {
  'use strict';
  var RELAIS = '/.netlify/functions/mangadex';
  var DIRECT = 'https://api.mangadex.org';
  var cache = new Map();
  var derniereRequete = 0;
  var file = Promise.resolve();
  var relaisOk = null;

  function attendreFile() {
    file = file.then(function () {
      var delai = Math.max(0, derniereRequete + 260 - Date.now());
      return new Promise(function (r) { setTimeout(r, delai); });
    }).then(function () { derniereRequete = Date.now(); });
    return file;
  }

  function erreurFrancaise(statut) {
    if (statut === 429) return 'MangaDex demande de ralentir. Réessaie dans quelques secondes.';
    if (statut === 404) return 'Introuvable sur MangaDex.';
    if (statut >= 500) return 'MangaDex ne répond pas pour le moment. Réessaie plus tard.';
    return 'La demande à MangaDex a échoué (code ' + statut + ').';
  }

  function appeler(chemin, params, sansCache) {
    var cle = chemin + '?' + new URLSearchParams(params || []).toString();
    var enCache = cache.get(cle);
    if (!sansCache && enCache && Date.now() - enCache.quand < 5 * 60 * 1000) return Promise.resolve(enCache.valeur);
    return attendreFile().then(function () {
      var urlRelais = RELAIS + '?path=' + encodeURIComponent(chemin) +
        (params && params.length ? '&' + new URLSearchParams(params).toString() : '');
      return fetch(urlRelais).then(function (rep) {
        if (rep.status === 404 && relaisOk !== true) throw { repli: true };
        relaisOk = true;
        if (!rep.ok) throw new Error(erreurFrancaise(rep.status));
        return rep.json();
      }).catch(function (e) {
        if (e && e.repli) {
          /* Repli local ou relais absent : appel direct, le navigateur peut bloquer. */
          var url = DIRECT + chemin + (params && params.length ? '?' + new URLSearchParams(params).toString() : '');
          return fetch(url).then(function (rep) {
            if (!rep.ok) throw new Error(erreurFrancaise(rep.status));
            return rep.json();
          }).catch(function () {
            throw new Error('Connexion à MangaDex impossible. Le relais est absent et le navigateur bloque l\'appel direct.');
          });
        }
        if (e instanceof TypeError) throw new Error('Pas de connexion. Vérifie ton réseau puis réessaie.');
        throw e;
      });
    }).then(function (valeur) {
      if (!sansCache) cache.set(cle, { quand: Date.now(), valeur: valeur });
      return valeur;
    });
  }

  function imageUrl(urlDistante) {
    if (!urlDistante) return '';
    return RELAIS + '?img=' + encodeURIComponent(urlDistante);
  }

  function titreDe(manga) {
    var t = manga.attributes.title || {};
    if (t.fr) return t.fr;
    if (t.en) return t.en;
    var alt = manga.attributes.altTitles || [];
    for (var i = 0; i < alt.length; i++) { if (alt[i].fr) return alt[i].fr; }
    for (var j = 0; j < alt.length; j++) { if (alt[j].en) return alt[j].en; }
    var valeurs = Object.values(t);
    return valeurs.length ? valeurs[0] : 'Sans titre';
  }

  function couvertureDe(manga, taille) {
    var rel = (manga.relationships || []).find(function (r) { return r.type === 'cover_art' && r.attributes; });
    if (!rel) return '';
    var suffixe = taille === 'petite' ? '.256.jpg' : '.512.jpg';
    return imageUrl('https://uploads.mangadex.org/covers/' + manga.id + '/' + rel.attributes.fileName + suffixe);
  }

  var STATUTS = { ongoing: 'En cours', completed: 'Terminé', hiatus: 'En pause', cancelled: 'Annulé' };

  function normaliser(manga) {
    return {
      id: manga.id,
      titre: titreDe(manga),
      statut: STATUTS[manga.attributes.status] || manga.attributes.status || '',
      couverture: couvertureDe(manga),
      couverturePetite: couvertureDe(manga, 'petite'),
      description: (manga.attributes.description || {}).fr || (manga.attributes.description || {}).en || '',
      genres: (manga.attributes.tags || []).filter(function (t) { return t.attributes.group === 'genre'; })
        .map(function (t) { return t.attributes.name.en; }),
      annee: manga.attributes.year || null
    };
  }

  function paramsBase() {
    return [['contentRating[]', 'safe'], ['contentRating[]', 'suggestive']];
  }

  window.MangaApi = {
    imageUrl: imageUrl,
    normaliser: normaliser,

    populaires: function (langue) {
      return appeler('/manga', [['limit', '18'], ['order[followedCount]', 'desc'],
        ['includes[]', 'cover_art'], ['availableTranslatedLanguage[]', langue],
        ['hasAvailableChapters', 'true']].concat(paramsBase()))
        .then(function (d) { return d.data.map(normaliser); });
    },

    rechercher: function (titre, langue, genreId) {
      var p = [['limit', '24'], ['includes[]', 'cover_art'],
        ['availableTranslatedLanguage[]', langue], ['hasAvailableChapters', 'true'],
        ['order[relevance]', 'desc']].concat(paramsBase());
      if (titre) p.push(['title', titre]);
      if (genreId) p.push(['includedTags[]', genreId]);
      return appeler('/manga', p).then(function (d) { return d.data.map(normaliser); });
    },

    genres: function () {
      return appeler('/manga/tag', []).then(function (d) {
        return d.data.filter(function (t) { return t.attributes.group === 'genre'; })
          .map(function (t) { return { id: t.id, nom: t.attributes.name.en }; })
          .sort(function (a, b) { return a.nom.localeCompare(b.nom); });
      });
    },

    serie: function (id) {
      return appeler('/manga/' + id, [['includes[]', 'cover_art']]).then(function (d) { return normaliser(d.data); });
    },

    chapitres: function (id, langue) {
      var tous = [];
      function page(offset) {
        return appeler('/manga/' + id + '/feed', [['limit', '100'], ['offset', String(offset)],
          ['translatedLanguage[]', langue], ['order[chapter]', 'asc'],
          ['includes[]', 'scanlation_group']].concat(paramsBase())).then(function (d) {
          tous = tous.concat(d.data);
          if (offset + d.data.length < d.total && tous.length < 500) return page(offset + 100);
          return tous;
        });
      }
      return page(0).then(function (liste) {
        return liste.filter(function (c) { return c.attributes.pages > 0 && !c.attributes.externalUrl; }).map(function (c) {
          var groupe = (c.relationships || []).find(function (r) { return r.type === 'scanlation_group' && r.attributes; });
          return {
            id: c.id,
            numero: c.attributes.chapter,
            titre: c.attributes.title || '',
            pages: c.attributes.pages,
            langue: c.attributes.translatedLanguage,
            groupe: groupe ? groupe.attributes.name : '',
            date: c.attributes.publishAt || c.attributes.createdAt || ''
          };
        }).sort(function (a, b) {
          return (parseFloat(a.numero) || 0) - (parseFloat(b.numero) || 0);
        });
      });
    },

    pages: function (chapitreId) {
      /* Jamais en cache : l'adresse at-home expire vite, on la redemande a chaque ouverture. */
      return appeler('/at-home/server/' + chapitreId, [], true).then(function (d) {
        var hash = d.chapter.hash;
        var fichiers = d.chapter.dataSaver && d.chapter.dataSaver.length ? d.chapter.dataSaver : d.chapter.data;
        var dossier = d.chapter.dataSaver && d.chapter.dataSaver.length ? 'data-saver' : 'data';
        return fichiers.map(function (f) {
          return imageUrl(d.baseUrl + '/' + dossier + '/' + hash + '/' + f);
        });
      });
    }
  };
})();
