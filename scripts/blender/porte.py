"""La porte des étoiles : un grand anneau d'acier sombre, un rotor de trente-six glyphes, neuf verrous en V, un berceau à vérins, et son estrade.
Les formes sont grandes et peu nombreuses : la porte doit se lire de loin. Une seule famille de métal, l'acier ; les lumières sont froides.
L'anneau est dans le plan xz, il fait face à -y, son centre est à l'origine. Chargé par kit.py."""
import math, bmesh
from mathutils import Matrix, Vector
pi = math.pi

def modeles(F, fin, vis, RP):
    T = 2 * pi
    def bloc(f, a, r, y, l, p, h, mat, ch=.01, incl=0):
        """Une boîte posée sur l'anneau à l'angle a (0 = en haut) : l le long du cercle, p en profondeur, h vers l'extérieur."""
        av = set(f.bm.faces); bmesh.ops.create_cube(f.bm, size=1)
        f._finir(av, mat, min(ch, l * .45, p * .45, h * .45), 1, Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, y, r)) @ Matrix.Rotation(incl, 4, 'Y') @ Matrix.Diagonal((l, p, h, 1)))
    def plaque(f, a, demi, r0, r1, y0, y1, mat, c=.012, n=4):
        """Une plaque courbe, posée devant (y < 0) et derrière : centrée sur l'angle a (0 = en haut), de y0 à y1 en épaisseur, arêtes cassées."""
        t = pi / 2 - a
        for s in (-1, 1):
            f.tour([(r0, s * y0), (r0, s * (y1 - c)), (r0 + c, s * y1), (r1 - c, s * y1), (r1, s * (y1 - c)), (r1, s * y0)], mat, n, t - demi, t + demi, axe='y', ferme=True)
    def boulon(f, a, r, y, mat='acier_clair', R=.02, ep=.02):
        for s in (-1, 1):
            av = set(f.bm.faces); bmesh.ops.create_cone(f.bm, cap_ends=True, segments=6, radius1=R, radius2=R * .8, depth=ep); f._finir(av, mat, 0, 1, Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, s * y, r)) @ Matrix.Rotation(pi / 2, 4, 'X'))
    N = 144
    # ----- Le corps : une masse d'acier, deux gradins, de grandes plaques -----
    f = F('porte_anneau')
    prof = [(RP + .31, .20), (RP + .33, .262), (RP + .41, .262), (RP + .42, .232), (RP + .70, .232), (RP + .715, .262), (RP + .77, .262), (RP + .81, .215), (RP + .81, .10), (RP + .78, .08)]
    f.tour([(r, -y) for r, y in prof] + [(r, y) for r, y in prof[::-1]], 'acier', N, axe='y', ferme=True, lisse=False)
    for i in range(36): plaque(f, (i + .5) * T / 36, T / 72 * .94, RP + .325, RP + .405, .25, .318, 'acier_clair' if i % 4 == 1 else 'acier', .014, 3)   # la margelle, au bord des glyphes
    for q in range(9):
        c = (q + .5) * T / 9
        for e in (-1, 1):
            a = c + e * .118; plaque(f, a, .108, RP + .435, RP + .69, .22, .30, 'acier', .016, 5); plaque(f, a + e * .008, .07, RP + .50, RP + .625, .295, .309, 'fonce', .004, 4); plaque(f, a + e * .008, .058, RP + .535, RP + .59, .300, .318, 'acier', .005, 4)
            for b in (-.088, .088):
                for r in (RP + .468, RP + .657): boulon(f, a + b, r, .305, R=.014)
        plaque(f, c, .005, RP + .43, RP + .70, .22, .27, 'fonce', .002, 1)
        for e in (-.2, 0, .2): bloc(f, c + e, RP + .80, 0, .30 if e == 0 else .2, .56 if e == 0 else .5, .1, 'acier', .022)   # des mâchoires qui serrent les deux moitiés de l'anneau
        for e in (-.2, .2): bloc(f, c + e, RP + .855, 0, .09, .3, .04, 'fonce', .008)
        bloc(f, c, RP + .86, 0, .16, .34, .05, 'acier_clair', .012)
        for s in (-1, 1): f.tore(0, s * .16, 0, RP + .825, .022, 'cable', 8, 6, axe='y', a0=pi / 2 - c - .3, a1=pi / 2 - c + .3)
    fin(f, sol=False, ao=.2, usure=.7)
    # ----- Le rotor : l'alésage lisse et les trente-six cloisons des glyphes -----
    f = F('porte_rotor')
    f.tour([(RP + .03, -.226), (RP - .02, -.226), (RP - .045, -.20), (RP - .045, -.15), (RP - .012, -.13), (RP - .012, .13), (RP - .045, .15), (RP - .045, .20), (RP - .02, .226), (RP + .03, .226)], 'acier', N, axe='y')
    for i in range(36):
        a = i * T / 36
        for s in (-1, 1): bloc(f, a, RP + .165, s * .258, .024, .034, .30, 'acier', .006); bloc(f, a, RP + .012, s * .226, .07, .03, .04, 'acier_clair', .008)
        bloc(f, a, RP - .012, 0, .10, .2, .028, 'fonce', .008); plaque(f, a + T / 72, T / 72 * .55, RP - .005, RP + .022, .20, .236, 'fonce', .003, 2)
    fin(f, sol=False, ao=.14, usure=.72)
    # ----- Un verrou : un grand V d'acier, un V de lumière, un coin central qui avance quand il se ferme. Posé en haut -----
    f = F('chevron')
    def pan(pts, p, mat, ch, y=0): f.prisme([(x, RP + z) for x, z in pts], p, mat, ch, Matrix.Translation((0, y + p / 2, 0)) @ Matrix.Rotation(pi / 2, 4, 'X'))
    def deux(pts, p, mat, ch): pan(pts, p, mat, ch); pan([(-x, z) for x, z in pts[::-1]], p, mat, ch)
    pan([(-.10, .27), (.10, .27), (.385, .90), (-.385, .90)], .70, 'acier', .022)                                    # le socle
    deux([(.085, .25), (.125, .25), (.43, .915), (.335, .915)], .80, 'acier_clair', .014)                          # les deux bras du V
    pan([(-.125, .20), (.125, .20), (.145, .285), (-.145, .285)], .80, 'acier_clair', .014)                         # la pointe
    deux([(.052, .315), (.098, .315), (.315, .85), (.235, .85)], .745, 'feu', .004)                                # la lumière suit le V
    pan([(-.052, .315), (.052, .315), (.075, .372), (-.075, .372)], .745, 'feu', .004)
    pan([(-.05, .43), (.05, .43), (.205, .86), (-.205, .86)], .84, 'acier', .02); pan([(-.034, .50), (.034, .50), (.135, .80), (-.135, .80)], .87, 'fonce', .012)  # le coin central
    pan([(-.02, .60), (.02, .60), (.052, .74), (-.052, .74)], .895, 'feu', .004)
    pan([(-.40, .90), (.40, .90), (.33, 1.0), (-.33, 1.0)], .62, 'acier', .025); pan([(-.17, 1.0), (.17, 1.0), (.13, 1.045), (-.13, 1.045)], .4, 'fonce', .012)
    for s in (-1, 1):
        for q in (-1, 1): f.cyl(q * .30, s * .318, RP + .95, .026, .04, 'acier_clair', 6, axe='y'); f.cyl(q * .36, s * .16, RP + .74, .034, .2, 'acier', 12); f.cyl(q * .36, s * .16, RP + .62, .02, .2, 'acier_clair', 10)
    fin(f, sol=False, ao=.14, usure=.72)
    # ----- Le berceau, côté droit : deux joues d'acier où l'anneau glisse, des vérins, des gaines -----
    f = F('berceau')
    dos = lambda pts, p, mat, ch, y: f.prisme(pts, p, mat, ch, Matrix.Translation((0, y + p, 0)) @ Matrix.Rotation(pi / 2, 4, 'X'))
    dos([(1.3, 0), (4.35, 0), (4.35, .42), (4.05, .74), (3.86, 1.3), (3.80, 2.0), (3.62, 2.3), (3.30, 2.3), (3.06, 1.6), (2.62, .98), (2.05, .52)], .96, 'acier', .045, -.48)
    for s in (-1, 1):
        o = s * .48
        dos([(1.75, .12), (4.15, .12), (4.12, .38), (3.88, .68), (3.68, 1.28), (3.62, 1.92), (3.52, 2.12), (3.38, 2.1), (3.18, 1.52), (2.74, .9), (2.2, .46)], .09, 'acier', .022, o - .045 + s * .035)
        dos([(2.55, .22), (3.9, .22), (3.7, .62), (3.5, 1.2), (3.36, 1.2), (2.98, .74)], .05, 'fonce', .012, o - .025 + s * .085)
        dos([(3.42, 1.32), (3.56, 1.32), (3.51, 1.9), (3.44, 1.9)], .03, 'glace', .004, o - .015 + s * .085)         # une veilleuse froide sur chaque joue
        for x, z in ((1.98, .22), (2.42, .52), (2.86, .92), (3.26, 1.56), (4.0, .3), (3.78, .78), (3.6, 1.72)): f.cyl(x, o + s * .085, z, .036, .05, 'acier_clair', 6, axe='y')
        for i in range(4): f.boite(2.92 + i * .2, o + s * .1, .3, .1, .05, .16 + .05 * i, 'acier', .012)
        f.tube([(1.75, s * .7, .06), (2.28, s * .66, .56)], .085, 'acier', 14, 1); f.tube([(2.22, s * .664, .5), (2.56, s * .62, .86)], .05, 'acier_clair', 12, 1); f.boite(1.72, s * .7, 0, .34, .3, .12, 'acier', .03); f.boite(2.58, s * .6, .78, .2, .2, .18, 'acier', .03)
        f.tube([(4.2, s * .3, .35), (4.42, s * .34, .9), (4.12, s * .34, 1.4), (3.84, s * .3, 1.9)], .058, 'cable', 10, 6); f.tube([(4.25, s * .12, .35), (4.56, s * .15, .85), (4.2, s * .15, 1.5), (3.84, s * .12, 2.1)], .042, 'cable', 10, 6)
    f.boite(3.50, 0, 2.27, .44, 1.12, .11, 'acier_clair', .025); f.boite(2.85, 0, 0, 3.2, 1.5, .1, 'fonce', .02); f.boite(4.25, 0, .1, .34, .9, .62, 'acier', .035)
    fin(f, ao=.5, usure=.7)
    # ----- L'estrade : un pont de plaques et de caillebotis, une rampe, deux marches. Origine : le pied de la porte, au sol -----
    f = F('estrade')
    AV, AR, L, H = -2.4, 3.0, 4.7, .3                                                                              # le jeu connaît ces mesures (solEn dans vaisseau.js)
    f.boite(0, (AV + AR) / 2, 0, 2 * L - .16, AR - AV - .16, H - .05, 'fonce', .01)
    for i in range(6):
        x = (i - 2.5) * (2 * L / 6)
        for j, (y0, y1) in enumerate(((-2.4, -.95), (-.95, .6), (.6, 3.0))):
            if j == 0 and i in (2, 3): continue
            f.boite(x, (y0 + y1) / 2, H - .055, 2 * L / 6 - .018, y1 - y0 - .018, .055, 'acier', .012)
            for u in (-1, 1):
                for v in (-1, 1): f.cyl(x + u * (L / 6 - .09), (y0 + y1) / 2 + v * ((y1 - y0) / 2 - .09), H, .018, .008, 'acier_clair', 6)
    for k in range(27): f.boite((k - 13) * .115, -1.675, H - .05, .03, 1.42, .05, 'acier_clair', .005)                      # un caillebotis devant la porte
    for y in (-2.36, -1.92, -1.44, -.99): f.boite(0, y, H - .055, 3.12, .035, .054, 'acier', .006)
    f.boite(0, AV + .03, H - .11, 2 * L, .12, .12, 'acier_clair', .02)                                                  # le nez de l'estrade
    for s in (-1, 1):
        f.boite(s * (L - .05), (AV + AR) / 2, H - .11, .12, AR - AV, .12, 'acier_clair', .02)
        for i in range(4): f.boite(s * (2.45 + i * .62), AV + .05, .05, .5, .06, .11, 'acier', .012)
        f.boite(s * 3.4, AV + .025, H - .135, 2.5, .03, .018, 'glace', .003)
        # Deux marches de chaque côté de la rampe.
        f.boite(s * 3.4, AV - .16, 0, 2.5, .34, .15, 'acier', .016); f.boite(s * 3.4, AV - .31, .125, 2.5, .04, .03, 'acier_clair', .008)
        for i in range(2): f.boite(s * (2.8 + i * 1.2), AV - .335, .03, 1.0, .02, .07, 'fonce', .005)
    # La rampe : de longues lattes entre deux joues.
    P, W = 3.0, 2.1; pente = math.atan2(H, P); lg = math.hypot(H, P)
    def rampe(x, l, e, d, mat, ch, y0=0., y1=1.):
        """Une latte couchée sur la pente ; y0 et y1 vont de 0 (en haut) à 1 (en bas), d est la hauteur au-dessus de la pente."""
        m = (y0 + y1) / 2; av = set(f.bm.faces); bmesh.ops.create_cube(f.bm, size=1)
        f._finir(av, mat, min(ch, l * .45, e * .45), 1, Matrix.Translation((x, AV - P * m, H * (1 - m))) @ Matrix.Rotation(pente, 4, 'X') @ Matrix.Translation((0, 0, d - e / 2)) @ Matrix.Diagonal((l, lg * (y1 - y0), e, 1)))
    f.prisme([(-P + .02, 0), (0, 0), (0, H - .06)], 2 * W - .1, 'fonce', 0, Matrix.Translation((-W + .05, AV, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    for k in range(5):
        for j in range(4): rampe((k - 2) * .79, .77, .05, 0, 'acier', .012, j / 4 + .003, (j + 1) / 4 - .003)
        for j in range(12): rampe((k - 2) * .79, .56, .02, .008, 'acier_clair', .006, (j + .42) / 12, (j + .58) / 12)     # des nervures pour ne pas glisser
    for s in (-1, 1): rampe(s * (W - .03), .14, .16, .06, 'acier_clair', .025); rampe(s * (W - .15), .03, .02, .012, 'glace', .003, .03, .97)
    fin(f, ao=.35, usure=.74)
