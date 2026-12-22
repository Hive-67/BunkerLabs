// Relais MangaDex — exercice BunkerLabs, pas de publication.
// Le navigateur ne peut pas appeler MangaDex directement : cette fonction
// Netlify sert d'intermédiaire, limitée aux seuls domaines MangaDex.
//   /api/manga?...            -> https://api.mangadex.org/manga?...
//   /api/at-home/server/ID    -> https://api.mangadex.org/at-home/server/ID
//   /img/covers/ID/fichier    -> https://uploads.mangadex.org/covers/ID/fichier
//   /img/page?u=<url encodée> -> page d'un serveur MangaDex@Home (*.mangadex.network)

const HOTE_PAGE = /^[a-z0-9-]+\.mangadex\.network$/i;

function cible(event) {
  const chemin = (event.path || '').replace(/^\/\.netlify\/functions\/relais/, '');
  const q = event.rawQuery ? '?' + event.rawQuery : '';
  if (chemin.startsWith('/api/manga') || chemin.startsWith('/api/at-home/')) {
    return 'https://api.mangadex.org' + chemin.slice(4) + q;
  }
  if (chemin.startsWith('/img/covers/')) {
    return 'https://uploads.mangadex.org' + chemin.slice(4);
  }
  if (chemin === '/img/page') {
    const u = new URLSearchParams(event.rawQuery || '').get('u') || '';
    let url;
    try { url = new URL(u); } catch { return null; }
    if (url.protocol !== 'https:' || !HOTE_PAGE.test(url.hostname)) return null;
    if (!url.pathname.startsWith('/data-saver/') && !url.pathname.startsWith('/data/')) return null;
    return url.toString();
  }
  return null;
}

exports.handler = async (event) => {
  const url = cible(event);
  if (!url) return { statusCode: 400, body: 'Relais limité à MangaDex.' };
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'BunkerLabs-KiddyManga/1.0 (exercice)', Accept: '*/*' },
    });
    const type = r.headers.get('content-type') || 'application/octet-stream';
    const buf = Buffer.from(await r.arrayBuffer());
    const estTexte = /json|text/.test(type);
    return {
      statusCode: r.status,
      headers: {
        'Content-Type': type,
        'Cache-Control': url.includes('/covers/') ? 'public, max-age=86400' : 'no-store',
      },
      body: estTexte ? buf.toString('utf8') : buf.toString('base64'),
      isBase64Encoded: !estTexte,
    };
  } catch (e) {
    return { statusCode: 502, body: 'MangaDex injoignable : ' + e.message };
  }
};
