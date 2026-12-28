"""La porte des étoiles, sa falaise, les pyramides et les ruines. blender -b -P monument.py -- <sortie> porte,pyramide,ruines"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils import *

def glyphe(f, r, M, ep, mat, k=1.0):
    """Une constellation gravée : quelques astres reliés par des traits."""
    n = r.randint(3, 5); P = []
    while len(P) < n:
        p = (r.uniform(-.30, .30) * k, r.uniform(-.34, .34) * k)
        if all(math.dist(p, q) > .2 * k for q in P): P.append(p)
    P.sort(key=lambda p: p[1])
    for i, p in enumerate(P):
        f.tour([(.075 * k, -ep / 2), (.075 * k, ep / 2), (0, ep / 2)], M @ T(p[0], 0, p[1], PI / 2), mat, 7)
        if i:
            q = P[i - 1 if r.random() < .8 else max(0, i - 2)]; L = math.dist(p, q); a = math.atan2(p[1] - q[1], p[0] - q[0]); f.boite(L, ep * .8, .05 * k, M @ T((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, 0, -a), mat, 0)
    if r.random() < .45: f.tour([(.17 * k, -ep / 2), (.17 * k, ep / 2), (.125 * k, ep / 2), (.125 * k, -ep / 2)], M @ T(P[-1][0] * .6, 0, P[-1][1] * .6, PI / 2), mat, 14)

def porte():
    C = 13.2; r = random.Random(7); ax = T(0, 0, C, PI / 2)   # l'axe de la couronne regarde vers y
    f = Forme('porte_anneau', 3)
    p = [(9.02, -1.05), (9.25, -1.42), (9.86, -1.5), (9.94, -1.22), (10.98, -1.22), (11.06, -1.62), (11.86, -1.72), (12.18, -1.42)]; prof = p + [(a, -b) for a, b in reversed(p)]
    f.tour(prof, ax, 'naquada', 144, 5, ferme=True)
    for y in (-1, 1):
        for a, b, e in ((9.80, 9.96, 1.56), (10.98, 11.12, 1.68), (9.02, 9.14, 1.24)): f.tour([(a, y * (e - .3)), (a, y * e), (b, y * e), (b, y * (e - .3))][::-y], ax, 'or', 144, 5)
        for i in range(36):
            a = (i + .5) / 36 * TAU; f.secteur(11.2, 11.82, a - .076, a + .076, *sorted((y * 1.6, y * 1.80)), 2, 'bronze', ax, .035)
            if i % 2: f.tour([(.10, 0), (.10, .07), (0, .11)], ax @ T(11.51 * math.cos(a), 11.51 * math.sin(a), y * 1.79, 0 if y > 0 else PI), 'or', 8)
    for i in range(9):                                                  # les neuf chevrons
        a = i / 9 * TAU + PI / 2; M = T(0, 0, C, 0, -(a - PI / 2))
        f.prisme([(-1.28, 13.05), (1.28, 13.05), (1.02, 11.75), (.52, 10.72), (-.52, 10.72), (-1.02, 11.75)], 4.0, M, 'bronze', .09, 2)
        for y in (-1, 1):
            for x in (-1, 1): f.prisme([(x * 1.12, 12.86), (x * .84, 12.86), (x * .34, 10.95), (x * .56, 10.95)], .22, M @ T(0, y * 2.05, 0), 'or', .03)
            f.prisme([(-.66, 12.82), (.66, 12.82), (.23, 11.05), (-.23, 11.05)], .16, M @ T(0, y * 2.0, 0), 'noir', .02)
            f.prisme([(-.50, 12.62), (.50, 12.62), (.18, 11.28), (-.18, 11.28)], .34, M @ T(0, y * 2.02, 0), 'lueur_rouge' if i % 3 == 0 else 'lueur_cyan', .09, 2)
        f.boite(1.5, 3.0, .35, M @ T(0, 0, 13.15), 'bronze', .1, 2)
    f.objet(ao=1)
    g = Forme('porte_glyphes', 5); ax0 = T(0, 0, 0, PI / 2)            # la piste des glyphes, qui tourne
    for y in (-1, 1):
        for i in range(39):
            a = i / 39 * TAU; g.secteur(10.0, 10.93, a - .072, a + .072, *sorted((y * 1.15, y * 1.36)), 2, 'naquada', ax0, .03); glyphe(g, random.Random(100 + i), T(0, 0, 0, 0, -(a - PI / 2)) @ T(0, y * 1.40, 10.46), .10, 'or', 1.05)
    g.objet(ao=.8)
    s = Forme('porte_socle', 9)                                          # trois degrés de pierre
    for k in range(3):
        R = 15 - 2.2 * k; z = .9 * k; n = 44 - 6 * k
        for i in range(n):
            a = i / n * TAU + k * .05; s.secteur(R - 2.75, R + .22, a + .003, a + TAU / n - .003, z - .3, z + .52, 2, 'pierre', None, .05, .03); s.secteur(R - 2.8, R + .04 + .1 * (k == 2), a + .5 * TAU / n + .003, a + 1.5 * TAU / n - .003, z + .5, z + .9, 2, 'pierre', None, .06, .02)
    for (a, b, n) in ((5.6, 7.9, 26), (3.2, 5.55, 18), (1.7, 3.15, 12)):
        for i in range(n): s.secteur(a, b, i / n * TAU + .004, (i + 1) / n * TAU - .004, 2.2, 2.7, 2, 'dalles', None, .035, .012)
    s.secteur(0.01, 1.68, 0, TAU - .001, 2.2, 2.71, 32, 'naquada', None, .0)
    for i in range(16): s.prisme([(-.09, .5), (.09, .5), (0, 1.55 if i % 2 else 1.2)], .05, T(0, 0, 2.73, PI / 2) @ T(0, 0, 0, 0, i / 16 * TAU), 'or', .01)
    s.tour([(.42, 2.6), (.42, 2.76), (.3, 2.8), (0, 2.81)], None, 'or', 24)
    for x in (-1, 1):                                                    # contreforts qui serrent l'anneau
        M = T(x * 8.6, 0, 6.15, 0, -x * .32 * -1)
        for i in range(5): w = 1 - i * .07; s.boite(2.7 * w, 3.4 * w, 1.46, M @ T(0, 0, -3.0 + i * 1.5), 'naquada' if i % 2 else 'pierre', .10, 2, .03)
        for z in (-2.25, .75, 3.6): s.boite(2.75 * (1 - (z + 3) * .045), 3.5 * (1 - (z + 3) * .045), .22, M @ T(0, 0, z), 'or', .05)
        B = T(x * 12.5, -6.5, 0); s.tour([(.0, 2.55), (.62, 2.55), (.70, 2.62), (.45, 2.78), (.26, 3.0), (.24, 3.2), (.55, 3.34), (1.05, 3.62), (1.28, 4.05), (1.36, 4.2), (1.25, 4.22), (1.12, 4.02), (.6, 3.78), (0, 3.72)], B, 'bronze', 28)
        for i in range(6): a = i / 6 * TAU; s.tube([(1.3 * math.cos(a), 1.3 * math.sin(a), 4.1), (1.62 * math.cos(a), 1.62 * math.sin(a), 4.0), (1.55 * math.cos(a), 1.55 * math.sin(a), 3.62), (1.12 * math.cos(a), 1.12 * math.sin(a), 3.66)], .06, 6, 'or', B)
        s.secteur(0.01, 1.5, 0, TAU - .001, 1.7, 2.56, 24, 'pierre', B, .0)
    s.objet(ao=1, sol=0)
    # la falaise : une arche naturelle qui enserre l'anneau
    c = Forme('falaise', 11); q = random.Random(12)
    for i in range(40):                                                  # une masse épaisse, d'un seul tenant, qui s'évase vers le sol
        a = -.80 + (PI + 1.60) * i / 39; h = math.sin(a); R = 16.6 + 1.2 * max(0, h) + q.uniform(-.5, .5); e = 3.9 + .8 * max(0, -h) + 1.0 * max(0, h) ** 3
        c.boule(1, T(math.cos(a) * R, 4.4 + q.uniform(-.4, .4), C + h * R, 0, 0, 0, (e, 2.7 + .5 * q.random(), e)), 'roche', 3)
    for x in (-1, 1):
        for k, (dx, z, a, b, d) in enumerate(((13.6, 0, 3.6, 2.6, 3.4), (14.4, 4, 3.4, 2.7, 3.8), (17.2, 9, 3.6, 2.6, 4.6), (19.6, 14, 2.9, 2.3, 4.4), (15.4, 27, 3.2, 2.6, 3.0))): c.boule(1, T(x * dx + q.uniform(-.4, .4), 4.6, z, 0, 0, 0, (a, b, d)), 'roche', 3)
    for (x, z, a, d) in ((-1.5, 32.5, 5.0, 3.6), (4.5, 31.2, 3.6, 3.2), (-6.4, 31, 3.2, 2.6), (.5, 35.0, 2.6, 2.3)): c.boule(1, T(x, 4.6, z, 0, 0, 0, (a, 2.6, d)), 'roche', 3)
    o = c.objet(ao=0)
    def taille(p, n):
        bo = noise.noise(p * .11) * 1.6 + p.x * .05; ep = 1.9; u = (p.z + bo) / ep; st = math.floor(u); fu = u - st; lit = (math.sin(st * 12.9898) * 43758.5453) % 1; lit2 = (math.sin((st + 1) * 12.9898) * 43758.5453) % 1; t = max(0, (fu - .78) / .22); k = (lit + (lit2 - lit) * t * t - .5) * 1.25   # bancs durs et tendres
        v, _ = noise.voronoi(Vector((p.x * .19 + noise.noise(p * .2) * .5, p.y * .15, p.z * .045 + 3))); k -= .95 * max(0, 1 - (v[1] - v[0]) / .13) ** 2 - .55 * (noise.noise(Vector((p.x * .17, p.y * .1, p.z * .10))))      # fissures verticales
        k += frac(p * .30, 3) * .75 + frac(p * 1.5, 3) * .13; p = p + Vector((n.x, n.y, n.z * .45)) * k; d = Vector((p.x, p.z - C)); L = d.length
        if L < 12.55: d = d / max(L, .01) * (12.55 + .3 * noise.noise(p * .7)); p.x = d.x; p.z = d.y + C
        p.y = max(p.y, 1.75 + .25 * noise.noise(p * 1.4)); return p
    sculpter(o, .28, taille, 30000, 'roche', 6, 30, 0, 5)

def pyramide():
    f = Forme('pyramide', 21); B, H, N = 50, 34, 6; h = H / N; r = f.r
    for t in range(N):
        w = B * (1 - t * .13); d = w * .92; z0 = h * t
        f.boite(w - .9, d - .9, h, T(0, 0, z0 + h / 2), 'gres', 0)
        for (zc, hc, dep, lo) in ((z0 + h - .42, .84, .0, 3.3), (z0 + .5, 1.0, .0, 4.2), (z0 + h - 1.12, .5, -.28, 5.0)):  # corniche, base, bandeau
            for cote in range(4):
                L, e = (w, d) if cote % 2 == 0 else (d, w); n = max(3, round(L / lo)); x = -L / 2; a = [r.uniform(.8, 1.2) for _ in range(n)]; k = L / sum(a)
                for i in range(n):
                    lg = a[i] * k; casse = r.random() < .07 and hc < 1; av = r.uniform(-.07, .07) + dep; f.boite(lg - .05, 1.0, hc * (.55 if casse else 1) - .02, T(0, 0, 0, 0, 0, cote * PI / 2) @ T(x + lg / 2, -(e / 2 - .5 + av), zc - (hc * .22 if casse else 0), 0, 0, r.uniform(-.008, .008)), 'pierre', .09, 1, .025); x += lg
        if t < 4:                                                     # contreforts
            for cote in range(4):
                L, e = (w, d) if cote % 2 == 0 else (d, w); n = max(3, round(L / 9.5))
                for i in range(n):
                    x = (i + .5) / n * L - L / 2
                    if t == 0 and cote == 0 and abs(x) < 7: continue
                    f.prisme([(-.75, 0), (.75, 0), (.55, h - 1.4), (-.55, h - 1.4)], .9, T(0, 0, 0, 0, 0, cote * PI / 2) @ T(x, -(e / 2 - .42), z0 + .05), 'pierre', .08)
    # l'entrée, au sud
    y = -(B * .46); K = T(0, y, 0)
    for x in (-1, 1): f.boite(1.5, 2.6, 7.4, K @ T(x * 3.6, -.6, 3.7), 'pierre_noire', .1, 2); f.boite(1.62, 2.7, .3, K @ T(x * 3.6, -.6, 6.4), 'or', .05); f.boite(1.62, 2.7, .3, K @ T(x * 3.6, -.6, .5), 'or', .05)
    f.boite(9.4, 2.9, 1.3, K @ T(0, -.6, 8.0), 'pierre_noire', .1, 2); f.prisme([(-4.5, 0), (4.5, 0), (5.3, 1.0), (5.3, 1.3), (-5.3, 1.3), (-5.3, 1.0)], 3.1, K @ T(0, -.6, 8.6), 'pierre', .08, 2)
    f.tour([(.62, -.1), (.62, .1), (.45, .2), (0, .24)], K @ T(0, -2.12, 8.0, PI / 2), 'or', 26)
    for x in (-1, 1):
        for i in range(9): f.prisme([(0, -.10), (3.4 - i * .28, -.10 + i * .015), (3.2 - i * .28, .06), (0, .08)], .10, K @ T(x * .55, -2.12, 8.25 - i * .10, 0, -x * .02 * i, 0 if x > 0 else PI), 'or', .02)
    f.boite(5.8, .5, 7.2, K @ T(0, -.1, 3.6), 'noir', 0)
    for i in range(5): f.boite(5.0 - i * .1, .18, .10, K @ T(0, -.42, .6 + i * 1.45), 'lueur_cyan', .02)
    for s in range(4): f.boite(B * .3 - s * 1.4, 2.3, .72, T(0, -(B / 2 + 4.4 - s * 2.1), .35 + s * .7), 'pierre', .08, 2)
    q = random.Random(5)                                                 # frise gravée
    for i in range(22):
        x = -20 + i * 40 / 21
        if abs(x) > 6: glyphe(f, q, T(x, -(B * .46) - .04, 2.9), .14, 'pierre_noire', 1.9)
    for x in (-1, 1):                                                    # obélisques
        M = T(x * B * .34, -(B / 2 + 7), 0); f.boite(3.4, 3.4, .9, M @ T(0, 0, .45), 'pierre', .1, 2); k = H * .42; R = lambda t: 1.15 - .45 * t
        for i in range(5): a, b = R(i / 5), R((i + 1) / 5); z0, z1 = .9 + i * (k - .9) / 5, .9 + (i + 1) * (k - .9) / 5; f.tour([(a * 1.414, z0 + .02), (b * 1.414, z1 - .02)], M @ T(0, 0, 0, 0, 0, PI / 4), 'pierre', 4, 5)
        for i in range(8): glyphe(f, q, M @ T(0, -(R((i + .8) / 9) + .02), 2.0 + i * 1.42), .10, 'or', 1.15)
        f.tour([(.72 * 1.414, k), (.80 * 1.414, k + .15), (0, k + 2.4)], M @ T(0, 0, 0, 0, 0, PI / 4), 'or', 4, 5)
    f.boite(B * .2, B * .18, H * .13, T(0, 0, H * 1.065), 'pierre_noire', .15, 2)
    f.tour([(B * .135, H * 1.13), (B * .135, H * 1.14), (0, H * 1.275)], T(0, 0, 0, 0, 0, PI / 4), 'or', 4, 5)
    f.objet(ao=1, sol=0)

HAUTS = [9, 7.5, 10, 5, 8, 9.5, 6, 7]
def ruines():
    for i, H in enumerate(HAUTS):
        f = Forme(f'colonne_{i}', 50 + i); r = f.r; f.boite(2.7, 2.7, .8, T(0, 0, .38), 'pierre', .10, 2, .04)
        f.tour([(1.0, .78), (1.26, .82), (1.34, .98), (1.26, 1.14), (1.06, 1.2), (1.0, 1.3)], None, 'pierre', 40)
        haut = H - (1.5 if H > 6 else 0); n = round((haut - 1.3) / 1.55); z = 1.3
        for k in range(n):
            dh = (haut - 1.3) / n; a, b = 1.0 - .15 * (z / H), 1.0 - .15 * ((z + dh) / H); M = T(r.uniform(-.035, .035), r.uniform(-.035, .035), 0, 0, 0, r.uniform(-.05, .05)); der = k == n - 1 and H <= 6
            R = f.tour([(a * .93, z), (a, z + .07), (b, z + dh - .07), (b * .93, z + dh)] if not der else [(a * .93, z), (a, z + .07), (b, z + dh * .5), (b * .97, z + dh)], M, 'pierre', 48, 5, 16, .035)
            f.fermer(R[-1], 'pierre')
            if der:
                for v in R[-1] + R[-2]: v.co.z += .55 * noise.noise(Vector((v.co.x * 1.7, v.co.y * 1.7, i * 3))) - .15
            z += dh
        if H > 6:                                                      # chapiteau papyrus
            f.tour([(.86, haut - .02), (.95, haut + .08), (.86, haut + .18), (.88, haut + .35), (1.08, haut + .75), (1.42, haut + 1.1), (1.58, haut + 1.2), (1.5, haut + 1.27), (.9, haut + 1.3)], None, 'pierre', 48, 5, 12, .05); f.boite(2.0, 2.0, .3, T(0, 0, haut + 1.4), 'pierre', .05)
            f.boite(2.75, 2.75, .92, T(0, 0, H + .44), 'pierre', .11, 2, .05)
            for k in range(3): f.tour([(.9 - .012 * k, haut - .22 - k * .13), (.95 - .012 * k, haut - .17 - k * .13), (.9 - .012 * k, haut - .12 - k * .13)], None, 'or' if k == 1 else 'pierre', 32)
        f.couper(1.1); f.deformer(lambda p: p + Vector((noise.noise(p * .9 + Vector((i, 0, 0))), noise.noise(p * .9 + Vector((0, i, 5))), noise.noise(p * 1.1))) * .05); f.objet(ao=1, sol=0)
    f = Forme('linteau', 70); x = -10.5                                  # centré, 21 de long vers le sud
    for lg in (6.2, 4.4, 5.6, 4.8): f.boite(2.9, lg - .07, 1.1, T(f.r.uniform(-.06, .06), x + lg / 2, f.r.uniform(-.03, .03)), 'pierre', .11, 2, .05); f.boite(3.3, lg - .09, .35, T(0, x + lg / 2, .68), 'pierre', .08, 1, .04); x += lg
    f.couper(1.4); f.deformer(lambda p: p + Vector((noise.noise(p * .8), noise.noise(p * .8 + Vector((9, 0, 0))), noise.noise(p * .8 + Vector((0, 9, 0))))) * .07); f.objet(ao=1)
    for k in range(3):
        f = Forme(f'tambour_{k}', 80 + k); R = f.tour([(.0, -.86), (.86, -.86), (.93, -.78), (.93, .78), (.86, .86), (0, .86)], T(0, 0, .85, 0, PI / 2, 0), 'pierre', 48, 5, 16, .035); f.couper(.7); f.deformer(lambda p: p + Vector((noise.noise(p * 1.2 + Vector((k * 5, 0, 0))), noise.noise(p * 1.2 + Vector((0, k * 5, 2))), noise.noise(p * 1.2))) * .13); f.objet(ao=1, sol=0)
    # tête de colosse au némès, couchée dans le sable (visage vers le sud)
    f = Forme('colosse', 90); b = lambda x, y, z, a, c, d, rx=0, ry=0: f.boule(1, T(x, y, z, rx, ry, 0, (a, c, d)), 'pierre', 3)
    b(0, -.30, -.05, .92, 1.02, 1.32); b(0, -.82, -1.02, .44, .42, .30); b(0, .12, .60, 1.27, 1.27, .98); b(0, .55, -.7, .95, .8, 1.3)     # crâne, menton, coiffe, nuque
    for x in (-1, 1):
        b(x * .52, -.98, -.26, .30, .26, .34); b(x * .43, -1.16, .43, .40, .16, .085, 0, x * .12)                                        # pommettes, sourcils
        b(x * .42, -1.13, .17, .27, .14, .125); b(x * .42, -1.19, .275, .33, .10, .04, 0, x * .06); b(x * .42, -1.19, .06, .30, .09, .035) # yeux et paupières
        b(x * .17, -1.40, -.33, .13, .13, .10); b(x * .97, -.12, .08, .13, .26, .40)                                                     # narines, oreilles
        for i in range(9): t = i / 8; f.boite(.78 - .10 * t, .62, .27, T(x * (1.12 + .14 * math.sin(t * 2.6)), .10 - .42 * t, .92 - t * 2.5, 0, x * .06), 'pierre', .07)   # pans du némès, plissés
    f.prisme([(-.10, .42), (.10, .42), (.20, -.36), (-.20, -.36)], .50, T(0, -1.20, 0, -.13), 'pierre', .07, 2)
    b(0, -1.19, -.60, .33, .15, .075); b(0, -1.16, -.72, .27, .14, .075)
    f.tour([(1.02, .80), (1.10, .80), (1.10, 1.02), (1.02, 1.02)], T(0, -.10, -.18, .10, 0, 0, (1.10, 1.06, 1)), 'pierre', 48, ferme=True)
    b(0, -1.16, .95, .13, .22, .32); b(0, -1.30, 1.22, .10, .17, .10); f.tour([(.20, 0), (.27, -.95), (.20, -1.02), (0, -1.02)], T(0, -.98, -1.18, -.10), 'pierre', 20)
    o = f.objet(ao=0)
    def use(p, n):
        k = noise.fractal(p * 1.6, 1, 2, 4) * .045; k *= .5; v, _ = noise.voronoi(p * .7); k -= .10 * max(0, .06 - (v[1] - v[0])) / .06 * max(0, noise.noise(p * .5) + .05); p = p + n * k
        if p.x * .8 + p.z * .6 > 1.62: p -= Vector((.8, 0, .6)) * (p.x * .8 + p.z * .6 - 1.62 - .12 * noise.noise(p * 2)) * .8
        return p
    sculpter(o, .034, use, 14000, 'pierre', 4, 60, None, 1.0)

for g in GROUPES: vider(); globals()[g](); exporter(g)
