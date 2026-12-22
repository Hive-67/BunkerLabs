/* Sauvegarde locale : bibliothèque et progression en localStorage,
   chapitres téléchargés en IndexedDB (pages en blobs). */
(function () {
  'use strict';

  function lire(cle, defaut) {
    try { var v = localStorage.getItem(cle); return v ? JSON.parse(v) : defaut; }
    catch (e) { return defaut; }
  }
  function ecrire(cle, valeur) {
    try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) { /* stockage plein ou bloqué */ }
  }

  var Bibliotheque = {
    liste: function () { return lire('manga-bibliotheque', []); },
    contient: function (id) { return this.liste().some(function (s) { return s.id === id; }); },
    ajouter: function (serie) {
      var l = this.liste().filter(function (s) { return s.id !== serie.id; });
      l.unshift({ id: serie.id, titre: serie.titre, statut: serie.statut, couverture: serie.couverture, couverturePetite: serie.couverturePetite });
      ecrire('manga-bibliotheque', l);
    },
    retirer: function (id) {
      ecrire('manga-bibliotheque', this.liste().filter(function (s) { return s.id !== id; }));
    }
  };

  var Progression = {
    tout: function () { return lire('manga-progression', {}); },
    chapitre: function (chapitreId) { return this.tout()[chapitreId] || null; },
    enregistrer: function (chapitreId, infos) {
      var t = this.tout();
      t[chapitreId] = Object.assign({}, t[chapitreId] || {}, infos, { quand: Date.now() });
      ecrire('manga-progression', t);
    },
    recentes: function (nombre) {
      var t = this.tout();
      return Object.keys(t).map(function (id) { return Object.assign({ chapitreId: id }, t[id]); })
        .filter(function (p) { return p.serieId && p.page < p.totalPages - 1; })
        .sort(function (a, b) { return b.quand - a.quand; }).slice(0, nombre || 4);
    }
  };

  /* IndexedDB */
  var promesseBase = null;
  function base() {
    if (promesseBase) return promesseBase;
    promesseBase = new Promise(function (resoudre, rejeter) {
      var demande = indexedDB.open('lecteur-manga', 1);
      demande.onupgradeneeded = function () {
        var db = demande.result;
        if (!db.objectStoreNames.contains('chapitres')) db.createObjectStore('chapitres', { keyPath: 'chapitreId' });
        if (!db.objectStoreNames.contains('pages')) db.createObjectStore('pages', { keyPath: 'cle' });
      };
      demande.onsuccess = function () { resoudre(demande.result); };
      demande.onerror = function () { rejeter(new Error('Le stockage hors ligne est indisponible sur cet appareil.')); };
    });
    return promesseBase;
  }
  function transaction(magasins, mode, action) {
    return base().then(function (db) {
      return new Promise(function (resoudre, rejeter) {
        var tx = db.transaction(magasins, mode);
        var resultat;
        try { resultat = action(tx); } catch (e) { rejeter(e); return; }
        tx.oncomplete = function () { resoudre(resultat && resultat.result !== undefined ? resultat.result : resultat); };
        tx.onerror = function () { rejeter(tx.error || new Error('Écriture hors ligne impossible.')); };
        tx.onabort = function () { rejeter(tx.error || new Error('Écriture hors ligne interrompue.')); };
      });
    });
  }

  var Telechargements = {
    enregistrerChapitre: function (meta, blobs, surProgression) {
      var self = this;
      return this.supprimer(meta.chapitreId).then(function () {
        return transaction(['chapitres', 'pages'], 'readwrite', function (tx) {
          tx.objectStore('chapitres').put(Object.assign({}, meta, {
            nombrePages: blobs.length, quand: Date.now(),
            taille: blobs.reduce(function (s, b) { return s + b.size; }, 0)
          }));
          blobs.forEach(function (blob, i) {
            tx.objectStore('pages').put({ cle: meta.chapitreId + ':' + i, chapitreId: meta.chapitreId, index: i, blob: blob });
          });
        });
      }).then(function () { if (surProgression) surProgression(1); return self; });
    },
    liste: function () {
      return transaction(['chapitres'], 'readonly', function (tx) {
        return tx.objectStore('chapitres').getAll();
      }).then(function (l) {
        return (l || []).sort(function (a, b) { return b.quand - a.quand; });
      }).catch(function () { return []; });
    },
    contient: function (chapitreId) {
      return transaction(['chapitres'], 'readonly', function (tx) {
        return tx.objectStore('chapitres').get(chapitreId);
      }).then(function (r) { return !!r; }).catch(function () { return false; });
    },
    pages: function (chapitreId) {
      return transaction(['pages'], 'readonly', function (tx) {
        return tx.objectStore('pages').getAll(IDBKeyRange.bound(chapitreId + ':', chapitreId + ':\uffff'));
      }).then(function (l) {
        return (l || []).sort(function (a, b) { return a.index - b.index; })
          .map(function (p) { return URL.createObjectURL(p.blob); });
      });
    },
    supprimer: function (chapitreId) {
      return transaction(['chapitres', 'pages'], 'readwrite', function (tx) {
        tx.objectStore('chapitres').delete(chapitreId);
        var curseur = tx.objectStore('pages').openCursor(IDBKeyRange.bound(chapitreId + ':', chapitreId + ':\uffff'));
        curseur.onsuccess = function () {
          var c = curseur.result;
          if (c) { c.delete(); c.continue(); }
        };
      }).catch(function () { /* rien à supprimer */ });
    }
  };

  window.MangaStockage = { Bibliotheque: Bibliotheque, Progression: Progression, Telechargements: Telechargements, lire: lire, ecrire: ecrire };
})();
