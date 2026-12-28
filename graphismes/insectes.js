/* ABYDARA · la petite faune de l'oasis : papillons, libellules, lucioles.
   Tout est instancié (quatre appels de dessin en tout) ; les ailes battent dans le shader, le vol est simulé ici. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2;
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function contour(P, n) { return new T.CatmullRomCurve3(P.map(function (p) { return new T.Vector3(p[0], 0, p[1]); }), true, 'centripetal').getPoints(n); }
  /* une aile en éventail : u fait le tour, v va de la racine (0) au bord (1) */
  function aile(G, P, racine, cote, etage, n, rangs) {
    var C = contour(P, n), b = G.p.length / 3; for (var r = 0; r <= rangs; r++) for (var i = 0; i <= n; i++) { var v = r / rangs, x = racine[0] + (C[i].x - racine[0]) * v, z = racine[1] + (C[i].z - racine[1]) * v; G.p.push(cote * x, etage * .012 + .05 * x * (1 - x) + .012 * sin(i * 1.9) * v, z); G.n.push(0, 1, 0); G.a.push(cote, i / n, v, etage); }
    for (r = 0; r < rangs; r++) for (i = 0; i < n; i++) { var a = b + r * (n + 1) + i, c = a + n + 1; G.i.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  /* un corps rond : L = [z, y, rayon] ; genre 3 = corps, 4 = œil */
  function corps(G, L, n, genre) {
    var b = G.p.length / 3; L.forEach(function (l, k) { for (var i = 0; i <= n; i++) { var t = i / n * TAU; G.p.push((l[3] || 0) + cos(t) * l[2], l[1] + sin(t) * l[2], l[0]); G.n.push(cos(t), sin(t), 0); G.a.push(0, i / n, k / (L.length - 1), genre); } });
    for (var k = 0; k < L.length - 1; k++) for (var i = 0; i < n; i++) { var a = b + k * (n + 1) + i, c = a + n + 1; G.i.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  function fermer(G) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(G.n, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(G.a, 4)); g.setIndex(G.i); return g; }
  function neuf() { return { p: [], n: [], a: [], i: [] }; }
  function geoPapillon() {
    var G = neuf(); [-1, 1].forEach(function (c) { aile(G, [[.02, .06], [.38, .58], [.78, .95], [1.04, .98], [1.02, .70], [.84, .36], [.60, .06], [.26, -.04]], [.03, .04], c, 1, 22, 4); aile(G, [[.02, .02], [.42, .06], [.74, -.06], [.84, -.36], [.70, -.66], [.52, -.70], [.46, -.94], [.36, -.70], [.16, -.44]], [.03, -.02], c, 0, 22, 4); });
    corps(G, [[.36, .02, .002], [.33, .02, .045], [.26, .02, .055], [.18, .02, .050], [.08, .02, .070], [-.04, .015, .062], [-.20, 0, .042], [-.42, -.02, .028], [-.50, -.02, .004]], 7, 3); [-1, 1].forEach(function (c) { corps(G, [[.30, .03, .010, c * .02], [.46, .10, .007, c * .08], [.62, .16, .006, c * .15], [.66, .175, .016, c * .165], [.69, .18, .002, c * .17]], 4, 3); }); return fermer(G);
  }
  function geoLibellule(ailes) {
    var G = neuf(); if (ailes) { [-1, 1].forEach(function (c) { aile(G, [[.03, .16], [.45, .27], [.92, .27], [1.06, .20], [.98, .10], [.55, .07], [.2, .08]], [.03, .13], c, 1, 18, 3); aile(G, [[.03, .02], [.40, .10], [.88, .08], [1.0, .0], [.88, -.12], [.45, -.17], [.16, -.10]], [.03, -.01], c, 0, 18, 3); }); return fermer(G); }
    corps(G, [[.34, .02, .004], [.32, .02, .05], [.26, .02, .055], [.23, .02, .035], [.19, .03, .075], [.08, .03, .092], [-.06, .02, .075], [-.12, .01, .040], [-.30, .0, .030], [-.55, -.01, .028], [-.80, -.01, .026], [-.98, -.01, .034], [-1.04, -.01, .006]], 8, 3); [-1, 1].forEach(function (c) { corps(G, [[.35, .035, .004, c * .035], [.335, .035, .036, c * .038], [.30, .035, .050, c * .042], [.26, .035, .038, c * .040], [.245, .035, .004, c * .036]], 8, 4); }); return fermer(G);
  }
  function matiere(genre) { // genre 0 papillon, 1 libellule (corps), 2 libellule (ailes)
    var m = new T.MeshStandardMaterial({ roughness: genre === 2 ? .15 : .6, metalness: genre === 1 ? .35 : 0, side: T.DoubleSide, transparent: genre === 2, opacity: genre === 2 ? .42 : 1, depthWrite: genre !== 2 });
    m.onBeforeCompile = function (s) {
      ABY.brancher(s); s.vertexShader = 'attribute vec4 aA; attribute vec2 iB; varying vec4 vA; varying float vG;\n' + s.vertexShader
        .replace('#include <beginnormal_vertex>', ['float bA = abs(aA.x) > .5 ? iB.x * (aA.w > .5 ? 1. : .86) : 0.; float lx = abs(position.x); bA *= aA.x * (.82 + .25 * lx); float cA = cos(bA), sA = sin(bA);', 'vec3 objectNormal = vec3(normal.x * cA - normal.y * sA, normal.x * sA + normal.y * cA, normal.z);'].join('\n'))
        .replace('#include <begin_vertex>', 'vec3 transformed = abs(aA.x) > .5 ? vec3(position.x * cA - position.y * sA, position.x * sA + position.y * cA, position.z) : position; vA = aA; vG = iB.y;');
      s.fragmentShader = '#ifndef USE_FOG\n uniform vec3 aSoleilDir, aSoleilCoul;\n#endif\n varying vec4 vA; varying float vG;\n' + s.fragmentShader.replace('#include <color_fragment>', ['#include <color_fragment>', ' vec3 teinte = diffuseColor.rgb; float corpsI = step(2.5, vA.w);',
        genre === 0 ? ' float ne = abs(fract(vA.y * 9. + vG) - .5) * 2., aa = fwidth(vA.y * 9.) * 2.; float nerv = smoothstep(.10 + aa, .0, ne) * smoothstep(.12, .35, vA.z); float bord = smoothstep(.70, .76, vA.z + .05 * sin(vA.y * 56.)); vec2 pt = vec2((fract(vA.y * 18.) - .5) * .38, (vA.z - .88) * 1.7); float pois = 1. - smoothstep(.055, .085, length(pt)); float oc = length(vec2((vA.y - .52) * 3.4, vA.z - .56)); vec3 ai = teinte * mix(1.35, .75, vA.z); ai = mix(ai, teinte * vec3(1.6, 1.25, .8) + .08, (1. - smoothstep(.0, .45, vA.z)) * .6); ai = mix(ai, vec3(.02, .016, .02), max(nerv * .85, bord)); ai = mix(ai, vec3(.95, .92, .85), pois * bord); if (vA.w < .5) { ai = mix(ai, vec3(.02), 1. - smoothstep(.13, .15, oc)); ai = mix(ai, vec3(.25, .45, 1.), 1. - smoothstep(.08, .10, oc)); } diffuseColor.rgb = mix(ai, vec3(.045, .032, .025) * (1. + .6 * sin(vA.z * 40.)), corpsI);' :
        genre === 1 ? ' float an = .62 + .38 * smoothstep(-.4, .5, sin(vA.z * 70.)); diffuseColor.rgb = vA.w > 3.5 ? teinte * .25 + vec3(.10, .02, .02) : teinte * an;' :
        ' float ne = max(smoothstep(.8, 1., abs(fract(vA.y * 14.) - .5) * 2.), smoothstep(.85, 1., abs(fract(vA.z * 9.) - .5) * 2.)); float st = smoothstep(.80, .84, vA.z) * smoothstep(.12, .08, abs(vA.y - .42)); diffuseColor.rgb = mix(vec3(.80, .92, .95), vec3(.10, .09, .08), max(ne * .75, st)); diffuseColor.a = .22 + .38 * max(ne, st); float irl = dot(normalize(vNormal), normalize(vViewPosition)); diffuseColor.rgb += .30 * vec3(.5 + .5 * sin(irl * 9.), .5 + .5 * sin(irl * 9. + 2.1), .5 + .5 * sin(irl * 9. + 4.2));'].join('\n'))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (genre === 1 ? '' : ' totalEmissiveRadiance += diffuseColor.rgb * aSoleilCoul * (1. - corpsI) * .30 * max(aSoleilDir.y + .05, 0.);'));
    }; m.customProgramCacheKey = function () { return 'insecte' + genre; }; return m;
  }
  /* nids : [{x, z, r, papillons, libellules, lucioles}] ; sol(x, z) ; eau = hauteur de la surface */
  ABY.Insectes = function (scene, nids, sol, peu) {
    var self = this, P = [], L = [], q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), M = new T.Matrix4(), v = new T.Vector3(), s = new T.Vector3(), c = new T.Color(), COUL = [0xe8761e, 0xf2c14e, 0x3f7fe0, 0xe0508a, 0xf4ead0, 0x8a4fd0, 0xd8431e], CL = [0x18a0a8, 0x3f9a3a, 0xc23a2a, 0x2a5ac0], al = Math.random;
    nids.forEach(function (n) { var k; for (k = 0; k < Math.ceil((n.papillons || 0) * (peu ? .4 : 1)); k++) P.push({ n: n, x: n.x + (al() - .5) * n.r, y: 0, z: n.z + (al() - .5) * n.r, vx: 0, vy: 0, vz: 0, cap: al() * TAU, ph: al() * 9, t: 0, pose: 0, bx: n.x, by: 2, bz: n.z, e: .17 + al() * .07, neuf: true }); for (k = 0; k < Math.ceil((n.libellules || 0) * (peu ? .5 : 1)); k++) L.push({ n: n, x: n.x, y: 2, z: n.z, vx: 0, vy: 0, vz: 0, cap: al() * TAU, ph: al() * 9, t: 0, bx: n.x, by: 1.4, bz: n.z, e: .30 + al() * .10, ro: 0 }); });
    function lot(g, m, n) { g.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage)); var o = new T.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; scene.add(o); return o; }
    var mP = lot(geoPapillon(), matiere(0), P.length), mL = lot(geoLibellule(false), matiere(1), L.length), mA = lot(geoLibellule(true), matiere(2), L.length); mA.renderOrder = 4;
    P.forEach(function (b, i) { mP.setColorAt(i, c.set(COUL[i % COUL.length])); mP.geometry.attributes.iB.setY(i, (i * .37) % 1); }); L.forEach(function (b, i) { mL.setColorAt(i, c.set(CL[i % CL.length])); mA.setColorAt(i, c.set(0xffffff)); });
    // lucioles : des points qui clignotent, déplacés dans le shader
    var F = []; nids.forEach(function (n) { for (var k = 0; k < (n.lucioles || 0) * (peu ? .5 : 1); k++) { var a = al() * TAU, r = Math.sqrt(al()) * n.r, x = n.x + cos(a) * r, z = n.z + sin(a) * r; F.push([x, Math.max(sol(x, z), n.eau == null ? -99 : n.eau) + .5 + al() * 2.2, z, al()]); } });
    var gF = new T.BufferGeometry(); gF.setAttribute('position', new T.Float32BufferAttribute([].concat.apply([], F.map(function (f) { return f.slice(0, 3); })), 3)); gF.setAttribute('aG', new T.Float32BufferAttribute(F.map(function (f) { return f[3]; }), 1));
    var uF = { aTemps: ABY.u.aTemps, uN: { value: 0 }, uH: { value: 700 } }, mF = new T.Points(gF, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: uF, vertexShader: 'attribute float aG; uniform float aTemps, uH; varying float vL; void main() { float g = aG * 40.; vec3 p = position + vec3(sin(aTemps * .5 + g) + .5 * sin(aTemps * 1.3 + g * 2.), .45 * sin(aTemps * .8 + g * 1.7), cos(aTemps * .43 + g * 1.3) + .5 * cos(aTemps * 1.1 + g)) * .9; vL = pow(max(0., sin(aTemps * (1.1 + aG) + g * 3.)), 3.); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uH * .42 / -m.z, 2., 60.); }', fragmentShader: 'uniform float uN; varying float vL; void main() { float d = length(gl_PointCoord - .5) * 2.; float c = exp(-d * d * 26.) * 2.6 + exp(-d * 4.2) * .32 * (1. - d); if (d > 1.) discard; gl_FragColor = vec4(vec3(.85, 1., .32) * c * vL * uN * 1.6, 1.); }' })); mF.frustumCulled = false; mF.visible = false; mF.renderOrder = 5; scene.add(mF);
    function but(b, r, bas, haut) { var a = al() * TAU, k = Math.sqrt(al()) * r; b.bx = b.n.x + cos(a) * k; b.bz = b.n.z + sin(a) * k; b.by = Math.max(sol(b.bx, b.bz), b.n.eau == null ? -99 : b.n.eau) + bas + al() * (haut - bas); }
    self.maj = function (dt, t, jx, jy, jz, nuit) {
      dt = Math.min(dt, .05); var i, b, vus = false, jour = nuit < .6, h; for (i = 0; i < nids.length; i++) if (Math.hypot(nids[i].x - jx, nids[i].z - jz) < 70) vus = true; mP.visible = mL.visible = mA.visible = vus && jour; mF.visible = vus && nuit > .15; uF.uN.value = borne((nuit - .15) * 1.6, 0, 1); if (ABY.hauteurVue) uF.uH.value = ABY.hauteurVue(); if (!vus || !jour) return;
      for (i = 0; i < P.length; i++) { // le papillon : trajectoire hésitante, puis il se pose et ouvre lentement les ailes
        b = P[i]; b.t -= dt; h = sol(b.x, b.z); if (b.neuf) { b.neuf = false; b.y = h + 1 + al(); } var dj = Math.hypot(b.x - jx, b.y - jy - 1.5, b.z - jz), bat;
        if (b.pose > 0 && dj > 2.6) { b.pose -= dt; bat = .75 + .60 * sin(t * (1.3 + (i % 3) * .4) + b.ph); e.set(-.15, b.cap, 0); }
        else {
          if (b.pose > 0 || b.t <= 0) { b.pose = 0; b.seposer = al() < .45; but(b, b.n.r, b.seposer ? .45 : .8, b.seposer ? .75 : 3.2); b.t = 2.5 + al() * 4; } var dx = b.bx - b.x, dy = b.by - b.y, dz = b.bz - b.z, d = Math.hypot(dx, dy, dz) || 1, vi = 2.3, ph = b.ph;
          if (b.seposer && d < .25) { b.pose = 3 + al() * 6; b.vx = b.vy = b.vz = 0; } var fu = dj < 2.6 ? (2.6 - dj) * 7 : 0; b.vx += ((dx / d * vi + sin(t * 3.1 + ph * 5) * 1.5 - b.vx) * 2.4 + (b.x - jx) * fu) * dt; b.vz += ((dz / d * vi + cos(t * 2.7 + ph * 3) * 1.5 - b.vz) * 2.4 + (b.z - jz) * fu) * dt; b.vy += ((dy / d * 1.6 + sin(t * 7.3 + ph) * 1.5 - b.vy) * 3.2 + fu * .5) * dt;
          b.x += b.vx * dt; b.y = Math.max(b.y + b.vy * dt, h + .4); b.z += b.vz * dt; var cp = Math.atan2(b.vx, b.vz) - b.cap; b.cap += borne(Math.atan2(sin(cp), cos(cp)), -dt * 7, dt * 7); bat = .30 + 1.05 * sin(t * 29 + ph * 7) * (.75 + .25 * sin(t * 2.3 + ph)); e.set(-.35 - borne(b.vy * .15, -.3, .3), b.cap, sin(t * 3.1 + ph) * .25);
        }
        M.compose(v.set(b.x, b.y, b.z), q.setFromEuler(e), s.setScalar(b.e)); mP.setMatrixAt(i, M); mP.geometry.attributes.iB.setX(i, bat);
      }
      for (i = 0; i < L.length; i++) { // la libellule : elle file, s'arrête net, pivote, repart
        b = L[i]; b.t -= dt; if (b.t <= 0) { but(b, b.n.r * .8, .5, 1.9); b.t = .9 + al() * 2.6; } dx = b.bx - b.x; dy = b.by - b.y; dz = b.bz - b.z; d = Math.hypot(dx, dy, dz); var k = d > .5 ? 26 : 34, am = d > .5 ? 5.2 : 11, f = Math.min(1, 1.6 / Math.max(d, .01)); b.vx += (dx * f * k - b.vx * am) * dt; b.vy += (dy * f * k - b.vy * am) * dt; b.vz += (dz * f * k - b.vz * am) * dt; b.x += b.vx * dt; b.y += b.vy * dt + sin(t * 5 + b.ph) * .10 * dt; b.z += b.vz * dt;
        var vv = Math.hypot(b.vx, b.vz); if (vv > .4) { cp = Math.atan2(b.vx, b.vz) - b.cap; cp = Math.atan2(sin(cp), cos(cp)); b.cap += borne(cp, -dt * 14, dt * 14); b.ro += (borne(cp, -.7, .7) - b.ro) * Math.min(1, dt * 8); } else b.ro *= 1 - Math.min(1, dt * 6); e.set(borne(vv * .05, 0, .3), b.cap, -b.ro); M.compose(v.set(b.x, b.y, b.z), q.setFromEuler(e), s.setScalar(b.e)); mL.setMatrixAt(i, M); mA.setMatrixAt(i, M); mA.geometry.attributes.iB.setX(i, .10 + .50 * sin(t * 97 + b.ph * 5));
      }
      mP.instanceMatrix.needsUpdate = mL.instanceMatrix.needsUpdate = mA.instanceMatrix.needsUpdate = mP.geometry.attributes.iB.needsUpdate = mA.geometry.attributes.iB.needsUpdate = true;
    };
    self.papillons = P; self.libellules = L;
  };
})();
