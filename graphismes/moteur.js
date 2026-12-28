/* ABYDARA · moteur graphique
   Matières fabriquées dans Blender, ciel, brume, reflets, eau et rendu final.
   Chargé avant le jeu, qui l'utilise à travers window.ABY. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY = { tex: {}, modeles: {}, mobile: false };
  var BASE = 'graphismes/';

  /* ---------- valeurs partagées par tous les shaders ---------- */
  var U = ABY.u = {
    aTemps: { value: 0 },
    aSoleilDir: { value: new T.Vector3(-0.55, 0.3, -0.8).normalize() },
    aSoleilCoul: { value: new T.Color(0xffb36b) },
    aBrume: { value: new T.Vector4(0.0032, 0.055, 4, 1) }, // densité, chute avec la hauteur, niveau de base, force du halo
    aBruits: { value: null },
    aVent: { value: 0.35 }
  };

  /* ---------- brume : distance, hauteur, et halo du côté du soleil ---------- */
  T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vAbyMonde;\n#endif';
  T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z;\n vAbyMonde = (mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix);\n#endif';
  T.ShaderChunk.fog_pars_fragment = [
    '#ifdef USE_FOG',
    ' uniform vec3 fogColor; varying float vFogDepth; varying vec3 vAbyMonde;',
    ' uniform vec3 aSoleilDir; uniform vec3 aSoleilCoul; uniform vec4 aBrume;',
    ' #ifdef FOG_EXP2',
    '  uniform float fogDensity;',
    ' #else',
    '  uniform float fogNear; uniform float fogFar;',
    ' #endif',
    ' vec3 abyBrume(vec3 c, vec3 p) {',
    '  vec3 v = p - cameraPosition; float d = length(v); v /= max(d, .001);',
    '  float f = smoothstep(fogNear, fogFar, d);',
    '  float k = v.y * aBrume.y; k = abs(k) < 1e-4 ? 1e-4 : k;',
    '  float od = aBrume.x * exp(-max(cameraPosition.y - aBrume.z, 0.) * aBrume.y) * (1. - exp(-d * k)) / k;',
    '  f = 1. - (1. - f * f) * exp(-max(od, 0.));',
    '  float s = max(dot(v, aSoleilDir), 0.); vec3 b = fogColor + aSoleilCoul * (pow(s, 6.) * .34 + pow(s, 40.) * .5) * aBrume.w;',
    '  return mix(c, b, clamp(f, 0., 1.));',
    ' }',
    '#endif'].join('\n');
  T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = abyBrume(gl_FragColor.rgb, vAbyMonde);\n#endif';
  ABY.brancher = function (shader) {
    shader.uniforms.aSoleilDir = U.aSoleilDir; shader.uniforms.aSoleilCoul = U.aSoleilCoul; shader.uniforms.aBrume = U.aBrume;
    shader.uniforms.aTemps = U.aTemps; shader.uniforms.aBruits = U.aBruits; shader.uniforms.aVent = U.aVent;
  };
  T.Material.prototype.onBeforeCompile = function (shader) { window.ABY.brancher(shader); };

  /* ---------- chargement des images et des modèles ---------- */
  var MATIERES = ['pierre', 'gres', 'dalles', 'basalte', 'enduit', 'bois', 'roche', 'sable', 'tissu', 'ecailles', 'metal', 'ecorce'];
  function image(nom, srgb) {
    return fetch(BASE + 'matieres/' + (ABY.mobile ? 'm/' : '') + nom + '.webp').then(function (r) { if (!r.ok) throw new Error(nom + ' ' + r.status); return r.blob(); })
      .then(function (b) {
        return createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(function (bm) { return [bm, false]; }, function () {
          return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok([i, true]); }; i.onerror = ko; i.src = URL.createObjectURL(b); });
        });
      }).then(function (d) {
        var t = new T.Texture(d[0]); t.flipY = d[1]; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = ABY.aniso;
        t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; ABY.tex[nom] = t; return t;
      });
  }
  ABY.charger = function (renderer, mobile, modeles, avance) {
    ABY.mobile = mobile; ABY.aniso = Math.min(mobile ? 4 : 16, renderer.capabilities.getMaxAnisotropy());
    var faits = 0, l = [];
    MATIERES.forEach(function (m) { l.push(image(m + '-c', true)); l.push(image(m + '-n', false)); l.push(image(m + '-o', false)); });
    l.push(image('ondes-n', false)); l.push(image('bruits', false).then(function (t) { U.aBruits.value = t; }));
    var g = new T.GLTFLoader();
    (modeles || []).forEach(function (nom) {
      l.push(g.loadAsync(BASE + 'modeles/' + nom + '.glb').then(function (r) { ABY.modeles[nom] = r; }));
    });
    l.forEach(function (p) { p.then(function () { faits++; if (avance) avance(faits / l.length); }); });
    return Promise.all(l);
  };

  /* ---------- matières ----------
     ABY.matiere('gres', { couleur, metal, rug, relief, rep, monde, sable, ... })
     monde : teinte qui varie sur de grandes distances et salissure près du sol (décor fixe)
     sable : quantité de sable posée sur les faces tournées vers le ciel */
  function rep(t, r) { if (!r) return t; var c = t.clone(); c.repeat.set(r[0], r[1]); c.needsUpdate = true; return c; }
  ABY.matiere = function (nom, o) {
    o = o || {};
    var m = new T.MeshStandardMaterial({
      map: o.sanscouleur ? null : rep(ABY.tex[nom + '-c'], o.rep), normalMap: rep(ABY.tex[nom + '-n'], o.rep),
      aoMap: rep(ABY.tex[nom + '-o'], o.rep), roughnessMap: rep(ABY.tex[nom + '-o'], o.rep),
      color: o.couleur == null ? 0xffffff : o.couleur, metalness: o.metal || 0, roughness: o.rug == null ? 1 : o.rug,
      emissive: o.emissive || 0, emissiveIntensity: o.emissiveIntensity == null ? 1 : o.emissiveIntensity,
      vertexColors: !!o.vertexColors, side: o.side || T.FrontSide, envMapIntensity: o.env == null ? 1 : o.env
    });
    m.normalScale.setScalar(o.relief == null ? 1 : o.relief); m.aoMapIntensity = o.ao == null ? 1 : o.ao;
    ABY.enrichir(m, o); return m;
  };
  ABY.enrichir = function (m, o) {
    o = o || {}; var monde = !!o.monde, sable = o.sable || 0, avant = o.avant, vent = o.vent;
    if (!monde && !avant && !vent) return m;
    m.onBeforeCompile = function (s) {
      ABY.brancher(s); if (avant) avant(s);
      if (monde) {
        s.vertexShader = 'varying vec3 vAbyP;\n' + s.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n vAbyP = (mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix);');
        s.fragmentShader = 'varying vec3 vAbyP; uniform sampler2D aBruits; vec3 abyB1, abyB2;\n' + s.fragmentShader
          .replace('#include <map_fragment>', ['#include <map_fragment>',
            ' abyB1 = texture2D(aBruits, vAbyP.xz * .017 + vAbyP.y * .011).rgb; abyB2 = texture2D(aBruits, vec2(vAbyP.x + vAbyP.z * .83, vAbyP.y * 1.3) * .061).rgb;',
            ' diffuseColor.rgb *= mix(vec3(.74, .70, .68), vec3(1.16, 1.13, 1.06), smoothstep(.15, .85, abyB1.r)) * mix(.88, 1.08, abyB2.g);'].join('\n'))
          .replace('#include <normal_fragment_maps>', ['#include <normal_fragment_maps>',
            ' float abyHaut = dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz);',
            ' float abyPose = smoothstep(.45, .98, abyHaut) * smoothstep(.30, .72, abyB2.r + abyB1.g * .35) * ' + sable.toFixed(2) + ';',
            ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .42, .20) * (.8 + .5 * abyB2.g), abyPose * .8);',
            ' roughnessFactor = mix(roughnessFactor, .95, abyPose);'].join('\n'));
      }
    };
    var cle = 'aby' + (monde ? 'm' + sable.toFixed(2) : '') + (o.cle || ''); m.customProgramCacheKey = function () { return cle; };
    return m;
  };

  /* ---------- ciel ---------- */
  ABY.CIEL = [
    'uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; uniform vec3 sunDir; uniform vec3 sunColor;',
    'uniform sampler2D aBruits; uniform float aTemps; uniform float aEtoiles; varying vec3 vDir;',
    'float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float nuage(vec2 p){ vec2 v = vec2(aTemps * .0016, aTemps * .0007); float a = texture2D(aBruits, p * .5 + v).r; float b = texture2D(aBruits, p * 1.7 - v * 1.4).g; float c = texture2D(aBruits, p * 5.1 + v * 2.).g; return a * .62 + b * .26 + c * .12; }',
    'void main(){',
    '  vec3 d = normalize(vDir), L = normalize(sunDir); float h = d.y, s = max(dot(d, L), 0.);',
    '  float jour = clamp(1. - aEtoiles, 0., 1.);',
    '  vec3 col = h > 0. ? mix(horizonColor, topColor, 1. - pow(1. - h, 2.6)) : mix(horizonColor, bottomColor, smoothstep(0., .35, -h));',
    '  float bas = exp(-max(h, 0.) * 9.);',
    '  col += sunColor * (pow(s, 5.) * .20 * (.4 + bas) + pow(s, 32.) * .34 + pow(s, 220.) * .9);',         // halo de poussière
    '  float disque = smoothstep(.99935, .99965, s); col += sunColor * disque * 14. * step(0., h + .02);',
    // étoiles et voie lactée
    '  if (aEtoiles > .01 && h > 0.) { vec2 q = d.xz / (1. + d.y) * 95.; vec2 c = floor(q); float n = hs(c); vec2 o = fract(q) - .5 - (vec2(hs(c + 7.), hs(c + 13.)) - .5) * .7;',
    '    float e = smoothstep(.13, 0., length(o)) * step(.86, n) * (.5 + .5 * sin(aTemps * (1.5 + n * 3.) + n * 60.)); vec3 voie = texture2D(aBruits, d.xz * 1.3 + d.y * .4).rgb;',
    '    float bande = exp(-pow(dot(d, normalize(vec3(.55, .35, -.75))) * 3.4, 2.)); col += (vec3(.85, .92, 1.) * e * (1.4 + bande * 2.) + vec3(.34, .36, .62) * bande * voie.r * voie.g * 1.1) * aEtoiles * smoothstep(0., .25, h); }',
    // deux étages de nuages, éclairés par le soleil
    '  if (h > .015) { vec2 p = d.xz / (h + .16); float cv = nuage(p * .42); float cl = nuage(p * .42 + L.xz * .05);',
    '    float den = smoothstep(.50, .80, cv) * smoothstep(.015, .16, h); float ombre = clamp((cl - cv) * 5. + .55, 0., 1.);',
    '    vec3 clair = mix(horizonColor * 1.05 + sunColor * .55, vec3(1.) * (.25 + .75 * jour), .35 * jour); vec3 sombre = mix(horizonColor, topColor, .55) * .82;',
    '    vec3 nc = mix(clair, sombre, ombre) + sunColor * pow(s, 9.) * (1. - den) * 1.3; col = mix(col, nc, den * .80);',
    '    float fil = texture2D(aBruits, vec2(p.x * .10 + p.y * .03, p.y * .55) + aTemps * .0006).r; col += (sunColor * .5 + horizonColor * .5) * smoothstep(.55, .95, fil) * .16 * smoothstep(.05, .3, h) * (.35 + .65 * jour); }',
    '  gl_FragColor = vec4(max(col, 0.), 1.);',
    '}'].join('\n');
  ABY.ciel = function (skyUni) {
    skyUni.aBruits = U.aBruits; skyUni.aTemps = U.aTemps; skyUni.aEtoiles = { value: 0 };
    return new T.Mesh(new T.SphereGeometry(520, 40, 24), new T.ShaderMaterial({
      uniforms: skyUni, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: ABY.CIEL }));
  };
  /* Le ciel éclaire tout : on le photographie en rond, et chaque matière le reflète selon sa rugosité. */
  ABY.environnement = function (renderer, scene, skyUni) {
    var pm = new T.PMREMGenerator(renderer), sc = new T.Scene(), actuel = null;
    var uni = {}; for (var k in skyUni) uni[k] = skyUni[k];
    var dome = new T.Mesh(new T.SphereGeometry(100, 32, 20), new T.ShaderMaterial({ uniforms: uni, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: ABY.CIEL.replace('disque * 14.', 'disque * 2.') }));
    var sol = new T.Mesh(new T.CircleGeometry(99, 32), new T.MeshBasicMaterial({ color: 0xb98a50, fog: false, toneMapped: false })); sol.rotation.x = -Math.PI / 2; sol.position.y = -3; sc.add(dome, sol);
    return function (couleurSol) {
      if (couleurSol) sol.material.color.copy(couleurSol);
      var n = pm.fromScene(sc, 0.02, 0.1, 200); scene.environment = n.texture; if (actuel) actuel.dispose(); actuel = n;
    };
  };

  /* ---------- rendu final ----------
     Image en haute dynamique, occlusion ambiante, halos, rayons de soleil, puis étalonnage. */
  var PLEIN = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  function passe(frag, uni, defs) {
    return new T.ShaderMaterial({ vertexShader: PLEIN, fragmentShader: frag, uniforms: uni, defines: defs || {}, depthTest: false, depthWrite: false, toneMapped: false, fog: false, blending: T.NoBlending });
  }
  ABY.Rendu = function (renderer, scene, camera) {
    var tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    var ecran = new T.Mesh(tri), sq = new T.Scene(), cq = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); ecran.frustumCulled = false; sq.add(ecran); sq.matrixWorldAutoUpdate = false;
    var self = this, taille = new T.Vector2(), reglage = '', C = {}, niveaux = 0;
    this.niveau = 0; // 0 : tout · 1 : halos et étalonnage · 2 : étalonnage seul
    function rt(w, h, type, prof, ech, filtre) {
      var o = { type: type || T.HalfFloatType, depthBuffer: !!prof, samples: ech || 0, minFilter: filtre || T.LinearFilter, magFilter: filtre || T.LinearFilter, generateMipmaps: false };
      var r = new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), o); if (prof) { r.depthTexture = new T.DepthTexture(r.width, r.height, T.UnsignedIntType); } return r;
    }
    function vider() { for (var k in C) { if (C[k].depthTexture) C[k].depthTexture.dispose(); C[k].dispose(); } C = {}; }
    function preparer() {
      renderer.getDrawingBufferSize(taille); var w = taille.x, h = taille.y, r = w + 'x' + h + '/' + self.niveau; if (r === reglage) return; reglage = r; vider();
      C.scene = rt(w, h, null, true, self.niveau === 0 ? 4 : self.niveau === 1 ? (ABY.mobile ? 2 : 4) : 0);
      if (self.niveau === 0) { C.ao = rt(w / 2, h / 2, T.UnsignedByteType); C.ao2 = rt(w / 2, h / 2, T.UnsignedByteType); C.ray = rt(w / 4, h / 4); C.ray2 = rt(w / 4, h / 4); }
      niveaux = self.niveau === 0 ? 6 : self.niveau === 1 ? 5 : 0; for (var i = 0; i < niveaux; i++) { C['b' + i] = rt(w / (2 << i), h / (2 << i)); }
    }
    function tirer(m, cible) { ecran.material = m; renderer.setRenderTarget(cible || null); renderer.render(sq, cq); }
    var PROF = 'uniform sampler2D tP; uniform vec4 uCam; uniform vec2 uTan; float lz(vec2 u){ float d = texture2D(tP, u).x; return uCam.x * uCam.y / (uCam.y - d * (uCam.y - uCam.x)); } vec3 vp(vec2 u){ float z = lz(u); return vec3((u * 2. - 1.) * uTan * z, -z); }\n';
    var uCam = { value: new T.Vector4() }, uTan = { value: new T.Vector2() }, uPx = { value: new T.Vector2() };
    var mAO = passe([PROF, 'uniform vec2 uPx; varying vec2 vUv;',
      'void main(){ float z = lz(vUv); if (z > 170.) { gl_FragColor = vec4(1.); return; } vec3 p = vp(vUv);',
      ' vec3 dx1 = vp(vUv + vec2(uPx.x, 0.)) - p, dx2 = p - vp(vUv - vec2(uPx.x, 0.)), dy1 = vp(vUv + vec2(0., uPx.y)) - p, dy2 = p - vp(vUv - vec2(0., uPx.y));',
      ' vec3 n = normalize(cross(abs(dx1.z) < abs(dx2.z) ? dx1 : dx2, abs(dy1.z) < abs(dy2.z) ? dy1 : dy2));',
      ' float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); float occ = 0.;',
      ' float R = 2.6; vec2 pas = R / uTan / z * .5; pas = min(pas, vec2(.14));',
      ' for (int i = 0; i < 5; i++) { float a = (float(i) + ign) * 1.2566; vec2 d = vec2(cos(a), sin(a)); float m = 0.;',
      '  for (int j = 1; j <= 4; j++) { float t = (float(j) - .5 + ign * .5) / 4.; vec3 v = vp(vUv + d * pas * t * t) - p; float l2 = dot(v, v); float q = max(dot(n, v) / sqrt(l2 + 1e-4) - .10, 0.) * max(1. - l2 / (R * R), 0.); m = max(m, q); } occ += m; }',
      ' float ao = 1. - occ / 5. * 1.55; ao = mix(clamp(ao, 0., 1.), 1., smoothstep(110., 170., z)); gl_FragColor = vec4(ao, 0., 0., 1.); }'].join('\n'), { tP: { value: null }, uCam: uCam, uTan: uTan, uPx: uPx });
    var mFlou = passe([PROF, 'uniform sampler2D tA; uniform vec2 uDir; varying vec2 vUv; void main(){ float z = lz(vUv), s = 0., w = 0.; for (int i = -3; i <= 3; i++) { vec2 u = vUv + uDir * float(i); float k = exp(-float(i * i) * .14) * exp(-abs(lz(u) - z) * 2.2 / (1. + z * .04)); s += texture2D(tA, u).r * k; w += k; } gl_FragColor = vec4(s / w, 0., 0., 1.); }'].join('\n'),
      { tP: { value: null }, tA: { value: null }, uDir: { value: new T.Vector2() }, uCam: uCam, uTan: uTan });
    var mBas = passe(['uniform sampler2D tA; uniform vec2 uPx; uniform float uSeuil; varying vec2 vUv; vec3 e(float x, float y){ return min(texture2D(tA, vUv + vec2(x, y) * uPx).rgb, vec3(24.)); }',
      'void main(){ vec3 a = e(-2., 2.), b = e(0., 2.), c = e(2., 2.), d = e(-2., 0.), f = e(2., 0.), g = e(-2., -2.), h = e(0., -2.), i = e(2., -2.), m = e(0., 0.), j = e(-1., 1.), k = e(1., 1.), l = e(-1., -1.), n = e(1., -1.);',
      ' vec3 r = m * .125 + (a + c + g + i) * .03125 + (b + d + f + h) * .0625 + (j + k + l + n) * .125;',
      ' if (uSeuil > 0.) { float v = max(r.r, max(r.g, r.b)); float s = clamp(v - uSeuil + .35, 0., .7); s = s * s / 1.4; r *= max(s, v - uSeuil) / max(v, 1e-4); r /= 1. + max(r.r, max(r.g, r.b)) * .12; } gl_FragColor = vec4(max(r, 0.), 1.); }'].join('\n'), { tA: { value: null }, uPx: { value: new T.Vector2() }, uSeuil: { value: 0 } });
    var mHaut = passe('uniform sampler2D tA; uniform vec2 uPx; uniform float uK; varying vec2 vUv; void main(){ vec3 s = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture2D(tA, vUv + vec2(x, y) * uPx).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(s / 16. * uK, 1.); }', { tA: { value: null }, uPx: { value: new T.Vector2() }, uK: { value: 1 } });
    mHaut.blending = T.CustomBlending; mHaut.blendSrc = T.OneFactor; mHaut.blendDst = T.OneFactor; mHaut.blendEquation = T.AddEquation; mHaut.transparent = true;
    var mRay0 = passe('uniform sampler2D tA, tP; uniform vec2 uS; varying vec2 vUv; void main(){ float ciel = step(.99995, texture2D(tP, vUv).x); vec2 d = (vUv - uS) * vec2(1.6, 1.); vec3 c = min(texture2D(tA, vUv).rgb, vec3(5.)); gl_FragColor = vec4(c * ciel * smoothstep(.85, .0, length(d)), 1.); }', { tA: { value: null }, tP: { value: null }, uS: { value: new T.Vector2() } });
    var mRay = passe('uniform sampler2D tA; uniform vec2 uS; uniform float uP; varying vec2 vUv; void main(){ vec2 d = (uS - vUv) * uP / 9.; vec2 u = vUv; vec3 s = vec3(0.); float k = 1., w = 0.; for (int i = 0; i < 10; i++) { s += texture2D(tA, u).rgb * k; w += k; k *= .93; u += d; } gl_FragColor = vec4(s / w, 1.); }', { tA: { value: null }, uS: mRay0.uniforms.uS, uP: { value: 1 } });
    var F = this.final = {
      tA: { value: null }, tB: { value: null }, tO: { value: null }, tR: { value: null }, tP: { value: null }, uCam: uCam, uTan: uTan, uPx: { value: new T.Vector2() }, uExp: { value: 1 }, uTemps: U.aTemps, uBloom: { value: .55 }, uRay: { value: 0 },
      uNuit: { value: 0 }, uCoup: { value: 0 }, uSat: { value: 1.03 }
    };
    function finale(n) {
      return passe([(n === 0 ? PROF : 'uniform vec4 uCam;'), 'uniform sampler2D tA, tB, tO, tR; uniform vec2 uPx; uniform float uExp, uTemps, uBloom, uRay, uNuit, uCoup, uSat; varying vec2 vUv;',
        // ACES ajusté (Hill) : ombres denses, hautes lumières douces
        'vec3 aces(vec3 c){ c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }',
        'vec3 lire(vec2 u){ vec3 c = texture2D(tA, u).rgb;',
        n === 0 ? ' float ao = texture2D(tO, u).r; float l = dot(c, vec3(.3, .6, .1)); ao = mix(ao, 1., smoothstep(1.2, 4., l)); c *= mix(vec3(ao), vec3(1.), vec3(.16, .08, .05) * (1. - ao) * 2.);' : '',
        ' return c; }',
        'void main(){ vec3 c = lire(vUv);',
        n < 2 ? ' vec3 v = (texture2D(tA, vUv + vec2(uPx.x, 0.)).rgb + texture2D(tA, vUv - vec2(uPx.x, 0.)).rgb + texture2D(tA, vUv + vec2(0., uPx.y)).rgb + texture2D(tA, vUv - vec2(0., uPx.y)).rgb) * .25; vec3 o = texture2D(tA, vUv).rgb; vec3 net = (o - v) / (1. + max(o, v)); c *= 1. + clamp(dot(net, vec3(.33)) / max(dot(o / (1. + o), vec3(.33)), .02), -.3, .3) * .55; c += texture2D(tB, vUv).rgb * uBloom;' : '',
        n === 0 ? ' c += texture2D(tR, vUv).rgb * uRay;' : '',
        ' c = aces(max(c, 0.) * uExp * 1.32);',
        ' float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uSat);',
        ' vec3 om = mix(vec3(.955, .985, 1.075), vec3(.86, .97, 1.20), uNuit), cl = mix(vec3(1.045, 1.005, .945), vec3(.97, 1., 1.05), uNuit); c *= mix(om, cl, smoothstep(.05, .75, l));',
        ' vec2 q = vUv - .5; float vg = 1. - dot(q, q) * .55; c *= vg; c = mix(c, vec3(l * .9, l * .12, l * .08), uCoup * dot(q, q) * 1.8);',
        ' c = clamp(c, 0., 1.); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));',
        ' float g = fract(sin(dot(gl_FragCoord.xy + fract(uTemps) * 61., vec2(12.9898, 78.233))) * 43758.5453); c += (g - .5) * .014; gl_FragColor = vec4(c, 1.); }'].join('\n'), F);
    }
    var mFin = [finale(0), finale(1), finale(2)], soleil = new T.Vector3();
    /* Premier démarrage : la carte graphique prépare toutes les matières en même temps, derrière l'écran de chargement.
       Sans ça, elles se compilent une par une au moment où on les voit, et le jeu se fige. */
    var lance = false, fini; this.enAttente = true; this.pret = new Promise(function (ok) { fini = ok; });
    function lancer() {
      lance = true; var t0 = performance.now(), garde = [], prof = {};
      function profondeur(m) { var s = m.shadowSide != null ? m.shadowSide : [T.BackSide, T.FrontSide, T.DoubleSide][m.side], k = s + (m.alphaTest > 0 ? m.uuid : ''); if (!prof[k]) { prof[k] = new T.MeshDepthMaterial({ side: s }); if (m.alphaTest > 0) { prof[k].alphaTest = m.alphaTest; prof[k].map = m.map; prof[k].alphaMap = m.alphaMap; } } return prof[k]; }
      try {
        preparer(); renderer.setRenderTarget(C.scene); renderer.compile(scene, camera);
        scene.traverse(function (o) { if (!o.isMesh || !o.castShadow || !o.material) return; garde.push(o, o.material); o.material = o.customDepthMaterial || (Array.isArray(o.material) ? o.material.map(profondeur) : profondeur(o.material)); });
        renderer.compile(scene, camera);
      } catch (e) { console.warn('Préparation des matières :', e); }
      for (var i = 0; i < garde.length; i += 2) garde[i].material = garde[i + 1];
      try { (self.niveau === 0 ? [mAO, mFlou, mRay0, mRay] : []).concat(niveaux ? [mBas, mHaut] : [], mFin[self.niveau]).forEach(function (m) { ecran.material = m; renderer.setRenderTarget(m === mFin[self.niveau] ? null : C.scene); renderer.compile(sq, cq); }); } catch (e) { console.warn('Préparation du rendu :', e); }
      renderer.setRenderTarget(null);
      (function voir() { if (performance.now() - t0 < 30000 && !renderer.info.programs.every(function (p) { return !p.isReady || p.isReady(); })) { setTimeout(voir, 30); return; } self.enAttente = false; fini(); })();
    }
    this.rendre = function () {
      if (self.enAttente) { if (!lance) lancer(); return; }
      preparer(); var auto = renderer.autoClear; renderer.setRenderTarget(C.scene); renderer.clear(); renderer.render(scene, camera); renderer.autoClear = false;
      var n = self.niveau, t = Math.tan(camera.fov * Math.PI / 360); uCam.value.set(camera.near, camera.far, 0, 0); uTan.value.set(t * camera.aspect, t);
      if (n === 0) {
        mAO.uniforms.tP.value = mFlou.uniforms.tP.value = C.scene.depthTexture; uPx.value.set(1 / C.ao.width, 1 / C.ao.height); tirer(mAO, C.ao);
        mFlou.uniforms.tA.value = C.ao.texture; mFlou.uniforms.uDir.value.set(1 / C.ao.width, 0); tirer(mFlou, C.ao2);
        mFlou.uniforms.tA.value = C.ao2.texture; mFlou.uniforms.uDir.value.set(0, 1 / C.ao.height); tirer(mFlou, C.ao);
        soleil.copy(U.aSoleilDir.value).multiplyScalar(400).add(camera.position).project(camera); var face = camera.getWorldDirection(ecran.position).dot(U.aSoleilDir.value); ecran.position.set(0, 0, 0);
        var k = Math.max(0, Math.min(1, (face - .25) / .5)) * self.rayons; F.uRay.value = k;
        if (k > .01) { mRay0.uniforms.uS.value.set(soleil.x * .5 + .5, soleil.y * .5 + .5); mRay0.uniforms.tA.value = C.scene.texture; mRay0.uniforms.tP.value = C.scene.depthTexture; tirer(mRay0, C.ray);
          mRay.uniforms.tA.value = C.ray.texture; mRay.uniforms.uP.value = .85; tirer(mRay, C.ray2); mRay.uniforms.tA.value = C.ray2.texture; mRay.uniforms.uP.value = .16; tirer(mRay, C.ray); }
      }
      for (var i = 0; i < niveaux; i++) { var src = i ? C['b' + (i - 1)] : C.scene; mBas.uniforms.tA.value = src.texture; mBas.uniforms.uPx.value.set(1 / src.width, 1 / src.height); mBas.uniforms.uSeuil.value = i ? 0 : self.seuil; tirer(mBas, C['b' + i]); }
      for (i = niveaux - 1; i > 0; i--) { mHaut.uniforms.tA.value = C['b' + i].texture; mHaut.uniforms.uPx.value.set(1 / C['b' + i].width, 1 / C['b' + i].height); mHaut.uniforms.uK.value = .82; tirer(mHaut, C['b' + (i - 1)]); }
      F.tA.value = C.scene.texture; F.tP.value = C.scene.depthTexture; F.tB.value = niveaux ? C.b0.texture : null; F.tO.value = C.ao ? C.ao.texture : null; F.tR.value = C.ray ? C.ray.texture : null; F.uPx.value.set(1 / C.scene.width, 1 / C.scene.height); F.uExp.value = renderer.toneMappingExposure;
      tirer(mFin[n], null); renderer.autoClear = auto;
    };
    this.rayons = .5; this.seuil = 1.35; this.vider = function () { vider(); reglage = ''; };
  };
})();
