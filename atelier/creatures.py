"""Monstres du désert : scorpion colossal, cobra royal, ver des sables, scarabée blindé.
   blender -b -P creatures.py -- <sortie> scorpion,cobra,ver,scarabee
   Même repère que betes.py : (écart, avant, haut), l'avant du monstre devient +z dans le jeu."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from betes import *
def anneaux(f, P, mat, n=28, uv=(1, 1), forme=None, bouts=(True, True)):
    """Tube fait d'anneaux [(avant, haut, demi-largeur, demi-hauteur)], uv en unités vraies. forme(a, i) -> facteur radial"""
    A = []; long = 0; L = []
    for i, (u, z, rx, rz) in enumerate(P):
        a, b = P[max(i - 1, 0)], P[min(i + 1, len(P) - 1)]; du, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(du, dz) or 1; nu, nz = -dz / l, du / l
        if nz < 0: nu, nz = -nu, -nz
        if i: long += math.hypot(u - P[i - 1][0], z - P[i - 1][1])
        L.append(long); R = []
        for j in range(n): t = TAU * j / n; k = forme(t, i) if forme else 1; R.append(f.bm.verts.new(V(S(t) * rx * k, u + nu * C(t) * rz * k, z + nz * C(t) * rz * k)))
        A.append(R)
    fs = []
    for i in range(len(A) - 1):
        for j in range(n):
            q = f.bm.faces.new((A[i][j], A[i][(j + 1) % n], A[i + 1][(j + 1) % n], A[i + 1][j])); fs.append(q)
            for l, w in zip(q.loops, ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))): l[f.uv].uv = (w[0] / n * uv[0], L[w[1]] * uv[1])
    if bouts[0]: fs.append(f.bm.faces.new(A[0]))
    if bouts[1]: fs.append(f.bm.faces.new(list(reversed(A[-1]))))
    bmesh.ops.recalc_face_normals(f.bm, faces=fs); f._fin(fs, mat, 1); return A
def dent(f, base, d, long, r, mat='croc', courbe=(0, 0, 0), n=7):
    b, d, c = V(*base), V(*d).normalized(), V(*courbe); f.tube([b - d * long * .15, b + d * long * .35 + c * long * .15, b + d * long * .72 + c * long * .45, b + d * long + c * long], [r, r * .86, r * .5, r * .02], n, mat, None, 1)
def lier_axe(o, noms, us):
    """Poids le long d'un corps droit : chaque point glisse d'un os au suivant."""
    G = [o.vertex_groups.get(n) or o.vertex_groups.new(name=n) for n in noms]
    for v in o.data.vertices:
        u = -v.co.y; k = 0
        while k < len(us) - 2 and u < us[k + 1]: k += 1
        t = max(0, min(1, (us[k] - u) / (us[k] - us[k + 1]))); t = lis(0, 1, t)
        for g, w in ((G[k], 1 - t), (G[k + 1], t)):
            if w > .003: g.add([v.index], w, 'REPLACE')
    return o

