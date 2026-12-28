/* ABYDARA · les objets modélisés dans Blender : chargement, matières, feuillages vivants, flammes */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, U = ABY.u, cache = {}, pieces = null;
  U.aJoueur = { value: new T.Vector3(0, -99, 0) };

  /* ---------- feuillage : plie sous le vent, s'écarte devant le joueur, laisse passer la lumière ---------- */
  ABY.feuillage = function (o) {
    var m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: o.rug || .72, metalness: 0, side: T.DoubleSide, vertexColors: true, envMapIntensity: .8 }), a = new T.Color(o.bas), b = new T.Color(o.haut);
    m.onBeforeCompile = function (s) {
      ABY.brancher(s); s.uniforms.aJoueur = U.aJoueur; s.uniforms.fA = { value: a }; s.uniforms.fB = { value: b };
      s.vertexShader = 'uniform float aTemps, aVent; uniform vec3 aJoueur; varying vec2 vF; varying float vR; varying vec3 vMo;\n#ifndef USE_UV\n#endif\n' + s.vertexShader.replace('#include <project_vertex>', ['#include <project_vertex>',
        ' { vF = vec2(uv.x, 1. - uv.y); vec4 w0 = vec4(0., 0., 0., 1.); vec4 wp = vec4(transformed, 1.);',
        ' #ifdef USE_INSTANCING', '  w0 = instanceMatrix * w0; wp = instanceMatrix * wp;', ' #endif',
        ' w0 = modelMatrix * w0; wp = modelMatrix * wp; vR = fract(sin(dot(w0.xz, vec2(12.9898, 78.233))) * 43758.5453); vMo = wp.xyz;',
        o.palme ? ' float bras = length(transformed.xz); float k = bras * bras * .012; float ph = w0.x * .31 + w0.z * .27 + atan(transformed.z, transformed.x) * 2.;'
                : ' float bras = max(wp.y - w0.y, 0.); float k = bras * bras * ' + (o.souple || .16).toFixed(3) + '; float ph = w0.x * .35 + w0.z * .27;',
        ' vec3 off = vec3(.9, 0., .42) * (.35 + .65 * sin(aTemps * 1.7 + ph) + .28 * sin(aTemps * 4.3 + ph * 2.3 + bras * 1.7)) * k * aVent;',
        o.palme ? ' off.y += sin(aTemps * 2.3 + ph * 1.7) * k * aVent * .8;' : ' vec2 pj = w0.xz - aJoueur.xz; float dj = length(pj); float ecart = smoothstep(1.9, .2, dj) * step(abs(aJoueur.y - w0.y), 2.5); off += vec3(pj.x, -.35, pj.y) / max(dj, .2) * ecart * min(bras, 1.2) * .85;',
        ' mvPosition.xyz += (viewMatrix * vec4(off, 0.)).xyz; gl_Position = projectionMatrix * mvPosition; }'].join('\n'));
      s.fragmentShader = '#ifndef USE_FOG\n uniform vec3 aSoleilDir, aSoleilCoul;\n#endif\nuniform vec3 fA, fB; varying vec2 vF; varying float vR; varying vec3 vMo;\n' + s.fragmentShader
        .replace('#include <map_fragment>', ' { float pr = smoothstep(1.4, 4.2, length(vMo - cameraPosition)); if (pr < fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard; }\n diffuseColor.rgb = mix(fA, fB, clamp(vF.y, 0., 1.)) * mix(.78, 1.18, vR) * (1. - .16 * smoothstep(.10, .0, abs(vF.x - .5)));')
        .replace('#include <normal_fragment_maps>', ' normal = normalize(mix(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz, ' + (o.palme ? '.25' : '.72') + '));')
        .replace('#include <emissivemap_fragment>', ' { vec3 v = normalize(vMo - cameraPosition); float tr = pow(max(dot(v, aSoleilDir), 0.), 3.) * .9 + .16; totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1.1, .45) * aSoleilCoul * tr * ' + (o.trans == null ? .55 : o.trans).toFixed(2) + ' * max(aSoleilDir.y + .1, 0.); }');
    };
    var c = 'feuil' + (o.palme ? 'p' : 'h') + (o.souple || 0) + '_' + o.trans; m.customProgramCacheKey = function () { return c; }; m.defines = m.defines || {}; return m;
  };

  /* ---------- les matières, par leur nom dans Blender ---------- */
  function P(nom, o) { return function () { o = o || {}; o.vertexColors = true; return ABY.matiere(nom, o); }; }
  function S(o) { return function () { o.vertexColors = true; return new T.MeshStandardMaterial(o); }; }
  var D = {
    gres: P('gres', { monde: true, sable: .75 }), dalles: P('dalles', { monde: true, sable: .5 }), basalte: P('basalte', { monde: true, sable: .4 }), roche: P('roche', { monde: true, sable: .9, relief: 1.2 }),
    pierre: P('pierre', { monde: true, sable: .75 }), pierre_noire: P('pierre', { monde: true, sable: .3, couleur: 0x6a5c50, rug: .8 }), naquada: P('pierre', { couleur: 0x57504c, metal: .55, rug: .62, relief: 1.3 }),
    enduit: P('enduit', { monde: true, sable: .6, couleur: 0xe9d3a8 }), terre: P('enduit', { couleur: 0xc4703f, relief: .5 }), terre_peinte: P('enduit', { couleur: 0x2f6f86, relief: .4, rug: .55 }),
    bois: P('bois', { couleur: 0xf0cda0 }), bois_sombre: P('bois', { couleur: 0xa67c56 }), ecorce: P('ecorce', { relief: 1.2 }),
    or: P('metal', { couleur: 0xf2b941, metal: 1, rug: .9, emissive: 0x6b4200, emissiveIntensity: .10 }), bronze: P('metal', { couleur: 0xb58a4c, metal: 1, rug: 1.2 }), fer: P('metal', { couleur: 0x77726c, metal: 1, rug: 1.5 }),
    toile: P('tissu', { rep: [3.5, 3.5], relief: .6, couleur: 0xd9c19a, side: T.DoubleSide }), toile_sombre: P('tissu', { rep: [3.5, 3.5], relief: .6, couleur: 0x9c7c57, side: T.DoubleSide }), rouge: P('tissu', { rep: [3.5, 3.5], relief: .6, couleur: 0xa8352c, side: T.DoubleSide }), bleu: P('tissu', { rep: [3.5, 3.5], relief: .6, couleur: 0x3c62c4, side: T.DoubleSide }), creme: P('tissu', { rep: [3.5, 3.5], relief: .6, couleur: 0xeee3cb, side: T.DoubleSide }), tapis: P('tissu', { rep: [3.5, 3.5], relief: .6, couleur: 0xffffff, side: T.DoubleSide }),
    cuir: P('ecailles', { couleur: 0x7a4c2c, relief: .25, rug: 1.3 }), corde: P('tissu', { rep: [2, 2], couleur: 0xb08a55, relief: 1.2 }),
    noir: S({ color: 0x0b0806, roughness: 1 }), dattes: S({ color: 0x9c4a1c, roughness: .38 }), fruit_orange: S({ color: 0xe8842a, roughness: .5 }), fruit_rouge: S({ color: 0xa8242c, roughness: .32 }), fruit_vert: S({ color: 0x8fae3c, roughness: .4 }), epice_or: S({ color: 0xe0a21e, roughness: 1 }), epice_rouge: S({ color: 0xa83416, roughness: 1 }), epice_brune: S({ color: 0x6b3d1e, roughness: 1 }), epice_verte: S({ color: 0x7c8a3a, roughness: 1 }), petales: S({ color: 0xffffff, roughness: .6, side: T.DoubleSide }), braise: S({ color: 0x2a120a, roughness: 1, emissive: 0xff3c08, emissiveIntensity: 1.3 }),
    poisson: S({ color: 0xffffff, roughness: .28, side: T.DoubleSide }),
    toit: P('ecailles', { couleur: 0xffffff, relief: .9, rug: .42, rep: [1.6, 1.6] }), teint: P('tissu', { rep: [3.5, 3.5], relief: .6, couleur: 0xffffff, side: T.DoubleSide }), cristal: S({ color: 0x57c9f2, roughness: .06, metalness: .15, emissive: 0x0f86c4, emissiveIntensity: 1.1 }), bleu_pierre: P('pierre', { couleur: 0x2b4f8f, relief: .5, rug: .55 }), vitre: S({ color: 0x2a1c10, roughness: .22, metalness: .1, emissive: 0xffa040, emissiveIntensity: .35 }), parchemin: P('enduit', { couleur: 0xe6d3a4, relief: .3 }),
    pain: P('roche', { couleur: 0xd99a55, relief: .35, rug: .9, rep: [3, 3] }), terreau: P('roche', { couleur: 0x5a3b24, relief: 1 }), mosaique: P('dalles', { couleur: 0x4fa6b8, rep: [2.4, 2.4], relief: .8, rug: .5 }), paille: P('tissu', { rep: [3, 3], couleur: 0xe0b75c, relief: 1.2, side: T.DoubleSide }),
    lueur_cyan: S({ color: 0x9feaff, emissive: 0x22b8ee, emissiveIntensity: 2.4, roughness: .25 }), lueur_rouge: S({ color: 0xff5544, emissive: 0xff2211, emissiveIntensity: 2.6, roughness: .25 }), lueur_or: S({ color: 0xffd98a, emissive: 0xffa030, emissiveIntensity: 2.2, roughness: .4 }),
    palme: function () { return ABY.feuillage({ bas: 0x3f6424, haut: 0x94b04a, palme: true, trans: .7 }); }, palme_seche: function () { return ABY.feuillage({ bas: 0x6b4d28, haut: 0xa98a52, palme: true, trans: .3 }); },
    herbe: function () { return ABY.feuillage({ bas: 0x4d6f2a, haut: 0xb4c95c, trans: .8 }); }, herbe_seche: function () { return ABY.feuillage({ bas: 0xa8854c, haut: 0xf0d79a, trans: .55 }); }, buisson: function () { return ABY.feuillage({ bas: 0x6c7843, haut: 0xb4bb7c, trans: .5, souple: .05 }); }, lotus: function () { return ABY.feuillage({ bas: 0x245a35, haut: 0x5f9b4a, trans: .3, souple: .001 }); }
  };
  ABY.mat = function (n) { if (!cache[n]) { if (!D[n]) { console.warn('matière inconnue', n); n = 'gres'; if (cache[n]) return cache[n]; } cache[n] = D[n](); cache[n].name = n; } return cache[n]; };

  /* ---------- modèles : un fichier compressé par famille ---------- */
  ABY.chargerModeles = function (noms, avance) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('navigateur trop ancien'));
    var g = new T.GLTFLoader(), faits = 0; pieces = {};
    return Promise.all(noms.map(function (nom) {
      return fetch('graphismes/modeles/' + nom + '.glb.gz').then(function (r) { if (!r.ok) throw new Error(nom + ' ' + r.status); return r.arrayBuffer(); })
        .then(function (b) { var t = new Uint8Array(b, 0, 2); return t[0] === 0x1f && t[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; })
        .then(function (b) { return g.parseAsync(b, ''); })
        .then(function (r) {
          var ici = nom === 'leger' ? (ABY.legers = {}) : pieces;
          r.scene.children.forEach(function (n) {
            var l = ici[n.name] = []; n.updateMatrix();
            n.traverse(function (m) { if (!m.isMesh) return; m.geometry.applyMatrix4(n.matrix); if (!m.geometry.attributes.color) m.geometry.setAttribute('color', new T.BufferAttribute(new Uint8Array(m.geometry.attributes.position.count * 4).fill(255), 4, true)); l.push({ geo: m.geometry, mat: m.material.name }); });
          });
        }).catch(function (e) { console.warn('modèles absents :', nom, e.message); }).then(function () { faits++; if (avance) avance(faits / noms.length); });
    })).then(function () { ABY.pieces = pieces; });
  };
  /* encombrement d'un modèle, pour le mettre à la taille voulue */
  ABY.taille = function (nom) { var b = new T.Box3(); pieces[nom].forEach(function (p) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); }); return b; };
  /* écrase ce qui dépasserait sous un plancher : test(x, y, z) renvoie la hauteur minimale, ou null */
  ABY.planchonner = function (nom, test) { if (!pieces[nom]) return; pieces[nom].forEach(function (p) { var a = p.geo.attributes.position; for (var i = 0; i < a.count; i++) { var y = test(a.getX(i), a.getY(i), a.getZ(i)); if (y != null) a.setY(i, y); } a.needsUpdate = true; }); };
  ABY.a = function (nom) { return !!(pieces && pieces[nom]); };
  /* un exemplaire : ABY.objet('caisse', { ombre: true, mat: { bois: autreMatiere } }) */
  ABY.objet = function (nom, o) {
    o = o || {}; var g = new T.Group(); g.name = nom;
    pieces[nom].forEach(function (p) { var m = new T.Mesh(p.geo, (o.mat && o.mat[p.mat]) || ABY.mat(p.mat)); m.castShadow = o.ombre !== false && p.mat.indexOf('lueur') < 0; m.receiveShadow = true; m.name = o.nom || ''; g.add(m); });
    return g;
  };
  /* beaucoup d'exemplaires : renvoie une liste d'InstancedMesh, un par matière */
  ABY.semer = function (nom, n, o) {
    o = o || {}; return pieces[nom].map(function (p) { var m = new T.InstancedMesh(p.geo, (o.mat && o.mat[p.mat]) || ABY.mat(p.mat), n); m.castShadow = !!o.ombre; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; return m; });
  };

  var petC = {}; ABY.petales = function (c) { return petC[c] || (petC[c] = new T.MeshStandardMaterial({ color: c, roughness: .55, side: T.DoubleSide, vertexColors: true, emissive: c, emissiveIntensity: .08 })); };
  /* un semis : on pose des dizaines d'objets, ils ne coûtent qu'un dessin par matière */
  ABY.semis = function () {
    var l = {}, teintes = {}, q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3(), ct = new T.Color();
    return {
      poser: function (nom, x, y, z, ry, sx, sy, sz, rx, rz) { sx = sx == null ? 1 : sx; (l[nom] = l[nom] || []).push(new T.Matrix4().compose(v.set(x, y, z), q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)), s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz))); return this; },
      /* couleur du dernier objet posé : ne touche que sa matière « toit » */
      teinte: function (nom, c) { (teintes[nom] = teintes[nom] || [])[l[nom].length - 1] = c; return this; },
      finir: function (parent, o) { var tous = []; Object.keys(l).forEach(function (nom) { if (!ABY.a(nom)) return; ABY.semer(nom, l[nom].length, o).forEach(function (m) { l[nom].forEach(function (k, i) { m.setMatrixAt(i, k); if (teintes[nom] && /^(toit|teint)$/.test(m.material.name)) m.setColorAt(i, ct.set(teintes[nom][i] == null ? 0xffffff : teintes[nom][i])); }); m.count = l[nom].length; m.frustumCulled = true; m.computeBoundingSphere(); if (o && o.nom) m.name = o.nom; parent.add(m); tous.push(m); }); }); return tous; }
    };
  };
  /* étoffes brodées : dessinées une fois sur une toile, posées sur la matière tissu */
  function dessin(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
  function etoffe(t, rep) { var m = ABY.matiere('tissu', { sanscouleur: true, side: T.DoubleSide, relief: .7 }); m.map = t; [m.normalMap, m.roughnessMap, m.aoMap].forEach(function (x, i, l) { }); m.normalMap = m.normalMap.clone(); m.normalMap.repeat.set(rep[0], rep[1]); m.normalMap.needsUpdate = true; m.roughnessMap = null; m.aoMap = null; m.roughness = .9; return m; }
  var OR = '#d9a441', CR = '#ecdcb8';
  ABY.banniere = function (coul) {
    return etoffe(dessin(256, 512, function (c, w, h) {
      c.fillStyle = coul; c.fillRect(0, 0, w, h); c.strokeStyle = OR; c.lineWidth = 7; c.strokeRect(13, 13, w - 26, h - 26); c.lineWidth = 2; c.strokeRect(24, 24, w - 48, h - 48);
      c.save(); c.translate(w / 2, h * .40); c.lineWidth = 11; c.beginPath(); c.arc(0, 0, 66, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 50, 0, 7); c.stroke(); c.fillStyle = OR;
      for (var i = 0; i < 9; i++) { c.save(); c.rotate(i / 9 * Math.PI * 2); c.beginPath(); c.moveTo(-9, -82); c.lineTo(9, -82); c.lineTo(4, -58); c.lineTo(-4, -58); c.fill(); c.restore(); }
      for (i = 0; i < 16; i++) { c.save(); c.rotate(i / 16 * Math.PI * 2); c.beginPath(); c.moveTo(-3, -14); c.lineTo(0, i % 2 ? -34 : -44); c.lineTo(3, -14); c.fill(); c.restore(); } c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); c.restore();
      for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(w / 2, h * .66 + i * 34); c.lineTo(w / 2 + 30 - i * 7, h * .66 + 17 + i * 34); c.lineTo(w / 2, h * .66 + 34 + i * 34); c.lineTo(w / 2 - 30 + i * 7, h * .66 + 17 + i * 34); c.closePath(); c.lineWidth = 4; c.stroke(); }
    }), [.5, 1]);
  };
  ABY.tapis = function (coul, g) {
    return etoffe(dessin(768, 512, function (c, w, h) {
      var b = [coul, OR, '#2b2036', CR], i, x, y; c.fillStyle = '#2b2036'; c.fillRect(0, 0, w, h); c.fillStyle = coul; c.fillRect(20, 20, w - 40, h - 40); c.fillStyle = CR; c.fillRect(52, 52, w - 104, h - 104); c.fillStyle = '#2b2036'; c.fillRect(60, 60, w - 120, h - 120); c.fillStyle = coul; c.fillRect(100, 100, w - 200, h - 200);
      function los(x, y, a, b, f) { c.fillStyle = f; c.beginPath(); c.moveTo(x, y - b); c.lineTo(x + a, y); c.lineTo(x, y + b); c.lineTo(x - a, y); c.fill(); }
      for (x = 36; x < w - 20; x += 23.2) { los(x, 36, 9, 11, OR); los(x, h - 36, 9, 11, OR); } for (y = 36; y < h - 20; y += 23.2) { los(36, y, 11, 9, OR); los(w - 36, y, 11, 9, OR); }
      for (x = 80; x < w - 60; x += 40.5) { los(x, 80, 15, 15, coul); los(x, 80, 7, 7, CR); los(x, h - 80, 15, 15, coul); los(x, h - 80, 7, 7, CR); } for (y = 120; y < h - 90; y += 45) { los(80, y, 15, 15, coul); los(80, y, 7, 7, CR); los(w - 80, y, 15, 15, coul); los(w - 80, y, 7, 7, CR); }
      for (i = 0; i < 3; i++) { x = w / 2 + (i - 1) * 180; los(x, h / 2, 92, 132, '#2b2036'); los(x, h / 2, 80, 116, OR); los(x, h / 2, 72, 105, coul); los(x, h / 2, 48, 70, CR); los(x, h / 2, 40, 58, '#2b2036'); los(x, h / 2, 18, 26, OR); }
      c.globalAlpha = .10; for (y = 0; y < h; y += 3) { c.fillStyle = (y * 7 + g) % 5 < 2 ? '#000' : '#fff'; c.fillRect(0, y, w, 1); } c.globalAlpha = .16; for (i = 0; i < 260; i++) { c.fillStyle = i % 2 ? '#3a2a18' : '#e8c88e'; c.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 1 + Math.random() * 3); }
      c.globalAlpha = 1; c.fillStyle = CR; for (y = 0; y < h; y += 6) { c.fillRect(0, y, 12, 3); c.fillRect(w - 12, y, 12, 3); }
    }), [.9, .6]);
  };

  /* ---------- flammes : une nappe de feu qui se tourne vers le regard ---------- */
  var planF = null, matF = null;
  ABY.matiereFlamme = function () {
    if (matF) return matF;
    matF = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: {},
      vertexShader: ['varying vec2 vU; varying float vG;', 'void main(){ vU = uv; vec4 c = vec4(0., 0., 0., 1.); mat4 m = modelMatrix;', '#ifdef USE_INSTANCING', ' m = modelMatrix * instanceMatrix;', '#endif',
        ' c = m * c; float sx = length(m[0].xyz), sy = length(m[1].xyz); vec3 v = cameraPosition - c.xyz; vec3 d = normalize(vec3(v.z, 0., -v.x) + 1e-4); vG = fract(c.x * .37 + c.z * .71) * 20.; gl_Position = projectionMatrix * viewMatrix * vec4(c.xyz + d * position.x * sx + vec3(0., position.y * sy, 0.), 1.); }'].join('\n'),
      fragmentShader: ['uniform sampler2D aBruits; uniform float aTemps; varying vec2 vU; varying float vG;', 'void main(){ float t = aTemps * 1.25 + vG; vec2 p = vec2(vU.x - .5, vU.y);',
        ' float n = texture2D(aBruits, vec2(p.x * .55 + vG, p.y * .42 - t * .62)).r * .6 + texture2D(aBruits, vec2(p.x * 1.2 - vG, p.y * .8 - t * 1.05)).g * .4; p.x += (n - .5) * .55 * p.y;',
        ' float w = .30 * pow(1. - p.y, .75) * smoothstep(-.02, .16, p.y); float f = smoothstep(w, w * .15, abs(p.x)) * smoothstep(.05, .55, n + .62 - p.y * .95); f *= smoothstep(0., .07, p.y);',
        ' float c = f * (1.25 - p.y); vec3 col = mix(vec3(1., .13, .01), vec3(1., .50, .08), smoothstep(.15, .65, c)); col = mix(col, vec3(1., .88, .46), smoothstep(.62, 1.1, c)); col += vec3(.10, .22, .9) * smoothstep(.16, .02, p.y) * f * .5;',
        ' gl_FragColor = vec4(col * f * 3.4, f); }'].join('\n') });
    return matF;
  };
  ABY.planFlamme = function () { if (!planF) { planF = new T.PlaneGeometry(1, 1); } return planF; };
  /* remplace un ancien cône de feu par une vraie flamme, à la même place et à la même taille */
  ABY.enflammer = function (m, l, h) { m.geometry = new T.PlaneGeometry(l, h); m.material = ABY.matiereFlamme(); m.castShadow = m.receiveShadow = false; m.renderOrder = 5; return m; };
})();
