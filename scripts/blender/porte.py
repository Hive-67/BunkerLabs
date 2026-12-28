"""La porte des étoiles. Dessin original : un anneau à gradins, un rotor gravé, neuf verrous mécaniques, un berceau à vérins.
L'anneau est dans le plan xz, il fait face à -y, son centre est à l'origine. Chargé par kit.py."""
import math, bmesh
from mathutils import Matrix, Vector
pi = math.pi

def modeles(F, fin, vis, RP):
    def bloc(f, a, r, y, l, p, h, mat, ch=.01, incl=0):
        """Une boîte posée sur l'anneau à l'angle a (0 = en haut) : l le long du cercle, p en profondeur, h vers l'extérieur."""
        av = set(f.bm.faces); bmesh.ops.create_cube(f.bm, size=1)
        f._finir(av, mat, min(ch, l * .45, p * .45, h * .45), 1, Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, y, r)) @ Matrix.Rotation(incl, 4, 'Y') @ Matrix.Diagonal((l, p, h, 1)))
    def arc(f, r, y, ep, a0, a1, mat, n=10, m=8):
        f.tore(0, y, 0, r, ep, mat, n, m, axe='y', a0=a0, a1=a1)
    N = 108
    # ----- Le corps fixe : quatre gradins de chaque côté -----
    f = F('porte_anneau')
    prof = [(RP + .30, .235), (RP + .345, .30), (RP + .43, .30), (RP + .435, .27), (RP + .53, .27), (RP + .535, .315), (RP + .60, .315), (RP + .635, .27), (RP + .67, .27), (RP + .70, .22), (RP + .74, .20), (RP + .745, .1)]
    f.tour([(r, -y) for r, y in prof] + [(r, y) for r, y in prof[::-1]], 'metal', N, axe='y', ferme=True, lisse=False)
    for s in (-1, 1):
        f.tore(0, s * .30, 0, RP + .355, .016, 'laiton', N, 6, axe='y'); f.tore(0, s * .312, 0, RP + .567, .014, 'laiton', N, 6, axe='y'); f.tore(0, s * .235, 0, RP + .70, .02, 'cuivre', N, 6, axe='y')
    for q in range(9):
        c = q * 2 * pi / 9
        for s in (-1, 1):
            # Entre deux verrous : plaques gravées dans la gorge, ouïes, boulons, une gaine qui court.
            for i in range(7):
                a = c + (i - 3) * .066 + pi / 9
                bloc(f, a, RP + .483, s * .272, .15, .03, .062, ('clair', 'fonce', 'metal')[(i + q) % 3], .008)
                if i % 2 == 0: bloc(f, a, RP + .483, s * .29, .06, .014, .02, 'laiton', .003)
            for i in range(12):
                a = c + (i - 5.5) * .04 + pi / 9; bloc(f, a, RP + .655, s * .272, .018, .035, .05, 'fonce' if i % 3 else 'clair', .004)
            for i in range(5):
                a = c + (i - 2) * .1 + pi / 9; av = set(f.bm.faces); bmesh.ops.create_cone(f.bm, cap_ends=True, segments=6, radius1=.017, radius2=.013, depth=.02); f._finir(av, 'laiton', 0, 1, Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, s * .306, RP + .39)) @ Matrix.Rotation(pi / 2, 4, 'X'))
            # l'angle de tour() part de +x ; on convertit
            t = pi / 2 - (c + pi / 9); arc(f, RP + .775, s * .1, .024, t - .2, t + .2, 'cuivre', 12); arc(f, RP + .77, s * .045, .015, t - .22, t + .22, 'cable', 12, 6)
            for e in (-.17, 0, .17): bloc(f, c + pi / 9 + e, RP + .775, s * .08, .05, .13, .075, 'metal', .01)
        bloc(f, c + pi / 9, RP + .77, 0, .26, .2, .09, 'metal', .02); bloc(f, c + pi / 9, RP + .82, 0, .14, .12, .03, 'fonce', .008)
        for e in (-.1, .1): bloc(f, c + pi / 9 + e, RP + .755, 0, .07, .3, .05, 'clair', .012)
    fin(f, sol=False, ao=.16, usure=.62)
    # ----- Le rotor : l'alésage, trente-six cloisons, une crémaillère -----
    f = F('porte_rotor')
    f.tour([(RP + .02, -.215), (RP - .03, -.20), (RP - .035, -.15), (RP - .005, -.14), (RP - .005, .14), (RP - .035, .15), (RP - .03, .20), (RP + .02, .215)], 'metal', N, axe='y')
    for s in (-1, 1): f.tore(0, s * .212, 0, RP - .012, .011, 'laiton', N, 6, axe='y')
    for i in range(36):
        a = i * pi / 18
        for s in (-1, 1):
            bloc(f, a, RP + .155, s * .262, .022, .03, .30, 'laiton', .004, 0) ; bloc(f, a, RP + .285, s * .296, .06, .03, .035, 'clair', .006); bloc(f, a, RP + .03, s * .222, .05, .03, .03, 'clair', .006)
    for i in range(72): bloc(f, i * pi / 36 + pi / 72, RP - .004, 0, .07, .2, .03, 'fonce' if i % 2 else 'clair', .006)
    fin(f, sol=False, ao=.12, usure=.66)
    # ----- Un verrou (chevron) : posé en haut -----
    f = F('chevron')
    def coin(h0, h1, l0, l1, p, mat, ch, y=0): f.prisme([(-l0, RP + h0), (l0, RP + h0), (l1, RP + h1), (-l1, RP + h1)], p, mat, ch, Matrix.Translation((0, y + p / 2, 0)) @ Matrix.Rotation(pi / 2, 4, 'X'))
    coin(.33, .92, .15, .33, .70, 'metal', .025); coin(.30, .86, .11, .265, .76, 'laiton', .018); coin(.34, .82, .085, .215, .80, 'fonce', .012)
    coin(.41, .76, .062, .15, .835, 'feu', .012)                       # la lentille
    coin(.02, .34, .018, .10, .60, 'metal', .015); coin(.06, .30, .012, .058, .645, 'laiton', .01); coin(.12, .27, .008, .03, .67, 'feu', .005)   # le doigt qui descend sur les glyphes
    coin(.90, 1.02, .30, .24, .52, 'metal', .03); coin(1.02, 1.07, .16, .12, .34, 'fonce', .015)
    for s in (-1, 1):
        for q in (-1, 1):
            f.boite(q * .2, s * .395, RP + .5, .035, .03, .3, 'laiton', .008, rot=0); f.boite(q * .115, s * .41, RP + .775, .06, .03, .05, 'clair', .008)
            f.cyl(q * .235, s * .372, RP + .84, .028, .05, 'clair', 10, axe='y'); f.cyl(q * .235, s * .395, RP + .84, .014, .03, 'fonce', 8, axe='y'); f.cyl(q * .3, s * .2, RP + .6, .03, .36, 'metal', 10); f.cyl(q * .3, s * .2, RP + .5, .019, .2, 'clair', 8)
            f.tube([(q * .27, s * .24, RP + .96), (q * .36, s * .27, RP + .88), (q * .37, s * .24, RP + .74), (q * .33, s * .2, RP + .64)], .016, 'cable', 6, 4)
        f.boite(0, s * .425, RP + .8, .1, .02, .022, 'laiton', .004)
    fin(f, sol=False, ao=.14, usure=.66)
    # ----- Le berceau, côté droit -----
    f = F('berceau')
    dos = lambda pts, p, mat, ch, y: f.prisme(pts, p, mat, ch, Matrix.Translation((0, y + p, 0)) @ Matrix.Rotation(pi / 2, 4, 'X'))
    dos([(1.45, 0), (4.2, 0), (4.2, .3), (3.95, .62), (3.62, 1.2), (3.55, 2.2), (3.42, 2.45), (3.18, 2.45), (3.10, 1.75), (2.68, 1.0), (2.1, .5)], .92, 'metal', .04, -.46)
    for s in (-1, 1):
        y = s * .46 - (.05 if s > 0 else .03); dos([(1.8, .1), (3.95, .1), (3.8, .5), (3.46, 1.15), (3.4, 2.1), (3.27, 2.2), (3.2, 1.68), (2.76, .92), (2.2, .42)], .08, 'fonce', .015, y - .0)
        o = s * .52; f.boite(3.3, o, .2, .95, .05, .26, 'metal', .02); f.boite(3.3, o + s * .03, .25, .78, .02, .05, 'ambre', .005)
        for i in range(5): f.boite(3.02 + i * .14, o + s * .025, .34, .08, .03, .08, 'clair', .008)
        f.boite(3.33, o, 1.25, .1, .06, .75, 'laiton', .015); f.boite(3.33, o + s * .03, 1.35, .035, .02, .55, 'ambre', .005)
        for x, z in ((2.05, .2), (2.5, .22), (2.62, .7), (3.02, 1.22), (3.72, .55), (3.52, 1.08)): f.cyl(x, o - s * .01, z, .035, .05, 'laiton', 8, axe='y')
        # Un vérin qui soutient l'anneau.
        f.tube([(2.0, s * .3, .12), (2.35, s * .3, .62)], .075, 'metal', 14, 1); f.tube([(2.3, s * .3, .55), (2.52, s * .3, .86)], .045, 'clair', 12, 1)
        f.tube([(4.05, s * .3, .25), (4.28, s * .34, .8), (3.95, s * .34, 1.3), (3.66, s * .3, 1.9)], .055, 'cable', 10, 6); f.tube([(4.1, s * .15, .25), (4.4, s * .18, .75), (4.02, s * .18, 1.4), (3.66, s * .15, 2.05)], .04, 'cuivre', 10, 6)
    f.boite(3.32, 0, 2.42, .42, 1.06, .1, 'laiton', .02); f.boite(2.85, 0, 0, 2.9, 1.3, .09, 'fonce', .02); f.boite(2.85, 0, .09, 2.75, 1.16, .03, 'laiton', .008); f.boite(4.1, 0, .1, .3, .8, .5, 'metal', .03)
    fin(f, ao=.45)
