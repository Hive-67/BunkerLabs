/* ABYDARA · la ville
   Assemble le kit modelé dans Blender (atelier/ville.py). Le jeu garde ses murs solides : ici, on ne fait que l'image.
   Un « lot » dessine des centaines d'objets avec un seul appel par matière et ignore ceux qui sont hors champ ou trop loin. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, PI = Math.PI;

  /* ---------- lots ---------- */
  var lots = [];
  function uniforme(g) {                                         // mêmes attributs pour tout le monde
    if (g.userData.uni) return g.userData.uni;
    var n = g.attributes.position.count, o = new T.BufferGeometry(), c = g.attributes.color, k = new Uint8Array(n * 4).fill(255), i, q;
    function flot(a, t) { var r = new Float32Array(n * t); for (i = 0; i < n; i++) for (q = 0; q < t; q++) r[i * t + q] = a.getComponent(i, q); return new T.BufferAttribute(r, t); }
    o.setAttribute('position', flot(g.attributes.position, 3)); o.setAttribute('normal', flot(g.attributes.normal, 3)); o.setAttribute('uv', flot(g.attributes.uv, 2));
    if (c) for (i = 0; i < n; i++) for (q = 0; q < 3; q++) k[i * 4 + q] = Math.round(Math.min(1, c.getComponent(i, q)) * 255);
    o.setAttribute('color', new T.BufferAttribute(k, 4, true)); var x = new Uint32Array(g.index.count); for (i = 0; i < x.length; i++) x[i] = g.index.getX(i); o.setIndex(new T.BufferAttribute(x, 1)); g.userData.uni = o; return o;
  }
  ABY.lot = function () {
    var par = {}, q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(), s = new T.Vector3(), portee = 1e9, ombre = true, teinte = null;
    var L = {
      portee: function (d) { portee = d || 1e9; return L; }, ombre: function (o) { ombre = o; return L; }, teinte: function (c) { teinte = c; return L; },
      poser: function (nom, x, y, z, ry, sx, sy, sz, rx, rz) {
        if (!ABY.a(nom)) return L; sx = sx == null ? 1 : sx; var m = new T.Matrix4().compose(v.set(x, y, z), q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)), s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz));
        ABY.pieces[nom].forEach(function (p) { var o = ombre && !/lueur|vitre|cristal|braise/.test(p.mat), k = p.mat + (o ? '|o' : '|'); (par[k] = par[k] || []).push({ g: p.geo, m: m, d: portee, x: x, y: y, z: z, c: /^(toit|teint)$/.test(p.mat) ? teinte : null }); }); return L;
      },
      finir: function (parent) {
        var tous = [];
        Object.keys(par).forEach(function (k) {
          var l = par[k], nom = k.split('|')[0], ids = new Map(), nv = 0, ni = 0, c = new T.Color();
          l.forEach(function (p) { if (!ids.has(p.g)) { var u = uniforme(p.g); ids.set(p.g, { u: u }); nv += u.attributes.position.count; ni += u.index.count; } });
          var b = new T.BatchedMesh(l.length, nv, ni, ABY.mat(nom)); b.sortObjects = false; b.castShadow = k.slice(-1) === 'o'; b.receiveShadow = true; b.frustumCulled = false; b.name = 'lot ' + nom;
          ids.forEach(function (o) { o.id = b.addGeometry(o.u); });
          var suivis = []; l.forEach(function (p) { var i = b.addInstance(ids.get(p.g).id); b.setMatrixAt(i, p.m); if (p.c != null) b.setColorAt(i, c.set(p.c)); else if (/^(toit|teint)$/.test(nom)) b.setColorAt(i, c.set(0xffffff)); if (p.d < 1e8) { suivis.push({ i: i, x: p.x, y: p.y, z: p.z, d: p.d, v: false }); b.setVisibleAt(i, false); } });
          parent.add(b); tous.push(b); if (suivis.length) lots.push({ b: b, l: suivis });
        }); par = {}; return tous;
      }
    }; return L;
  };
  /* montre ou cache les petits objets selon la distance ; un lot par image, pour ne jamais faire d'à-coup */
  var tour = 0; ABY.porteeK = 1;
  ABY.trierLots = function (cam, tout) {
    var n = lots.length, k = tout ? n : Math.min(n, 3); if (!n) return;
    while (k--) { var o = lots[tour++ % n], p = cam.position, l = o.l; for (var i = 0; i < l.length; i++) { var a = l[i], d = a.d * ABY.porteeK * (a.v ? 1.08 : 1), dx = a.x - p.x, dy = a.y - p.y, dz = a.z - p.z, v = dx * dx + dy * dy + dz * dz < d * d; if (v !== a.v) { a.v = v; o.b.setVisibleAt(a.i, v); } } }
  };

  /* ---------- lumières chaudes : quelques vraies lampes, toujours les plus proches ---------- */
  var sources = [], lampes = [], phase = 0;
  ABY.lumiere = function (x, y, z, o) { o = o || {}; sources.push({ x: x, y: y, z: z, c: new T.Color(o.couleur || 0xffa04a), f: o.force || 26, r: o.rayon || 15, abri: !!o.abri, feu: !!o.feu, g: Math.random() * 9, pris: null }); };
  ABY.preparerLumieres = function (scene, n) { for (var i = 0; i < n; i++) { var l = new T.PointLight(0xffa04a, 0, 16, 1.7); l.position.set(0, -50, 0); scene.add(l); lampes.push({ l: l, s: null, k: 0 }); } };
  var nuit = -1;
  ABY.animerLumieres = function (dt, t, cible, n, sousTerre) {
    if (Math.abs(n - nuit) > .004) { nuit = n; ABY.mat('lueur_or').emissiveIntensity = .75 + 2.2 * n; ABY.mat('vitre').emissiveIntensity = .05 + 1.5 * n; }
    phase += dt; if (phase > .22 && lampes.length) {
      phase = 0; var c = [];
      for (var i = 0; i < sources.length; i++) { var s = sources[i], dx = s.x - cible.x, dy = s.y - cible.y, dz = s.z - cible.z, d = dx * dx + dy * dy * 2 + dz * dz; if (d < 1500 && (s.abri || n > .15) && (s.y < 6.2) === !!sousTerre) c.push({ s: s, d: d * (s.pris ? .75 : 1) }); }
      c.sort(function (a, b) { return a.d - b.d; }); c.length = Math.min(c.length, lampes.length); var voulu = c.map(function (o) { return o.s; });
      lampes.forEach(function (o) { if (o.s && voulu.indexOf(o.s) < 0) { o.fin = true; } else if (o.s) o.fin = false; });
      voulu.forEach(function (s) { if (s.pris) return; for (var j = 0; j < lampes.length; j++) if (!lampes[j].s) { var o = lampes[j]; o.s = s; s.pris = o; o.fin = false; o.l.position.set(s.x, s.y, s.z); o.l.color.copy(s.c); o.l.distance = s.r; break; } });
    }
    lampes.forEach(function (o) { if (!o.s) { o.l.intensity = 0; return; } o.k += ((o.fin ? 0 : 1) - o.k) * Math.min(1, dt * 5); var s = o.s, v = s.feu ? .82 + .12 * Math.sin(t * 11 + s.g) + .08 * Math.sin(t * 23.7 + s.g * 3) : 1; o.l.intensity = s.f * v * o.k * (s.abri ? 1 : n); if (o.fin && o.k < .02) { s.pris = null; o.s = null; o.k = 0; } });
  };

  /* ---------- flammes, tapis, eau, guirlandes ---------- */
  ABY.flammes = function (parent, l) { if (!l.length) return; var m = new T.InstancedMesh(ABY.planFlamme(), ABY.matiereFlamme(), l.length), k = new T.Matrix4(); l.forEach(function (f, i) { k.makeScale(f[3], f[4], 1).setPosition(f[0], f[1] + f[4] / 2, f[2]); m.setMatrixAt(i, k); }); m.computeBoundingSphere(); m.renderOrder = 5; parent.add(m); return m; };
  function nappes(parent, l, mat, ombre) { var g = new T.PlaneGeometry(1, 1, 1, 1); g.rotateX(-PI / 2); var m = new T.InstancedMesh(g, mat, l.length), k = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(); l.forEach(function (o, i) { k.compose(new T.Vector3(o[0], o[1], o[2]), q.setFromEuler(e.set(0, o[5] || 0, 0)), new T.Vector3(o[3], 1, o[4])); m.setMatrixAt(i, k); }); m.receiveShadow = true; m.computeBoundingSphere(); parent.add(m); return m; }
  var matJ = null;
  ABY.jets = function (parent, l) {                             // filets d'eau : x, y du bec, z, rayon de départ, rayon d'arrivée, hauteur de chute, nombre
    var P = [], U = [], I = [], n = 0;
    l.forEach(function (j) { for (var a = 0; a < j[6]; a++) { var an = (a + .5) / j[6] * PI * 2, c = Math.cos(an), s = Math.sin(an), w = .06 + j[5] * .022; for (var i = 0; i <= 10; i++) { var t = i / 10, r = j[3] + (j[4] - j[3]) * Math.sqrt(t) * .9 + (j[4] - j[3]) * t * .1, y = j[1] + .16 * Math.sin(PI * Math.min(1, t * 2.2)) * (t < .45 ? 1 : 0) - j[5] * t * t, e = w * (1 + t * .9); [-1, 1].forEach(function (k) { P.push(j[0] + c * r - s * e * k, y, j[2] + s * r + c * e * k); U.push(k * .5 + .5, t * j[5] + a * 3.7); }); if (i < 10) I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 2; } } });
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    matJ = matJ || new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { aBruits: ABY.u.aBruits, aTemps: ABY.u.aTemps, aSoleilCoul: ABY.u.aSoleilCoul, uN: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D aBruits; uniform float aTemps, uN; uniform vec3 aSoleilCoul; varying vec2 vU; void main(){ float x = vU.x * 2. - 1.; float n = texture2D(aBruits, vec2(vU.x * .22 + vU.y * .01, vU.y * .22 - aTemps * .95)).r, m = texture2D(aBruits, vec2(vU.x * .5, vU.y * .5 - aTemps * 1.7)).g; float a = smoothstep(1., .25, abs(x)) * smoothstep(.22, .75, n * .65 + m * .5); vec3 c = mix(vec3(.30, .58, .66), vec3(.95, 1., 1.) * mix(vec3(1.), aSoleilCoul, .4), smoothstep(.45, .95, n + m * .4)) * mix(1.15, .22, uN); gl_FragColor = vec4(c, a * .78); }' });
    var me = new T.Mesh(g, matJ); me.renderOrder = 4; parent.add(me); return me;
  };
  ABY.guirlandes = function (parent, l) {                       // cordes de fanions tendues entre les maisons : x0,y0,z0, x1,y1,z1
    var P = [], C = [], N = [], K = [], col = [0xb5332c, 0xe9dcc0, 0x2c4f9e, 0xe0a93a, 0x2f7f7a].map(function (c) { return new T.Color(c); }), v = new T.Vector3();
    function tri(a, b, c, co, k) { [a, b, c].forEach(function (p, i) { P.push(p[0], p[1], p[2]); C.push(co.r, co.g, co.b); N.push(0, .5, .86); K.push(k[i]); }); }
    l.forEach(function (g, gi) {
      var L = Math.hypot(g[3] - g[0], g[4] - g[1], g[5] - g[2]), n = Math.round(L / .62), mou = L * .07, u = [(g[3] - g[0]) / L, 0, (g[5] - g[2]) / L], corde = new T.Color(0x5a4028);
      function pt(t) { return [g[0] + (g[3] - g[0]) * t, g[1] + (g[4] - g[1]) * t - mou * 4 * t * (1 - t), g[2] + (g[5] - g[2]) * t]; }
      for (var i = 0; i < n; i++) { var a = pt(i / n), b = pt((i + 1) / n), h = .018; tri([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] - h, a[2]], corde, [0, 0, 0]); tri([b[0], b[1] + h, b[2]], [b[0], b[1] - h, b[2]], [a[0], a[1] - h, a[2]], corde, [0, 0, 0]);
        var m = pt((i + .5) / n), w = .23, c = col[(i + gi * 2) % 5]; tri([m[0] - u[0] * w, m[1], m[2] - u[2] * w], [m[0] + u[0] * w, m[1], m[2] + u[2] * w], [m[0], m[1] - .62, m[2]], c, [0, 0, 1]); }
    });
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 1));
    var m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .85 }); m.onBeforeCompile = function (s) { ABY.brancher(s); s.vertexShader = 'uniform float aTemps, aVent; attribute float aK;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float f = position.x * 1.7 + position.z * 1.3; transformed += vec3(.8, .25, .6) * aK * (.10 + .55 * aVent) * (sin(aTemps * 3.1 + f) * .6 + sin(aTemps * 6.7 + f * 2.1) * .25 + .35); transformed.y += sin(aTemps * 1.2 + position.x * .2) * .05; }'); }; m.customProgramCacheKey = function () { return 'fanion'; };
    var me = new T.Mesh(g, m); me.castShadow = me.receiveShadow = true; parent.add(me); return me;
  };
  /* une statue taillée dans les pièces des personnages */
  /* plusieurs pièces fixes de même matière deviennent un seul maillage : [{ g, m (matrice) }] */
  ABY.souder = function (l) {
    var nv = 0, ni = 0, n3 = new T.Matrix3(), v = new T.Vector3(); l.forEach(function (p) { p.u = uniforme(p.g); nv += p.u.attributes.position.count; ni += p.u.index.count; });
    var P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Uint8Array(nv * 4), X = new Uint32Array(ni), a = 0, b = 0;
    l.forEach(function (p) {
      var t = p.u.attributes, n = t.position.count, i; if (p.m) n3.getNormalMatrix(p.m);
      for (i = 0; i < n; i++) { v.fromBufferAttribute(t.position, i); if (p.m) v.applyMatrix4(p.m); v.toArray(P, (a + i) * 3); v.fromBufferAttribute(t.normal, i); if (p.m) v.applyMatrix3(n3).normalize(); v.toArray(N, (a + i) * 3); }
      U.set(t.uv.array, a * 2); C.set(t.color.array, a * 4); for (i = 0; i < p.u.index.count; i++) X[b + i] = p.u.index.array[i] + a; a += n; b += p.u.index.count;
    });
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); g.setIndex(new T.BufferAttribute(X, 1)); return g;
  };

  /* ---------- palmeraie : tous les palmiers en un seul dessin par matière, chacun garde son balancement ---------- */
  ABY.palmeraie = function (scene, palmiers, proche) {
    var noms = ['palmier_tronc', 'palmier_palmes', 'palmier_palmes_b', 'palmier_dattes', 'palmier_loin'], n = palmiers.length, lot = {}, champ = new T.Frustum(), pm = new T.Matrix4(), sph = new T.Sphere(new T.Vector3(), 9); if (!n || !noms.every(ABY.a)) return null;
    noms.forEach(function (k) { lot[k] = ABY.semer(k, n, { ombre: k !== 'palmier_loin' }); lot[k].forEach(function (m) { m.name = k; m.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(m); }); });
    palmiers.forEach(function (p, i) { p.modele = i % 2 ? 'palmier_palmes_b' : 'palmier_palmes'; p.groupe0 = p.group.children.slice(); p.group.children.slice().forEach(function (o) { if (o !== p.fronds) p.group.remove(o); }); p.fronds.clear(); });
    function mettre(k, m) { var l = lot[k], i = l[0].count; l.forEach(function (o) { o.setMatrixAt(i, m); o.count = i + 1; }); }
    return function (cam, jx, jz) {
      noms.forEach(function (k) { lot[k].forEach(function (o) { o.count = 0; }); }); champ.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      palmiers.forEach(function (p) {
        var g = p.group, q = g; while (q) { if (!q.visible) return; q = q.parent; }
        var c = g.position, d = Math.hypot(c.x - jx, c.z - jz); sph.center.set(c.x, c.y + 6, c.z); if (d > 48 && !champ.intersectsSphere(sph)) return;   // derrière la caméra : seule son ombre proche compte
        g.updateWorldMatrix(true, true); mettre('palmier_tronc', g.matrixWorld);
        if (d > proche) mettre('palmier_loin', p.fronds.matrixWorld); else { mettre(p.modele, p.fronds.matrixWorld); mettre('palmier_dattes', p.fronds.matrixWorld); }
      });
      noms.forEach(function (k) { lot[k].forEach(function (o) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }); });
    };
  };

  ABY.statue = function (noms, choix) { var g = new T.Group(), par = {}; noms.forEach(function (n) { if (!ABY.a(n)) return; ABY.pieces[n].forEach(function (p) { var k = choix(p.mat, n); (par[k] = par[k] || []).push({ g: p.geo }); }); }); Object.keys(par).forEach(function (k) { var me = new T.Mesh(ABY.souder(par[k]), ABY.mat(k)); me.castShadow = me.receiveShadow = true; me.name = 'statue'; g.add(me); }); return g; };

  /* ---------- la ville ---------- */
  var COUL = [0x2f8f8a, 0x3557ad, 0xc05a3c, 0x9a3a66, 0xd8a548, 0x3f86ad], METIER = { 'dattes de l\'oasis': 'm_dattes', 'épices du sud': 'm_epices', 'étoffes indigo': 'm_etoffes', 'poteries du Puits': 'm_poteries', 'bijoux de cristal': 'm_bijoux', 'pain au miel': 'm_pains', 'herbes médicinales': 'm_herbes', 'cuirs tannés': 'm_cuirs', 'fruits du désert': 'm_fruits', 'thé à la menthe': 'm_the' };
  ABY.ville = function (o) {
    /* un objet que la physique peut prendre ; sinon il reste fixe, dans le décor */
    function libre(nom, x, y, z, ry, s) { if (!ABY.meuble(nom, x, y, z, ry, s)) corps.poser(nom, x, y, z, ry, s); }
    if (!['porte', 'reverbere', 'm_dattes', 'pilier_galerie', 'comptoir', 'caisse_0'].every(ABY.a)) return null;
    var Y = o.y, corps = ABY.lot(), gal = ABY.lot(), g0 = 4242, tapis = [[], [], []], feux = [], feuxG = [], eaux = [], jets = [], ban = [], flore = ABY.semis(), fanions = [];
    function r() { g0 = (g0 * 16807) % 2147483647; return (g0 - 1) / 2147483646; }
    function P(nom, x, y, z, ry, sx, sy, sz, rx, rz) { corps.poser(nom, x, y, z, ry, sx, sy, sz, rx, rz); }
    function gros() { corps.portee(0).ombre(true); } function moyen(d) { corps.portee(d || 110).ombre(true); } function petit(d) { corps.portee(d || 55).ombre(false); }
    function eau(x, y, z, ra) { eaux.push([x, y, z, ra]); }
    function verdure(x0, x1, z0, z1, y, n, fleurs) { for (var i = 0; i < n; i++) { var x = x0 + (x1 - x0) * r(), z = z0 + (z1 - z0) * r(), k = r(); flore.poser(k < fleurs ? (k < fleurs / 2 ? 'fleur' : 'fleur_b') : ABY.a('herbe_b') && k > .6 ? 'herbe_b' : 'herbe', x, y, z, r() * 6, .55 + r() * .5); } }
    var K = {
      couleur: function (nom) { var i = parseInt(String(nom).replace('roof', ''), 10); return COUL[isNaN(i) ? 0 : i % 6]; },
      maison: function (h) {                                    // { L, rot, w, d, h, kind, toit, dome, escalier }
        var L = h.L, w = h.w, d = h.d, H = h.h, c = K.couleur(h.toit), i, s, n, luxe = h.kind === 'residence' || h.kind === 'palais' || h.kind === 'temple';
        function p(nom, lx, ly, lz, ry, sx, sy, sz, rx, rz) { var q = L(lx, ly, lz); corps.poser(nom, q[0], q[1], q[2], h.rot + (ry || 0), sx, sy, sz, rx, rz); }
        corps.teinte(c); moyen(150); p('porte', 0, .12, d / 2 - .1); [-1, 1].forEach(function (s) { p('battant', s * 2.85, .15, d / 2 - 1.55, s > 0 ? 0 : PI, 1, .985, 1); });
        // angles, corniche et poutres apparentes
        [[1, 1, 0], [1, -1, PI / 2], [-1, -1, PI], [-1, 1, -PI / 2]].forEach(function (a) { p('coin', a[0] * w / 2, 0, a[1] * d / 2, a[2], 1, H / 6, 1); });
        petit(80); n = Math.floor((w - 1.4) / 1.15); for (i = 0; i <= n; i++) { p('poutre', -(w - 1.6) / 2 + i * (w - 1.6) / n, H - .62, d / 2, 0); if (i % 2) p('poutre', -(w - 1.6) / 2 + i * (w - 1.6) / n, H - .62, -d / 2, PI); }
        // merlons sur l'acrotère
        moyen(130); n = Math.round((w + .5) / 1.12); for (i = 0; i < n; i++) [-1, 1].forEach(function (s) { p('merlon', -(w + .5) / 2 + (i + .5) * (w + .5) / n, H + 1.28, s * (d / 2 + .12), 0, 1.15, 1.1, 1.1); });
        n = Math.round((d - .4) / 1.12); for (i = 0; i < n; i++) [-1, 1].forEach(function (s) { if (s > 0 && h.escalier) return; p('merlon', s * (w / 2 + .12), H + 1.28, -(d - .4) / 2 + (i + .5) * (d - .4) / n, PI / 2, 1.15, 1.1, 1.1); });
        // fenêtres : façade, côtés, arrière
        var place = w / 2 - 2.95, k = Math.min(1, place / 1.62); moyen(120);
        if (k > .5) [-1, 1].forEach(function (s) { p('fenetre', s * (2.95 + place / 2), 3.35, d / 2 + .02, 0, k, Math.max(k, .82), 1); });
        [-1, 1].forEach(function (s) {
          var libre = !(s > 0 && h.escalier), or = libre && !luxe && H > 6.7 && r() < .55;
          if (or) p('oriel', s * w / 2, H * .5, 0, s * PI / 2); else [-1, 1].forEach(function (q) { p('fenetre', s * (w / 2 + .02), libre ? 3.4 : H - 1.9, q * d / 4, s * PI / 2, .85, libre ? .9 : .62, 1); });
        });
        [-1, 1].forEach(function (s) { p('fenetre', s * w / 4, 3.6, -d / 2 - .02, PI, .9, .9, 1); });
        // toit : coupole de tuiles vernissées, ou pergola et sa vigne
        gros(); if (h.kind === 'residence' || h.kind === 'palais') { } else if (h.dome) { var R = Math.min(w, d) * .46; p('dome', 0, H + .55, 0, 0, R, Math.min(w, d) * .345, R); }
        else { moyen(130); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (a) { p('poteau', a[0] * (w / 2 - .8), H + .5, a[1] * (d / 2 - .8), 0, 1, 2.3, 1); }); p('pergola', 0, H + 2.85, 0, 0, (w - .8) / 1.02, 1.6, (d - .8) / 1.02); if (r() < .75) { var q = L(0, H + 2.95, 0); flore.poser('vigne', q[0], q[1], q[2], r() * 6, w / 4.6); } }
        // seuil : lanternes, auvent
        petit(90); [-1, 1].forEach(function (s) { p('lanterne_murale', s * 2.34, 3.75, d / 2 + .54, 0, .85); }); var l = L(0, 3.4, d / 2 + 1.7); ABY.lumiere(l[0], l[1], l[2], { force: 24, rayon: 14 });
        if (!luxe && H > 6.9 && r() < .8) { moyen(120); p('auvent_mur', 0, 6.2, d / 2 + .02, 0, 5.8, 1, 1); }
        petit(70); var j = L(w / 2 - .9, 0, d / 2 + 1.1); libre(['jarre_0', 'jarre_1', 'jarre_2'][Math.floor(r() * 3)], j[0], j[1], j[2], r() * 6, 1.05); if (r() < .6) libre(r() < .5 ? 'sac' : 'panier', j[0] + (r() - .5) * .6, j[1], j[2] + (r() < .5 ? -1 : 1) * .95, r() * 6, .75);
        // poutres du plafond, lustre
        corps.portee(38).ombre(false); n = Math.max(3, Math.round(d / 1.5)); for (i = 0; i < n; i++) p('solive', 0, H - .13, -d / 2 + (i + .5) * d / n, 0, w - 1.2, 1, 1);
        if (['forge', 'milice', 'auberge', 'residence'].indexOf(h.kind) < 0) {
          p('lustre', 0, H - .05, 0, r()); l = L(0, H - 2.3, 0); ABY.lumiere(l[0], l[1], l[2], { force: 30, rayon: 13, abri: true });
          corps.portee(32); p('table', -w / 2 + 2.1, .3, -d / 2 + 1.7); p('tabouret', -w / 2 + 1.6, .3, -d / 2 + 2.75, r()); p('tabouret', -w / 2 + 2.7, .3, -d / 2 + 2.8, r()); p('lit', w / 2 - 2.15, .3, -d / 2 + 1.6);
          if (!luxe) p('etagere', 0, .3, -d / 2 + .9); p('coffre', w / 2 - 1.15, .3, .5, -PI / 2, .95); [-1, 1].forEach(function (s) { var q = L(s * (w / 2 - 1.15), .3, d / 2 - 1.35); libre(s > 0 ? 'jarre_1' : 'jarre_0', q[0], q[1], q[2], r() * 6, 1.15); }); var qs = L(-w / 2 + 1.2, .3, .3); libre('sac', qs[0], qs[1], qs[2], r() * 6, .8);
          l = L(0, .33, -.4); tapis[Math.floor(r() * 3)].push([l[0], l[1], l[2], w * .5, d * .46, h.rot]);
        }
        gros();
      },
      caisse: function (x, y, z, ry, s) { moyen(80); P(r() < .5 ? 'caisse_0' : 'caisse_1', x, y, z, ry, s, s, s); gros(); },
      mur: function (x, z, len, rot, y) {
        var c = Math.cos(rot), s = Math.sin(rot), n = Math.floor(len / 2.4), i; function p(nom, a, h, b, ry, sx, sy, sz) { P(nom, x + c * a + s * b, y + h, z - s * a + c * b, rot + (ry || 0), sx, sy, sz); }
        moyen(170); for (i = 0; i < n; i++) p('creneau', -len / 2 + 1.25 + i * 2.4, 5.9, 0, 0, .92, 1, 1.12);
        var m = Math.max(1, Math.round(len / 9)); for (i = 0; i <= m; i++) { var a = -len / 2 + .9 + i * (len - 1.8) / m; [-1, 1].forEach(function (b) { p('contrefort', a, 0, b * .86, b > 0 ? 0 : PI); }); if (i < m) { petit(100); [-1, 1].forEach(function (b) { p('lanterne_murale', a + (len - 1.8) / m / 2, 3.2, b * .86, b > 0 ? 0 : PI); ABY.lumiere(x + c * (a + (len - 1.8) / m / 2) + s * b * 1.9, y + 3.1, z - s * (a + (len - 1.8) / m / 2) + c * b * 1.9, { force: 20, rayon: 13 }); }); moyen(170); } } gros();
      },
      grandePorte: function (x, z, rot, y, sens) {
        var c = Math.cos(rot), s = Math.sin(rot); gros(); corps.teinte(COUL[1]);
        [-6.2, 6.2].forEach(function (a) { P('pilier_porte', x + c * a, y, z - s * a, rot); var d = a - Math.sign(a) * .35; moyen(150); P('battant_ville', x + c * d, y, z - s * d + sens * 2.55, rot + (a > 0 ? 0 : PI)); petit(100); [-1, 1].forEach(function (b) { P('lanterne_murale', x + c * a, y + 5.0, z - s * a + b * 1.72, b > 0 ? 0 : PI, 1.25); ABY.lumiere(x + c * a * .8, y + 4.6, z + b * 3, { force: 34, rayon: 18 }); }); gros(); });
        P('linteau_ville', x, y + 9.25, z, rot); fanions.push([x - 5.2, y + 8.6, z - sens * 1.2, x + 5.2, y + 8.6, z - sens * 1.2]);
      },
      tour: function (x, z) { gros(); corps.teinte(COUL[0]); P('tour_ville', x, Y, z, r() * 6); },
      minaret: function (x, z) { gros(); corps.teinte(COUL[0]); P('minaret', x, Y, z, PI / 8); ABY.lumiere(x, Y + 15.2, z, { force: 60, rayon: 26 }); },
      domeOr: function (x, y, z, sx, sy, sz) { gros(); P('dome_or', x, y, z, 0, sx, sy, sz); },
      forge: function () {
        moyen(60); P('four', 28.6, Y, -46.6, 0, 1, .98, 1); P('enclume', 24.6, Y + .3, -43.4, .3, 1.15); P('ratelier', 23, Y + .3, -47.35, 0, .95); P('tonneau', 21.6, Y + .3, -41.6, 1, .75); P('coffre', 21.4, Y + .3, -44, PI / 2); P('lustre', 24, Y + 6.9, -43); feux.push([28.6, Y + .55, -45.45, 1.5, 1.7]); ABY.lumiere(28.4, Y + 1.7, -44.3, { force: 60, rayon: 16, abri: true, feu: true, couleur: 0xff7a2a }); tapis[0].push([24.4, Y + .33, -42.4, 4, 2.6, 0]); gros();
      },
      milice: function () { moyen(60); P('table', -25, Y + .3, -45.2, 0, 2.25, 1.18, 2); [-26.8, -25, -23.2].forEach(function (x) { P('tabouret', x, Y + .3, -43.4, r(), 1.05); }); P('ratelier', -27.4, Y + .3, -47.35, 0, 1); P('coffre', -20.9, Y + .3, -43.6, -PI / 2, 1.1); P('lustre', -25, Y + 7.1, -44.6); ABY.lumiere(-25, Y + 4.7, -44.2, { force: 34, rayon: 14, abri: true }); ban.push([-20.6, Y + 3.4, -47.72, 0, 2.2, 4.4, 'b']); tapis[1].push([-25, Y + .33, -44.6, 7, 4.2, 0]); gros(); },
      auberge: function (l) { moyen(60); l.forEach(function (p, i) { P('table', p[0], Y + .3, p[1], i, .92, 1.08, 1.5); for (var a = 0; a < 3; a++) P('tabouret', p[0] + Math.cos(a * 2.1 + i) * 1.35, Y + .3, p[1] + Math.sin(a * 2.1 + i) * 1.35, r()); }); P('m_the', 43.6, Y + 1.52, -73.6, 1); P('m_pains', 43.6, Y + 1.52, -71.4, .6, .9); P('m_poteries', 43.6, Y + 1.52, -69.8, 1.4, .9); P('lustre', 40.4, Y + 6.9, -72); ABY.lumiere(40.2, Y + 4.4, -72, { force: 36, rayon: 14, abri: true }); tapis[2].push([40.2, Y + .33, -72, 5.5, 4.2, PI / 2]); gros(); },
      temple: function () { moyen(80); P('bassin_rond', 15.5, Y + .3, -105.5, 0, 1.14, 1.1, 1.14); eau(15.5, Y + 1.12, -105.5, 2.25); jets.push([15.5, Y + 2.5, -105.5, .62, 1.35, 1.35, 7]); [[11, -101.9], [20, -101.9], [11, -107.6], [20, -107.6]].forEach(function (p) { P('colonne', p[0], Y + .3, p[1], 0, .8, 1.2, .8); }); gros(); },
      palais: function () { moyen(80); P('table', -15.5, Y + .3, -105.5, 0, 2.78, 1.34, 1.85); [-18, -15.5, -13].forEach(function (x) { P('tabouret', x, Y + .3, -103.7, r(), 1.1); }); [[-20, -101.9], [-11, -101.9]].forEach(function (p) { P('colonne', p[0], Y + .3, p[1], 0, .8, 1.25, .8); }); ban.push([-19, Y + 4.6, -108.28, 0, 2, 4.2, 'r'], [-12, Y + 4.6, -108.28, 0, 2, 4.2, 'b']); gros(); },
      etal: function (x, z, rot, y, toile, metier) {
        var c = Math.cos(rot), s = Math.sin(rot); function p(nom, a, h, b, ry, sx, sy, sz) { P(nom, x + c * a + s * b, y + h, z - s * a + c * b, rot + (ry || 0), sx, sy, sz); }
        corps.teinte(K.couleur(toile)); moyen(140); p('comptoir', 0, 0, 0); p('ombrelle', 0, 3.82, 0); petit(70); var m = METIER[metier] || 'm_fruits';
        [-1.55, -.15, 1.3].forEach(function (a, i) { p(m, a, 1.53, i === 1 ? .1 : -.05, (r() - .5) * .5 + (i === 2 ? PI : 0), 1.1); }); function l(nom, a, b, ry, k) { libre(nom, x + c * a + s * b, y, z - s * a + c * b, rot + ry, k); } l('panier', 2.9, .6, r(), .95); l(['jarre_0', 'jarre_2', 'sac'][Math.floor(r() * 3)], -2.9, .3, r() * 6, 1); l('sac', 2.75, -.55, r() * 6, .8);
        var ql = r(); if (!ABY.pendant(x + c * 1.6 - s * .2, y + 3.5, z - s * 1.6 - c * .2, rot + ql, .8)) p('lanterne', 1.6, 3.5, -.2, ql, .8); ABY.lumiere(x + s * .8, y + 3.0, z + c * .8, { force: 22, rayon: 11 }); gros();
      },
      caissesMarche: function (l) { moyen(100); l.forEach(function (x, i) { P('caisse_' + (i % 2), x, Y + .62, -116.2, i * .4, 1.25); P('tonneau', x, Y, -131.9, i, .84); libre('sac', x + 1.3, Y, -116.4, i, .85); libre('panier', x - 1.3, Y, -131.7, i, .9); }); gros(); },
      arcMarche: function () { gros(); [-121.5, -126.5].forEach(function (z) { P('colonne', 9.2, Y, z, 0, 1, .97, 1); P('brasero', 9.2, Y + 6.15, z, 0, .8); feux.push([9.2, Y + 7.0, z, .9, 1.3]); ABY.lumiere(9.2, Y + 7.6, z, { force: 34, rayon: 17, feu: true }); }); P('solive', 9.2, Y + 5.6, -124, PI / 2, 5, 2.2, 2.2); [13.5, 20.5, 27.5, 34.5].forEach(function (x) { fanions.push([x, Y + 5.6, -120.6, x + 7, Y + 5.6, -127.4], [x, Y + 5.6, -127.4, x + 7, Y + 5.6, -120.6]); }); moyen(120); [-120.6, -127.4].forEach(function (z) { [13.5, 20.5, 27.5, 34.5, 41.5].forEach(function (x) { P('poteau', x + 0, Y + 3.7, z, 0, .7, 2, .7); }); }); gros(); },
      fontaine: function (x, y, z, type) {
        gros(); if (type === 'grande') { P('fontaine', x, y, z); eau(x, y + .93, z, 3.5); jets.push([x, y + 4.46, z, 1.62, 2.35, 3.45, 14], [x, y + 5.2, z, .12, .95, .85, 7]); ABY.lumiere(x, y + 4.4, z, { force: 26, rayon: 15, couleur: 0x58c8ff }); }
        else if (type === 'petite') { P('fontaine_petite', x, y, z); eau(x, y + .84, z, 2.34); jets.push([x, y + 3.3, z, 1.06, 1.6, 2.4, 10]); ABY.lumiere(x, y + 3.3, z, { force: 18, rayon: 12, couleur: 0x58c8ff }); }
        else { P('bassin_rond', x, y, z); eau(x, y + .8, z, 2.0); jets.push([x, y + 2.05, z, .7, 1.2, 1.2, 8]); }
      },
      reverbere: function (x, z, y) { moyen(150); P('reverbere', x, y, z, r() * 6); ABY.lumiere(x, y + 5.5, z, { force: 46, rayon: 19 }); gros(); },
      jardiniere: function (x, z, y) { gros(); P('jardiniere', x, y, z); for (var i = 0; i < 9; i++) { var a = i * .7, q = .85; flore.poser(['fleur', 'herbe', 'fleur_b', 'buisson'][i % 4], x + Math.cos(a) * q, y + .98, z + Math.sin(a) * q, r() * 6, i % 4 === 3 ? .35 : .7); } },
      jardin: function (x0, x1, z0, z1, n, fleurs) { verdure(x0, x1, z0, z1, Y + .14, n, fleurs); },
      cloture: function (x0, z0, x1, z1, porte) {
        var L = Math.hypot(x1 - x0, z1 - z0), h = Math.abs(z1 - z0) < .01, n = Math.max(2, Math.round(L / 2.2)), ry = h ? 0 : PI / 2, i; moyen(110);
        for (i = 0; i <= n; i++) P('cloture_poteau', x0 + (x1 - x0) * i / n, Y, z0 + (z1 - z0) * i / n, r() * 6); for (i = 0; i < n; i++) { var x = x0 + (x1 - x0) * (i + .5) / n, z = z0 + (z1 - z0) * (i + .5) / n; if (porte == null || Math.abs((h ? x : z) - porte) > 1.2) P('cloture_lisse', x, Y, z, ry + (r() < .5 ? PI : 0), L / n, 1, 1); }
        if (porte != null) P('portail_enclos', h ? porte : x0, Y, h ? z0 : porte, ry); gros();
      },
      enclos: function (e) { moyen(120); P('abreuvoir', e.x0 + 2.6, Y, e.z0 + 1.6); eaux.push([e.x0 + 2.6, Y + .72, e.z0 + 1.6, 2.9, .82]); P('foin', e.x1 - 2.2, Y, e.z1 - 2, .9); P('ombriere', (e.x0 + e.x1) / 2, Y, (e.z0 + e.z1) / 2); gros(); verdure(e.x0 + .6, e.x1 - .6, e.z0 + .6, e.z1 - .6, Y + .12, o.leger ? 50 : 130, .05); },
      banc: function (x, z) { moyen(80); P('banc', x, Y, z, PI); gros(); },
      borne: function (x, z) { petit(90); P('borne', x, Y, z); gros(); },
      residence: function () {
        gros(); corps.teinte(COUL[1]); P('dome_or', 35, Y + 9.75, -24, 0, 4.9, 3.4, 5.3); [[29.5, -30.5], [29.5, -17.5], [40.5, -30.5], [40.5, -17.5]].forEach(function (p) { P('tourelle', p[0], Y, p[1], r() * 6); });
        [[22.5, -27.5], [22.5, -20.5]].forEach(function (p) { P('colonne', p[0], Y, p[1]); P('brasero', p[0], Y + 6.35, p[1], 0, .85); feux.push([p[0], Y + 7.25, p[1], 1, 1.4]); ABY.lumiere(p[0], Y + 7.8, p[1], { force: 40, rayon: 18, feu: true }); });
        moyen(70); [-26.2, -21.8].forEach(function (z) { P('trone', 39.6, Y + .85, z, -PI / 2); }); [[31, -29], [31, -19], [35, -29], [35, -19]].forEach(function (p) { P('colonne', p[0], Y + .3, p[1], 0, .92, 1.36, .92); });
        [[37.2, -28.6], [37.2, -19.4]].forEach(function (p) { P('brasero', p[0], Y + .3, p[1], 0, 1.1); feux.push([p[0], Y + 1.5, p[1], 1.1, 1.6]); ABY.lumiere(p[0] - .5, Y + 2.8, p[1], { force: 46, rayon: 16, abri: true, feu: true }); }); P('coffre_ouvert', 40.4, Y + .3, -29.2, -PI / 2, 1.1); P('coffre', 40.4, Y + .3, -18.7, -PI / 2, 1.1); [-27, -21].forEach(function (z) { P('lustre', 33.2, Y + 9.1, z); });
        ban.push([41.0, Y + 5.6, -24, -PI / 2, 2.6, 5.2, 'b'], [41.0, Y + 5.0, -28.2, -PI / 2, 1.7, 3.6, 'r'], [41.0, Y + 5.0, -19.8, -PI / 2, 1.7, 3.6, 'r']); tapis[0].push([25.2, Y + .14, -24, 7.5, 3.6, 0], [33.2, Y + .34, -24, 9.4, 3.2, 0]); K.fontaine(26.5, Y, -17, 'ronde');
      },
      statue: function (x, z) {
        gros(); var g = ABY.statue(['armure__jupe', 'armure__tronc', 'armure__bras', 'mains__bras', 'jambes__jambe', 'bottes__jambe', 'epaulieres__epaule', 'tete_h__tete', 'nemes__tete'], function (m) { return /or_|arm2/.test(m) ? 'or' : /c2|c3/.test(m) ? 'bleu_pierre' : 'bronze'; }); g.scale.setScalar(1.72); g.position.set(x, Y + 3.3, z); o.parent.add(g);
        P('jardiniere', x, Y, z, 0, 1.62, 2.18, 1.62); P('autel', x, Y + 2.15, z, 0, .80, 1.05, 1.1); if (ABY.a('baton')) { var b = ABY.objet('baton', { mat: { bois: ABY.mat('or') } }); b.scale.setScalar(2.1); b.position.set(x + 1.9, Y + 3.4, z + .35); o.parent.add(b); }
        [[-1.6, 1.6], [1.6, 1.6], [-1.6, -1.6], [1.6, -1.6]].forEach(function (p) { feux.push([x + p[0], Y + 2.25, z + p[1], .5, .75]); }); ABY.lumiere(x, Y + 4.4, z + 2.6, { force: 34, rayon: 15, feu: true });
      },
      colonneEntree: function (x, y, z, h) { gros(); P('colonne', x, y, z, 0, 1, h / 6.4, 1); petit(90); [-1, 1].forEach(function (b) { P('lanterne_murale', x, y + h * .5, z + b * .5, b > 0 ? 0 : PI, .9); }); ABY.lumiere(x, y + 4, z, { force: 22, rayon: 13 }); gros(); },
      rues: function () { fanions.push([-19.5, Y + 6.6, -61, -8, Y + 8.4, -40], [19.5, Y + 6.6, -61, 8, Y + 8.4, -40], [-31.8, Y + 6, -48.6, -25, Y + 6.8, -40.2], [31.8, Y + 6, -48.6, 25, Y + 6.8, -40.2], [-36.4, Y + 6.3, -58, -28.2, Y + 6.8, -61], [36.4, Y + 6.3, -58, 28.2, Y + 6.8, -61], [-36.4, Y + 6.3, -100, -28.2, Y + 6.8, -96], [36.4, Y + 6.3, -100, 28.2, Y + 6.8, -96], [-34, Y + 6.2, -19, -34, Y + 6.6, -29]); },
      /* galeries */
      pilier: function (x, z) { gal.portee(75).ombre(false).poser('pilier_galerie', x, 0, z); },
      torche: function (x, z) { var n = Math.abs(x) > 38 ? [x > 0 ? -PI / 2 : PI / 2, x > 0 ? 39.42 : -39.42, z] : z > -45 && z < -38 ? [PI, x, -38.58] : z < -96 ? [0, x, -103.42] : Math.abs(x) > 12 ? [x > 0 ? -PI / 2 : PI / 2, x > 0 ? 13.42 : -13.42, z] : z > -78 ? [PI, x, -70.58] : [0, x, -85.42]; if (Math.abs(z + 22.9) < .3) n = [PI, x, -22.58]; if (Math.abs(x) < .1) n[1] = 5.4; var a = n[0], fx = n[1] + Math.sin(a) * .34, fz = n[2] + Math.cos(a) * .34; gal.portee(60).ombre(false).poser('torche', n[1], 2.9, n[2], a); feuxG.push([fx, 3.42, fz, .62, .95]); ABY.lumiere(fx + Math.sin(a) * .5, 4.0, fz + Math.cos(a) * .5, { force: 44, rayon: 17, abri: true, feu: true }); },
      arcs: function () {
        gal.portee(70).ombre(false); var x, z; for (x = -33; x <= 33; x += 6) if (Math.abs(x) > 5) { gal.poser('arc_galerie', x, 0, -42, PI / 2, .93, .92, 1.1); if (!(x > -1 && x < 10)) gal.poser('arc_galerie', x, 0, -100, PI / 2, .93, .92, 1.1); }
        for (z = -93; z <= -48; z += 6) { if (z !== -57 && !(z > -90 && z < -83)) gal.poser('arc_galerie', -36, 0, z, 0, .93, .92, 1.1); if (z !== -57 && !(z > -90 && z < -73)) gal.poser('arc_galerie', 36, 0, z, 0, .93, .92, 1.1); }
        [-49, -55, -61, -67, -89, -94].forEach(function (z) { gal.poser('arc_galerie', 0, 0, z, 0, .93, .92, 1.1); }); for (x = -36; x <= 36; x += 6) if (!(x > 27 && x < 39) && !(x > -39 && x < -27)) gal.poser('arc_galerie', x, 0, -26, PI / 2, .93, .92, 1.1);
        // fresques sculptées des Veilleurs
        [[-24, -45.4, 0], [-12, -45.4, 0], [12, -45.4, 0], [24, -45.4, 0], [-24, -96.6, PI], [-12, -96.6, PI], [12, -96.6, PI], [24, -96.6, PI], [-8.5, -70.6, PI], [8.5, -70.6, PI], [-8.5, -85.4, 0], [8.5, -85.4, 0], [-13.4, -74, PI / 2], [-13.4, -82, PI / 2], [13.4, -74, -PI / 2], [13.4, -82, -PI / 2], [-32.6, -70, -PI / 2], [-32.6, -76, -PI / 2], [32.6, -67, PI / 2], [22, -63.4, 0], [22, -52.6, PI]].forEach(function (p) { gal.portee(50).poser('bas_relief', p[0], 1.15, p[1], p[2], 1.1, 1.15, 1.2); });
      },
      puits: function () { gal.portee(70).poser('puits', 0, 0, -78); eauG.push([0, .98, -78, 4.4]); jetsG.push([0, 4.35, -78, 1.15, 2.4, 3.3, 12]); ABY.lumiere(0, 5.2, -78, { force: 70, rayon: 24, abri: true, couleur: 0x4cc4ff }); },
      cristal: function (x, z) { gal.portee(60).poser('cristaux', x, 0, z, r() * 6, 1 + r() * .35); ABY.lumiere(x, 1.8, z, { force: 26, rayon: 11, abri: true, couleur: 0x4cc4ff }); },
      sousSol: {
        poser: function (nom, x, y, z, ry, sx, sy, sz) { gal.portee(60).ombre(false).poser(nom, x, y, z, ry, sx, sy, sz); },
        eau: function (x, y, z, w, d) { eauG.push([x, y, z, w, d]); }
      },
      finir: function (parent, sousSol, bannieres) {
        corps.finir(parent); gal.finir(sousSol); ABY.flammes(parent, feux); ABY.flammes(sousSol, feuxG); flore.finir(parent, { ombre: false });
        ['#9c2f28', '#27407e', '#2f6b62'].forEach(function (c, i) { if (tapis[i].length) nappes(parent, tapis[i], ABY.tapis(c, i + 3)); });
        if (fanions.length) ABY.guirlandes(parent, fanions); if (jets.length) ABY.jets(parent, jets); if (jetsG.length) ABY.jets(sousSol, jetsG);
        [[eaux, parent], [eauG, sousSol]].forEach(function (e) { e[0].forEach(function (q) { var g = q[4] ? new T.PlaneGeometry(q[3], q[4]) : new T.CircleGeometry(q[3], 40); g.rotateX(-PI / 2); var m = new T.Mesh(g, o.eau); m.position.set(q[0], q[1], q[2]); m.receiveShadow = true; e[1].add(m); }); });
        var mb = { b: ABY.banniere('#27407e'), r: ABY.banniere('#8f2a26') }; ban.forEach(function (b) { var m = new T.Mesh(new T.PlaneGeometry(b[4], b[5]), mb[b[6]]); m.position.set(b[0], b[1], b[2]); m.rotation.y = b[3]; m.receiveShadow = true; parent.add(m); });
      }
    }, eauG = [], jetsG = [];
    return K;
  };
  ABY.nuitJets = function (n) { if (matJ) matJ.uniforms.uN.value = n; };
})();