# ----------------------------------------------------------------------------------------------- scorpion
def scorpion():
    M = []; OS = [('racine', None, (0, 0, 2.4), (0, 1, 2.4)), ('avant', 'racine', (0, .8, 2.4), (0, 4, 2.4))]
    # boucliers du dos : sept plaques qui se chevauchent, une peau souple dessous
    f = Forme('peau', 1); anneaux(f, [(3.8, 2.2, .9, .4), (3, 2.2, 1.5, .75), (.8, 2.2, 1.75, .85), (-3, 2.25, 1.75, .85), (-6, 2.4, 1.2, .75), (-7.9, 2.6, .6, .5)], 'membrane', 20); M.append(pose(f.objet(ech=1, ao=0, angle=80), 'racine'))
    f = Forme('bouclier', 2); fuseau(f, [(.35, 2.62, 1.95, .80), (1.3, 2.72, 2.08, 1.02), (2.5, 2.74, 1.92, 1.0), (3.6, 2.64, 1.52, .82), (4.5, 2.50, 1.02, .50)], n=30, mat='chitine')
    o = chair(f, .085, 2300, 4, .5, [((0, 3.4, 3.7), (.18, 1.3, .5), (0, 0, -.20)), ((.62, 2.2, 3.7), (.40, .9, .4), (0, 0, .16)), ((.9, 4.5, 2.7), (.35, .4, .4), (0, .22, 0)), ((0, 1.2, 3.8), (1.4, .16, .5), (0, 0, -.12)), ((1.9, 2.2, 2.6), (.4, 1.3, .16), (.12, 0, 0))], .030, 2.2); M.append(pose(o, 'avant'))
    f = Forme('yeux', 3)
    for s in (-1, 1):
        f.boule(.24, T(s * .30, -3.05, 3.72, 0, 0, 0, (1, 1.05, .9)), 'lueur_rouge', 3); f.tour([(.20, .10), (.30, .06), (.34, -.08), (.30, -.2)], T(s * .30, -3.05, 3.70, 0, s * .5), 'chitine', 14)
        for k in range(3): f.boule(.115 - .015 * k, T(s * (1.12 + .06 * k), -(4.32 - .22 * k), 2.84 + .03 * k), 'lueur_rouge', 2)
        f.tube([V(s * .32, 4.35, 2.35), V(s * .42, 4.95, 2.30), V(s * .38, 5.40, 2.10)], [.30, .26, .17], 10, 'chitine2', None, 1); dent(f, (s * .22, 5.35, 2.10), (s * -.15, 1, -.5), .55, .11, 'griffe', (0, 0, -.1)); dent(f, (s * .50, 5.35, 2.08), (s * -.35, 1, -.4), .60, .11, 'griffe', (s * -.12, 0, -.1))
    M.append(pose(f.objet(ech=1, ao=0, angle=50), 'avant'))
    pr = 'racine'
    for i in range(7):
        u = .55 - i * 1.14; w = 2.12 - .055 * i ** 1.6; h = 1.02 - .03 * i; z = 2.60 + .02 * i; n = f'dos{i + 1}'; OS.append((n, pr, (0, u + .3, 2.4), (0, u - .7, 2.4))); pr = n; f = Forme(n, 4 + i)
        anneaux(f, [(u + .62, z - .02, w * .80, h * .70), (u + .50, z, w * .92, h * .86), (u + .1, z, w * .985, h * .97), (u - .38, z, w * 1.02, h * 1.03), (u - .60, z, w * 1.045, h * 1.07), (u - .72, z, w * 1.03, h * 1.045), (u - .74, z, w * .93, h * .90)], 'chitine', 36, (6, 1), lambda t, i: 1 + .025 * max(0, C(t)) ** 8 + (.035 * max(0, C(t * 9)) ** 6 if i in (4, 5) and C(t) > -.1 else 0))
        for k in (-1, 0, 1): f.tube([V(k * w * .42, u + .45, z + h * (.98 if k == 0 else .86)), V(k * w * .45, u - .2, z + h * (1.06 if k == 0 else .95)), V(k * w * .46, u - .74, z + h * (1.10 if k == 0 else .98))], [.02, .07, .035], 6, 'chitine', None, 1)
        M.append(pose(f.objet(ech=1, ao=0, angle=60), n))
    # queue : cinq anneaux carénés, l'ampoule et le dard
    Q = [(-7.5, 2.65), (-9.75, 3.35), (-11.35, 5.25), (-11.75, 7.75), (-10.75, 10.05), (-8.55, 11.35)]
    for i in range(5):
        n = f'queue{i + 1}'; a, b = Q[i], Q[i + 1]; OS.append((n, pr, (0, *a), (0, *b))); pr = n; f = Forme(n, 12 + i); w = 1.02 - .055 * i; du, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(du, dz); e = (du / l, dz / l); nn = (e[1], -e[0]) if i else (0, 1); nn = (-e[1], e[0]) if nn[0] * -e[1] + nn[1] * e[0] > 0 else (e[1], -e[0])
        P = [(a[0] + du * t, a[1] + dz * t, w * r, w * r * .95) for t, r in ((-.06, .50), (.02, .72), (.12, .86), (.45, .93), (.78, .97), (.92, .92), (1.0, .74), (1.05, .50))]; anneaux(f, P, 'chitine', 24, (4, 1), lambda t, i: 1 + .09 * max(0, C(t * 4)) ** 7)
        for sx in (-1, 1):
            for sz in (-1, 1):
                for k in range(6):
                    t = .10 + .84 * k / 5; r = w * (.93 + .05 * S(t * PI)); ox = sx * .70 * r; on = sz * .70 * r * .95; f.boule(1, T(ox, -(a[0] + du * t - e[1] * on), a[1] + dz * t + e[0] * on, 0, 0, 0, (.10, .15, .10) if k < 5 else (.17, .20, .17)), 'chitine2', 1)
        M.append(pose(f.objet(ech=1, ao=0, angle=60), n))
    OS.append(('dard', pr, (0, -8.55, 11.35), (0, -5.2, 10.2))); f = Forme('dard', 20); fuseau(f, [(-8.75, 11.40, .42, .42), (-8.2, 11.50, .80, .76), (-7.35, 11.48, .98, .94), (-6.55, 11.25, .74, .70), (-6.05, 10.95, .40, .38)], n=22, mat='chitine2')
    f.tube([V(0, -6.25, 11.08), V(0, -5.65, 10.72), V(0, -5.18, 10.05), V(0, -5.02, 9.25), V(0, -5.10, 8.72)], [.40, .30, .20, .10, .012], 12, 'griffe', None, 1); f.boule(1, T(0, 5.09, 8.72, 0, 0, 0, (.13, .13, .22)), 'lueur_verte', 2)
    for s in (-1, 1): f.boule(1, T(s * .72, 7.35, 11.35, 0, 0, 0, (.30, .55, .42)), 'lueur_verte', 2)
    M.append(pose(f.objet(ech=1, ao=0, angle=60), 'dard'))
    # pinces
    for s, c in ((-1, 'D'), (1, 'G')):
        J = [(1.25, 3.9, 2.35), (3.35, 5.0, 3.05), (4.35, 6.85, 2.95), (4.05, 8.0, 2.75)]; OS += [('bras1' + c, 'avant', (s * J[0][0], *J[0][1:]), (s * J[1][0], *J[1][1:])), ('bras2' + c, 'bras1' + c, (s * J[1][0], *J[1][1:]), (s * J[2][0], *J[2][1:])), ('main' + c, 'bras2' + c, (s * J[2][0], *J[2][1:]), (s * 3.7, 10.5, 2.7)), ('doigt' + c, 'main' + c, (s * 3.35, 9.75, 2.7), (s * 3.0, 12.4, 2.7))]
        def bras(f, A, B, r0, r1, seed):
            a, b = Vector(A), Vector(B); f.tube([V(s * p.x, p.y, p.z) for p in (a, a.lerp(b, .18), a.lerp(b, .5), a.lerp(b, .82), b)], [r0 * .72, r0, (r0 + r1) * .52, r1 * 1.05, r1 * .78], 14, 'chitine2', None, 1)
            for k in range(5): p = a.lerp(b, .15 + .17 * k); f.boule(.10, T(s * p.x, -p.y, p.z + (r0 + r1) * .5), 'chitine', 1)
        M += [piece('b1', 'bras1' + c, lambda f: bras(f, J[0], J[1], .50, .62, 1)), piece('b2', 'bras2' + c, lambda f: bras(f, J[1], J[2], .66, .72, 2))]
        f = Forme('main', 30); X = lambda x: s * x
        for (x, u, z, a, b, d) in ((4.25, 7.35, 2.85, .62, .80, .62), (4.15, 8.35, 2.75, 1.12, 1.35, .92), (3.95, 9.35, 2.70, .98, 1.10, .80)): f.boule(1, T(X(x), -u, z, 0, 0, s * .15, (a, b, d)), 'chitine', 3)
        f.tube([V(X(4.45), 9.4, 2.7), V(X(4.72), 10.7, 2.68), V(X(4.45), 11.9, 2.64), V(X(3.75), 12.85, 2.58)], [.72, .54, .36, .06], 14, 'chitine', None, 1)
        o = chair(f, .075, 1700, 4, .5, [((X(4.2), 8.4, 3.7), (.22, 1.4, .4), (0, 0, .14)), ((X(4.75), 8.3, 3.4), (.16, 1.3, .4), (0, 0, .10)), ((X(3.6), 8.3, 3.4), (.16, 1.2, .4), (0, 0, .10))] if False else [], .035, 2.2); M.append(pose(o, 'main' + c)); f = Forme('dents', 31)
        for k in range(7): t = k / 6; f.boule(.13 - .06 * t, T(X(4.18 - .15 * t ** 2 - .22 * t), -(10.3 + 2.0 * t), 2.68), 'griffe', 1)
        for k in range(4): f.boule(.12, T(X(3.7 + .32 * k), -(7.8 + .5 * k), 3.62 - .02 * k), 'chitine2', 1)
        dent(f, (X(3.80), 12.75, 2.58), (s * -.75, 1, -.02), .55, .12, 'griffe'); M.append(pose(f.objet(ech=1, ao=0, angle=60), 'main' + c))
        def doigt(f):
            f.tube([V(X(3.38), 9.55, 2.70), V(X(3.05), 10.35, 2.70), V(X(2.92), 11.4, 2.66), V(X(3.15), 12.55, 2.58)], [.46, .46, .32, .06], 12, 'chitine2', None, 1); dent(f, (X(3.12), 12.45, 2.58), (s * .5, 1, 0), .50, .11, 'griffe')
            for k in range(6): t = k / 5; f.boule(.12 - .05 * t, T(X(3.38 - .12 * S(t * PI) - .05 * t), -(10.35 + 1.9 * t), 2.68), 'griffe', 1)
        M.append(piece('doigt', 'doigt' + c, doigt))
        # quatre pattes par côté : cuisse haute, tibia, tarse griffu
        for l in range(4):
            h = (1.55, 3.0 - l * 1.12, 2.15); a = (1.05, .42, -.18, -.72)[l]; R = (5.3, 5.5, 5.8, 6.5)[l]; ft = (h[0] + R * C(a), h[1] + R * S(a) * 1.15, 0); kn = tuple(h[i] + (ft[i] - h[i]) * .42 for i in (0, 1)) + (3.75 + .16 * l,); an = tuple(h[i] + (ft[i] - h[i]) * .86 for i in (0, 1)) + (.95,); n = f'patte{c}{l + 1}'
            OS += [(n + 'a', 'avant' if l < 3 else 'racine', (s * h[0], *h[1:]), (s * kn[0], *kn[1:])), (n + 'b', n + 'a', (s * kn[0], *kn[1:]), (s * an[0], *an[1:])), (n + 'c', n + 'b', (s * an[0], *an[1:]), (s * ft[0], *ft[1:]))]; Y = lambda p, q, t: V(s * (p[0] + (q[0] - p[0]) * t), p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t)
            def ca(f, h=h, kn=kn):
                f.tube([Y(h, kn, -.06), Y(h, kn, .08), Y(h, kn, .4), Y(h, kn, .75), Y(h, kn, .96), Y(h, kn, 1.03)], [.38, .58, .66, .54, .46, .28], 14, 'chitine', None, 1, True, .72)
                for k in range(7): p = Y(h, kn, .14 + .125 * k); dent(f, (p.x, -p.y, p.z + .40), (s * .25, 0, 1), .22, .07, 'griffe', n=5)
                p, q = Y(h, kn, .93), Y(h, kn, 1.0); f.tour([(.40, -.10), (.52, -.05), (.54, .05), (.42, .12)], Matrix.Translation(p) @ (q - p).to_track_quat('Z', 'Y').to_matrix().to_4x4(), 'chitine2', 16)
            def cb(f, kn=kn, an=an):
                f.tube([Y(kn, an, -.04), Y(kn, an, .06), Y(kn, an, .45), Y(kn, an, .92), Y(kn, an, 1.02)], [.30, .46, .40, .25, .17], 12, 'chitine2', None, 1, True, .8)
                for k in range(6): p = Y(kn, an, .15 + .14 * k); dent(f, (p.x + s * .22, -p.y, p.z + .08), (s * .8, 0, .25), .36, .055, 'griffe', n=5)
            def cc(f, an=an, ft=ft): f.tube([Y(an, ft, -.05), Y(an, ft, .3), Y(an, ft, .85)], [.20, .19, .11], 9, 'chitine', None, 1); p = Y(an, ft, .85); [dent(f, (p.x + s * .0, -p.y + e * .08, p.z), (s * .35, e * .5, -.8), .30, .055, 'griffe', n=5) for e in (-1, 1)]
            M += [piece('pa', n + 'a', ca), piece('pb', n + 'b', cb), piece('pc', n + 'c', cc)]
    a = squelette('scorpion', OS)
    def teinte(x, u, z, n, m):
        if m in ('chitine', 'chitine2'): k = 1 - .35 * lis(.1, -.9, n.z) + .22 * lis(.55, .95, n.z) * (.5 + .5 * frac(Vector((x, u, z)) * .8, 3)); return (k, k * .97, k * .92)
    assembler('scorpion', a, M, 3200, teinte, .75, 2.2)

