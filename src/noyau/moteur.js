// Le moteur : rendu WebGL, post-traitement léger, résolution adaptative, boucle de jeu.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { amortir, borner, estMobile, Emetteur } from './outils.js';

export const PROFILS = {
  basse:   { dpr: 1,    ombres: 0,    bloom: false, lumieres: 2, particules: 0.4, aniso: 1, msaa: 0 },
  moyenne: { dpr: 1.5,  ombres: 512,  bloom: true,  lumieres: 3, particules: 0.7, aniso: 2, msaa: 2 },
  haute:   { dpr: 2,    ombres: 1024, bloom: true,  lumieres: 4, particules: 1.0, aniso: 4, msaa: 4 },
  ultra:   { dpr: 2,    ombres: 2048, bloom: true,  lumieres: 6, particules: 1.5, aniso: 8, msaa: 4 },
};

// Passe finale : vignette, grain, vue trouble (faim, panique), chaleur (planète), désaturation (souvenirs).
const PasseFinale = {
  uniforms: {
    tDiffuse: { value: null }, uTemps: { value: 0 }, uVignette: { value: 0.9 }, uGrain: { value: 0.014 },
    uTrouble: { value: 0 }, uChaleur: { value: 0 }, uDesat: { value: 0 }, uPouls: { value: 0 },
    uTeinte: { value: new THREE.Vector3(1, 1, 1) }, uAspect: { value: 1 }, uContraste: { value: 1 }, uSature: { value: 1 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D tDiffuse; uniform float uTemps, uVignette, uGrain, uTrouble, uChaleur, uDesat, uPouls, uAspect, uContraste, uSature; uniform vec3 uTeinte;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      if (uChaleur > 0.0) {
        float bande = smoothstep(0.25, 0.62, uv.y) * smoothstep(0.95, 0.62, uv.y);
        uv.x += sin(uv.y * 90.0 + uTemps * 5.0) * 0.0016 * uChaleur * bande;
        uv.y += sin(uv.x * 70.0 - uTemps * 3.7) * 0.0012 * uChaleur * bande;
      }
      vec3 c = texture2D(tDiffuse, uv).rgb;
      if (uTrouble > 0.001) {
        float r = uTrouble * 0.012;
        vec3 s = c;
        for (int i = 0; i < 8; i++) {
          float a = float(i) * 0.7854 + uTemps * 0.3;
          s += texture2D(tDiffuse, uv + vec2(cos(a) / uAspect, sin(a)) * r * (1.0 + 0.5 * sin(uTemps * 2.0))).rgb;
        }
        s /= 9.0;
        vec3 dbl = texture2D(tDiffuse, uv + vec2(uTrouble * 0.012 * sin(uTemps * 1.3), 0.0)).rgb;
        c = mix(c, mix(s, dbl, 0.35), clamp(uTrouble * 1.4, 0.0, 1.0));
      }
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, vec3(lum) * vec3(1.02, 1.0, 0.94), uDesat);
      // Étalonnage, avant la conversion pour l'écran : du contraste autour du gris moyen, des ombres un peu froides, des lumières un peu chaudes.
      c = 0.18 * pow(max(c, 0.0) / 0.18, vec3(uContraste)); float le = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(le), c, uSature), 0.0);
      c *= mix(vec3(0.90, 0.99, 1.12), vec3(1.03, 0.985, 0.955), smoothstep(0.01, 0.35, le));
      c *= uTeinte;
      vec2 d = (vUv - 0.5) * vec2(1.0, 1.0 / max(uAspect, 1.0)) * 1.0;
      float v = smoothstep(0.85, 0.2, length(d) * (1.0 + uPouls * 0.6));
      c *= mix(1.0, v, uVignette);
      c += (h(vUv * vec2(1920.0, 1080.0) + fract(uTemps) * 91.7) - 0.5) * uGrain * (0.4 + lum);
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }`,
};

export class Moteur extends Emetteur {
  constructor(canvas, conteneur, reglages) {
    super();
    this.canvas = canvas; this.conteneur = conteneur; this.reglages = reglages;
    this.mobile = estMobile();
    this.rendu = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    this.rendu.setClearColor(0x05080c, 1);
    this.rendu.toneMapping = THREE.AgXToneMapping;
    this.rendu.toneMappingExposure = 1.0;
    this.rendu.shadowMap.type = THREE.PCFShadowMap;
    this.rendu.info.autoReset = false;
    this.temps = 0; this.ips = 60; this.echelleAuto = 1; this._dernierAjust = 0; this._tempsBas = 0; this._tempsHaut = 0;
    this.sceneJeu = null; this._majs = new Set(); this._enMarche = false; this._dernier = 0;
    this.effets = { trouble: 0, chaleur: 0, desat: 0, pouls: 0, vignette: 0.9, teinte: new THREE.Vector3(1, 1, 1) };
    this._cibles = { trouble: 0, chaleur: 0, desat: 0, pouls: 0 };
    this._construireComposer();
    this.appliquerQualite();
    reglages.sur('change', (chemin) => { if (chemin.startsWith('graphismes.')) this.appliquerQualite(); });
    // Changer de taille efface l'image : on la redessine tout de suite, sinon l'écran fait un éclair noir.
    this._obs = new ResizeObserver(() => { this.redimensionner(); if (this._enMarche) this._rendre(0); });
    this._obs.observe(conteneur);
    document.addEventListener('visibilitychange', () => { this._dernier = performance.now(); });
  }

  get profilNom() {
    const q = this.reglages.lire('graphismes.qualite');
    if (q !== 'auto') return q;
    return this.mobile ? 'moyenne' : 'haute';
  }
  get profil() { return PROFILS[this.profilNom]; }

  _construireComposer() {
    const p = this.profil;
    const cible = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: p.msaa || 0 });
    this.composer = new EffectComposer(this.rendu, cible);
    this.passeRendu = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.passeBloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.6, 0.9);
    this.passeFinale = new ShaderPass(PasseFinale);
    this.passeSortie = new OutputPass();
    this.composer.addPass(this.passeRendu);
    this.composer.addPass(this.passeBloom);
    this.composer.addPass(this.passeFinale);
    this.composer.addPass(this.passeSortie);
    this._msaa = p.msaa || 0;
  }

  appliquerQualite() {
    const p = this.profil;
    if ((p.msaa || 0) !== this._msaa) { this.composer.dispose(); this._construireComposer(); if (this.sceneJeu) this._brancherScene(); }
    const ombres = this.reglages.lire('graphismes.ombres') && p.ombres > 0;
    if (this.rendu.shadowMap.enabled !== ombres) { this.rendu.shadowMap.enabled = ombres; this.rendu.shadowMap.needsUpdate = true; }
    this.post = !!this.reglages.lire('graphismes.post');
    this.passeBloom.enabled = p.bloom && this.post;
    this.redimensionner();
    this.emettre('qualite', p, this.profilNom);
  }

  /** Densité de pixels réellement utilisée (limite du profil × réglage × adaptation). */
  get densite() {
    const base = Math.min(window.devicePixelRatio || 1, this.profil.dpr, 2);
    return Math.max(0.5, base * this.reglages.lire('graphismes.echelle') * this.echelleAuto);
  }

  redimensionner() {
    const l = Math.max(1, this.conteneur.clientWidth), h = Math.max(1, this.conteneur.clientHeight);
    this.largeur = l; this.hauteur = h;
    const d = this.densite;
    this.rendu.setPixelRatio(d);
    this.rendu.setSize(l, h, false);
    this.composer.setPixelRatio(d);
    this.composer.setSize(l, h);
    // Le bloom travaille en demi-résolution : bien moins cher sur mobile.
    this.passeBloom.setSize(Math.ceil(l * d / 2), Math.ceil(h * d / 2));
    this.passeFinale.uniforms.uAspect.value = l / h;
    if (this.sceneJeu) { this.sceneJeu.redimensionner?.(l, h); const c = this.sceneJeu.camera; if (c?.isPerspectiveCamera) { c.aspect = l / h; c.updateProjectionMatrix(); } }
    this.emettre('taille', l, h);
  }

  _brancherScene() {
    const s = this.sceneJeu;
    this.passeRendu.scene = s.scene3d; this.passeRendu.camera = s.camera;
    const b = s.bloom || {};
    this.passeBloom.strength = b.force ?? 0.55; this.passeBloom.radius = b.rayon ?? 0.6; this.passeBloom.threshold = b.seuil ?? 0.9;
    this.rendu.toneMappingExposure = s.exposition ?? 1;
    this.effets.vignette = s.vignette ?? 0.9; this.image = { contraste: s.contraste ?? 1.08, sature: s.sature ?? 1.05 };
  }

  /** Change de scène de jeu (lanceur, intro, vaisseau, planète). */
  definirScene(sceneJeu) {
    this.sceneJeu?.sortir?.();
    this.sceneJeu = sceneJeu;
    if (sceneJeu) { this._brancherScene(); this.redimensionner(); sceneJeu.entrer?.(); this.rendu.shadowMap.needsUpdate = true; }
  }

  /** Montre une autre scène un moment (mini-jeu), sans quitter celle du jeu. Retourne la fonction qui revient. */
  intermede(autre) {
    const avant = this.sceneJeu, poser = (s) => { this.sceneJeu = s; this._brancherScene(); this.redimensionner(); this.rendu.shadowMap.needsUpdate = true; };
    poser(autre); return () => { if (this.sceneJeu === autre) poser(avant); };
  }
  /** Inscrit une fonction appelée à chaque image, en plus de la scène. */
  chaqueImage(f) { this._majs.add(f); return () => this._majs.delete(f); }

  /** Effets d'écran pilotés par le jeu : trouble, chaleur, désaturation, pouls (0 à 1). */
  effet(nom, valeur) { this._cibles[nom] = valeur; }

  demarrer() {
    if (this._enMarche) return;
    this._enMarche = true; this._dernier = performance.now();
    const boucle = (t) => {
      if (!this._enMarche) return;
      requestAnimationFrame(boucle);
      let dt = (t - this._dernier) / 1000; this._dernier = t;
      if (dt <= 0) return;
      const dtReel = dt;
      dt = Math.min(dt, 0.1); // sous 10 images par seconde, le jeu ralentit plutôt que de sauter
      this.temps += dt;
      this.ips = amortir(this.ips, 1 / dtReel, 2, Math.min(dtReel, 0.2));
      for (const f of this._majs) f(dt, this.temps);
      this.sceneJeu?.maj?.(dt, this.temps);
      this._adapter(dtReel, t); // avant le dessin : un changement de résolution efface l'image
      this._rendre(dt);
    };
    requestAnimationFrame(boucle);
  }
  arreter() { this._enMarche = false; }

  _rendre(dt) {
    const s = this.sceneJeu; if (!s) return;
    this.rendu.info.reset();
    const e = this.effets, u = this.passeFinale.uniforms;
    for (const k of ['trouble', 'chaleur', 'desat', 'pouls']) e[k] = amortir(e[k], this._cibles[k], 3, dt);
    if (this.post) {
      u.uTemps.value = this.temps; u.uTrouble.value = e.trouble; u.uChaleur.value = e.chaleur; u.uDesat.value = e.desat;
      u.uPouls.value = e.pouls * (0.6 + 0.4 * Math.sin(this.temps * 7)); u.uVignette.value = e.vignette; u.uTeinte.value.copy(e.teinte); u.uContraste.value = this.image?.contraste ?? 1; u.uSature.value = this.image?.sature ?? 1;
      this.composer.render(dt);
    } else {
      this.rendu.setRenderTarget(null);
      this.rendu.render(s.scene3d, s.camera);
    }
    s.apresRendu?.(this.rendu);
  }

  /** Résolution adaptative : on baisse si les images par seconde chutent, on remonte si tout va bien. */
  _adapter(dt, t) {
    if (this.reglages.lire('graphismes.qualite') !== 'auto' || this.sansAdaptation) return;
    if (this.ips < 42) this._tempsBas += dt; else this._tempsBas = 0;
    if (this.ips > 57) this._tempsHaut += dt; else this._tempsHaut = 0;
    if (t - this._dernierAjust < 2500) return;
    if (this._tempsBas > 1.5 && this.echelleAuto > 0.5) {
      this.echelleAuto = borner(this.echelleAuto * 0.85, 0.5, 1); this._dernierAjust = t; this._tempsBas = 0; this.redimensionner();
    } else if (this._tempsHaut > 6 && this.echelleAuto < 1) {
      this.echelleAuto = borner(this.echelleAuto / 0.92, 0.5, 1); this._dernierAjust = t; this._tempsHaut = 0; this.redimensionner();
    }
  }

  /** Quelques chiffres pour le mode debug et le rapport. */
  mesures() {
    const i = this.rendu.info;
    return { ips: Math.round(this.ips), appels: i.render.calls, triangles: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries, densite: +this.densite.toFixed(2), profil: this.profilNom };
  }
}
