/* ABYDARA · les monstres : scorpion colossal, cobra royal, ver des sables, scarabée blindé.
   Sculptés dans Blender (atelier/creatures.py). Ici : leurs matières et leurs mouvements, tous calculés en direct.
   - pattes d'insecte : chaque griffe reste plantée dans le sable, puis fait un vrai pas quand le corps a trop avancé ;
   - serpent et ver : le corps suit exactement le chemin parcouru, l'avant se dresse, frappe et retombe.
   Le jeu garde la main sur la position, la vie et l'attaque (objet « source ») ; ce module ne fait que lire. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, B = ABY.betesInterne; if (!B) return;
  var sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2, lis = B.lis, mel = B.mel, borne = B.borne, vers = B.vers, posee = B.posee;

  /* ---------- matières : [couleur, motif, rugueux, métal, lueur] ----------
     motif : 0 lisse · 1 chitine · 2 écailles (suivent le corps) · 3 écailles (tête) · 4 cuir plissé · 5 émail irisé · 6 or martelé · 7 gaze */
  var MAT = { chitine: [0x3a2016, 1, .34, .10, 0], chitine2: [0x8a4c22, 1, .40, .08, 0], membrane: [0xb98058, 4, .62, 0, 0], griffe: [0x17100d, 0, .24, .1, 0], lueur_rouge: [0xe0140a, 0, .12, 0, .55], lueur_verte: [0x58c81a, 0, .12, 0, .75], lueur_cyan: [0x1590d8, 0, .08, 0, .75],
    ecaille: [0x9a7a36, 2, .40, .10, 0], ecaille2: [0x8f7032, 3, .38, .10, 0], gueule: [0x8c262e, 4, .44, 0, 0], croc: [0xf4e6c8, 0, .22, 0, 0], or: [0xf2b941, 6, .28, 1, 0], lapis: [0x1f3fae, 0, .22, .1, 0], cornaline: [0xc0301a, 0, .16, .05, .05], oeil_j: [0xffb52e, 0, .06, 0, .35],
    cuir_ver: [0xb58a5c, 4, .66, 0, 0], email: [0x0f6f78, 5, .17, .35, 0], membrane2: [0xf0c98a, 7, .30, 0, .10] };
  var TEINTES = { scorpion: { chitine: 0x26170f, chitine2: 0x6a3a18 }, scarabee: { chitine: 0x14202e, griffe: 0x141b26 }, ver: { chitine2: 0x6e4a2c } };
  // le capuchon du cobra : bandes d'or, de lapis et de cornaline devant, disque solaire et chevrons derrière (dessinés dans le shader, donc toujours nets)
  var CAPUCHON = [' if (tyC == 2) { float d = -vR0.z, co = exp(-pow((d - 2.75) / 1.75, 2.)) * smoothstep(.05, 1.3, d), la = abs(vR0.x) / (.52 + 1.72 * co), w = smoothstep(.05, .22, co) * smoothstep(-.02, -.22, vN0.y);',
    '  float q = d * 2.35, n = mod(floor(q), 3.), fq = fract(q), aa = fwidth(q) + .02; vec3 cc = n < .5 ? vec3(.80, .50, .10) : n < 1.5 ? vec3(.035, .09, .46) : vec3(.55, .055, .025); float fil = 1. - smoothstep(.09, .09 + aa, min(fq, 1. - fq)); cc = mix(cc, vec3(.95, .66, .20), fil);',
    '  float pl = 1. - smoothstep(.20, .23, la); cc = mix(cc, vec3(.86, .70, .42) * (.45 + .55 * smoothstep(.0, .16, fract(d * 2.6))), pl); cc = mix(cc, vec3(.95, .66, .20), smoothstep(.20, .22, la) * (1. - smoothstep(.27, .29, la))); diffuseColor.rgb = mix(diffuseColor.rgb, cc * (.35 + .65 * vColor.g), w);',
    '  float dos = smoothstep(.10, .30, vN0.y) * smoothstep(.22, .42, co), px = vR0.x, dq = length(vec2(px / .62, (d - 2.35) / .62)), a2 = fwidth(dq) + .01; float ch = d * 1.55 - abs(px) * .95, cf = fract(ch), ac = fwidth(ch) + .02; float chev = smoothstep(.34, .34 + ac, abs(cf - .5) * 2.) ; vec3 no = vec3(.022, .016, .012);',
    '  vec3 oc = mix(diffuseColor.rgb, no, (1. - chev) * step(1.35, dq)); oc = mix(oc, no, 1. - smoothstep(1.24, 1.24 + a2, dq)); oc = mix(oc, vec3(.95, .66, .20), 1. - smoothstep(1.06, 1.06 + a2, dq)); oc = mix(oc, vec3(.50, .035, .015), 1. - smoothstep(.80, .80 + a2, dq)); diffuseColor.rgb = mix(diffuseColor.rgb, oc, dos); }'].join('\n');
  function matiere() {
    B.bruit(); var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: T.DoubleSide, envMapIntensity: 1 }), u = { uChoc: { value: 0 }, uRage: { value: 0 } };
    m.onBeforeCompile = function (s) {
      ABY.brancher(s); s.uniforms.aPoils = B.uP.aPoils; s.uniforms.uChoc = u.uChoc; s.uniforms.uRage = u.uRage;
      s.vertexShader = 'attribute vec4 aM; varying vec4 vM; varying vec3 vR0, vN0; varying vec2 vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM; vR0 = position; vN0 = normal; vUp = uv;').replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= vColor.rgb;');
      s.fragmentShader = ['#ifndef USE_FOG', ' uniform vec3 aSoleilDir, aSoleilCoul;', '#endif', 'uniform sampler2D aPoils; uniform float uChoc, uRage, aTemps; varying vec4 vM; varying vec3 vR0, vN0; varying vec2 vUp; float hC; vec2 qC, qX, qY; int tyC;',
        'vec2 aplat(vec3 p, vec3 a) { return a.x > a.y && a.x > a.z ? p.zy : a.y > a.z ? p.xz : p.xy; }',
        // une écaille en losange bombé : x = relief, y = bord
        'vec2 ecaille(vec2 p) { vec2 g = vec2(p.x, p.y); float r = floor(g.y); g.x += .5 * mod(r, 2.); vec2 best = vec2(0., 1.); for (int k = 0; k < 2; k++) { float ry = r - float(k); vec2 c = vec2(fract(p.x + .5 * mod(ry, 2.)) - .5, p.y - ry - .55); float d = length(vec2(c.x * 1.75, c.y * 1.02)) ; float h = 1. - d; if (h > 0. ) { best = vec2(.35 + .65 * h - float(k) * .35, smoothstep(.0, .22, h)); break; } } return best; }',
        'float relief(int t, vec2 p) { float r = 0.; if (t == 1) r = texture2D(aPoils, p * .34).b * .9 + texture2D(aPoils, p * .8).g * .30 - texture2D(aPoils, p.yx * 1.9).g * .22; else if (t == 2 || t == 3) { vec2 e = ecaille(p); r = e.x * e.y; }',
        ' else if (t == 4) r = .55 * texture2D(aPoils, p * vec2(.18, .9)).r + .5 * texture2D(aPoils, p * vec2(.5, 2.3) + .3).r + .35 * texture2D(aPoils, p * .6).g; else if (t == 6) r = texture2D(aPoils, p * 1.4).g * .5; else if (t == 5) r = texture2D(aPoils, p * .22).b * .35; return r; }'].join('\n') + '\n' + s.fragmentShader
        .replace('#include <color_fragment>', ['#include <color_fragment>', ' tyC = int(vM.x * 8. + .5); vec3 aN0 = abs(vN0); qC = tyC == 2 ? vUp * 2. : tyC == 3 ? aplat(vR0, aN0) * vec2(6.5, 5.2) : aplat(vR0, aN0); qX = dFdx(qC); qY = dFdy(qC); if (tyC == 2 && abs(qX.x) + abs(qY.x) > 6.) { qX.x = 0.; qY.x = 0.; } hC = relief(tyC, qC);',
          ' float loin = smoothstep(.25, .9, length(qX) + length(qY)); vec3 V0 = normalize(vViewPosition); float nz0 = max(dot(normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), V0), 0.), rs = 1. - nz0;',
          ' if (tyC == 1) { float nu = texture2D(aPoils, qC * .11).b; diffuseColor.rgb *= .70 + .75 * nu; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(2.6, 1.75, 1.0) + vec3(.020, .009, .002), pow(rs, 2.2) * .75); }',
          CAPUCHON, ' if (tyC == 2 || tyC == 3) { float b = mix(ecaille(qC).y, .8, loin); diffuseColor.rgb *= (.34 + .78 * b) * (.86 + .28 * fract(sin(dot(floor(qC), vec2(12.98, 78.23))) * 437.5) * (1. - loin) + .14 * loin); }',
          ' if (tyC == 4) diffuseColor.rgb *= mix(.62 + .55 * hC, .95, loin);',
          ' if (tyC == 5) { float f = pow(rs, 1.6); vec3 ir = mix(vec3(1.), vec3(.55, .62, 2.6), smoothstep(.10, .55, f)); ir = mix(ir, vec3(2.4, .75, 2.2), smoothstep(.55, .95, f)); diffuseColor.rgb *= ir * (.80 + .45 * texture2D(aPoils, qC * .5).b); }',
          ' if (tyC == 7) { float ne = texture2D(aPoils, vR0.xz * vec2(.6, .25)).r; diffuseColor.rgb *= .55 + .9 * ne; }'].join('\n'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.y + (tyC == 1 ? .30 * (.45 - hC) : tyC == 2 || tyC == 3 ? .22 * (.6 - hC) : tyC == 4 ? .15 * (.5 - hC) : tyC == 6 ? .10 * hC : 0.) + .10 * loin * step(.5, vM.x * 8.), .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.z;')
        .replace('#include <normal_fragment_maps>', ['#include <normal_fragment_maps>', ' if (tyC > 0 && tyC != 7 && loin < .99) { float hx = relief(tyC, qC + qX) - hC, hy = relief(tyC, qC + qY) - hC; float am = (tyC == 1 ? .055 : tyC == 2 ? .050 : tyC == 3 ? .036 : tyC == 4 ? .075 : .014) * (1. - loin);',
          '  vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition), r1 = cross(sY, normal), r2 = cross(normal, sX); float dt = dot(sX, r1) * faceDirection; normal = normalize(abs(dt) * normal - sign(dt) * (hx * r1 + hy * r2) * am); }'].join('\n'))
        .replace('#include <emissivemap_fragment>', ['#include <emissivemap_fragment>', ' { float re = 1. - max(dot(normal, V0), 0.); vec3 Ls = (viewMatrix * vec4(aSoleilDir, 0.)).xyz; float jour = max(aSoleilDir.y + .1, 0.);',
          '  totalEmissiveRadiance += diffuseColor.rgb * vM.w * (1.1 + 1.1 * uRage) * (.82 + .18 * sin(aTemps * 3.1 + vR0.z)); if (tyC == 7) totalEmissiveRadiance += diffuseColor.rgb * aSoleilCoul * (.25 + pow(max(dot(-V0, Ls), 0.), 2.) * .8) * jour;',
          '  if (tyC == 1 || tyC == 4) totalEmissiveRadiance += diffuseColor.rgb * aSoleilCoul * pow(re, 3.) * .5 * jour; totalEmissiveRadiance += vec3(1., .62, .38) * uChoc * (.10 + .55 * pow(re, 1.5)); }'].join('\n'));
    }; m.defines = Object.assign(m.defines || {}, { USE_UV: '' }); m.customProgramCacheKey = function () { return 'monstre'; }; m.userData.u = u; return m;
  }
  function habiller(nom, loin) {
    var L = B.esp[nom][loin ? 'loin' : 'fin'], n = 0, ni = 0, co = new T.Color(), te = TEINTES[nom] || {}, o = 0, q = 0; L.forEach(function (p) { n += p.g.attributes.position.count; ni += p.g.index.count; });
    var P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), A = new Uint8Array(n * 4), U = new Float32Array(n * 2), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4), X = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    L.forEach(function (p) {
      var a = p.g.attributes, k = a.position.count, d = MAT[p.m], ix = p.g.index.array, i, j; if (!d) { console.warn('matière de monstre inconnue', p.m); d = MAT.chitine; } co.set(te[p.m] != null ? te[p.m] : d[0]);
      for (i = 0; i < k; i++) {
        var v = o + i, r = 255, s = 0; for (j = 0; j < 4; j++) s += a.skinWeight.getComponent(i, j); s = s || 1;
        P[v * 3] = a.position.getX(i); P[v * 3 + 1] = a.position.getY(i); P[v * 3 + 2] = a.position.getZ(i); N[v * 4] = a.normal.getX(i) * 127; N[v * 4 + 1] = a.normal.getY(i) * 127; N[v * 4 + 2] = a.normal.getZ(i) * 127;
        [co.r * (a.color ? a.color.getX(i) : 1), co.g * (a.color ? a.color.getY(i) : 1), co.b * (a.color ? a.color.getZ(i) : 1)].forEach(function (c, z) { C[v * 4 + z] = Math.sqrt(borne(c, 0, 1)) * 255; }); C[v * 4 + 3] = 255;
        A[v * 4] = Math.round(d[1] / 8 * 255); A[v * 4 + 1] = d[2] * 255; A[v * 4 + 2] = d[3] * 255; A[v * 4 + 3] = d[4] * 255; if (a.uv) { U[v * 2] = a.uv.getX(i); U[v * 2 + 1] = 1 - a.uv.getY(i); }
        for (j = 0; j < 4; j++) { I[v * 4 + j] = a.skinIndex.getComponent(i, j); if (j) { var w = Math.round(a.skinWeight.getComponent(i, j) / s * 255); W[v * 4 + j] = w; r -= w; } } W[v * 4] = Math.max(0, r);
      }
      for (i = 0; i < ix.length; i++) X[q++] = ix[i] + o; o += k;
    });
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('aM', new T.BufferAttribute(A, 4, true)); g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.setIndex(new T.BufferAttribute(X, 1)); return g;
  }

  /* ---------- naissance ---------- */
  var liste = ABY.monstres = [], IDENT = new T.Matrix4(), CADRE = { scorpion: [0, 5, -1, 17], cobra: [0, 4, -4, 27], ver: [0, 2, -6, 30], scarabee: [0, 2, 0, 10] };
  var PIEDS = { scorpion: [0, 1, 2, 3].map(function (l) { var a = [1.05, .42, -.18, -.72][l], R = [5.3, 5.5, 5.8, 6.5][l]; return [1.55 + R * cos(a), 3 - l * 1.12 + R * sin(a) * 1.15]; }), scarabee: [[4.6, 4.7], [5.3, .45], [4.9, -3.9]] };
  ABY.monstre = function (nom, o) {
    o = o || {}; var e = B.preparer(nom), g = new T.Group(), c = CADRE[nom], m = matiere(), b = { group: g, nom: nom, e: e, source: o.source || null, mat: m, u: m.userData.u, neuf: true, d: 0 };
    b.os = e.os.map(function () { var q = new T.Bone(); q.matrixAutoUpdate = false; g.add(q); return q; }); b.M = b.os.map(function (q) { return q.matrix; }); b.sk = new T.Skeleton(b.os, e.inv); b.geo = [null, habiller(nom, true)];
    b.maille = new T.SkinnedMesh(b.geo[1], m); b.maille.bind(b.sk, IDENT); b.maille.castShadow = b.maille.receiveShadow = true; b.maille.boundingSphere = new T.Sphere(new T.Vector3(c[0], c[1], c[2]), c[3]); g.add(b.maille);
    b.s = { t: 0, c: 0, v: 0, tour: 0, x: null, z: 0, yaw: 0, al: 0, mv: 0, fr: 0, ar: 0, sp: 0, cd: 0, choc: 0, r: {}, pente: 0, roul: 0, ph: Math.random() * 50, poudre: 0, S: 0, ch: [] };
    if (PIEDS[nom]) b.pattes = [-1, 1].reduce(function (L, s) { PIEDS[nom].forEach(function (f, l) { var n = 'patte' + (s < 0 ? 'D' : 'G') + (l + 1), a = e.i[n + 'a'], k = e.i[n + 'b'], q = e.i[n + 'c'], h = e.os[a].r, kn = e.os[k].r, an = e.os[q].r, ft = new T.Vector3(s * f[0], 0, f[1]); L.push(jambe(a, k, q, h, kn, an, ft, s, l, e.pa[a])); }); return L; }, []);
    liste.push(b); return b;
  };
  function plan(a, b) { var r = Math.hypot(b.x - a.x, b.z - a.z), y = b.y - a.y; return { l: Math.hypot(r, y), a: Math.atan2(y, r), r: r, y: y }; }
  function jambe(a, k, q, h, kn, an, ft, s, l, pa) { return { a: a, k: k, q: q, pa: pa, h: h, ft: ft, s: s, l: l, A: plan(h, kn), K: plan(kn, an), Q: plan(an, ft), th: Math.atan2(ft.x - h.x, ft.z - h.z), dec: ((l + (s > 0 ? 1 : 0)) % 2) * .5 + l * .05, p: new T.Vector3(), de: new T.Vector3(), vol: 0, neuf: true, leve: 0 }; }

  /* ---------- outils ---------- */
  var v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), Y = new T.Vector3(0, 1, 0), q0 = new T.Quaternion(), q1 = new T.Quaternion(), un = new T.Vector3(1, 1, 1), ech = new T.Vector3(), Wi = new T.Matrix4(), bas = new T.Matrix4(), J = new T.Vector3();
  function ress(b, cle, but, k, am, dt) { // ressort amorti : donne du poids à tout ce qui pend ou rebondit
    var r = b.s.r[cle] || (b.s.r[cle] = [but, 0]), n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (; n--;) { r[1] += ((but - r[0]) * k - r[1] * am) * h; r[0] += r[1] * h; } return r[0];
  }
  function pousser(b, cle, v) { var r = b.s.r[cle] || (b.s.r[cle] = [0, 0]); r[1] += v; }
  function sol(x, z, y) { if (!ABY.sol) return 0; var s = ABY.sol(x, z, y); return Math.abs(s - y) > 3.5 ? y : s; }
  function os(b, i, p, q, sc) { b.M[i].compose(p, q, sc || un); b.os[i].matrixWorldNeedsUpdate = true; }
  function lire(b, dt) { // ce que fait la créature en ce moment, lissé
    var s = b.s, e = b.source || {}, W = b.group.matrixWorld, X, Z, yaw; b.group.updateWorldMatrix(true, false); X = W.elements[12]; Z = W.elements[14]; yaw = Math.atan2(W.elements[8], W.elements[10]); s.ec = Math.hypot(W.elements[8], W.elements[9], W.elements[10]) || 1; Wi.copy(W).invert();
    if (s.x === null) { s.x = X; s.z = Z; s.yaw = yaw; } var dx = X - s.x, dz = Z - s.z, d = Math.hypot(dx, dz), dy = Math.atan2(sin(yaw - s.yaw), cos(yaw - s.yaw)), h = Math.max(dt, .004); s.saut = d > 5; if (s.saut) d = dx = dz = 0; s.dx = dx / h; s.dz = dz / h; s.v = vers(s.v, Math.min(26, d / h), 10, dt); s.tour = vers(s.tour, borne(dy / h, -5, 5), 8, dt); s.x = X; s.z = Z; s.y = W.elements[13]; s.yaw = yaw; s.S += d;
    s.al = vers(s.al, e.alerted ? 1 : 0, 3, dt); s.mv = vers(s.mv, e.movingAmt || 0, 6, dt); var a = e.atkAnim > 0 ? 1 - Math.min(1, e.atkAnim / .42) : 0; if ((e.specialCd || 0) > s.cd + 1 && e.atkAnim > 0) s.sp = 1; else if (!(e.atkAnim > 0)) s.sp = 0; s.cd = e.specialCd || 0; s.k = a; s.fr = a > 0 ? sin(Math.min(1, Math.pow(a, .62)) * PI) : 0; // frappe : vite partie, retour plus lent
    s.ar = vers(s.ar, e.windT > 0 ? 1 : 0, e.windT > 0 ? 9 : 14, dt); if ((e.hitT || 0) > .19 && s.choc < .5) { s.choc = 1; pousser(b, 'recul', 2.6); pousser(b, 'roulis', (Math.random() - .5) * 3); } s.choc = Math.max(0, s.choc - dt * 4.5); s.mort = e.dead ? (e.deathT || 0) : -1; if (!e.dead) s.tombe = false;
    b.u.uChoc.value = s.choc * s.choc; b.u.uRage.value = s.mort >= 0 ? -1 * lis(.2, 1.4, s.mort) : s.al * .5 + s.ar * .9; J.copy(ABY.u.aJoueur.value); s.jd = Math.hypot(J.x - X, J.z - Z); J.y += 2.2; J.applyMatrix4(Wi); s.jy = borne(Math.atan2(J.x, J.z), -1.1, 1.1);
  }

  /* ---------- pattes d'insecte ---------- */
  function marcher(b, dt, t, foulee, haut) {
    var s = b.s, P = b.pattes, W = b.group.matrixWorld, ec = s.ec, du = .60, S = foulee * ec, v = Math.max(s.v, Math.abs(s.tour) * 3.2 * ec), i, L, err = 0, dy = 0, av = 0, ar = 0, g = 0, dr = 0, nav = 0, nar = 0;
    for (i = 0; i < P.length; i++) { L = P[i]; v0.copy(L.ft).applyMatrix4(W); if (L.neuf || s.saut) { L.neuf = false; L.p.copy(v0); L.p.y = sol(v0.x, v0.z, s.y); L.vol = 0; } L.r = Math.hypot(L.p.x - v0.x, L.p.z - v0.z); err = Math.max(err, L.r); if (L.r > S * 2.2) { L.p.copy(v0); L.p.y = sol(v0.x, v0.z, s.y); L.vol = 0; } }
    var f = Math.max(v * du / S, err > .30 * ec ? 1.5 : 0); if (v < .05 && err <= .30 * ec && !P.some(function (l) { return l.vol; })) f = 0; f = Math.min(f, 4.2); s.f = f; s.c = (s.c + f * dt) % 1; var av2 = f > 0 ? Math.min(S * .55, v * du / f * .5) : 0, n = Math.hypot(s.dx, s.dz) || 1;
    for (i = 0; i < P.length; i++) {
      L = P[i]; var u = (s.c + L.dec) % 1; v0.copy(L.ft).applyMatrix4(W);
      if (f > 0 && u > du) {
        if (!L.vol) { L.vol = 1; L.de.copy(L.p); L.utile = L.r > .10 * ec || v > .3; } if (L.utile) { var q = (u - du) / (1 - du), k = lis(0, 1, q); v1.set(v0.x + s.dx / n * av2 * (s.v > .1 ? 1 : 0), 0, v0.z + s.dz / n * av2 * (s.v > .1 ? 1 : 0)); if (!L.but || (q > .0 && q < .5)) L.but = sol(v1.x, v1.z, s.y); v1.y = L.but; L.p.lerpVectors(L.de, v1, k); L.leve = sin(PI * Math.pow(q, .8)); L.p.y = mel(L.de.y, L.but, k) + L.leve * haut * ec; }
      } else { if (L.vol && L.utile && ABY.surGriffe) ABY.surGriffe(L.p, b); L.vol = 0; L.leve = 0; L.but = 0; }
      var h = (L.p.y - L.leve * haut * ec - s.y) / ec; dy += h; if (L.ft.z > 0) { av += h; nav++; } else { ar += h; nar++; } if (L.s > 0) g += h; else dr += h;
    }
    s.dy = vers(s.dy || 0, borne(dy / P.length, -1.2, 1.2), 9, dt); s.pente = vers(s.pente, borne(-Math.atan2(av / Math.max(nav, 1) - ar / Math.max(nar, 1), 6), -.4, .4), 7, dt); s.roul = vers(s.roul, borne(Math.atan2((g - dr) / P.length * 2, 9), -.35, .35), 7, dt);
  }
  function plier(b, L, F, leve) { // hanche - genou - cheville - griffe, dans le plan vertical de la patte
    var H = v2.copy(b.e.loc[L.a]).applyMatrix4(b.M[L.pa]), th = Math.atan2(F.x - H.x, F.z - H.z), ox = sin(th), oz = cos(th), r = Math.hypot(F.x - H.x, F.z - H.z), aq = L.Q.a + leve * .25, Ar = r - cos(aq) * L.Q.l, Ay = F.y - H.y - sin(aq) * L.Q.l, d = Math.hypot(Ar, Ay), la = L.A.l, lb = L.K.l, D = borne(d, Math.abs(la - lb) * 1.1 + .05, (la + lb) * .995); if (D !== d) { Ar *= D / d; Ay *= D / d; }
    var a1 = Math.atan2(Ay, Ar) + Math.acos(borne((la * la + D * D - lb * lb) / (2 * la * D), -1, 1)), Kr = cos(a1) * la, Ky = sin(a1) * la, a2 = Math.atan2(Ay - Ky, Ar - Kr), a3 = Math.atan2(F.y - H.y - Ay, r - Ar), dy = th - L.th; v3.set(-oz, 0, ox); q1.setFromAxisAngle(Y, dy);
    os(b, L.a, H, q0.setFromAxisAngle(v3, a1 - L.A.a).multiply(q1)); v1.set(H.x + ox * Kr, H.y + Ky, H.z + oz * Kr); os(b, L.k, v1, q0.setFromAxisAngle(v3, a2 - L.K.a).multiply(q1)); v1.set(H.x + ox * Ar, H.y + Ay, H.z + oz * Ar); os(b, L.q, v1, q0.setFromAxisAngle(v3, a3 - L.Q.a).multiply(q1));
  }
  function poserPattes(b, crisp) { for (var i = 0; i < b.pattes.length; i++) { var L = b.pattes[i]; v0.copy(L.p).applyMatrix4(Wi); if (crisp > 0) { v3.set(L.h.x + L.s * 1.5 + (L.ft.x - L.h.x) * .10, L.h.y - 1.5, L.h.z * .55 + sin(L.l * 2.3 + L.s) * .5).applyMatrix4(IN.copy(b.M[L.pa]).multiply(IM.makeTranslation(-b.e.os[L.pa].r.x, -b.e.os[L.pa].r.y, -b.e.os[L.pa].r.z))); v0.lerp(v3, crisp); } plier(b, L, v0, L.leve); } }
  var IN = new T.Matrix4(), IM = new T.Matrix4();

  function scorpion(b, dt, t) {
    var s = b.s, I = b.e.i, ph = s.ph, al = s.al, i, m = s.mort >= 0 ? lis(0, .55, s.mort) : 0, vif = 1 - m; if (s.mort < 0) marcher(b, dt, t, 3.1, 1.25); var w4 = s.c * TAU * 2, w2 = s.c * TAU, w = lis(.1, 1.2, s.f || 0) * vif, re = 1 - w, so = sin(t * 1.5 + ph) * vif, fr = s.fr * vif, dard = fr * s.sp, pince = fr * (1 - s.sp), ar = s.ar * vif;
    var rec = ress(b, 'recul', 0, 60, 7, dt), rou = ress(b, 'roulis', 0, 60, 7, dt), chute = m ? ress(b, 'chute', -1.75, 120, 9, dt) : (b.s.r.chute = [0, 0], 0);
    posee(b, I.racine, s.pente - .05 * al - .10 * ar + .10 * pince - .06 * dard - rec * .35, -rou * .1 + sin(w2) * .03 * w, s.roul + sin(w2 + .6) * .028 * w + rou * .2 + m * .12, sin(w2) * .10 * w, (s.dy || 0) + .10 * so * re + Math.abs(sin(w4 * .5)) * .10 * w - .35 * ar + chute, (.9 * pince + .5 * dard - .6 * ar) - rec * 1.6);
    posee(b, I.avant, -.05 * al - .06 * ar + .02 * so + m * .10, s.jy * .22 * al * vif, 0); for (i = 1; i <= 7; i++) { ech.set(1 + so * .008, 1 + sin(t * 1.5 + ph - i * .4) * .014 * vif, 1); posee(b, I['dos' + i], .012 * sin(w4 - i * .7) * w + .012 * m, sin(w2 - i * .45) * .035 * w + s.tour * .028, 0, 0, 0, 0, ech); }
    // la queue : un fouet ; chaque anneau rattrape le précédent avec un temps de retard
    var lev = mel(-.10, .05, al) - ar * .20 + m * -.62, bal = sin(t * .7 + ph) * .10 * vif + sin(w2) * .05 * w - s.tour * .07 + (m ? .14 : 0), K = [.55, .75, .85, .75, .60], R = [150, 135, 115, 100, 85], DA = [1.30, .16, .0, -.22, -.40]; // le dard passe par-dessus la tête : la base bascule, le bout se tend
    for (i = 0; i < 5; i++) { var x = ress(b, 'q' + i, lev * K[i] + dard * DA[i] + sin(t * 1.1 + ph - i * .8) * .030 * vif + rec * .10, dard > .02 ? R[i] * 3.2 : R[i] * .5, dard > .02 ? 17 : 8, dt), y = ress(b, 'y' + i, bal + s.jy * .08 * al * vif, 40 - i * 4, 7, dt); posee(b, I['queue' + (i + 1)], x, y * .5, -y * .9); }
    posee(b, I.dard, ress(b, 'dard', -.15 * al - .5 * ar - dard * .22 + .10 * so - m * .3, dard > .02 ? 420 : 60, 13, dt), 0, 0);
    // les pinces : garde haute, ouverture, claquement
    [-1, 1].forEach(function (c) {
      var n = c < 0 ? 'D' : 'G', tp = t * .9 + ph + c * 1.3, meneur = (b.s.main || 1) === c ? 1 : .45, lv = ress(b, 'l' + n, -.10 * al - .16 * sin(tp) * re * .4 - .34 * ar - .30 * dard + .20 * pince + m * .34, 70, 9, dt), ec = ress(b, 'e' + n, c * (.12 * al + .28 * ar - .42 * pince * meneur + .05 * sin(tp * .8) - m * .15), 90, 10, dt), ou = ress(b, 'o' + n, vif * (.18 + .22 * al + .35 * ar + .10 * Math.max(0, sin(tp * 1.7)) - (s.k > .38 && s.k < .95 && !s.sp ? .75 : 0)) + m * .25, 260, 18, dt);
      posee(b, I['bras1' + n], lv, ec + sin(w2 + c) * .04 * w, 0); posee(b, I['bras2' + n], lv * .5 - .10 * al - m * .1, ec * .6 - c * .30 * pince * meneur, 0, 0, 0, .55 * pince * meneur); posee(b, I['main' + n], -lv * .9 + .06 * sin(tp * 1.2) * vif + m * .1, c * (.05 - .10 * pince), c * (.10 * al + .08 * sin(tp))); posee(b, I['doigt' + n], 0, -c * Math.max(-.05, ou), 0);
    }); if (s.k === 0 && s.kAv > 0) b.s.main = -(b.s.main || 1); s.kAv = s.k; poserPattes(b, m * .35);
  }

  function scarabee(b, dt, t) {
    var s = b.s, I = b.e.i, ph = s.ph, al = s.al, e = b.source || {}, m = s.mort >= 0 ? lis(.05, .75, s.mort) : 0, vif = 1 - m; if (s.mort < 0) marcher(b, dt, t, 2.7, .85); var w4 = s.c * TAU * 2, w2 = s.c * TAU, w = lis(.1, 1.2, s.f || 0) * vif, re = 1 - w, so = sin(t * 1.8 + ph) * vif, fr = s.fr * vif, ar = s.ar * vif, charge = e.chargeT > 0 ? 1 : 0;
    var rec = ress(b, 'recul', 0, 70, 7, dt), rou = ress(b, 'roulis', 0, 70, 7, dt), corne = ress(b, 'corne', .30 * ar + .16 * charge - .52 * fr, 240, 15, dt), vol = m ? sin(lis(0, .75, s.mort) * PI) * 2.4 : 0, reb = m >= 1 ? Math.abs(sin((s.mort - .75) * 9)) * Math.exp(-(s.mort - .75) * 5) * .5 : 0; // mort : il se retourne sur le dos
    posee(b, I.racine, s.pente + corne * .55 - rec * .3 + .012 * sin(w4) * w, sin(w2) * .035 * w, s.roul + sin(w2 + .5) * .04 * w + rou * .2 + m * (PI - .10) * 1, sin(w2) * .08 * w, (s.dy || 0) + .07 * so * re + Math.abs(sin(w4 * .5)) * .12 * w - .30 * ar + .25 * fr + vol + reb - m * .02, .9 * fr - .7 * ar - rec * 1.2);
    posee(b, I.tete, corne * .8 + .05 * so + sin(t * .7 + ph) * .05 * re, s.jy * .35 * al * vif + sin(t * .5 + ph) * .12 * re * vif, 0); posee(b, I.corne, corne * .12, 0, 0);
    var ou = ress(b, 'ely', vif * (charge ? 1 : s.al * lis(.55, .9, s.mv) * .75 + ar * .18 + s.choc * .25) + m * .22 * (1 - lis(1, 2, s.mort)), 60, 9, dt), bat = sin(t * 78) * ou;
    [-1, 1].forEach(function (c) { var n = c < 0 ? 'D' : 'G'; posee(b, I['elytre' + n], ou * .62 + .010 * so, -c * ou * .70, c * ou * .35); posee(b, I['aile' + n], ou * .16 + bat * .08, -c * ou * .42, c * (ou * .22 + bat * .34), 0, ou * .25); var a = ress(b, 'a' + n, .10 * sin(t * 3.1 + c * 2 + ph) - .3 * charge, 90, 6, dt); posee(b, I['antenne' + n], a + .22 * sin(t * 2.3 + c) * vif, c * (.2 * sin(t * 1.9 + ph + c * 1.4) + .15 * al) * vif, 0); });
    if (m > 0) b.pattes.forEach(function (L) { L.leve = 0; }); poserPattes(b, m ? Math.min(1, m * 1.4) * (.86 + .10 * sin(t * 9 + ph) * (1 - lis(.8, 2, s.mort))) : 0);
  }

  /* ---------- corps longs : une ligne de points, de la nuque à la queue, sur laquelle on enfile les os ---------- */
  var LG = 0, LP = []; for (var z = 0; z < 160; z++) LP.push(new T.Vector3());
  function pt(x, y, z) { LP[LG++].set(x, y, z); }
  function lisse(cles, pas) { // passe en douceur par les points donnés
    for (var i = 0; i < cles.length - 1; i++) { var a = cles[Math.max(0, i - 1)], b = cles[i], c = cles[i + 1], d = cles[Math.min(cles.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / pas)); for (var k = 0; k < n; k++) { var t = k / n, t2 = t * t, t3 = t2 * t, f = function (j) { return .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); }; pt(f(0), f(1), f(2)); } }
  }
  function memoire(b, long) { // le chemin réellement parcouru, dans le monde
    var s = b.s, C = s.ch; if (!C.length || s.saut) { C.length = 0; for (var i = 0; i <= long; i++) C.push({ x: s.x - sin(s.yaw) * (long - i), z: s.z - cos(s.yaw) * (long - i), s: s.S - long + i }); } var d = C[C.length - 1]; if (s.S - d.s > .3) { C.push({ x: s.x, z: s.z, s: s.S }); while (C.length > 3 && C[1].s < s.S - long - 2) C.shift(); }
  }
  function chemin(b, d, r) { // point du chemin à la distance d derrière la créature
    var s = b.s, C = s.ch, k = s.S - d, i = C.length - 1; while (i > 0 && C[i].s > k) i--; var a = C[i], c = C[i + 1] || { x: s.x, z: s.z, s: s.S }, l = Math.max(c.s - a.s, 1e-4), t = borne((k - a.s) / l, -3, 1), h = Math.hypot(c.x - a.x, c.z - a.z) || 1; r.x = mel(a.x, c.x, t); r.z = mel(a.z, c.z, t); r.nx = (c.z - a.z) / h; r.nz = -(c.x - a.x) / h; return r;
  }
  var rc = {}, OS = [], bx = new T.Vector3(), by = new T.Vector3(), bz = new T.Vector3(), po = new T.Vector3();
  function enfiler(b, n, pas, dosFn, large) {
    var k = 0, cum = 0, i, seg, but; for (i = 0; i <= n; i++) {
      but = i * pas; while (k < LG - 2 && cum + (seg = LP[k].distanceTo(LP[k + 1])) < but) { cum += seg; k++; } seg = LP[k].distanceTo(LP[k + 1]) || 1e-3; (OS[i] = OS[i] || new T.Vector3()).lerpVectors(LP[k], LP[k + 1], Math.min((but - cum) / seg, k >= LG - 2 ? 40 : 1));
    }
    for (i = 0; i <= n; i++) { bz.copy(OS[Math.max(0, i - 1)]).sub(OS[Math.min(n, i + 1)]).normalize(); var v = lis(.35, .9, bz.y); by.set(0, 1 - v, -v); if (dosFn) dosFn(i, by, bz); by.addScaledVector(bz, -by.dot(bz)).normalize(); bx.crossVectors(by, bz); bas.makeBasis(bx, by, bz); q0.setFromRotationMatrix(bas); if (i === 0) b.qt = (b.qt || new T.Quaternion()).copy(q0); var l = large ? large(i) : null; os(b, b.e.i['v' + i], OS[i], q0, l); }
  }
  function regard(b, i, haut, px, py) { // tête : regarde le joueur, indépendamment du cou
    q0.setFromEuler(EU.set(px, py, 0, 'YXZ')); v0.copy(b.e.loc[i]).applyMatrix4(b.M[b.e.pa[i]]); os(b, i, v0, q0);
  }
  var EU = new T.Euler();
  var rayC = function (d) { var r = .50 + .26 * lis(3, 9, d); return r * (1 - .93 * Math.pow(lis(15, 27, d), 1.15)); };
  function cobra(b, dt, t) {
    var s = b.s, I = b.e.i, ph = s.ph, m = s.mort >= 0 ? 1 : 0, vif = 1 - m, al = s.al, i, W = b.group.matrixWorld; memoire(b, 24);
    var bouge = s.m2 = vers(s.m2 || 0, m ? 0 : lis(.25, 1.2, s.v), 2.2, dt), dr = ress(b, 'dr', m ? 0 : al ? mel(1, .74, bouge) : mel(.72, .26, bouge), m ? 16 : 26, m ? 5 : 8, dt), rec = ress(b, 'recul', 0, 50, 6, dt), rou = ress(b, 'roulis', 0, 50, 6, dt), fr = s.fr * vif, ar = s.ar * vif, loin = Math.min(1, Math.hypot(J.x, J.z) / 6.5);
    var bal = sin(t * .95 + ph) * .85 * mel(.5, 1, al) * vif, hx = bal + rou * .5 + (m ? 1.9 * lis(0, .8, s.mort) : 0), hy = Math.max(.55, mel(1.2, 8.7, dr) + sin(t * 1.9 + ph) * .10 * vif + ar * .55), hz = mel(5.4, 1.9, borne(dr, 0, 1)) + sin(t * 1.3 + ph) * .20 * vif - ar * 1.5 - rec * 1.6;
    if (fr > 0) { hx = mel(hx, J.x * .86, fr * .92); hy = mel(hy, borne(J.y + .3, 1.6, 7), fr * .92); hz = mel(hz, borne(J.z, 3, 7.6) - 1.6, fr * .92); }
    var h = Math.max(0, hy - 1.7) / 7, by0 = 1.55, g0 = 0; LG = 0; var bz0 = -.7, N = [hx, hy, hz], F = function (k, q, r) { return [mel(hx, 0, k) + sin(t * .95 + ph - k * 2.2) * .35 * h * vif, mel(hy, by0, k) + r * h, mel(hz, bz0, k) + q * h]; };
    lisse([N, F(.10, -.62, .10), F(.26, -.95, .12), F(.52, -.75, 0), F(.78, .55, 0), [0, by0 + .25, bz0 + .25]], .45);
    // l'arrière : enroulé au repos, il suit la piste en ondulant dès que le cobra avance
    var nb = 46, ds = .46, a0 = PI, r1 = 1.35, ang = a0, sy = s.y, gs = 0; for (i = 0; i < nb; i++) {
      var d = i * ds, tr = lis(6.8, 10.2, d), ra = mel(mel(.55, r1, lis(0, 2.2, d)), 2.62, tr) + .25 * lis(15, 19, d), cx = sin(ang) * ra, cz = cos(ang) * ra - .35, rr = rayC(8.4 + d); ang += ds / Math.max(ra, .8); if (i % 3 === 0) { v0.set(cx, 0, cz).applyMatrix4(W); gs = tr > .3 ? borne(sol(v0.x, v0.z, sy) - sy, -1, 1) : 0; }
      var cy = mel(1.72, rr * .92 + gs, tr) + sin(t * 1.6 + ph + d) * .02; if (bouge > .01) { chemin(b, d + .3, rc); var on = 1.45 * lis(.2, 3.5, d) * (1 - .5 * lis(13, 20, d)) * sin((s.S - d) * .92); v0.set(rc.x + rc.nx * on, 0, rc.z + rc.nz * on); v0.y = (i % 3 === 0 ? s['g' + i] = borne(sol(v0.x, v0.z, sy), sy - 2, sy + 2) : s['g' + (i - i % 3)]) + rr * .9; v0.applyMatrix4(Wi); cx = mel(cx, v0.x, bouge); cy = mel(cy, v0.y, bouge); cz = mel(cz, v0.z, bouge); }
      var qu = lis(16.4, 19, d) * (1 - bouge) * vif; pt(cx, cy + qu * (.9 + .25 * sin(t * 3 + ph)), cz + qu * sin(t * mel(3, 17, al)) * .14);
    }
    for (i = 0; i < LG; i++) if (LP[i].y < .42 && !bouge) LP[i].y = Math.max(LP[i].y, .30);
    var cap = ress(b, 'cap', m ? .30 : mel(.40, 1.06, Math.max(al, ar, fr)) + .05 * sin(t * 2.4 + ph), 70, 8, dt);
    enfiler(b, 27, 1, null, function (i) { if (i > 6) return null; var c = mel(1, cap, Math.exp(-Math.pow((i - 2.75) / 1.9, 2))); return ech.set(c, 1 + (1 - c) * .35, 1); });
    var vx = m ? .15 : -Math.atan2(J.y - hy, Math.max(2, Math.hypot(J.x - hx, J.z - hz))), vy = Math.atan2(J.x - hx, Math.max(.5, J.z - hz)); regard(b, I.tete, 0, mel(.10 + .06 * sin(t * 1.1 + ph), borne(vx, -.4, .95), Math.max(al * .8, fr)) - .38 * ar - .30 * fr, mel(sin(t * .6 + ph) * .5, borne(vy, -1, 1), al) * vif);
    if (m) { q0.setFromEuler(EU.set(.05, .5, 1.1 * lis(.2, .9, s.mort), 'YXZ')); v0.copy(b.e.loc[I.tete]).applyMatrix4(b.M[I.v0]); os(b, I.tete, v0, q0); }
    var gu = ress(b, 'gu', .04 + .42 * ar + (s.k > 0 && s.k < .55 ? .95 : 0) * vif + m * .30, 240, 18, dt); posee(b, I.machoire, gu, 0, 0); var fl = (t * .55 + ph) % 1, la = fl > .74 && !fr ? sin((fl - .74) / .26 * PI) : 0; posee(b, I.langue, -gu * .4 + sin(t * 34) * .16 * la, 0, 0, 0, -.02, mel(-1.55, .25, m ? 1 : la));
  }
  function ver(b, dt, t) {
    var s = b.s, I = b.e.i, ph = s.ph, m = s.mort >= 0 ? 1 : 0, vif = 1 - m, al = s.al, i; memoire(b, 24); var bouge = s.m2 = vers(s.m2 || 0, m ? 0 : lis(.25, 1.6, s.v), 2.4, dt), so = ress(b, 'so', m ? .02 : al ? mel(1, .72, bouge) : -.32 - .10 * bouge, m ? 15 : 17, m ? 4.4 : 5.6, dt), rec = ress(b, 'recul', 0, 45, 6, dt), rou = ress(b, 'roulis', 0, 45, 6, dt), fr = s.fr * vif, ar = s.ar * vif, r = 1.8;
    var up = Math.max(0, so), hx = (sin(t * .8 + ph) * .9 + sin(t * 1.7 + ph) * .25) * up * vif + rou * .7, hy = mel(-.55, 6.3, borne(so, -.4, 1.15)) + sin(t * 1.6 + ph) * .22 * up + ar * 1.1 + (m ? .9 : 0), hz = mel(4.6, 3.1, borne(so, 0, 1)) - ar * 2.0 - rec * 1.8 + (m ? 1.4 : 0);
    if (so < 0) hy += .55 * sin(s.S * .45 + t * .5) * lis(.1, .6, bouge) + .10 * sin(t * 1.1 + ph); if (fr > 0) { hx = mel(hx, J.x * .8, fr * .9); hy = mel(hy, borne(J.y + .8, 1.8, 6), fr * .9); hz = mel(hz, borne(J.z, 4, 9) - 2.7, fr * .9); }
    var ax = J.x - hx, ay = (J.y - .4) - hy, az = Math.max(1.5, J.z - hz), al2 = Math.hypot(ax, ay, az); ax /= al2; ay /= al2; az /= al2; var vis = borne(Math.max(al * up, fr), 0, 1) * vif; ax = mel(0, borne(ax, -.7, .7), vis); ay = mel(up * -.1 - .15 * m, borne(ay, -.75, .3), vis) + .30 * ar; az = Math.sqrt(Math.max(.15, 1 - ax * ax - ay * ay)); LG = 0;
    var C = [[hx, hy, hz], [hx - ax * 1.9, hy - ay * 1.9, hz - az * 1.9]]; if (up > .02 || fr > 0) { var k = Math.max(up, fr * .6); C.push([hx * .6, mel(hy - .6, hy + .55 + ar * .4, k), mel(hz - 4, hz - 3.4, k)], [hx * .25, mel(-.9, hy * .60, k), mel(-1.2, -.85, k)], [0, mel(-1.2, .1, k), mel(-3, -1.7, k)], [0, mel(-1.3, -2.1, k), -3.6]); } else C.push([0, hy * .8 - .5, 0], [0, -1.35, -3.6]); lisse(C, .7);
    for (i = 0; i < 34; i++) { var d = i * .7; chemin(b, 4.4 + d, rc); var on = .9 * lis(0, 4, d) * sin((s.S - d) * .5 + t * .15), bo = -1.55 + lis(0, 3, d) * (1 - .55 * lis(12, 22, d)) * (1.15 + .35 * bouge) * sin((s.S - d) * .62 - t * (.35 + .5 * al) + ph); v0.set(rc.x + rc.nx * on, 0, rc.z + rc.nz * on); if (i % 4 === 0) s['g' + i] = borne(sol(v0.x, v0.z, s.y), s.y - 2.5, s.y + 2.5); v0.y = s['g' + (i - i % 4)] + bo * r * .62; v0.applyMatrix4(Wi); pt(v0.x, v0.y, v0.z); }
    enfiler(b, 20, 1.25, null, function (i) { var q = 1 + .045 * sin(t * 2.6 - i * .75 + ph) * vif + .05 * fr * Math.exp(-Math.pow(i - 2 - s.k * 8, 2) * .3); return ech.set(q, q, 1); });
    var ou = ress(b, 'ou', vif * (.10 + .20 * al * up + .55 * ar + (s.k > 0 ? (s.k < .5 ? 1.15 : -.15) : 0) + .06 * sin(t * 1.9 + ph)) + m * .55, 170, 14, dt); q1.copy(b.qt); for (i = 0; i < 5; i++) { var a = TAU * i / 5, n = I['petale' + (i + 1)]; v0.copy(b.e.loc[n]).applyMatrix4(b.M[I.v0]); v3.set(-cos(a), sin(a), 0); q0.setFromAxisAngle(v3, Math.max(-.12, ou * (1 + .16 * sin(t * 2.7 + i * 2.1)) + .05 * sin(t * 3.3 + i * 1.7) * vif)); os(b, n, v0, q0.premultiply(q1)); }
    // le sable vole là où le corps crève la surface
    s.poudre -= dt * (1 + 2 * Math.abs(so - (s.so1 || so)) / Math.max(dt, .004) + 1.4 * bouge + 4 * fr); s.so1 = so; if (s.poudre < 0 && b.d < 80 && s.mort < 1 && ABY.surSable && (al > .1 || bouge > .2)) { s.poudre = 1.1; v0.set((Math.random() - .5) * 2.4, .3, -1.7 + Math.random() * 1.6).applyMatrix4(b.group.matrixWorld); ABY.surSable(v0.x, v0.y, v0.z, b); }
  }
  var FAIRE = { scorpion: scorpion, scarabee: scarabee, cobra: cobra, ver: ver };

  ABY.animerMonstres = function (dt, t, cam) {
    dt = Math.min(dt, .05); for (var i = 0; i < liste.length; i++) {
      var b = liste[i], g = b.group, h = g.parent; if (!g.visible || !h || !h.visible) continue; var p = b.source || h.position, d = b.d = Math.hypot((p.x || 0) - cam.x, (p.z || 0) - cam.z); if (d > 135) continue; b.im = (b.im || 0) + 1; b.at = (b.at || 0) + dt; if (d > 70 && b.im % 2) continue; var a = Math.min(b.at, .1); b.at = 0;
      if (a > 0) { lire(b, a); FAIRE[b.nom](b, a, t); } var niv = d > (ABY.mobile ? 24 : b.niv ? 48 : 54) ? 1 : 0; if (niv !== b.niv) { b.niv = niv; if (!niv && !b.geo[0]) b.geo[0] = habiller(b.nom, false); b.maille.geometry = b.geo[niv]; }
    }
  };
})();
