/* Relais MangaDex.
   Conditions de l'API : pas de CORS pour les autres sites, images hotlinkées
   servies fausses, donc tout passe par ce relais. User-Agent honnête, pas de Via,
   crédit MangaDex et des groupes dans l'interface, environ 5 appels par seconde. */
const UA = 'BunkerLabs-LecteurManga/1.0 (exercice personnel, non publie)';

function hoteImageAutorise(cible) {
  var hote = cible.hostname;
  if (hote === 'uploads.mangadex.org') return true;
  /* Noeuds MangaDex@Home : domaine mangadex.network ou domaine propre du noeud.
     Dans ce cas on exige le chemin strict d'une page de chapitre, rien d'autre. */
  if (/^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/.test(hote)) return false;
  return /^\/(data|data-saver)\/[a-f0-9]{32}\/[^/]+$/.test(cible.pathname);
}

exports.handler = async (event) => {
  const params = event.queryStringParameters || {};
  try {
    if (params.img) {
      const cible = new URL(params.img);
      if (cible.protocol !== 'https:' || !hoteImageAutorise(cible)) {
        return { statusCode: 400, body: 'Image non autorisée.' };
      }
      const rep = await fetch(cible.toString(), { headers: { 'User-Agent': UA } });
      if (!rep.ok) return { statusCode: rep.status, body: 'Image introuvable.' };
      const tampon = Buffer.from(await rep.arrayBuffer());
      return {
        statusCode: 200,
        headers: {
          'Content-Type': rep.headers.get('content-type') || 'image/jpeg',
          'Cache-Control': 'public, max-age=86400',
          'Access-Control-Allow-Origin': '*'
        },
        body: tampon.toString('base64'),
        isBase64Encoded: true
      };
    }

    const chemin = params.path || '';
    if (!chemin.startsWith('/') || chemin.includes('..') || chemin.includes('//')) {
      return { statusCode: 400, body: JSON.stringify({ erreur: 'Chemin non autorisé.' }) };
    }
    const requete = new URLSearchParams();
    const multi = event.multiValueQueryStringParameters || {};
    for (const [cle, valeurs] of Object.entries(multi)) {
      if (cle === 'path' || cle === 'img') continue;
      (Array.isArray(valeurs) ? valeurs : [valeurs]).forEach((v) => requete.append(cle, v));
    }
    if (!Object.keys(multi).length) {
      for (const [cle, valeur] of Object.entries(params)) {
        if (cle === 'path' || cle === 'img') continue;
        requete.append(cle, valeur);
      }
    }
    const url = 'https://api.mangadex.org' + chemin +
      (requete.toString() ? '?' + requete.toString() : '');
    const rep = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    const texte = await rep.text();
    return {
      statusCode: rep.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': rep.ok ? 'public, max-age=300' : 'no-store',
        'Access-Control-Allow-Origin': '*'
      },
      body: texte
    };
  } catch (e) {
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ erreur: 'Relais MangaDex indisponible.' })
    };
  }
};
