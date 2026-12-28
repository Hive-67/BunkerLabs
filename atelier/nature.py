"""Palmiers, herbes, fleurs, nénuphars, poissons et rochers. blender -b -P nature.py -- <sortie> vegetal,roches"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils import *
OR = 2.39996
def palmes(nom, n, k, plis, g, larg=.17, seches=0):
    f = Forme(nom, g); r = f.r
    for i in range(n + seches):
        sec = i >= n; mat = 'palme_seche' if sec else 'palme'; az = i * OR + r.uniform(-.15, .15); t0 = i / max(1, n - 1); el = -1.15 + r.uniform(-.15, .1) if sec else 1.32 - 1.45 * t0 ** .8 + r.uniform(-.08, .08); L = (3.4 if sec else 5.0 + 1.1 * math.sin(t0 * 2.6)) * r.uniform(.92, 1.08); dr = .18 if sec else .34 + .22 * t0
        u = Vector((math.cos(az), math.sin(az), 0)); co = Vector((-u.y, u.x, 0)); P = lambda t: u * (math.cos(el) * L * t * (1 - .10 * t)) + Vector((0, 0, math.sin(el) * L * t - dr * L * t * t)); f.tube([P(j / 7) for j in range(8)], [.085 * (1 - j / 8.2) for j in range(8)], 4, mat, None, 40, False)
        for j in range(k // (3 if sec else 1)):
            t = .13 + .87 * (j + .5) / (k // (3 if sec else 1)); p = P(t); tg = (P(t + .02) - P(t - .02)).normalized(); up = co.cross(tg).normalized() * -1; up = up if up.z > 0 else -up
            for s in (-1, 1): d = co * s * (.92 - .38 * t) + tg * (.42 + .75 * t) + up * (.30 - .15 * t) + Vector([r.uniform(-.10, .10) for _ in range(3)]); f.feuille(p, d, up, 1.35 * (math.sin(PI * (.10 + .80 * t)) ** .7) * r.uniform(.85, 1.1) * (.7 if sec else 1), larg, mat, plis, .38)
    f.objet(ao=.85, angle=180)
def vegetal():
    f = Forme('palmier_tronc', 1); n = 46; pts = []; ray = []
    for i in range(n): t = i / (n - 1); pts.append((math.sin(t * .5) * 2.4 * t, 0, t * 7.5 - .25 * (1 - t))); ray.append((.27 + .17 * (1 - t) ** 1.6 + .16 * max(0, 1 - t * 9)) * (1.10 if i % 2 else .93))
    f.tube(pts, ray, 12, 'ecorce', None, 2.7); top = Vector(pts[-1])
    for i in range(34): a = i * OR; z = i / 34; f.prisme([(-.10, 0), (.10, 0), (.05, .52), (-.05, .52)], .09, T(top.x, 0, top.z - .85 + z * .9, 0, 0, a) @ T(.25, 0, 0, 0, .42, PI / 2 * 0), 'ecorce', .02)
    f.objet(ech=2.7, ao=1, sol=0)
    palmes('palmier_palmes', 17, 30, 2, 2, .17, 5); palmes('palmier_palmes_b', 14, 30, 2, 9, .17, 7); palmes('palmier_loin', 12, 11, 1, 3, .42, 0)
    f = Forme('palmier_dattes', 4); r = f.r
    for b in range(4):
        a = b * TAU / 4 + .5; u = Vector((math.cos(a), math.sin(a), 0)); e = u * .95 + Vector((0, 0, -.55)); f.tube([(0, 0, .1), u * .55 + Vector((0, 0, .15)), e], .035, 5, 'palme_seche')
        for i in range(30): p = e + Vector((r.gauss(0, .16), r.gauss(0, .16), -r.random() * .95)); f.boule(1, T(*p, r.random(), r.random(), 0, (.062, .062, .095)), 'dattes', 1)
    f.objet(ao=1)
    def touffe(nom, mat, n, h, w, g, ray, ouv, plis=2, chute=.45):
        f = Forme(nom, g); r = f.r
        for i in range(n): a = i * OR; q = math.sqrt((i + .5) / n); o = ouv * (.25 + q); f.feuille((math.cos(a) * ray * q, math.sin(a) * ray * q, -.05), (math.cos(a) * o, math.sin(a) * o, 1), (math.cos(a), math.sin(a), .2), h * r.uniform(.6, 1.1) * (1.1 - .35 * q), w * r.uniform(.8, 1.2), mat, plis, chute * (.4 + q))
        return f
    touffe('herbe_seche', 'herbe_seche', 26, 1.15, .062, 5, .22, .75).objet(ao=.4, sol=0, angle=180); touffe('herbe_seche_b', 'herbe_seche', 20, .85, .05, 6, .30, 1.1).objet(ao=.4, sol=0, angle=180)
    f = touffe('herbe', 'herbe', 28, 1.25, .085, 7, .24, .62); r = f.r
    for i in range(4): a = i * 1.7; f.tube([(0, 0, 0), (math.cos(a) * .12, math.sin(a) * .12, .8), (math.cos(a) * .34, math.sin(a) * .34, 1.5)], [.012, .01, .006], 3, 'herbe', None, 1.5, False)
    f.objet(ao=.4, sol=0, angle=180); touffe('herbe_b', 'herbe', 34, .72, .075, 8, .34, .95).objet(ao=.4, sol=0, angle=180)
    f = Forme('roseaux', 9); r = f.r
    for i in range(11):
        a = i * OR; q = .5 * math.sqrt(i / 11); b = Vector((math.cos(a) * q, math.sin(a) * q, -.4)); H = r.uniform(2.3, 3.5); d = Vector((math.cos(a) * .14 + r.uniform(-.06, .06), math.sin(a) * .14, 1)); f.tube([b, b + d * H * .5, b + d * H], [.035, .028, .018], 5, 'herbe', None, 3, False)
        if i % 3 == 0: f.tube([b + d * (H - .55), b + d * (H - .5), b + d * (H - .08), b + d * H], [.02, .075, .075, .02], 7, 'corde')
        for j in range(3): c = a + j * 2.2; f.feuille(b + d * H * (.12 + .2 * j), (math.cos(c) * .5, math.sin(c) * .5, 1), (math.cos(c), math.sin(c), 0), H * .62, .10, 'herbe', 3, .5)
    f.objet(ao=.4, sol=0, angle=180)
    for nom, g, k in (('buisson', 11, 150), ('buisson_b', 12, 120)):
        f = Forme(nom, g); r = f.r; B = []
        for i in range(9):
            a = i * OR; o = .35 + .75 * r.random(); p = Vector((0, 0, -.1)); pts = [p]; d = Vector((math.cos(a) * o, math.sin(a) * o, 1)).normalized()
            for j in range(3): p = p + d * .42 * r.uniform(.8, 1.2); d = (d + Vector([r.uniform(-.45, .45) for _ in range(3)])).normalized(); pts.append(p); B.append((p, d))
            f.tube(pts, [.05, .038, .028, .016], 4, 'ecorce', None, 2, False)
        for i in range(k): p, d = B[i % len(B)] if i % 4 else B[(i * 7) % len(B)]; a = r.uniform(0, TAU); q = p + Vector([r.gauss(0, .07) for _ in range(3)]); f.feuille(q, d + Vector((math.cos(a), math.sin(a), r.uniform(-.1, .9))), (0, 0, 1), r.uniform(.24, .42), .13, 'buisson', 1, .1, .2)
        f.objet(ao=.45, sol=0, angle=180)
    for nom, g, np_, lp in (('fleur', 14, 7, .24), ('fleur_b', 15, 12, .20)):
        f = Forme(nom, g); f.tube([(0, 0, -.05), (.03, 0, .5), (.0, .02, 1.0)], [.022, .018, .014], 4, 'herbe', None, 1.5, False)
        for i in range(4): a = i * 1.9; f.feuille((0, 0, .08 + i * .14), (math.cos(a), math.sin(a), .8), (0, 0, 1), .42, .10, 'herbe', 2, .5)
        for i in range(np_): a = i / np_ * TAU; f.feuille((0, .02, 1.0), (math.cos(a), math.sin(a), .55 if i % 2 or np_ < 9 else 1.1), (0, 0, 1), lp, .15, 'petales', 2, .35, -.25)
        f.boule(.055, T(0, .02, 1.02), 'dattes', 1); f.objet(ao=.6, angle=180)
    f = Forme('nenuphar', 16); c = f.bm.verts.new((0, 0, 0)); R = []; n = 26
    for k, q in enumerate((.55, .93, 1.0)): R.append([f.bm.verts.new((math.cos(.18 + (TAU - .36) * i / n) * q, math.sin(.18 + (TAU - .36) * i / n) * q, (0, .015, .07)[k] + .012 * math.sin(i * 2.1))) for i in range(n + 1)])
    fs = [f.bm.faces.new((c, R[0][i], R[0][i + 1])) for i in range(n)] + [f.bm.faces.new((R[k][i], R[k + 1][i], R[k + 1][i + 1], R[k][i + 1])) for k in range(2) for i in range(n)]
    for x in fs:
        for l in x.loops: q = l.vert.co.xy.length; l[f.uv].uv = (.5 + .5 * abs(math.sin(math.atan2(l.vert.co.y, l.vert.co.x) * 6)), .2 + .6 * q)
    f._fin(fs, 'lotus', 1); f.objet(ao=.5, angle=180)
    f = Forme('lotus', 17)
    for k, (n, e, l) in enumerate(((9, .35, .46), (8, .85, .42), (6, 1.9, .36))):
        for i in range(n): a = (i + .5 * k) / n * TAU; f.feuille((math.cos(a) * .04, math.sin(a) * .04, .02 + k * .015), (math.cos(a), math.sin(a), e), (-math.cos(a) * e, -math.sin(a) * e, 1), l, .20, 'petales', 3, -.12, .35)
    f.tour([(.05, 0), (.09, .09), (0, .11)], None, 'lueur_or', 10); f.objet(ao=.8, angle=180)
    f = Forme('poisson', 18); f.tour([(.0, -.72), (.06, -.62), (.13, -.4), (.19, -.05), (.20, .2), (.16, .45), (.09, .62), (0, .68)], T(0, 0, 0, PI / 2, 0, 0) @ T(0, 0, 0, 0, 0, 0, (.75, 1.15, 1)), 'poisson', 12)
    f.prisme([(0, 0), (.10, .20), (.34, .16), (.42, 0)], .015, T(0, -.12, .17, 0, 0, PI / 2), 'poisson', 0)
    for s in (-1, 1): f.feuille((s * .13, -.25, -.05), (s, .8, -.3), (0, 0, 1), .30, .16, 'poisson', 2, .1)
    o = f.objet(ao=.4); teinter(o, lambda p, n: (1, .93, .85) if noise.noise(Vector((p.x * 3, p.y * 3.2, p.z * 2 + 4))) > .02 else (1, .28, .06))
    f = Forme('poisson_queue', 19); f.prisme([(0, 0), (.42, .30), (.34, 0), (.42, -.30)], .015, T(0, 0, 0, 0, 0, PI / 2), 'poisson', 0); o = f.objet(ao=0); o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); [setattr(c, 'color', (1, .35, .08, 1)) for c in o.data.color_attributes['Color'].data]
    f = Forme('aile', 20); f.prisme([(0, .05), (.35, .62), (.82, .80), (1.0, .52), (.80, .12), (.52, .0), (.72, -.22), (.62, -.55), (.32, -.62), (.08, -.25)], .004, T(0, 0, 0, -PI / 2), 'petales', 0); f.couper(.12); o = f.objet(ao=0); o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for v, c in zip(o.data.vertices, o.data.color_attributes['Color'].data): q = math.hypot(v.co.x - .45, v.co.y - .1); k = .12 if q > .56 or abs(noise.noise(v.co * 5)) < .05 else 1; c.color = (k, k, k, 1)
def roches():
    for i in range(4):
        f = Forme(f'roche_{i}', 30 + i); r = f.r; f.boule(1, None, 'roche', 6); o = f.objet(ao=0); pl = [(Vector([r.gauss(0, 1) for _ in range(3)]).normalized(), r.uniform(.52, .86)) for _ in range(13)]
        def fn(p, n):
            p = p * 1.12
            for a, d in pl:
                e = p.dot(a) - d
                if e > 0: p = p - a * e * .92
            st = math.floor((p.z + .1 * p.x) * 5 + i); p = p + Vector((n.x, n.y, 0)) * (((math.sin(st * 12.9898) * 43758.5453) % 1) - .5) * .09; return p + n * (frac(p * 2.2 + Vector((i * 7, 0, 0)), 4) * .11)
        sculpter(o, .06, fn, 620, 'roche', 3.2, 32, -.45, 1.5)
        q = o.copy(); q.data = o.data.copy(); q.name = f'roche_loin_{i}'; bpy.context.collection.objects.link(q); modif(q, 'DECIMATE', ratio=.2, use_collapse_triangulate=True)
    for i in range(2):                                                   # stèles brisées
        f = Forme(f'stele_{i}', 40 + i); r = f.r; f.prisme([(-.55, -1.7), (.55, -1.7), (.50, 1.0 - .5 * i), (.16, 1.55 - .3 * i), (-.12, 1.15), (-.46, 1.3 + .3 * i)], .42, None, 'pierre', .06, 2)
        for k in range(4): f.boite(.62 - .1 * (k % 2), .05, .06, T(r.uniform(-.06, .06), -.21, -.5 + k * .34), 'pierre', .015); f.tour([(.07, 0), (.07, .04), (0, .05)], T(-.28 + .18 * k, -.20, -.33 + k * .34, PI / 2), 'pierre', 8)
        f.couper(.5); f.deformer(lambda p: p + Vector((noise.noise(p * 1.7), noise.noise(p * 1.7 + Vector((4, 0, 0))), noise.noise(p * 1.7 + Vector((0, 4, 0))))) * .06); f.objet(ech=4, ao=1, sol=-1.4)
for g in GROUPES: vider(); globals()[g](); exporter(g)
