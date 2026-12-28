"""Matières d'Abydara, calculées dans Blender (numpy) : couleur, relief, et occlusion/rugosité/hauteur. Toutes se raccordent sur leurs bords.
   blender -b -P atelier/matieres.py -- <dossier de sortie> [nom1,nom2]
Une image couvre 5 unités du jeu (sauf indication). Fichiers : <nom>-c.webp (couleur), <nom>-n.webp (relief), <nom>-o.webp (R occlusion, G rugosité, B hauteur)."""
import bpy, numpy as np, sys, os
A = sys.argv[sys.argv.index('--') + 1:]; SORTIE = A[0]; CHOIX = A[1].split(',') if len(A) > 1 else None
N = 1024
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N
fx = np.fft.fftfreq(N)[None, :] * N; fy = np.fft.fftfreq(N)[:, None] * N; FR = np.sqrt(fx * fx + fy * fy)

def norm(a): lo, hi = np.percentile(a, .5), np.percentile(a, 99.5); return np.clip((a - lo) / (hi - lo + 1e-9), 0, 1).astype(np.float32)
def bruit(g, pente=1.8, bas=2, haut=N, ax=1.0, ay=1.0):
    """Bruit raccordable : pente = douceur, bas/haut = tailles de détail retenues, ax/ay étirent."""
    r = np.random.default_rng(g); f = np.fft.fft2(r.standard_normal((N, N))); R = np.sqrt((fx * ax) ** 2 + (fy * ay) ** 2); R[0, 0] = 1
    k = R ** -pente * (1 / (1 + (bas / np.maximum(R, .01)) ** 6)) * np.exp(-(R / haut) ** 2); k[0, 0] = 0
    return norm(np.real(np.fft.ifft2(f * k)))
def flou(a, s): return np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s / N) ** 2 * FR ** 2))).astype(np.float32)
def lisse(a, b, v): t = np.clip((v - a) / (b - a + 1e-9), 0, 1); return t * t * (3 - 2 * t)
def lire(a, u, v):
    x = (u % 1) * N; y = (v % 1) * N; x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); tx = x - x0; ty = y - y0; x0 %= N; y0 %= N; x1 = (x0 + 1) % N; y1 = (y0 + 1) % N
    return (a[y0, x0] * (1 - tx) + a[y0, x1] * tx) * (1 - ty) + (a[y1, x0] * (1 - tx) + a[y1, x1] * tx) * ty
def cellules(g, n, u=None, v=None, jeu=.85):
    """Cellules de Voronoï raccordables : distance au plus proche, au bord, et numéro."""
    r = np.random.default_rng(g); P = r.random((n, n, 2)) * jeu + (1 - jeu) / 2; I = r.random((n, n)); u = xx if u is None else u % 1; v = yy if v is None else v % 1
    cx = np.floor(u * n).astype(int); cy = np.floor(v * n).astype(int); d1 = np.full((N, N), 9., np.float32); d2 = d1.copy(); idc = np.zeros((N, N), np.float32); vx = np.zeros((N, N)); vy = vx.copy()
    for j in range(-2, 3):
        for i in range(-2, 3):
            gx = (cx + i) % n; gy = (cy + j) % n; dx = cx + i + P[gy, gx, 0] - u * n; dy = cy + j + P[gy, gx, 1] - v * n; d = dx * dx + dy * dy
            m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); d1 = np.where(m, d, d1); idc = np.where(m, I[gy, gx], idc); vx = np.where(m, dx, vx); vy = np.where(m, dy, vy)
    return np.sqrt(d1), np.sqrt(d2) - np.sqrt(d1), idc, vx, vy
def blocs(g, rangs, larg, u, v, jitter=.35):
    """Appareil de pierres : renvoie distance au joint (en unités d'image), numéro de pierre, position dans la pierre."""
    r = np.random.default_rng(g); hs = 1 + r.uniform(-.22, .22, rangs); hs = np.concatenate([[0], np.cumsum(hs) / hs.sum()]); v = v % 1; u = u % 1
    d = np.full((N, N), 9., np.float32); idb = np.zeros((N, N), np.float32); pu = np.zeros((N, N), np.float32); pv = pu.copy()
    for k in range(rangs):
        m = (v >= hs[k]) & (v < hs[k + 1]); ws = 1 + r.uniform(-jitter, jitter, larg); ws = np.concatenate([[0], np.cumsum(ws) / ws.sum()]); dec = r.random()
        q = (u + dec) % 1; i = np.clip(np.searchsorted(ws, q, side='right') - 1, 0, larg - 1); a, b = ws[i], ws[i + 1]
        dd = np.minimum(np.minimum(q - a, b - q), np.minimum(v - hs[k], hs[k + 1] - v)); ids = r.random(larg)
        d = np.where(m, dd, d); idb = np.where(m, ids[i], idb); pu = np.where(m, (q - a) / (b - a), pu); pv = np.where(m, (v - hs[k]) / (hs[k + 1] - hs[k]), pv)
    return d, idb, pu, pv