# ----------------------------------------------------------------------------------------------- cobra
def cobra():
    """Corps droit au repos, tête à l'avant ; le jeu l'enroule et le dresse en suivant une courbe."""
    L = 27.0; N = 27
    def ray(d):                                                                              # d = distance depuis la nuque
        r = .50 + .26 * lis(3, 9, d); r = r * (1 - .93 * lis(15, L, d) ** 1.15); co = math.exp(-((d - 2.75) / 1.75) ** 2) * lis(.05, 1.3, d); return r, co
    f = Forme('corps', 1); P = []; K = 116
    for i in range(K + 1): d = L * (i / K) ** 1.12; r, co = ray(d); P.append((-d, 0, r + 1.72 * co, r * (1 - .42 * co)))
    def forme(t, i): r, co = ray(-P[i][0]); return 1 + co * (.10 * C(2 * t) - .06) if co > .02 else (1 - .10 * max(0, -C(t)) ** 4)
    anneaux(f, P, 'ecaille', 26, (12, 2.4), forme); o = f.objet(ech=1, ao=0, angle=180); noms = [f'v{i}' for i in range(N + 1)]; us = [-L * i / N for i in range(N + 1)]
    OS = [('v0', None, (0, 0, 0), (0, .5, 0))] + [(noms[i], noms[i - 1], (0, us[i], 0), (0, us[i] - .5, 0)) for i in range(1, N + 1)] + [('tete', 'v0', (0, .10, .02), (0, 2.2, 0)), ('machoire', 'tete', (0, .45, -.22), (0, 2, -.3)), ('langue', 'machoire', (0, 1.5, -.22), (0, 2.8, -.22))]
    lier_axe(o, noms, us)
    f = Forme('crane', 2); fuseau(f, [(-.55, .02, .42, .40), (.05, .06, .66, .46), (.65, .10, .86, .50), (1.25, .08, .72, .42), (1.75, .02, .52, .32), (2.12, -.03, .28, .20)], n=26, mat='ecaille2')
    t = chair(f, .040, 2100, 5, .5, [((.55, 1.05, .46), (.28, .50, .16), (.06, 0, .10)), ((0, 1.2, .55), (.24, .9, .14), (0, 0, -.05)), ((.62, 1.30, .14), (.14, .24, .14), (-.07, 0, 0)), ((.70, .35, -.05), (.24, .40, .24), (.12, 0, 0)), ((.17, 2.05, .10), (.08, .10, .08), (0, -.03, -.05)), ((0, 1, -.42), (.6, 1.2, .16), (0, 0, .16))], .006, 9); pose(t, 'tete'); b = peau(t)
    def tete(f):
        oeil(f, b, .63, 1.34, .22, .155, 'oeil_j', .5, (.20, .80), .42, 'griffe', 1.15); f.tube(colle(b, [(-.62, .55, -.18), (-.60, 1.3, -.16), (-.36, 1.95, -.14), (0, 2.2, -.12), (.36, 1.95, -.14), (.60, 1.3, -.16), (.62, .55, -.18)], .0), [.03, .045, .05, .05, .05, .045, .03], 6, 'gueule', None, 1)
        for s in (-1, 1): dent(f, (s * .26, 1.72, -.18), (0, .10, -1), .78, .075, 'croc', (0, -.28, 0)); f.boule(1, T(s * .26, -1.70, -.16, 0, 0, 0, (.13, .17, .12)), 'gueule', 2)
        f.boule(1, T(0, -1.0, -.16, 0, 0, 0, (.55, .95, .10)), 'gueule', 2)
        for s in (-1, 1): f.tube(colle(b, [(s * .42, .35, .50), (s * .56, .85, .52), (s * .60, 1.25, .46)], .02), [.03, .055, .03], 6, 'or', None, 1)
        f.tour([(0, -.05), (.24, -.04), (.27, 0), (.24, .05), (.17, .07)], T(0, -.62, .60, -.10, 0, 0, (1, 1.25, 1)), 'or', 24); f.boule(1, T(0, -.62, .66, 0, 0, 0, (.165, .21, .10)), 'lueur_rouge', 2)                                     # joyau royal du front
    def mach(f):
        fuseau(f, [(.35, -.28, .46, .14), (.9, -.33, .60, .17), (1.5, -.33, .44, .14), (1.92, -.28, .22, .09)], n=18, mat='ecaille2'); f.boule(1, T(0, -1.05, -.20, 0, 0, 0, (.44, .80, .07)), 'gueule', 2)
        for s in (-1, 1):
            for k in range(4): dent(f, (s * (.42 - .06 * k), 1.0 + .22 * k, -.24), (0, -.1, 1), .15, .030, 'croc', n=5)
    def lang(f):
        f.tube([V(0, 1.3, -.20), V(0, 1.9, -.18), V(0, 2.4, -.20)], [.075, .06, .05], 6, 'lueur_rouge', None, 1, True, .4)
        for s in (-1, 1): f.tube([V(0, 2.35, -.20), V(s * .10, 2.7, -.19), V(s * .24, 3.0, -.14)], [.045, .032, .004], 5, 'lueur_rouge', None, 1, True, .5)
    f = Forme('collier', 5)                                                                  # collier d'or et de lapis, au bas du capuchon
    for k, (d, ma) in enumerate(((5.35, 'or'), (5.55, 'lapis'), (5.72, 'or'))):
        r, co = ray(d); f.tube([V(S(TAU * j / 28) * (r + 1.72 * co) * 1.04, -d, C(TAU * j / 28) * r * (1 - .42 * co) * 1.08) for j in range(29)], .085, 7, ma, None, 1)
    c = lier_axe(f.objet(ech=1, ao=0, angle=70), noms, us); a = squelette('cobra', OS)
    def teinte(x, u, z, n, m):
        if m == 'ecaille2': k = 1 - .45 * lis(-.05, -.6, n.z) * 0; d = lis(.35, .75, abs(frac(Vector((x * 1.2, u * .8, 0)), 2)) + .5 * lis(.35, .1, abs(x)) * (n.z > .4)); q = (1 - .55 * d); return (q, q, q)
        if m != 'ecaille': return None
        d = -u; r, co = ray(d); ve = lis(-.15, -.55, n.z)
        dos = .5 + .5 * S(d * 2.05 + .5 * S(x * 3)); bande = lis(.55, .80, dos) * (1 - co); k = 1 - .72 * bande - .12 * frac(Vector((x, u, z)) * 1.3, 2); base = (k, k * (.96 - .05 * bande), k * (.86 - .05 * bande))
        if co > 9:                                                               # devant du capuchon : bandes d'or, de lapis et de cornaline
            q = (d * 2.6) % 3; cc = ((1.55, 1.10, .42), (.16, .30, .95), (.95, .20, .12))[int(q)]; e = lis(.08, .0, abs(q - round(q))) * .75; w = lis(.04, .25, co) * ve; px = abs(x) / (r + 1.72 * co); cc = tuple(v * (1 - e) for v in cc)
            if px < .20: cc = (1.5, 1.25, .75) if (d * 2.4) % 1 > .12 else (.5, .35, .15)
            return tuple(base[i] * (1 - w) + cc[i] * w for i in range(3))
        if co > 9:                                                             # dos du capuchon : deux grands yeux
            ox = ((abs(x) - .98) / .52) ** 2 + ((d - 2.65) / .72) ** 2; an = 1.0 if ox > 1.5 else .10 if ox > 1.0 else 1.7 if ox > .42 else .06; return (base[0] * an, base[1] * an * .95, base[2] * an * .7)
        cl = (1.35, 1.22, .95); return tuple(base[i] * (1 - ve) + cl[i] * ve * (.86 + .14 * (((d * 2.4) % 1) > .14)) for i in range(3))
    assembler('cobra', a, [o, t, piece('t', 'tete', tete), piece('m', 'machoire', mach), piece('l', 'langue', lang), c], 2400, teinte, .55, .6, None)

