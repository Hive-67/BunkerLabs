"""Les ruines autour de la porte, sur la planète : colonnes brisées, stèles, dalles, emmarchement. Pierre taillée puis usée par le sable. Chargé par kit.py."""
import math, random, bmesh
from mathutils import Matrix, Vector, noise
pi = math.pi

def modeles(F, fin):
    R = random.Random(77)
    def user(f, force, echelle=1.7, graine=0):
        """Le vent a mangé les arêtes : on subdivise puis on déplace selon un bruit."""
        bm = f.bm; bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .3], cuts=2, use_grid_fill=True)
        for v in bm.verts:
            p = v.co * echelle + Vector((graine * 7.1, 3, graine)); d = noise.noise_vector(p) * force + noise.noise_vector(p * 3.3) * force * .35; v.co += d
        bm.normal_update()
    def fut(f, x, y, z0, z1, r, n=14):
        """Un tambour de colonne cannelé."""
        N = n * 4; pts = lambda k: r * (1 - .075 * (.5 + .5 * math.cos(k * 2 * pi / 4)))
        f.prisme([(x + pts(k) * math.cos(k * 2 * pi / N), y + pts(k) * math.sin(k * 2 * pi / N)) for k in range(N)], z1 - z0, 'roche', .02, Matrix.Translation((0, 0, z0)))
    f = F('ruine_colonne'); f.boite(0, 0, -.3, 1.5, 1.5, .55, 'roche', .05); f.cyl(0, 0, .25, .66, .22, 'roche', 28, r2=.6, ch=.04)
    z = .47
    for h, d in ((1.15, 0), (1.05, .05), (1.2, -.04)): fut(f, d, d * .6, z, z + h - .025, .5); z += h
    f.prisme([(-.45, -.4), (.3, -.45), (.48, .1), (.1, .44), (-.35, .3)], .5, 'roche', .06, Matrix.Translation((0, 0, z - .03)) @ Matrix.Rotation(.12, 4, 'X')); user(f, .035, 1.6, 1); fin(f, ao=.5, usure=.85)
    f = F('ruine_souche'); f.boite(0, 0, -.3, 1.5, 1.5, .55, 'roche', .05); f.cyl(0, 0, .25, .66, .22, 'roche', 28, r2=.6, ch=.04); fut(f, 0, 0, .47, 1.35, .5); f.prisme([(-.4, -.3), (.42, -.2), (.2, .4), (-.3, .35)], .3, 'roche', .06, Matrix.Translation((0, 0, 1.3))); user(f, .045, 1.6, 2); fin(f, ao=.5, usure=.85)
    f = F('ruine_tambour'); fut(f, 0, 0, -.6, .6, .5); f.bm.transform(Matrix.Translation((0, 0, .38)) @ Matrix.Rotation(pi / 2, 4, 'Y')); user(f, .04, 1.7, 3); fin(f, ao=.5, usure=.85)
    # Une stèle gravée : des traits creusés comme les signes de l'anneau.
    f = F('ruine_stele'); f.prisme([(-.62, -.5), (.62, -.5), (.5, 3.0), (.12, 3.35), (-.46, 2.8)], .42, 'roche', .05, Matrix.Translation((0, .21, 0)) @ Matrix.Rotation(pi / 2, 4, 'X')); user(f, .03, 1.3, 4)
    for k in range(5):
        z = .75 + k * .44
        for q in range(R.randint(3, 4)):
            a = R.choice((0, pi / 2, .8, -.8)); av = set(f.bm.faces); bmesh.ops.create_cube(f.bm, size=1); f._finir(av, 'terre', 0, 1, Matrix.Translation((R.uniform(-.14, .14), -.215, z + R.uniform(-.1, .1))) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Diagonal((.2, .012, .035, 1)))
    f.boite(0, 0, -.3, 1.7, .95, .42, 'roche', .06); fin(f, ao=.5, usure=.85)
    f = F('ruine_dalle'); f.boite(0, 0, 0, 1.7, 1.1, .34, 'roche', .05); f.boite(.25, .1, .33, 1.0, .8, .3, 'roche', .05, rot=.35); user(f, .05, 1.5, 5); fin(f, ao=.5, usure=.85)
    # L'emmarchement : trois anneaux de dalles, disjointes et ensablées.
    f = F('ruine_marches')
    for r0, r1, h, n in ((0, 1.9, .3, 1), (1.95, 3.7, .3, 14), (3.75, 5.6, .3, 22), (5.66, 7.0, .3, 28), (7.05, 8.2, .15, 32), (8.25, 9.4, .0, 36)):
        for k in range(n):
            if n > 30 and R.random() < .13: continue
            a0, a1 = 2 * pi * k / n + .012 / max(r1, 1) * 2, 2 * pi * (k + 1) / n - .012 / max(r1, 1) * 2; m = 24 if n == 1 else 4; dz = R.uniform(-.022, .012) * (1 if n > 1 else 0)
            ex = [(r1 * math.cos(a0 + (a1 - a0) * q / m), r1 * math.sin(a0 + (a1 - a0) * q / m)) for q in range(m + (0 if n == 1 else 1))]
            if n > 1: ex += [(r0 * math.cos(a1 + (a0 - a1) * q / m), r0 * math.sin(a1 + (a0 - a1) * q / m)) for q in range(m + 1)]
            f.prisme(ex, .5, 'roche', .025, Matrix.Translation((0, 0, h - .5 + dz)))
    fin(f, sol=False, ao=.2, usure=.9)
