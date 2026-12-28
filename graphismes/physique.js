/* ABYDARA · la physique des objets : jarres, sacs, paniers, tonneaux et caisses tombent, roulent, flottent, se brisent ; les lanternes se balancent.
   Corps rigides à impulsions : chaque objet a sa masse, son inertie et ses points d'appui. Un objet au repos ne coûte rien. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, sin = Math.sin, cos = Math.cos, PI = Math.PI, al = Math.random, G = 20;
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  /* an = anneaux d'appui [rayon, hauteur] ; pv = coups avant de casser ; seuil = vitesse de choc qui casse toute seule */
  var TYPES = {
    jarre_0: { h: 1.64, an: [[.19, .02], [.47, .86], [.23, 1.60]], m: 9, casse: 'jarre_0', pv: 1, seuil: 7.2, dedans: 'eau', son: 'terre' }, jarre_1: { h: 1.24, an: [[.27, .02], [.55, .60], [.35, 1.20]], m: 8, casse: 'jarre_1', pv: 1, seuil: 7.2, dedans: 'fruits', son: 'terre' }, jarre_2: { h: 1.92, an: [[.11, .02], [.31, .95], [.15, 1.88]], m: 5, casse: 'jarre_2', pv: 1, seuil: 6.6, dedans: 'vin', son: 'terre' },
    sac: { h: 1.0, an: [[.46, .04], [.55, .34], [.30, .82]], m: 16, mou: true, son: 'sac' }, panier: { h: .66, an: [[.35, .02], [.47, .52]], m: 4, son: 'bois', verse: 'dattes' }, tonneau: { h: 1.9, an: [[.80, .02], [.94, .95], [.80, 1.88]], m: 30, casse: 'tonneau', pv: 3, seuil: 12, dedans: 'vin', son: 'bois' },
    caisse_0: { h: 1, boite: .5, m: 12, casse: 'caisse', pv: 2, seuil: 10, dedans: 'fruits', son: 'bois' }, caisse_1: { h: 1, boite: .5, m: 12, casse: 'caisse', pv: 2, seuil: 10, dedans: 'fruits', son: 'bois' },
    fruit_0: { rond: .165, m: .8, son: 'fruit' }, fruit_1: { rond: .17, m: .9, son: 'fruit' }, fruit_2: { rond: .155, m: .6, son: 'fruit' }, datte: { rond: .058, m: .25, son: 'fruit' }
  };
  /* le décor confie ses objets pendant sa construction ; sans physique, il les pose lui-même */
  ABY.meubles = []; ABY.meuble = function (nom, x, y, z, ry, s) { if (!ABY.physiqueOk || !TYPES[nom] || !ABY.a(nom)) return false; ABY.meubles.push([nom, x, y, z, ry || 0, s || 1]); return true; };
  ABY.pendants = []; ABY.pendant = function (x, y, z, ry, s) { if (!ABY.physiqueOk) return false; ABY.pendants.push([x, y, z, ry || 0, s || 1]); return true; };

  /* ---------- le dessin : un seul lot par matière pour tous les objets et tous leurs morceaux ---------- */
  function Lots(scene, plan) { // plan : { nom: nombre d'exemplaires }
    var L = {}, geos = {}; Object.keys(plan).forEach(function (nom) {
      geos[nom] = ABY.pieces[nom].map(function (p) {
        var g = new T.BufferGeometry(), a = p.geo.attributes, n = a.position.count, i, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Uint8Array(n * 4); for (i = 0; i < n; i++) { P.set([a.position.getX(i), a.position.getY(i), a.position.getZ(i)], i * 3); N.set([a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)], i * 3); if (a.uv) U.set([a.uv.getX(i), a.uv.getY(i)], i * 2); C.set([a.color.getX(i) * 255, a.color.getY(i) * 255, a.color.getZ(i) * 255, 255], i * 4); }
        g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); var ix = p.geo.index; if (ix) g.setIndex(Array.prototype.slice.call(ix.array)); else { var s = []; for (i = 0; i < n; i++) s.push(i); g.setIndex(s); }
        var l = L[p.mat] = L[p.mat] || { v: 0, i: 0, n: 0 }; l.v += n; l.i += g.index.count; l.n += plan[nom]; return { g: g, mat: p.mat };
      });
    });
    for (var k in L) { var l = L[k]; l.m = new T.BatchedMesh(l.n, l.v, l.i, ABY.mat(k)); l.m.castShadow = l.m.receiveShadow = true; l.m.frustumCulled = false; l.m.sortObjects = false; l.m.perObjectFrustumCulled = true; l.m.name = 'physique'; scene.add(l.m); }
    for (k in geos) geos[k].forEach(function (p) { p.id = L[p.mat].m.addGeometry(p.g); });
    this.prendre = function (nom) { return geos[nom].map(function (p) { var m = L[p.mat].m, i = m.addInstance(p.id); m.setVisibleAt(i, false); return [m, i, p.mat]; }); };
    this.vider = function (h, mat) { h.forEach(function (p) { if (p[2] === mat) p[0].setVisibleAt(p[1], false); }); };
    this.poser = function (h, M) { for (var i = 0; i < h.length; i++) h[i][0].setMatrixAt(h[i][1], M); };
    this.montrer = function (h, v) { for (var i = 0; i < h.length; i++) h[i][0].setVisibleAt(h[i][1], v); };
    this.points = function (nom) { var r = []; geos[nom].forEach(function (p) { var a = p.g.attributes.position; for (var i = 0; i < a.count; i++) r.push([a.getX(i), a.getY(i), a.getZ(i)]); }); return r; };
  }

  /* o : scene, sol(x,z,y), dune(x,z), murs(p,rayon,pieds,marche), part, son(type,force,x,y,z), eau {x,z,r,y,goutte}, traces, peu */
  ABY.Physique = function (o) {
    var self = this, P = o.part, actifs = [], corps = [], eclats = [], fruits = [], POOL = o.peu ? 2 : 4, M = new T.Matrix4(), Q = new T.Quaternion(), X = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), temps = 0, joueur = null;
    var plan = {}, morceaux = {}; ABY.meubles.forEach(function (m) { plan[m[0]] = (plan[m[0]] || 0) + 1; }); if (!ABY.pieces.datte) { var gd = new T.IcosahedronGeometry(.058, 1); gd.scale(.85, .85, 1.35); gd.setAttribute('color', new T.BufferAttribute(new Uint8Array(gd.attributes.position.count * 4).fill(255), 4, true)); ABY.pieces.datte = [{ geo: gd, mat: 'dattes' }]; } var NF = o.peu ? 8 : 16, ND = o.peu ? 16 : 44; plan.datte = ND; ['fruit_0', 'fruit_1', 'fruit_2'].forEach(function (k) { plan[k] = NF; });
    Object.keys(ABY.pieces).forEach(function (k) { var c = /^ecl_(\w+?)__\d+$/.exec(k); if (c) { (morceaux[c[1]] = morceaux[c[1]] || []).push(k); plan[k] = POOL; } }); var lots = new Lots(o.scene, plan);

    /* ---------- un corps ---------- */
    function Corps(t, s) { this.t = t; this.s = s; this.x = this.y = this.z = 0; this.q = [0, 0, 0, 1]; this.R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; this.dort = true; this.calme = 0; this.la = true; this.pl = [0, 0, 1, 0]; this.choc = 0; }
    function inertie(b, m, a, c, d) { b.im = 1 / m; b.ix = 12 / (m * (c * c + d * d)); b.iy = 12 / (m * (a * a + d * d)); b.iz = 12 / (m * (a * a + c * c)); } // a, c, d : largeur, hauteur, profondeur
    function tourner(b) { var q = b.q, l = 1 / Math.hypot(q[0], q[1], q[2], q[3]), x = q[0] *= l, y = q[1] *= l, z = q[2] *= l, w = q[3] *= l, R = b.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); }
    function pousser(b, rx, ry, rz, jx, jy, jz) { b.vx += jx * b.im; b.vy += jy * b.im; b.vz += jz * b.im; var a = ry * jz - rz * jy, c = rz * jx - rx * jz, d = rx * jy - ry * jx, R = b.R, u = (R[0] * a + R[3] * c + R[6] * d) * b.ix, v = (R[1] * a + R[4] * c + R[7] * d) * b.iy, w = (R[2] * a + R[5] * c + R[8] * d) * b.iz; b.wx += R[0] * u + R[1] * v + R[2] * w; b.wy += R[3] * u + R[4] * v + R[5] * w; b.wz += R[6] * u + R[7] * v + R[8] * w; }
    function legerete(b, rx, ry, rz, nx, ny, nz) { var a = ry * nz - rz * ny, c = rz * nx - rx * nz, d = rx * ny - ry * nx, R = b.R, u = R[0] * a + R[3] * c + R[6] * d, v = R[1] * a + R[4] * c + R[7] * d, w = R[2] * a + R[5] * c + R[8] * d; return b.im + u * u * b.ix + v * v * b.iy + w * w * b.iz; }
    /* choc contre un obstacle fixe au point r, normale n : rebond puis frottement ; renvoie l'impulsion */
    function choc(b, rx, ry, rz, nx, ny, nz, e, mu) {
      var px = b.vx + b.wy * rz - b.wz * ry, py = b.vy + b.wz * rx - b.wx * rz, pz = b.vz + b.wx * ry - b.wy * rx, vn = px * nx + py * ny + pz * nz; if (vn >= 0) return 0;
      var j = -(1 + (vn < -1.6 ? e : 0)) * vn / legerete(b, rx, ry, rz, nx, ny, nz); pousser(b, rx, ry, rz, nx * j, ny * j, nz * j);
      px = b.vx + b.wy * rz - b.wz * ry; py = b.vy + b.wz * rx - b.wx * rz; pz = b.vz + b.wx * ry - b.wy * rx; vn = px * nx + py * ny + pz * nz; px -= vn * nx; py -= vn * ny; pz -= vn * nz; var vt = Math.hypot(px, py, pz); if (vt > 1e-4) { px /= vt; py /= vt; pz /= vt; var f = Math.min(mu * j, vt / legerete(b, rx, ry, rz, px, py, pz)); pousser(b, rx, ry, rz, -px * f, -py * f, -pz * f); } return j;
    }
    /* points d'appui, dans le repère du monde, relatifs au centre de gravité */
    var pts = []; for (var i0 = 0; i0 < 24; i0++) pts.push([0, 0, 0]);
    function appuis(b, nx, ny, nz) {
      var t = b.t, R = b.R, s = b.s, n = 0, i, k; if (t.rond) { pts[0][0] = -nx * t.rond * s; pts[0][1] = -ny * t.rond * s; pts[0][2] = -nz * t.rond * s; return 1; }
      if (t.pts || t.boite) { var L = t.pts || BOITE; for (i = 0; i < L.length; i++) { var a = L[i][0] * s, c = L[i][1] * s, d = L[i][2] * s, p = pts[n++]; p[0] = R[0] * a + R[1] * c + R[2] * d; p[1] = R[3] * a + R[4] * c + R[5] * d; p[2] = R[6] * a + R[7] * c + R[8] * d; } return n; }
      var ax = R[1], ay = R[4], az = R[7], an = ax * nx + ay * ny + az * nz, dx = ax * an - nx, dy = ay * an - ny, dz = az * an - nz, l = Math.hypot(dx, dy, dz); if (l < .02) { dx = R[0]; dy = R[3]; dz = R[6]; } else { dx /= l; dy /= l; dz /= l; } var ex = ay * dz - az * dy, ey = az * dx - ax * dz, ez = ax * dy - ay * dx;
      for (i = 0; i < t.an.length; i++) { var r = t.an[i][0] * s, h = (t.an[i][1] - t.cg) * s; for (k = 0; k < 3; k++) { var u = (k ? -.5 : 1) * r, w = (k === 1 ? .866 : k === 2 ? -.866 : 0) * r; p = pts[n++]; p[0] = ax * h + dx * u + ex * w; p[1] = ay * h + dy * u + ey * w; p[2] = az * h + dz * u + ez * w; } } return n;
    }
    var BOITE = []; [-.5, .5].forEach(function (a) { [-.5, .5].forEach(function (b) { [-.5, .5].forEach(function (c) { BOITE.push([a, b, c]); }); }); });
    for (var k0 in TYPES) { var ty = TYPES[k0]; ty.cg = ty.rond || ty.boite ? 0 : ty.h * .44; ty.ray = ty.rond || (ty.boite ? .62 : Math.max.apply(null, ty.an.map(function (a) { return a[0]; }))); ty.boules = ty.rond ? [[ty.rond, 0]] : ty.boite ? [[.56, 0]] : ty.an.map(function (a) { return [a[0], a[1] - ty.cg]; }); }

    /* ---------- pose du décor ---------- */
    ABY.meubles.forEach(function (m) {
      var t = TYPES[m[0]], b = new Corps(t, m[5]); b.nom = m[0]; inertie(b, t.m, t.ray * 1.75 * b.s, t.h * b.s, t.ray * 1.75 * b.s); b.h0 = [m[1], m[2] + t.cg * b.s, m[3], m[4]]; b.dessin = lots.prendre(m[0]); chez(b); corps.push(b);
    });
    function chez(b) { b.x = b.h0[0]; b.y = b.h0[1]; b.z = b.h0[2]; b.q = [0, sin(b.h0[3] / 2), 0, cos(b.h0[3] / 2)]; tourner(b); b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.dort = true; b.la = true; b.pv = b.t.pv; b.bouge = b.vide = false; b.choc = 0; dessiner(b); lots.montrer(b.dessin, true); }
    function dessiner(b, k) { var c = b.t.cg || 0, s = b.s * (k == null ? 1 : k), R = b.R; M.set(R[0] * s, R[1] * s, R[2] * s, b.x - R[1] * c * s, R[3] * s, R[4] * s, R[5] * s, b.y - R[4] * c * s, R[6] * s, R[7] * s, R[8] * s, b.z - R[7] * c * s, 0, 0, 0, 1); if (b.dec) { var d = b.dec; M.elements[12] -= (R[0] * d[0] + R[1] * d[1] + R[2] * d[2]) * s; M.elements[13] -= (R[3] * d[0] + R[4] * d[1] + R[5] * d[2]) * s; M.elements[14] -= (R[6] * d[0] + R[7] * d[1] + R[8] * d[2]) * s; } lots.poser(b.dessin, M); }
    /* ce qui dort posé sur un objet se réveille dès que son appui bouge ou casse */
    function dessus(b) { for (var i = 0; i < corps.length; i++) { var c = corps[i]; if (c === b || !c.la || !c.dort || c.y < b.y + .25 || c.y > b.y + 2.4) continue; var dx = c.x - b.x, dz = c.z - b.z, r = b.t.ray * b.s + c.t.ray * c.s; if (dx * dx + dz * dz < r * r) reveiller(c); } }
    function reveiller(b) { b.calme = 0; if (b.dort) { b.dort = false; b.bouge = true; actifs.push(b); if (b.nom) dessus(b); } }

    /* ---------- morceaux et fruits : des réserves prêtes d'avance ---------- */
    var casses = {}; Object.keys(morceaux).forEach(function (nom) {
      var modele = morceaux[nom].sort().map(function (k) { var L = lots.points(k), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; L.forEach(function (p) { for (var i = 0; i < 3; i++) { a[i] = Math.min(a[i], p[i]); b[i] = Math.max(b[i], p[i]); } }); var c = [0, 1, 2].map(function (i) { return (a[i] + b[i]) / 2; }), e = [0, 1, 2].map(function (i) { return b[i] - a[i]; }), D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [.7, .7, .7], [-.7, -.7, -.7]], pt = [];
        D.forEach(function (d) { var m = null, v = -1e9; L.forEach(function (p) { var w = p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; if (w > v) { v = w; m = p; } }); m = [m[0] - c[0], m[1] - c[1], m[2] - c[2]]; if (!pt.some(function (q) { return Math.hypot(q[0] - m[0], q[1] - m[1], q[2] - m[2]) < .03; })) pt.push(m); });
        return { nom: k, c: c, e: e, t: { pts: pt, ray: Math.max(e[0], e[1], e[2]) * .4, boules: [[Math.max(.05, Math.min(e[0], e[1], e[2]) * .7), 0]], cg: 0, eclat: true, m: Math.max(.25, e[0] * e[1] * e[2] * 40) } }; });
      casses[nom] = []; for (var i = 0; i < POOL; i++) casses[nom].push({ t: -1e9, l: modele.map(function (m) { var b = new Corps(m.t, 1); b.dec = m.c; b.dessin = lots.prendre(m.nom); b.la = false; inertie(b, m.t.m, Math.max(.08, m.e[0]), Math.max(.08, m.e[1]), Math.max(.08, m.e[2])); eclats.push(b); return b; }) });
    });
    ['fruit_0', 'fruit_1', 'fruit_2', 'datte'].forEach(function (k) { for (var i = 0; i < (k === 'datte' ? ND : NF); i++) { var t = TYPES[k], b = new Corps(t, 1); b.dessin = lots.prendre(k); b.la = false; b.fruit = k; var ii = 2.5 / (t.m * t.rond * t.rond); b.im = 1 / t.m; b.ix = b.iy = b.iz = ii; b.t0 = -1e9; fruits.push(b); } });
    function lancer(b, x, y, z, vx, vy, vz, w) { b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.wx = (al() - .5) * w; b.wy = (al() - .5) * w; b.wz = (al() - .5) * w; b.la = true; b.choc = 0; b.t0 = temps; b.fin = 0; lots.montrer(b.dessin, true); b.dort = true; reveiller(b); b.pl[0] = -1e3; }

    /* ---------- casser ---------- */
    function briser(b, dx, dy, dz, force) {
      if (!b.la) return; b.la = false; b.dort = true; b.tCasse = temps; if (b.nom) dessus(b); lots.montrer(b.dessin, false); var t = b.t, L = casses[t.casse], g = L[0], i, bas = b.y - t.cg * b.s, R = b.R; for (i = 1; i < L.length; i++) if (L[i].t < g.t) g = L[i]; g.t = temps;
      g.l.forEach(function (m) { // chaque morceau part de sa vraie place
        var c = m.dec, s = b.s, lx = c[0] * s, ly = (c[1] - t.cg) * s, lz = c[2] * s, ex = R[0] * lx + R[1] * ly + R[2] * lz, ey = R[3] * lx + R[4] * ly + R[5] * lz, ez = R[6] * lx + R[7] * ly + R[8] * lz, l = Math.hypot(ex, ey, ez) || 1, k = 1.2 + al() * 2.4 + force * .12; m.s = s; m.q = b.q.slice(); tourner(m);
        lancer(m, b.x + ex, b.y + ey, b.z + ez, b.vx * .5 + ex / l * k + dx * force * (.18 + al() * .30), b.vy * .4 + Math.max(0, ey / l) * k * .7 + dy * force * .3 + 1 + al() * 2.2, b.vz * .5 + ez / l * k + dz * force * (.18 + al() * .30), 16);
      });
      if (o.son) o.son('casse_' + t.son, 1, b.x, b.y, b.z); var terre = t.son === 'terre'; P.poussiere(b.x, bas + .3, b.z, 7, .7, terre ? 0xc08a62 : 0xb79a72); P.debris(b.x, b.y, b.z, o.peu ? 10 : 24, terre ? 0xa8623a : 0x9a7448, .8, bas); var d = t.dedans;
      if (d === 'eau' || d === 'vin') { P.gerbe(b.x, b.y - .2, b.z, o.peu ? 16 : 46, .62, bas, null, d === 'vin' ? 0x7a1a30 : null); if (bas > -50) tacher(b.x, bas, b.z, 1.15 * b.s + .3, d === 'vin'); }
      else if (d === 'fruits') { var n = o.peu ? 4 : 7, type = 'fruit_' + Math.floor(al() * 3); for (i = 0; i < n; i++) { var f = null; fruits.forEach(function (q) { if (q.fruit === type && (!f || q.t0 < f.t0)) f = q; }); var a = al() * 2 * PI; f.s = .62 + al() * .28; f.q = [al() - .5, al() - .5, al() - .5, al()]; tourner(f); lancer(f, b.x + cos(a) * .2, b.y + al() * .3, b.z + sin(a) * .2, dx * force * .25 + cos(a) * (1 + al() * 2), 2 + al() * 2.6, dz * force * .25 + sin(a) * (1 + al() * 2), 14); } }
      if (self.surCasse) self.surCasse(b);
    }

    /* ---------- taches de liquide bues par le sol ---------- */
    var NT = 8, gT = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), iT = new T.InstancedBufferAttribute(new Float32Array(NT * 3), 3), tT = 0; gT.setAttribute('iT', iT); var mT = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    mT.onBeforeCompile = function (s) { ABY.brancher(s); s.uniforms.uTt = { value: 0 }; mT.userData.s = s; s.vertexShader = 'attribute vec3 iT; varying vec3 vT; varying vec2 vTq;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = iT; vTq = position.xz;'); s.fragmentShader = 'uniform float uTt; uniform sampler2D aBruits; varying vec3 vT; varying vec2 vTq;\n' + s.fragmentShader.replace('#include <map_fragment>', ' float ag = uTt - vT.x; float nb = texture2D(aBruits, vTq * .21 + vT.y * 7.).r * .6 + texture2D(aBruits, vTq * .6 - vT.y * 3.).g * .4; float et = 1. - exp(-ag * 5.); float dT = length(vTq) + (nb - .5) * .75; float mouil = smoothstep(et * .86, et * .60, dT) * smoothstep(26., 9., ag); if (mouil < .01 || vT.x < .001) discard; diffuseColor = vec4(mix(vec3(.10, .062, .035), vec3(.13, .012, .025), vT.z), mouil * .62);').replace('#include <roughnessmap_fragment>', ' float roughnessFactor = mix(.75, .16, mouil * smoothstep(9., 1., ag));'); }; mT.customProgramCacheKey = function () { return 'tache'; };
    var taches = new T.InstancedMesh(gT, mT, NT); taches.frustumCulled = false; taches.receiveShadow = true; taches.renderOrder = 1; for (var i1 = 0; i1 < NT; i1++) taches.setMatrixAt(i1, M.identity()); o.scene.add(taches);
    function tacher(x, y, z, r, vin) { var h = .4, d = o.dune(x, z), n = X.set(0, 1, 0); if (Math.abs(d - y) < .5) { y = d; n.set(o.dune(x - h, z) - o.dune(x + h, z), 2 * h, o.dune(x, z - h) - o.dune(x, z + h)).normalize(); } Q.setFromUnitVectors(S.set(0, 1, 0), n); M.compose(new T.Vector3(x, y + .035, z), Q, S.set(r, 1, r)); taches.setMatrixAt(tT, M); taches.instanceMatrix.needsUpdate = true; iT.setXYZ(tT, temps + .001, al(), vin ? 1 : 0); iT.needsUpdate = true; tT = (tT + 1) % NT; }

    /* ---------- un pas de temps ---------- */
    var pmur = { x: 0, z: 0 };
    function preparer(b) { // plan du sol sous l'objet, puis murs
      var g = o.sol(b.x, b.z, b.y), d = o.dune(b.x, b.z), p = b.pl; p[0] = g; p[1] = 0; p[2] = 1; p[3] = 0; p.sable = Math.abs(g - d) < .03; if (p.sable) { var h = .3, a = (o.dune(b.x + h, b.z) - o.dune(b.x - h, b.z)) / (2 * h), c = (o.dune(b.x, b.z + h) - o.dune(b.x, b.z - h)) / (2 * h), l = 1 / Math.hypot(a, 1, c); p[1] = -a * l; p[2] = l; p[3] = -c * l; }
      if (b.vx * b.vx + b.vz * b.vz > .02) { var r = b.t.ray * b.s * .9; pmur.x = b.x; pmur.z = b.z; o.murs(pmur, r, b.y - Math.min(.4, r), .12); var mx = pmur.x - b.x, mz = pmur.z - b.z, m = Math.hypot(mx, mz); if (m > 1e-4 && m < 1.2) { mx /= m; mz /= m; b.x = pmur.x; b.z = pmur.z; var vn = b.vx * mx + b.vz * mz; if (vn < 0) { var j = choc(b, -mx * r, 0, -mz * r, mx, 0, mz, .3, .4); heurt(b, j); } } }
    }
    function heurt(b, j) { var dv = j * b.im; if (dv > b.choc) b.choc = dv; }
    function pas(b, h) {
      b.vy -= G * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; var q = b.q, a = b.wx * h * .5, c = b.wy * h * .5, d = b.wz * h * .5, x = q[0], y = q[1], z = q[2], w = q[3]; q[0] += a * w + c * z - d * y; q[1] += c * w + d * x - a * z; q[2] += d * w + a * y - c * x; q[3] += -a * x - c * y - d * z; tourner(b);
      var am = 1 - .5 * h, t = b.t, ea = o.eau; if (ea) { var ex = b.x - ea.x, ez = b.z - ea.z; if (ex * ex + ez * ez < ea.r * ea.r) { var ray = t.rond ? t.rond : t.eclat ? .12 : t.h * .5 * b.s, f = borne((ea.y - b.y + ray * .55) / (ray * 1.5), 0, 1); if (f > 0) { if (!b.mouille) { b.mouille = true; var ch = borne(-b.vy * .12, .15, 1); ea.goutte(b.x, b.z, .35 + ray * .8, -.35 * ch - .1); if (!t.eclat || al() < .3) P.gerbe(b.x, ea.y, b.z, Math.round((t.eclat ? 6 : 20) * ch) + 3, .45 + ch * .4, ea.y - .1, ea.fine); if (o.son && !t.eclat) o.son('plouf', ch, b.x, b.y, b.z); } b.vy += G * f * (t.eclat ? .55 : t.son === 'terre' ? 1.55 : 1.9) * h; var fr = 1 - f * 3.2 * h; b.vx *= fr; b.vy *= 1 - f * 4.5 * h; b.vz *= fr; am -= f * 2.5 * h; if (al() < h * 3 && Math.hypot(b.vx, b.vz) > .3) ea.goutte(b.x, b.z, .4, -.10); } } }
      b.wx *= am; b.wy *= am; b.wz *= am; var p = b.pl, nx = p[1], ny = p[2], nz = p[3], prof = (b.x - (b.px || b.x)) * 0, touche = false, pire = 0, n = appuis(b, nx, ny, nz), i, r, jt = 0, e = t.mou || p.sable ? .04 : t.eclat ? .28 : t.rond ? .35 : .22, mu = p.sable ? .75 : .52, dy = (b.y - p[0]) * ny;
      for (var it = 0; it < 2; it++) for (i = 0; i < n; i++) { r = pts[i]; var pr = dy + r[0] * nx + r[1] * ny + r[2] * nz; if (pr > .004) continue; touche = true; if (pr < pire) pire = pr; var j = choc(b, r[0], r[1], r[2], nx, ny, nz, e, mu); if (j > jt) jt = j; }
      if (pire < -.004) { var k = Math.min(-pire - .004, .5) * (pire < -.12 ? .6 : .35); b.x += nx * k; b.y += ny * k; b.z += nz * k; } if (jt) heurt(b, jt);
      b.pose = touche; if (touche) { k = 1 - (t.mou ? 7 : p.sable ? (t.rond ? 2.6 : 2.0) : t.rond ? .9 : t.eclat ? 2.5 : .8) * h; b.wx *= k; b.wy *= k; b.wz *= k; }
    }
    /* deux objets se touchent */
    function paire(a, b) {
      var A = a.t.boules, B = b.t.boules, i, j, R = a.R, Z = b.R; for (i = 0; i < A.length; i++) for (j = 0; j < B.length; j++) {
        var ha = A[i][1] * a.s, hb = B[j][1] * b.s, ra = A[i][0] * a.s, rb = B[j][0] * b.s, ax = R[1] * ha, ay = R[4] * ha, az = R[7] * ha, bx = Z[1] * hb, by = Z[4] * hb, bz = Z[7] * hb, dx = b.x + bx - a.x - ax, dy = b.y + by - a.y - ay, dz = b.z + bz - a.z - az, d = Math.hypot(dx, dy, dz), ov = ra + rb - d; if (ov <= 0 || d < 1e-4) continue; dx /= d; dy /= d; dz /= d; ax += dx * ra; ay += dy * ra; az += dz * ra; bx -= dx * rb; by -= dy * rb; bz -= dz * rb;
        var vx = b.vx + b.wy * bz - b.wz * by - a.vx - a.wy * az + a.wz * ay, vy = b.vy + b.wz * bx - b.wx * bz - a.vy - a.wz * ax + a.wx * az, vz = b.vz + b.wx * by - b.wy * bx - a.vz - a.wx * ay + a.wy * ax, vn = vx * dx + vy * dy + vz * dz; if (b.dort && (vn < -.25 || ov > .05)) reveiller(b); var tot = a.im + b.im, k = Math.min(ov, .12) * .5 / tot; a.x -= dx * k * a.im; a.y -= dy * k * a.im; a.z -= dz * k * a.im; if (!b.dort) { b.x += dx * k * b.im; b.y += dy * k * b.im; b.z += dz * k * b.im; }
        if (vn < 0) { var J = -1.2 * vn / (legerete(a, ax, ay, az, dx, dy, dz) + legerete(b, bx, by, bz, dx, dy, dz)); pousser(a, ax, ay, az, -dx * J, -dy * J, -dz * J); if (!b.dort) pousser(b, bx, by, bz, dx * J, dy * J, dz * J); heurt(a, J); heurt(b, J); }
      }
    }
    /* un être vivant bouscule ce qui est sur son chemin */
    function bousculer(b, e, dt) {
      var dx = b.x - e.x, dz = b.z - e.z, R0 = e.r + b.t.ray * b.s + (b.t.an ? .5 : 0); if (dx * dx + dz * dz > R0 * R0 || b.y > e.y + e.h + 1 || b.y < e.y - 1.2) return; var B = b.t.boules, R = b.R, vite = Math.hypot(e.vx, e.vz);
      for (var i = 0; i < B.length; i++) {
        var h = B[i][1] * b.s, r = B[i][0] * b.s, cx = R[1] * h, cy = R[4] * h, cz = R[7] * h, yy = b.y + cy; if (yy < e.y - r || yy > e.y + e.h) continue; dx = b.x + cx - e.x; dz = b.z + cz - e.z; var d = Math.hypot(dx, dz), ov = e.r + r - d; if (ov <= 0) continue; if (d < .01) { dx = 1; dz = 0; d = 1; } dx /= d; dz /= d;
        var px = cx - dx * r, py = cy, pz = cz - dz * r, vn = (b.vx + b.wy * pz - b.wz * py - e.vx) * dx + (b.vz + b.wx * py - b.wy * px - e.vz) * dz; if (vn > -.05 && ov < .02) continue; reveiller(b); if (e.coup && b.t.casse && vite > 9 && vn < -6) { briser(b, e.vx / vite, .2, e.vz / vite, vite); return; }
        if (vn < 0) { var J = Math.min(-1.05 * vn / legerete(b, px, py, pz, dx, 0, dz), e.F * dt); pousser(b, px, py, pz, dx * J, 0, dz * J); if (J * b.im > 1.5) heurt(b, J * .5); } var k = Math.min(ov, .10) * Math.min(1, 9 * b.im); b.x += dx * k; b.z += dz * k;
      }
    }
    /* un coup de lance : renvoie [touchés, cassés] */
    this.frappe = function (x, y, z, fx, fz, portee, fort) {
      var n = 0, c = 0; corps.concat(actifs.filter(function (b) { return !b.nom; })).forEach(function (b) {
        if (!b.la) return; var dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) || .01; if (d > portee + b.t.ray || Math.abs(b.y - y - 1) > 3.2) return; var dot = (dx * fx + dz * fz) / d; if (dot < (fort ? .1 : .35) && d > 1.3) return; dx = dx / d * .6 + fx * .4; dz = dz / d * .6 + fz * .4; reveiller(b); var F = fort ? 13 : 9;
        if (b.nom) { n++; if (b.t.casse && (b.pv -= fort ? 2 : 1) <= 0) { briser(b, dx, .25, dz, F); c++; return; } } var k = F * Math.min(1, 9 * b.im) * .8, h = b.t.rond || b.t.eclat ? 0 : b.t.ray * .5; b.vy += 1.6 + al() * 1.6; pousser(b, (al() - .5) * .3, h, (al() - .5) * .3, dx * k / b.im, 0, dz * k / b.im); if (b.nom && o.son) o.son(b.t.son, .8, b.x, b.y, b.z); if (b.t.mou) P.poussiere(b.x, b.y, b.z, 5, .6);
      });
      pend.forEach(function (l) { var dx = l.x - x, dz = l.z - z, d = Math.hypot(dx, dz) || 1; if (d < portee + 2 && Math.abs(l.y - y - 4) < 4) { var k = (fort ? 3.4 : 2) / (1 + d * .3); l.vx += dx / d * k; l.vz += dz / d * k; } }); return [n, c];
    };
    /* souffle : explosion, retombée lourde, onde de choc */
    this.souffle = function (x, y, z, ray, force) { corps.concat(actifs.filter(function (b) { return !b.nom; })).forEach(function (b) { if (!b.la) return; var dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz); if (d > ray || Math.abs(b.y - y) > 4) return; var k = (1 - d / ray) * force; reveiller(b); d = d || 1; if (b.t.casse && b.t.pv < 2 && k > 7) { briser(b, dx / d, .4, dz / d, k); return; } k *= Math.min(1.2, 9 * b.im); b.vx += dx / d * k; b.vz += dz / d * k; b.vy += k * .55; b.wx += (al() - .5) * k * 1.6; b.wz += (al() - .5) * k * 1.6; }); };
    /* pose un objet ailleurs et le laisse tomber */
    this.jeter = function (b, x, y, z, vx, vy, vz) { b.x = x; b.y = y; b.z = z; b.vx = vx || 0; b.vy = vy || 0; b.vz = vz || 0; b.pl[0] = -1e3; reveiller(b); };
    this.remettre = function () { corps.forEach(function (b) { if (b.bouge || !b.la) chez(b); }); eclats.concat(fruits).forEach(function (b) { if (b.la) { b.la = false; b.dort = true; lots.montrer(b.dessin, false); } }); actifs.length = 0; };

    /* ---------- lanternes suspendues ---------- */
    var pend = [], iP = null; function pendule(x, y, z, ry, s, piv) { pend.push({ x: x, y: y, z: z, ry: ry, s: s, L: 1.5 * s, ax: 0, az: 0, vx: 0, vz: 0, ph: al() * 9, piv: piv }); }
    ABY.pendants.forEach(function (p) { pendule(p[0], p[1], p[2], p[3], p[4]); }); if (pend.length && ABY.a('lanterne')) { iP = ABY.semer('lanterne', pend.length, { ombre: false, mat: o.matLanterne }); iP.forEach(function (m) { m.count = pend.length; m.instanceMatrix.setUsage(T.DynamicDrawUsage); o.scene.add(m); }); } var nI = pend.length;
    this.pendule = function (piv, L) { pendule(piv.position.x, piv.position.y, piv.position.z, 0, L / 1.5, piv); };
    function balancer(l, i, dt, vent, vivants, tout) {
      var w = vent * (1.1 + sin(temps * 1.3 + l.x * .3) * .8 + sin(temps * 3.1 + l.ph) * .5), a = -G * .75 / l.L; l.vx += (sin(l.ax) * a + w * .75 + sin(temps * 2.1 + l.ph) * .10 * vent - l.vx * .55) * dt; l.vz += (sin(l.az) * a + w * .30 * cos(temps * .9 + l.ph) - l.vz * .55) * dt;
      for (var k = 0; k < vivants.length; k++) { var e = vivants[k], dx = l.x - e.x, dz = l.z - e.z, d = Math.hypot(dx, dz); if (d < e.r + .5 && e.y + e.h > l.y - 2.1 * l.s && e.y < l.y) { var f = 9 * (1 - d / (e.r + .5)) * dt * 4; l.vx += (dx / (d || 1) + e.vx * .1) * f; l.vz += (dz / (d || 1) + e.vz * .1) * f; } }
      l.ax = borne(l.ax + l.vx * dt, -1.25, 1.25); l.az = borne(l.az + l.vz * dt, -1.25, 1.25); E.set(-l.az, l.ry, l.ax, 'ZXY'); if (l.piv) { l.piv.rotation.set(-l.az, 0, l.ax); return; } M.compose(X.set(l.x, l.y, l.z), Q.setFromEuler(E), S.setScalar(l.s)); iP.forEach(function (m) { m.setMatrixAt(i, M); });
    }

    /* ---------- chaque image ---------- */
    var premiere = true, vJ = null;
    /* vivants : [{x,y,z,vx,vz,r,h,F,coup}], le joueur en premier */
    this.maj = function (dt, t, vivants, vent) {
      dt = Math.min(dt, .05); temps = t; if (mT.userData.s) mT.userData.s.uniforms.uTt.value = t; var i, j, b, J = vivants[0], proche = 46;
      if (dt > 0) for (i = 0; i < corps.length; i++) { b = corps[i]; var dJ = Math.abs(b.x - J.x) + Math.abs(b.z - J.z);
        if (!b.la || (b.bouge && b.dort)) { if (dJ > 80 && Math.abs(b.h0[0] - J.x) + Math.abs(b.h0[2] - J.z) > 80 && t - (b.tCasse || 0) > 25) chez(b); if (!b.la) continue; } if (dJ < 14) for (j = 0; j < vivants.length; j++) if (b.la) bousculer(b, vivants[j], dt); }
      for (i = 0; dt > 0 && i < actifs.length; i++) if (!actifs[i].nom && actifs[i].la) bousculer(actifs[i], J, dt); if (dt > 0) for (i = 0; i < eclats.length; i++) if (eclats[i].la && eclats[i].dort && !eclats[i].fin) bousculer(eclats[i], J, dt); if (dt > 0) for (i = 0; i < fruits.length; i++) if (fruits[i].la && fruits[i].dort) bousculer(fruits[i], J, dt);
      var n = Math.max(1, Math.ceil(dt * 110)), h = dt / n; if (dt > 0) for (i = actifs.length - 1; i >= 0; i--) {
        b = actifs[i]; if (!b.la || b.dort) { b.dort = true; actifs.splice(i, 1); continue; } preparer(b); for (j = 0; j < n; j++) pas(b, h); var eau = o.eau && Math.hypot(b.x - o.eau.x, b.z - o.eau.z) < o.eau.r && b.y < o.eau.y + .6; if (!eau) b.mouille = false;
        if (!b.t.eclat) { for (j = 0; j < corps.length; j++) { var c = corps[j]; if (c === b || !c.la || (!c.dort && b.nom && corps.indexOf(b) > j)) continue; var dx = c.x - b.x, dz = c.z - b.z, rr = (b.t.h ? b.t.h * .6 * b.s : b.t.ray) + (c.t.h * .6) * c.s; if (dx * dx + dz * dz < rr * rr && Math.abs(c.y - b.y) < 2) paire(b, c); } if (b.t.rond > .1) for (j = i - 1; j >= 0; j--) if (actifs[j].t.rond > .1 && Math.abs(actifs[j].x - b.x) < .4 && Math.abs(actifs[j].z - b.z) < .4) paire(b, actifs[j]); }
        if (b.t.verse && !b.vide && b.R[4] < .42) { // le panier se renverse : son contenu coule par-dessus bord
          b.vide = true; lots.vider(b.dessin, b.t.verse); var D = fruits.filter(function (q) { return q.fruit === 'datte'; }).sort(function (a, c) { return a.t0 - c.t0; }).slice(0, o.peu ? 8 : 22); D.forEach(function (q) { var a = al() * 6.28, k = al() * .3; q.s = .85 + al() * .4; q.q = [al() - .5, al() - .5, al() - .5, al()]; tourner(q); lancer(q, b.x + b.R[1] * .35 + cos(a) * k, b.y + b.R[4] * .35 + .1 + al() * .25, b.z + b.R[7] * .35 + sin(a) * k, b.vx * .7 + b.R[1] * (1 + al() * 2) + (al() - .5) * 1.6, .6 + al() * 1.6, b.vz * .7 + b.R[7] * (1 + al() * 2) + (al() - .5) * 1.6, 12); }); P.debris(b.x, b.y, b.z, 12, 0x6a2c12, .6, b.pl[0]);
        }
        if (b.choc > .9) { var f = borne(b.choc / 7, 0, 1), s = b.t.son || 'eclat'; if (o.son && (b.tSon || 0) < t - .12) { b.tSon = t; o.son(s, f, b.x, b.y, b.z); } if (b.pose && b.pl.sable && f > .22) { if (!b.t.eclat || al() < .4) P.poussiere(b.x, b.pl[0], b.z, b.t.eclat || b.t.rond ? 1 : 2 + Math.round(f * 4), .3 + f * .5); if (o.traces) o.traces.poser(b.x, b.z, al() * 6, b.t.ray * 1.1, b.t.ray * 1.1, f * .8); } if (b.t.seuil && b.choc > b.t.seuil && !eau) { var vv = Math.hypot(b.vx, b.vz) || 1; briser(b, b.vx / vv, .2, b.vz / vv, 5); actifs.splice(i, 1); continue; } } b.choc = 0;
        if (b.pose && b.pl.sable && !b.t.eclat && o.traces && Math.hypot(b.vx, b.vz) > .5 && (b.tTr || 0) < t - .07) { b.tTr = t; o.traces.poser(b.x, b.z, Math.atan2(b.vx, b.vz), b.t.ray * (b.t.rond ? 1.3 : 1.0) * b.s, b.t.ray * 1.4 * b.s, .55); }
        var en = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz + (b.wx * b.wx + b.wy * b.wy + b.wz * b.wz) * .06; b.calme = b.pose && en < .035 && !eau ? b.calme + dt : 0; if (b.nom && en > .08 && t - (b.tAppui || 0) > .12) { b.tAppui = t; dessus(b); } if (b.calme > .45) { b.dort = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; actifs.splice(i, 1); } if (b.y < -60) { b.la = false; b.tCasse = t; lots.montrer(b.dessin, false); } dessiner(b);
      }
      for (var li = 0; li < 2; li++) { var L = li ? fruits : eclats, vie = li ? 45 : 15; for (i = 0; i < L.length; i++) { b = L[i]; if (!b.la) continue; var ag = t - b.t0 - vie - (i % 7) * .35; if (ag > 0) { b.fin = ag; if (ag > 1.6) { b.la = false; b.dort = true; lots.montrer(b.dessin, false); } else { b.y -= dt * .12; dessiner(b, 1 - ag / 1.6); } } } }
      if (pend.length) { var vu = false; for (i = 0; i < pend.length; i++) { var l = pend[i]; if (premiere || Math.abs(l.x - J.x) + Math.abs(l.z - J.z) < 62) { balancer(l, i, dt, vent, vivants, premiere); if (!l.piv) vu = true; } } if (vu && iP) iP.forEach(function (m) { m.instanceMatrix.needsUpdate = true; if (premiere) m.computeBoundingSphere(); }); premiere = false; }
    };
    this.corps = corps; this.eclats = eclats; this.fruits = fruits; this.actifs = actifs; this.briser = briser; this.pend = pend; this.types = TYPES;
  };
})();
