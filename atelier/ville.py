"""La ville : portes, fenêtres, dômes, tours, fontaines, mobilier, étals, galeries. blender -b -P ville.py -- <sortie> bati,mobilier,marche,galerie
   Façade = -y. La matière « toit » est remplacée dans le jeu par la couleur de chaque maison."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils import *
S, C = math.sin, math.cos; BO = dict(bois=2.6, bois_sombre=2.6)
def fin(f, ao=1, sol=0, angle=None, ech=5, coupe=1.1, **k):
    u = dict(BO); u.update(k); f.couper(coupe); return f.objet(ech=ech, ao=ao, sol=sol, angle=angle or (62 if f.nom.startswith('m_') else 38), uvs=u)
def cyl(f, r, z0, z1, M=None, mat='pierre', n=12, b=.03, ech=5): return f.tour([(0, z0), (r - b, z0), (r, z0 + b), (r, z1 - b), (r - b, z1), (0, z1)], M, mat, n, ech)
def anneau(f, r, z, e=.05, M=None, mat='or', n=16, ech=2): f.tour([(r - e, z - e), (r + e * .4, z - e * .7), (r + e * .8, z), (r + e * .4, z + e * .7), (r - e, z + e)], M, mat, n, ech)
def corniche(f, w, d, z, h, M=None, mat='pierre', tore=1):
    """Gorge égyptienne : tore puis courbe évasée, sur les quatre côtés."""
    m = M or Matrix(); L = [(0, 0), (.02, .30), (.07, .60), (.17, .85), (.20, .86), (.20, 1)]; V = [[f.bm.verts.new(f.M @ m @ Vector((sx * (w / 2 + o * h), sy * (d / 2 + o * h), z + t * h))) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for o, t in L]
    q = [f.bm.faces.new((V[i][j], V[i][(j + 1) % 4], V[i + 1][(j + 1) % 4], V[i + 1][j])) for i in range(len(L) - 1) for j in range(4)] + [f.bm.faces.new(V[-1]), f.bm.faces.new(V[0][::-1])]; f._fin(q, mat)
    if tore:
        for a, b in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): f.tube([m @ Vector((a[0] * w / 2, a[1] * d / 2, z)), m @ Vector((b[0] * w / 2, b[1] * d / 2, z))], h * .11, 6, mat, None, 3, False)
def disque_aile(f, M, k=1, or_='or', bleu='terre_peinte'):
    """Soleil ailé en relief, face -y."""
    D = M @ T(0, 0, 0, PI / 2); f.tour([(.30 * k, 0), (.33 * k, .05 * k), (.28 * k, .09 * k), (.22 * k, .07 * k), (0, .13 * k)], D, or_, 20, 2)
    for s in (-1, 1):
        for r, (n, L, w, mt) in enumerate(((7, 1.75, .15, or_), (6, 1.30, .13, bleu), (5, .85, .12, or_))):
            for i in range(n):
                a = .10 - i * .115; x0 = .26; f.boite(L * k * (1 - i * .055), (.05 + r * .025) * k, w * k, M @ T(s * (x0 + L * .5 * (1 - i * .055)) * k, -.03 * k, (.10 - i * .085 + r * .03) * k, 0, -s * a), mt, .02 * k)
def lampion(f, M, k=1, cote=8, verre='lueur_or', met='bronze'):
    """Lanterne ciselée : verre chaud, montants, dôme ajouré, pointe."""
    R = .34 * k; f.tour([(.05 * k, -.14 * k), (.14 * k, -.10 * k), (R * .80, 0), (R * .86, .04 * k)], M, met, cote, 2); f.tour([(R * .74, .02 * k), (R * .96, .30 * k), (R * .74, .62 * k)], M, verre, cote, 2)
    for i in range(cote): a = TAU * i / cote; f.tube([M @ Vector((C(a) * r, S(a) * r, z)) for r, z in ((R * .80, .02 * k), (R * 1.04, .30 * k), (R * .80, .63 * k))], .022 * k, 4, met, None, 1)
    anneau(f, R * 1.02, .30 * k, .022 * k, M, met, cote); f.tour([(R * .90, .60 * k), (R * 1.05, .64 * k), (R * .98, .70 * k), (R * .72, .84 * k), (R * .30, .98 * k), (R * .16, 1.04 * k), (R * .24, 1.09 * k), (R * .1, 1.15 * k), (0, 1.28 * k)], M, met, cote, 2)
def planches(f, w, h, e, n, M, mat='bois_sombre', g=0):
    for i in range(n): x = -w / 2 + (i + .5) * w / n; f.boite(w / n - .02, e * f.r.uniform(.90, 1), h - f.r.uniform(0, .03), M @ T(x, 0, h / 2), mat, .018)
def clous(f, L, r, M, mat='bronze'):
    for x, y, z in L: f.tour([(r, 0), (r * .8, r * .45), (0, r * .75)], M @ T(x, y, z, PI / 2), mat, 6, 2)
def anse(f, M, r=.16, mat='bronze'): f.tour([(.07, 0), (.09, .04), (0, .08)], M @ T(0, 0, 0, PI / 2), mat, 10, 2); f.tube([M @ Vector((S(a) * r, -.10, -r * .9 - C(a) * r + .02)) for a in [TAU * i / 12 for i in range(13)]], .024, 5, mat, None, 1, False)
def coupole(f, r, h, M, mat='toit', n=24, cotes=12, creux=.035): f.tour([(r * C(e), h * S(e) ** .92) for e in [PI / 2 * i / 8 for i in range(8)]] + [(r * .05, h)], M, mat, n, 2.2, cotes, creux)
def epi(f, M, k=1): f.tour([(.16 * k, -.05 * k), (.18 * k, .02 * k), (.07 * k, .10 * k), (.20 * k, .30 * k), (.22 * k, .38 * k), (.17 * k, .50 * k), (.05 * k, .58 * k), (.11 * k, .70 * k), (.03 * k, .82 * k), (0, 1.15 * k)], M, 'or', 12, 2)
def lotus(f, M, r, h, mat='pierre', or_=1):
    f.tour([(r, 0), (r * 1.06, h * .08), (r * 1.10, h * .3), (r * 1.35, h * .7), (r * 1.75, h * .97), (r * 1.72, h), (r * .9, h)], M, mat, 24, 4, 8, .035)
    for i in range(8): a = TAU * (i + .5) / 8; f.tube([M @ Vector((C(a) * q * r, S(a) * q * r, z * h)) for q, z in ((1.06, .04), (1.13, .3), (1.40, .72), (1.70, .95))], [.05 * r, .15 * r, .12 * r, .01], 4, 'terre_peinte' if i % 2 else ('or' if or_ else mat), None, 2, True, .5)
def colonne(f, h, r, M=None, corps='pierre'):
    m = M or Matrix(); f.boite(r * 3, r * 3, .22, m @ T(0, 0, .11), corps, .04); f.tour([(r * 1.35, .22), (r * 1.42, .32), (r * 1.30, .46), (r * 1.05, .50), (r * 1.10, .75), (r, 1.3), (r * .86, h * .80)], m, corps, 20, 4, 10, .03)
    for z, k in ((.62, 1.13), (h * .795, .92), (h * .815, .92), (h * .775, .92)): anneau(f, r * k, z, .035, m, 'or' if z > 1 else 'terre_peinte', 20)
    for i in range(6): a = TAU * i / 6; f.tube([m @ Vector((C(a) * r * q, S(a) * r * q, z)) for q, z in ((1.06, .55), (1.12, .95), (1.03, 1.35))], [.10 * r, .16 * r, .01], 4, 'terre_peinte', None, 2, True, .5)
    lotus(f, m @ T(0, 0, h * .82), r * .86, h * .13); f.boite(r * 2.5, r * 2.5, h * .05, m @ T(0, 0, h * .975), corps, .03)
def merlon(f, w, h, e, M=None, mat='pierre', n=3):
    p = [(-w / 2, 0)]
    for i in range(n): x = w / 2 * (1 - i / (n + .35)); p += [(-x, h * (i + 1) / n)]; p += [(-w / 2 * (1 - (i + 1) / (n + .35)), h * (i + 1) / n)] if i < n - 1 else []
    p += [(-a, b) for a, b in reversed(p)]; f.prisme(p, e, M, mat, min(.04, w * .05))
def bati():
    f = Forme('porte', 1)                                                           # encadrement pour un passage de 3,8 x 5
    for s in (-1, 1):
        X = T(s * 2.34, 0, 0); f.boite(1.06, 1.26, .62, X @ T(0, 0, .31), 'pierre_noire', .05); f.boite(.84, 1.04, 4.0, X @ T(0, 0, 2.55), 'pierre', .05); f.boite(.50, .06, 3.2, X @ T(0, -.53, 2.55), 'pierre_noire', .02)
        for i in range(6): z = 1.25 + i * .52; f.boite(.26, .05, .20, X @ T(0, -.575, z, 0, PI / 4 if i % 2 else 0), 'or' if i % 2 else 'terre_peinte', .02)
        corniche(f, .90, 1.10, 4.52, .46, X); f.boite(1.0, 1.2, .14, X @ T(0, 0, 5.02), 'pierre', .03)
    f.boite(5.7, 1.10, .62, T(0, 0, 5.36), 'pierre', .05); f.boite(5.3, .05, .36, T(0, -.565, 5.36), 'pierre_noire', .02); corniche(f, 5.75, 1.15, 5.68, .42); disque_aile(f, T(0, -.60, 5.40), .95); f.boite(3.76, .9, .06, T(0, 0, 5.02), 'or', .02); fin(f)
    f = Forme('battant', 2); R = T(0, 0, 0, 0, 0, PI / 2); planches(f, 2.6, 4.7, .20, 6, R)
    for z in (.55, 2.35, 4.15): f.boite(2.56, .30, .24, R @ T(0, 0, z), 'bronze', .03); [clous(f, [(-1.1 + i * .44, -s * .15, z) for i in range(6)], .06, R if s > 0 else R @ T(0, 0, 0, 0, 0, PI) @ T(0, 0, 0)) for s in (1,)]
    for i in range(3):
        for j in range(2): [f.boite(.30, .25, .30, R @ T(-.75 + i * .75, 0, 1.45 + j * 1.8, 0, PI / 4), 'bois', .02)]
    anse(f, R @ T(.95, -.14, 2.85)); anse(f, R @ T(0, 0, 0, 0, 0, PI) @ T(-.95, -.14, 2.85)); fin(f, .8)
    f = Forme('fenetre', 3); w, h = .60, 1.02                                        # moucharabieh, origine au centre
    A_ = [(-w, -h), (-w, .45)] + [(-w * C(a), .45 + S(a) * .57) for a in [PI * i / 8 for i in range(1, 8)]] + [(w, .45), (w, -h)]; f.prisme(A_, .05, T(0, .07, 0), 'vitre', 0)
    for i in range(len(A_) - 1): a, b = Vector((A_[i][0], 0, A_[i][1])), Vector((A_[i + 1][0], 0, A_[i + 1][1])); f.boite((b - a).length + .10, .34, .20, Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat('X', 'Y').to_matrix().to_4x4(), 'pierre', .03)
    f.boite(1.56, .46, .16, T(0, -.04, -h - .06), 'pierre', .03); [f.prisme([(-.09, 0), (.09, 0), (.06, -.24), (-.06, -.24)], .30, T(s * .52, 0, -h - .13), 'pierre', .02) for s in (-1, 1)]
    for i in range(-4, 9):
        for s in (-1, 1):
            p = [Vector((-w + i * .24 + (t if s > 0 else -t + 1.2) * 1.0, -.03 - .012 * s, -h + t * 1.55)) for t in (0, .25, .5, .75, 1, 1.25)]; p = [q for q in p if abs(q.x) <= w + .06 and (q.z < .45 or (q.x / w) ** 2 + ((q.z - .45) / .57) ** 2 < 1.05)]
            if len(p) > 1: f.tube(p, .022, 4, 'bois_sombre', None, 1)
    f.boite(1.2, .07, .07, T(0, -.03, .42), 'bois_sombre', .01); f.boite(.07, .07, 1.9, T(0, -.03, -.05), 'bois_sombre', .01); fin(f, .8, None)
    f = Forme('merlon', 4); merlon(f, .74, .62, .36); fin(f, .8)
    f = Forme('creneau', 5); merlon(f, 1.5, 1.35, 1.5); f.boite(.34, 1.56, .34, T(0, 0, .42, 0, PI / 4), 'pierre_noire', .02); fin(f, .8)
    f = Forme('poutre', 6); f.tube([(0, .1, 0), (.01, -.42, .005), (0, -.80, -.01)], [.135, .13, .12], 8, 'bois', None, 1.6); fin(f, .5, None)
    f = Forme('dome', 7); f.tour([(1.04, 0), (1.06, .03), (1.04, .10), (.99, .13), (.99, .20), (1.03, .22), (1.03, .26), (.97, .28)], None, 'enduit', 28, 5); coupole(f, .98, .80, T(0, 0, .26)); anneau(f, 1.0, .165, .022, None, 'or', 28); epi(f, T(0, 0, 1.05), .20); fin(f, .8)
    f = Forme('toit_cone', 8); f.tour([(1.06, .0), (1.08, .03), (.98, .05), (.80, .20), (.55, .46), (.32, .72), (.13, .92), (.05, 1)], None, 'toit', 24, 2.2, 12, .03); f.tour([(.86, -.02), (1.04, -.02), (1.06, .01)], None, 'bois_sombre', 24); epi(f, T(0, 0, 1.0), .16); fin(f, .8, None)
    f = Forme('colonne', 9); colonne(f, 6.4, .52); fin(f)
    f = Forme('contrefort', 10); f.prisme([(-.75, 0), (.75, 0), (.62, 5.0), (-.62, 5.0)], .5, T(0, -.12, 0), 'gres', .06); f.boite(1.62, .72, .7, T(0, -.14, .35), 'pierre_noire', .05); corniche(f, 1.24, .5, 4.95, .42, T(0, -.12, 0)); f.boite(.62, .06, 2.6, T(0, -.385, 2.6), 'pierre', .03)
    for i in range(3): f.boite(.30, .05, .30, T(0, -.42, 1.8 + i * .8, 0, PI / 4), 'or' if i == 1 else 'terre_peinte', .02)
    fin(f)
    f = Forme('tour_ville', 11); f.tour([(4.55, -.3), (4.55, .8), (4.35, 1.0), (4.2, 1.2), (3.75, 11.2), (3.70, 12.6), (3.85, 13.0), (4.30, 13.9), (4.42, 14.1), (4.42, 15.55), (4.1, 15.6), (0, 15.6)], None, 'gres', 32, 5)
    for z, r in ((1.15, 4.30), (10.4, 3.86), (10.9, 3.84), (14.1, 4.46)): anneau(f, r, z, .12, None, 'pierre' if z != 10.9 else 'or', 32, 4)
    for i in range(16): a = TAU * i / 16; f.prisme([(-.17, 0), (.17, 0), (.17, .95), (-.17, .95)], .75, T(C(a) * 3.95, S(a) * 3.95, 12.9, 0, 0, a + PI / 2), 'pierre', .03)
    for i in range(12): a = TAU * (i + .5) / 12; merlon(f, 1.25, 1.15, .55, T(C(a) * 4.12, S(a) * 4.12, 15.5, 0, 0, a + PI / 2))
    for i in range(6):
        a = TAU * i / 6 + .2; M = T(C(a) * 3.80, S(a) * 3.80, 9.0, 0, 0, a + PI / 2); f.boite(.44, .30, 1.5, M, 'vitre', 0); [f.boite(.18, .52, 1.9, M @ T(s * .34, 0, 0), 'pierre', .03) for s in (-1, 1)]; f.boite(1.0, .58, .24, M @ T(0, 0, 1.0), 'pierre', .03); f.boite(1.0, .62, .18, M @ T(0, 0, -.95), 'pierre', .03)
    f.tour([(2.7, 15.6), (2.7, 16.9), (2.85, 17.0)], None, 'enduit', 20, 5); f.tour([(3.25, 16.9), (3.30, 17.0), (2.9, 17.15), (2.35, 17.9), (1.6, 19.2), (.7, 20.6), (.15, 21.2)], None, 'toit', 24, 2.2, 12, .03); epi(f, T(0, 0, 21.15), .8)
    for i in range(4): a = TAU * i / 4 + .4; M = T(C(a) * 2.68, S(a) * 2.68, 16.25, 0, 0, a + PI / 2); f.boite(.5, .12, .8, M, 'vitre', 0); f.boite(.74, .10, .12, M @ T(0, 0, .46), 'bois_sombre', .01)
    fin(f)
    f = Forme('pilier_porte', 12); f.boite(4.0, 4.0, .5, T(0, 0, .25), 'pierre_noire', .06); f.tour([(1.90, .5), (1.95, .7), (1.80, .95), (1.74, 1.0), (1.52, 8.6), (1.56, 8.8), (1.80, 9.6), (2.05, 10.0), (2.05, 10.5), (0, 10.5)], None, 'gres', 24, 5)
    for z, r, m in ((1.05, 1.78, 'or'), (3.4, 1.70, 'terre_peinte'), (3.6, 1.69, 'or'), (8.5, 1.55, 'or'), (8.75, 1.58, 'terre_peinte'), (10.0, 2.08, 'or')): anneau(f, r, z, .07, None, m, 24)
    for i in range(8):
        a = TAU * i / 8
        for z, k in ((2.1, 1), (6.1, 0)): M = T(C(a) * (1.75 - z * .022), S(a) * (1.75 - z * .022), z, 0, 0, a + PI / 2); f.boite(.42, .08, 1.5 if k else 3.4, M, 'pierre_noire' if i % 2 else 'pierre', .03)
        f.prisme([(-.14, 0), (.14, 0), (.14, .8), (-.14, .8)], .5, T(C(a) * 1.80, S(a) * 1.80, 9.0, 0, 0, a + PI / 2), 'pierre', .02)
    f.tour([(2.35, 10.5), (2.4, 10.62), (2.1, 10.8), (1.55, 11.6), (.85, 12.7), (.18, 13.6)], None, 'toit', 24, 2.2, 12, .03); epi(f, T(0, 0, 13.5), .75); fin(f)
    f = Forme('battant_ville', 13); R = T(0, 0, 0, 0, 0, PI / 2); planches(f, 4.5, 6.6, .30, 8, R)
    for z in (.8, 3.3, 5.7): f.boite(4.46, .42, .36, R @ T(0, 0, z), 'bronze', .04); clous(f, [(-2 + i * .5, -.21, z) for i in range(9)], .09, R); clous(f, [(-2 + i * .5, -.21, z) for i in range(9)], .09, R @ T(0, 0, 0, 0, 0, PI))
    for s in (0, PI): Q = R @ T(0, 0, 0, 0, 0, s); f.tour([(.95, 0), (.98, .05), (.86, .09), (.80, .05), (.30, .06), (.28, .12), (0, .16)], Q @ T(0, -.15, 4.5, PI / 2), 'bronze', 20, 2); [f.boite(.10, .06, .60, Q @ T(S(a) * .56, -.20, 4.5 + C(a) * .56, 0, a), 'or', .015) for a in [TAU * i / 8 for i in range(8)]]; anse(f, Q @ T(1.8 * (1 if s else 1), -.18, 3.05), .26)
    fin(f, .9)
    f = Forme('linteau_ville', 14); f.boite(15.6, 2.1, 1.25, T(0, 0, .63), 'pierre', .06); f.boite(9.2, .10, .82, T(0, -1.08, .62), 'pierre_noire', .02); f.boite(9.2, .10, .82, T(0, 1.08, .62), 'pierre_noire', .02); corniche(f, 15.7, 2.2, 1.26, .72)
    for s in (0, PI):
        Q = T(0, 0, 0, 0, 0, s); disque_aile(f, Q @ T(0, -1.16, .66), 1.75)
        for i in range(-9, 10):
            if abs(i) > 4: f.boite(.16 + .10 * (i % 3 == 0), .06, .30 + .2 * (i % 2), Q @ T(i * .78, -1.07, .62), 'or' if i % 2 else 'terre_peinte', .02)
    for i in range(9): merlon(f, 1.1, .95, .9, T(-6.4 + i * 1.6, 0, 1.96))
    f.boite(12.2, 2.0, .12, T(0, 0, -.02), 'or', .02); fin(f, 1, None)
def bati2():
    f = Forme('coin', 1)                                                                # chaînage d'angle, 6 de haut, angle vers +x/-y
    for i in range(10):
        a, b = (.62, .36) if i % 2 else (.36, .62); f.boite(a, b, .585, T(.07 - a / 2, -.07 + b / 2, .30 + i * .6), 'pierre', .035, 1, .006)
    fin(f, .9)
    f = Forme('dome_or', 2); f.tour([(1.06, 0), (1.08, .03), (1.05, .10), (.99, .13), (.99, .22), (1.04, .25), (1.04, .30), (.97, .32)], None, 'pierre', 32, 5); coupole(f, .98, .86, T(0, 0, .30), 'or', 32, 16, .04); anneau(f, 1.0, .175, .024, None, 'terre_peinte', 32)
    for i in range(16): a = TAU * i / 16; f.tube([(C(a) * r * 1.0, S(a) * r * 1.0, z) for r, z in [(.985 * C(e) + .012, .30 + .86 * S(e) ** .92 + .008) for e in [PI / 2 * k / 6 for k in range(7)]]], [.022] * 6 + [.008], 5, 'bleu_pierre', None, 1)
    epi(f, T(0, 0, 1.15), .24); fin(f, .7)
    f = Forme('tourelle', 3); f.tour([(1.85, 0), (1.85, .5), (1.60, .7), (1.52, 1.0), (1.26, 10.4), (1.30, 10.7), (1.62, 11.6), (1.72, 11.8), (1.72, 12.5), (0, 12.5)], None, 'gres', 20, 5)
    for z, r, m in ((1.05, 1.56, 'or'), (6.8, 1.42, 'terre_peinte'), (7.0, 1.41, 'or'), (10.5, 1.31, 'or'), (11.8, 1.75, 'pierre')): anneau(f, r, z, .07, None, m, 20)
    for i in range(8): a = TAU * i / 8; f.prisme([(-.12, 0), (.12, 0), (.12, .8), (-.12, .8)], .45, T(C(a) * 1.42, S(a) * 1.42, 10.8, 0, 0, a + PI / 2), 'pierre', .02); merlon(f, .82, .75, .35, T(C(a + .39) * 1.58, S(a + .39) * 1.58, 12.45, 0, 0, a + .39 + PI / 2))
    for i in range(4): a = TAU * i / 4 + .3; M = T(C(a) * 1.36, S(a) * 1.36, 8.7, 0, 0, a + PI / 2); f.boite(.32, .18, 1.3, M, 'vitre', 0); f.boite(.62, .34, .16, M @ T(0, 0, .74), 'pierre', .02); f.boite(.62, .38, .14, M @ T(0, 0, -.72), 'pierre', .02); [f.boite(.13, .30, 1.4, M @ T(s * .23, 0, 0), 'pierre', .02) for s in (-1, 1)]
    f.tour([(1.02, 12.5), (1.02, 13.4), (1.08, 13.5)], None, 'enduit', 16, 5); f.tour([(1.42, 13.4), (1.46, 13.48), (1.2, 13.62), (.85, 14.4), (.45, 15.5), (.10, 16.5)], None, 'toit', 20, 2.2, 10, .03); epi(f, T(0, 0, 16.4), .55); fin(f)
    f = Forme('minaret', 4); f.boite(4.0, 4.0, 3.6, T(0, 0, 1.8), 'gres', .06); corniche(f, 4.0, 4.0, 3.5, .5)
    for q in range(4): Q = T(0, 0, 0, 0, 0, q * PI / 2); f.boite(1.5, .12, 2.4, Q @ T(0, -2.02, 1.8), 'pierre_noire', .02); f.boite(.7, .08, .7, Q @ T(0, -2.10, 1.9, 0, PI / 4), 'or', .03)
    f.tour([(1.75, 4.0), (1.70, 4.4), (1.45, 12.2), (1.50, 12.5), (1.85, 13.2), (2.25, 13.6), (2.25, 13.85), (0, 13.85)], None, 'gres', 8, 5)
    for z, r, m in ((4.45, 1.76, 'or'), (7.0, 1.66, 'terre_peinte'), (7.25, 1.65, 'or'), (10.2, 1.55, 'terre_peinte'), (10.45, 1.54, 'or'), (12.4, 1.52, 'or'), (13.7, 2.30, 'pierre')): anneau(f, r, z, .07, None, m, 8)
    for i in range(8):
        a = TAU * (i + .5) / 8; f.tube([(C(TAU * i / 8) * 2.12, S(TAU * i / 8) * 2.12, 13.8), (C(TAU * i / 8) * 2.12, S(TAU * i / 8) * 2.12, 14.75)], .07, 6, 'pierre', None, 2); f.boite(1.62, .10, .12, T(C(a) * 1.98, S(a) * 1.98, 14.75, 0, 0, a + PI / 2), 'pierre', .02); f.boite(1.55, .05, .7, T(C(a) * 1.98, S(a) * 1.98, 14.3, 0, 0, a + PI / 2), 'bronze', .01)
        for z in (5.8, 8.6): f.boite(.34, .10, 1.2, T(C(a) * (1.63 - (z - 5) * .035), S(a) * (1.63 - (z - 5) * .035), z, 0, 0, a + PI / 2), 'vitre' if i % 2 else 'pierre_noire', .02)
        f.tour([(.15, 13.85), (.12, 14.1), (.11, 16.4), (.16, 16.6)], T(C(a) * 1.05, S(a) * 1.05, 0), 'pierre', 8, 2)
    f.tour([(1.35, 16.55), (1.40, 16.65), (1.28, 16.95), (1.12, 17.0)], None, 'pierre', 16, 4); coupole(f, 1.12, 1.6, T(0, 0, 17.0), 'toit', 24, 12); epi(f, T(0, 0, 18.5), .75); lampion(f, T(0, 0, 14.6), 1.5); fin(f)
    f = Forme('oriel', 5); W, H, D = 2.0, 2.3, .95                                     # balcon fermé en moucharabieh
    f.boite(W + .2, D + .1, .14, T(0, -D / 2, 0), 'bois_sombre', .02); f.boite(W - .1, D - .1, H - .1, T(0, -D / 2 + .05, H / 2), 'vitre', 0); f.boite(W + .2, D + .1, .12, T(0, -D / 2, H), 'bois_sombre', .02)
    for s in (-1, 1): f.prisme([(0, 0), (.14, 0), (.14, -.9), (0, -.9)], .9, T(s * .7 - .07, -.42, 0, .0), 'bois_sombre', .02) if 0 else f.tube([(s * .72, -.06, -.95), (s * .72, -.30, -.55), (s * .72, -D + .08, -.06)], [.08, .09, .07], 6, 'bois_sombre', None, 1)
    for x in (-W / 2, -W / 6, W / 6, W / 2): f.boite(.10, .10, H, T(x, -D, H / 2), 'bois', .015)
    for s in (-1, 1): f.boite(.10, .10, H, T(s * W / 2, -.05, H / 2), 'bois', .015)
    for z in (.42, 1.62): f.boite(W + .1, .11, .09, T(0, -D, z), 'bois', .01); [f.boite(.11, D, .09, T(s * W / 2, -D / 2, z), 'bois', .01) for s in (-1, 1)]
    def treillis(M, w, h):
        n = max(2, round((w + h) / .24))
        for i in range(n):
            for s in (-1, 1):
                c = -w / 2 - h + (i + .5) * (w + h) / n * 1.0 + h * .5; p = []
                for t in range(9): z = h * t / 8; x = c + (z - h / 2) * s + (0 if s > 0 else 0); p.append((x, z)) if abs(x) <= w / 2 else None
                if len(p) > 1: f.tube([M @ Vector((p[0][0], 0, p[0][1])), M @ Vector((p[-1][0], 0, p[-1][1]))], .020, 4, 'bois', None, 1)
    for i in range(3): treillis(T((i - 1) * W / 3, -D - .01, .46), W / 3, 1.14)
    for s in (-1, 1): treillis(T(s * W / 2, -D / 2, .46, 0, 0, PI / 2), D, 1.14)
    for i in range(3): f.boite(W / 3 - .18, .05, .28, T((i - 1) * W / 3, -D - .02, .22), 'terre_peinte', .015)
    f.prisme([(-W / 2 - .25, 0), (W / 2 + .25, 0), (W / 2 - .1, .55), (-W / 2 + .1, .55)], D + .3, T(0, -D / 2, H + .06), 'toit', .03); fin(f, .8, None, coupe=1.4)
    f = Forme('comptoir', 6)                                                            # étal : comptoir 4,6 x 2, quatre mâts
    f.boite(4.7, 2.1, .12, T(0, 0, 1.46), 'bois', .025); [f.boite(4.4, .08, 1.3, T(0, s * .92, .72), 'bois_sombre', .015) for s in (-1, 1)]; [f.boite(.08, 1.8, 1.3, T(s * 2.2, 0, .72), 'bois_sombre', .015) for s in (-1, 1)]; f.boite(4.3, 1.8, .06, T(0, 0, .10), 'bois_sombre', .01)
    n = 46; V = [[f.bm.verts.new((-2.33 + 4.66 * i / n, -1.07 - .05 * abs(S(PI * i / n * 9)) * j / 6 - .03 * (j > 0), 1.53 - j / 6 * (.95 + .10 * abs(S(PI * i / n * 9))))) for i in range(n + 1)] for j in range(7)]
    for i in range(n): f._fin([f.bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i])[::-1]) for j in range(5)], 'teint'); f._fin([f.bm.faces.new((V[5][i], V[5][i + 1], V[6][i + 1], V[6][i])[::-1])], 'or')
    for x in (-2.1, 2.1):
        for y in (-.85, .85): f.tube([(x, y, 0), (x + .02, y, 1.9), (x, y, 3.75 + (.25 if y > 0 else -.12))], [.12, .10, .09], 8, 'bois', None, 1.6); [f.tour([(.105, -.03), (.13, 0), (.105, .03)], T(x + .01, y, z), 'corde', 8, 1) for z in (2.9, 3.0, 3.1)]
    f.boite(4.3, .07, .07, T(0, .85, 2.9), 'bois', .01); [f.tube([(x, .85, 2.9), (x, .85, 2.9 - h)], .012, 4, 'corde', None, 1) for x, h in ((-1.4, .35), (-.6, .5), (.5, .3), (1.3, .45))]
    for x, h, m in ((-1.4, .35, 'terre'), (-.6, .5, 'bronze'), (.5, .3, 'terre_peinte'), (1.3, .45, 'terre')): f.tour([(.03, 0), (.12, -.10), (.16, -.24), (.09, -.36), (0, -.38)][::-1], T(x, .85, 2.9 - h), m, 10, 2)
    fin(f, .9)
    f = Forme('poteau', 7); f.tube([(0, 0, 0), (.01, 0, .5), (0, 0, 1)], [.16, .145, .14], 8, 'bois', None, .7); fin(f, .5)
    f = Forme('solive', 8); f.boite(1, .22, .24, None, 'bois_sombre', .02); fin(f, .5, None)
def mobilier():
    f = Forme('reverbere', 1); f.tour([(.42, 0), (.44, .12), (.34, .20), (.30, .55), (.20, .66), (.12, .85), (.13, 1.0), (.085, 1.2), (.075, 3.2), (.12, 3.3), (.12, 3.4), (.07, 3.5), (.065, 5.0), (.16, 5.12), (.20, 5.2)], None, 'bronze', 12, 2, 6, .05); lampion(f, T(0, 0, 5.32), 1.25)
    for i in range(4): a = TAU * i / 4; f.tube([(C(a) * r, S(a) * r, z) for r, z in ((.08, 4.55), (.30, 4.70), (.38, 4.95), (.26, 5.10), (.18, 5.0))], [.03, .03, .025, .02, .012], 5, 'bronze', None, 1)
    fin(f, .7)
    f = Forme('lanterne_murale', 2); f.tour([(.16, 0), (.18, .04), (.06, .07)], T(0, 0, .3, PI / 2), 'bronze', 12, 2); f.tube([(0, 0, .3), (0, -.30, .42), (0, -.52, .34), (0, -.55, .20)], [.035, .03, .028, .022], 6, 'bronze', None, 1); f.tube([(0, 0, .12), (0, -.18, .20), (0, -.34, .39)], .02, 5, 'bronze', None, 1); lampion(f, T(0, -.55, -.78), .78); fin(f, .6, None)
    f = Forme('lustre', 3); f.tube([(0, 0, 0), (0, 0, -.62)], .022, 5, 'bronze', None, 1)
    for i in range(3): a = TAU * i / 3; f.tube([(0, 0, -.55), (C(a) * .72, S(a) * .72, -1.12)], .014, 4, 'bronze', None, 1); lampion(f, T(C(a) * .72, S(a) * .72, -1.62), .42, 6)
    anneau(f, .72, -1.13, .03, None, 'bronze', 24); lampion(f, T(0, 0, -1.72), .85); fin(f, .5, None)
    f = Forme('table', 4); W, D, H = 1.15, .62, 1.0; planches(f, 1.28, 2.30, .10, 4, T(-1.15, 0, H - .05, 0, PI / 2) @ T(0, 0, 0, 0, 0, PI / 2), 'bois')
    for x in (-1, 1): f.tour([(.07, 0), (.10, .08), (.06, .2), (.11, .42), (.07, .62), (.09, .9)], T(x * .85, -.38, 0), 'bois_sombre', 8, 2); f.tour([(.07, 0), (.10, .08), (.06, .2), (.11, .42), (.07, .62), (.09, .9)], T(x * .85, .38, 0), 'bois_sombre', 8, 2)
    f.boite(1.7, .08, .10, T(0, 0, .25), 'bois_sombre', .02); f.boite(.52, 1.34, .02, T(-.1, 0, H + .012), 'rouge', .005)
    f.tour([(0, .02), (.24, .03), (.30, .10), (.27, .10), (.22, .06), (0, .05)], T(-.1, 0, H + .01), 'bronze', 14, 2); [f.boule(.075, T(-.1 + C(a) * .11, S(a) * .11, H + .13), m, 1) for a, m in ((0, 'fruit_orange'), (2, 'fruit_rouge'), (4, 'fruit_vert'))]; f.boule(.07, T(-.1, 0, H + .20), 'fruit_orange', 1)
    f.tour([(.06, 0), (.12, .05), (.13, .16), (.06, .28), (.05, .34), (.08, .38)], T(.62, .22, H), 'terre', 12, 2); f.tour([(.04, 0), (.05, .10), (.045, .10)], T(.55, -.2, H), 'or', 8, 2); f.boule(1, T(-.72, -.12, H + .06, 0, 0, .4, (.20, .11, .07)), 'pain', 2); f.tour([(0, 0), (.14, .0), (.17, .03)], T(.25, -.33, H), 'terre_peinte', 12, 2); fin(f)
    f = Forme('tabouret', 5); f.tour([(0, .46), (.28, .46), (.30, .50), (.27, .56), (0, .58)], None, 'rouge', 12, 2); f.tour([(.30, .40), (.31, .46), (.26, .46)], None, 'bois', 12, 2); [f.tube([(C(a) * .20, S(a) * .20, .42), (C(a) * .27, S(a) * .27, 0)], [.04, .03], 5, 'bois_sombre', None, 1) for a in [TAU * i / 4 + .4 for i in range(4)]]; fin(f)
    f = Forme('lit', 6); f.boite(2.7, 1.55, .20, T(0, 0, .42), 'bois', .03); [f.tour([(.08, 0), (.10, .1), (.07, .25), (.10, .5), (.10, h), (.05, h + .1), (0, h + .16)], T(x * 1.28, y * .70, 0), 'bois_sombre', 8, 2) for x, h in ((-1, .75), (1, 1.25)) for y in (-1, 1)]; f.boite(.08, 1.4, .65, T(1.28, 0, .80), 'bois', .03); f.boite(.05, .8, .3, T(1.22, 0, .92), 'or', .02)
    o = f.boite(2.5, 1.42, .28, T(0, 0, .66), 'creme', .10, 3); [f.boite(.50, .62, .20, T(.92, y * .34, .86, 0, .15, .1 * y), 'creme', .09, 3) for y in (-1, 1)]; f.boite(1.65, 1.56, .12, T(-.42, 0, .80), 'teint', .05, 2); [f.boite(1.67, .10, .125, T(-.42, y, .805), 'creme', .03) for y in (-.45, 0, .45)]; f.boite(.22, 1.58, .15, T(.34, 0, .82), 'creme', .06, 2); fin(f)
    f = Forme('etagere', 7); [f.boite(.10, .46, 2.3, T(s * .95, 0, 1.15), 'bois_sombre', .02) for s in (-1, 1)]; [f.boite(1.9, .44, .07, T(0, 0, z), 'bois', .02) for z in (.12, .82, 1.50, 2.22)]; f.boite(1.86, .05, 2.2, T(0, .21, 1.15), 'bois', .01); r = f.r
    for z in (.16, .86, 1.54):
        x = -.78
        while x < .75:
            k = r.random(); w = r.uniform(.10, .17); M = T(x, r.uniform(-.05, .05), z)
            if k < .35: f.tour([(w * .5, 0), (w, w * .8), (w * .9, w * 1.6), (w * .45, w * 2.2), (w * .6, w * 2.6)], M, r.choice(('terre', 'terre_peinte', 'bronze')), 10, 2)
            elif k < .7: [f.tube([(x + (i - 1) * .07, -.16, z + .05 + (.09 if i == 1 else 0)), (x + (i - 1) * .07, .12, z + .05 + (.09 if i == 1 else 0))], .045, 7, 'parchemin', None, 1) for i in range(3)]
            else: [f.boite(.055, .26, r.uniform(.26, .34), T(x + (i - 1.5) * .06, 0, z + .16), r.choice(('cuir', 'rouge', 'bleu')), .01) for i in range(4)]
            x += .34
    fin(f)
    f = Forme('coffre', 8)
    def bac(f, ouvert):
        f.boite(1.2, .78, .50, T(0, 0, .27), 'bois_sombre', .03); [f.boite(.10, .82, .54, T(x, 0, .27), 'bronze', .015) for x in (-.52, 0, .52)]; M = T(0, .39, .52, -1.75 if ouvert else 0) @ T(0, -.39, 0); f.tour([(.39, -.6), (.39, .6)], M @ T(0, 0, 0, 0, PI / 2) @ T(0, 0, 0, 0, 0, PI / 2), 'bois_sombre', 10, 2, a0=0, a1=PI)
        for x in (-.52, 0, .52): f.tour([(.42, -.05), (.42, .05)], M @ T(x, 0, 0, 0, PI / 2) @ T(0, 0, 0, 0, 0, PI / 2), 'bronze', 10, 2, a0=0, a1=PI)
        f.boite(.18, .06, .22, T(0, -.42, .46), 'or', .02)
        if ouvert:
            r = f.r; f.tour([(.55, .50), (.40, .60), (.18, .70), (0, .72)], T(0, 0, 0, 0, 0, 0, (1, .62, 1)), 'or', 12, 1)
            for i in range(46): a, q = r.uniform(0, TAU), r.random() ** .5; z = .54 + .17 * (1 - q); f.tour([(.055, 0), (.055, .014), (0, .016)], T(C(a) * q * .5, S(a) * q * .30, z, r.uniform(-.7, .7), r.uniform(-.7, .7)), 'or', 7, 1)
            f.tour([(0, -.08), (.05, .02), (0, .1)], T(.2, -.1, .78, .5), 'lueur_cyan', 6); f.tour([(0, -.06), (.04, .02), (0, .08)], T(-.25, .05, .74, -.4, .5), 'lueur_rouge', 6)
    bac(f, 0); fin(f); f = Forme('coffre_ouvert', 9); bac(f, 1); fin(f)
    f = Forme('trone', 10); f.boite(1.9, 1.8, .18, T(0, 0, .09), 'or', .03); f.boite(1.6, 1.45, .80, T(0, .05, .58), 'bleu_pierre', .04); f.boite(1.66, 1.5, .10, T(0, .05, 1.02), 'or', .03); f.boite(1.3, 1.15, .20, T(0, -.02, 1.14), 'rouge', .08, 3)
    p = [(-.82, 0), (.82, 0), (.86, 1.9), (.70, 2.45), (.36, 2.75), (0, 2.85), (-.36, 2.75), (-.70, 2.45), (-.86, 1.9)]; f.prisme(p, .20, T(0, .78, 1.0), 'or', .05); f.prisme([(x * .78, z * .86 + .12) for x, z in p], .06, T(0, .665, 1.0), 'bleu_pierre', .02); f.tour([(.30, 0), (.34, .05), (.28, .10), (0, .15)], T(0, .64, 3.05, PI / 2), 'or', 20, 2); f.tour([(.16, .1), (.10, .18), (0, .22)], T(0, .64, 3.05, PI / 2), 'lueur_cyan', 14)
    for i in range(-3, 4): f.boite(.06, .06, .8, T(i * .17, .635, 2.10, 0, i * .10), 'or', .01)
    for s in (-1, 1):
        f.boite(.22, 1.35, .16, T(s * .80, -.02, 1.62), 'or', .05, 2); f.tube([(s * .80, -.62, 1.62), (s * .80, -.74, 1.40), (s * .80, -.70, 1.0), (s * .80, -.76, .55), (s * .80, -.72, .18)], [.11, .12, .09, .08, .09], 8, 'or', None, 1); f.boule(1, T(s * .80, -.74, 1.74, 0, 0, 0, (.17, .19, .18)), 'or', 2); f.boule(1, T(s * .80, -.92, 1.69, 0, 0, 0, (.09, .09, .08)), 'or', 1); [f.boule(.05, T(s * .80 + e * .12, -.68, 1.90), 'or', 1) for e in (-1, 1)]
        f.boite(.20, .34, .12, T(s * .80, -.80, .10), 'or', .04, 2); f.tour([(.12, 0), (.15, .1), (.08, .25), (.13, .4), (0, .55)], T(s * .84, .78, 2.90), 'or', 10, 2)
    fin(f)
    f = Forme('brasero', 11); [f.tube([(C(a) * .12, S(a) * .12, .80), (C(a) * .30, S(a) * .30, .45), (C(a) * .24, S(a) * .24, .15), (C(a) * .40, S(a) * .40, 0)], [.045, .04, .035, .05], 6, 'bronze', None, 1) for a in [TAU * i / 3 for i in range(3)]]; f.tour([(.05, .70), (.20, .76), (.42, .95), (.50, 1.14), (.54, 1.18), (.48, 1.18), (.40, 1.04)], None, 'bronze', 18, 2, 9, .03); f.tour([(.44, 1.10), (.30, 1.16), (0, 1.2)], None, 'braise', 10, 2); r = f.r
    for i in range(9): a = r.uniform(0, TAU); q = r.uniform(.05, .30); f.boite(.12, .10, .09, T(C(a) * q, S(a) * q, 1.18, r.random(), r.random(), r.random()), 'braise', .02)
    fin(f)
    f = Forme('jardiniere', 12); f.prisme([(-1.18, 0), (1.18, 0), (1.30, .80), (-1.30, .80)], 2.5, None, 'pierre', .06); f.boite(2.74, 2.74, .24, T(0, 0, .90), 'pierre_noire', .05); f.boite(2.1, 2.1, .06, T(0, 0, 1.01), 'terreau', .02)
    for q in range(4):
        R = T(0, 0, 0, 0, 0, q * PI / 2)
        for i in range(-2, 3): f.boite(.20, .06, .20, R @ T(i * .44, -1.27, .45, 0, PI / 4), 'or' if i % 2 else 'terre_peinte', .02)
    fin(f)
    def fontaine(nom, R, h, pil, haut, sup):
        f = Forme(nom, 13); f.tour([(R * .80, .06), (R * .80, h * .8), (R * .82, h - .05), (R * .86, h), (R * .97, h), (R, h - .06), (R * .99, h - .20), (R * .93, h - .26), (R * .92, .32), (R * .98, .24), (R * 1.0, .0)][::-1], None, 'pierre', 32, 5); f.tour([(R * .81, .12), (R * .6, .12), (R * .42, .12), (R * .25, .12), (0, .12)], None, 'mosaique', 32, 3)
        n = round(R * 5)
        for i in range(n): a = TAU * i / n; f.boite(.30, .06, .30, T(C(a) * R * .925, S(a) * R * .925, h * .52, 0, 0, a + PI / 2) @ T(0, 0, 0, 0, PI / 4), 'or' if i % 2 else 'terre_peinte', .02)
        if pil:
            f.tour([(pil * 1.6, .1), (pil * 1.65, .5), (pil * 1.2, .7), (pil * .85, .9), (pil * .72, haut * .6), (pil * .80, haut * .72)], None, 'pierre', 16, 4, 8, .04); lotus(f, T(0, 0, haut * .70), pil * .82, haut * .22); f.tour([(pil * .6, haut * .88), (sup * .55, haut * .93), (sup * .92, haut * 1.02), (sup, haut * 1.09), (sup * .95, haut * 1.10), (sup * .86, haut * 1.04), (0, haut * .97)], None, 'pierre', 28, 4)
            f.tour([(.20, haut * .97), (.13, haut * 1.05), (.22, haut * 1.15), (.10, haut * 1.2)], None, 'or', 12, 2); f.tour([(0, haut * 1.17), (.26, haut * 1.17 + .26), (.20, haut * 1.17 + .55), (0, haut * 1.17 + .95)], None, 'cristal', 6)
        fin(f)
    fontaine('fontaine', 4.35, 1.16, .80, 4.05, 1.75); fontaine('fontaine_petite', 2.9, 1.06, .55, 3.0, 1.15); fontaine('bassin_rond', 2.5, 1.0, .40, 1.9, .75)
    f = Forme('tonneau', 14); f.tour([(0, .02), (.76, .02), (.82, 0), (.90, .5), (.93, .95), (.90, 1.4), (.82, 1.9), (.76, 1.88), (.74, 1.80), (0, 1.80)], None, 'bois', 16, 2); [anneau(f, r, z, .05, None, 'fer', 16) for r, z in ((.86, .22), (.915, .62), (.915, 1.28), (.86, 1.68))]; fin(f)
    f = Forme('banc', 15); [f.boite(3.2, .28, .12, T(0, -.34 + i * .32, .82), 'bois', .03) for i in range(3)]; [f.prisme([(-.48, 0), (-.30, 0), (-.22, .55), (.22, .55), (.30, 0), (.48, 0), (.42, .76), (-.42, .76)], .22, T(x, 0, 0, 0, 0, PI / 2), 'pierre', .03) for x in (-1.25, 1.25)]; [f.boite(3.1, .08, .20, T(0, .47, z, -.12), 'bois', .03) for z in (1.15, 1.42)]; [f.boite(.12, .10, .9, T(x, .47, 1.15, -.12), 'bois_sombre', .02) for x in (-1.25, 1.25)]; fin(f)
    f = Forme('borne', 16); f.tour([(.44, 0), (.44, .18), (.36, .28), (.33, .4), (.25, 1.9), (.30, 2.0), (.34, 2.15), (.22, 2.28), (0, 2.3)], None, 'pierre_noire', 8, 3); [f.boite(.10, .05, .22, T(C(a) * .305, S(a) * .305, z, 0, 0, a + PI / 2), 'lueur_cyan', .01) for i, a in enumerate([TAU * k / 4 + PI / 8 for k in range(4)]) for z in (.8, 1.2, 1.6)]; f.tour([(0, 2.28), (.20, 2.55), (.16, 2.85), (0, 3.2)], None, 'cristal', 6); [f.tube([(C(a) * .20, S(a) * .20, 2.2), (C(a) * .30, S(a) * .30, 2.5), (C(a) * .20, S(a) * .20, 2.85)], [.04, .035, .01], 5, 'or', None, 1) for a in [TAU * i / 3 for i in range(3)]]; fin(f, .8)
    f = Forme('four', 17); f.prisme([(-1.7, 0), (1.7, 0), (1.55, 2.2), (.95, 3.2), (-.95, 3.2), (-1.55, 2.2)], 2.5, None, 'pierre_noire', .08); f.prisme([(-.85, .5), (.85, .5), (.85, 1.3), (.6, 1.8), (0, 2.02), (-.6, 1.8), (-.85, 1.3)], .4, T(0, -1.16, 0), 'braise', 0)
    for i in range(9): a = PI * i / 8; f.boite(.40, .5, .34, T(C(a) * 1.02, -1.26, 1.22 + S(a) * .92, 0, PI / 2 - a), 'pierre', .04)
    [f.boite(.38, .5, .72, T(s * 1.04, -1.26, .84), 'pierre', .04) for s in (-1, 1)]; f.boite(2.6, .8, .22, T(0, -1.35, .42), 'pierre', .04); f.tour([(.80, 3.1), (.66, 3.6), (.58, 9.2), (.70, 9.3), (.70, 9.6), (.5, 9.6)], None, 'pierre_noire', 12, 4); [f.boite(.22, .2, .16, T(f.r.uniform(-.6, .6), -1.35, .60, f.r.random(), 0, f.r.random()), 'braise', .03) for _ in range(10)]; fin(f)
    f = Forme('enclume', 18); f.tour([(.42, 0), (.46, .1), (.40, .5), (.42, .62), (0, .62)], None, 'bois_sombre', 10, 2); f.prisme([(-.34, 0), (.34, 0), (.22, .14), (.16, .30), (.42, .46), (.42, .66), (-.42, .66), (-.95, .60), (-.42, .44), (-.16, .30), (-.22, .14)], .44, T(0, 0, .62), 'fer', .03); f.tube([(.1, -.5, 1.32), (.15, .35, 1.32)], .035, 6, 'bois', None, 1); f.boite(.18, .30, .18, T(.09, -.45, 1.38), 'fer', .03); fin(f)
    f = Forme('ratelier', 19); [f.boite(.14, .40, 1.5, T(x, 0, .75), 'bois_sombre', .02) for x in (-1.75, 1.75)]; [f.boite(3.6, .16, .14, T(0, y, z), 'bois', .02) for y, z in ((0, 1.4), (0, .35))]
    for i in range(6):
        x = -1.4 + i * .56; f.tube([(x, -.22, .05), (x, .02, 1.4), (x, .25, 2.9)], .035, 6, 'bois', None, 1); M = T(x, .25, 2.9, -.10)
        if i % 3 == 2: f.prisme([(-.03, 0), (.03, 0), (.30, .2), (.34, .5), (.05, .55), (-.03, .5)], .05, M, 'fer', .01)
        else: f.prisme([(-.03, 0), (.03, 0), (.11, .22), (0, .72), (-.11, .22)], .06, M, 'fer', .02); f.tour([(.05, -.08), (.07, 0), (.05, .08)], M, 'or', 8, 2)
    fin(f)
def marche():
    r = random.Random(5)
    def panneau(f, w=1.15, d=.86, z=0): f.boite(w, d, .05, T(0, 0, z + .03), 'bois_sombre', .01); [f.boite(w, .05, .16, T(0, s * d / 2, z + .09), 'bois', .01) for s in (-1, 1)]; [f.boite(.05, d, .16, T(s * w / 2, 0, z + .09), 'bois', .01) for s in (-1, 1)]
    def tas(f, mats, ray, w=.95, d=.66, couches=3):
        for c in range(couches):
            nx, ny = max(1, int((w - c * ray * 2) / (ray * 2))), max(1, int((d - c * ray * 2) / (ray * 2)))
            for i in range(nx):
                for j in range(ny): f.boule(ray * r.uniform(.9, 1.05), T((i - (nx - 1) / 2) * ray * 2, (j - (ny - 1) / 2) * ray * 2, .08 + ray + c * ray * 1.45, r.random(), r.random(), 0, (1, 1, .92)), r.choice(mats), 1)
    f = Forme('m_dattes', 1); panneau(f)
    for i in range(90): f.boule(1, T(r.uniform(-.46, .46), r.uniform(-.32, .32), .12 + .20 * r.random() * (1 - abs(i / 90 - .5)), r.uniform(-.5, .5), r.uniform(-.5, .5), r.uniform(0, 6), (.075, .042, .042)), 'dattes', 1)
    fin(f, .8, None); f = Forme('m_epices', 2)
    for (x, y), m in zip([(-.38, .2), (.02, .22), (.42, .18), (-.20, -.22), (.24, -.24)], ('epice_or', 'epice_rouge', 'epice_brune', 'epice_verte', 'epice_or')): M = T(x, y, 0); f.tour([(.10, 0), (.17, .06), (.21, .16), (.19, .16), (.12, .08)], M, 'terre_peinte' if x > 0 else 'terre', 12, 2); f.tour([(.19, .14), (.13, .24), (.05, .36), (0, .40)], M, m, 14, 2)
    fin(f, .8, None); f = Forme('m_etoffes', 3)
    for i, m in enumerate(('bleu', 'rouge', 'creme', 'bleu', 'toile', 'rouge')): z = .10 + (i // 3) * .19; x = (i % 3 - 1) * .24 + (i // 3) * .1; f.tube([(x, -.42, z), (x, .42, z)], .10, 10, m, None, 1.4); f.tube([(x, -.47, z), (x, .47, z)], .03, 6, 'bois', None, 1)
    f.boite(.36, .60, .16, T(.52, 0, .08), 'rouge', .04, 2); f.boite(.34, .58, .12, T(.52, 0, .23), 'creme', .04, 2); f.boite(.33, .57, .12, T(.52, 0, .36), 'bleu', .04, 2); fin(f, .8, None)
    f = Forme('m_poteries', 4)
    for x, y, k, m in ((-.4, .1, 1, 'terre'), (0, .2, 1.25, 'terre_peinte'), (.4, .05, .95, 'terre'), (-.15, -.25, .7, 'terre_peinte'), (.2, -.25, .6, 'bronze')): f.tour([(.08 * k, 0), (.18 * k, .10 * k), (.20 * k, .24 * k), (.09 * k, .42 * k), (.08 * k, .48 * k), (.13 * k, .54 * k), (.10 * k, .54 * k)], T(x, y, 0), m, 14, 2)
    fin(f, .8, None); f = Forme('m_bijoux', 5); f.boite(1.1, .8, .10, T(0, 0, .05, -.12), 'bleu', .03, 2)
    for i in range(4):
        for j in range(3): x, y = -.39 + i * .26, -.24 + j * .24; M = T(x, y, .13 + (y) * .12, -.12); (f.tour([(.07, 0), (.09, .02), (.07, .04)], M, 'or', 12, 1), f.tour([(0, .01), (.045, .04), (0, .10)], M, ('lueur_cyan', 'lueur_rouge', 'lueur_or')[(i + j) % 3], 6)) if (i + j) % 2 else f.tube([M @ Vector((C(a) * .09, S(a) * .09, .02)) for a in [TAU * k / 10 for k in range(11)]], .018, 5, 'or', None, 1, False)
    fin(f, .6, None); f = Forme('m_pains', 6); f.tour([(0, .02), (.50, .02), (.58, .14), (.54, .14), (.48, .06)], T(0, 0, 0, 0, 0, 0, (1, .75, 1)), 'corde', 18, .6)
    for i in range(13): a = i * 2.4; q = .10 * i ** .5; f.boule(1, T(C(a) * q * 1.2, S(a) * q * .9, .14 + .16 * (1 - i / 13), 0, 0, a, (.17, .12, .075)), 'pain', 2)
    fin(f, .8, None); f = Forme('m_herbes', 7); f.M = Matrix(); panneau(f)
    for i in range(6):
        x, y = -.38 + (i % 3) * .38, -.2 + (i // 3) * .4
        for k in range(26): f.feuille((x + r.uniform(-.06, .06), y - .16, .14), (r.uniform(-.45, .45), 1, r.uniform(.1, 1.1)), (0, 0, 1), r.uniform(.30, .46), .085, 'herbe' if i % 2 else 'buisson', 2, .2)
        f.tour([(.06, -.03), (.075, 0), (.06, .03)], T(x, y - .08, .15, PI / 2), 'corde', 8, 1)
    fin(f, .6, None); f = Forme('m_cuirs', 8)
    for i in range(4): f.boite(.80 - i * .06, .60, .06, T(-.12, 0, .03 + i * .06, 0, 0, r.uniform(-.1, .1)), 'cuir', .025, 2)
    f.boite(.34, .14, .30, T(.44, .1, .15), 'cuir', .06, 2); f.tube([(.30, .1, .28), (.44, .1, .56), (.58, .1, .28)], .018, 5, 'cuir', None, 1); [f.tube([(-.3 + .3 * k, -.18, .27), (-.12 + .3 * k, -.05, .30), (-.25 + .3 * k, .12, .27)], .025, 5, 'cuir', None, 1, True, .4) for k in range(2)]; fin(f, .8, None)
    f = Forme('m_fruits', 9); panneau(f); tas(f, ('fruit_orange', 'fruit_orange', 'fruit_rouge', 'fruit_vert'), .085); fin(f, .8, None)
    f = Forme('m_the', 10); f.tour([(0, .02), (.46, .02), (.50, .06), (.47, .06), (.44, .035)], None, 'bronze', 20, 2); f.tour([(.10, .04), (.18, .10), (.20, .20), (.13, .32), (.06, .38), (.09, .40), (.03, .46), (0, .52)], T(-.12, .08, 0), 'or', 14, 2); f.tube([(.04, .08, .18), (.18, .08, .24), (.24, .08, .38)], [.045, .03, .02], 6, 'or', None, 1); f.tube([(-.28, .08, .32), (-.42, .08, .28), (-.38, .08, .14), (-.30, .08, .12)], .018, 5, 'or', None, 1); [f.tour([(.04, .03), (.05, .16), (.043, .16), (.036, .05)], T(x, y, 0), 'fruit_vert', 8, 1) for x, y in ((.25, -.18), (.08, -.26), (-.12, -.28), (.36, -.02))]; fin(f, .8, None)
    f = Forme('ombrelle', 11)                                                           # toile d'étal 5,4 x 3,1, posée à 0
    def t(u, v): x, y = (u * 2 - 1) * 2.75, (v * 2 - 1) * 1.62; return (x, y, .20 - .16 * abs(S(PI * u * 2)) * S(PI * v) - .10 * S(PI * u) + (v - .5) * .42)
    V = [[f.bm.verts.new(t(i / 20, j / 10)) for i in range(21)] for j in range(11)]
    for i in range(20): f._fin([f.bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i])) for j in range(10)], 'creme' if (i // 2) % 2 else 'teint')
    for j, y in ((0, -1), (10, 1)):
        W = [[f.bm.verts.new(V[j][i].co + Vector((0, y * .02 * k, -k * (.10 + .07 * abs(S(PI * i / 2)))))) for i in range(21)] for k in range(3)]
        for i in range(20): f._fin([f.bm.faces.new((W[k][i], W[k][i + 1], W[k + 1][i + 1], W[k + 1][i])[::y]) for k in range(2)], 'creme' if (i // 2) % 2 else 'teint')
    [f.tube([(-2.7, y, z), (2.7, y, z)], .06, 6, 'bois', None, 1) for y, z in ((-1.55, -.16), (1.55, .26))]; fin(f, .5, None)
    f = Forme('auvent_mur', 12)                                                         # auvent de porte : 1 de large (étiré), 2,3 de profondeur
    n = 12; V = [[f.bm.verts.new(((i / n * 2 - 1) * .5, .15 - j / 8 * 2.35, .42 - j / 8 * .78 - .10 * S(PI * j / 8) + .012 * S(i * 1.7) * j / 8)) for i in range(n + 1)] for j in range(9)]
    for i in range(n): f._fin([f.bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i])[::-1]) for j in range(8)], 'teint' if i % 2 else 'creme')
    W = [[f.bm.verts.new(V[8][i // 2].co.lerp(V[8][min(n, i // 2 + 1)].co, (i % 2) / 2) + Vector((0, -.02 * k, -k * (.10 + .09 * (i % 2))))) for i in range(2 * n + 1)] for k in range(3)]
    for i in range(2 * n): f._fin([f.bm.faces.new((W[k][i], W[k][i + 1], W[k + 1][i + 1], W[k + 1][i])[::-1]) for k in range(2)], 'teint' if (i // 2) % 2 else 'creme')
    f.tube([(-.51, -2.2, -.36), (.51, -2.2, -.36)], .05, 6, 'bois_sombre', None, 1); [f.tube([(s * .47, .1, -.9), (s * .47, -2.15, -.36)], [.035, .035], 6, 'bois_sombre', None, 1) for s in (-1, 1)]; fin(f, .5, None)
    f = Forme('pergola', 13); [f.boite(.10, 1.08, .06, T(-.48 + i * .12, 0, 0), 'bois', .008) for i in range(9)]; [f.boite(1.1, .05, .08, T(0, y, -.07), 'bois_sombre', .01) for y in (-.42, 0, .42)]; fin(f, .6, None, bois=.5, bois_sombre=.5)
    f = Forme('vigne', 14)                                                              # plante grimpante sur la pergola
    for i in range(5):
        x, y = r.uniform(-1.6, 1.6), r.uniform(-1.2, 1.2); p = [Vector((x, y, .1))]
        for k in range(6): p.append(p[-1] + Vector((r.uniform(-.4, .4), r.uniform(-.4, .4), r.uniform(-.05, .08)))); [f.feuille(p[-1], (r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.5, .5)), (0, 0, 1), .26, .20, 'herbe', 2, .3) for _ in range(7)]
        f.tube(p, .025, 5, 'bois', None, 1); q = p[r.randrange(2, 6)]; [f.boule(.05, T(q.x + r.uniform(-.09, .09), q.y + r.uniform(-.09, .09), q.z - .10 - k * .035), 'fruit_rouge', 1) for k in range(7)]
    fin(f, .5, None)
    f = Forme('cloture_poteau', 15); f.tour([(.17, 0), (.19, .1), (.16, .3), (.155, 1.75), (.18, 1.82), (.10, 1.98), (0, 2.02)], None, 'bois_sombre', 7, 2); [f.tour([(.16, -.05), (.20, 0), (.16, .05)], T(0, 0, z), 'corde', 7, 1) for z in (.62, 1.32)]; fin(f)
    f = Forme('cloture_lisse', 16); [f.tube([(-.52, .02, z), (-.2, -.02, z + .03), (.15, .03, z - .02), (.52, 0, z + .01)], [.085, .095, .08, .09], 6, 'bois', None, 1.2) for z in (.62, 1.32)]; fin(f)
    f = Forme('portail_enclos', 17); [f.boite(.26, .10, 1.55, T(-1.12 + i * .45, 0, .85), 'bois', .02) for i in range(6)]; [f.boite(2.6, .14, .18, T(0, 0, z), 'bois_sombre', .02) for z in (.45, 1.35)]; f.boite(2.5, .12, .16, T(0, 0, .9, 0, .36), 'bois_sombre', .02); [f.boite(.3, .20, .10, T(-1.15, 0, z), 'fer', .02) for z in (.45, 1.35)]; fin(f)
    f = Forme('foin', 18); f.tube([(-.75, 0, .92), (.75, 0, .92)], .92, 18, 'paille', None, 1.4); [f.tour([(.90, -.03), (.95, 0), (.90, .03)], T(x, 0, .92, 0, PI / 2), 'corde', 18, 1) for x in (-.4, .4)]
    for i in range(130): a = r.uniform(0, TAU); s = r.choice((-1, 1)); q = r.uniform(.2, .95); f.feuille((s * .74 if i % 2 else r.uniform(-.75, .75), C(a) * (q if i % 2 else .92), .92 + S(a) * (q if i % 2 else .92)), (s * (1 if i % 2 else .3), C(a), S(a)), (0, 0, 1), r.uniform(.12, .30), .025, 'paille', 1, .4)
    for i in range(60): a = r.uniform(0, TAU); q = r.uniform(.6, 1.7); f.feuille((C(a) * q, S(a) * q, .03), (r.uniform(-1, 1), r.uniform(-1, 1), .06), (0, 0, 1), .35, .025, 'paille', 1, 0)
    fin(f)
    f = Forme('abreuvoir', 19); f.prisme([(-1.7, 0), (1.7, 0), (1.62, .85), (1.36, .85), (1.30, .3), (-1.30, .3), (-1.36, .85), (-1.62, .85)], .82, None, 'pierre', .04); [f.boite(3.3, .22, .86, T(0, s * .52, .43), 'pierre', .05) for s in (-1, 1)]; fin(f)
    f = Forme('ombriere', 20); [f.tube([(x * 2.6, y * 1.8, 0), (x * 2.62, y * 1.8, 1.7), (x * 2.58, y * 1.82, 3.5)], [.17, .15, .13], 8, 'bois', None, 1.6) for x in (-1, 1) for y in (-1, 1)]; [f.tube([(-3.2, y, 3.42), (3.2, y, 3.42)], .10, 6, 'bois', None, 1.6) for y in (-1.8, 1.8)]
    for i in range(9): x = -3.1 + i * .775; f.tube([(x, -2.35, 3.46), (x, 0, 3.72), (x, 2.35, 3.46)], .05, 5, 'bois_sombre', None, 1.6)
    for c in range(4):
        for i in range(34):
            for s in (-1, 1): x = -3.2 + i * .194 + r.uniform(-.06, .06); y = s * (.05 + c * .55); z = 3.84 - abs(y) * .115 + c * .012; f.feuille((x, y, z), (r.uniform(-.12, .12), s, -.13), (0, 0, 1), r.uniform(.78, .98), .24, 'paille', 2, .06, .10)
    fin(f)
def galerie():
    f = Forme('pilier_galerie', 1); colonne(f, 6.05, .66); fin(f)
    f = Forme('arc_galerie', 2); R, H = 3.35, 2.65                                      # nervure de voûte pour un couloir de 8 x 6
    for s in (-1, 1): f.boite(.62, .9, .5, T(s * 3.64, 0, .25), 'pierre_noire', .05); f.boite(.50, .72, H - .5, T(s * 3.68, 0, .5 + (H - .5) / 2), 'pierre', .05); corniche(f, .52, .74, H - .28, .28, T(s * 3.66, 0, 0))
    n = 13
    for i in range(n): f.secteur(R, 3.92, PI * i / n + .006, PI * (i + 1) / n - .006, -.40, .40, 2, 'pierre' if i != n // 2 else 'or', T(0, 0, H, PI / 2) @ T(0, 0, 0, 0, 0, 0, (1, .985, 1)), .04, .012)
    fin(f)
    f = Forme('torche', 3); f.boite(.34, .08, .70, T(0, -.03, 0), 'bronze', .03); f.tube([(0, -.05, -.18), (0, -.30, -.05), (0, -.34, .25)], [.05, .045, .05], 7, 'bronze', None, 1); f.tour([(.05, .15), (.10, .22), (.20, .50), (.23, .60), (.18, .60), (.10, .42)], T(0, -.34, 0), 'bronze', 10, 2, 5, .06); f.tour([(.17, .55), (.08, .66), (0, .7)], T(0, -.34, 0), 'braise', 8, 2); fin(f, .7, None)
    f = Forme('sarcophage', 4); f.boite(3.4, 1.9, .22, T(0, 0, .11), 'pierre_noire', .05); f.boite(3.1, 1.6, 1.05, T(0, 0, .74), 'pierre', .05); corniche(f, 3.12, 1.62, 1.22, .26)
    for s in (-1, 1): [f.boite(.30, .06, .55, T(-1.2 + i * .48, s * .81, .74), 'terre_peinte' if i % 2 else 'or', .02) for i in range(6)]
    P0 = [(-1.42, .34), (-1.30, .52), (-1.0, .46), (-.78, .72), (-.4, .74), (.3, .60), (1.0, .44), (1.38, .42), (1.45, .30)]; f.prisme([(x, -w) for x, w in P0] + [(x, w) for x, w in P0[::-1]], .30, T(0, 0, 1.56, -PI / 2), 'or', .10, 2); f.boule(1, T(-1.08, 0, 1.76, 0, 0, 0, (.36, .33, .22)), 'or', 3); f.boule(1, T(-1.06, 0, 1.90, 0, 0, 0, (.24, .20, .13)), 'or', 2)
    [f.boite(.10, .92, .06, T(-.62 + i * .30, 0, 1.73 - i * .006), 'bleu_pierre' if i % 2 == 0 else 'or', .02) for i in range(7)]; [f.tube([(-.55, s * .50, 1.72), (-.25, s * .30, 1.84), (-.30, -s * .10, 1.88)], .08, 6, 'or', None, 1) for s in (-1, 1)]; f.tube([(-.30, -.12, 1.92), (-.75, -.16, 1.94), (-.86, -.05, 1.94)], .035, 5, 'bleu_pierre', None, 1); fin(f)
    f = Forme('grille', 5); [f.tube([(-2 + i * .5, 0, 0), (-2 + i * .5, 0, 4.35)], .06, 6, 'fer', None, 1) for i in range(9)]; [f.boite(4.4, .14, .12, T(0, 0, z), 'fer', .02) for z in (.35, 2.2, 4.0)]; [f.tour([(.07, -.05), (.10, 0), (.07, .05)], T(-2 + i * .5, 0, z), 'bronze', 6, 1) for i in range(9) for z in (1.3, 3.1)]; f.boite(.36, .24, .44, T(0, 0, 2.2), 'bronze', .04); f.boite(5.0, .6, .42, T(0, 0, 4.55), 'pierre_noire', .04); fin(f, .7)
    f = Forme('cristaux', 6); r = f.r
    for i in range(9): a = r.uniform(0, TAU); q = 0 if i == 0 else r.uniform(.22, .62); h = 1.9 if i == 0 else r.uniform(.5, 1.25) * (1.1 - q * .6); w = h * .17; f.tour([(0, -.1), (w * .8, 0), (w, h * .25), (w * .85, h * .72), (0, h)], T(C(a) * q, S(a) * q, 0, -S(a) * q * .8, C(a) * q * .8, a), 'cristal', 6, 2)
    [f.boite(r.uniform(.2, .4), r.uniform(.2, .4), .24, T(C(a) * .55, S(a) * .55, .05, r.random(), r.random(), a), 'pierre_noire', .06) for a in [TAU * i / 7 for i in range(7)]]; fin(f, .6, None, 20)
    f = Forme('bas_relief', 7); f.boite(3.4, .16, 3.0, T(0, .02, 1.5), 'pierre', .04); f.boite(3.1, .04, 2.7, T(0, -.075, 1.5), 'pierre_noire', .02); [f.boite(3.4, .24, .14, T(0, -.02, z), 'or', .02) for z in (.07, 2.93)]; disque_aile(f, T(0, -.11, 2.55), .72)
    for i, x in enumerate((-1.05, 0, 1.05)):                                          # trois Veilleurs de profil
        M = T(x, -.10, .28); m = 'pierre'; f.prisme([(-.16, .62), (.20, .62), (.13, 1.18), (.26, 1.36), (-.24, 1.36), (-.10, 1.18)], .10, M, m, .02); f.prisme([(-.14, .66), (-.02, .66), (-.10, 0), (-.30, 0)], .09, M, m, .02); f.prisme([(.02, .66), (.16, .66), (.34, .0), (.14, 0)], .09, M, m, .02); f.prisme([(-.20, .70), (.24, .70), (.28, .36), (-.24, .42)], .12, M, 'or' if i == 1 else 'terre_peinte', .02)
        f.tour([(.12, -.04), (.13, .02), (.10, .06), (0, .08)], M @ T(.02, 0, 1.54, PI / 2), m, 12, 2); f.prisme([(.11, 1.58), (.19, 1.50), (.11, 1.48)], .08, M, m, .01); f.prisme([(-.16, 1.70), (.10, 1.66), (.06, 1.52), (-.08, 1.34), (-.20, 1.34)], .11, M, 'bleu_pierre' if i == 1 else 'or', .02); f.prisme([(.20, 1.32), (.46, 1.05), (.62, 1.20), (.58, 1.26), (.46, 1.16), (.22, 1.38)], .08, M, m, .015); f.boite(.05, .07, 1.7, M @ T(.62, 0, .85), 'or', .01)
    for i in range(14): f.boite(.10, .05, .10 + .06 * (i % 3), T(-1.42 + i * .218, -.11, 2.08), 'or' if i % 4 == 0 else 'pierre', .015)
    fin(f)
    f = Forme('autel', 8); f.boite(4.2, 3.0, .26, T(0, 0, .13), 'pierre_noire', .05); f.boite(3.7, 2.5, .62, T(0, 0, .55), 'pierre', .05); f.boite(4.0, 2.8, .24, T(0, 0, .98), 'pierre_noire', .05); [f.boite(.34, .06, .34, T(-1.4 + i * .7, s * 1.27, .55, 0, PI / 4), 'or' if i % 2 else 'terre_peinte', .02) for i in range(5) for s in (-1, 1)]; fin(f)
    f = Forme('puits', 9); R = 5.55; f.tour([(R * .80, .1), (R * .80, .95), (R * .84, 1.22), (R * .97, 1.25), (R, 1.15), (R * .96, .95), (R * .95, .35), (R, .2), (R, 0)][::-1], None, 'pierre', 40, 5); f.tour([(R * .81, .14), (R * .6, .14), (R * .42, .14), (R * .25, .14), (0, .14)], None, 'mosaique', 40, 3)
    for i in range(28): a = TAU * i / 28; f.boite(.34, .07, .34, T(C(a) * R * .957, S(a) * R * .957, .64, 0, 0, a + PI / 2) @ T(0, 0, 0, 0, PI / 4), 'or' if i % 2 else 'lueur_cyan', .02)
    f.tour([(1.4, .1), (1.4, .9), (1.15, 1.2), (.95, 1.5), (.80, 3.2)], None, 'pierre', 16, 4, 8, .04); lotus(f, T(0, 0, 3.0), .82, 1.4); f.tour([(0, 4.0), (.62, 4.75), (.50, 5.3), (0, 6.0)], None, 'cristal', 6); fin(f)
for g in GROUPES: vider(); globals()[g](); exporter(g)