def normale(h, force):  # force = hauteur réelle (en unités d'image) d'un écart de 1
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * N * force; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * N * force
    # l'image est écrite de bas en haut : v monte avec les lignes, comme dans le jeu
    l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx / l, -dy / l, 1 / l], -1) * .5 + .5
def occlusion(h, k=1.0):
    o = np.ones((N, N), np.float32)
    for s, p in ((3, .9), (9, .8), (28, .6)): o *= 1 - np.clip((flou(h, s) - h) * p * k * 2.2, 0, .55)
    return o
def coul(*c): return np.array([((int(x[i:i + 2], 16) / 255)) for x in c for i in (0, 2, 4)], np.float32).reshape(-1, 3)
def degrade(t, *c):
    c = coul(*c); t = np.clip(t, 0, 1) * (len(c) - 1); i = np.minimum(t.astype(int), len(c) - 2); f = (t - i)[..., None]; return c[i] * (1 - f) + c[i + 1] * f
def mel(a, b, k): k = np.asarray(k)[..., None] if np.ndim(k) == 2 else k; return a * (1 - k) + b * k
def ecrire(nom, rgb, q, sous=''):
    H = rgb.shape[0]; im = bpy.data.images.new(nom, H, H, alpha=False); a = np.ones((H, H, 4), np.float32); a[..., :3] = np.clip(rgb, 0, 1); im.pixels.foreach_set(a.ravel()); im.file_format = 'WEBP'
    s = bpy.context.scene; s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.quality = q; s.render.image_settings.color_mode = 'RGB'; s.view_settings.view_transform = 'Raw' if 'Raw' in [v.name for v in s.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    f = os.path.join(SORTIE, sous, nom + '.webp'); im.filepath_raw = f; im.save(quality=q); bpy.data.images.remove(im)
    if not sous: ecrire(nom, (rgb[::2, ::2] + rgb[1::2, ::2] + rgb[::2, 1::2] + rgb[1::2, 1::2]) / 4, q - 4, 'm')   # version téléphone, moitié moins large
    return os.path.getsize(f) // 1024
def rendre(nom, couleur, h, rug, force, occ=1.0, metal=None):
    o = occlusion(h, occ); t = [ecrire(nom + '-c', couleur, 82), ecrire(nom + '-n', normale(h, force), 78), ecrire(nom + '-o', np.stack([o, np.clip(rug, .04, 1), h if metal is None else metal], -1), 74)]; print('MATIERE', nom, t, 'ko', flush=True)

# ---------- Les matières ----------
def pierre_de_taille(nom, g, rangs, larg, pal, joint='a07f55', usure=.75, force=.013, bande=False):
    w1, w2 = bruit(g, 1.6, 3, 60) - .5, bruit(g + 1, 1.6, 3, 60) - .5; f1, f2 = bruit(g + 2, 1.0, 20, 300) - .5, bruit(g + 3, 1.0, 20, 300) - .5
    d, idb, pu, pv = blocs(g, rangs, larg, xx + w1 * .012 + f1 * .004, yy + w2 * .012 + f2 * .004)
    gros, fin, grain = bruit(g + 4, 1.7, 4, 200), bruit(g + 5, 1.1, 24, 500), bruit(g + 6, .5, 80, 900); eclat = bruit(g + 7, 1.5, 8, 260)
    bord = d - (np.clip(eclat - .55, 0, 1) * .05 + .0025) * usure                    # arêtes ébréchées
    corps = lisse(.001, .016, bord) ** .7; h = corps * (.72 + .16 * (idb - .5)) + (gros - .5) * .22 * corps + (fin - .5) * .13 * corps + (grain - .5) * .05
    trous = lisse(.80, .92, bruit(g + 8, .9, 30, 260)) * corps; h -= trous * .16; strates = np.sin((yy * 60 + gros * 7 + idb * 20) * 2 * np.pi / 2) * .5 + .5; h += strates * .035 * corps * (idb > .45)
    fissure = lisse(.06, .0, np.abs(bruit(g + 9, 1.9, 3, 200) - .5) * 2.2) * (bruit(g + 10, 2, 2, 8) > .56) * corps; h -= fissure * .22
    c = degrade(gros * .5 + fin * .25 + (idb - .5) * .55 + .12, *pal); c = mel(c, c * np.array([1.05, .96, .88]), lisse(.4, .8, bruit(g + 11, 1.8, 2, 20))); c *= (.9 + .2 * grain)[..., None]
    c = mel(c, coul(joint)[0], np.clip((1 - corps) * .8 + trous * .25 + fissure * .55, 0, 1)); c = mel(c, coul('f0d6a4')[0], lisse(.1, .5, bord * 28) * lisse(.95, .4, bord * 28) * .22)
    h = norm(h); rendre(nom, c, h, .82 + .14 * fin - .1 * corps * (gros > .7) + .06 * (1 - corps), force, .8)
def pierre(g=20):  # grès taillé, sans joints : pour tout ce qui est sculpté
    gros, moy, fin, grain = bruit(g, 1.9, 2, 60), bruit(g + 1, 1.5, 6, 220), bruit(g + 2, 1.0, 24, 500), bruit(g + 3, .5, 80, 900); lits = bruit(g + 4, 1.4, 2, 120, ax=1.3, ay=.22); trous = lisse(.80, .93, bruit(g + 5, .9, 26, 240)); eclats = lisse(.66, .74, bruit(g + 6, 1.4, 5, 90))
    ciseau = np.sin((xx * 46 + yy * 30 + (moy - .5) * 3) * 2 * np.pi) * .5 + .5; ciseau *= lisse(.35, .6, bruit(g + 7, 1.9, 2, 14)); fiss = lisse(.022, 0, np.abs(bruit(g + 8, 1.9, 2, 160) - .5) * 2) * (bruit(g + 9, 2, 2, 6) > .55)
    h = moy * .30 + fin * .20 + lits * .26 + ciseau * .05 + grain * .05 - trous * .15 - eclats * .13 - fiss * .25; c = degrade(gros * .45 + lits * .35 + fin * .2, 'bd9561', 'd3ae76', 'e6c791', 'dbb67f'); c = mel(c, coul('9a7547')[0], np.clip(trous * .45 + fiss * .7, 0, 1)); c = mel(c, coul('efd7a8')[0], eclats * .35); c *= (.92 + .16 * grain)[..., None]
    h = norm(h); rendre('pierre', c, h, .80 + .16 * fin, .009, .8)
def dalles(g=40):
    w1, w2 = bruit(g, 1.7, 2, 40) - .5, bruit(g + 1, 1.7, 2, 40) - .5; d, idb, pu, pv = blocs(g, 4, 3, xx + w1 * .03, yy + w2 * .03, .5)
    gros, fin, grain = bruit(g + 4, 1.8, 3, 120), bruit(g + 5, 1.1, 24, 500), bruit(g + 6, .5, 80, 900); bord = d - np.clip(bruit(g + 7, 1.4, 8, 200) - .55, 0, 1) * .05 - .004; corps = lisse(0, .013, bord)
    use = lisse(0, .09, d); h = corps * (.7 + .12 * (idb - .5)) - use * .05 * corps + (gros - .5) * .2 * corps + (fin - .5) * .08 * corps; fiss = lisse(.05, 0, np.abs(bruit(g + 9, 1.9, 3, 160) - .5) * 2) * (idb > .55) * corps; h -= fiss * .25
    sable = lisse(.30, .62, bruit(g + 12, 1.7, 2, 30)) * .22 + .24; hs = sable + bruit(g + 13, 1.2, 10, 200) * .05; masque = lisse(-.03, .05, hs - h); h = np.maximum(h, hs)
    c = degrade(gros * .5 + (idb - .5) * .6 + .3, 'a98a5e', 'c4a270', 'd6b684', 'b79a74'); c *= (.86 + .28 * fin)[..., None]; c = mel(c, coul('6b5135')[0], fiss * .7); c = mel(c, degrade(grain, 'c89a5a', 'e0b878'), masque)
    h = norm(h); rendre('dalles', c, h, np.where(masque > .5, .95, .62 + .25 * fin), .014, 1.0)
def pierre_sombre(g=60):
    w1 = bruit(g, 1.6, 3, 60) - .5; d, idb, pu, pv = blocs(g, 4, 3, xx + w1 * .008, yy + w1.T * .008, .3); gros, fin, grain = bruit(g + 4, 1.6, 4, 200), bruit(g + 5, 1.0, 24, 500), bruit(g + 6, .5, 80, 900)
    bord = d - np.clip(bruit(g + 7, 1.4, 8, 260) - .6, 0, 1) * .04 - .0025; corps = lisse(0, .012, bord); h = corps * (.75 + .1 * (idb - .5)) + (gros - .5) * .12 * corps + (fin - .5) * .1 * corps
    cadre = lisse(.026, .030, d) * lisse(.042, .038, d); h -= cadre * .16                                                     # filet gravé autour de chaque bloc
    veines = lisse(.05, 0, np.abs(bruit(g + 9, 1.8, 3, 120) - .5) * 2.4); c = degrade(gros * .6 + fin * .3 + (idb - .5) * .35 + .05, '4a3d33', '6a5847', '86705a', '75604c'); c = mel(c, coul('c79a55')[0], veines * .5 * corps); c = mel(c, coul('241b14')[0], np.clip((1 - corps) * .8 + cadre * .6, 0, 1))
    h = norm(h); rendre('basalte', c, h, .42 + .3 * fin + .3 * (1 - corps), .016, 1.1)
def enduit(g=80):  # presque blanc : le jeu le teinte selon la maison
    gros, moy, fin = bruit(g, 1.9, 2, 60), bruit(g + 1, 1.5, 8, 200), bruit(g + 2, .9, 40, 700); traits = bruit(g + 3, 1.3, 10, 400, ax=.35, ay=1.6); h = gros * .45 + moy * .25 + traits * .2 + fin * .12
    chute = .6 * lisse(.905, .935, bruit(g + 4, 1.7, 3, 90) * .8 + moy * .2); d, idb, _, _ = blocs(g, 12, 6, xx + (moy - .5) * .01, yy + (gros - .5) * .01); brique = lisse(0, .008, d - .003) * .25 + .02; h = h * (1 - chute) * .6 + chute * brique * .6 + (1 - chute) * .4
    fiss = lisse(.035, 0, np.abs(bruit(g + 5, 1.9, 3, 200) - .5) * 2) * (bruit(g + 6, 2, 2, 8) > .5) * (1 - chute); h -= fiss * .12; paille = lisse(.82, .93, bruit(g + 7, .8, 30, 500, ax=.25, ay=1.5)) * (1 - chute)
    c = degrade(gros * .55 + moy * .3 + fin * .15, 'c9b9a2', 'e6dac6', 'f6eedf', 'efe3cf'); c = mel(c, degrade(idb * .8 + fin * .2, 'b89a72', 'ceac80', 'dcc09a') * (.88 + .12 * lisse(0, .3, brique))[..., None], chute); c = mel(c, coul('8a7355')[0], fiss * .6); c = mel(c, coul('fff3cf')[0], paille * .5)
    h = norm(h); rendre('enduit', c, h, .86 + .12 * fin, .012, .8)
def bois(g=100):  # clair, teinté dans le jeu
    r = np.random.default_rng(g); n = 6; k = np.floor(yy * n).astype(int); pv = yy * n - k; dec = r.random(n)[k]; ton = r.random(n)[k]; w = bruit(g, 1.8, 2, 30)
    fil = bruit(g + 1, 1.1, 6, 700, ax=1.2, ay=.07); gros = bruit(g + 2, 1.5, 2, 60, ax=1, ay=.14); q = lire(fil, xx + dec, yy + (w - .5) * .03); veine = np.sin((pv * 7 + lire(gros, xx + dec, yy) * 9 + dec * 6) * 2 * np.pi) * .5 + .5
    noeud = np.zeros((N, N), np.float32)
    for _ in range(9):
        a, b = r.random(2); dx = np.abs(xx - a); dx = np.minimum(dx, 1 - dx); dy = np.abs(yy - b); dy = np.minimum(dy, 1 - dy); noeud = np.maximum(noeud, lisse(.020, .006, np.sqrt((dx * .5) ** 2 + dy ** 2)))
    joint = lisse(0, .05, np.minimum(pv, 1 - pv)); bout = np.abs(((xx + dec) % 1) - .5); joint *= lisse(0, .004, bout); clou = np.zeros((N, N), np.float32)
    dc = np.sqrt((bout - .02) ** 2 + ((np.abs(pv - .5) - .28) / n) ** 2); clou = lisse(.0062, .0045, dc)
    h = joint * .6 + q * .24 + veine * .1 - noeud * .12 + clou * .14; c = degrade(q * .55 + veine * .25 + ton * .3 - .05, '8d6b48', 'b18a60', 'cda679', 'dcbb90'); c = mel(c, coul('4c3320')[0], np.clip((1 - joint) * .9 + noeud * .65 + lisse(.3, .1, q) * .35, 0, 1)); c = mel(c, coul('5a5550')[0], clou * .85)
    h = norm(h); rendre('bois', c, h, .72 + .2 * (1 - q) - clou * .35, .010, 1.0)
def roche(g=120):
    w1, w2 = bruit(g, 1.7, 2, 30) - .5, bruit(g + 1, 1.7, 2, 30) - .5; _, b1, i1, _, _ = cellules(g, 4, xx + w1 * .10, yy + w2 * .10); _, b2, i2, _, _ = cellules(g + 1, 13, xx + w1 * .08, yy + w2 * .12)
    strat = bruit(g + 2, 1.35, 3, 160, ax=1.1, ay=.30); ride = 1 - np.abs(bruit(g + 3, 1.6, 3, 300) * 2 - 1); fin, grain = bruit(g + 4, 1.1, 20, 600), bruit(g + 5, .5, 90, 900)
    h = lisse(0, .16, b1) * .28 + i1 * .22 + lisse(0, .2, b2) * .12 + i2 * .08 + strat * .28 + ride * .14 + fin * .09; c = degrade(strat * .55 + i1 * .25 + fin * .25, '8c6844', 'b08a5c', 'c9a274', 'a87f58', 'd8b98c'); c = mel(c, coul('5f4329')[0], np.clip(lisse(.09, 0, b1) * .8 + lisse(.08, 0, b2) * .4, 0, 1)); c *= (.88 + .24 * grain)[..., None]
    h = norm(h); rendre('roche', c, h, .84 + .14 * fin, .045, 1.2)
def sable(g=140):  # rides de vent : une image = 8 unités dans le jeu
    w = bruit(g, 2.0, 2, 14) - .5; w2 = bruit(g + 1, 1.7, 5, 60) - .5; ph = yy * 17 + w * 1.5 + w2 * .42; s = ph % 1; ride = np.where(s < .68, lisse(0, .68, s), lisse(1, .68, s)); amp = .35 + .65 * lisse(.25, .7, bruit(g + 2, 1.9, 2, 12))
    fin, grain = bruit(g + 3, 1.2, 12, 400), bruit(g + 4, .15, 200, 1200); caill = lisse(.90, .95, bruit(g + 5, .4, 60, 420)); h = ride * amp * .62 + fin * .16 + grain * .1 + caill * .12
    c = degrade(ride * amp * .5 + fin * .3 + grain * .25, 'c08a4c', 'd9a868', 'ecc48a', 'f6d9a6'); c = mel(c, coul('9a7348')[0], caill * .6); h = norm(h); rendre('sable', c, h, .93 - .1 * grain, .010, .7)
def tissu(g=160):
    n = 64; u, v = xx * n, yy * n; a, b = u % 1, v % 1; damier = (np.floor(u) + np.floor(v)) % 2; fu = np.sin(np.pi * a); fv = np.sin(np.pi * b); tr = np.where(damier > .5, fu * (.55 + .45 * np.sin(np.pi * b)), fv * (.55 + .45 * np.sin(np.pi * a))); plis = bruit(g, 2, 2, 12); poil = bruit(g + 1, .6, 60, 900); irr = bruit(g + 2, 1.2, 10, 200)
    h = tr * .55 + plis * .3 + poil * .15; c = degrade(tr * .5 + poil * .2 + irr * .3, 'a59c90', 'd8d0c4', 'f7f2e9'); h = norm(h); rendre('tissu', c, h, .84 + .12 * poil, .006, .8)
def ecailles(g=180):
    n = 12; v = yy * n; k = np.floor(v); u = xx * n + (k % 2) * .5; h = np.zeros((N, N), np.float32); idc = h.copy(); r = np.random.default_rng(g); I = r.random((n + 2, n + 2))
    for e in range(2):  # deux rangs qui se recouvrent
        kk = np.floor(v + e * .999); uu = xx * n + (kk % 2) * .5; i = np.floor(uu); a = uu - i - .5; b = v - kk + 1.0; rr2 = np.sqrt((a * 1.05) ** 2 + (np.clip(b - .45, 0, 9) * 1.0) ** 2); m = lisse(.56, .50, rr2); hh = m * (.35 + .65 * b * .6) * (1 - .5 * a * a * 4 * .4); pris = hh > h; h = np.where(pris, hh, h); idc = np.where(pris, I[kk.astype(int) % n, i.astype(int) % n], idc)
    fin, gros = bruit(g + 3, 1.1, 20, 500), bruit(g + 4, 1.7, 3, 60); raie = bruit(g + 5, 1.1, 10, 500, ax=.12, ay=1.2); h2 = h * .8 + raie * .1 + fin * .08; c = degrade(h * .55 + idc * .25 + raie * .2, '6b5238', 'a88860', 'd8bd92', 'f0dcb4') * (.85 + .3 * gros)[..., None]; h2 = norm(h2); rendre('ecailles', c, h2, .34 + .3 * fin + .25 * (1 - h), .022, 1.2)
def metal(g=200):  # martelé et patiné, teinté dans le jeu
    d, b, i, vx, vy = cellules(g, 22); mart = 1 - np.clip(d * 1.2, 0, 1) ** 2; ray = bruit(g + 1, .7, 30, 900, ax=.1, ay=1.3); tache = bruit(g + 2, 1.7, 3, 120); fin = bruit(g + 3, 1, 30, 700); h = (1 - mart) * -.0 + (d ** 2) * .5 + ray * .05 + tache * .12; pat = lisse(.60, .80, tache * .7 + fin * .3)
    c = degrade(tache * .5 + ray * .3 + .2, 'cfc6b8', 'f0eadf', 'ffffff'); c = mel(c, coul('7d8a78')[0], pat * .55); h = norm(h); rendre('metal', c, h, np.clip(.20 + .22 * tache + .12 * ray + pat * .45, 0, 1), .006, .5, metal=1 - pat * .6)
def ecorce(g=220):  # stipe de palmier : 8 anneaux par image
    n = 8; w = bruit(g, 1.8, 2, 30) - .5; m = 7; k = np.floor(yy * n + w * .25); b = (yy * n + w * .25) - k; u = xx * m + (k % 2) * .5; a = (u % 1) - .5; pointe = 1 - b - np.abs(a) * .9; ec = lisse(-.12, .10, pointe) * (.45 + .55 * b); fib = bruit(g + 1, .9, 10, 800, ax=.12, ay=1.2); fin = bruit(g + 2, 1.1, 20, 600)
    h = ec * .62 + fib * .26 + fin * .12; c = degrade(ec * .5 + fib * .35 + fin * .15, '4f3822', '7d5d3c', 'a68459', 'c4a47a'); h = norm(h); rendre('ecorce', c, h, .88 + .1 * fib, .026, 1.3)
def ondes(g=240):  # petites vagues, deux couches superposées dans le jeu
    h = bruit(g, 1.5, 4, 60) * .7 + (1 - np.abs(bruit(g + 1, 1.5, 5, 70) * 2 - 1)) * .5; h = norm(h); print('MATIERE ondes', ecrire('ondes-n', normale(h, .012), 90), ecrire('bruits', np.stack([bruit(g + 2, 1.7, 2, 60), bruit(g + 3, 1.1, 6, 300), 1 - np.clip(cellules(g + 4, 9)[1] * 2.2, 0, 1)], -1), 90), 'ko', flush=True)

LISTE = dict(pierre=pierre, gres=lambda: pierre_de_taille('gres', 1, 5, 3, ('b58d58', 'cfa76c', 'e2bf86', 'd4ab74')), dalles=dalles, basalte=pierre_sombre, enduit=enduit, bois=bois, roche=roche, sable=sable, tissu=tissu, ecailles=ecailles, metal=metal, ecorce=ecorce, ondes=ondes)
os.makedirs(os.path.join(SORTIE, 'm'), exist_ok=True)
for k, f in LISTE.items():
    if not CHOIX or k in CHOIX: f()
