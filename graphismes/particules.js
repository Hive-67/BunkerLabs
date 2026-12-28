/* ABYDARA · poussière, gouttes, étincelles, éclats : tout vit dans une seule réserve, animée par la carte graphique.
   Une particule n'est écrite qu'une fois, à sa naissance ; sa chute, son freinage et sa dérive au vent sont calculés dans le shader. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, al = Math.random, PI = Math.PI;
  var POUSSIERE = 0, GOUTTE = 1, ETINCELLE = 2, GRAIN = 3, LUEUR = 4, BRUME = 5;
  ABY.Particules = function (scene, ciel, n) {
    var self = this, g = new T.PlaneGeometry(1, 1), A = {}, tete = 0, neuf = false, bas = n, hautI = 0, fin = 0, t = 0, attente = [];
    ['pA', 'pB', 'pC', 'pD', 'pE'].forEach(function (k) { var a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); A[k] = a; }); for (var i = 0; i < n; i++) A.pA.array[i * 4 + 3] = -1e4;
    var u = { aTemps: ABY.u.aTemps, uT: { value: 0 }, uSI: { value: 3 }, topColor: ciel.topColor, horizonColor: ciel.horizonColor, uV: { value: new T.Vector3() }, uL: { value: 0 } };
    var m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: ['attribute vec4 pA, pB, pC, pD, pE; uniform float uT; uniform vec3 uV; varying vec2 vQ; varying vec4 vC; varying vec3 vI;',
        'void main(){ float a = uT - pA.w, k = a / pB.w; vQ = position.xy * 2.; vC = pC; vI = vec3(k, pE.y, 0.); if (a < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }',
        // freinage exponentiel vers une vitesse limite : chute + dérive au vent
        ' float f = max(pD.z, .02), e = (1. - exp(-f * a)) / f; vec3 lim = vec3(0., -pD.w / f, 0.) + uV * pE.z; vec3 p = pA.xyz + lim * a + (pB.xyz - lim) * e, v = lim + (pB.xyz - lim) * exp(-f * a);',
        ' if (pC.w < .5) p += vec3(sin(a * 1.7 + pE.y * 9.), .3 * sin(a * 1.1 + pE.y * 5.), cos(a * 1.4 + pE.y * 7.)) * .22 * k;',
        ' float s = mix(pD.x, pD.y, pC.w < .5 || pC.w > 4.5 ? sqrt(k) : k); if (p.y < pE.x + .02) { p.y = pE.x + .02; if (pC.w > .5 && pC.w < 1.5) s = 0.; v = vec3(0., .001, 0.); }',
        ' vec4 c = viewMatrix * vec4(p, 1.); vec2 q = position.xy; vec3 vv = mat3(viewMatrix) * v;',
        ' if (pC.w > .5 && pC.w < 2.5) { float l = length(vv.xy); vec2 d = l > .05 ? vv.xy / l : vec2(0., 1.); float et = pC.w < 1.5 ? 1. + min(l * .10, 2.6) : 1. + min(l * .55, 9.); q = d * q.y * et + vec2(d.y, -d.x) * q.x; }',
        ' else { float r = pE.y * 6.28 + (pC.w < .5 ? (pE.y - .5) * a * .9 : (pE.y - .5) * a * 9.); q = mat2(cos(r), sin(r), -sin(r), cos(r)) * q; }',
        ' vI.z = clamp((-c.z - .8) / 2.6, 0., 1.); c.xy += q * s; c.z += s * .35; gl_Position = projectionMatrix * c; }'].join('\n'),
      fragmentShader: ['uniform sampler2D aBruits; uniform vec3 aSoleilDir, aSoleilCoul, topColor, horizonColor; uniform float uSI, uL; varying vec2 vQ; varying vec4 vC; varying vec3 vI;',
        'void main(){ float r = length(vQ); if (r > 1.) discard; float k = vI.x, ty = vC.w; vec3 lum = aSoleilCoul * uSI * .24 * max(aSoleilDir.y + .12, 0.) + horizonColor * .34 + topColor * .22 + uL; vec3 c; float a;',
        ' if (ty < .5 || ty > 4.5) { float b = texture2D(aBruits, vQ * .16 + vI.y * 3.7).r * .65 + texture2D(aBruits, vQ * .38 - vI.y * 5.1).g * .35; float d = (1. - r) * 1.35 + (b - .5) * 1.7 - k * .55; a = smoothstep(.05, .75, d) * smoothstep(0., .07, k) * pow(1. - k, 1.4) * (ty < .5 ? .60 : .17) * vI.z; c = vC.rgb * lum * (.72 + .45 * smoothstep(-.8, .9, vQ.y + (b - .5) * 2.)); gl_FragColor = vec4(c * a, a); }',
        ' else if (ty < 1.5) { vec2 q = vQ; float h = 1. - r * r; float bord = smoothstep(.25, 1., r); float ec = smoothstep(.24, .0, length(q - vec2(-.28, .38))); a = smoothstep(1., .82, r) * (.30 + .50 * bord); c = mix(vC.rgb, vec3(1.), bord * .45) * lum * .95; gl_FragColor = vec4(c * a + aSoleilCoul * uSI * ec * .55, a); }',
        ' else if (ty < 2.5) { float x = abs(vQ.x), y = abs(vQ.y); a = smoothstep(1., .0, x * 1.6) * smoothstep(1., .1, y); a *= a; gl_FragColor = vec4(mix(vC.rgb, vec3(1., .95, .82), pow(a, 3.)) * a * (1. - k * k) * 5., 0.); }',
        ' else if (ty < 3.5) { a = smoothstep(1., .75, max(abs(vQ.x) * .9 + abs(vQ.y) * .5, abs(vQ.y) * .95)) * smoothstep(1., .8, k); c = vC.rgb * lum * (.7 + .5 * vQ.y); gl_FragColor = vec4(c * a, a); }',
        ' else { float g = exp(-r * r * 22.) * 2.4 + exp(-r * 4.5) * .42 * (1. - r); vec2 q = abs(vQ); g += .55 * smoothstep(.10, 0., min(q.x, q.y)) * pow(1. - r, 3.); gl_FragColor = vec4(vC.rgb * g * (1. - k) * (.75 + .25 * sin(k * 40. + vI.y * 30.)) * 1.7, 0.); }',
        '}'].join('\n') });
    var im = new T.InstancedMesh(g, m, n); im.frustumCulled = false; im.renderOrder = 11; im.castShadow = im.receiveShadow = false; for (i = 0; i < n; i++) im.setMatrixAt(i, new T.Matrix4()); scene.add(im);
    /* o : { x, y, z, vx, vy, vz, vie, t0, t1, c (Color), frein, g, sol, vent, retard } */
    this.naitre = function (ty, x, y, z, vx, vy, vz, vie, t0, t1, c, frein, gr, sol, vent, retard) {
      var i = tete * 4; A.pA.array.set([x, y, z, t + (retard || 0)], i); A.pB.array.set([vx, vy, vz, vie], i); A.pC.array.set([c.r, c.g, c.b, ty], i); A.pD.array.set([t0, t1, frein, gr], i); A.pE.array.set([sol == null ? -1e3 : sol, al(), vent || 0, 0], i);
      bas = Math.min(bas, tete); hautI = Math.max(hautI, tete); tete = (tete + 1) % n; neuf = true; fin = Math.max(fin, t + vie + (retard || 0));
    };
    var N = this.naitre, C = {}; function coul(h) { return C[h] || (C[h] = new T.Color(h)); }
    var SABLE = coul(0xd9b27a), SOMBRE = coul(0xa67c4a), EAU = coul(0xa9dfe8), ECUME = coul(0xe8f6f8);
    this.poussiere = function (x, y, z, k, force, c) { // k bouffées et quelques grains
      force = force || 1; c = c == null ? SABLE : coul(c); for (var i = 0; i < k; i++) { var a = al() * 2 * PI, v = (1.1 + al() * 2.6) * force; N(POUSSIERE, x + Math.cos(a) * .2, y + .12 + al() * .2, z + Math.sin(a) * .2, Math.cos(a) * v, .5 + al() * 1.5 * force, Math.sin(a) * v, .8 + al() * 1.1, .35 + al() * .3, (1.1 + al() * 1.3) * Math.sqrt(force), c, 2.6, -.12, y, .28); }
      for (i = 0; i < k * 1.4; i++) { a = al() * 2 * PI; v = (1 + al() * 3.4) * force; N(GRAIN, x, y + .1, z, Math.cos(a) * v, 2 + al() * 3.6 * force, Math.sin(a) * v, .5 + al() * .5, .05 + al() * .05, .04, al() < .5 ? c : SOMBRE, .4, 17, y, 0); }
    };
    this.gerbe = function (x, y, z, k, force, bas, surGoutte, c) { // couronne d'eau, gouttes hautes, brume ; chaque goutte qui retombe peut prévenir
      c = c == null ? EAU : coul(c); for (var i = 0; i < k; i++) { var a = al() * 2 * PI, co = i < k * .6, v = (co ? 1.6 + al() * 1.6 : al() * 1.3) * force, vy = (co ? 2.6 + al() * 2.0 : 4 + al() * 3.4) * force, vie = 2 * vy / 17 + .35; N(GOUTTE, x + Math.cos(a) * .3, y + .05, z + Math.sin(a) * .3, Math.cos(a) * v, vy, Math.sin(a) * v, vie, .06 + al() * al() * .16, .04 + al() * .05, c, .25, 17, bas); if (surGoutte && i % 4 === 0 && attente.length < 40) attente.push([t + 2 * vy / 17, x + Math.cos(a) * v * 2 * vy / 17, z + Math.sin(a) * v * 2 * vy / 17, surGoutte]); }
      for (i = 0; i < Math.min(5, k * .12); i++) { a = al() * 2 * PI; N(BRUME, x, y + .2, z, Math.cos(a) * 1.4 * force, 1.2 * force * al() + .6, Math.sin(a) * 1.4 * force, .5 + al() * .5, .4, 1.3 * force, ECUME, 3, 2, bas, .2); }
    };
    this.etincelles = function (x, y, z, k, h, force) { force = force || 1; var c = coul(h); for (var i = 0; i < k; i++) { var a = al() * 2 * PI, b = al() * 1.4 - .3, v = (4 + al() * 9) * force; N(ETINCELLE, x, y, z, Math.cos(a) * Math.cos(b) * v, Math.sin(b) * v + 2, Math.sin(a) * Math.cos(b) * v, .22 + al() * .42, .05 + al() * .05, .02, c, 2.2, 15); } };
    this.eclat = function (x, y, z, k, h) { var c = coul(h); for (var i = 0; i < k; i++) { var a = al() * 2 * PI, v = .8 + al() * 3.2; N(LUEUR, x + Math.cos(a) * .3, y + (al() - .5) * .8, z + Math.sin(a) * .3, Math.cos(a) * v, 1.2 + al() * 3.6, Math.sin(a) * v, .7 + al() * .9, .34 + al() * .30, .05, c, 2.4, -.7, null, .15); } };
    this.debris = function (x, y, z, k, h, force, sol) { var c = coul(h); for (var i = 0; i < k; i++) { var a = al() * 2 * PI, v = (1 + al() * 4) * force; N(GRAIN, x, y, z, Math.cos(a) * v, 1.5 + al() * 4 * force, Math.sin(a) * v, .7 + al() * .6, .05 + al() * .10, .05, c, .5, 18, sol, 0); } };
    this.maj = function (dt, soleil, vent, lampe) {
      t += dt; u.uT.value = t; u.uSI.value = soleil; u.uV.value.set(1.6 * vent, 0, .7 * vent); u.uL.value = lampe || 0; im.visible = t < fin;
      for (var i = attente.length - 1; i >= 0; i--) if (attente[i][0] <= t) { var q = attente.splice(i, 1)[0]; q[3](q[1], q[2]); }
      if (neuf) { for (var k in A) { A[k].clearUpdateRanges(); A[k].addUpdateRange(bas * 4, (hautI - bas + 1) * 4); A[k].needsUpdate = true; } neuf = false; bas = n; hautI = 0; }
    };
    this.onde = function (retard, x, z, fn) { attente.push([t + retard, x, z, fn]); };
    self.mesh = im;
  };
})();
