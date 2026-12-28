"""Le relief des salles, vu de l'intérieur : panneaux de mur, corniches, plafonds. Chargé par kit.py.
Un panneau fait 2 m de large sur 3,2 m de haut ; son dos est à y = 0 et il sort vers -y (vers la salle).
Entre 1,15 m et 2,55 m le relief reste presque plat : c'est là que se posent lampes, écrans et dessins."""
import math

def modeles(F, fin, vis, grille):
    def cadre(f, x0, x1, z0, z1, e=.05, p=.05, mat='metal'):
        l = x1 - x0; h = z1 - z0; cx = (x0 + x1) / 2
        f.boite(cx, -p / 2, z0, l, p, e, mat, .008); f.boite(cx, -p / 2, z1 - e, l, p, e, mat, .008)
        for x in (x0 + e / 2, x1 - e / 2): f.boite(x, -p / 2, z0, e, p, h, mat, .008)
    def socle(f):
        # Plinthe en marche, avec sa veilleuse, et bandeau du haut avec ses gaines.
        f.boite(0, -.075, 0, 2, .15, .16, 'fonce', .02); f.boite(0, -.05, .16, 2, .1, .07, 'metal', .015)
        f.boite(0, -.06, 2.62, 2, .12, .1, 'metal', .02); f.boite(0, -.045, 2.72, 2, .09, .3, 'fonce', .015); f.boite(0, -.1, 3.02, 2, .2, .18, 'metal', .03)
        for y, z, r, m in ((-.13, 2.82, .035, 'cuivre'), (-.12, 2.92, .025, 'laiton')): f.cyl(0, y, z, r, 2, m, 10, axe='x')
        for x in (-.8, .8): f.boite(x, -.13, 2.77, .06, .12, .2, 'metal', .01)
        f.boite(0, -.012, 1.12, 2, .024, .05, 'laiton', .006); f.boite(0, -.008, 2.52, 2, .016, .035, 'laiton', .004)
    def milieu(f, joints=(-.98, 0, .98)):
        for x in joints: f.boite(x, -.006, 1.2, .03, .012, 1.3, 'fonce', .003)
        for a, b in zip(joints, joints[1:]): vis(f, [(a + .09, 1.26), (b - .09, 1.26), (a + .09, 2.44), (b - .09, 2.44)], y=-.006, r=.011)
    # A : deux grands caissons, des ouïes.
    f = F('relief_a'); socle(f); milieu(f)
    for s in (-1, 1):
        x = s * .49; f.boite(x, -.03, .3, .86, .06, .74, 'metal', .025); f.boite(x, -.065, .37, .7, .03, .6, 'fonce', .012)
        for k in range(6): f.boite(x, -.085, .42 + k * .09, .6, .04, .035, 'clair', .008)
        vis(f, [(x - .39, .34), (x + .39, .34), (x - .39, 1.0), (x + .39, 1.0)], y=-.062)
    fin(f)
    # B : un faisceau de tuyaux dans une niche, une vanne.
    f = F('relief_b'); socle(f); milieu(f, (-.98, -.35, .35, .98))
    f.boite(0, -.01, .28, 1.86, .02, .8, 'fonce', .005); cadre(f, -.95, .95, .27, 1.08, .05, .09)
    for k, (z, r, m) in enumerate(((.42, .05, 'cuivre'), (.55, .035, 'metal'), (.67, .05, 'fonce'), (.8, .03, 'laiton'), (.92, .045, 'metal'))):
        f.cyl(0, -.06, z, r, 1.84, m, 12, axe='x')
        for x in (-.62 + .1 * (k % 2), .52 - .1 * (k % 3)): f.cyl(x, -.06, z, r * 1.3, .07, 'laiton' if m != 'laiton' else 'metal', 12, axe='x')
    for x in (-.3, .78): f.boite(x, -.075, .33, .07, .11, .7, 'metal', .012)
    f.cyl(.24, -.13, .67, .03, .08, 'metal', 8, axe='y'); f.tore(.24, -.17, .67, .1, .014, 'cuivre', 18, 6, axe='y'); [f.boite(.24, -.17, .663, .19 if q else .014, .012, .014 if q else .014, 'cuivre', .002) for q in (0, 1)]; f.boite(.24, -.17, .575, .014, .012, .19, 'cuivre', .002)
    fin(f)
    # C : une armoire technique, des voyants.
    f = F('relief_c'); socle(f); milieu(f, (-.98, -.2, .98))
    f.boite(-.57, -.05, .28, .72, .1, .8, 'metal', .03); f.boite(-.57, -.105, .34, .6, .02, .42, 'fonce', .008); f.boite(-.57, -.105, .8, .6, .02, .2, 'clair', .008)
    for k in range(5): f.boite(-.78 + k * .1, -.12, .87, .04, .02, .06, 'ambre' if k in (0, 3) else 'sarcelle' if k == 1 else 'fonce', .004)
    for k in range(4): f.boite(-.57, -.12, .4 + k * .085, .5, .02, .03, 'metal', .005)
    f.boite(-.27, -.12, .5, .025, .05, .22, 'laiton', .006)
    f.boite(.42, -.02, .28, 1.0, .04, .8, 'fonce', .012)
    for k in range(4): x = .06 + k * .24; f.boite(x, -.06, .32, .1, .09, .72, 'metal', .02)
    fin(f)
    # D : un contrefort central et deux volets inclinés.
    f = F('relief_d'); socle(f); milieu(f, (-.98, -.2, .2, .98))
    f.boite(0, -.065, .2, .34, .13, .9, 'metal', .03); f.boite(0, -.135, .3, .2, .02, .66, 'fonce', .008); f.boite(0, -.15, .55, .05, .02, .2, 'ambre', .005)
    for s in (-1, 1):
        f.boite(s * .59, -.03, .28, .76, .06, .8, 'fonce', .02)
        for k in range(3): f.boite(s * .59, -.065, .36 + k * .23, .66, .04, .17, 'clair', .015)
        f.boite(s * .59, -.02, 1.2, .6, .02, .02, 'laiton', .003)
    fin(f)
    # E : de grandes plaques calmes, pour reposer l'œil.
    f = F('relief_e'); socle(f)
    for x, l in ((-.52, .9), (.46, 1.0)):
        f.boite(x, -.03, .27, l, .06, .82, 'metal', .03); f.boite(x, -.065, .35, l - .22, .012, .025, 'laiton', .003); f.boite(x, -.008, 1.24, l, .016, 1.22, 'metal', .006); vis(f, [(x - l / 2 + .07, .33), (x + l / 2 - .07, .33), (x - l / 2 + .07, 1.02), (x + l / 2 - .07, 1.02)], y=-.062)
    f.boite(.46, -.066, .52, .34, .014, .34, 'fonce', .006); f.boite(.46, -.076, .58, .24, .012, .02, 'clair', .003); f.boite(.46, -.076, .64, .24, .012, .02, 'clair', .003)
    fin(f)
    # F : une niche verticale et sa veilleuse.
    f = F('relief_f'); socle(f); milieu(f, (-.98, -.24, .24, .98))
    for s in (-1, 1): f.boite(s * .62, -.035, .28, .7, .07, .8, 'metal', .03); f.boite(s * .62, -.075, .4, .5, .014, .5, 'fonce', .006); f.boite(s * .27, -.05, .28, .06, .1, .82, 'laiton', .012)
    f.boite(0, -.012, .28, .46, .024, .82, 'fonce', .004); f.boite(0, -.04, .4, .05, .03, .58, 'ambre', .008)
    for z in (.36, 1.0): f.boite(0, -.045, z, .14, .05, .03, 'laiton', .006)
    fin(f)
    # Haut de mur, pour les grandes salles : 2 m sur 1 m, étiré en hauteur.
    f = F('relief_haut'); f.boite(0, -.02, 0, 2, .04, 1, 'fonce', .008)
    for x in (-.5, .5): f.boite(x, -.05, .08, .86, .06, .84, 'metal', .02); f.boite(x, -.085, .2, .6, .02, .6, 'fonce', .008); f.boite(x, -.1, .48, .5, .02, .04, 'laiton', .004)
    for x in (-.98, 0, .98): f.boite(x, -.09, 0, .07, .16, 1, 'metal', .015)
    fin(f, sol=False)
    # Plafond : dalles de 2 m, vues du dessous. La face visible regarde vers le bas, à z = 0, et monte vers +z.
    def dalle(nom):
        f = F(nom); f.boite(0, 0, .16, 2, 2, .04, 'fonce', .004)
        for s in (-1, 1): f.boite(s * .95, 0, 0, .1, 2, .18, 'metal', .02); f.boite(0, s * .95, 0, 1.8, .1, .18, 'metal', .02)
        return f
    f = dalle('dalle_a')
    for x in (-.43, .43):
        for y in (-.43, .43): f.boite(x, y, .08, .74, .74, .09, 'metal', .03); f.boite(x, y, .06, .5, .5, .03, 'fonce', .01)
    fin(f, sol=False)
    f = dalle('dalle_b')
    for k in range(9): f.boite(0, -.76 + k * .19, .06, 1.7, .05, .1, 'clair', .01)
    f.cyl(-.45, 0, .06, .09, 1.8, 'fonce', 14, axe='y'); f.cyl(.5, 0, .07, .06, 1.8, 'cuivre', 12, axe='y')
    fin(f, sol=False)
    f = dalle('dalle_lampe'); f.boite(0, 0, .1, 1.3, .62, .07, 'metal', .02)
    for s in (-1, 1): f.boite(0, s * .27, .045, 1.24, .05, .07, 'laiton', .01); f.boite(s * .62, 0, .045, .05, .58, .07, 'laiton', .01); f.boite(0, s * .66, .09, 1.6, .18, .08, 'fonce', .02)
    f.boite(0, 0, .07, 1.16, .46, .03, 'niveau', .004)
    fin(f, sol=False)
    # Une nervure de plafond : longueur 1 en x (étirée), et son gousset au bout.
    f = F('nervure'); f.boite(0, 0, 0, 1, .3, .16, 'metal', .025); f.boite(0, 0, -.05, 1, .16, .06, 'fonce', .012); f.boite(0, 0, -.06, 1, .03, .012, 'laiton', .003); fin(f, sol=False)
    f = F('gousset')  # coin haut d'une salle : le mur est à x = 0, la salle vers +x ; z = 0 au plafond
    for k in range(5):
        a = math.radians(k * 22.5); b = math.radians((k + 1) * 22.5); R = .62
        f.boite(R * (1 - math.cos((a + b) / 2)) + .02, 0, -R * (1 - math.sin((a + b) / 2)) - .17, .2 + .05 * math.sin(a), .26, .2, 'metal', .02)
    f.boite(.1, 0, -.9, .2, .3, .36, 'metal', .03); f.boite(.21, 0, -.84, .02, .12, .22, 'laiton', .005)
    fin(f, sol=False)
    # Une gaine de plafond : longueur 1 en y (vers la salle), étirée.
    f = F('gaine'); f.boite(0, 0, -.2, .42, 1, .2, 'metal', .02); f.cyl(.33, 0, -.1, .06, 1, 'cuivre', 12, axe='y'); f.cyl(-.31, 0, -.08, .045, 1, 'fonce', 10, axe='y'); fin(f, sol=False)
    f = F('collier'); f.boite(0, 0, -.24, .86, .07, .26, 'fonce', .015); fin(f, sol=False)
