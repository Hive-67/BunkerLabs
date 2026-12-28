/* ABYDARA · les personnages : pièces modélisées dans Blender, montées sur un squelette, animées en temps réel.
   Le jeu continue de piloter les mêmes poignées qu'avant (armL.rotation, legR.rotation, head.rotation…) ;
   ici on les traduit en vrais mouvements : pieds posés au sol, genoux, coudes, bassin, colonne, regard, cape. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2;
  var AN = 32 * PI / 180, LB = .62, LA = .56, CU = .86, TI = .89, H0 = 1.92;
  function lis(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function mel(a, b, t) { return a + (b - a) * t; }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* ---------- squelette : [parent, x, y, z] au repos ---------- */
  function br(s, l) { return [s * (.43 + sin(AN) * l), 2.885 - cos(AN) * l, -.02]; }
  var OS = [[-1, 0, H0, 0], [0, 0, 2.2, 0], [1, 0, 2.52, 0], [2, 0, 3.04, -.03], [3, 0, 3.18, -.02]];
  [-1, 1].forEach(function (s) { var b = OS.length; OS.push([2].concat(br(s, 0)), [b].concat(br(s, LB)), [b + 1].concat(br(s, LB + LA))); });
  [-1, 1].forEach(function (s) { var b = OS.length; OS.push([0, s * .21, H0, 0], [b, s * .21, H0 - CU, 0], [b + 1, s * .21, H0 - CU - TI, 0]); });
  var REPOS = OS.map(function (o) { return o[0] < 0 ? new T.Vector3(o[1], o[2], o[3]) : new T.Vector3(o[1] - OS[o[0]][1], o[2] - OS[o[0]][2], o[3] - OS[o[0]][3]); });
  var INV = OS.map(function (o) { return new T.Matrix4().makeTranslation(-o[1], -o[2], -o[3]); });
  var IDENT = new T.Matrix4();

  /* ---------- quels os suit chaque point ---------- */
  function poids(zone, x, y, z) {
    var s = x < 0 ? 0 : 1, B = 5 + s * 3, J = 11 + s * 3, a, b, c, d, w = [];
    if (zone === 'tronc') {
      a = lis(1.86, 2.16, y); b = lis(2.24, 2.52, y); c = lis(2.98, 3.09, y); d = lis(.30, .50, Math.abs(x)) * lis(2.55, 2.75, y) * .45;
      w = [[0, 1 - a], [1, a * (1 - b)], [2, a * b * (1 - c) * (1 - d)], [3, a * b * c], [B, a * b * (1 - c) * d]];
    } else if (zone === 'bras') {
      var g = (Math.abs(x) - .43) * sin(AN) + (2.885 - y) * cos(AN); a = lis(.06, -.12, g) * .6; b = lis(LB - .13, LB + .13, g); c = lis(1.13, 1.24, g);
      w = [[2, a], [B, (1 - a) * (1 - b)], [B + 1, (1 - a) * b * (1 - c)], [B + 2, (1 - a) * b * c]];
    } else if (zone === 'epaule') w = [[2, .42], [B, .58]];
    else if (zone === 'jambe') { a = lis(1.76, 2.02, y) * .85; b = lis(1.18, .94, y); c = lis(.24, .12, y); w = [[0, a], [J, (1 - a) * (1 - b)], [J + 1, (1 - a) * b * (1 - c)], [J + 2, (1 - a) * b * c]]; }
    else if (zone === 'tete') { a = lis(2.90, 3.02, y); b = lis(3.05, 3.20, y); d = lis(.17, .22, Math.hypot(x, z)) * lis(2.95, 3.06, y); b = Math.max(b, d * .85); w = [[2, 1 - a], [3, a * (1 - b)], [4, a * b]]; }
    else { a = .10 + .90 * lis(1.35, 2.0, y); d = lis(-.22, .22, x); c = lis(1.12, .40, y) * .42 * lis(.35, .8, Math.abs(d - .5) * 2); var q = (1 - a); w = [[0, a], [11, q * (1 - d) * (d < .5 ? 1 - c : 1)], [14, q * d * (d >= .5 ? 1 - c : 1)], [d < .5 ? 12 : 15, q * (d < .5 ? 1 - d : d) * c]]; }
    w = w.filter(function (e) { return e[1] > .004; }).sort(function (m, n) { return n[1] - m[1]; }).slice(0, 4); var t = w.reduce(function (m, e) { return m + e[1]; }, 0); w.forEach(function (e) { e[1] /= t; }); while (w.length < 4) w.push([0, 0]); return w;
  }

  /* ---------- matières : cinq familles, la couleur est dans les sommets ---------- */
  var FAM = { c1: 'T', c2: 'T', c3: 'T', c4: 'T', cuir: 'T', arm1: 'M', arm2: 'M', or_: 'M', peau: 'P', poil: 'H', khol: 'K', iris: 'K', pupille: 'K', blanc: 'K', levres: 'K', lueur: 'L' };
  var FIXE = { cuir: 0x5c3a22, or_: 0xf0b63c, khol: 0x0d0a0a, iris: 0x4a2c12, pupille: 0x050303, blanc: 0xeee6da, lueur: 0xffffff };
  var TEINT = [0x7a4c2c, 0x94623c, 0xa8744a, 0xbd8659, 0xcd9a6c, 0x85552f], CHEV = [0x120b07, 0x1c110a, 0x2c1b10, 0x3c2817, 0x8c867e];
  var mats = null;
  function matieres() {
    if (mats) return mats;
    mats = { T: ABY.matiere('tissu', { rep: [4.5, 4.5], relief: .5, vertexColors: true, side: T.DoubleSide, env: .8 }), M: ABY.matiere('metal', { sanscouleur: true, rep: [1.6, 1.6], metal: 1, rug: .72, relief: .35, env: 1.25, vertexColors: true, side: T.DoubleSide }),
      H: new T.MeshStandardMaterial({ roughness: .62, vertexColors: true, side: T.DoubleSide, envMapIntensity: .7 }),
      P: new T.MeshStandardMaterial({ roughness: .52, vertexColors: true, envMapIntensity: .75 }), K: new T.MeshStandardMaterial({ roughness: .34, vertexColors: true, side: T.DoubleSide, envMapIntensity: .9 }),
      Lc: new T.MeshStandardMaterial({ color: 0x9feaff, emissive: 0x22b8ee, emissiveIntensity: 2.2, roughness: .25 }), Lr: new T.MeshStandardMaterial({ color: 0xff5544, emissive: 0xff2211, emissiveIntensity: 2.6, roughness: .25 }) };
    mats.H.onBeforeCompile = function (s) { // mèches : de fines stries claires et sombres dans le sens de la coiffure
      s.vertexShader = 'varying vec2 vMe;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMe = uv;'); s.fragmentShader = 'varying vec2 vMe;\nfloat hm(float x) { return fract(sin(x * 127.1) * 43758.5); }\nfloat nm(float x) { float i = floor(x); return mix(hm(i), hm(i + 1.), smoothstep(0., 1., fract(x))); }\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float me = nm(vMe.x * 150. + nm(vMe.y * 9.) * 1.5) * .6 + nm(vMe.x * 420.) * .4; diffuseColor.rgb *= .55 + me * 1.1;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= .75 + .6 * (1. - me);');
    }; mats.H.defines = { USE_UV: '' }; mats.H.customProgramCacheKey = function () { return 'cheveux'; };
    mats.P.onBeforeCompile = function (s) { // la peau laisse passer un peu de lumière chaude sur les bords
      ABY.brancher(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float re = 1. - max(dot(normal, normalize(vViewPosition)), 0.); totalEmissiveRadiance += diffuseColor.rgb * vec3(.9, .28, .12) * pow(re, 3.) * .22; }');
    }; mats.P.customProgramCacheKey = function () { return 'peau'; };
    return mats;
  }

  /* ---------- habillage : on fond les pièces par famille ; les tenues identiques partagent leurs mailles ---------- */
  var tenues = {}, legers = {}, col = new T.Color();
  function habiller(liste, coul, source) {
    var par = {};
    liste.forEach(function (nom) {
      var zone = nom.split('__')[1]; (source[nom] || []).forEach(function (p) { var m = p.mat.replace(/\.\d+$/, ''); (par[FAM[m] || 'T'] = par[FAM[m] || 'T'] || []).push({ g: p.geo, m: m, z: zone }); });
    });
    var out = {};
    Object.keys(par).forEach(function (f) {
      var n = 0, ni = 0; par[f].forEach(function (p) { n += p.g.attributes.position.count; ni += p.g.index.count; });
      var P = new Float32Array(n * 3), N = new Int8Array(n * 4), U = new Float32Array(n * 2), C = new Uint16Array(n * 4), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4), X = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), o = 0, oi = 0;
      par[f].forEach(function (p) {
        var a = p.g.attributes, k = a.position.count, ix = p.g.index.array, i, j; col.set(coul[p.m] != null ? coul[p.m] : FIXE[p.m] != null ? FIXE[p.m] : 0x9a6a5a);
        if (!p.g.poids) { p.g.poids = []; for (i = 0; i < k; i++) p.g.poids.push(poids(p.z, a.position.getX(i), a.position.getY(i), a.position.getZ(i))); }
        for (i = 0; i < k; i++) {
          var v = o + i, w = p.g.poids[i], r = 255; P[v * 3] = a.position.getX(i); P[v * 3 + 1] = a.position.getY(i); P[v * 3 + 2] = a.position.getZ(i); N[v * 4] = a.normal.getX(i) * 127; N[v * 4 + 1] = a.normal.getY(i) * 127; N[v * 4 + 2] = a.normal.getZ(i) * 127; if (a.uv) { U[v * 2] = a.uv.getX(i); U[v * 2 + 1] = a.uv.getY(i); }
          var cr = 1, cg = 1, cb = 1; if (a.color) { cr = a.color.getX(i); cg = a.color.getY(i); cb = a.color.getZ(i); }
          C[v * 4] = Math.min(1, col.r * cr) * 65535; C[v * 4 + 1] = Math.min(1, col.g * cg) * 65535; C[v * 4 + 2] = Math.min(1, col.b * cb) * 65535; C[v * 4 + 3] = 65535;
          for (j = 0; j < 4; j++) { I[v * 4 + j] = w[j][0]; if (j) { W[v * 4 + j] = Math.round(w[j][1] * 255); r -= W[v * 4 + j]; } } W[v * 4] = r;
        }
        for (i = 0; i < ix.length; i++) X[oi + i] = ix[i] + o; o += k; oi += ix.length;
      });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.setIndex(new T.BufferAttribute(X, 1));
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 1.9, 0), 2.6); out[f] = g;
    });
    return out;
  }
  ABY.preparerPersos = function (mobile) { // range à part les versions légères (même noms, famille « leger »)
    ABY.persosPrets = !!(ABY.pieces && ABY.pieces.robe__tronc && ABY.legers && ABY.legers.robe__tronc); ABY.persosMobile = mobile; return ABY.persosPrets;
  };

  var persos = ABY.persos = [];
  function Poignee(y, x) { var g = new T.Group(); g.matrixAutoUpdate = false; g.position.set(x || 0, y || 0, 0); g.rotation.order = 'YXZ'; return g; }

  /* o : color, color2, cape, armor, helmet, hood, crown, robe, weapon, backBlade, legColor, scale, seed, hat, hairStyle, fem, vieux, reine, gemRed */
  ABY.perso = function (o, opt) {
    o = o || {}; opt = opt || {}; matieres(); var g = new T.Group(), p = { group: g, enfant: !!o.enfant, blinkPhase: Math.random() * TAU, breathPhase: Math.random() * TAU }, sd = Math.abs(Math.floor(o.seed != null ? o.seed : Math.random() * 97));
    var fem = o.fem != null ? o.fem : o.hat === 'veil', vieux = !!o.vieux && !fem, tete = fem ? 'tete_f' : vieux ? 'tete_v' : 'tete_h', L = [], arm = o.armor;
    L = arm ? ['armure__jupe', 'armure__tronc', 'armure__bras', 'epaulieres__epaule', 'mains__bras', 'jambes__jambe', 'bottes__jambe'] : ['robe__jupe', 'robe__tronc', 'robe__bras', 'mains__bras', 'mollets__jambe', 'sandales__jambe'];
    L.push(tete + '__tete', tete + '_traits__tete');
    if (o.helmet) L.push('casque__tete'); else if (o.hood) L.push('capuche__tete');
    else if (o.crown && (o.reine || fem)) L.push('cheveux_1__tete', 'diademe__tete'); else if (o.crown) L.push('nemes__tete', 'barbe__tete');
    else if (o.hat === 'cap') L.push('cheveux_0__tete', 'calotte__tete'); else if (o.hat === 'veil') L.push('cheveux_0__tete', 'voile__tete'); else if (o.hat === 'nu') L.push(fem ? (sd % 2 ? 'cheveux_1__tete' : 'cheveux_2__tete') : 'cheveux_0__tete'); else L.push(fem ? 'cheveux_1__tete' : 'cheveux_0__tete', fem && sd % 3 ? 'diademe__tete' : 'turban__tete');
    if (!fem && !o.helmet && !o.hood && !o.crown && !o.enfant && (vieux || sd % 5 < 2)) L.push('barbe__tete');
    var peau = TEINT[sd % TEINT.length], poil = vieux ? 0xb9b3a8 : CHEV[(sd * 7) % 4], sombre = function (c, k) { return col.set(c).multiplyScalar(k).getHex(); };
    var coul = { c1: o.color || 0x6e5232, c2: o.color2 || 0xe8dcc0, c3: o.cape || (arm && o.hood ? 0x2a2030 : 0x2a3a6e), c4: o.legColor || 0x4a3a2c, arm1: arm && o.hood ? sombre(o.color || 0x8a5a2b, 1.6) : new T.Color(o.color || 0x9a6a30).multiplyScalar(1.35).lerp(col.set(0xc79a62), .55).getHex(), arm2: o.color2 || 0xf2c14e, peau: peau, poil: poil, levres: fem ? 0x9a4038 : sombre(peau, .72) };
    var cle = L.join() + JSON.stringify(coul), t = tenues[cle]; if (!t) { t = tenues[cle] = { fin: null, leger: habiller(L, coul, ABY.legers) }; }
    p.affiner = function () { if (!t.fin) t.fin = ABY.persosMobile ? t.leger : habiller(L, coul, ABY.pieces); return t.fin; }; // la version détaillée se fabrique à la première approche
    var os = OS.map(function (q, i) { var b = new T.Bone(); b.position.copy(REPOS[i]); b.matrixAutoUpdate = false; b.updateMatrix(); return b; }); OS.forEach(function (q, i) { if (q[0] >= 0) os[q[0]].add(os[i]); }); g.add(os[0]);
    var sk = new T.Skeleton(os, INV), corps = [];
    Object.keys(t.leger).forEach(function (f) { var m = new T.SkinnedMesh(t.leger[f], f === 'L' ? (o.gemRed ? mats.Lr : mats.Lc) : mats[f]); m.bind(sk, IDENT); m.boundingSphere = new T.Sphere(new T.Vector3(0, 1.9, 0), 2.6); m.castShadow = f !== 'L' && f !== 'K'; m.receiveShadow = true; m.userData = { f: f, leger: t.leger[f], ombre: m.castShadow }; g.add(m); corps.push(m); });
    if (!o.helmet && !o.hood) { var cc = 'clin' + peau; tenues[cc] = tenues[cc] || habiller(['clin__tete'], coul, ABY.legers); var cl = p.clin = new T.SkinnedMesh(tenues[cc].P, mats.P); cl.bind(sk, IDENT); cl.boundingSphere = new T.Sphere(new T.Vector3(0, 1.9, 0), 2.6); cl.visible = false; g.add(cl); }
    // poignées pilotées par le jeu ; tout ce qu'il y accroche suit la main ou la tête
    p.armL = Poignee(2.72, -.74); p.armR = Poignee(2.72, .74); p.legL = new T.Object3D(); p.legR = new T.Object3D(); p.head = Poignee(3.2); g.add(p.armL, p.armR, p.head); p.armL.rotation.z = .13; p.armR.rotation.z = -.13;
    p.torso = new T.Object3D(); p.chest = new T.Object3D(); if (!arm) p.skirt = new T.Object3D();
    if (o.weapon) {
      var w = new T.Group(); w.position.set(0, -1.2, .05); w.rotation.x = .35; p.arme = o.weapon;
      if (o.weapon === 'lance') { w.add(ABY.objet('lance_hampe')); var tip = ABY.objet('lance_pointe').children[0]; tip.position.y = 3.05; w.add(tip); p.weaponTip = tip; var orb = ABY.objet('orbe', { mat: { lueur_cyan: o.gemRed ? mats.Lr : mats.Lc } }); orb.position.set(0, 2.52, 0); w.add(orb); }
      else if (o.weapon === 'staff') { w.add(ABY.objet('baton')); var cr = ABY.objet('baton_cristal', { mat: { lueur_cyan: o.gemRed ? mats.Lr : mats.Lc } }).children[0]; cr.position.y = 2.78; w.add(cr); p.weaponTip = cr; }
      else w.add(ABY.objet('khopesh', { mat: { acier: ABY.acier() } }));
      p.armR.add(w); p.weapon = w;
    }
    if (o.backBlade) { var bb = ABY.objet('khopesh', { mat: { acier: ABY.acier() } }), dos = p.dos = Poignee(0); bb.children.forEach(function (m) { if (m.material === ABY.acier()) p.backBladeMesh = m; }); bb.position.set(-.34, 3.15, -.36); bb.rotation.set(.10, PI / 2, 0); bb.rotation.order = 'ZYX'; bb.rotation.set(0, .2, 2.55); dos.add(bb); g.add(dos); }
    if (o.cape) { p.cape = new Cape(p, o.cape, arm); g.add(p.cape.mesh); }
    if (o.scale) g.scale.setScalar(o.scale);
    p.os = os; p.corps = corps; p.sk = sk; p.robe = !arm; p.M = OS.map(function () { return new T.Matrix4(); }); p.q = OS.map(function () { return new T.Quaternion(); });
    p.e = { c: Math.random(), v: 0, x: null, z: null, w: 0, run: 0, yaw: 0, tour: 0, dx: 0, dz: 1, sG: 0, sD: 0, pG: 0, pD: 0, f: 0, penche: 0, roulis: 0, boule: 0, tx: 0, ty: 0, dG: true, dD: true, bas: 0, tenue: 0, n: persos.length, loin: null };
    p.r = { lx: 0, rx: 0, lz: .13, rz: -.13, jl: 0, jr: 0 }; p.amp = 0; persos.push(p); poser(p, .016, 0, 0); return p;
  };
  var acier = null; ABY.acier = function () { return acier || (acier = ABY.matiere('metal', { sanscouleur: true, couleur: 0xc9d2de, metal: 1, rug: .5, relief: .25, env: 1.3 })); };

  /* ce que le jeu appelait animateHumanoid : on note l'intention, la pose se calcule juste avant l'image */
  ABY.animer = function (p, phase, amp, t) {
    p.amp = amp; p.r.jl = p.r.jr = 0; p.legL.rotation.set(0, 0, 0); p.legR.rotation.set(0, 0, 0);
    if (!p.attacking && !p.gesturing) { p.armL.rotation.x = 0; p.armR.rotation.x = 0; p.armL.rotation.y = 0; p.armL.rotation.z = .13; p.armR.rotation.z = -.13; }
    if (!p.lookTarget) { p.head.rotation.y = sin(t * .55 + p.breathPhase * 2) * (amp > .05 ? .10 : .42) + sin(t * .23 + p.blinkPhase) * .15; p.head.rotation.x = sin(t * .9 + p.breathPhase) * .06; }
  };

  /* ---------- la démarche ---------- */
  var qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), ea = new T.Euler(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), un = new T.Vector3(1, 1, 1), ma = new T.Matrix4(), AX = new T.Vector3(1, 0, 0), AZ = new T.Vector3(0, 0, 1), px = new T.Vector3(), py = new T.Vector3(), pz = new T.Vector3(), HA = new T.Vector3(), AN_ = new T.Vector3(), KN = new T.Vector3(), W = new T.Vector3();
  function cycle(v) { return v < 9 ? 1.15 + .62 * v : 6.73 + .30 * (v - 9); }
  function appui(v) { return mel(.63, .36, lis(3.2, 8.5, v)) - .08 * lis(9, 16, v); }
  function pied(u, S, du, run, out) { // u : position dans le cycle ; rend z (avant), y (cheville), pas (angle), sol (posé)
    if (u < du) { var q = u / du; out.z = S * (.5 - q); out.a = -.30 * (1 - lis(0, .16, q)) * (1 - run * .7) + mel(.62, .85, run) * lis(.58, 1, q); out.sol = 1; }
    else { var s = (u - du) / (1 - du), m = -S * (1 - du) / du, s2 = s * s, s3 = s2 * s, h = S * .5; out.z = (2 * s3 - 3 * s2 + 1) * -h + (s3 - 2 * s2 + s) * m + (-2 * s3 + 3 * s2) * h + (s3 - s2) * m; out.a = mel(mel(.62, .85, run), -.30 * (1 - run * .7), lis(.12, .85, s)) + run * .75 * sin(PI * s) * (1 - s); out.sol = 0; }
    out.y = .17 + .27 * Math.max(0, sin(out.a)) + .05 * Math.max(0, -sin(out.a)); if (!out.sol) out.y += (.13 + run * .52 * Math.pow(1 - s * .45, 2) * 1.35) * sin(PI * Math.pow(s, .85));
    return out;
  }
  var PG = {}, PD = {}, grandeTete = new T.Vector3(1.2, 1.2, 1.2);
  function ecart(h) { return h < -.95 || h > .95 ? 0 : borne(h, -.6, .6); } // au bord d'une marche haute, le pied reste à niveau
  function regle(b, i, k, p) { p.q[i].slerp(b, k); }
  function comp(p, i, pos) { var b = p.os[i]; b.matrix.compose(pos || REPOS[i], p.q[i], i === 4 && p.enfant ? grandeTete : un); b.matrixWorldNeedsUpdate = true; var pa = OS[i][0]; if (pa < 0) p.M[i].copy(b.matrix); else p.M[i].multiplyMatrices(p.M[pa], b.matrix); }
  function jambe(p, base, s, z, y, x, a, k) { // cinématique inverse à deux os, dans le repère du personnage
    HA.copy(REPOS[base]).applyMatrix4(p.M[0]); AN_.set(x, y, z); va.subVectors(AN_, HA); var d = va.length(), mx = (CU + TI) * .996; if (d > mx) { va.multiplyScalar(mx / d); AN_.addVectors(HA, va); d = mx; } if (d < .45) { va.setLength(.45); AN_.addVectors(HA, va); d = .45; }
    va.normalize(); px.set(1, s * -.10, s * .16).normalize(); pz.crossVectors(px, va).negate().normalize(); if (pz.z < 0 && Math.abs(va.z) < .8) pz.negate();
    var c = borne((CU * CU + d * d - TI * TI) / (2 * CU * d), -1, 1), h = Math.sqrt(1 - c * c) * CU; KN.copy(HA).addScaledVector(va, c * CU).addScaledVector(pz, h);
    os2(p, base, HA, KN, pz); os2(p, base + 1, KN, AN_, pz); qa.setFromRotationMatrix(p.M[base + 1]).invert(); qb.setFromAxisAngle(AX, a); p.q[base + 2].copy(qa.multiply(qb)); comp(p, base + 2);
  }
  function os2(p, i, A, B, av) { py.subVectors(A, B).normalize(); px.crossVectors(py, av).normalize(); vb.crossVectors(px, py); ma.makeBasis(px, py, vb); qb.setFromRotationMatrix(ma); qa.setFromRotationMatrix(p.M[OS[i][0]]).invert(); p.q[i].copy(qa.multiply(qb)); comp(p, i); }

  function bras(p, i, s, ctrl, rx0, rz0, swing, flexAuto, k, dt) {
    var e = p.e, x = ctrl.rotation.x, y = ctrl.rotation.y, z = ctrl.rotation.z, com = Math.abs(x - rx0) > 1e-5 || Math.abs(z - rz0) > 1e-5 || Math.abs(y) > 1e-3 || (p.attacking && s > 0), fl, lev, az = Math.abs(z);
    if (com) { fl = p.attacking && s > 0 ? .30 + .95 * lis(-1.9, -2.7, x) : .30 + .75 * Math.exp(-Math.pow((x + .9) / .5, 2)) + .5 * lis(-2, -2.7, x) + .8 * lis(1.7, 2.5, az); if (az < .35) z = s * .16; else z = -z * (s > 0 ? 1 : 1); x += fl * .40; }
    else { x = swing; z = s * (.10 + .05 * e.run + (p.robe ? .05 : .09)); fl = p.arme === 'sword' && s > 0 ? .55 : flexAuto; }
    var kk = 1 - Math.exp(-dt * (p.attacking ? 38 : com ? 16 : 24));
    ea.set(x, y, z, 'YXZ'); qb.setFromEuler(ea); qc.setFromAxisAngle(AZ, -s * AN); qb.multiply(qc); regle(qb, i, k < 1 ? kk : 1, p); comp(p, i);
    qa.setFromAxisAngle(AZ, s * AN); lev = com ? lis(1.3, 2.1, az) : 0; qb.setFromAxisAngle(AX, -fl * (1 - lev)); qa.multiply(qb); if (lev) { qb.setFromAxisAngle(AZ, s * fl * lev * 1.15); qa.multiply(qb); } qb.setFromAxisAngle(AZ, -s * AN); qa.multiply(qb); regle(qa, i + 1, k < 1 ? kk : 1, p); comp(p, i + 1);
    ea.set(com ? 0 : -.08, 0, s * .06, 'XYZ'); qb.setFromEuler(ea); regle(qb, i + 2, kk, p); comp(p, i + 2);
    // l'accroche garde l'orientation d'avant (armes, bouclier, jarre), mais posée dans la vraie main
    var ten = s > 0 ? 'tenue' : 'tenueG', but = com ? 0 : 1; e[ten] = mel(e[ten] || 0, but, 1 - Math.exp(-dt * 14)); ea.set(mel(ctrl.rotation.x, p.weapon && s > 0 ? (p.arme === 'sword' ? 1.55 : -.27) + e.run * .30 + swing * .25 : 0, e[ten]), mel(ctrl.rotation.y, 0, e[ten]), mel(ctrl.rotation.z, 0, e[ten]), 'YXZ'); qb.setFromEuler(ea);
    if (!com || !(p.attacking)) { ctrl.userData.q = ctrl.userData.q || qb.clone(); ctrl.userData.q.slerp(qb, kk); } else { ctrl.userData.q = ctrl.userData.q || qb.clone(); ctrl.userData.q.copy(qb); }
    qa.setFromRotationMatrix(p.M[2]).multiply(ctrl.userData.q); va.set(s * .05, -.10, 0).applyMatrix4(p.M[i + 2]); vb.set(0, 1.24, 0).applyQuaternion(qa); ctrl.matrix.compose(va.add(vb), qa, un); ctrl.matrixWorldNeedsUpdate = true;
  }

  function poser(p, dt, t, dist) {
    var g = p.group, e = p.e, sc = g.scale.y || 1, X = g.position.x, Z = g.position.z, yaw = g.rotation.y, k = 1 - Math.exp(-dt * 12);
    if (e.x === null || dt <= 0) { e.x = X; e.z = Z; e.yaw = yaw; }
    var dx = X - e.x, dz = Z - e.z, d = Math.hypot(dx, dz); if (d > 3) { dx = dz = d = 0; } e.x = X; e.z = Z; var vi = Math.min(24, d / Math.max(dt, .004)) / sc; e.v = mel(e.v, vi, 1 - Math.exp(-dt * 14)); if (e.v < .02) e.v = 0;
    var dy = yaw - e.yaw; dy = Math.atan2(sin(dy), cos(dy)); e.yaw = yaw; e.tour = mel(e.tour, borne(dy / Math.max(dt, .004), -8, 8), k);
    var cy = cos(yaw), sy = sin(yaw); if (d > 1e-4) { var lx = (dx * cy - dz * sy) / d, lz = (dx * sy + dz * cy) / d; e.dx = mel(e.dx, lx, k); e.dz = mel(e.dz, lz, k); }
    var fige = p.fige, v = e.v, vv = Math.max(v, Math.min(2.4, Math.abs(e.tour) * .42)); e.w = mel(e.w, lis(.12, .9, vv), k); e.run = mel(e.run, lis(4.2, 8.6, v), k); var run = e.run, w = e.w;
    // roulade, escalade, saut : le corps entier est mené par le jeu
    var brut = p.brut, rx = g.rotation.x, rz = g.rotation.z; e.boule = mel(e.boule, brut ? 1 : 0, 1 - Math.exp(-dt * 18));
    if (p.joueur && !brut) { e.penche = rx; e.roulis = rz; g.rotation.x = 0; g.rotation.z = 0; } else if (!p.joueur && Math.abs(rx) < .5) { if (dist < 38) { e.penche = rx; g.rotation.x = 0; } else e.penche = 0; } else { e.penche = mel(e.penche, 0, k); e.roulis = mel(e.roulis, 0, k); }
    var cL = p.legL.rotation.x !== p.r.jl, cR = p.legR.rotation.x !== p.r.jr, libre = (cL || cR) && (p.joueur || brut); e.f = mel(e.f, libre || p.enlair ? 1 : 0, 1 - Math.exp(-dt * 16)); if (p.enlair) { p.legL.rotation.x = p.legL.rotation.x || .2; }
    // cycle des pas
    var D = cycle(vv), du = appui(vv), av = e.c; if (vv > .05) e.c = (e.c + vv * dt / D) % 1; var c = e.c, S = Math.min(D * du, 2.35);
    pied(c, S, du, run, PG); pied((c + .5) % 1, S, du, run, PD); var mi = TAU * 2 * (c - du * .5), pas = TAU * (c - du * .5), souffle = sin(t * 1.7 + p.breathPhase), rep = 1 - w, hanche = sin(t * .43 + p.breathPhase) * rep;
    // sol sous chaque pied
    var gG = 0, gD = 0; if (ABY.sol && dist < 34 && !brut && e.f < .5) { var ex = .22, zG = PG.z * w * sc, zD = PD.z * w * sc; gG = ecart(ABY.sol(X - ex * sc * cy + zG * sy, Z + ex * sc * sy + zG * cy, g.position.y) - g.position.y) / sc; gD = ecart(ABY.sol(X + ex * sc * cy + zD * sy, Z - ex * sc * sy + zD * cy, g.position.y) - g.position.y) / sc; if (Math.abs(gG) < .012) gG = 0; if (Math.abs(gD) < .012) gD = 0; }
    var ks = 1 - Math.exp(-dt * 16); e.sG = mel(e.sG, gG, ks); e.sD = mel(e.sD, gD, ks); e.bas = mel(e.bas, Math.min(e.sG, e.sD, 0) * .9 + Math.max(0, Math.min(e.sG, e.sD)) * .9, ks);
    // bassin et colonne
    var bob = mel(.032, -.085, run) * cos(mi) * w, chute = .035 * w + .11 * run + .022 * rep + (p.atterrit || 0) * 2.4 + e.boule * .25, tw = mel(.10, .17, run) * w * cos(TAU * c);
    va.set((-.045 * cos(pas) * w * (1 - run * .5)) + hanche * .045, H0 - chute + bob + e.bas - e.f * .03, -.03 * run); ea.set(e.penche * .55 + .05 * run, tw + e.tour * .02, -.045 * cos(pas) * w + hanche * .03 + e.roulis * .8, 'YXZ'); p.q[0].setFromEuler(ea); comp(p, 0, va);
    var cb = e.boule * .55, pr = e.penche * .35 + .06 * run + cb; ea.set(pr + .012 * souffle, -tw * .9, -hanche * .03 + .03 * cos(pas) * w, 'YXZ'); p.q[1].setFromEuler(ea); comp(p, 1); ea.set(pr * .6 - .020 * souffle + (p.gesturing ? 0 : .015 * rep), -tw * 1.25, -hanche * .02 + .03 * cos(pas) * w, 'YXZ'); p.q[2].setFromEuler(ea); comp(p, 2);
    // tête : le regard passe d'abord par le cou, et reste à l'horizon quand le corps penche
    e.ty = mel(e.ty, borne(p.head.rotation.y, -1.1, 1.1), 1 - Math.exp(-dt * 7)); e.tx = mel(e.tx, borne(p.head.rotation.x, -.7, .7), 1 - Math.exp(-dt * 9)); var red = (e.penche * 1.1 + .10 * run) * (1 - e.boule);
    ea.set(e.tx * .4 - red * .45 + cb * .6, e.ty * .4 + tw * .6, 0, 'YXZ'); p.q[3].setFromEuler(ea); comp(p, 3); ea.set(e.tx * .6 - red * .45 + .02 * sin(mi) * w + cb * .4, e.ty * .6 + tw * .5, -e.roulis * .5 + hanche * .04, 'YXZ'); p.q[4].setFromEuler(ea); comp(p, 4);
    p.head.matrix.copy(p.M[4]).multiply(ma.makeTranslation(0, .02, 0)); p.head.matrixWorldNeedsUpdate = true; if (p.dos) { p.dos.matrix.copy(p.M[2]).multiply(ma.makeTranslation(0, -2.52, 0)); p.dos.matrixWorldNeedsUpdate = true; }
    // jambes
    var fw = e.dz, fs = e.dx, ouv = mel(.225, .145, run), yG = PG.y, yD = PD.y, f = e.f;
    var zG_ = mel(.05 + .02 * hanche, PG.z, w), zD_ = mel(-.07, PD.z, w), aG = PG.a * w, aD = PD.a * w, hG = mel(.17, yG, w) + e.sG, hD = mel(.17, yD, w) + e.sD, xG = -mel(.245, ouv, w) + zG_ * fs * w * .6, xD = mel(.245, ouv, w) + zD_ * fs * w * .6; zG_ *= mel(1, fw, w); zD_ *= mel(1, fw, w); if (fw < 0) { aG *= .3; aD *= .3; }
    if (f > .01) { var fk = function (th, s) { var ka = th < 0 ? Math.min(2.35, -th * 1.45 + .18) : .30 + th * .95; vc.set(s * .21, p.M[0].elements[13] - CU * cos(th) - TI * cos(th + ka), -CU * sin(th) - TI * sin(th + ka)); return (th + ka) * .55 + .25; };
      var a1 = fk(p.legL.rotation.x, -1); xG = mel(xG, vc.x, f); hG = mel(hG, vc.y, f); zG_ = mel(zG_, vc.z, f); aG = mel(aG, a1, f); a1 = fk(p.legR.rotation.x, 1); xD = mel(xD, vc.x, f); hD = mel(hD, vc.y, f); zD_ = mel(zD_, vc.z, f); aD = mel(aD, a1, f); }
    jambe(p, 11, -1, zG_, hG, xG, aG, k); jambe(p, 14, 1, zD_, hD, xD, aD, k);
    // empreintes au moment exact où le talon se pose
    if (ABY.surPas && dist < 40 && v > .8 && f < .3) { [[PG, 'dG', -1], [PD, 'dD', 1]].forEach(function (q) { if (q[0].sol && !e[q[1]]) { var zz = S * .5 * sc; ABY.surPas(p, X + q[2] * ouv * sc * cy + zz * sy, g.position.y, Z - q[2] * ouv * sc * sy + zz * cy, yaw, sc, run); } e[q[1]] = !!q[0].sol; }); }
    // bras : balancier opposé aux jambes, coudes pliés à la course
    var A = mel(.36, .78, run) * w, sw = cos(TAU * c), lance = p.weapon ? .38 : 1, idl = sin(t * 1.35 + p.breathPhase) * .03 * rep, bou = p.bouclier && p.bouclier.visible;
    bras(p, 5, -1, p.armL, p.r.lx, p.r.lz, A * sw * (bou ? .4 : 1) + idl + .04 - run * .1, bou ? 1.15 : mel(.22, 1.45, run) + Math.max(0, -sw) * .35 * w, k, dt);
    bras(p, 8, 1, p.armR, p.r.rx, p.r.rz, -A * sw * lance + (p.weapon ? .12 : .04) - idl - run * .1, p.weapon ? mel(1.0, 1.3, run) : mel(.22, 1.45, run) + Math.max(0, sw) * .35 * w, k, dt);
    if (p.clin) p.clin.visible = dist < 30 && ((t * .28 + p.blinkPhase) % 1) > .968;
  }

  /* ---------- cape : 9 x 13 points reliés par des fils, qui suivent les épaules, le vent et la course ---------- */
  var NX = 9, NY = 13, geoCape = null, matCape = {};
  function Cape(p, coul, arm) {
    var g = new T.PlaneGeometry(1, 1, NX - 1, NY - 1), h = '#' + new T.Color(coul).getHexString(); this.p = p; this.P = new Float32Array(NX * NY * 3); this.O = new Float32Array(NX * NY * 3); this.pret = false; this.w = arm ? .96 : .80; this.l = 2.25; this.mesh = new T.Mesh(g, matCape[h] || (matCape[h] = ABY.banniere(h))); this.mesh.matrixAutoUpdate = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.rotation = new T.Euler(); this.inv = new T.Matrix4();
  }
  Cape.prototype.repos = function (i, j, out) { // forme au repos, dans le repère du buste
    var u = i / (NX - 1) - .5, v = j / (NY - 1), l = mel(this.w, 1.42, v), a = u * mel(1.9, 1.15, v); return out.set(sin(a) * l * .56, 2.98 - .05 * cos(u * PI) * (1 - v) - v * this.l - .03 * Math.abs(u), -(.20 + .10 * cos(a * 1.1) + v * .22) + .05 * cos(u * PI * 6) * v);
  };
  Cape.prototype.maj = function (dt, t, vent, simple) {
    var p = this.p, g = p.group, P = this.P, O = this.O, i, j, n, m = ma; g.updateMatrixWorld(); m.multiplyMatrices(g.matrixWorld, p.M[2]).multiply(cadre); var sc = g.scale.y;
    if (!this.pret || simple) { for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) { n = (j * NX + i) * 3; this.repos(i, j, va); va.z -= (j / (NY - 1)) * (p.e.run * .9 + sin(t * 2.6 + j * .4 + p.breathPhase) * .05); va.applyMatrix4(m); P[n] = O[n] = va.x; P[n + 1] = O[n + 1] = va.y; P[n + 2] = O[n + 2] = va.z; } this.pret = true; }
    else {
      var pas = Math.min(3, Math.max(1, Math.round(dt / .011))), h = dt / pas, rl = this.l / (NY - 1) * sc; W.set(.9, .06, .42).multiplyScalar(vent * 7);
      this.inv.copy(m).invert(); var bas = g.position.y + .06;
      for (var it = 0; it < pas; it++) {
        for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
          n = (j * NX + i) * 3; if (j < 1) { this.repos(i, j, va).applyMatrix4(m); P[n] = O[n] = va.x; P[n + 1] = O[n + 1] = va.y; P[n + 2] = O[n + 2] = va.z; continue; }
          var x = P[n], y = P[n + 1], z = P[n + 2], fr = .986, r = .5 + .5 * sin(t * 3.1 + x * 1.3 + z * .9 + j * .35), rr = sin(t * 7.3 + i * .9 + j * .6) * .25; P[n] += borne((x - O[n]) * fr, -.6, .6) + W.x * (r + rr) * h * h; P[n + 1] += borne((y - O[n + 1]) * fr, -.6, .6) + (-15.5 + W.y * r) * h * h; P[n + 2] += borne((z - O[n + 2]) * fr, -.6, .6) + W.z * (r + rr) * h * h; O[n] = x; O[n + 1] = y; O[n + 2] = z;
        }
        for (var q = 0; q < 3; q++) for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
          n = j * NX + i; if (j) lien(P, n - NX, n, rl, j === 1); if (i) lien(P, n - 1, n, mel(this.w * 1.02, 1.36, j / (NY - 1)) / (NX - 1) * sc, false, j === 0); if (j > 1) lien(P, n - 2 * NX, n, rl * 1.96, j === 2, false, .35);
        }
        for (j = 1; j < NY; j++) for (i = 0; i < NX; i++) { // le tissu ne traverse ni le dos ni le sol
          n = (j * NX + i) * 3; va.set(P[n], P[n + 1], P[n + 2]).applyMatrix4(this.inv); var ax = va.x, dos = -(.27 + Math.max(0, 2.7 - va.y) * (p.robe ? .17 : .10)), rr2 = Math.sqrt(Math.max(0, 1 - Math.min(1, ax * ax / .42))); dos *= .35 + .65 * rr2; if (va.z > dos) { va.z = dos; va.applyMatrix4(m); P[n] = mel(P[n], va.x, .8); P[n + 1] = mel(P[n + 1], va.y, .8); P[n + 2] = mel(P[n + 2], va.z, .8); } if (P[n + 1] < bas) { P[n + 1] = bas; O[n] = mel(O[n], P[n], .5); O[n + 2] = mel(O[n + 2], P[n + 2], .5); }
        }
      }
    }
    var a = this.mesh.geometry.attributes.position; a.array.set(P); a.needsUpdate = true; normales(this.mesh.geometry); this.mesh.matrix.copy(g.matrixWorld).invert(); this.mesh.matrixWorldNeedsUpdate = true;
  };
  var cadre = new T.Matrix4().makeTranslation(0, -2.52, 0);
  function lien(P, a, b, l, fa, fb, k) { a *= 3; b *= 3; var x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-4, e = (d - l) / d * (k || 1); if (fb) return; if (fa) { P[b] -= x * e; P[b + 1] -= y * e; P[b + 2] -= z * e; return; } e *= .5; P[a] += x * e; P[a + 1] += y * e; P[a + 2] += z * e; P[b] -= x * e; P[b + 1] -= y * e; P[b + 2] -= z * e; }
  function normales(g) { var P = g.attributes.position.array, N = g.attributes.normal.array, i, j; for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) { var l = (j * NX + Math.max(0, i - 1)) * 3, r = (j * NX + Math.min(NX - 1, i + 1)) * 3, u = (Math.max(0, j - 1) * NX + i) * 3, d = (Math.min(NY - 1, j + 1) * NX + i) * 3, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), n = (j * NX + i) * 3; N[n] = x * k; N[n + 1] = y * k; N[n + 2] = z * k; } g.attributes.normal.needsUpdate = true; }

  /* ---------- chaque image, juste avant le rendu ---------- */
  var im = 0;
  ABY.animerPersos = function (dt, t, cam, vent) {
    im++; dt = Math.min(dt, .05); var mob = ABY.persosMobile;
    for (var i = 0; i < persos.length; i++) {
      var p = persos[i], g = p.group, d = Math.hypot(g.position.x - cam.x, g.position.y - cam.y, g.position.z - cam.z), e = p.e; if (!g.visible || !g.parent) continue; if (d > 120 && e.loin === 2) continue;
      var pas = p.joueur ? 1 : d > 70 ? 4 : d > 38 ? 2 : 1; e.att = (e.att || 0) + dt; if (pas === 1 || (im + e.n) % pas === 0) { poser(p, Math.min(e.att, .1), t, d); if (p.cape && d < 95) p.cape.maj(Math.min(e.att, .05), t, vent, d > (mob ? 14 : 32) && !p.joueur); e.att = 0; }
      else if (p.cape) { g.updateMatrixWorld(); p.cape.mesh.matrix.copy(g.matrixWorld).invert(); }
      var niv = d > (mob ? 0 : e.loin === 0 ? 27 : 23) ? (d > 75 ? 2 : 1) : 0; if (p.joueur && !mob) niv = 0; if (niv !== e.loin) { e.loin = niv; p.corps.forEach(function (m) { m.geometry = niv ? m.userData.leger : p.affiner()[m.userData.f]; m.castShadow = m.userData.ombre && niv < 2 && !(mob && !p.joueur); if (m.userData.f === 'K' || m.userData.f === 'L') m.visible = niv < 2; }); }
    }
  };
})();
