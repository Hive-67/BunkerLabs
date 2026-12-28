"""Le campement : auvent, tentes, caisses, jarres, feu, lanternes, étal, bannières. blender -b -P camp.py -- <sortie> camp"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils import *
def nappe(f, nx, ny, fn, mat, ech=5, trou=None):
    """Toile : fn(u, v) -> position ; mat(i, j) -> matière."""
    V = [[f.bm.verts.new(f.M @ Vector(fn(i / nx, j / ny))) for i in range(nx + 1)] for j in range(ny + 1)]; par = {}
    for j in range(ny):
        for i in range(nx):
            if trou and trou(i, j): continue
            x = f.bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i])); par.setdefault(mat(i, j) if callable(mat) else mat, []).append(x)
            L = (V[0][nx].co - V[0][0].co).length or 1; H = (V[ny][0].co - V[0][0].co).length or 1
            for l, (a, b) in zip(x.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[f.uv].uv = (a / nx * L / ech, b / ny * H / ech)
    for m, l in par.items(): f._fin(l, m, 1)
    return V
def courbe(p, k=4):
    p = [Vector(x) for x in p]; q = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]; o = []
    for i in range(1, len(q) - 2):
        for j in range(k): t = j / k; a, b, c, d = q[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [p[-1]]
def corde(f, a, b, mou=.12, r=.028, n=6):
    a, b = Vector(a), Vector(b); f.tube([a.lerp(b, i / n) - Vector((0, 0, mou * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, 4, 'corde', None, .4)
def piquet(f, x, y, ang=0): f.boite(.09, .09, .75, T(x, y, .16, .3 * math.sin(ang), .3 * math.cos(ang)), 'bois_sombre', .015)
def mat_bois(f, x, y, h, r=.13, dx=0, dy=0):
    f.tube([(x, y, -.4), (x + dx * .5 + .02, y + dy * .5, h * .5), (x + dx, y + dy, h)], [r * 1.12, r, r * .86], 9, 'bois', None, 1.6); f.tour([(0, .42), (.07, .34), (.05, .24), (.15, .16), (.17, .06), (.10, -.02), (.13, -.06)][::-1], T(x + dx, y + dy, h), 'or', 12)
    for z in (h - .30, h - .22, h - .14): f.tour([(r * .95, -.035), (r * 1.18, 0), (r * .95, .035)], T(x + dx * .97, y + dy * .97, z), 'corde', 10)
def amphore(nom, prof, anses, g, bandes=()):
    f = Forme(nom, g); f.tour(prof, None, 'terre', 20, 2.2)
    for r, z in bandes: f.tour([(r - .02, z - .05), (r + .012, z - .035), (r + .012, z + .035), (r - .02, z + .05)], None, 'terre_peinte', 20)
    for a, (r0, z0, r1, z1) in anses:
        c, s = math.cos(a), math.sin(a); f.tube(courbe([(c * r0, s * r0, z0), (c * (r0 + .17), s * (r0 + .17), z0 + .02), (c * (max(r0, r1) + .19), s * (max(r0, r1) + .19), (z0 + z1) / 2 + .06), (c * r1, s * r1, z1)]), .042, 7, 'terre')
    f.objet(ao=1, sol=0)
def camp():
    # grand auvent : 13 x 9,36, toit à 5,2 (surface marchable à +0,12)
    f = Forme('auvent', 1); W, D, H = 6.5, 4.68, 5.2
    def toit(u, v): x, y = (u * 2 - 1) * W * 1.05, (v * 2 - 1) * D * 1.05; s = abs(math.sin(PI * u * 2)) * .10 + math.sin(PI * v) * .10; return (x, y, H + .16 - s * .9 + .02 * math.sin(u * 60))
    nappe(f, 52, 26, toit, lambda i, j: 'rouge' if (i // 4) % 3 == 1 else 'creme')
    for s in (-1, 1):                                                    # lambrequins festonnés à franges dorées
        nappe(f, 52, 4, lambda u, v: ((u * 2 - 1) * W * 1.05, s * D * 1.05 + s * .05 * math.sin(u * 40) * v, H + .16 - .09 * abs(math.sin(PI * u * 2)) - v * (.34 + .30 * abs(math.sin(PI * u * 13)))), lambda i, j: 'or' if j == 3 else ('rouge' if (i // 4) % 3 == 1 else 'creme'))
        nappe(f, 36, 4, lambda u, v: (s * W * 1.05 + s * .05 * math.sin(u * 30) * v, (u * 2 - 1) * D * 1.05, H + .16 - .09 * math.sin(PI * u) - v * (.34 + .30 * abs(math.sin(PI * u * 9)))), lambda i, j: 'or' if j == 3 else 'rouge')
        f.tube([(-W, s * 4.16, H - .10), (W, s * 4.16, H - .10)], .10, 8, 'bois', None, 1.6); f.tube([(s * 5.98, -D, H - .22), (s * 5.98, D, H - .22)], .09, 8, 'bois', None, 1.6)
        for t in (-1, 1): mat_bois(f, s * 5.98, t * 4.16, H + .05); corde(f, (s * 6.0, t * 4.2, H), (s * 8.6, t * 6.5, .3), .2); piquet(f, s * 8.7, t * 6.6); corde(f, (s * 5.98, t * 4.16, 3.9), (s * 5.0, t * 4.16, H - .1), 0, .045, 1)
    f.tube([(0, -D, H - .22), (0, D, H - .22)], .09, 8, 'bois', None, 1.6)
    for s in (-1, 1): nappe(f, 10, 18, lambda u, v: (s * 5.9 - s * u * (1.5 + .5 * v ** 2) * (1 - .62 * math.sin(PI * min(1, v * 1.3)) ** 2), 4.2 + .16 * math.sin(u * 19) * (.4 + v), H - .15 - v * 4.7), 'creme')   # rideaux noués
    f.objet(ao=1, sol=0)
    # tente fermée : base 8, hauteur 4,6
    f = Forme('tente', 2); a = 4.05; nt, nh = 72, 16
    def peau(u, v, e=0):
        th = u * TAU - PI / 2; c, s = math.cos(th), math.sin(th); k = 1 / max(abs(c), abs(s)); k = 1 + (min(k, 1.32) - 1) * (1 - v) ** .5; r = (a - .02) * ((1 - v) ** 1.28 * .955 + .045) * k; r *= 1 - .035 * (1 - abs(math.cos(2 * th))) * math.sin(PI * v); r += (.055 * math.sin(th * 24) + .03 * math.sin(th * 13 + 2)) * (1 - v) ** .7 + e; return (r * c, r * s, 4.35 * v + .015)
    porte = lambda i, j: j < 9 and (i < 5 - j * .42 or i > nt - 6 + j * .42)
    nappe(f, nt, nh, peau, lambda i, j: 'rouge' if j in (2, 10) else ('creme' if j in (1, 3, 9) else 'toile_sombre'), 5, porte)
    nappe(f, nt, nh, lambda u, v: peau(u, v, -.05), 'noir', 5, porte)
    for s in (-1, 1):
        f.tube([(s * 1.62, -a * .99, .02), (s * 1.30, -a * .80, .85), (s * .72, -a * .50, 1.75), (s * .12, -a * .335, 2.52)], [.26, .20, .15, .06], 9, 'toile_sombre', None, 2.5)                       # pans roulés
        f.tour([(.23, -.05), (.26, 0), (.23, .05)], T(s * 1.40, -a * .855, .62, .5, s * -.35), 'corde', 10)
    f.tube([(0, 0, 0), (0, 0, 5.0)], [.12, .09], 8, 'bois', None, 1.6); f.tour([(.30, 4.18), (.36, 4.26), (.20, 4.44), (.11, 4.60)], None, 'cuir', 14); f.tour([(.09, 4.98), (.13, 5.06), (.05, 5.16), (.09, 5.24), (0, 5.42)], None, 'or', 10)
    nappe(f, 10, 3, lambda u, v: (.08 + u * 1.15, .10 * math.sin(u * 7) * u, 4.93 - v * .34 * (1 - u) - .17 * u), 'rouge')
    for i in range(8): t = i * TAU / 8 + PI / 8; k = 1 / max(abs(math.cos(t)), abs(math.sin(t))); corde(f, (math.cos(t) * a * .66 * min(k, 1.25), math.sin(t) * a * .66 * min(k, 1.25), 1.35), (math.cos(t) * a * 1.42, math.sin(t) * a * 1.42, .2), .08); piquet(f, math.cos(t) * a * 1.44, math.sin(t) * a * 1.44, t)
    f.boite(2.1, 2.6, .05, T(0, -3.6, .04, 0, 0, .04), 'rouge', .02); f.objet(ao=1, sol=0)
    # caisses 1 x 1 x 1
    for k in range(2):
        f = Forme(f'caisse_{k}', 3 + k); f.boite(.90, .90, .92, None, 'bois_sombre', 0)
        for (rz, rx) in ((0, 0), (PI / 2, 0), (PI, 0), (-PI / 2, 0)):
            M = T(0, 0, 0, 0, 0, rz)
            for i in range(4): f.boite(.96, .05, .225, M @ T(0, -.465, -.36 + i * .24, 0, f.r.uniform(-.012, .012)), 'bois', .012)
            for x in (-.43, .43): f.boite(.12, .05, 1.0, M @ T(x, -.488, 0), 'bois_sombre', .012)
            if k == 0: f.boite(1.06, .045, .11, M @ T(0, -.484, 0, 0, .78), 'bois_sombre', .012)
            else: f.boite(1.0, .03, .07, M @ T(0, -.497, .30), 'fer', .008); f.boite(1.0, .03, .07, M @ T(0, -.497, -.30), 'fer', .008)
        for i in range(4): f.boite(1.0, .235, .05, T(0, -.375 + i * .25, .485, f.r.uniform(-.01, .01)), 'bois', .012)
        for x in (-.36, .36): f.boite(.12, 1.0, .04, T(x, 0, .52), 'bois_sombre', .012)
        for x in (-.47, .47):
            for y in (-.47, .47):
                for z in (-.43, .43): f.boite(.13, .13, .13, T(x, y, z), 'fer', .02)
        f.objet(ao=.4, sol=-.5, ech=2.5)
    amphore('jarre_0', [(0, 0), (.16, .01), (.18, .06), (.34, .34), (.46, .72), (.47, .95), (.36, 1.20), (.19, 1.34), (.155, 1.46), (.17, 1.55), (.23, 1.60), (.22, 1.64), (.15, 1.60), (.11, 1.40)], [(s, (.17, 1.50, .36, 1.18)) for s in (0, PI)], 10, ((.475, .85), (.43, .60)))
    amphore('jarre_1', [(0, 0), (.24, .01), (.27, .06), (.46, .30), (.55, .58), (.52, .86), (.38, 1.04), (.27, 1.10), (.29, 1.17), (.35, 1.20), (.33, 1.24), (.24, 1.19), (.20, 1.05)], [], 11, ((.555, .62), (.50, .90)))
    amphore('jarre_2', [(0, 0), (.09, .0), (.12, .05), (.24, .40), (.31, .90), (.29, 1.25), (.13, 1.50), (.10, 1.78), (.15, 1.88), (.14, 1.92), (.07, 1.86)], [(s, (.11, 1.76, .28, 1.24)) for s in (0, PI)], 12, ((.315, .98), (.30, 1.10), (.27, .55)))
    f = Forme('sac', 13); f.tour([(0, 0), (.40, .0), (.52, .10), (.55, .34), (.47, .62), (.28, .80), (.16, .86), (.24, .98), (.30, 1.06), (.20, 1.02), (.10, .9)], None, 'toile', 30, 2.5, 7, .02); f.tour([(.15, .83), (.21, .86), (.15, .89)], None, 'corde', 12); f.deformer(lambda p: p + Vector((noise.noise(p * 2), noise.noise(p * 2 + Vector((5, 0, 0))), 0)) * .12 * (p.z > .02)); f.objet(ao=1, sol=0)
    f = Forme('panier', 14); r = f.r
    for i in range(9): z = i * .062; q = .34 + .13 * math.sin(i / 8 * 1.7); f.tour([(q - .05, z), (q + .012, z + .012), (q + .02, z + .035), (q, z + .062), (q - .05, z + .062)], None, 'corde', 22, .8)
    f.tour([(0, .02), (.33, .02)], None, 'corde', 16)
    for i in range(70): a_ = i * 2.39996; q = .38 * math.sqrt(i / 70); f.boule(1, T(math.cos(a_) * q, math.sin(a_) * q, .50 + .12 * (1 - (q / .4) ** 2), r.random() * 3, r.random() * 3, 0, (.055, .055, .08)), 'dattes', 1)
    f.objet(ao=1, sol=0)
    f = Forme('coussin', 15); f.boite(1.0, 1.0, .34, None, 'rouge', .13, 3); f.couper(.22); f.deformer(lambda p: Vector((p.x * (1 - .10 * (1 - (2 * abs(p.y)) ** 2)), p.y * (1 - .10 * (1 - (2 * abs(p.x)) ** 2)), p.z * (1.15 - 1.5 * max(abs(p.x), abs(p.y)) ** 2) + .17)))
    for x in (-1, 1):
        for y in (-1, 1): f.tour([(.0, .10), (.035, .06), (.03, 0), (.06, -.14), (0, -.15)][::-1], T(x * .53, y * .53, .17, y * -1.2, x * 1.2), 'or', 7)
    f.objet(ao=1, sol=0)
    # foyer : pierres, bûches, braises, trépied, marmite
    f = Forme('foyer', 16); r = f.r
    for i in range(13): a_ = i / 13 * TAU; f.boule(1, T(math.cos(a_) * 1.55, math.sin(a_) * 1.55, .14, r.random() * 3, r.random() * 3, r.random() * 3, (r.uniform(.30, .42), r.uniform(.28, .36), r.uniform(.22, .32))), 'roche', 2)
    f.deformer(lambda p: p + Vector((noise.noise(p * 2.6), noise.noise(p * 2.6 + Vector((3, 0, 0))), noise.noise(p * 2.6 + Vector((0, 3, 0))))) * .16)
    f.tour([(1.28, .02), (1.1, .12), (.7, .20), (0, .26)], None, 'braise', 18)
    for i in range(9): a_ = i * 2.4; f.tube([(math.cos(a_) * 1.05, math.sin(a_) * 1.05, .16), (math.cos(a_) * .55, math.sin(a_) * .55, .42 + .03 * i), (-math.cos(a_) * .10, -math.sin(a_) * .10, .74 + .03 * i)], [.13, .12, .09], 8, 'ecorce', None, 1)
    for i in range(3): a_ = i * TAU / 3 + .3; f.tube([(math.cos(a_) * 1.72, math.sin(a_) * 1.72, 0), (math.cos(a_) * -.10, math.sin(a_) * -.10, 3.75)], [.075, .055], 7, 'bois', None, 1.4)
    f.tour([(.10, -.09), (.16, 0), (.10, .09)], T(0, 0, 3.5), 'corde', 10); f.tube([(0, 0, 3.4), (0, 0, 2.55)], .022, 5, 'fer')
    f.tour([(0, 1.42), (.34, 1.46), (.60, 1.66), (.70, 1.92), (.66, 2.16), (.58, 2.28), (.66, 2.36), (.64, 2.40), (.54, 2.30), (.58, 2.1)], None, 'bronze', 24, 2); f.tour([(0, 2.2), (.58, 2.2)], None, 'bois_sombre', 20)
    f.tube([(math.cos(t) * .62, 0, 2.30 + math.sin(t) * .34) for t in [i * PI / 8 for i in range(9)]], .025, 5, 'fer'); f.objet(ao=1, sol=0)
    # lanterne suspendue (accrochée en 0,0,0)
    f = Forme('lanterne', 17); f.tube([(0, 0, .1), (0, 0, -.85)], .022, 5, 'corde'); f.tour([(.05, -.82), (.09, -.86), (.05, -.90), (.14, -.95), (.40, -1.16), (.42, -1.20), (.30, -1.21)], None, 'bronze', 8); f.tour([(.30, -1.21), (.36, -1.45), (.27, -1.78)], None, 'lueur_or', 8); f.tour([(.32, -1.76), (.33, -1.82), (.20, -1.90), (.06, -1.96), (0, -2.06)], None, 'bronze', 8)
    for i in range(8): a_ = i * TAU / 8; c, s = math.cos(a_), math.sin(a_); f.tube([(c * .31, s * .31, -1.2), (c * .375, s * .375, -1.45), (c * .285, s * .285, -1.8)], .02, 4, 'bronze')
    f.tour([(.355, -1.43), (.39, -1.45), (.355, -1.47)], None, 'bronze', 8); f.objet(ao=.4)
    # étal de la marchande : table 4,6 x 2 à 1,67 ; auvent à 3,6
    f = Forme('etal', 18); r = f.r
    for i in range(5): f.boite(4.6, .385, .10, T(0, -.8 + i * .4, 1.60, r.uniform(-.01, .01)), 'bois', .015)
    for x in (-2.1, 2.1):
        for y in (-.85, .85): f.tube([(x, y, -.2), (x, y, 3.42 + (.28 if y > 0 else -.05))], [.10, .08], 8, 'bois', None, 1.4)
        f.boite(.08, 1.8, .14, T(x, 0, 1.46), 'bois_sombre', .015)
    f.boite(4.3, .06, 1.0, T(0, -.88, 1.0), 'bois_sombre', .01); nappe(f, 40, 8, lambda u, v: ((u - .5) * 4.7, -1.03 - .035 * math.sin(u * 50) * v - .02, 1.68 - v * .95 - .10 * abs(math.sin(u * PI * 6)) * v), lambda i, j: 'or' if j == 7 else 'bleu')
    nappe(f, 40, 12, lambda u, v: ((u - .5) * 5.4, -1.62 + v * 3.24, 3.40 + v * .44 - .10 * math.sin(PI * v) - .05 * abs(math.sin(u * PI * 2))), lambda i, j: 'rouge' if (i // 4) % 2 else 'creme')
    for s, z in ((-1, 3.40), (1, 3.84)): nappe(f, 40, 3, lambda u, v: ((u - .5) * 5.4, s * 1.62, z - v * (.18 + .20 * abs(math.sin(u * PI * 10)))), lambda i, j: 'rouge' if (i // 4) % 2 else 'creme')
    for x in (-2.1, 2.1): f.tube([(x, -1.6, 3.36), (x, 1.6, 3.80)], .05, 6, 'bois')
    def cageot(x, y, w, d, mat, ray, n):
        for (dx, dy, a_, b_) in ((0, -d / 2, w, .04), (0, d / 2, w, .04), (-w / 2, 0, .04, d), (w / 2, 0, .04, d)): f.boite(a_, b_, .22, T(x + dx, y + dy, 1.77), 'bois', .008)
        for i in range(n): f.boule(ray * r.uniform(.88, 1.1), T(x + r.uniform(-.5, .5) * (w - ray * 2.2), y + r.uniform(-.5, .5) * (d - ray * 2.2), 1.76 + ray * .5 + (i / n) * .16), mat, 2)
    cageot(-1.75, -.35, .85, .85, 'fruit_orange', .125, 22); cageot(-.8, -.35, .85, .85, 'fruit_rouge', .115, 24); cageot(-1.3, .55, .95, .6, 'fruit_vert', .13, 16)
    for i, c in enumerate(('epice_or', 'epice_rouge', 'epice_brune', 'epice_verte')):
        x = .18 + (i % 2) * .62; y = -.45 + (i // 2) * .66; f.tour([(.20, 1.66), (.27, 1.72), (.29, 1.84), (.26, 1.84)], T(x, y), 'terre', 16); f.tour([(.27, 1.80), (.16, 1.94), (.06, 2.06), (0, 2.10)], T(x, y), c, 14)
    f.tour([(0, 1.66), (.17, 1.67), (.05, 1.72), (.035, 2.3), (.07, 2.34), (0, 2.42)], T(1.85, -.2), 'or', 12); f.tube([(1.45, -.2, 2.28), (2.25, -.2, 2.28)], .02, 5, 'or')
    for x in (1.45, 2.25):
        f.tour([(.17, 1.93), (.13, 1.89), (0, 1.87)], T(x, -.2), 'or', 14)
        for k in range(3): a_ = k * TAU / 3; f.tube([(x, -.2, 2.28), (x + math.cos(a_) * .16, -.2 + math.sin(a_) * .16, 1.93)], .006, 3, 'or', None, 1, False)
    for x in (1.5, 1.8, 2.1): f.tube([(x, .35, 1.75), (x, .95, 1.75)], .13, 12, ('bleu', 'rouge', 'creme')[int((x - 1.5) / .3 + .5)])
    f.objet(ao=1, sol=0)
    # hampe de bannière
    f = Forme('hampe', 19); f.tube([(0, 0, -.6), (.02, 0, 4.5), (0, 0, 9.45)], [.17, .14, .10], 9, 'bois', None, 1.8); f.tour([(.10, 9.40), (.17, 9.46), (.10, 9.54), (.06, 9.62), (.17, 9.80), (.12, 9.94), (0, 10.25)], None, 'or', 12); f.tube([(-.18, 0, 9.22), (1.92, 0, 9.22)], .055, 7, 'bois_sombre')
    for x in (-.2, 1.94): f.boule(.10, T(x, 0, 9.22), 'or', 2)
    corde(f, (1.85, 0, 9.24), (0, 0, 9.75), .03, .018)
    for i in range(6): a_ = i * TAU / 6; f.boule(1, T(math.cos(a_) * .34, math.sin(a_) * .34, .05, a_, a_ * 2, a_, (.24, .20, .17)), 'roche', 2)
    f.objet(ao=1, sol=0)
if __name__ == '__main__':
    for g in GROUPES: vider(); globals()[g](); exporter(g)