# ----------------------------------------------------------------------------------------------- ver des sables
def ver():
    L = 25.0; N = 20; noms = [f'v{i}' for i in range(N + 1)]; us = [-L * i / N for i in range(N + 1)]; P = []; ro = lambda d: 1.80 * (.90 + .16 * lis(0, 4, d)) * (1 - .86 * lis(12, L, d) ** 1.4)
    seg = 24; pr = ((.0, .90), (.10, .985), (.30, 1.05), (.62, 1.055), (.84, 1.0), (.95, .90))
    for i in range(seg):
        d0 = L * (i / seg) ** 1.06; d1 = L * ((i + 1) / seg) ** 1.06
        for t, k in pr: d = d0 + (d1 - d0) * t; P.append((-d, 0, ro(d) * k, ro(d) * k * .94))
    f = Forme('corps', 1); anneaux(f, P, 'cuir_ver', 34, (10, 1.2), lambda t, i: 1 + .020 * S(t * 17 + i // 6 * 1.3) + .05 * max(0, C(t)) ** 5 + .03 * max(0, C(t * 5)) ** 9 - .05 * max(0, -C(t)) ** 3, (False, True)); o = lier_axe(f.objet(ech=1, ao=0, angle=180), noms, us)
    f = Forme('ecailles', 2)                                                                 # plaques cornées sur le dos, une rangée par anneau
    for i in range(1, seg - 2):
        d = L * ((i + .45) / seg) ** 1.06; r = ro(d)
        for j in range(-3, 4):
            a = j * .33 + (.165 if i % 2 else 0); h = r * (.34 - .035 * abs(j)); p = V(S(a) * r * 1.02, -d, C(a) * r * .97); dent(f, (p.x, -p.y, p.z), (S(a) * .55, -.95, C(a) * .55), h, r * .11, 'chitine2', (0, 0, 0), 5)
    e = lier_axe(f.objet(ech=1, ao=0, angle=60), noms, us)
    OS = [('v0', None, (0, 0, 0), (0, .5, 0))] + [(noms[i], noms[i - 1], (0, us[i], 0), (0, us[i] - .5, 0)) for i in range(1, N + 1)]; M = [o, e]
    f = Forme('gosier', 3)                                                                   # entonnoir de chair et trois couronnes de dents
    A = []; R0 = ro(0)
    for d, r in ((-.05, .93), (.35, .80), (.9, .66), (1.6, .50), (2.6, .30), (3.6, .10)): A.append([f.bm.verts.new(V(S(TAU * j / 30) * R0 * r * (1 + .05 * C(j * 1.5)), -d, C(TAU * j / 30) * R0 * r * .94)) for j in range(30)])
    f._fin([f.bm.faces.new((A[i][j], A[i + 1][j], A[i + 1][(j + 1) % 30], A[i][(j + 1) % 30])) for i in range(5) for j in range(30)] + [f.bm.faces.new(A[-1])], 'gueule', 1)
    for d, r, n, h in ((.12, .84, 20, .62), (.62, .70, 16, .52), (1.25, .55, 12, .42)):
        for j in range(n): a = TAU * (j + .5 * (d > .3)) / n; dent(f, (S(a) * R0 * r, -d, C(a) * R0 * r * .94), (-S(a), .75, -C(a)), h, .085, 'croc', (0, .10, 0), 6)
    M.append(pose(f.objet(ech=1, ao=0, angle=60), 'v0'))
    for k in range(5):                                                                       # cinq mâchoires en pétales
        a0 = TAU * k / 5; n = f'petale{k + 1}'; c, s = C(a0), S(a0); OS.append((n, 'v0', (s * R0 * .92, -.02, c * R0 * .87), (s * .3, 2.6, c * .3))); f = Forme(n, 10 + k); G = {}
        nu, nv = 9, 8
        for face in (0, 1):
            for i in range(nv + 1):
                t = i / nv; rr = R0 * (.97 - .10 * t - .78 * t ** 2.6); uu = -.12 + 2.75 * t - .25 * t * t; wa = (TAU / 5 * .53) * (1 - .30 * t ** 3) * (1 if i < nv else .25)
                for j in range(nu + 1): q = (j / nu - .5) * 2; a = a0 + q * wa; ep = -.24 * (1 - t * .55) * (1 - q ** 4) if face else .10 * (1 - q * q) + .05 * S(t * 22); G[face, i, j] = f.bm.verts.new(V(S(a) * (rr + ep), uu - .30 * abs(q) ** 2.2 * t * 1.6, C(a) * (rr + ep) * .94))
        q0 = [f.bm.faces.new((G[0, i, j], G[0, i, j + 1], G[0, i + 1, j + 1], G[0, i + 1, j])) for i in range(nv) for j in range(nu)]; q1 = [f.bm.faces.new((G[1, i, j], G[1, i + 1, j], G[1, i + 1, j + 1], G[1, i, j + 1])) for i in range(nv) for j in range(nu)]
        bo = [f.bm.faces.new((G[0, i, j], G[0, i + 1, j], G[1, i + 1, j], G[1, i, j])[::sg]) for i in range(nv) for j, sg in ((0, 1), (nu, -1))] + [f.bm.faces.new((G[0, nv, j], G[0, nv, j + 1], G[1, nv, j + 1], G[1, nv, j])) for j in range(nu)]
        f._fin(q0, 'cuir_ver', 1); f._fin(q1 + bo, 'gueule', 1)
        for i in range(2, nv + 1):
            for j in ((0, nu) if i < nv else (2, 5, 7)): p = G[1, i, j].co; q = (j / nu - .5) * 2; a = a0 + q * .5; dent(f, (p.x, -p.y, p.z), (-S(a), .35, -C(a)), .48 if i < nv else .62, .075, 'croc', (0, .12, 0), 6)
        for i in (2, 4, 6): p = (G[1, i, 4].co + G[1, i, 5].co) / 2; dent(f, (p.x, -p.y, p.z), (-s, .4, -c), .34, .07, 'croc', (0, .1, 0), 6)
        for i in (1, 3, 5): p = (G[0, i, 4].co + G[0, i, 5].co) / 2; dent(f, (p.x, -p.y, p.z), (s, .9, c), .34, .13, 'chitine2', n=6)
        if k in (1, 4): p = G[0, 2, 5 if k == 4 else 4].co; f.boule(.20, T(p.x * 1.03, p.y, p.z * 1.05), 'lueur_rouge', 2); f.tour([(.19, .04), (.27, .02), (.30, -.10)], T(p.x * 1.0, p.y, p.z * 1.02) @ Vector((s, 0, c)).to_track_quat('Z', 'Y').to_matrix().to_4x4(), 'chitine2', 12)
        M.append(pose(f.objet(ech=1, ao=0, angle=70), n))
    a = squelette('ver', OS)
    def teinte(x, u, z, n, m):
        if m != 'cuir_ver': return None
        r = math.hypot(x, z) + 1e-6; k = (.86 + .30 * lis(-.2, .9, z / r)) * (1 - .10 * frac(Vector((x, u, z)) * .9, 3)); v = lis(-.2, -.9, z / r); return (k * (1 + .12 * v), k * (1 + .06 * v), k)
    assembler('ver', a, M, 2400, teinte, .8, .9, None)

# ----------------------------------------------------------------------------------------------- scarabée
def scarabee():
    M = []; OS = [('racine', None, (0, 0, 1.9), (0, 1, 1.9)), ('tete', 'racine', (0, 3.35, 1.85), (0, 5, 1.8)), ('corne', 'tete', (0, 4.2, 2.3), (0, 6, 4))]
    f = Forme('ventre', 1); fuseau(f, [(3.4, 1.7, 1.2, .5), (2.4, 1.55, 2.3, .85), (.5, 1.5, 2.55, 1.0), (-1.4, 1.42, 2.15, .85), (-2.9, 1.42, 1.15, .45)], n=26, mat='chitine')
    for i in range(5): u = 1.6 - i * .75; f.tube([V(S(a_) * (2.60 - .085 * abs(i - 1.2) ** 2), u, 1.48 - C(a_) * (1.02 - .035 * abs(i - 1.2) ** 1.8)) for a_ in [(-1.4 + 2.8 * k / 14) for k in range(15)]], .06, 6, 'or', None, 1)
    M.append(pose(f.objet(ech=1, ao=0, angle=70), 'racine'))
    f = Forme('thorax', 2); fuseau(f, [(.95, 2.15, 2.65, 1.45), (1.7, 2.25, 2.78, 1.55), (2.6, 2.15, 2.50, 1.38), (3.45, 1.95, 1.85, 1.0), (3.75, 1.9, 1.3, .7)], n=34, mat='email')
    M.append(pose(chair(f, .085, 1900, 4, .5, [((0, 2.2, 3.8), (.14, 1.2, .5), (0, 0, -.12)), ((1.4, 2.4, 3.3), (.5, .5, .4), (.06, 0, .10)), ((2.6, 1.5, 2.2), (.4, .5, .4), (.14, 0, 0))]), 'racine')); b = peau(M[-1])
    def ligne(f, P, r, mat, d=.02, k=4):                                                       # filet d'or qui épouse la carapace
        Q = catmull([list(p) for p in P], k); f.tube(colle(b, Q, d), r, 7, mat, None, 1)
    def orfevre(f):
        for s in (-1, 1): ligne(f, [(s * 2.72, 1.25, 1.9), (s * 2.2, 1.12, 3.15), (s * 1.1, 1.05, 3.68), (0, 1.05, 3.80)], .10, 'or'); ligne(f, [(s * 2.62, 1.3, 1.9), (s * 2.55, 2.5, 2.1), (s * 1.8, 3.5, 2.1), (0, 3.8, 2.3)], .09, 'or')
        q = b.ray_cast(V(0, 2.05, 9), Vector((0, 0, -1))); M0 = T(0, -2.05, q[0].z - .05); f.tour([(0, 0), (.92, 0), (.98, .07), (.90, .14), (.74, .16), (.72, .10)], M0, 'or', 40)
        f.boule(1, M0 @ T(0, 0, .10, 0, 0, 0, (.70, .70, .34)), 'lueur_cyan', 3)
        for k in range(16): a_ = TAU * k / 16; f.prisme([(-.06, 0), (.06, 0), (.02, .34), (-.02, .34)], .06, M0 @ T(0, 0, .05, 0, 0, a_) @ T(0, 1.02, 0, 0), 'or', .012)
        for s in (-1, 1):                                                                     # ailes déployées gravées de part et d'autre du disque
            for k in range(5): ligne(f, [(s * .98, 2.35 - .18 * k, 3.6), (s * 1.6, 2.45 - .20 * k, 3.35), (s * (2.15 - .08 * k), 2.55 - .30 * k, 2.8)], .045 if k % 2 else .06, ('or', 'cornaline')[k % 2], .015)
    M.append(piece('orf', 'racine', orfevre))
    # élytres : deux coques striées, bordées d'or
    for s, c in ((-1, 'D'), (1, 'G')):
        n = 'elytre' + c; OS.append((n, 'racine', (s * .35, .95, 3.15), (s * .9, -3, 2.6))); f = Forme(n, 5); G = []; nu, nv = 26, 22; W = lambda v: 2.78 * (1 - .10 * v ** 2) * math.sqrt(max(0, 1 - max(0, (v - .15) / .85) ** 3.2)); H = lambda v: 1.95 * math.sqrt(max(0, 1 - max(0, (v - .05) / .95) ** 2.7))
        def pt(a, v, e=0): st = .035 * abs(S(a * 11)) ** .5 * (1 - v ** 6) * lis(0, .15, a); return V(s * (S(a) * (W(v) + e - .035 + st) + .015), 1.02 - 5.05 * v, 1.55 + C(a) * (H(v) + e - .035 + st) - .0)
        for face in (0, 1): G.append([[f.bm.verts.new(pt(PI * .54 * j / nu, i / nv * .995, -.16 * face)) for j in range(nu + 1)] for i in range(nv + 1)])
        fs = [f.bm.faces.new((G[0][i][j], G[0][i][j + 1], G[0][i + 1][j + 1], G[0][i + 1][j])) for i in range(nv) for j in range(nu)] + [f.bm.faces.new((G[1][i][j], G[1][i + 1][j], G[1][i + 1][j + 1], G[1][i][j + 1])) for i in range(nv) for j in range(nu)]
        for i in range(nv):
            for j in (0, nu): fs.append(f.bm.faces.new((G[0][i][j], G[0][i + 1][j], G[1][i + 1][j], G[1][i][j])))
        for j in range(nu):
            for i in (0, nv): fs.append(f.bm.faces.new((G[0][i][j], G[0][i][j + 1], G[1][i][j + 1], G[1][i][j])))
        bmesh.ops.recalc_face_normals(f.bm, faces=fs); f._fin(fs, 'email', 1)
        f.tube([pt(0, v / 20, .03) for v in range(20)], .075, 7, 'or', None, 1); f.tube([pt(PI * .54, v / 20, .03) for v in range(20)], .085, 7, 'or', None, 1); f.tube([pt(PI * .54 * v / 16, .015, .04) for v in range(17)], .085, 7, 'or', None, 1)
        for a_, vv in ((.62, .26), (.62, .50), (.62, .72)): p = pt(a_, vv, .05); f.boule(1, T(*p, 0, s * a_, 0, (.24 - .03 * vv, .30 - .05 * vv, .09)), 'cornaline', 2); f.tour([(.96, -.3), (1.12, 0), (.96, .5)], T(*p, 0, s * a_, 0, (.25 - .03 * vv, .31 - .05 * vv, .09)), 'or', 18)
        M.append(pose(f.objet(ech=1, ao=0, angle=55), n))
        n = 'aile' + c; OS.append((n, 'racine', (s * .55, .7, 3.0), (s * 3, -2, 3.0))); f = Forme(n, 7)                                   # ailes de gaze, repliées sous les élytres
        G = [[f.bm.verts.new(V(s * (.25 + 1.75 * S(PI * .5 * j / 6) * (1 - .35 * i / 12)), .65 - 4.1 * i / 12, 2.95 - .55 * (j / 6) ** 2 - .5 * (i / 12) ** 2)) for j in range(7)] for i in range(13)]; f._fin([f.bm.faces.new((G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j])) for i in range(12) for j in range(6)], 'membrane2', 1)
        for j in (1, 3, 5): f.tube([G[i][j].co + Vector((0, 0, .015)) for i in range(13)], [.045 * (1 - i / 15) for i in range(13)], 5, 'or', None, 1)
        M.append(pose(f.objet(ech=1, ao=0, angle=80), n))
    # tête, râteau, corne, mandibules, antennes
    f = Forme('tete', 9); fuseau(f, [(3.2, 1.75, .95, .55), (3.8, 1.80, 1.25, .72), (4.5, 1.70, 1.22, .58), (5.05, 1.55, .95, .34), (5.25, 1.5, .6, .18)], n=26, mat='email'); h = chair(f, .055, 1100, 4, .5, [((.75, 4.0, 2.3), (.3, .3, .3), (0, 0, .10))]); M.append(pose(h, 'tete')); b2 = peau(h)
    def tete(f):
        for k in range(6): a_ = (k - 2.5) * .36; f.prisme([(-.26, 0), (.26, 0), (.12, .62), (-.12, .62)], .16, T(S(a_) * 1.02, -(4.42 + C(a_) * .66), 1.52, -.10, 0, PI + a_), 'or', .05)
        for s in (-1, 1):
            q = b2.find_nearest(V(s * 1.25, 4.1, 2.0))[0]; f.boule(.27, T(*q), 'lueur_rouge', 3); f.tour([(.24, .02), (.34, .05), (.38, -.10)], T(*q) @ Vector((s * .9, -.2, .5)).to_track_quat('Z', 'Y').to_matrix().to_4x4(), 'or', 18)
            f.tube([V(s * .95, 4.7, 1.25), V(s * 1.35, 5.3, 1.10), V(s * 1.15, 5.95, 1.05), V(s * .55, 6.35, 1.05)], [.30, .26, .17, .02], 10, 'griffe', None, 1)
    M.append(piece('t', 'tete', tete))
    def corne(f):
        P = catmull([[0, 4.2, 2.15], [0, 4.75, 2.75], [0, 5.35, 3.55], [0, 5.7, 4.5], [0, 5.62, 5.35], [0, 5.35, 5.85]], 4); R = [.42 * (1 - i / 20) ** .8 + .015 for i in range(len(P))]; f.tube([V(*p) for p in P], R, 14, 'griffe', None, 1)
        for i in (1, 5, 9): p = V(*P[i]); d = (V(*P[i + 1]) - p).normalized(); f.tour([(R[i] * 1.0, -.09), (R[i] * 1.25, -.05), (R[i] * 1.25, .05), (R[i] * .98, .09)], Matrix.Translation(p) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), 'or', 18)
    M.append(piece('co', 'corne', corne))
    for s, c in ((-1, 'D'), (1, 'G')):
        n = 'antenne' + c; OS.append((n, 'tete', (s * .80, 4.55, 1.95), (s * 1.6, 5.6, 2.9)))
        def ant(f, s=s):
            f.tube([V(s * .80, 4.55, 1.95), V(s * 1.10, 5.0, 2.45), V(s * 1.35, 5.45, 2.75)], [.085, .065, .06], 7, 'griffe', None, 1)
            for k in range(4): a_ = (k - 1.5) * .28; f.tube([V(s * 1.35, 5.45, 2.75), V(s * (1.65 + .10 * k), 5.75 + S(a_) * .2, 2.95 + S(a_) * .5), V(s * (1.95 + .12 * k), 6.0 + S(a_) * .3, 3.05 + S(a_) * .95)], [.05, .09, .06], 6, 'lueur_cyan' if k in (1, 2) else 'or', None, 1, True, .5)
        M.append(piece('an', n, ant))
        for l in range(3):
            h = (1.75, 2.5 - l * 1.75, 1.35); ft = ((4.6, 4.7, 0), (5.3, .45, 0), (4.9, -3.9, 0))[l]; kn = (h[0] + (ft[0] - h[0]) * .52, h[1] + (ft[1] - h[1]) * .48, 2.75); an = (h[0] + (ft[0] - h[0]) * .84, h[1] + (ft[1] - h[1]) * .84, .62); n = f'patte{c}{l + 1}'
            OS += [(n + 'a', 'racine', (s * h[0], *h[1:]), (s * kn[0], *kn[1:])), (n + 'b', n + 'a', (s * kn[0], *kn[1:]), (s * an[0], *an[1:])), (n + 'c', n + 'b', (s * an[0], *an[1:]), (s * ft[0], *ft[1:]))]; Y = lambda p, q, t: V(s * (p[0] + (q[0] - p[0]) * t), p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t)
            def ca(f, h=h, kn=kn): f.tube([Y(h, kn, -.1), Y(h, kn, .1), Y(h, kn, .5), Y(h, kn, .92), Y(h, kn, 1.03)], [.30, .46, .50, .36, .22], 12, 'email', None, 1, True, .7); p, q = Y(h, kn, .90), Y(h, kn, .97); f.tour([(.36, -.07), (.43, -.03), (.43, .03), (.36, .07)], Matrix.Translation(p) @ (q - p).to_track_quat('Z', 'Y').to_matrix().to_4x4(), 'or', 16)
            def cb(f, kn=kn, an=an, l=l):
                f.tube([Y(kn, an, -.04), Y(kn, an, .1), Y(kn, an, .5), Y(kn, an, .88), Y(kn, an, 1.02)], [.20, .30, .34 if l == 0 else .27, .30 if l == 0 else .20, .14], 10, 'griffe', None, 1, True, .7)
                for k in range(4 if l == 0 else 3): p = Y(kn, an, .28 + .2 * k); dent(f, (p.x, -p.y, p.z), (s * .75, .6 if l == 0 else -.3, .15), .46 if l == 0 else .34, .10, 'or' if l == 0 else 'griffe', n=6)
            def cc(f, an=an, ft=ft):
                f.tube([Y(an, ft, t) for t in (-.05, .2, .4, .6, .85)], [.11, .13, .10, .12, .07], 8, 'griffe', None, 1); p = Y(an, ft, .85); [dent(f, (p.x, -p.y + e * .06, p.z), (s * .4, e * .5, -.8), .26, .045, 'griffe', n=5) for e in (-1, 1)]
            M += [piece('pa', n + 'a', ca), piece('pb', n + 'b', cb), piece('pc', n + 'c', cc)]
    a = squelette('scarabee', OS); assembler('scarabee', a, M, 2600, None, .7, 1.2)
if __name__ == '__main__':
    for g in GROUPES: vider(); YEUX.clear(); globals()[g](); exporter_os(g)
