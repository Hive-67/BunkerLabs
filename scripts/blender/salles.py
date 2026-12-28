"""Les grandes formes des salles : ce qu'on voit de loin, avant les détails. Chargé par kit.py.
La salle d'embarquement : colonnes courbes, verrière, galerie, piliers de lumière derrière la porte. Les couloirs : une voûte et ses arceaux.
L'avant d'un objet regarde vers -y ; un objet posé contre un mur a son dos vers +y."""
import math
from mathutils import Matrix
pi = math.pi

def modeles(F, fin, vis, grille):
    COTE = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # un contour (profondeur, hauteur) étiré dans la largeur
    def flanc(f, pts, x, l, mat, ch): f.prisme(pts, l, mat, ch, Matrix.Translation((x - l / 2, 0, 0)) @ COTE)
    # ----- La colonne : elle sort du mur, monte droit, puis se courbe vers le milieu du plafond (7,4 m) -----
    f = F('colonne'); D = .40                                                      # le pied fait 0,8 m de profondeur ; le mur est à y = +0,4
    def courbe(avance, creux=0.):
        """Le bord avant de la colonne, du sol au plafond : (y, z). avance : de combien il sort en plus."""
        p = [(-D - avance, 0), (-D - avance, .42), (-D + .12 - avance, .60), (-D + .20 - avance, 3.3)]
        for k in range(1, 9): a = k / 8 * pi / 2; p.append((-D + .20 - avance - 2.35 * (1 - math.cos(a)), 3.3 + (3.98 - creux) * math.sin(a)))
        return p
    flanc(f, [(D, 0)] + courbe(0) + [(-D + .20 - 2.35, 7.4), (D, 7.4)], 0, .52, 'acier', .03)
    for s in (-1, 1):
        flanc(f, [(D, 0)] + courbe(-.10) + [(-D + .30 - 2.2, 7.4), (D, 7.4)], s * .36, .16, 'fonce', .012)
        flanc(f, [(D, 0), (-D - .06, 0), (-D - .06, .50), (-D + .10, .70), (D, .70)], s * .42, .14, 'acier_clair', .02)
        f.boite(s * .19, -.235, .9, .05, .03, 2.3, 'acier_clair', .01)
        for z in (1.05, 2.0, 2.95): f.cyl(s * .36, -.17, z, .02, .04, 'acier_clair', 6, axe='y')
    f.boite(0, -.215, .95, .16, .03, 2.2, 'fonce', .008); f.boite(0, -.236, 1.05, .045, .016, 2.0, 'ambre', .004)          # la veilleuse verticale
    for z in (.78, 3.28): f.boite(0, -.23, z, .62, .12, .13, 'acier_clair', .025)
    for k in range(5): a = (k + .8) / 6 * pi / 2; f.boite(0, -D + .185 - 2.35 * (1 - math.cos(a)), 3.3 + 3.94 * math.sin(a), .66, .1, .16, 'acier_clair', .02, incl=-(pi / 2 - a) * 0 - a)
    for s in (-1, 1): f.tube([(s * .47, .1, .2), (s * .48, .06, 2.4), (s * .47, .02, 3.6), (s * .46, -.35, 5.3), (s * .46, -1.2, 6.7)], .035, 'cable', 8, 6)
    fin(f, ao=.5, usure=.7)
    # ----- Un pilier de lumière, de chaque côté derrière la porte -----
    f = F('pylone')
    flanc(f, [(.45, 0), (-.5, 0), (-.5, .5), (-.32, .8), (-.12, 6.2), (.0, 6.7), (.45, 6.7)], 0, .9, 'acier', .035)
    flanc(f, [(.45, 0), (-.56, 0), (-.56, .4), (-.38, .72), (.45, .72)], 0, 1.16, 'fonce', .03)
    for s in (-1, 1):
        flanc(f, [(.45, .72), (-.41, .72), (-.20, 6.3), (.45, 6.3)], s * .36, .14, 'acier_clair', .02); flanc(f, [(-.36, 1.0), (-.372, 1.0), (-.16, 6.0), (-.148, 6.0)], s * .19, .05, 'glace', 0)
    for k in range(7): z = 1.2 + k * .7; f.boite(0, -.335 + .037 * (z - .8), z, .26, .06, .42, 'fonce', .012, incl=-.037); f.boite(0, -.365 + .037 * (z - .8), z + .08, .16, .03, .05, 'acier_clair', .006, incl=-.037)
    fin(f, ao=.5, usure=.7)
    # ----- La galerie, sur tout le mur du fond : 17,6 m de long, le plancher à 3,4 m. Origine : au milieu, contre le mur -----
    f = F('galerie'); L, P, Z = 17.6, 2.5, 3.4
    f.boite(0, -P / 2, Z - .14, L, P, .14, 'fonce', .01); f.boite(0, -P + .06, Z - .42, L, .16, .46, 'acier', .035); f.boite(0, -P - .03, Z - .30, L, .05, .16, 'acier_clair', .012); f.boite(0, -P + .12, Z - .45, L - .4, .06, .03, 'ambre', .004)
    for i in range(9): f.boite((i - 4) * L / 9, -P / 2 + .06, Z - .01, L / 9 - .03, P - .24, .03, 'acier', .01)
    for i in range(7):
        x = (i - 3) * (L - .8) / 6
        f.prisme([(0, Z - .15), (-P + .1, Z - .15), (-P + .1, Z - .34), (-.45, Z - 1.35), (0, Z - 1.5)], .16, 'acier', .02, Matrix.Translation((x - .08, 0, 0)) @ COTE); f.boite(x, -.06, Z - 1.7, .3, .12, .34, 'acier_clair', .02)
        f.cyl(x, -1.3, Z - .72, .05, .22, 'fonce', 10, axe='x')
    n = 24
    for i in range(n + 1): x = (i / n - .5) * (L - .1); f.boite(x, -P + .05, Z + .02, .05 if i % 4 else .11, .07, 1.06, 'acier' if i % 4 else 'acier_clair', .01)
    f.boite(0, -P + .05, Z + 1.05, L, .11, .07, 'acier_clair', .02); f.boite(0, -P + .05, Z + .62, L, .04, .04, 'acier', .008); f.boite(0, -P + .05, Z + .30, L, .04, .04, 'acier', .008)
    for i in range(6): f.boite((i - 2.5) * L / 6, -P + .055, Z + .10, L / 6 - .5, .03, .46, 'fonce', .01)
    # En haut, une porte condamnée et ses deux veilleuses.
    f.boite(0, -.08, Z, 2.5, .16, 2.6, 'acier', .03); f.boite(0, -.17, Z + .02, 1.8, .06, 2.2, 'fonce', .02); f.boite(0, -.205, Z + .1, .05, .03, 2.0, 'acier_clair', .006)
    for s in (-1, 1): f.boite(s * 1.08, -.17, Z + .5, .05, .02, 1.3, 'ambre', .004); f.boite(s * .46, -.21, Z + 1.0, .5, .03, .1, 'acier', .012)
    # Une échelle, à un bout.
    for s in (-1, 1): f.cyl(L / 2 - 1.15 + s * .24, -P - .09, 0, .028, Z + 1.0, 'acier_clair', 8)
    for k in range(14): f.cyl(L / 2 - 1.15, -P - .09, .28 + k * .27, .016, .48, 'acier', 6, axe='x')
    fin(f, ao=.6, usure=.72)
    # ----- La verrière : un puits de 6 x 10 m dans le plafond. Origine : son milieu, au niveau du plafond ; le ciel est posé par le jeu, à +1,1 m -----
    f = F('verriere'); A, B, H = 3.0, 5.0, 1.1
    for s in (-1, 1):
        f.boite(s * (A + .06), 0, -.06, .3, 2 * B + .5, H + .2, 'acier', .03); f.boite(0, s * (B + .06), -.06, 2 * A, .3, H + .2, 'acier', .03)
        f.boite(s * (A - .12), 0, -.10, .12, 2 * B - .1, .12, 'acier_clair', .02); f.boite(0, s * (B - .12), -.10, 2 * A - .1, .12, .12, 'acier_clair', .02)
        f.boite(s * (A - .10), 0, .30, .02, 2 * B - .8, .035, 'glace', .003)
    for i in range(1, 4): f.boite(0, (i / 4 - .5) * 2 * B, .62, 2 * A, .16, .46, 'acier', .025); f.boite(0, (i / 4 - .5) * 2 * B, .56, 2 * A, .07, .07, 'acier_clair', .012)
    for s in (-1, 1): f.boite(s * A / 3, 0, .70, .10, 2 * B, .36, 'acier', .018)
    fin(f, sol=False, ao=.5, usure=.72)
    # ----- La voûte des couloirs : un module de 2 m, du mur (2,84 m) au plafond (3,8 m). Dos au mur, à y = 0 -----
    f = F('voute'); z0, z1, p = 2.84, 3.8, .98
    pente = math.atan2(z1 - z0, p); lg = math.hypot(z1 - z0, p)
    def latte(x, l, u0, u1, d, e, mat, ch=.012):
        """Une plaque couchée sur la pente : u de 0 (au mur) à 1 (au plafond) ; d : de combien elle sort vers la salle."""
        m = (u0 + u1) / 2; av = set(f.bm.faces)
        import bmesh; bmesh.ops.create_cube(f.bm, size=1)
        f._finir(av, mat, min(ch, l * .45, e * .45), 1, Matrix.Translation((x, -p * m, z0 + (z1 - z0) * m)) @ Matrix.Rotation(-pente, 4, 'X') @ Matrix.Translation((0, 0, -d + e / 2)) @ Matrix.Diagonal((l, lg * (u1 - u0), e, 1)))
    latte(0, 2, 0, 1, -.02, .05, 'fonce', .004)
    for s in (-1, 1): latte(s * .49, .90, .13, .80, .05, .07, 'acier', .022); latte(s * .49, .62, .26, .66, .065, .03, 'fonce', .01)
    for k in range(4): latte(.49, .52, .31 + k * .085, .345 + k * .085, .085, .025, 'acier_clair', .006)
    latte(0, 2, .84, .97, .03, .06, 'fonce', .01); latte(0, 1.7, .885, .925, .038, .02, 'ambre', .003)                      # une ligne de lumière le long du plafond
    f.boite(0, -.07, z0 - .10, 2, .14, .16, 'acier_clair', .025); f.cyl(0, -.17, z0 + .10, .04, 2, 'cuivre', 10, axe='x'); f.cyl(0, -.25, z0 + .13, .028, 2, 'cable', 8, axe='x')
    fin(f, sol=False, ao=.4, usure=.72)
    # Un arceau : un contrefort sur le mur, et la branche qui suit la voûte.
    f = F('arceau')
    f.boite(0, -.09, 0, .46, .20, .34, 'fonce', .025); f.boite(0, -.08, .3, .34, .16, 2.5, 'acier', .025); f.boite(0, -.17, .5, .09, .03, 1.9, 'fonce', .008)
    latte(0, .40, -.04, 1.03, .16, .20, 'acier', .03); latte(0, .16, .06, .94, .185, .04, 'fonce', .01); f.boite(0, -.12, 2.70, .48, .26, .24, 'acier_clair', .035)
    for s in (-1, 1):
        for u in (.12, .5, .88): latte(s * .15, .05, u - .02, u + .02, .175, .03, 'acier_clair', .008)
    fin(f, ao=.4, usure=.72)
    # Le bas d'un mur calme : une grande plaque de deux mètres, sans rien (pour reposer l'œil).
    f = F('relief_g'); f.boite(0, -.075, 0, 2, .15, .16, 'fonce', .02); f.boite(0, -.05, .16, 2, .1, .07, 'metal', .015); f.boite(0, -.06, 2.62, 2, .12, .1, 'metal', .02); f.boite(0, -.045, 2.72, 2, .09, .3, 'fonce', .015); f.boite(0, -.1, 3.02, 2, .2, .18, 'metal', .03)
    f.boite(0, -.035, .28, 1.92, .07, .80, 'metal', .035); f.boite(0, -.008, 1.24, 1.92, .016, 1.24, 'metal', .006); f.boite(0, -.012, 1.12, 2, .024, .05, 'fonce', .006)
    for x in (-.86, .86): f.boite(x, -.075, .40, .05, .02, .56, 'fonce', .006)
    fin(f)
