/* ABYDARA · le sable, l'eau et la surface de la porte (utilise graphismes/moteur.js) */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, U = ABY.u;
  var tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  var PLEIN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  function cible(t, filtre) { return new T.WebGLRenderTarget(t, t, { type: T.HalfFloatType, depthBuffer: false, minFilter: filtre || T.LinearFilter, magFilter: filtre || T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: false }); }

  /* ---------- traces dans le sable ----------
     Une carte de 64 x 64 unités qui se répète autour du joueur : chaque pas y creuse une empreinte, le vent la comble. */
  var TR = 64, MAXPAS = 48;
  ABY.Traces = function (renderer, mobile) {
    var c = cible(mobile ? 512 : 1024), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), pas = [], pret = false; sc.matrixWorldAutoUpdate = true;
    var uj = { value: new T.Vector2() }, uk = { value: 0.01 };
    var voile = new T.Mesh(tri, new T.ShaderMaterial({ vertexShader: PLEIN, depthTest: false, depthWrite: false, toneMapped: false, fog: false, transparent: true, blending: T.NormalBlending, uniforms: { uJ: uj, uK: uk },
      fragmentShader: 'uniform vec2 uJ; uniform float uK; varying vec2 vUv; void main(){ vec2 d = abs(fract(vUv - uJ / ' + TR + '. + .5) - .5); float loin = smoothstep(.40, .47, max(d.x, d.y)); gl_FragColor = vec4(0., 0., 0., max(uK, loin)); }' }));
    voile.frustumCulled = false; voile.renderOrder = 0; sc.add(voile);
    var g = new T.PlaneGeometry(1, 1), m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, fog: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      vertexShader: 'varying vec2 vQ; varying float vF; void main(){ vQ = position.xy * 2.; vF = instanceColor.r; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vQ; varying float vF; void main(){ vec2 q = vQ; q.x *= 1.15 + .35 * smoothstep(-.2, .5, -q.y); float r = length(q * vec2(1.25, 1.)); float creux = smoothstep(.80, .45, r); float bord = smoothstep(.62, .80, r) * smoothstep(1., .82, r); gl_FragColor = vec4(creux * vF, bord * vF * .8, 0., 1.); }' });
    var im = new T.InstancedMesh(g, m, MAXPAS * 4); im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAXPAS * 12), 3); im.frustumCulled = false; im.renderOrder = 1; im.position.z = -0.5; sc.add(im);
    var M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), Z = new T.Vector3(0, 0, 1);
    this.texture = c.texture;
    this.poser = function (x, z, cap, larg, long, force) { if (pas.length < MAXPAS) pas.push([x, z, cap, larg, long, force]); };
    this.maj = function (dt, x, z, vent) {
      uj.value.set(x, z); uk.value = Math.min(1, dt * (.022 + vent * .03)); var n = 0;
      for (var i = 0; i < pas.length; i++) {
        var p = pas[i], u = ((p[0] / TR) % 1 + 1) % 1, v = ((p[1] / TR) % 1 + 1) % 1, r = p[4] / TR;
        for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) {
          var px = u + a, py = v + b; if (px < -r || px > 1 + r || py < -r || py > 1 + r || n >= MAXPAS * 4) continue;
          M.compose(P.set(px * 2 - 1, py * 2 - 1, 0), Q.setFromAxisAngle(Z, -p[2]), S.set(p[3] / TR * 2, p[4] / TR * 2, 1)); im.setMatrixAt(n, M); im.instanceColor.setXYZ(n, p[5], 0, 0); n++;
        }
      }
      im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } pas.length = 0;
      var auto = renderer.autoClear, av = renderer.getRenderTarget(); renderer.setRenderTarget(c); if (!pret) { renderer.setClearColor(0, 1); renderer.clear(); pret = true; } renderer.autoClear = false; renderer.render(sc, cam); renderer.setRenderTarget(av); renderer.autoClear = auto;
    };
  };

  /* ---------- le sable ----------
     Rides de vent à deux échelles, roche sur les pentes, berges mouillées, lumière qui danse au fond du bassin, empreintes, éclats de mica. */
  ABY.matiereSable = function (traces, bassin, mobile) {
    var m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true, envMapIntensity: .9 }), t = ABY.tex;
    m.onBeforeCompile = function (s) {
      ABY.brancher(s); var u = s.uniforms; u.tSc = { value: t['sable-c'] }; u.tSn = { value: t['sable-n'] }; u.tRc = { value: t['roche-c'] }; u.tRn = { value: t['roche-n'] }; u.tTr = { value: traces.texture }; u.uBas = { value: new T.Vector4(bassin.x, bassin.z, bassin.r, bassin.y) };
      s.vertexShader = 'varying vec3 vP; varying vec3 vNm;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vP = transformed; vNm = objectNormal;');
      s.fragmentShader = ['varying vec3 vP; varying vec3 vNm; uniform sampler2D tSc, tSn, tRc, tRn, tTr, aBruits; uniform vec4 uBas; uniform float aTemps;\n' + (mobile ? '#define LEGER\n' : ''),
        'uniform vec3 aSoleilDir; vec3 nSable; float rSable;',
        'float hs2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n'].join('\n').replace('uniform vec3 aSoleilDir;', '') + s.fragmentShader
        .replace('#include <map_fragment>', [
          ' vec2 w = vP.xz; float dc = distance(w, cameraPosition.xz); vec3 b1 = texture2D(aBruits, w * .0125).rgb, b2 = texture2D(aBruits, w * .061).rgb;',
          ' vec2 ua = w * .118, ub = mat2(.82, .57, -.57, .82) * w * .031; float loin = smoothstep(18., 95., dc); float dalt = smoothstep(.35, .65, b1.r);',
          ' vec3 ca = texture2D(tSc, ua).rgb, cb = texture2D(tSc, ub).rgb; vec3 sab = mix(ca, cb, .35 + .55 * loin);',
          ' vec2 na = texture2D(tSn, ua).xy * 2. - 1., nb = texture2D(tSn, ub).xy * 2. - 1.; float plat = smoothstep(.62, .95, vNm.y);',
          ' vec2 nn = na * (1. - loin * .85) * mix(.55, 1.15, dalt) * plat + nb * (.55 + .5 * loin); rSable = .95;',
          ' sab *= mix(vec3(.80, .74, .70), vec3(1.10, 1.06, 1.), smoothstep(.2, .8, b1.g * .6 + b2.r * .4)); { vec3 vc = vColor.rgb; float lv = dot(vc, vec3(.33)); vc = mix(vec3(lv), vc, .30); sab = mix(vec3(dot(sab, vec3(.33))), sab, .80) * vc * 1.62 * vec3(1.02, 1., .97); }',
          // roche des falaises et des pentes fortes
          ' float roc = smoothstep(.80, .66, vNm.y + (b2.g - .5) * .22) + smoothstep(17., 27., vP.y + (b1.r - .5) * 18.) * smoothstep(.93, .80, vNm.y); roc = clamp(roc, 0., 1.);',
          ' if (roc > .01) { vec2 ur = vec2(w.x * .8 + w.y * .8, vP.y * 1.25) * .075; vec3 rc = mix(texture2D(tRc, w * .06).rgb, texture2D(tRc, ur).rgb, smoothstep(.9, .7, vNm.y)); vec2 rn = texture2D(tRn, ur).xy * 2. - 1.; sab = mix(sab, rc * vec3(.95, .86, .76), roc); nn = mix(nn, rn * 1.4, roc); }',
          // berges et fond du bassin
          ' float rb = distance(w, uBas.xy); float mouille = smoothstep(uBas.z + 2.4, uBas.z - .4, rb + (b2.r - .5) * 1.6) * smoothstep(uBas.w + .9, uBas.w + .1, vP.y); sab *= mix(vec3(1.), vec3(.50, .44, .38), mouille); rSable = mix(rSable, .34, mouille * .85); nn *= 1. - mouille * .5;',
          ' float prof = max(uBas.w - vP.y, 0.) * step(rb, uBas.z + .5); if (prof > 0.) { vec2 k = w * .16 + nn * .02; float q = min(texture2D(aBruits, k + aTemps * vec2(.013, .009)).b, texture2D(aBruits, k * 1.31 - aTemps * vec2(.010, .014)).b); sab *= 1. + pow(q, 3.) * 3.2 * smoothstep(0., .5, prof); }',
          // empreintes
          ' vec2 ut = w / 64.; float px = 1. / 700.; vec2 e0 = texture2D(tTr, ut).rg; vec2 ex = texture2D(tTr, ut + vec2(px, 0.)).rg, ey = texture2D(tTr, ut + vec2(0., px)).rg; float h0 = e0.g - e0.r, ek = (1. - roc) * smoothstep(34., 24., dc) * plat; nn += -vec2(ex.g - ex.r - h0, ey.g - ey.r - h0) * -1.5 * -1. * ek; sab *= 1. - e0.r * .24 * ek;',
          ' nSable = normalize(vNm + vec3(nn.x, 0., nn.y) * .95); diffuseColor.rgb = sab;'].join('\n'))
        .replace('#include <color_fragment>', '')
        .replace('#include <roughnessmap_fragment>', ' float roughnessFactor = rSable;')
        .replace('#include <normal_fragment_maps>', [' normal = normalize((viewMatrix * vec4(nSable, 0.)).xyz);'].join('\n'))
        .replace('#include <emissivemap_fragment>', ['#include <emissivemap_fragment>',
          '#ifndef LEGER',
          ' { vec2 q = floor(vP.xz * 26.); float g = hs2(q); if (g > .985) { vec3 v = normalize(cameraPosition - vP); vec3 f = normalize(nSable + (vec3(hs2(q + 3.), hs2(q + 5.), hs2(q + 9.)) - .5) * 1.1); float e = pow(max(dot(reflect(-aSoleilDir, f), v), 0.), 60.); totalEmissiveRadiance += vec3(1., .85, .6) * e * 1.6 * smoothstep(40., 8., distance(cameraPosition, vP)) * (1. - rSable * 0.) * aSable; } }',
          '#endif'].join('\n').replace(' * aSable', ''));
    };
    m.customProgramCacheKey = function () { return 'abysable' + (mobile ? 1 : 0); };
    return m;
  };

  /* ---------- le bassin de l'oasis ----------
     Les ronds dans l'eau sont calculés pour de vrai : chaque pas, poisson ou goutte pousse la surface, l'onde se propage et rebondit sur la berge. */
  ABY.Bassin = function (renderer, scene, camera, skyUni, o) {
    var self = this, N = 256, a = cible(N), b = cible(N), gouttes = [], L = o.r * 2.3, acc = 0, auRepos = 0;
    a.texture.wrapS = a.texture.wrapT = b.texture.wrapS = b.texture.wrapT = T.ClampToEdgeWrapping;
    var us = { tA: { value: null }, uG: { value: [] }, uN: { value: 0 }, uR: { value: o.r / L } }; for (var i = 0; i < 10; i++) us.uG.value.push(new T.Vector4());
    var sim = new T.Mesh(tri, new T.ShaderMaterial({ vertexShader: PLEIN, uniforms: us, depthTest: false, depthWrite: false, toneMapped: false, fog: false, blending: T.NoBlending,
      fragmentShader: ['uniform sampler2D tA; uniform vec4 uG[10]; uniform int uN; uniform float uR; varying vec2 vUv; const float P = 1. / ' + N + '.;',
        'void main(){ vec2 c = texture2D(tA, vUv).rg; float m = (texture2D(tA, vUv + vec2(P, 0.)).r + texture2D(tA, vUv - vec2(P, 0.)).r + texture2D(tA, vUv + vec2(0., P)).r + texture2D(tA, vUv - vec2(0., P)).r) * .5;',
        ' float h = (m - c.g) * .986; for (int i = 0; i < 10; i++) { if (i >= uN) break; float d = distance(vUv, uG[i].xy) / uG[i].z; h += uG[i].w * exp(-d * d * 3.); }',
        ' h *= smoothstep(uR * 1.12, uR * 1.02, distance(vUv, vec2(.5))); gl_FragColor = vec4(clamp(h, -1., 1.), c.r, 0., 1.); }'].join('\n') })), sq = new T.Scene(), cq = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); sim.frustumCulled = false; sq.add(sim);
    // surface : disque en anneaux, plus fin vers le bord
    var pos = [], idx = [], R = 40, A = 96; for (var r = 0; r <= R; r++) for (var k = 0; k <= A; k++) { var q = r / R * o.r * 1.06, t = k / A * Math.PI * 2; pos.push(Math.cos(t) * q, 0, Math.sin(t) * q); }
    for (r = 0; r < R; r++) for (k = 0; k < A; k++) { var v0 = r * (A + 1) + k; idx.push(v0, v0 + 1, v0 + A + 1, v0 + 1, v0 + A + 2, v0 + A + 1); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    var miroir = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, samples: 0 }), mCam = new T.PerspectiveCamera(), mat4 = new T.Matrix4();
    var uni = T.UniformsUtils.merge([T.UniformsLib.fog, { tH: { value: null }, tM: { value: null }, tN: { value: null }, uMi: { value: 0 }, uMat: { value: mat4 }, uC: { value: new T.Vector4(o.x, o.z, L, o.r) }, uProf: { value: o.prof }, uSI: { value: 3 } }]);
    uni.uMat.value = mat4; uni.topColor = skyUni.topColor; uni.horizonColor = skyUni.horizonColor; uni.tN.value = ABY.tex['ondes-n'];
    var mat = new T.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, fog: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: ['#include <fog_pars_vertex>', 'uniform sampler2D tH; uniform vec4 uC; uniform mat4 uMat; varying vec3 vP; varying vec4 vM; varying vec2 vS;',
        'void main(){ vec4 w = modelMatrix * vec4(position, 1.); vS = (w.xz - uC.xy) / uC.z + .5; w.y += texture2D(tH, vS).r * .32; vP = w.xyz; vM = uMat * w; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;', '#include <fog_vertex>', '}'].join('\n'),
      fragmentShader: ['#include <fog_pars_fragment>', 'uniform sampler2D tH, tM, tN, aBruits; uniform vec4 uC; uniform float uMi, uProf, aTemps, uSI; uniform vec3 topColor, horizonColor; varying vec3 vP; varying vec4 vM; varying vec2 vS;',
        'void main(){ vec3 V = normalize(cameraPosition - vP); float r = distance(vP.xz, uC.xy) / uC.w; const float P = 1. / ' + N + '.;',
        ' vec2 n1 = texture2D(tN, vP.xz * .13 + aTemps * vec2(.011, .017)).xy * 2. - 1., n2 = texture2D(tN, vP.zx * .29 - aTemps * vec2(.021, .012)).xy * 2. - 1.;',
        ' float hx = texture2D(tH, vS + vec2(P, 0.)).r - texture2D(tH, vS - vec2(P, 0.)).r, hy = texture2D(tH, vS + vec2(0., P)).r - texture2D(tH, vS - vec2(0., P)).r;',
        ' vec3 n = normalize(vec3(-(n1.x + n2.y) * .10 - hx * 2.6, 1., -(n1.y + n2.x) * .10 - hy * 2.6)); if (V.y < 0.) n = -n;',
        ' float nv = max(dot(n, V), .02), F = .02 + .98 * pow(1. - nv, 5.); vec3 Rf = reflect(-V, n); Rf.y = abs(Rf.y);',
        ' vec3 ciel = mix(horizonColor, topColor, 1. - pow(1. - Rf.y, 2.6)); vec2 um = vM.xy / vM.w + n.xz * .10; vec4 mi = texture2D(tM, clamp(um, .002, .998)); vec3 refl = mix(ciel, mi.rgb / (1. + max(0., dot(mi.rgb, vec3(.333)) - 1.) * .6), uMi);',
        ' float bord = smoothstep(1.03, .90, r + (texture2D(aBruits, vP.xz * .11).r - .5) * .05); float prof = uProf * (1. - smoothstep(.15, 1., r));',
        ' float ab = 1. - exp(-prof * 1.15 / max(V.y, .25)); vec3 lum = aSoleilCoul * uSI * .20 * max(aSoleilDir.y, 0.) + horizonColor * .35 + topColor * .30; vec3 eau = mix(vec3(.10, .56, .54), vec3(.012, .20, .27), smoothstep(.1, 1.1, prof)) * lum;',
        ' vec3 H = normalize(V + aSoleilDir); float sp = pow(max(dot(n, H), 0.), 1100.) * 24. + pow(max(dot(n, H), 0.), 160.) * .16; vec3 ecl = aSoleilCoul * uSI * sp * .45;',
        ' float cr = clamp(abs(hx) + abs(hy), 0., 1.); float mousse = smoothstep(.93, 1., r + sin(aTemps * .9 + r * 30.) * .008) * smoothstep(.35, .75, texture2D(aBruits, vP.xz * .35 + aTemps * .01).g) + smoothstep(.10, .34, cr) * .55;',
        ' float al = F + (1. - F) * ab * .92; vec3 c = refl * F + eau * (1. - F) * ab + ecl; c = mix(c, lum * 1.5, mousse * .55); al = clamp(mix(al, 1., mousse * .5), 0., 1.) * bord; c *= bord;',
        ' gl_FragColor = vec4(c, al);',
        '#ifdef USE_FOG', ' gl_FragColor.rgb = abyBrume(c / max(al, .001), vAbyMonde) * al;', '#endif', '}'].join('\n') });
    this.mesh = new T.Mesh(g, mat); this.mesh.position.set(o.x, o.y, o.z); this.mesh.renderOrder = 3; scene.add(this.mesh); this.uni = uni;
    this.goutte = function (x, z, rayon, force) { if (gouttes.length < 40) gouttes.push([x, z, rayon, force]); };
    this.miroir = true;
    var masques = []; this.masquer = function (l) { masques = l; };
    function reflet() {
      renderer.getDrawingBufferSize(taille); var w = Math.max(64, taille.x >> 1), h = Math.max(64, taille.y >> 1); if (miroir.width !== w || miroir.height !== h) miroir.setSize(w, h);
      // caméra symétrique sous la surface
      camera.updateMatrixWorld(); var y = o.y, p = pA.setFromMatrixPosition(camera.matrixWorld), d = camera.getWorldDirection(pB); mCam.position.set(p.x, 2 * y - p.y, p.z); pC.set(p.x + d.x, 2 * y - (p.y + d.y), p.z + d.z); mCam.up.set(0, 1, 0); mCam.lookAt(pC); mCam.projectionMatrix.copy(camera.projectionMatrix); mCam.updateMatrixWorld(); mCam.matrixWorldInverse.copy(mCam.matrixWorld).invert();
      mat4.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse);
      // on coupe tout ce qui est sous l'eau (plan proche oblique)
      plan.set(haut, -y).applyMatrix4(mCam.matrixWorldInverse); cl.set(plan.normal.x, plan.normal.y, plan.normal.z, plan.constant); var pm = mCam.projectionMatrix.elements; qq.set((Math.sign(cl.x) + pm[8]) / pm[0], (Math.sign(cl.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]); cl.multiplyScalar(2 / cl.dot(qq)); pm[2] = cl.x; pm[6] = cl.y; pm[10] = cl.z + 1 - .003; pm[14] = cl.w;
      mCam.projectionMatrixInverse.copy(mCam.projectionMatrix).invert();
      var vus = masques.map(function (x) { var v = x.visible; x.visible = false; return v; }), av = renderer.getRenderTarget(), om = renderer.shadowMap.needsUpdate; self.mesh.visible = false; renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(miroir); renderer.clear(); renderer.render(scene, mCam); renderer.setRenderTarget(av); self.mesh.visible = true; renderer.shadowMap.needsUpdate = om; masques.forEach(function (x, i) { x.visible = vus[i]; });
    }
    var taille = new T.Vector2(), pA = new T.Vector3(), pB = new T.Vector3(), pC = new T.Vector3(), plan = new T.Plane(), haut = new T.Vector3(0, 1, 0), cl = new T.Vector4(), qq = new T.Vector4();
    var tour = 0, vue = new T.Frustum(), mat4b = new T.Matrix4(), boule = new T.Sphere(new T.Vector3(o.x, o.y, o.z), o.r + 1.5);
    this.maj = function (dt, soleil) {
      uni.uSI.value = soleil; var dist = Math.hypot(camera.position.x - o.x, camera.position.z - o.z); if (dist > 90) { gouttes.length = 0; return; }
      acc = Math.min(acc + dt, .05); var av = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false;
      while (acc >= 1 / 60) {
        acc -= 1 / 60; var n = Math.min(10, gouttes.length); us.uN.value = n; for (var i = 0; i < n; i++) { var q = gouttes.shift(); us.uG.value[i].set((q[0] - o.x) / L + .5, (q[1] - o.z) / L + .5, q[2] / L, q[3]); }
        us.tA.value = a.texture; renderer.setRenderTarget(b); renderer.render(sq, cq); var t = a; a = b; b = t;
      }
      renderer.autoClear = auto; renderer.setRenderTarget(av); uni.tH.value = a.texture;
      tour++; vue.setFromProjectionMatrix(mat4b.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); var m = self.miroir && dist < 48 && camera.position.y > o.y && !!(o.soleil && o.soleil.shadow.map), vu = vue.intersectsSphere(boule); // les ombres d'abord
      uni.uMi.value = m ? 1 : 0; if (m && vu && (dist < 20 || tour & 1)) { uni.tM.value = miroir.texture; reflet(); } // hors champ : rien ; au loin : une image sur deux
    };
  };

  /* fontaines, abreuvoirs et citernes de la ville */
  ABY.matiereEau = function (couleur) {
    var m = new T.MeshStandardMaterial({ color: couleur || 0x1b8a94, roughness: .06, metalness: 0, normalMap: ABY.tex['ondes-n'], envMapIntensity: 1.6, transparent: true, opacity: .90 });
    m.onBeforeCompile = function (s) {
      ABY.brancher(s); s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vP = (mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix);');
      s.fragmentShader = 'varying vec3 vP; uniform float aTemps; uniform sampler2D aBruits;\n' + s.fragmentShader
        .replace('#include <normal_fragment_maps>', ' vec2 q = vP.xz * .22; vec2 e = texture2D(normalMap, q + aTemps * vec2(.03, .02)).xy + texture2D(normalMap, q * 1.9 - aTemps * vec2(.02, .035)).yx - 1.; normal = normalize(normal + (viewMatrix * vec4(e.x, 0., e.y, 0.)).xyz * .34); { float k = min(texture2D(aBruits, q * .8 + e * .03 + aTemps * .012).b, texture2D(aBruits, q * 1.1 - aTemps * .015).b); diffuseColor.rgb *= 1. + pow(k, 3.) * 2.2; }');
    };
    m.customProgramCacheKey = function () { return 'abyeau'; }; return m;
  };

  /* ---------- la surface de la porte : une nappe d'énergie liquide ---------- */
  ABY.PORTE = ['uniform float uTime; uniform float uGlow; uniform sampler2D aBruits; varying vec2 vUv;',
    'float onde(vec2 p){ float t = uTime; return texture2D(aBruits, p * .55 + vec2(t * .021, -t * .017)).r * .6 + texture2D(aBruits, p * 1.35 - vec2(t * .034, t * .026)).g * .4; }',
    'void main(){ vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x); if (r > 1.) discard;',
    ' float tw = .55 * (1. - r) + uTime * .05; vec2 q = mat2(cos(tw), -sin(tw), sin(tw), cos(tw)) * p; q *= 1. + .10 * sin(uTime * .7 + r * 6.);',
    ' float h = onde(q), hx = onde(q + vec2(.012, 0.)) - h, hy = onde(q + vec2(0., .012)) - h; vec3 n = normalize(vec3(-hx * 7., -hy * 7., .32));',
    ' float bras = .75 * pow(.5 + .5 * sin(a * 3. + r * 7.5 - uTime * 1.3 + h * 5.), 3.) * smoothstep(0., .35, r) * smoothstep(1., .5, r);',
    ' float cou = texture2D(aBruits, q * 1.1 + n.xy * .16 + uTime * .012).b; float fil = pow(cou, 2.6);',
    ' vec3 L = normalize(vec3(-.4, .6, .7)); float sp = pow(max(dot(n, L), 0.), 26.);',
    ' vec3 c = mix(vec3(.004, .035, .13), vec3(.02, .20, .46), smoothstep(.25, .75, h)); c += vec3(.06, .42, .85) * fil * .50 + vec3(.20, .58, .95) * bras * .42 + vec3(.6, .9, 1.) * sp * .30;',
    ' float coeur = exp(-r * r * 9.); c += vec3(.35, .78, 1.) * coeur * (.80 + .22 * sin(uTime * 1.9)); float bord = smoothstep(.80, 1., r); c += vec3(.22, .70, 1.) * bord * (.8 + .7 * texture2D(aBruits, vec2(a * .6, uTime * .11 - r)).g) * 1.7;',
    ' gl_FragColor = vec4(c * uGlow * 1.25, smoothstep(1., .985, r)); }'].join('\n');
})();
