/* ABYDARA · les animaux : corps sculptés dans Blender, squelette, démarche calculée en direct.
   Chaque patte se pose vraiment au sol (cinématique inverse), le pelage est fait de vraies mèches quand on s'approche.
   Le jeu garde ses poignées d'avant (head.rotation, legs…) ; ici on lit surtout où va l'animal et à quelle vitesse. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2, G0 = 20;
  function lis(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function mel(a, b, t) { return a + (b - a) * t; }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function vers(v, but, k, dt) { return v + (but - v) * (1 - Math.exp(-k * dt)); }

  /* ---------- matières : tout est dans les sommets (couleur, poil, brillance, métal) ---------- */
  //             couleur    poil  rugueux métal plume
  var MAT = { poil: [null, 1, .82, 0, 0], poil2: [null, .75, .84, 0, 0], laine: [null, .9, .95, 0, 0], chair: [0xc79c88, .22, .75, 0, 0], corne: [0x7d6a54, .35, .46, 0, 0], sabot: [0x2b231c, .1, .5, 0, 0], nez: [0x2a1d19, 0, .34, 0, 0], sombre: [0x120d0a, 0, .5, 0, 0],
    oeil: [0x1d0f07, 0, .05, 0, 0], oeil_j: [0xd49a2c, 0, .06, 0, 0], oeil_a: [0x8f5216, 0, .06, 0, 0], oeil_v: [0x8dbb3c, 0, .06, 0, 0], bord: [0x1a120e, 0, .42, 0, 0], etoffe: [0xa8352c, .3, .88, 0, 0], etoffe2: [0xf0d28a, .3, .88, 0, 0], or: [0xf2b941, 0, .30, 1, 0], bec: [0xd99a2a, 0, .36, 0, 0],
    plume: [0x5a4634, 0, .78, 0, 1], plume2: [0x7d6246, 0, .8, 0, 1], plume3: [0x9a7a56, 0, .82, 0, 1] };
  var texPoils = null, uP = { aPoils: { value: null } };
  function bruitPoils() { // r : mèches longues ; g : pointes de poils ; b : touffes
    if (texPoils) return texPoils; var n = 512, d = new Uint8Array(n * n * 4), g = 11, al = function () { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; }, i, j, k, R = new Float32Array(n * n), B = new Float32Array(n * n), P = new Float32Array(n * n);
    for (i = 0; i < 9000; i++) { var x = al() * n, y = al() * n, l = 20 + al() * 60, w = .8 + al() * 1.6, h = .4 + al() * .6, dx = (al() - .5) * .35; for (k = 0; k < l; k++) for (j = -2; j <= 2; j++) { var q = ((Math.floor(y + k) % n) * n + ((Math.floor(x + j + dx * k) % n) + n) % n), v = h * Math.max(0, 1 - Math.abs(j) / w) * sin(k / l * PI); if (v > R[q]) R[q] = v; } }
    var C = 64, c = n / C; for (j = 0; j < C; j++) for (i = 0; i < C; i++) { var px = (i + .25 + al() * .5) * c, py = (j + .25 + al() * .5) * c, r = c * (.42 + al() * .16), hh = .55 + al() * .45; for (var b = -6; b <= 6; b++) for (var a = -6; a <= 6; a++) { var X = Math.floor(px + a), Y = Math.floor(py + b), e = Math.hypot(X + .5 - px, Y + .5 - py); if (e < r) { q = ((Y + n) % n) * n + (X + n) % n; P[q] = Math.max(P[q], (1 - e / r) * hh); } } }
    for (i = 0; i < 260; i++) { x = al() * n; y = al() * n; r = 14 + al() * 26; h = al(); for (b = -r; b <= r; b++) for (a = -r; a <= r; a++) { e = Math.hypot(a, b) / r; if (e < 1) { q = ((Math.floor(y + b) + n) % n) * n + (Math.floor(x + a) + n) % n; B[q] = mel(B[q], h, (1 - e * e) * .6); } } }
    for (i = 0; i < n * n; i++) { d[i * 4] = R[i] * 255; d[i * 4 + 1] = P[i] * 255; d[i * 4 + 2] = B[i] * 255; d[i * 4 + 3] = 255; }
    texPoils = new T.DataTexture(d, n, n); texPoils.wrapS = texPoils.wrapT = T.RepeatWrapping; texPoils.magFilter = T.LinearFilter; texPoils.minFilter = T.LinearMipmapLinearFilter; texPoils.generateMipmaps = true; texPoils.anisotropy = ABY.aniso || 4; texPoils.needsUpdate = true; uP.aPoils.value = texPoils; return texPoils;
  }
  // à plat sur la face dominante, le poil couché vers l'arrière et vers le bas
  var PLAN = ['vec2 aplat(vec3 p, vec3 a) { return a.x > a.y && a.x > a.z ? vec2(p.z * .8 - p.y * .6, p.z * .6 + p.y * .8) : a.y > a.z ? vec2(p.x, p.z) : vec2(p.x, p.y); }'].join('\n');
  var mats = null;
  function matieres() {
    if (mats) return mats; bruitPoils();
    var c = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: T.DoubleSide, envMapIntensity: .85 }), f = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, envMapIntensity: .8 });
    c.onBeforeCompile = function (s) {
      ABY.brancher(s); s.uniforms.aPoils = uP.aPoils;
      s.vertexShader = 'attribute vec4 aM; varying vec4 vM; varying vec3 vR0, vN0; varying vec2 vUp; varying float vFr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM; vFr = aM.w > .5 ? 1. : uv.x; vR0 = position * vFr; vN0 = normal; vUp = uv;').replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= vColor.rgb;');
      s.fragmentShader = '#ifndef USE_FOG\n uniform vec3 aSoleilDir, aSoleilCoul;\n#endif\nuniform sampler2D aPoils; varying vec4 vM; varying vec3 vR0, vN0; varying vec2 vUp; varying float vFr; float hMe;\n' + PLAN + '\n' + s.fragmentShader
        .replace('#include <color_fragment>', ['#include <color_fragment>', ' vec3 aN0 = abs(vN0); vec2 uM = aplat(vR0, aN0) * vec2(1.9, 1.15), gx = aplat(dFdx(vR0), aN0) * vec2(1.9, 1.15), gy = aplat(dFdy(vR0), aN0) * vec2(1.9, 1.15);',
          ' vec3 me = textureGrad(aPoils, uM, gx, gy).rgb; hMe = me.r; float tf = textureGrad(aPoils, uM * .31 + .4, gx * .31, gy * .31).b;',
          ' diffuseColor.rgb *= mix(1., (.70 + .62 * me.r) * (.86 + .28 * tf), vM.x);',
          ' if (vM.w > .01) { float ba = abs(vUp.x - .5); float br = .5 + .5 * sin((vUp.y * 34. - ba * 26.) * 3.1416); diffuseColor.rgb *= mix(1., (.86 + .16 * br) * (1. + .55 * smoothstep(.035, .0, ba)) * (.62 + .38 * smoothstep(.5, .36, ba)) * (1. - .30 * smoothstep(.62, 1., vUp.y)), vM.w); }'].join('\n'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.y + vM.x * (.12 - .22 * hMe), .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.z;')
        .replace('#include <normal_fragment_maps>', ['#include <normal_fragment_maps>', ' if (vM.x > .02) { float hx = textureGrad(aPoils, uM + gx, gx, gy).r - hMe, hy = textureGrad(aPoils, uM + gy, gx, gy).r - hMe;',
          '  vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition), r1 = cross(sY, normal), r2 = cross(normal, sX); float dt = dot(sX, r1) * faceDirection; normal = normalize(abs(dt) * normal - sign(dt) * (hx * r1 + hy * r2) * .017 / vFr * vM.x); }'].join('\n'))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float re = 1. - max(dot(normal, normalize(vViewPosition)), 0.); totalEmissiveRadiance += diffuseColor.rgb * aSoleilCoul * pow(re, 3.) * .35 * max(vM.x, vM.w * .6) * max(aSoleilDir.y + .1, 0.); }');
    }; c.defines = Object.assign(c.defines || {}, { USE_UV: '' }); c.customProgramCacheKey = function () { return 'bete'; };
    f.onBeforeCompile = function (s) { // le pelage : douze couches de peau, chaque poil s'affine jusqu'à sa pointe
      ABY.brancher(s); s.uniforms.aPoils = uP.aPoils; s.uniforms.aJoueur = ABY.u.aJoueur;
      s.vertexShader = 'uniform float aTemps, aVent; attribute vec4 aC; varying vec3 vR0, vN0; varying float vC, vLo, vFq;\n' + s.vertexShader.replace('#include <begin_vertex>', ['#include <begin_vertex>', ' vR0 = position * aC.z * 5.; vN0 = normal; vC = aC.x; float dc = length((modelViewMatrix * vec4(0., position.y, 0., 1.)).xyz); float lo = aC.y * .16 * smoothstep(13., 9., dc); vLo = lo; vFq = aC.z * 5.;',
        ' float so = sin(aTemps * 2.1 + position.z * 2.6 + position.x) * .5 + .5; transformed += normal * lo * aC.x * .9 + (vec3(0., -.85, -.62) + vec3(.35, 0., .2) * so * aVent * 1.5) * lo * aC.x * aC.x * .75;'].join('\n')).replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= vColor.rgb;');
      s.fragmentShader = '#ifndef USE_FOG\n uniform vec3 aSoleilDir, aSoleilCoul;\n#endif\nuniform sampler2D aPoils; varying vec3 vR0, vN0; varying float vC, vLo, vFq;\n' + PLAN + '\n' + s.fragmentShader
        .replace('#include <color_fragment>', ['#include <color_fragment>', ' vec3 aN0 = abs(vN0); vec2 uM = aplat(vR0, aN0) * 2.6, gx = aplat(dFdx(vR0), aN0) * 2.6, gy = aplat(dFdy(vR0), aN0) * 2.6; vec2 dv = vec2(0., vC * vLo * 1.3 * vFq); vec3 me = textureGrad(aPoils, uM + dv, gx * .7, gy * .7).rgb; float loin = smoothstep(.7, 2.4, (length(gx) + length(gy)) * 32.); me.g = mix(me.g, .34 + .16 * me.r, loin); float tf = textureLod(aPoils, uM * vec2(.55, .15) + .4, 1.).r;',
          ' if (vLo < .003 || me.g * (.82 + .5 * tf) < vC * .92 + .04) discard;', ' diffuseColor.rgb *= (.72 + .28 * vC) * (.86 + .34 * tf);'].join('\n'))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec3 V = normalize(vViewPosition); float re = 1. - max(dot(normal, V), 0.); totalEmissiveRadiance += diffuseColor.rgb * aSoleilCoul * (pow(re, 2.5) * .55 + pow(max(dot(-V, (viewMatrix * vec4(aSoleilDir, 0.)).xyz), 0.), 3.) * .6) * vC * max(aSoleilDir.y + .1, 0.); }');
    }; f.customProgramCacheKey = function () { return 'pelage'; };
    return (mats = { corps: c, pelage: f });
  }

  /* ---------- chargement ---------- */
  var esp = {};
  ABY.chargerBetes = function (noms) {
    if (typeof DecompressionStream === 'undefined') return Promise.resolve();
    var g = new T.GLTFLoader();
    return Promise.all(noms.map(function (nom) {
      return fetch('graphismes/modeles/' + nom + '.glb.gz').then(function (r) { if (!r.ok) throw new Error(nom + ' ' + r.status); return r.arrayBuffer(); })
        .then(function (b) { var t = new Uint8Array(b, 0, 2); return t[0] === 0x1f && t[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; })
        .then(function (b) { return g.parseAsync(b, ''); }).then(function (r) {
          r.scene.traverse(function (m) {
            if (!m.isMesh) return; var q = m, n; while (q && !(n = q.userData.name)) q = q.parent; if (!m.isSkinnedMesh && q.parent && q.parent !== r.scene && q.parent.userData.name && !/_os$/.test(q.parent.userData.name)) n = q.parent.userData.name; if (m.isSkinnedMesh && m.parent.isGroup && m.parent.userData.name && !/_os$/.test(m.parent.userData.name)) n = m.parent.userData.name;
            if (!m.isSkinnedMesh) { m.updateMatrix(); (ABY.pieces[n] = ABY.pieces[n] || []).push({ geo: m.geometry, mat: m.material.name }); return; }
            var loin = /_l$/.test(n), k = n.replace(/_l$/, ''), e = esp[k] = esp[k] || { fin: [], loin: [], os: null };
            if (!e.os) { var v = new T.Vector3(), M = new T.Matrix4(), ix = {}; e.i = ix; e.os = m.skeleton.bones.map(function (b, i) { ix[b.userData.name || b.name] = i; M.copy(m.skeleton.boneInverses[i]).invert(); v.setFromMatrixPosition(M); return { n: b.userData.name || b.name, p: b.parent && b.parent.isBone ? (b.parent.userData.name || b.parent.name) : null, r: v.clone() }; }); }
            (loin ? e.loin : e.fin).push({ g: m.geometry, m: m.material.name.replace(/\.\d+$/, '') });
          });
        }).catch(function (e) { console.warn('animaux absents :', nom, e.message); });
    }));
  };
  ABY.aBete = function (nom) { return !!(esp[nom] && esp[nom].fin.length && esp[nom].loin.length); };

  /* ---------- habillage : une seule maille par animal ; ceux de même couleur la partagent ---------- */
  var tenues = {}, col = new T.Color(), FIN = { chevre: 1.15, mouton: 1.15, chien: 2.1, chat: 3.4, ibis: 1.6 }; // finesse du poil
  var LONG = { // longueur du poil selon l'endroit (en unités du jeu, divisé par .16)
    dromadaire: function (x, y, z, ny, m, bat) { if (bat && Math.abs(z + .28) < 1.02 && y > 2.3) return .004; var l = .032; l = mel(l, .125, lis(3.65, 4.05, y) * lis(1.3, .8, Math.abs(z + .3)) * (z < 1.6 ? 1 : 0)); if (z > 1.5) l = Math.max(l, .13 * lis(.2, -.6, ny) * lis(4.2, 3.4, y) * lis(1.5, 2.1, z)); if (z < 1.45 && z > .7) l = Math.max(l, .06 * lis(2, 2.6, y) * lis(3.3, 2.8, y)); l *= lis(.9, 2.0, y) * .8 + .2; if (z > 3.0 && y > 4.3) l *= .30; if (z < -2.05 && y < 2.2) l = .11; return l; },
    chevre: function (x, y, z, ny) { var l = mel(.05, .115, lis(.2, -.7, ny)) * lis(.55, .95, y); if (z > .85) l *= .30; if (z > 1.08 && y > 1.6) l = .005; if (Math.abs(x) < .06 && ny > .7 && z < .6) l = .075; return l + .010; },
    mouton: function (x, y, z, ny, m) { return m === 'laine' ? .030 : z > 1.25 ? .003 : .010; },
    chien: function (x, y, z) { return z > .93 && y > 1.4 ? .002 : z < -.7 ? .022 : .0095 * lis(.1, .5, y) + .002; },
    chat: function (x, y, z) { return z > .385 && y > .6 ? .002 : z < -.36 ? .022 : .015 * lis(.05, .25, y) + .002; } };
  function habiller(nom, loin, coul, coquilles, bat) {
    var L = esp[nom][loin ? 'loin' : 'fin'], n = 0, ni = 0, lg = LONG[nom]; if (coquilles) L = L.filter(function (p) { return p.m === 'poil' || p.m === 'poil2' || p.m === 'laine'; });
    L.forEach(function (p) { n += p.g.attributes.position.count; ni += p.g.index.count; });
    var K = coquilles || 1, P = new Float32Array(n * 3 * K), N = new Int8Array(n * 4 * K), C = new Uint8Array(n * 4 * K), A = new Uint8Array(n * 4 * K), fq = FIN[nom] || 1, I = new Uint8Array(n * 4 * K), W = new Uint8Array(n * 4 * K), U = coquilles ? null : new Float32Array(n * 2), X = [], o = 0, srgb = new T.Color();
    L.forEach(function (p) {
      var a = p.g.attributes, k = a.position.count, d = MAT[p.m] || MAT.poil, ix = p.g.index.array; if (!MAT[p.m]) console.warn('matière d’animal inconnue', p.m); col.set(coul[p.m] != null ? coul[p.m] : d[0] == null ? 0x9a7a56 : d[0]);
      for (var i = 0; i < k; i++) {
        var x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i), ny = a.normal.getY(i), cre = bat ? .10 * lis(1.12, .85, Math.abs(z + .25)) * lis(2.7, 3.3, y) : 0, li = coquilles ? borne(lg(x, y, z, ny, p.m, bat) / .16, 0, 1) : 0, wi = [0, 1, 2, 3].map(function (j) { return a.skinWeight.getComponent(i, j); }), som = wi[0] + wi[1] + wi[2] + wi[3] || 1;
        srgb.setRGB(Math.min(1, col.r * (a.color ? a.color.getX(i) : 1)), Math.min(1, col.g * (a.color ? a.color.getY(i) : 1)), Math.min(1, col.b * (a.color ? a.color.getZ(i) : 1)));
        for (var c = 0; c < K; c++) {
          var v = o + i + c * n, r = 255; P[v * 3] = x - a.normal.getX(i) * cre; P[v * 3 + 1] = y - ny * cre; P[v * 3 + 2] = z; N[v * 4] = a.normal.getX(i) * 127; N[v * 4 + 1] = ny * 127; N[v * 4 + 2] = a.normal.getZ(i) * 127;
          C[v * 4] = Math.sqrt(srgb.r) * 255; C[v * 4 + 1] = Math.sqrt(srgb.g) * 255; C[v * 4 + 2] = Math.sqrt(srgb.b) * 255; C[v * 4 + 3] = 255;
          if (coquilles) { A[v * 4] = (c + 1) / K * 255; A[v * 4 + 1] = li * 255; A[v * 4 + 2] = fq * 51; } else { A[v * 4] = d[1] * 255; A[v * 4 + 1] = d[2] * 255; A[v * 4 + 2] = d[3] * 255; A[v * 4 + 3] = d[4] * 255; if (!d[4]) U[v * 2] = fq; else if (a.uv) { U[v * 2] = a.uv.getX(i); U[v * 2 + 1] = a.uv.getY(i); } }
          for (var j = 0; j < 4; j++) { I[v * 4 + j] = a.skinIndex.getComponent(i, j); if (j) { var q = Math.round(wi[j] / som * 255); W[v * 4 + j] = q; r -= q; } } W[v * 4] = Math.max(0, r);
        }
      }
      for (i = 0; i < ix.length; i += 3) { if (coquilles && A[(o + ix[i]) * 4 + 1] + A[(o + ix[i + 1]) * 4 + 1] + A[(o + ix[i + 2]) * 4 + 1] < 6) continue; X.push(ix[i] + o, ix[i + 1] + o, ix[i + 2] + o); }
      o += k;
    });
    var nx = X.length, Y = n * K > 65535 ? new Uint32Array(nx * K) : new Uint16Array(nx * K); for (var c = 0; c < K; c++) for (var i = 0; i < nx; i++) Y[c * nx + i] = X[i] + c * n;
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); if (U) g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute(coquilles ? 'aC' : 'aM', new T.BufferAttribute(A, 4, true)); g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.setIndex(new T.BufferAttribute(Y, 1));
    return g;
  }

  /* ---------- tempérament de chaque espèce ---------- */
  // broute : [thorax, cou bas, cou haut, tête] ; amble : 1 = les deux pattes du même côté ensemble
  var SP = {
    dromadaire: { h: 2.95, amble: .85, lever: .30, broute: [.08, .60, 1.16, -.62], ray: 3.2, queue: [.0, .10, .05], noeud: .075, lourd: 1, regard: .8, coq: 10 },
    chevre: { h: 1.28, amble: 0, lever: .16, broute: [.24, 1.05, .30, -.55], ray: 1.7, queue: [-.1, .1], noeud: .05, lourd: .4, regard: .9, coq: 14 },
    mouton: { h: 1.28, amble: 0, lever: .13, broute: [.24, 1.05, .30, -.55], ray: 1.7, queue: [0, 0], noeud: .05, lourd: .5, regard: .7, coq: 9 },
    chien: { h: 1.02, amble: 0, lever: .15, broute: [.1, .9, .5, .2], ray: 1.5, queue: [.05, 0, 0], noeud: .03, lourd: .2, regard: 1, assis: [.56, -.64, .19, .36], coq: 8 },
    chat: { h: .46, amble: 0, lever: .06, broute: [.1, .9, .5, .2], ray: .9, queue: [.05, 0, 0], noeud: .015, lourd: .1, regard: 1, assis: [.21, -.72, .10, .15], coq: 9 }
  };
  function ang(y, z) { return Math.atan2(-z, -y); }
  function vecteur(a, b) { return { l: Math.hypot(b.y - a.y, b.z - a.z), a: ang(b.y - a.y, b.z - a.z), y: b.y - a.y, z: b.z - a.z }; }
  function preparer(nom) {
    var e = esp[nom]; if (e.pret) return e; e.pret = true; e.pa = e.os.map(function (b) { return b.p == null ? -1 : e.i[b.p]; }); e.inv = e.os.map(function (b) { return new T.Matrix4().makeTranslation(-b.r.x, -b.r.y, -b.r.z); });
    e.loc = e.os.map(function (b, i) { return e.pa[i] < 0 ? b.r.clone() : b.r.clone().sub(e.os[e.pa[i]].r); }); e.ordre = []; var vu = {}; while (e.ordre.length < e.os.length) e.os.forEach(function (b, i) { if (!vu[i] && (e.pa[i] < 0 || vu[e.pa[i]])) { vu[i] = 1; e.ordre.push(i); } });
    e.corps = e.ordre.filter(function (i) { return !/^a[vr][DG]\d$/.test(e.os[i].n); });
    e.pattes = [['avG', 1], ['avD', 1], ['arG', 0], ['arD', 0]].filter(function (q) { return e.i[q[0] + '1'] != null; }).map(function (q) {
      var J = [1, 2, 3, 4].map(function (k) { return e.i[q[0] + k]; }), R = J.map(function (i) { return e.os[i].r; }), bout = R[3].clone(); bout.y = .02; bout.z += R[3].y * .8; // la pointe du pied
      var s1 = vecteur(R[0], R[1]), s2 = vecteur(R[1], R[2]), s3 = vecteur(R[2], R[3]), s4 = vecteur(R[3], bout), k = vecteur(R[0], R[2]), d = s1.a - k.a; d = Math.atan2(sin(d), cos(d));
      return { n: q[0], av: q[1], J: J, pa: e.pa[J[0]], loc: e.loc[J[0]], h0: R[0], bout: bout, s: [s1, s2, s3, s4], sens: d < 0 ? -1 : 1, phi0: ang(R[3].y - R[0].y, R[3].z - R[0].z) };
    }); return e;
  }

  var betes = ABY.betes = [], ea = new T.Euler(), qa = new T.Quaternion(), va = new T.Vector3(), vb = new T.Vector3(), un = new T.Vector3(1, 1, 1), ech = new T.Vector3(), ma = new T.Matrix4(), IDENT = new T.Matrix4();
  /* o : couleur(s) { poil, poil2, laine, etoffe… }, echelle */
  ABY.bete = function (nom, o) {
    o = o || {}; var m = matieres(), e = preparer(nom), coul = o.couleurs || {}, cle = nom + (o.bat ? '+' : '') + JSON.stringify(coul), t = tenues[cle]; if (!t) t = tenues[cle] = { loin: habiller(nom, true, coul, 0, o.bat), fin: null, pelage: null };
    var g = new T.Group(), b = { group: g, nom: nom, sp: SP[nom], bat: !!o.bat, e: e, coul: coul, tenue: t, head: new T.Object3D(), neck: new T.Object3D(), tail: new T.Object3D(), body: new T.Object3D(), load: new T.Object3D(), ears: [new T.Object3D(), new T.Object3D()], legs: [0, 1, 2, 3].map(function () { return new T.Object3D(); }), neuf: true };
    b.os = e.os.map(function () { var q = new T.Bone(); q.matrixAutoUpdate = false; g.add(q); return q; }); b.M = b.os.map(function (q) { return q.matrix; }); b.rot = e.os.map(function () { return [0, 0, 0]; });
    b.sk = new T.Skeleton(b.os, e.inv); b.maille = new T.SkinnedMesh(t.loin, m.corps); b.maille.bind(b.sk, IDENT); b.maille.castShadow = b.maille.receiveShadow = true; b.boule = new T.Sphere(new T.Vector3(0, b.sp ? b.sp.h * .9 : .5, 0), b.sp ? b.sp.ray * 1.25 : 4); b.maille.boundingSphere = b.boule; g.add(b.maille);
    if (o.echelle) g.scale.setScalar(o.echelle); b.s = { c: Math.random(), v: 0, x: null, z: null, yaw: 0, tour: 0, w: 0, br: 0, as: 0, repos: 0, ty: 0, tx: 0, ph: Math.random() * 100, n: betes.length, q: [0, 0, 0], qv: 0, sols: [0, 0, 0, 0], bas: 0, pente: 0, ch: 0, chv: 0, cp: 0, cpv: 0, att: 0, loin: 1, ra: 0, vz: 0, f: [0, 0, 0] };
    betes.push(b); return b;
  };
  /* le bât complet, fondu en quatre mailles (tissus, bois, métal, terre) */
  var bats = {}, matBat = null, FB = { etoffe: ['T'], etoffe2: ['T'], toile: ['T', 0xd9c19a], corde: ['T', 0xb08a55], bois: ['B', 0xf0cda0], bois_sombre: ['B', 0xa67c56], or: ['M', 0xf2b941], bronze: ['M', 0xb58a4c], terre_peinte: ['E', 0x2f6f86] };
  ABY.batDromadaire = function (c1, c2) {
    var cle = c1 + '_' + c2, par = {}, g = new T.Group();
    if (!matBat) matBat = { T: ABY.matiere('tissu', { rep: [3.5, 3.5], relief: .8, vertexColors: true, side: T.DoubleSide }), B: ABY.matiere('bois', { vertexColors: true }), M: ABY.matiere('metal', { metal: 1, rug: .9, vertexColors: true }), E: ABY.matiere('enduit', { relief: .4, rug: .55, vertexColors: true }) };
    if (!bats[cle]) {
      ABY.pieces.dromadaire_charge.forEach(function (p) { var f = FB[p.mat.replace(/\.\d+$/, '')] || FB.toile, a = p.geo.attributes, n = a.position.count, C = new Float32Array(n * 3), q = new T.BufferGeometry(), i; col.set(p.mat.indexOf('etoffe2') === 0 ? c2 : p.mat.indexOf('etoffe') === 0 ? c1 : f[1] == null ? 0xffffff : f[1]); for (i = 0; i < n; i++) { C[i * 3] = col.r * a.color.getX(i); C[i * 3 + 1] = col.g * a.color.getY(i); C[i * 3 + 2] = col.b * a.color.getZ(i); } q.setAttribute('position', a.position); q.setAttribute('normal', a.normal); q.setAttribute('uv', a.uv); q.setAttribute('color', new T.BufferAttribute(C, 3)); q.setIndex(p.geo.index); (par[f[0]] = par[f[0]] || []).push(q); });
      bats[cle] = Object.keys(par).map(function (k) { return [k, par[k].length > 1 ? T.BufferGeometryUtils.mergeGeometries(par[k], false) : par[k][0]]; });
    }
    bats[cle].forEach(function (b) { var m = new T.Mesh(b[1], matBat[b[0]]); m.castShadow = m.receiveShadow = true; g.add(m); }); return g;
  };
  /* un chargement posé sur le dos : il tangue avec un temps de retard */
  ABY.charger_bete = function (b, objet) { objet.matrixAutoUpdate = false; b.group.add(objet); b.fardeau = objet; return objet; };

  function posee(b, i, x, y, z, dx, dy, dz, sc) { // rotation d'un os par rapport à son parent
    var e = b.e, pa = e.pa[i]; ea.set(x, y, z, 'YXZ'); qa.setFromEuler(ea); va.copy(e.loc[i]); if (dx) va.x += dx; if (dy) va.y += dy; if (dz) va.z += dz; b.M[i].compose(va, qa, sc || un); if (pa >= 0) b.M[i].premultiply(b.M[pa]); b.os[i].matrixWorldNeedsUpdate = true;
  }
  var F = { z: 0, y: 0, a: 0, f: 0, sol: 0 };
  function pas(u, S, du, lev) {
    if (u < du) { var q = u / du; F.z = S * (.5 - q); F.y = 0; F.a = .75 * lis(.74, 1, q) - .10 * (1 - lis(0, .12, q)); F.f = .10 * lis(.8, 1, q); F.sol = 1; return; }
    var s = (u - du) / (1 - du), m = -S * (1 - du) / du, s2 = s * s, s3 = s2 * s, h = S * .5; F.z = (2 * s3 - 3 * s2 + 1) * -h + (s3 - 2 * s2 + s) * m + (-2 * s3 + 3 * s2) * h + (s3 - s2) * m; F.y = lev * sin(PI * Math.pow(s, .82)); F.f = sin(PI * Math.pow(s, .70)); F.a = mel(.75, -.10, lis(.25, .95, s)) + .35 * F.f; F.sol = 0;
  }
  var DEC = [.25, .75, 0, .5], TROT = [.5, 1, 0, .5], AMB = [.12, .62, 0, .5];
  function patte(b, L, k, zf, yf, a, flex, plat, yaw) {
    var M = b.M, H = va.copy(L.loc).applyMatrix4(M[L.pa]), hy = H.y, hz = H.z, hx = H.x, s = L.s, ca = cos(a), sa = sin(a);
    var fy = L.bout.y + yf - (s[3].y * ca - s[3].z * sa), fz = L.bout.z + zf - (s[3].y * sa + s[3].z * ca), phi = ang(fy - hy, fz - hz) - L.phi0, be = mel(phi * (L.av ? .95 : .55) + flex, plat - s[2].a, L.av ? 0 : b.s.as);
    var a3 = s[2].a + be, ky = fy + cos(a3) * s[2].l, kz = fz + sin(a3) * s[2].l, dy = ky - hy, dz = kz - hz, d = Math.hypot(dy, dz), l1 = s[0].l, l2 = s[1].l, th = ang(dy, dz), D = borne(d, Math.abs(l1 - l2) * 1.05 + .01, (l1 + l2) * .998), c = borne((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), a1 = th + L.sens * Math.acos(c), ey = hy - cos(a1) * l1, ez = hz - sin(a1) * l1;
    if (D !== d) { ky = hy - cos(th) * D; kz = hz - sin(th) * D; } var a2 = ang(ky - ey, kz - ez), gy = ky - cos(a3) * s[2].l, gz = kz - sin(a3) * s[2].l, dx = (L.bout.x - L.h0.x) + (L.h0.x - hx) * .85;
    os1(b, L.J[0], hx, hy, hz, a1 - s[0].a, yaw); os1(b, L.J[1], hx + dx * .3, ey, ez, a2 - s[1].a, yaw * .6); os1(b, L.J[2], hx + dx * .7, ky, kz, be, 0); os1(b, L.J[3], hx + dx, gy, gz, a, 0);
  }
  function os1(b, i, x, y, z, a, yw) { ea.set(a, 0, yw || 0, 'XYZ'); qa.setFromEuler(ea); vb.set(x, y, z); b.M[i].compose(vb, qa, un); b.os[i].matrixWorldNeedsUpdate = true; }

  function poser(b, dt, t, dist) {
    var g = b.group, s = b.s, e = b.e, sp = b.sp, I = e.i, sc = g.scale.x || 1, X = g.position.x, Z = g.position.z, yaw = g.rotation.y, ph = s.ph;
    if (s.x === null || dt <= 0) { s.x = X; s.z = Z; s.yaw = yaw; } var dx = X - s.x, dz = Z - s.z, d = Math.hypot(dx, dz); if (d > 3) d = 0; s.x = X; s.z = Z;
    s.v = vers(s.v, Math.min(20, d / Math.max(dt, .004)) / sc, 9, dt); if (s.v < .03) s.v = 0; var dy = yaw - s.yaw; dy = Math.atan2(sin(dy), cos(dy)); s.yaw = yaw; s.tour = vers(s.tour, borne(dy / Math.max(dt, .004), -5, 5), 6, dt);
    var v = Math.max(s.v, Math.min(sp.h * .7, Math.abs(s.tour) * sp.h * .35)), vh = v / Math.sqrt(G0 * sp.h), w = s.w = vers(s.w, lis(.02, .12, vh), 7, dt), tr = lis(.62, .95, vh) * (1 - sp.amble), D = sp.h * Math.max(.70, 2.0 * Math.sqrt(vh) + .35 * tr), du = mel(.66, .46, lis(.55, 1, vh)), S = Math.min(D * du, sp.h * 1.05);
    if (vh > .015) s.c = (s.c + v * dt / D) % 1; var c = s.c, w4 = TAU * 2 * c, w2 = TAU * c, re = 1 - w, i, L;
    // au repos : brouter, s'asseoir, regarder qui passe
    s.repos = s.v > .05 ? 0 : s.repos + dt; var hx = b.head.rotation.x, br = s.br = vers(s.br, b.paisible === false || !sp.broute || sp.assis ? 0 : lis(.16, .46, hx) * re, 1.7, dt), as = s.as = vers(s.as, sp.assis && s.repos > 2.6 + (ph % 3) ? 1 : 0, sp.assis && s.v > .05 ? 9 : 3.4, dt), J = ABY.u.aJoueur.value, jx = J.x - X, jz = J.z - Z, jd = Math.hypot(jx, jz), voit = jd < sp.h * 5 + 4 && jd > .4 ? Math.atan2(jx, jz) - yaw : 9; voit = Math.atan2(sin(voit), cos(voit));
    var att = jd < sp.h * 5 + 4 && Math.abs(voit) < 1.7 && sin(t * .37 + ph) > -.25 ? sp.regard * (1 - br * .8) : 0, but = att ? borne(voit, -1.15, 1.15) * att : (sin(t * .31 + ph * 1.7) * .55 + sin(t * .83 + ph) * .18) * mel(.35, 1, re) + b.head.rotation.y * .4; s.ty = vers(s.ty, but, 2.6, dt); s.tx = vers(s.tx, att && jd < 9 ? borne(-(J.y + 2.6 - g.position.y - sp.h * 1.6 * sc) / Math.max(jd, 2), -.4, .4) : 0, 3, dt);
    // le sol sous chaque sabot
    if (ABY.sol && dist < 26) { var cy = cos(yaw), sy = sin(yaw), o; for (i = 0; i < e.pattes.length; i++) { L = e.pattes[i]; o = ABY.sol(X + (L.bout.x * cy + L.bout.z * sy) * sc, Z + (-L.bout.x * sy + L.bout.z * cy) * sc, g.position.y) - g.position.y; o = Math.abs(o) > .9 || Math.abs(o) < .015 ? 0 : o / sc; s.sols[i] = vers(s.sols[i], borne(o, -sp.h * .3, sp.h * .3), 10, dt); } }
    var av = (s.sols[0] + s.sols[1]) / 2, ar = (s.sols[2] + s.sols[3]) / 2, base = e.pattes[0].bout.z - e.pattes[2].bout.z; s.pente = vers(s.pente, Math.atan2(av - ar, base) * .85, 8, dt); s.bas = vers(s.bas, Math.min(av, ar) * .7 + (av + ar) * .15, 8, dt);
    // tronc
    var sq = S * .5 / sp.h, chute = sp.h * (1 - Math.sqrt(Math.max(.2, 1 - sq * sq))) * .72 * w + sp.h * .012, bob = -cos(w4 - .5) * sp.h * mel(.008, .030, tr) * w, roulis = sin(w2 + .4) * mel(.020, .060, sp.amble) * w * (1 - tr), lac = sin(w2) * .055 * w, so = sin(t * mel(1.5, 1.1, sp.lourd) + ph), tour = borne(s.tour * .16, -.35, .35), hanche = sin(t * .29 + ph) * re * (1 - as), A = sp.assis || [0, 0, 0, 0];
    posee(b, I.racine, -s.pente + A[1] * as + .012 * sin(w4) * w, -lac * .6 - tour * .5, roulis + hanche * .022, hanche * sp.h * .015, bob - chute + s.bas - A[0] * as - br * sp.h * .015, A[2] * as);
    posee(b, I.dos, .010 * sin(w4 + 1) * w + .10 * as, lac * .5 + tour * .5, -roulis * .35); ech.set(1 + so * .012, 1 + so * .009, 1); posee(b, I.thorax, sp.broute[0] * br + .16 * as - .008 * sin(w4) * w, lac * .6 + tour * .6, -roulis * .5 - hanche * .015, 0, 0, 0, ech);
    // cou et tête : contrebalancent le pas, broutent, suivent du regard ; la tête reste d'aplomb
    var nd = sin(w4 + 1.1) * sp.noeud * w, ty = s.ty, mache = br > .5 ? sin(t * 7 + ph) * .035 * (sin(t * .9 + ph) > -.3 ? 1 : 0) : 0, che = br * sin(t * .5 + ph) * .16, comp = -A[1] * as * .30 - .10 * as;
    posee(b, I.cou1, sp.broute[1] * br + nd + s.pente * .4 + comp - .10 * tr + s.tx * .25 + so * .012, ty * .30 + tour * .8 + che, 0); posee(b, I.cou2, sp.broute[2] * br - nd * .5 + comp + s.tx * .25 - .05 * sin(t * .47 + ph) * re, ty * .34 + tour * .3 + che * .5, 0); posee(b, I.tete, sp.broute[3] * br - nd * .8 + s.pente * .4 + comp * .9 + s.tx * .5 + mache + sin(t * .61 + ph) * .04 * re, ty * .42, ty * -.10 + sin(t * .23 + ph) * .05 * re);
    // oreilles : elles pivotent vers ce qui intéresse, et chassent les mouches
    for (i = 0; i < 2; i++) { var or = I[i ? 'oreilleG' : 'oreilleD'], cote = i ? 1 : -1, fr = Math.pow(Math.max(0, sin(t * (1.1 + i * .13) + ph + i * 2.4)), 30) * sin(t * 34) * .45; if (or != null) posee(b, or, -.20 * tr + fr * .6 - .12 * br, cote * (att ? .25 : -.15 + .3 * sin(t * .4 + ph + i * 2)), fr * cote - .15 * tr * cote); }
    // queue : un fouet à trois segments, chaque segment suit le précédent
    var ql = sin(t * (b.nom === 'chien' ? mel(5.5, 13, att ? 1 : w * .4) : b.nom === 'chat' ? 1.1 : 2.3) + ph), qa_ = b.nom === 'chien' ? .30 + .30 * (att ? 1 : 0) : b.nom === 'chat' ? .30 : .16 + .55 * Math.pow(Math.max(0, sin(t * .43 + ph)), 6), but1 = ql * qa_ - s.tour * .10 + lac * 2, lv = b.nom === 'chat' ? mel(.45, .62, w) : b.nom === 'chien' ? .25 + .35 * w + .3 * att - A[1] * as * -.6 : -.10 * w - .25 * tr;
    s.f[0] = vers(s.f[0], but1, 16, dt); s.f[1] = vers(s.f[1], s.f[0], 11, dt); s.f[2] = vers(s.f[2], s.f[1], 9, dt); for (i = 0; i < 3; i++) { var qi = I['queue' + (i + 1)]; if (qi == null) break; if (b.nom === 'dromadaire') posee(b, qi, .10 * w + .05 * sin(w4 + i), 0, s.f[i] * (.7 + i * .3)); else { var lq = lv * (i ? .45 : 1), yq = s.f[i] * (.9 + i * .35); if (b.nom === 'chat') { lq = mel(lq, i ? i === 1 ? -.20 : -.95 : .60, as); yq = mel(yq, .55 + yq * .3, as); } posee(b, qi, lq, yq, 0); } }
    // pattes
    var lev = sp.lever * mel(1, 1.9, tr) * (.4 + .6 * lis(0, .3, vh)), n = 0;
    for (i = 0; i < 4; i++) {
      L = e.pattes[i]; var de = mel(mel(DEC[i], AMB[i], sp.amble), TROT[i], tr), u = (c + de) % 1; pas(u, S, du, lev); var zi = L.av ? br * sp.h * (i ? .10 : -.06) + sin(ph + i) * .03 * sp.h : sin(ph * 2 + i) * .035 * sp.h, z = mel(zi * (1 - as), F.z, w), y = F.y * w + s.sols[i], a = F.a * w, f = F.f * w * (L.av ? .82 : .62) * mel(1, 1.2, tr);
      if (!L.av && as > .01) { z = mel(z, A[3], as); a *= 1 - as; } if (L.av && as > .01) z += as * sp.h * .06;
      patte(b, L, i, z, y, a, f, -1.38, (L.bout.x > 0 ? 1 : -1) * (.02 + (L.av ? 0 : .12 * as)));
      if (F.sol && w > .5 && !s['p' + i] && dist < 30 && ABY.surSabot) ABY.surSabot(b, L, S, sc, vh); s['p' + i] = F.sol;
    }
    // le chargement : un pendule amorti accroché au dos
    if (b.fardeau) { var ac = -roulis * 2.2 - s.tour * .10, k = 26, am = 3.2; s.chv += (-(s.ch - ac * .35) * k - s.chv * am) * dt; s.ch += s.chv * dt; s.cpv += (-(s.cp - sin(w4) * .03 * w) * k - s.cpv * am) * dt; s.cp += s.cpv * dt; s.ch = borne(s.ch, -.16, .16); s.cp = borne(s.cp, -.1, .1); var r0 = e.os[I.dos].r; ea.set(s.cp, 0, s.ch, 'XYZ'); qa.setFromEuler(ea); va.set(0, Math.abs(s.ch) * .10, 0); ma.compose(va, qa, un); b.fardeau.matrix.copy(b.M[I.dos]).multiply(IN1.makeTranslation(-r0.x, -r0.y, -r0.z)).multiply(IN2.makeTranslation(0, 3.2, 0)).multiply(ma).multiply(IN3.makeTranslation(0, -3.2, 0)); b.fardeau.matrixWorldNeedsUpdate = true; }
  }
  var IN1 = new T.Matrix4(), IN2 = new T.Matrix4(), IN3 = new T.Matrix4();

  /* ---------- oiseaux : l'aile se déplie en descendant et se replie en remontant ---------- */
  function voler(b, dt, t) {
    var I = b.e.i, s = b.s, f = b.wings ? b.wings[1].pivot.rotation.z : sin(t * 5 + s.ph) * .5, v = (f - s.vz) / Math.max(dt, .004); s.vz = f; s.f[0] = vers(s.f[0], f, 40, dt); s.f[1] = vers(s.f[1], f * 1.05, 16, dt); s.f[2] = vers(s.f[2], f * 1.1, 9, dt); s.ra = vers(s.ra, lis(.3, 3.5, v), 12, dt); var re = s.ra;
    posee(b, I.racine, -.04 * v * .1, 0, 0, 0, -f * .10); posee(b, I.thorax, 0, 0, 0); posee(b, I.tete, .10 + sin(t * .5 + s.ph) * .12, sin(t * .37 + s.ph) * .35, -(b.group.rotation.z || 0) * .6); posee(b, I.queue, .06 + .05 * sin(t * .9 + s.ph), 0, sin(t * .6 + s.ph) * .22);
    [-1, 1].forEach(function (c) { var k = c < 0 ? 'D' : 'G'; posee(b, I['aile1' + k], 0, c * re * .22, c * (s.f[0] + .06)); posee(b, I['aile2' + k], 0, c * re * -.55, c * ((s.f[1] - s.f[0]) * 1.1 - .05 - re * .25)); posee(b, I['aile3' + k], 0, c * re * .75, c * ((s.f[2] - s.f[1]) * 1.3 + .10)); });
  }
  /* ---------- l'ibis : marche dans l'eau peu profonde, sonde la vase, s'écarte quand on approche ---------- */
  function arpenter(b, dt, t) {
    var I = b.e.i, s = b.s, g = b.group, J = ABY.u.aJoueur.value, z = b.zone; s.att2 = (s.att2 || 0) - dt; var dj = Math.hypot(J.x - g.position.x, J.z - g.position.z), peur = dj < 5.5;
    if (z && (s.att2 <= 0 || (peur && !s.fuite))) { s.fuite = peur; var a = peur ? Math.atan2(g.position.x - J.x, g.position.z - J.z) + (Math.random() - .5) : Math.random() * TAU, r = peur ? 5 : 1 + Math.random() * 2.5, bx = g.position.x + sin(a) * r, bz = g.position.z + cos(a) * r; if (!z.ok || z.ok(bx, bz)) { s.bx = bx; s.bz = bz; } s.att2 = peur ? 1.2 : 3 + Math.random() * 6; }
    var v = 0; if (s.bx != null) { var dx = s.bx - g.position.x, dz = s.bz - g.position.z, d = Math.hypot(dx, dz); if (d > .12) { var cap = Math.atan2(dx, dz) - g.rotation.y; cap = Math.atan2(sin(cap), cos(cap)); g.rotation.y += borne(cap, -dt * 4, dt * 4); v = (peur || s.fuite ? 2.6 : .9) * lis(1.3, .3, Math.abs(cap)); var nx = g.position.x + sin(g.rotation.y) * v * dt, nz = g.position.z + cos(g.rotation.y) * v * dt; if (!z.ok || z.ok(nx, nz)) { g.position.x = nx; g.position.z = nz; } else s.bx = null; } else s.fuite = false; }
    if (z && z.sol) g.position.y = vers(g.position.y, z.sol(g.position.x, g.position.z), 10, dt); s.v = vers(s.v, v, 8, dt); s.c = (s.c + s.v * dt / 1.05) % 1; var w = lis(.05, .5, s.v), c = TAU * s.c, pe = s.br = vers(s.br, v < .1 && !peur && sin(t * .7 + s.ph) > .1 ? 1 : 0, 3, dt), pi = pe * (.12 * Math.max(0, sin(t * 6 + s.ph)));
    posee(b, I.racine, .30 * pe + .05 * sin(c * 2) * w, 0, .03 * sin(c) * w, 0, -Math.abs(cos(c)) * .02 * w - .03 * pe); posee(b, I.thorax, .22 * pe, 0, 0); var av = sin(c * 2) * .16 * w; posee(b, I.cou1, .95 * pe + pi + av, 0, 0); posee(b, I.cou2, .95 * pe - av * 1.6 + pi, sin(t * .5 + s.ph) * .3 * (1 - pe), 0); posee(b, I.tete, -.35 * pe + av * .6, sin(t * .5 + s.ph) * .5 * (1 - pe), 0); posee(b, I.queue, .1 * sin(t * 1.3 + s.ph), 0, 0);
    [-1, 1].forEach(function (k) { var q = k < 0 ? 'D' : 'G', f = c + (k < 0 ? PI : 0), le = Math.max(0, cos(f)); posee(b, I['aile1' + q], 0, 0, k * (peur ? .25 + .2 * sin(t * 18) : 0)); posee(b, I['patte1' + q], -.30 * pe - .42 * sin(f) * w - .45 * le * w, 0, 0); posee(b, I['patte2' + q], 1.0 * le * w, 0, 0); });
  }

  /* ---------- chaque image ---------- */
  var im = 0, proches = [];
  ABY.animerBetes = function (dt, t, cam) {
    im++; dt = Math.min(dt, .05); var mob = ABY.mobile, i, b, d, g; proches.length = 0;
    for (i = 0; i < betes.length; i++) {
      b = betes[i]; g = b.group; if (!g.visible || !g.parent) continue; d = b.d = Math.hypot(g.position.x - cam.x, g.position.y - cam.y, g.position.z - cam.z); if (d > 170) continue; b.s.att += dt; var pasI = d > 90 ? 4 : d > 45 ? 2 : 1; if ((im + b.s.n) % pasI) continue; var h = Math.min(b.s.att, .1); b.s.att = 0;
      if (b.sp) poser(b, h, t, d); else if (b.nom === 'ibis') arpenter(b, h, t); else voler(b, h, t);
      var niv = d > (mob ? 11 : b.s.loin ? 26 : 30) * (b.nom === 'dromadaire' || !b.sp ? 1.6 : 1) ? 1 : 0; if (niv !== b.s.loin || !b.vu) { b.vu = 1; b.s.loin = niv; if (!niv && !b.tenue.fin) b.tenue.fin = habiller(b.nom, false, b.coul, 0, b.bat); b.maille.geometry = niv ? b.tenue.loin : b.tenue.fin; b.maille.castShadow = b.nom !== 'aigle'; }
      if (!mob && b.sp && d < 13 + b.sp.h) proches.push(b); else if (b.pelage) b.pelage.visible = false;
    }
    proches.sort(function (p, q) { return p.d - q.d; }); for (i = 0; i < proches.length; i++) { b = proches[i]; if (i > 3 || ABY.sansPelage) { if (b.pelage) b.pelage.visible = false; continue; } if (!b.pelage) { if (!b.tenue.pelage) b.tenue.pelage = habiller(b.nom, false, b.coul, b.sp.coq, b.bat); b.pelage = new T.SkinnedMesh(b.tenue.pelage, mats.pelage); b.pelage.bind(b.sk, IDENT); b.pelage.boundingSphere = b.boule; b.pelage.receiveShadow = true; b.group.add(b.pelage); } b.pelage.visible = true; }
  };
  ABY.pelageBete = function () { return matieres().pelage; };
  /* ce que creatures.js réutilise */
  ABY.betesInterne = { esp: esp, preparer: preparer, posee: posee, lis: lis, mel: mel, borne: borne, vers: vers, bruit: bruitPoils, uP: uP };
})();
