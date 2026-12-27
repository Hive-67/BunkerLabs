"""Le kit d'objets du Destinée. Dessins originaux, un seul style : bronze sombre, laiton, veilleuses ambre et sarcelle.
Usage : blender -b -P kit.py -- <sortie.glb> [apercu.png]
Unités : mètres. L'avant d'un objet regarde vers -y dans Blender, donc vers +z dans le jeu.
Couleur des sommets = occlusion x usure : les arêtes chanfreinées sont plus claires, les creux plus sombres."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
from mathutils.bvhtree import BVHTree
vider(); R = random.Random(5); pi = math.pi
NOMS = ['metal', 'clair', 'fonce', 'laiton', 'cuivre', 'cable', 'verre', 'stase', 'ambre', 'sarcelle', 'rouge', 'niveau', 'four', 'tissu', 'tissu2', 'cuir', 'papier', 'ecran', 'corps', 'terre', 'feu', 'roche']
APERCU = {'metal': '#5d5044', 'clair': '#85725a', 'fonce': '#262320', 'laiton': '#a87a3c', 'cuivre': '#94563a', 'cable': '#151515', 'verre': '#7fc0d8', 'stase': '#3aa0c8', 'ambre': '#ffb060', 'sarcelle': '#6fe3e1', 'rouge': '#ff4a3a', 'niveau': '#ff5a3a', 'four': '#ff7a2a', 'tissu': '#5b5246', 'tissu2': '#38444a', 'cuir': '#4a2f20', 'papier': '#b8ab90', 'ecran': '#103038', 'corps': '#0a1820', 'terre': '#1d140d', 'feu': '#ff8a3a', 'roche': '#cfc6b4'}
MATS = {}
for n in NOMS:
    m = bpy.data.materials.new(n); b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*lin(APERCU[n]), 1); b.inputs['Metallic'].default_value = .8 if n in ('metal', 'clair', 'fonce', 'laiton', 'cuivre') else 0; b.inputs['Roughness'].default_value = .45; MATS[n] = m
LUMINEUX = {'stase', 'ambre', 'sarcelle', 'rouge', 'niveau', 'four', 'ecran', 'verre', 'feu'}
OBJ = []

def fin(f, ao=.5, sol=True, usure=.6):
    """Termine un objet : dépliage en boîte (1 m = 1 tour de texture), occlusion et usure dans la couleur des sommets."""
    bm = f.bm; hors = [x for x in bm.faces if f.mats[x.material_index] != 'ecran']; bmesh.ops.recalc_face_normals(bm, faces=hors); bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 4]); bm.normal_update()
    uv = bm.loops.layers.uv.verify(); col = bm.loops.layers.float_color.new('Couleur'); arbre = BVHTree.FromBMesh(bm); cache = {}
    dirs = []
    for i in range(26): z = (i + .5) / 26; a = i * 2.39996; r = math.sqrt(1 - z * z); dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    def occ(p, n):
        k = (round(p.x, 3), round(p.y, 3), round(p.z, 3), round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if k in cache: return cache[k]
        q = n.to_track_quat('Z', 'Y'); s = t = 0
        for d in dirs:
            w = q @ d; h = arbre.ray_cast(p + n * .006, w, ao); g = 1
            if h[0] is not None: g = min(g, (h[3] / ao) ** .7)
            if sol and w.z < -.02: di = -(p.z + .006) / w.z; g = min(g, max(0, min(1, di / ao)) ** .7) if di < ao else g
            s += g * d.z; t += d.z
        cache[k] = s / t; return cache[k]
    for x in bm.faces:
        nom = f.mats[x.material_index]; n = x.normal; grand = max(e.calc_length() for e in x.edges); petit = min(e.calc_length() for e in x.edges); axe = max(abs(n.x), abs(n.y), abs(n.z)); chanf = x.smooth and axe < .97 and len(x.verts) == 4 and petit < .03 and grand > petit * 2.5
        for l in x.loops:
            c = l.vert.co
            if nom != 'ecran': l[uv].uv = (c.y, c.z) if abs(n.x) == axe else (c.x, c.y) if abs(n.z) == axe else (c.x, c.z)
            v = 1.0 if nom in LUMINEUX else occ(c, n) * (1.0 if chanf else usure); l[col] = (v, v, v, 1)
    o = f.objet(MATS, recalc=False); o.data.color_attributes.active_color_index = 0; o.data.color_attributes.render_color_index = 0; w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 80; OBJ.append(o); return o
def F(n): return Forme(n)
def ecran(f, x, y, z, l, h, incl=0, mat='ecran'):
    """Un écran : un rectangle avec ses coordonnées de texture. incl = 0 debout face à -y ; pi/2 couché face au ciel."""
    bm = f.bm; uv = bm.loops.layers.uv.verify(); i = f._m(mat); c, s = math.cos(incl), math.sin(incl)
    fa = bm.faces.new([bm.verts.new((x + a * l / 2, y + b * h / 2 * s, z + b * h / 2 * c)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); fa.material_index = i
    for lo, u in zip(fa.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): lo[uv].uv = u
def vis(f, pts, y=None, z=None, r=.012, mat='laiton'):
    for a, b in pts:
        if y is not None: f.cyl(a, y, b, r, .012, mat, 6, axe='y')
        else: f.cyl(a, b, z, r, .008, mat, 6)
def grille(f, x, y, z, l, h, n, mat='fonce'):
    for k in range(n): f.boite(x, y, z + h * k / n, l, .02, h / n * .5, mat, .004)

# ---------- Architecture ----------
f = F('pilastre')
f.boite(0, 0, 0, .34, .58, .26, 'fonce', .02); f.boite(0, 0, .26, .26, .5, 2.5, 'metal', .022); f.boite(0, 0, 2.7, .34, .6, .16, 'laiton', .02); f.boite(0, 0, 2.86, .4, .66, .34, 'metal', .03)
for s in (-1, 1): f.boite(0, s * .25, .42, .1, .03, 2.1, 'fonce', .008); f.boite(0, s * .265, 1.1, .17, .03, .1, 'laiton', .01); vis(f, [(-.09, .36), (.09, .36), (-.09, 2.58), (.09, 2.58)], y=s * .252)
fin(f)
f = F('montant')  # un côté de porte ; l'ouverture est vers +x
f.boite(0, 0, 0, .3, .62, .3, 'fonce', .02); f.boite(0, 0, .3, .24, .52, 2.3, 'metal', .02); f.boite(.1, 0, .06, .08, .4, 2.5, 'laiton', .012)
for s in (-1, 1):
    f.boite(-.02, s * .26, .55, .13, .05, 1.75, 'clair', .014); f.boite(-.02, s * .285, .72, .05, .02, .32, 'sarcelle', .004); f.boite(-.02, s * .28, 1.25, .1, .03, .16, 'fonce', .008); vis(f, [(-.02, 1.55), (-.02, 1.75), (-.02, 1.95)], y=s * .286)
fin(f)
f = F('linteau')  # largeur 1, étirée en x par le jeu
f.boite(0, 0, 2.5, 1, .56, .7, 'metal', .02); f.boite(0, 0, 2.44, 1, .46, .08, 'laiton', .012); f.boite(0, 0, 2.92, 1, .62, .08, 'laiton', .012)
for s in (-1, 1): f.boite(0, s * .285, 2.62, .5, .02, .08, 'sarcelle', .004); f.boite(0, s * .27, 2.58, .62, .03, .16, 'fonce', .01)
fin(f)
f = F('battant')  # moitié de porte, largeur 1 (étirée en x), bord de fermeture vers -x
f.boite(0, 0, 0, 1, .1, 2.5, 'metal', .012)
for s in (-1, 1):
    y = s * .05; f.boite(0, y, .12, .86, .04, .62, 'fonce', .02); f.boite(0, y, .84, .86, .04, .1, 'laiton', .012); f.boite(0, y, 1.04, .86, .05, 1.3, 'clair', .025); f.boite(.02, y * 1.35, 1.2, .56, .03, .96, 'fonce', .02)
    for k in range(5): f.boite(.02, y * 1.6, 1.28 + k * .17, .46, .03, .06, 'metal', .01)
    for k in range(3): f.boite(0, y * 1.35, .2 + k * .17, .7, .03, .07, 'metal', .012)
    f.boite(-.43, y * 1.2, .3, .07, .04, 1.9, 'laiton', .012)
fin(f)
f = F('applique'); f.boite(0, 0, -.09, .8, .07, .18, 'fonce', .015); f.boite(0, -.03, -.07, .74, .06, .03, 'laiton', .006); f.boite(0, -.03, .045, .74, .06, .03, 'laiton', .006)
for s in (-1, 1): f.boite(s * .37, -.03, -.1, .05, .1, .2, 'metal', .012)
fin(f, sol=False)

# ---------- Caissons de stase ----------
A0, A1 = math.radians(-28), math.radians(208)
f = F('caisson')
f.boite(0, -.05, 0, 1.56, 1.36, .1, 'fonce', .03); f.boite(0, -.05, .1, 1.42, 1.24, .12, 'metal', .03); f.boite(0, -.71, .1, .5, .05, .07, 'laiton', .01)
f.tour([(.6, .22), (.7, .22), (.72, .5), (.72, 2.3), (.66, 2.56), (.58, 2.56), (.6, 2.3)], 'metal', 22, A0, A1, ferme=True)
for z, r in ((.34, .735), (1.0, .73), (1.72, .73), (2.38, .72)): f.tore(0, 0, z, r, .028, 'laiton', 22, 6, a0=A0, a1=A1)
for k in range(7): a = math.radians(5 + k * 30.8 - 2); f.boite(math.cos(a) * .725, math.sin(a) * .725, .44, .07, .07, 1.84, 'fonce', .012, rot=a)
for s in (-1, 1):
    x, y = s * .62, -.33; f.boite(x, y, .22, .16, .2, 2.32, 'clair', .025); f.boite(x - s * .06, y - .09, .4, .035, .035, 1.9, 'stase', .006); f.boite(x + s * .02, y - .1, 1.0, .1, .04, .22, 'fonce', .01); f.boite(x + s * .02, y - .12, 1.13, .05, .02, .04, 'ambre', .003)
    f.tube([(s * .5, .56, .2), (s * .56, .66, 1.0), (s * .4, .68, 2.2), (s * .3, .5, 2.72), (s * .2, .1, 2.78)], .035, 'cuivre', 8, 5)
f.tour([(0, 2.54), (.66, 2.54), (.68, 2.6), (.6, 2.72), (.34, 2.8), (.32, 2.86), (0, 2.86)], 'metal', 24); f.tore(0, 0, 2.7, .6, .03, 'laiton', 24, 6); f.boite(0, -.52, 2.44, 1.1, .24, .18, 'metal', .03); f.boite(0, -.64, 2.49, .4, .03, .08, 'fonce', .008)
f.boite(0, .5, .3, .62, .04, 2.0, 'fonce', .01)
for k in range(9): f.boite(0, .475, .42 + k * .21, .5, .02, .035, 'stase', .004)
fin(f)
f = F('caisson_verre'); B0, B1 = math.radians(-151), math.radians(-29)
f.tour([(.585, .3), (.585, 2.36)], 'verre', 14, B0, B1); f.tore(0, 0, .3, .59, .03, 'laiton', 14, 6, a0=B0, a1=B1); f.tore(0, 0, 2.38, .59, .03, 'laiton', 14, 6, a0=B0, a1=B1); f.tore(0, 0, 1.12, .592, .014, 'laiton', 14, 5, a0=B0, a1=B1)
for a in (B0, B1): f.boite(math.cos(a) * .59, math.sin(a) * .59, .28, .05, .05, 2.12, 'laiton', .01, rot=a)
fin(f, sol=False)
f = F('dormeur')
f.tour([(0, .3), (.1, .32), (.13, .7), (.15, 1.0), (.17, 1.2), (.2, 1.48), (.19, 1.62), (.08, 1.7), (.065, 1.76), (.1, 1.84), (.105, 1.95), (.07, 2.04), (0, 2.06)], 'corps', 12, y=.05)
for s in (-1, 1): f.tube([(s * .2, .05, 1.6), (s * .27, .05, 1.3), (s * .25, -.02, 1.0), (s * .2, -.06, .86)], .05, 'corps', 6, 3)
fin(f, usure=1)

# ---------- Consoles et sièges ----------
def pupitre(nom, L):
    f = F(nom); inc = .42
    f.boite(0, .06, 0, L * .84, .56, .1, 'fonce', .02); f.boite(0, .08, .1, L * .7, .4, .72, 'metal', .03); f.boite(0, -.1, .16, L * .5, .06, .5, 'fonce', .015); grille(f, 0, -.13, .22, L * .42, .4, 6, 'clair')
    for s in (-1, 1):
        x = s * (L / 2 - .05); f.prisme([(-.36, .74), (.34, .74), (.4, 1.24), (.3, 1.26), (-.36, .92)], .09, 'metal', .015, Matrix.Translation((x - .045, 0, 0)) @ Matrix((( 0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); f.boite(x, -.36, .8, .05, .02, .07, 'ambre', .004)
        f.tube([(s * L * .3, .3, .06), (s * L * .33, .36, .4), (s * L * .3, .3, .8)], .025, 'cable', 6, 4)
    f.boite(0, .02, .92, L - .16, .74, .07, 'fonce', .012, incl=inc); f.boite(0, -.35, .8, L - .1, .06, .06, 'laiton', .012)
    c, s = math.cos(inc), math.sin(inc); P = lambda v, d=0: (.02 + v * c - d * s, .955 + v * s + d * c)
    y, z = P(.09, .042); ecran(f, 0, y, z, L * .72, .4, pi / 2 - inc)
    for v, l, h in ((.31, L * .78, .02), (-.13, L * .78, .02)): y, z = P(v, .035); f.boite(0, y, z, l, h, .02, 'laiton', .005, incl=inc)
    n = int(L * 9)
    for k in range(n): y, z = P(-.24, .032); f.boite(-L * .36 + L * .72 * (k + .5) / n, y, z, L * .72 / n * .7, .07, .022, ('ambre', 'clair', 'clair', 'sarcelle', 'clair')[(k * 3) % 5], .005, incl=inc)
    f.boite(0, .36, 1.12, L * .7, .05, .2, 'metal', .015); return fin(f)
pupitre('pupitre', 1.3); pupitre('pupitre_large', 2.2)
f = F('fauteuil')
f.cyl(0, 0, 0, .5, .08, 'fonce', 28, ch=.02); f.cyl(0, 0, .08, .4, .05, 'laiton', 28); f.cyl(0, .02, .12, .11, .34, 'metal', 16); f.boite(0, 0, .44, .66, .64, .1, 'metal', .03, 2); f.boite(0, -.02, .53, .54, .54, .09, 'cuir', .04, 3)
f.boite(0, .3, .5, .6, .1, .92, 'metal', .035, 2, incl=-.13); f.boite(0, .24, .62, .48, .09, .66, 'cuir', .04, 3, incl=-.13); f.boite(0, .36, 1.34, .36, .12, .22, 'cuir', .05, 3, incl=-.13)
for s in (-1, 1): f.boite(s * .36, -.02, .5, .08, .56, .26, 'metal', .02); f.boite(s * .36, -.05, .76, .14, .56, .05, 'cuir', .02, 2); f.boite(s * .36, -.28, .81, .09, .1, .02, 'ambre', .005)
fin(f)
f = F('chaise')
f.boite(0, 0, .43, .46, .46, .05, 'metal', .015, 2); f.boite(0, -.01, .47, .4, .4, .05, 'tissu', .02, 2); f.boite(0, .23, .62, .42, .04, .42, 'tissu', .02, 2, incl=-.1)
for s in (-1, 1):
    f.tube([(s * .2, -.2, 0), (s * .2, -.19, .43)], .018, 'laiton', 6, 1); f.tube([(s * .2, .24, 0), (s * .2, .21, .45), (s * .2, .27, 1.06)], .018, 'laiton', 6, 3); f.boite(s * .2, 0, .14, .02, .4, .02, 'laiton', .004)
fin(f)
def table(nom, l, p):
    f = F(nom); f.boite(0, 0, .74, l, p, .06, 'metal', .018, 2); f.boite(0, 0, .8, l - .14, p - .14, .012, 'fonce', .006); f.boite(0, 0, .68, l - .2, p - .2, .06, 'fonce', .01)
    for s in (-1, 1): f.boite(s * (l / 2 - .28), 0, .06, .12, p * .5, .64, 'metal', .025); f.boite(s * (l / 2 - .28), 0, 0, .2, p * .86, .07, 'laiton', .015)
    f.boite(0, 0, .2, l - .6, .07, .06, 'clair', .012); vis(f, [(a * (l / 2 - .05), b * (p / 2 - .05)) for a in (-1, 1) for b in (-1, 1)], z=.8); return fin(f)
table('table', 1.3, .75); table('table_longue', 2.3, 1.0)
f = F('lit')
f.boite(0, 0, .12, 2.05, .95, .16, 'metal', .025, 2); f.boite(.03, 0, .28, 1.92, .84, .17, 'tissu', .06, 3); f.boite(.25, 0, .4, 1.42, .88, .08, 'tissu2', .035, 3); f.boite(-.72, 0, .44, .36, .56, .11, 'papier', .05, 3); f.boite(-.38, 0, .455, .2, .885, .05, 'papier', .02, 2)
for s in (-1, 1): f.boite(s * .99, 0, 0, .08, .96, .62 if s < 0 else .42, 'metal', .025, 2); f.boite(s * 1.0, 0, .3, .1, .5, .05, 'laiton', .01); f.boite(s * .7, 0, 0, .14, .8, .12, 'fonce', .01)
f.boite(-1.03, 0, .52, .03, .4, .04, 'ambre', .004); fin(f)

# ---------- Rangements ----------
f = F('armoire')
f.boite(0, 0, 0, .86, .62, .1, 'fonce', .015); f.boite(0, 0, .1, .82, .58, 1.7, 'metal', .025, 2)
for s in (-1, 1):
    f.boite(s * .2, -.29, .16, .37, .04, 1.58, 'clair', .015); f.boite(s * .2, -.315, .3, .27, .02, .5, 'fonce', .01); f.boite(s * .05, -.325, .92, .03, .04, .26, 'laiton', .008); grille(f, s * .2, -.32, 1.36, .24, .24, 5)
f.boite(0, 0, 1.8, .88, .64, .06, 'laiton', .015); f.boite(.2, -.32, .98, .1, .015, .05, 'sarcelle', .003); fin(f)
def caisse(nom, l, p, h, ouvert=False, feu='ambre'):
    f = F(nom); e = .05
    if ouvert:
        for s in (-1, 1): f.boite(s * (l / 2 - e / 2), 0, 0, e, p, h, 'metal', .012); f.boite(0, s * (p / 2 - e / 2), 0, l, e, h, 'metal', .012)
        f.boite(0, 0, 0, l, p, .05, 'fonce', .01); f.boite(0, p / 2 + .1, h - .1, l, .05, p * .8, 'clair', .015, incl=-.5); [f.boite(R.uniform(-.25, .25) * l, R.uniform(-.2, .2) * p, .05, .22 * l, .3 * p, h * .5, m, .02, rot=R.random()) for m in ('tissu', 'cuir', 'tissu2')]
    else: f.boite(0, 0, 0, l, p, h, 'metal', .02, 2); f.boite(0, 0, h - .07, l + .03, p + .03, .08, 'clair', .02, 2); f.boite(0, 0, h, l * .6, p * .6, .015, 'fonce', .008)
    for a in (-1, 1):
        for b in (-1, 1): f.boite(a * (l / 2 - .02), b * (p / 2 - .02), 0, .08, .08, h - .08, 'fonce', .012)
        f.boite(a * l * .27, -p / 2 - .015, h * .62, .07, .04, .14, 'laiton', .01); f.boite(a * (l / 2 + .015), 0, h * .5, .03, p * .35, .05, 'laiton', .008)
    f.boite(0, -p / 2 - .008, h * .2, l * .42, .02, h * .34, 'fonce', .008); f.boite(0, -p / 2 - .02, h * .32, .07, .01, .03, feu, .002); return fin(f)
caisse('caisse', .8, .6, .56); caisse('caisse_large', 1.25, .78, .6); caisse('conteneur', 1.15, .9, 1.0, feu='sarcelle'); caisse('conteneur_large', 1.9, .95, 1.1, feu='sarcelle'); caisse('malle', .72, .46, .42); caisse('caisse_ouverte', .85, .62, .52, True)
def baril(nom, ouvert):
    f = F(nom); f.tour([(0, 0), (.3, 0), (.32, .03), (.34, .3), (.34, .7), (.32, .95), (.3, 1.0), (.27, 1.0), (.27, .5 if ouvert else .97), (0, .5 if ouvert else .97)], 'metal', 22)
    for z in (.1, .34, .66, .9): f.tore(0, 0, z, .335, .018, 'laiton', 22, 6)
    if ouvert: f.cyl(0, 0, .5, .265, .02, 'terre', 20)
    else: f.cyl(.14, 0, .97, .05, .04, 'laiton', 12); f.boite(-.08, 0, .97, .2, .05, .02, 'fonce', .006)
    f.boite(0, -.335, .42, .2, .02, .16, 'fonce', .006); return fin(f)
baril('baril', False); baril('baril_ouvert', True)
f = F('seau'); f.tour([(0, 0), (.13, 0), (.17, .3), (.155, .3), (.12, .02), (0, .02)], 'clair', 18); f.tore(0, 0, .3, .165, .009, 'laiton', 18, 5); f.tore(0, 0, .3, .165, .006, 'laiton', 12, 5, axe='y', a0=0, a1=pi); fin(f)
f = F('duvet_roule'); f.cyl(0, 0, .15, .15, .62, 'tissu2', 16, axe='x', ch=.03); [f.tore(s * .18, 0, .15, .152, .014, 'cuir', 16, 5, axe='x') for s in (-1, 1)]; fin(f)
f = F('duvet'); f.boite(0, 0, 0, 1.75, .72, .09, 'tissu2', .045, 3); f.boite(-.66, 0, .07, .34, .5, .09, 'tissu', .045, 3); f.boite(.2, .05, .08, 1.1, .6, .04, 'tissu', .02, 2, rot=.08); fin(f)
f = F('tuyaux')
f.boite(0, .05, 0, 1.3, .5, .1, 'fonce', .015)
for k, (x, r, m) in enumerate(((-.42, .11, 'cuivre'), (-.12, .08, 'metal'), (.12, .08, 'metal'), (.42, .13, 'laiton'))): f.cyl(x, 0, .1, r, 1.5, m, 16); [f.cyl(x, 0, z, r + .025, .06, 'clair', 16) for z in (.12, .8, 1.5)]
f.tube([(-.42, 0, 1.58), (-.42, 0, 1.75), (0, 0, 1.82), (.42, 0, 1.75), (.42, 0, 1.58)], .075, 'cuivre', 10, 5); f.tore(.42, -.16, .95, .12, .015, 'rouge', 20, 6, axe='y'); f.cyl(.42, -.13, .95, .02, .1, 'laiton', 8, axe='y'); fin(f)
f = F('panneau'); f.boite(0, 0, 0, 1.5, .9, .05, 'metal', .015, 2); f.boite(0, 0, .05, 1.26, .66, .02, 'fonce', .01); [f.boite(0, -.2 + k * .13, .065, 1.1, .05, .02, 'clair', .008) for k in range(4)]; vis(f, [(a * .68, b * .38) for a in (-1, 1) for b in (-1, 1)], z=.05); f.tube([(.7, .1, .03), (.95, .2, .02), (1.1, .05, .02)], .016, 'cable', 5, 4); fin(f)
f = F('debris'); f.prisme([(-.09, -.05), (.05, -.08), (.1, .02), (.0, .09), (-.07, .05)], .02, 'metal', .005); fin(f, ao=.1)

# ---------- Vaisselle et petites affaires ----------
f = F('bol'); f.tour([(0, 0), (.05, 0), (.055, .012), (.1, .05), (.115, .09), (.105, .09), (.09, .05), (.045, .02), (0, .018)], 'clair', 20); fin(f, ao=.1)
f = F('gobelet'); f.tour([(0, 0), (.034, 0), (.042, .1), (.037, .1), (.03, .01), (0, .01)], 'clair', 16); f.tore(.045, 0, .055, .025, .005, 'clair', 12, 5, axe='y'); fin(f, ao=.1)
f = F('assiette'); f.tour([(0, 0), (.08, 0), (.13, .022), (.125, .026), (.075, .008), (0, .008)], 'clair', 24); fin(f, ao=.1)
f = F('gourde'); f.tour([(0, 0), (.055, 0), (.065, .02), (.065, .2), (.04, .245), (.03, .25), (.03, .28), (0, .28)], 'tissu2', 18); f.cyl(0, 0, .26, .034, .035, 'laiton', 12); f.tore(0, 0, .12, .067, .006, 'cuir', 18, 5); fin(f, ao=.15)
def arme(nom, L):
    f = F(nom); f.boite(0, 0, .1, L * .5, .05, .07, 'fonce', .01, 2); f.cyl(L * .4, 0, .145, .013, L * .42, 'metal', 10, axe='x'); f.cyl(L * .36, 0, .14, .022, L * .24, 'fonce', 10, axe='x'); f.boite(-L * .02, 0, .165, L * .3, .025, .025, 'metal', .005)
    f.boite(-L * .1, 0, 0, .05, .035, .12, 'fonce', .01, incl=0); f.boite(L * .1, 0, .01, .05, .03, .1, 'metal', .008, rot=0); f.boite(-L * .38, 0, .09, L * .28, .035, .06, 'cuir', .012); f.boite(-L * .5, 0, .05, .03, .035, .12, 'fonce', .008); f.cyl(0, 0, .215, .018, .12, 'laiton', 10, axe='x'); return fin(f, ao=.15)
arme('arme_courte', .42); arme('arme_longue', .85)
f = F('ratelier'); L = 4
f.boite(0, 0, 0, L, .52, .12, 'fonce', .02); f.boite(0, .19, .1, L, .08, 2.15, 'metal', .015); f.boite(0, .1, 2.2, L + .06, .3, .08, 'laiton', .015)
for i in range(5): x = -L / 2 + i * L / 4; f.boite(x, .05, .1, .08, .34, 2.1, 'metal', .015)
for i in range(4):
    x = -L / 2 + (i + .5) * L / 4; f.boite(x, .14, .35, .84, .03, 1.75, 'fonce', .01)
    for z in (1.12, 1.82): f.boite(x, .02, z, .84, .2, .05, 'clair', .01); [f.boite(x + s * .25, -.05, z + .05, .05, .05, .06, 'cuir', .01) for s in (-1, 1)]
    f.boite(x, .02, .32, .84, .3, .05, 'clair', .01); f.boite(x, -.01, .37, .6, .22, .24, 'metal', .015); f.boite(x, .1, 2.12, .5, .03, .03, 'sarcelle', .004)
fin(f)
f = F('sac'); f.boite(0, .02, .02, .34, .2, .44, 'tissu', .08, 3); f.boite(0, .02, .36, .32, .22, .14, 'tissu2', .06, 3); f.boite(0, -.11, .08, .24, .08, .2, 'tissu2', .03, 2)
for s in (-1, 1): f.boite(s * .1, -.12, .24, .025, .03, .2, 'cuir', .006); f.boite(s * .1, -.155, .22, .035, .015, .03, 'laiton', .004); f.boite(s * .19, .02, .08, .07, .13, .2, 'tissu', .03, 2)
f.cyl(0, .02, .53, .055, .36, 'tissu2', 12, axe='x', ch=.015); fin(f, ao=.25)
f = F('kit_analyse'); f.boite(0, 0, 0, .44, .32, .1, 'fonce', .02, 2); f.boite(0, .15, .1, .44, .04, .28, 'fonce', .015, incl=-.2); f.boite(0, 0, .1, .4, .28, .012, 'clair', .005); f.boite(0, -.165, .04, .08, .02, .04, 'laiton', .005)
for i in range(4): f.cyl(-.14 + i * .07, .03, .11, .017, .1, 'verre', 10); f.cyl(-.14 + i * .07, .03, .21, .019, .02, 'laiton', 10)
ecran(f, .02, .125, .24, .3, .17, .2); f.boite(.14, -.02, .11, .07, .1, .02, 'sarcelle', .004); fin(f, ao=.2)
f = F('conteneur_calcaire'); f.tour([(0, 0), (.13, 0), (.145, .02), (.145, .27), (.13, .3), (0, .3)], 'metal', 18); f.tore(0, 0, .05, .146, .01, 'laiton', 18, 5); f.tore(0, 0, .25, .146, .01, 'laiton', 18, 5); f.cyl(0, 0, .3, .1, .035, 'laiton', 16, ch=.01); f.tore(0, 0, .345, .055, .009, 'clair', 14, 5, axe='x', a0=0, a1=pi); f.boite(0, -.145, .1, .07, .015, .1, 'sarcelle', .003); fin(f, ao=.2)
f = F('kino')
f.tour([(0, -.15), (.05, -.142), (.1, -.112), (.137, -.06), (.144, -.02), (.136, -.014), (.136, .014), (.144, .02), (.137, .06), (.1, .112), (.05, .142), (0, .15)], 'clair', 28, axe='x'); f.tore(0, 0, 0, .138, .008, 'laiton', 32, 6, axe='x')
f.cyl(0, -.135, 0, .07, .04, 'fonce', 20, axe='y', ch=.008); f.tore(0, -.155, 0, .052, .009, 'laiton', 20, 6, axe='y'); f.cyl(0, -.158, 0, .036, .012, 'sarcelle', 16, axe='y')
for s in (-1, 1): f.cyl(s * .143, 0, 0, .04, .02, 'fonce', 14, axe='x'); f.boite(s * .06, -.08, .1, .012, .05, .012, 'laiton', .003)
fin(f, ao=.1, sol=False)
f = F('tablette'); f.boite(0, 0, 0, .32, .23, .02, 'fonce', .008, 2); ecran(f, 0, 0, .0215, .27, .18, pi / 2); f.boite(.148, 0, .02, .01, .05, .004, 'ambre', .001); fin(f, ao=.1)
f = F('trousse'); f.boite(0, 0, 0, .38, .24, .17, 'cuir', .035, 3); f.boite(0, -.122, .05, .09, .01, .09, 'papier', .003); f.boite(0, -.13, .08, .06, .008, .022, 'rouge', .001); f.boite(0, -.13, .061, .022, .008, .06, 'rouge', .001); f.tube([(-.08, 0, .165), (-.06, 0, .22), (.06, 0, .22), (.08, 0, .165)], .011, 'cuir', 6, 4); [f.boite(s * .12, -.12, .1, .03, .02, .05, 'laiton', .004) for s in (-1, 1)]; fin(f, ao=.15)
f = F('bottes')
for s in (-1, 1): f.boite(s * .09, .04, .03, .1, .13, .26, 'cuir', .035, 3, rot=s * .08); f.boite(s * .095, -.05, .025, .1, .27, .1, 'cuir', .04, 3, rot=s * .08); f.boite(s * .095, -.045, 0, .11, .3, .03, 'fonce', .012, 2, rot=s * .08); f.tore(s * .09, .04, .27, .05, .012, 'tissu', 12, 5)
fin(f, ao=.15)
f = F('halteres')
for y in (-.18, .18):
    f.cyl(0, y, .1, .015, .36, 'clair', 10, axe='x')
    for s in (-1, 1): f.cyl(s * .13, y, .1, .1, .045, 'fonce', 20, axe='x', ch=.01); f.cyl(s * .165, y, .1, .075, .03, 'metal', 20, axe='x', ch=.008)
fin(f, ao=.15)

# ---------- Machines ----------
f = F('distributeur')
f.boite(0, .05, 0, 1.6, .74, .12, 'fonce', .02); f.boite(0, .1, .12, 1.5, .58, 2.0, 'metal', .035, 2); f.boite(0, .06, 2.1, 1.6, .7, .1, 'laiton', .02); f.boite(0, -.2, .88, 1.36, .42, .08, 'clair', .02, 2); f.boite(0, -.2, .96, .46, .3, .015, 'fonce', .006)
f.boite(0, -.2, 1.0, .74, .05, .72, 'fonce', .02); f.boite(0, -.26, 1.5, .24, .16, .2, 'metal', .03, 2); f.cyl(0, -.32, 1.36, .045, .16, 'laiton', 14, r2=.06); f.boite(0, -.22, 1.68, .6, .06, .03, 'ambre', .004)
f.boite(.56, -.2, 1.3, .26, .06, .5, 'clair', .015); ecran(f, .56, -.236, 1.62, .2, .24); [f.boite(.5 + k * .06, -.235, 1.38, .04, .02, .06, 'ambre', .004) for k in range(3)]; ecran(f, -.55, -.2, 1.6, .34, .24)
grille(f, 0, -.2, .24, 1.2, .5, 7, 'clair')
for i in range(3): f.cyl(-.48 + i * .48, .12, 2.18, .19, .44, 'metal', 18, ch=.03); f.tore(-.48 + i * .48, .12, 2.38, .192, .014, 'laiton', 18, 6); f.tube([(-.48 + i * .48, .12, 2.6), (-.48 + i * .48, .2, 2.75), (-.2 + i * .2, .34, 2.8)], .03, 'cuivre', 7, 4)
fin(f)
f = F('reservoir')
f.boite(0, 0, 0, 1.94, 1.94, .14, 'fonce', .03, 2); f.cyl(0, 0, .14, .92, .1, 'laiton', 32); f.tour([(.7, .24), (.86, .36), (.86, 2.5), (.78, 2.72), (.5, 2.86), (0, 2.9)], 'metal', 32)
for z in (.5, 1.15, 1.8, 2.45): f.tore(0, 0, z, .87, .035, 'laiton', 32, 7)
for k in range(6): a = k * pi / 3 + .3; f.boite(math.cos(a) * .88, math.sin(a) * .88, .3, .05, .09, 2.2, 'clair', .012, rot=a)
f.boite(0, -.87, .8, .26, .1, 1.4, 'fonce', .02); f.boite(0, -.925, .92, .09, .02, 1.16, 'niveau', .004); [f.boite(.085, -.925, .95 + k * .13, .05, .012, .012, 'laiton', .002) for k in range(9)]
for a in (.9, 2.4, 4.0): f.tube([(math.cos(a) * .5, math.sin(a) * .5, 2.82), (math.cos(a) * .6, math.sin(a) * .6, 3.02), (math.cos(a) * .98, math.sin(a) * .98, 2.6), (math.cos(a) * .97, math.sin(a) * .97, .2)], .045, 'cuivre', 8, 6)
fin(f, ao=.8)
f = F('module_filtres')
f.boite(0, .1, 0, 3.0, 1.1, .14, 'fonce', .025); f.boite(0, .14, .14, 2.8, .84, 1.7, 'metal', .035, 2); f.boite(0, .12, 1.84, 2.92, .94, .1, 'laiton', .02)
f.boite(-.7, -.36, .86, 1.0, .4, .08, 'clair', .02, 2); f.tour([(.16, .94), (.2, .96), (.42, 1.3), (.45, 1.3), (.45, 1.34), (.38, 1.34), (.15, .99)], 'laiton', 28, x=-.7, y=-.38, ferme=True); f.boite(-.7, -.3, 1.36, .9, .03, .3, 'fonce', .012); f.boite(-.7, -.32, 1.6, .5, .02, .03, 'ambre', .003)
f.boite(.65, -.3, .98, 1.1, .05, .7, 'clair', .02); ecran(f, .65, -.331, 1.33, .92, .54); f.boite(.65, -.3, .42, .96, .06, .4, 'fonce', .02); f.boite(.65, -.335, .52, .74, .02, .2, 'four', .004); [f.boite(.36 + k * .145, -.35, .5, .025, .03, .24, 'metal', .005) for k in range(5)]
grille(f, -.7, -.285, .24, .9, .5, 7, 'clair'); vis(f, [(a, b) for a in (-1.34, -.05, 1.34) for b in (.24, .7, 1.2, 1.72)], y=-.285)
for x in (-1.05, -.55, .6, 1.1): f.cyl(x, .2, 1.94, .11, 1.16, 'cuivre', 14); f.cyl(x, .2, 2.0, .14, .07, 'laiton', 14); f.cyl(x, .2, 2.7, .14, .07, 'laiton', 14)
fin(f, ao=.8)
f = F('compteur'); f.boite(0, .02, 1.44, 3.5, .14, 1.52, 'metal', .03, 2); f.boite(0, -.05, 1.54, 3.24, .06, 1.32, 'fonce', .02); ecran(f, 0, -.083, 2.2, 3.1, 1.16)
for s in (-1, 1): f.boite(s * 1.76, .02, 1.36, .12, .22, 1.68, 'laiton', .02); f.boite(s * 1.3, .02, 2.94, .1, .1, .3, 'metal', .015)
vis(f, [(a, b) for a in (-1.68, 0, 1.68) for b in (1.49, 2.91)], y=-.055, r=.018); fin(f, sol=False)
f = F('table_carte'); f.tour([(0, 0), (1.3, 0), (1.32, .08), (1.05, .16), (.92, .5), (1.02, .62), (1.22, .68), (1.22, .76), (1.08, .78), (1.06, .74), (0, .74)], 'metal', 40); f.tore(0, 0, .77, 1.15, .02, 'sarcelle', 48, 6); f.tore(0, 0, .3, .99, .03, 'laiton', 40, 6); f.tour([(.2, .76), (.24, .8), (.3, .8), (.34, .76)], 'laiton', 32)
for k in range(8): a = k * pi / 4 + .2; f.boite(math.cos(a) * .98, math.sin(a) * .98, .1, .16, .1, .5, 'clair', .02, rot=a); f.boite(math.cos(a + .39) * 1.14, math.sin(a + .39) * 1.14, .755, .1, .2, .02, 'ambre' if k % 3 == 0 else 'fonce', .004, rot=a + .39)
fin(f)
f = F('bac_serre'); f.boite(0, 0, 0, 3.3, .86, .1, 'fonce', .02)
for s in (-1, 1): f.boite(0, s * .45, .08, 3.44, .07, .58, 'metal', .018); f.boite(s * 1.69, 0, .08, .07, .96, .58, 'metal', .018); f.boite(0, s * .45, .64, 3.5, .1, .05, 'laiton', .012); f.boite(s * 1.7, 0, .64, .1, 1.0, .05, 'laiton', .012); f.tube([(s * 1.6, .4, .66), (s * 1.6, .4, 1.6), (s * 1.6, 0, 1.75), (s * 1.6, -.4, 1.6)], .022, 'cuivre', 6, 4)
f.boite(0, 0, .5, 3.3, .82, .09, 'terre', .03); f.cyl(0, 0, 1.76, .03, 3.3, 'cuivre', 8, axe='x'); f.boite(0, 0, 1.68, 2.8, .1, .05, 'fonce', .01); f.boite(0, 0, 1.665, 2.6, .05, .015, 'sarcelle', .003)
for k in range(5): f.boite(-1.3 + k * .65, -.49, .22, .42, .02, .26, 'fonce', .008)
fin(f)

# ---------- Rochers de la planète : une boule creusée par du bruit, taillée par des plans ----------
from mathutils import noise
def rocher(nom, graine, ech, plans, detail=.14):
    f = F(nom); bm = f.bm; bmesh.ops.create_icosphere(bm, subdivisions=4, radius=.5); i = f._m('roche'); r = random.Random(graine); d = Vector((graine * 7.1, 3.3, 9.9))
    coupes = [(Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.3, 1))).normalized(), r.uniform(.24, .4)) for _ in range(plans)]
    for v in bm.verts:
        p = v.co.copy()
        for n, h in coupes: e = p.dot(n) - h; p -= n * max(0, e) * .9
        p += v.co.normalized() * (noise.fractal(p * 3.2 + d, 1, 2, 5) * detail + abs(noise.noise(p * 9 + d)) * .03); p = Vector((p.x * ech[0], p.y * ech[1], p.z * ech[2])); p.z = max(p.z, -.12); v.co = p + Vector((0, 0, .12))
    for x in bm.faces: x.material_index = i; x.smooth = True
    return fin(f, ao=.35, usure=1)
rocher('roche_a', 1, (1.1, .9, .95), 9); rocher('roche_b', 2, (.8, 1.0, 1.3), 11); rocher('roche_c', 3, (1.4, .9, .6), 9); rocher('roche_plate', 4, (1.4, 1.3, .32), 7, .1); rocher('cristaux', 5, (1.0, 1.1, .5), 22, .05)

# ---------- La porte des étoiles : anneau dans le plan xz, face à -y, centre à l'origine ----------
RP = 2.5
f = F('porte_anneau')
f.tour([(RP + .3, -.24), (RP + .34, -.3), (RP + .6, -.3), (RP + .7, -.2), (RP + .74, -.08), (RP + .74, .08), (RP + .7, .2), (RP + .6, .3), (RP + .34, .3), (RP + .3, .24)], 'metal', 108, axe='y', ferme=True)
for s in (-1, 1): f.tore(0, s * .3, 0, RP + .37, .022, 'laiton', 108, 6, axe='y'); f.tore(0, s * .29, 0, RP + .6, .028, 'laiton', 108, 6, axe='y')
for k in range(72):
    a = k * pi / 36
    if min((k * 5) % 40, 40 - (k * 5) % 40) < 6: continue
    for s in (-1, 1): M = Matrix.Rotation(-a, 4, 'Y') @ Matrix.Translation((RP + .485, s * .3, 0)); av = set(f.bm.faces); bmesh.ops.create_cube(f.bm, size=1); f._finir(av, 'fonce' if k % 2 else 'clair', .012, 1, M @ Matrix.Diagonal((.16, .05, .16, 1)))
for k in range(36): a = k * pi / 18 + pi / 36; M = Matrix.Rotation(-a, 4, 'Y') @ Matrix.Translation((RP + .73, 0, 0)); av = set(f.bm.faces); bmesh.ops.create_cube(f.bm, size=1); f._finir(av, 'clair', .015, 1, M @ Matrix.Diagonal((.07, .22, .26, 1)))
fin(f, sol=False, ao=.3)
f = F('chevron')  # posé en haut de l'anneau, le bas vers le centre (origine = centre de la porte)
def coin(h0, h1, l0, l1, p, mat, ch, y=0): f.prisme([(-l0, h0), (l0, h0), (l1, h1), (-l1, h1)], p, mat, ch, Matrix.Translation((0, y + p / 2, 0)) @ Matrix.Rotation(pi / 2, 4, 'X'))
coin(RP + .32, RP + .9, .16, .34, .74, 'laiton', .03); coin(RP + .26, RP + .82, .07, .2, .82, 'fonce', .02); coin(RP + .36, RP + .74, .055, .13, .86, 'feu', .015); coin(RP + .1, RP + .32, .03, .11, .7, 'metal', .02); coin(RP + .86, RP + 1.0, .24, .3, .5, 'metal', .03)
for s in (-1, 1): f.boite(s * .27, 0, RP + .42, .07, .8, .42, 'metal', .02, rot=0); f.cyl(s * .25, -.39, RP + .82, .025, .03, 'clair', 8, axe='y')
fin(f, sol=False, ao=.25)
f = F('berceau')  # un côté, à droite ; le jeu fait l'autre en miroir. Origine : au sol, sous la porte
f.prisme([(1.5, 0), (4.1, 0), (3.95, .5), (3.5, 1.1), (3.45, 2.1), (3.1, 2.35), (3.0, 1.75), (2.55, 1.0), (1.9, .45)], 1.1, 'metal', .05, Matrix.Translation((0, .55, 0)) @ Matrix.Rotation(pi / 2, 4, 'X'))
for s in (-1, 1): f.prisme([(1.9, .1), (3.8, .1), (3.7, .45), (3.32, 1.05), (3.28, 1.95), (3.16, 2.05), (3.1, 1.65), (2.65, .85)], .06, 'fonce', .02, Matrix.Translation((0, s * .55 + .03, 0)) @ Matrix.Rotation(pi / 2, 4, 'X')); f.boite(3.55, s * .58, .16, .5, .05, .12, 'ambre', .006); [f.cyl(x, s * .59, z, .04, .05, 'laiton', 10, axe='y') for x, z in ((2.3, .22), (3.0, .3), (3.12, .95), (3.22, 1.75))]
f.boite(3.0, 0, 0, 2.3, 1.36, .08, 'laiton', .02)
for s in (-1, 1): f.tube([(3.7, s * .3, .2), (4.0, s * .3, .7), (3.75, s * .3, 1.3), (3.5, s * .3, 1.9)], .06, 'cable', 8, 5)
fin(f, ao=.6)

tri = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in OBJ}; print('KIT', len(OBJ), 'objets', sum(tri.values()), 'triangles'); print(' '.join(f'{k}:{v}' for k, v in sorted(tri.items(), key=lambda t: -t[1])))
bpy.ops.export_scene.gltf(filepath=ARGS[0], export_format='GLB', export_apply=True, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_materials='EXPORT', export_animations=False, export_normals=True, export_texcoords=True)
if len(ARGS) > 1:
    # Planche de contrôle.
    x = z = 0; ligne = 0
    for o in sorted(OBJ, key=lambda o: -o.dimensions.z):
        o.data = o.data.copy()
        if o.name in ('porte_anneau', 'chevron', 'berceau'): o.location = {'porte_anneau': (17, 3, 3), 'chevron': (17, 3, 3), 'berceau': (17, 3, 0)}[o.name]; continue
        l = max(o.dimensions.x, .5) + .35
        if x + l > 13: x = 0; ligne += 1
        o.location = (x + l / 2, -ligne * 2.3, o.location.z + (1.2 if o.name in ('applique', 'kino') else 0)); x += l
    s = gpu(48, True); s.render.resolution_x, s.render.resolution_y = 1900, 1000; s.view_settings.view_transform = 'AgX'
    for m in MATS.values():
        nt = m.node_tree; b = nt.nodes['Principled BSDF']; c = b.inputs['Base Color'].default_value[:]
        if m.name in LUMINEUX and m.name not in ('verre',): b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = 3
        if m.name == 'verre': b.inputs['Alpha'].default_value = .4
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Couleur'; nt.links.new(melange(nt, 1.0, tuple(min(1, v * 1.5) for v in c[:3]), a.outputs[0], 'MULTIPLY'), b.inputs['Base Color'])
    bpy.ops.mesh.primitive_plane_add(size=80); g = bpy.data.materials.new('g'); g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.05, .05, .05, 1); bpy.context.object.data.materials.append(g)
    for p, e, c, t in (((2, -9, 9), 900, (1, .82, .6), 5), ((16, -8, 8), 700, (.6, .85, 1), 5), ((8, 9, 9), 500, (.7, .9, 1), 6)): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.color = c; l.size = t; o = bpy.data.objects.new('l', l); o.location = p; o.rotation_euler = (Vector((9, -2, 0)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o)
    c = bpy.data.cameras.new('c'); c.lens = 38; co = bpy.data.objects.new('c', c); co.location = (7.2, -24, 15); co.rotation_euler = (Vector((7.6, -4.6, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(co); s.camera = co
    s.render.filepath = ARGS[1]; bpy.ops.render.render(write_still=True)
