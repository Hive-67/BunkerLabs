"""Le Destinée vu de l'extérieur : même silhouette qu'au menu, mais avec étages, tranchées, tourelles et hublots. Dessin original.
Nez vers -y (donc -z dans le jeu... l'export le tourne). Longueur environ 10 unités. Usage seul : blender -b -P destinee.py -- <sortie.glb> [détail, .8 pour le film, .3 pour le jeu]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
def largeur(pts, y):
    """Demi-largeur de la coque à la profondeur y (contour simple, bord extérieur)."""
    m = 0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if min(y0, y1) <= y <= max(y0, y1) and y0 != y1: m = max(m, x0 + (x1 - x0) * (y - y0) / (y1 - y0))
    return m
BAS = [(0, -6.2), (.28, -5.6), (.62, -3.4), (1.05, -1.2), (1.7, .6), (3.0, 2.6), (3.25, 3.5), (2.2, 3.3), (1.45, 3.9), (.7, 3.55), (0, 3.8)]
MIL = [(0, -5.3), (.22, -4.7), (.46, -2.8), (.78, -.9), (1.25, .7), (2.1, 2.3), (2.2, 2.9), (1.3, 2.9), (.8, 3.2), (0, 3.1)]
HAU = [(0, -3.9), (.17, -3.4), (.34, -1.6), (.5, .2), (.72, 1.6), (.62, 2.5), (0, 2.7)]
QUI = [(0, -4.8), (.3, -3.2), (.62, .4), (1.0, 2.4), (.5, 2.9), (0, 3.0)]
def construire(detail=1.0, graine=1947):
    R = random.Random(graine); f = Forme('destinee')
    tour = lambda p: [(-x, y) for x, y in p[::-1][:-1] if x > 0 or y == p[-1][1]] + [(x, y) for x, y in p if x > 0 or y == p[0][1]]
    def contour(p): g = [(x, y) for x, y in p]; return g + [(-x, y) for x, y in g[::-1] if x > 0]
    T = lambda z: Matrix.Translation((0, 0, z))
    f.prisme(contour(BAS), .1, 'coque', .03, T(-.12)); f.prisme(contour([(x * .985, y * .99) for x, y in BAS]), .05, 'sombre', .005, T(-.02)); f.prisme(contour([(x * .97, y * .985) for x, y in BAS]), .07, 'coque', .025, T(.03))
    f.prisme(contour(MIL), .09, 'coque', .02, T(.1)); f.prisme(contour([(x * .97, y * .99) for x, y in MIL]), .04, 'sombre', .005, T(.19)); f.prisme(contour([(x * .94, y * .98) for x, y in MIL]), .07, 'coque', .02, T(.23))
    f.prisme(contour(HAU), .12, 'coque', .025, T(.3)); f.prisme(contour([(x * .8, y * .93) for x, y in HAU]), .09, 'coque', .02, T(.42)); f.prisme(contour([(x * .5, y * .8 + .1) for x, y in HAU]), .08, 'coque', .02, T(.51))
    f.prisme(contour(QUI), .14, 'sombre', .04, T(-.26)); f.prisme(contour([(x * .6, y * .85) for x, y in QUI]), .1, 'coque', .03, T(-.36))
    # Blocs et tranchées : de plus en plus serrés vers l'arrière.
    for niveau, pts, z, n, h in ((0, BAS, .1, 420, .035), (1, MIL, .3, 380, .045), (2, HAU, .42, 160, .05), (3, [(x * .8, y * .93) for x, y in HAU], .51, 110, .06)):
        for i in range(int(n * detail)):
            y = pts[0][1] + (pts[-1][1] - pts[0][1]) * R.random() ** .75; L = largeur(pts, y) * .93
            if L < .08: continue
            x = R.uniform(0, L); l, p = R.uniform(.02, .16), R.uniform(.03, .32)
            if x + l / 2 > L: continue
            m = 'sombre' if R.random() < .28 else 'coque'; hh = h * R.uniform(.3, 1.3)
            for s in (-1, 1): f.boite(s * x, y, z - .01, l, p, hh + .01, m, .004 if l * p > .02 and detail < 1 else 0)
            if R.random() < .5: [f.boite(s * (x + l / 2), y, z + hh * .4, .006, p * .7, .008, 'hublot', 0) for s in (-1, 1)]
    # Hublots le long des tranches.
    for pts, z, n in ((BAS, -.065, 210), (BAS, .065, 170), (MIL, .145, 170), (MIL, .262, 120), (HAU, .36, 120)):
        for i in range(int(n * detail)):
            k = R.randrange(1, len(pts) - 3) if len(pts) > 6 else R.randrange(1, len(pts) - 2); (x0, y0), (x1, y1) = pts[k], pts[k + 1]; t = R.random(); a = math.atan2(y1 - y0, x1 - x0); q = .985 if z in (.065, .262) else 1.0
            for s in (-1, 1): f.boite(s * (x0 + (x1 - x0) * t) * q, (y0 + (y1 - y0) * t) * q, z, R.choice((.018, .03, .06)), .012, .009, 'hublot', 0, rot=s * a)
    # Arête, dôme, tourelles.
    for i in range(14): y = -2.6 + i * .29; f.boite(0, y, .58, .1 + R.random() * .1, .2, .05 + .08 * R.random(), 'coque' if i % 3 else 'sombre', .01)
    f.tour([(0, .92), (.18, .9), (.33, .82), (.42, .7), (.44, .58), (.5, .58), (.52, .5)], 'coque', 40, y=1.95); f.tore(0, 1.95, .6, .47, .014, 'lueur', 48, 6); f.tore(0, 1.95, .74, .4, .008, 'laiton', 40, 6); f.tour([(0, 1.02), (.05, 1.0), (.07, .9)], 'laiton', 16, y=1.95)
    for x, y, z in ((.9, .5, .3), (1.5, 1.9, .3), (2.3, 2.7, .1), (.5, -2.4, .1), (.75, -.9, .1), (1.6, 1.2, .1)):
        for s in (-1, 1): f.cyl(s * x, y, z, .07, .05, 'sombre', 16, ch=.01); f.boite(s * x, y, z + .05, .07, .09, .04, 'coque', .01); [f.cyl(s * x + d, y - .1, z + .07, .008, .16, 'laiton', 6, axe='y') for d in (-.018, .018)]
    for s in (-1, 1): f.boite(s * .16, -3.2, .3, .02, 1.6, .03, 'laiton', .004); f.boite(s * 1.0, 2.2, .3, .04, 1.0, .04, 'laiton', .006)
    # Moteurs.
    for i in range(1, 7):
        for s in (-1, 1): x = s * (.22 + i * .4); y = max(p[1] for p in BAS if True) - .3 - (.35 if i > 3 else 0); y = largeurY(x); f.boite(x, y - .05, -.09, .3, .16, .13, 'sombre', .015); f.boite(x, y + .035, -.055, .24, .02, .06, 'moteur', .004)
    f.boite(0, 3.72, -.1, .34, .2, .16, 'sombre', .02); f.boite(0, 3.83, -.06, .26, .02, .08, 'moteur', .004); return f
def largeurY(x):
    x = abs(x); pts = BAS[6:]; m = 3.3
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if min(x0, x1) <= x <= max(x0, x1) and x0 != x1: m = y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return m
if __name__ == '__main__' and ARGS and ARGS[0].endswith('.glb') and 'destinee.py' in ' '.join(sys.argv):
    vider(); M = {n: bpy.data.materials.new(n) for n in ('coque', 'sombre', 'laiton', 'hublot', 'lueur', 'moteur')}; o = construire(float(ARGS[1]) if len(ARGS) > 1 else .8).objet(M); print('TRIANGLES', sum(len(p.vertices) - 2 for p in o.data.polygons))
    bpy.ops.export_scene.gltf(filepath=ARGS[0], export_format='GLB', export_texcoords=False, export_yup=True)
