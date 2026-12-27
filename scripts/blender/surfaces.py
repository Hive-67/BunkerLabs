"""Sol et mur du vaisseau : modélisés en relief, puis rendus de face en textures (couleur, normale, occlusion/rugosité/métal).
Usage : blender -b -P surfaces.py -- <sol|mur> <dossier de sortie> [taille]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *

QUOI, SORTIE, TAILLE = ARGS[0], ARGS[1], int(ARGS[2]) if len(ARGS) > 2 else 2048
LX, LY = {'sol': (4.0, 4.0), 'mur': (4.0, 3.2), 'usure': (2.0, 2.0)}[QUOI]; DESSUS = QUOI != 'mur'
CHANFREIN_LISSE[0] = False; vider(); R = random.Random(11)

# nom : couleur, couleur usée sur les arêtes, métal, rugosité, force des taches, relief fin
TEINTES = {
    'metal': ('#4d443a', '#9a8468', 1.0, .46, .55, .25), 'fonce': ('#262320', '#6d6052', 1.0, .55, .5, .25), 'clair': ('#6a5b48', '#b59a74', 1.0, .4, .55, .2),
    'laiton': ('#7d5a2c', '#d8a860', 1.0, .32, .5, .1), 'vide': ('#050505', '#0a0a0a', .2, .9, .1, 0), 'cable': ('#141414', '#2a2a2a', .0, .7, .3, .1), 'cuivre': ('#6b3f28', '#c98058', 1.0, .38, .5, .1),
    'patine': ('#554a3e', '#a08a6e', 1.0, .43, .55, .25),
    'grille': ('#34302b', '#8d7b64', 1.0, .5, .5, .15),
}
if QUOI == 'usure': TEINTES = {'usure': ('#d8d4cc', '#ffffff', 1.0, .5, .8, .5)}  # patine neutre, multipliée par la couleur des objets
AXES = 'XY' if DESSUS else 'XZ'

def matiere(nom):
    base, use, metal, rug, taches, fin = TEINTES[nom]
    m = bpy.data.materials.new(nom); nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes, nt.links
    gros = bruit_tore(nt, LX, LY, 1.1, 5, 3.1, AXES); moyen = bruit_tore(nt, LX, LY, 4.2, 6, 1.7, AXES); micro = bruit_tore(nt, LX, LY, 26, 4, .3, AXES)
    geo = N.new('ShaderNodeNewGeometry'); bev = N.new('ShaderNodeBevel'); bev.samples = 8; bev.inputs['Radius'].default_value = .012
    dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs['Normal'], dot.inputs[1])
    # Arêtes : là où la normale adoucie s'écarte de la vraie, et sur les chanfreins qui ne regardent ni de face ni de côté.
    face = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['True Normal'], face.inputs[0]); vers = calc(nt, 'ABSOLUTE', face.outputs['Z' if DESSUS else 'Y'])
    chanf = calc(nt, 'MULTIPLY', rampe(nt, vers, .25, .55), calc(nt, 'SUBTRACT', 1.0, rampe(nt, vers, .9, .985)))
    arete = calc(nt, 'MAXIMUM', chanf, rampe(nt, calc(nt, 'SUBTRACT', 1.0, dot.outputs['Value']), .02, .2))
    arete = calc(nt, 'MULTIPLY', arete, rampe(nt, moyen, .38, .62), borne=True)
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = .22; ao2 = N.new('ShaderNodeAmbientOcclusion'); ao2.samples = 16; ao2.inputs['Distance'].default_value = .06
    AO = calc(nt, 'MULTIPLY', ao.outputs['AO'], calc(nt, 'MULTIPLY_ADD', ao2.outputs['AO'], .5, .5))
    # Rayures : bruit étiré.
    val = calc(nt, 'MULTIPLY_ADD', gros, taches * 1.5, 1 - taches * .75); val = calc(nt, 'MULTIPLY', val, calc(nt, 'MULTIPLY_ADD', micro, .35, .82))
    c = melange(nt, 1.0, lin(base), (1, 1, 1), 'MULTIPLY'); g = N.new('ShaderNodeCombineColor'); [L.new(val, g.inputs[i]) for i in range(3)]; c = melange(nt, 1.0, c, g.outputs[0], 'MULTIPLY')
    rouille = calc(nt, 'MULTIPLY', rampe(nt, gros, .56, .72), rampe(nt, moyen, .45, .6)); c = melange(nt, calc(nt, 'MULTIPLY', rouille, .55 * taches), c, lin('#5a3018'))
    c = melange(nt, calc(nt, 'MULTIPLY', arete, .75), c, lin(use)); crasse = calc(nt, 'SUBTRACT', 1.0, rampe(nt, AO, .25, .85)); c = melange(nt, calc(nt, 'MULTIPLY', crasse, .8), c, lin('#0d0a07'))
    r = calc(nt, 'ADD', calc(nt, 'MULTIPLY_ADD', moyen, .5, rug - .25), calc(nt, 'SUBTRACT', calc(nt, 'MULTIPLY', crasse, .3), calc(nt, 'MULTIPLY', arete, .12)), borne=True); r = calc(nt, 'ADD', r, calc(nt, 'MULTIPLY', rouille, .2), borne=True)
    me = calc(nt, 'MULTIPLY', metal, calc(nt, 'SUBTRACT', 1.0, calc(nt, 'MULTIPLY', calc(nt, 'MAXIMUM', rouille, calc(nt, 'MULTIPLY', crasse, .8)), .7)))
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = fin; bump.inputs['Distance'].default_value = .004; L.new(calc(nt, 'ADD', micro, moyen), bump.inputs['Height']); L.new(bev.outputs[0], bump.inputs['Normal'])
    s = N.new('ShaderNodeSeparateXYZ'); L.new(bump.outputs[0], s.inputs[0]); nn = N.new('ShaderNodeCombineColor')
    X, Y, Z = (s.outputs['X'], s.outputs['Y'], s.outputs['Z']) if DESSUS else (s.outputs['X'], s.outputs['Z'], calc(nt, 'MULTIPLY', s.outputs['Y'], -1.0))
    for i, v in enumerate((X, Y, Z)): L.new(calc(nt, 'MULTIPLY_ADD', v, .5, .5), nn.inputs[i])
    orm = N.new('ShaderNodeCombineColor'); L.new(rampe(nt, AO, 0, .95), orm.inputs[0]); L.new(r, orm.inputs[1]); L.new(me, orm.inputs[2])
    em = N.new('ShaderNodeEmission'); out = N.new('ShaderNodeOutputMaterial'); L.new(em.outputs[0], out.inputs[0]); m['p'] = 1
    PASSES.setdefault('couleur', []).append((nt, c, em)); PASSES.setdefault('normale', []).append((nt, nn.outputs[0], em)); PASSES.setdefault('orm', []).append((nt, orm.outputs[0], em)); return m
PASSES = {}; MATS = {n: matiere(n) for n in TEINTES}

def rivets(f, x0, y0, x1, y1, z, pas=.16, r=.011, mat='clair'):
    n = max(1, round(math.hypot(x1 - x0, y1 - y0) / pas))
    for i in range(n + 1): t = i / n; f.cyl(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z, r, .008, mat, 10, r * .6)

def sol():
    f = Forme('sol'); f.boite(0, 0, -.4, 4.4, 4.4, .05, 'vide', 0)
    # Une trame de poutres, puis des dalles toutes différentes posées dedans.
    pavage = [(0, 0, 2, 1), (2, 0, 1, 1), (3, 0, 1, 2), (0, 1, 1, 1), (1, 1, 2, 1), (0, 2, 1, 2), (1, 2, 1, 1), (2, 2, 2, 1), (1, 3, 1, 1), (2, 3, 1, 1), (3, 3, 1, 1)]
    genres = ['pleine', 'pleine', 'grille', 'pleine', 'croix', 'pleine', 'trappe', 'nervures', 'pleine', 'pleine', 'pleine']
    for i, ((cx, cy, w, h), g) in enumerate(zip(pavage, genres)):
        x0, y0, x1, y1 = -2 + cx + .022, -2 + cy + .022, -2 + cx + w - .022, -2 + cy + h - .022; x, y, l, p = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0; z = R.uniform(-.006, .004)
        if g == 'grille':
            b = .07; f.boite(x, y0 + b / 2, -.05, l, b, .05 + z, 'metal', .008, 2); f.boite(x, y1 - b / 2, -.05, l, b, .05 + z, 'metal', .008, 2); f.boite(x0 + b / 2, y, -.05, b, p - 2 * b, .05 + z, 'metal', .008, 2); f.boite(x1 - b / 2, y, -.05, b, p - 2 * b, .05 + z, 'metal', .008, 2)
            n = 13
            for k in range(n): f.boite(x0 + b + (l - 2 * b) * (k + .5) / n, y, -.045, .022, p - 2 * b, .038, 'grille', .004)
            for k in (1, 2, 3): f.boite(x, y0 + b + (p - 2 * b) * k / 4, -.05, l - 2 * b, .016, .03, 'grille', .003)
            for k, c in enumerate(('cable', 'cable', 'cable')): f.cyl(x, y - .22 + k * .2, -.2 - .03 * k, .05 - .008 * k, l, c, 14, axe='x')
            rivets(f, x0 + .035, y0 + .035, x1 - .035, y0 + .035, z, .28); rivets(f, x0 + .035, y1 - .035, x1 - .035, y1 - .035, z, .28); continue
        f.boite(x, y, -.08, l, p, .08 + z, 'metal' if i % 4 else 'patine', .012, 2)
        if g == 'nervures':
            n = int(p / .1) if w > h else int(l / .1); m = .12
            for k in range(1, n):
                if w > h: f.boite(x, y0 + p * k / n, z - .002, l - 2 * m, .035, .008, 'metal', .004)
                else: f.boite(x0 + l * k / n, y, z - .002, .035, p - 2 * m, .008, 'metal', .004)
            for sx in (x0 + .05, x1 - .05): rivets(f, sx, y0 + .06, sx, y1 - .06, z, .2)
        elif g == 'pleine':
            m = .1; f.boite(x, y, z - .004, l - 2 * m, p - 2 * m, .012, 'metal', .006, 2)
            if R.random() < .5: f.boite(x, y, z + .004, l - .34, p - .34, .008, 'metal', .006, 2)
            for a, b in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)): f.cyl(a + (.05 if a == x0 else -.05), b + (.05 if b == y0 else -.05), z, .017, .009, 'clair', 6, .015)
            if p > 1.5: f.boite(x, y, z + .008, .3, p - .6, .008, 'metal', .005)
        elif g == 'croix':
            f.boite(x, y, z - .004, l - .16, .16, .014, 'clair', .006, 2); f.boite(x, y, z - .002, .16, p - .16, .014, 'clair', .006, 2); f.tour([(.27, z), (.27, z + .016), (.21, z + .016), (.21, z)], 'laiton', 40, x=x, y=y); f.cyl(x, y, z, .205, .02, 'fonce', 40, ch=.004); f.boite(x, y, z + .016, .28, .03, .01, 'laiton', .004); f.boite(x, y, z + .016, .03, .28, .01, 'laiton', .004)
            for a in range(8): f.cyl(x + math.cos(a * math.pi / 4) * .24, y + math.sin(a * math.pi / 4) * .24, z + .014, .01, .006, 'clair', 8)
        elif g == 'trappe':
            f.boite(x, y, z - .002, .74, .74, .016, 'fonce', .01, 2); f.boite(x, y, z + .01, .6, .6, .01, 'metal', .008, 2); f.tore(x + .16, y, z + .024, .06, .011, 'laiton', 28, 8)
            for s in (-1, 1): f.cyl(x - .32, y + s * .18, z + .018, .02, .14, 'clair', 12, axe='y')
    return f.objet(MATS)

def mur():
    """Mur de 4 m, vu du sud (la caméra regarde vers +y). La face est à y = 0, le relief vient vers -y."""
    f = Forme('mur'); B = lambda x, z, l, h, sort, mat='metal', ch=.012, seg=2, y=0: f.boite(x, y - sort / 2, z, l, sort, h, mat, ch, seg)
    f.boite(0, .1, -.1, 4.4, .1, 3.5, 'vide', 0)
    f.boite(0, .025, 0, 4.0, .05, 3.2, 'fonce', 0)
    B(0, 0, 4, .2, .1, 'fonce'); B(0, .2, 4, .05, .12, 'laiton', .01); B(0, 1.12, 4, .1, .07, 'metal'); B(0, 1.155, 4, .025, .085, 'laiton', .006); B(0, 2.72, 4, .07, .09, 'laiton', .01); B(0, 2.79, 4, .41, .13, 'metal', .02); B(0, 2.93, 4, .1, .15, 'fonce', .01)
    for k in range(8): f.cyl(-1.75 + k * .5, -.13, 2.88, .013, .012, 'clair', 8, axe='y')
    for m in (-1, 1):
        c = m * 1.0
        for s in (-1, 1): B(c + s * .94, .25, .12, 2.47, .075, 'metal', .014)   # montants du module
        for s in (-1, 1):
            for k in range(9): f.cyl(c + s * .94, -.078, .36 + k * .28, .012, .01, 'clair', 8, axe='y')
        # Bas : deux panneaux à cadre.
        for s in (-1, 1):
            x = c + s * .435; B(x, .3, .8, .77, .035, 'metal', .02); B(x, .37, .64, .63, .05, 'fonce', .012)
            if m * s > 0:
                for k in range(6): B(x, .43 + k * .09, .54, .045, .066, 'metal', .008)
            else: B(x, .42, .5, .53, .062, 'clair', .014); [f.cyl(x + a * .21, -.064, .69 + b * .22, .012, .01, 'laiton', 8, axe='y') for a in (-1, 1) for b in (-1, 1)]
        # Haut : une grande baie en arche, nervurée d'un côté, technique de l'autre.
        if m < 0:
            for k in range(11): f.cyl(c - .75 + k * .15, -.012, 1.3, .042, 1.34, 'metal', 14); 
            B(c, 1.27, 1.72, .05, .075, 'clair', .01); B(c, 2.62, 1.72, .05, .075, 'clair', .01); B(c, 1.92, 1.72, .07, .068, 'fonce', .01)
            for k in range(7): f.cyl(c - .72 + k * .24, -.07, 1.955, .011, .012, 'laiton', 8, axe='y')
        else:
            B(c, 1.28, 1.7, 1.38, .02, 'fonce', .01)
            for s, l in ((-1, .7), (1, .86)): B(c + s * .43, 1.36, l, 1.22, .045, 'metal', .03, 3)
            B(c - .43, 1.5, .5, .94, .06, 'fonce', .02)
            for k in range(8): B(c - .43, 1.56 + k * .11, .42, .05, .078, 'clair', .01)
            f.tour([(.3, .045), (.3, .085), (.24, .085), (.22, .06), (0, .06)], 'laiton', 48, x=c + .43, y=0, z=2.12, axe='y'); f.cyl(c + .43, -.06, 2.12, .19, .03, 'fonce', 48, axe='y'); B(c + .43, 2.09, .42, .06, .095, 'clair', .01)
            for a in range(8): f.cyl(c + .43 + math.cos(a * .785 + .39) * .27, -.088, 2.12 + math.sin(a * .785 + .39) * .27, .011, .012, 'clair', 8, axe='y')
            B(c + .43, 1.44, .56, .22, .062, 'fonce', .012); [B(c + .25 + k * .12, 1.5, .07, .1, .074, 'clair', .008) for k in range(4)]
    # Tuyaux qui courent en haut.
    for z, r, m in ((2.52, .035, 'cuivre'),):
        f.cyl(0, -.1, z, r, 4.4, m, 16, axe='x'); [f.cyl(x, -.1, z, r + .012, .05, 'clair', 16, axe='x') for x in (-1.94, -.06, .06, 1.94)]
    return f.objet(MATS)

def usure(): f = Forme('usure'); f.boite(0, 0, -.1, LX + 1, LY + 1, .1, 'usure', 0); return f.objet(MATS)
o = {'sol': sol, 'mur': mur, 'usure': usure}[QUOI]()
# Voisins : la texture se raccorde, l'occlusion des bords aussi.
for i in (-1, 0, 1):
    for j in ((-1, 0, 1) if DESSUS else (0,)):
        if (i or j) and QUOI != 'usure': q = o.copy(); q.location = (i * LX, j * LY, 0); bpy.context.scene.collection.objects.link(q)
s = gpu(48); s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = LX; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co
if DESSUS: co.location = (0, 0, 5)
else: co.location = (0, -5, 1.6); co.rotation_euler = (math.pi / 2, 0, 0)
s.render.resolution_x = TAILLE; s.render.resolution_y = round(TAILLE * LY / LX); s.render.filter_size = 1.0
for nom, liste in PASSES.items():
    s.view_settings.view_transform = 'Standard' if nom == 'couleur' else 'Raw'
    s.render.image_settings.color_depth = '8'
    for nt, sortie, em in liste: nt.links.new(sortie, em.inputs[0])
    s.render.filepath = os.path.join(SORTIE, f'{QUOI}-{nom}.png'); bpy.ops.render.render(write_still=True)
