"""Les deux corps du jeu, à partir du personnage CC0 de Quaternius : lissés, habillés, coiffés. Aucun visage d'acteur.
Usage : blender -b -P personnages.py -- <eli décompressé.glb> <homme|femme> <sortie.glb>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
from mathutils import noise
SRC, QUI, SORTIE = ARGS[:3]; FEMME = QUI == 'femme'; vider(); bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); corps = next(o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.vertices) > 100)
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
for b in arm.pose.bones: b.custom_shape = None
G = {g.name: g.index for g in corps.vertex_groups}; me = corps.data; noms = [m.name for m in me.materials]
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); D = bm.verts.layers.deform.verify(); bm.normal_update()
def mat(n):
    if n not in noms: noms.append(n); me.materials.append(bpy.data.materials.new(n))
    return noms.index(n)
for n in ('Veste', 'Cuir', 'Metal', 'Barbe'): mat(n)
SK, YE, HA, SH, PA = (noms.index(n) for n in ('Skin', 'Eyes', 'Hair', 'Shirt', 'Pants'))
liss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))
def bosse(x, c, l): return math.exp(-((x - c) / l) ** 2)

# ---------- Silhouette ----------
for v in bm.verts:
    p = v.co; bras = liss(.5, .85, abs(p.x)) if p.z > 3.2 else 0; jambe = p.z < 2.3
    if FEMME:
        if not jambe and p.z < 4.1:
            k = 1 - .15 * bosse(p.z, 3.05, .33) - .1 * liss(3.3, 3.8, p.z) + .02 * bosse(p.z, 2.45, .3); p.x = p.x * (k if bras == 0 else 1 - (1 - k) * .5 * (1 - bras) - .03 * bras)
            if bras < 1: p.y = .02 + (p.y - .02) * (1 - .1 * (1 - bras)); p.y -= .055 * bosse(p.z, 3.47, .17) * liss(0, -.15, p.y) * (bosse(abs(p.x), .2, .17))
            if bras > 0: p.y = .085 + (p.y - .085) * (1 - .2 * bras); p.z = 3.79 + (p.z - 3.79) * (1 - .2 * bras)
        if p.z < 2.0: s = .31 * (1 if p.x > 0 else -1); p.x = s + (p.x - s) * .86; p.y = p.y * .9 if p.z > .4 else p.y
        if p.z > 4.12: p.x *= 1 - .1 * liss(4.4, 4.12, p.z)
    elif not jambe and p.z < 3.9 and bras < 1: p.x *= 1 + .07 * (1 - bras); p.y *= 1 + .1 * (1 - bras) * bosse(p.z, 2.8, .5)
    if p.z > 4.1: k = 1 + .13 * liss(4.1, 4.3, p.z); p.x *= k; p.y = .05 + (p.y - .05) * k; p.z = 4.1 + (p.z - 4.1) * k  # tête un peu plus grande : lisible vue d'en haut
bm.normal_update()
haut = lambda z: 4.1 + (z - 4.1) * 1.13

def coque(matiere, zone, ep, m, bord=True):
    """Double une partie du corps et l'écarte : un vêtement qui suit exactement les os."""
    src = [f for f in bm.faces if f.material_index == matiere and all(zone(v.co) for v in f.verts)]; ens = set(src); couverts = [v for v in {v for f in src for v in f.verts} if all(f in ens for f in v.link_faces)]
    r = bmesh.ops.duplicate(bm, geom=src); fs = [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]; vs = {v for f in fs for v in f.verts}; bm.normal_update()
    dep = {v: v.normal * (ep(v.co) if callable(ep) else ep) for v in vs}
    for v, d in dep.items(): v.co += d
    if bord:  # ce qui est caché dessous rentre un peu : plus rien ne traverse le vêtement
        for v in couverts: v.co -= v.normal * .045
    for f in fs: f.material_index = m
    if bord:
        e = [x for x in {e for f in fs for e in f.edges} if len(x.link_faces) == 1]; q = bmesh.ops.extrude_edge_only(bm, edges=e); nv = [g for g in q['geom'] if isinstance(g, bmesh.types.BMVert)]
        for v in nv: o = min((x for x in dep), key=lambda x: (x.co - v.co).length_squared); v.co -= dep[o] * 1.1
        for g in q['geom']:
            if isinstance(g, bmesh.types.BMFace): g.material_index = m
    return fs
c = lambda f: f.calc_center_median()
# Cheveux : plus de volume, mèches.
for v in {v for f in bm.faces if f.material_index == HA and c(f).z > haut(4.52) for v in f.verts}:
    a = math.atan2(v.co.x, -v.co.y); v.co += v.normal * ((.035 if FEMME else .05) + .022 * math.sin(a * 9 + v.co.z * 7) + .03 * noise.noise(v.co * 5))
if not FEMME: coque(SK, lambda p: haut(4.1) < p.z < haut(4.33) and p.y < .12 and not (abs(p.x) < .1 and haut(4.215) < p.z), .01, noms.index('Barbe'), False)
# Veste ouverte, sans manches pour l'une, avec manches retroussées pour l'autre.
BX = .72 if FEMME else 1.55; BZ = 2.62 if FEMME else 2.44
ouverture = lambda p: .06 + .05 * liss(3.2, 3.95, p.z)
coque(SH, lambda p: abs(p.x) < BX and p.z > BZ and not (p.y < .05 and abs(p.x) < ouverture(p)), lambda p: .035 + .02 * liss(3.2, 2.5, p.z), noms.index('Veste'))
# Bottes.
coque(PA, lambda p: p.z < .8, .035, noms.index('Cuir'))
for f in bm.faces:
    if f.material_index == YE and c(f).z < 1: f.material_index = noms.index('Cuir')

def poids(v, d):
    # La couche des poids se redemande à chaque fois : ajouter un volume périme l'ancienne.
    couche = v[bm.verts.layers.deform.verify()]
    for n, w in d.items():
        if w > 0: couche[G[n]] = w
def ajouter(forme, m, os):
    """Ajoute des volumes de la boîte à outils, accrochés à un os (ou à des os selon la hauteur)."""
    # Recopie point par point : bm.from_mesh() perd les poids quand le maillage ajouté n'en a pas.
    bmesh.ops.recalc_face_normals(forme.bm, faces=forme.bm.faces); neufs = {v: bm.verts.new(v.co) for v in forme.bm.verts}
    for v in neufs.values(): poids(v, os(v.co) if callable(os) else os)
    for f in forme.bm.faces: g = bm.faces.new([neufs[v] for v in f.verts]); g.material_index = m; g.smooth = True
    forme.bm.free()
# Ceinture : une boucle et deux pochettes.
f = Forme('c'); k = .92 if FEMME else 1.06
for x, y, l, p, h in ((-.4 * k, -.02, .1, .26, .24), (.4 * k, .05, .09, .2, .2)): f.boite(x, y, 2.2, l, p, h, 'x', .025, 2)
ajouter(f, noms.index('Cuir'), {'Hips': 1})
if FEMME:
    def tete(p): w = liss(4.0, 4.3, p.z); return {'Head': w, 'Torso': (1 - w)} if w < 1 else {'Head': 1}
    # Chevelure longue : une nappe derrière la tête, en mèches, qui tombe sur les épaules.
    NA, NZ = 44, 22; faces = []
    for couche in (0, 1):
        gr = []
        for j in range(NZ + 1):
            t = j / NZ; ligne = []
            for i in range(NA + 1):
                u = i / NA * 2 - 1; ouv = math.radians(118 - 14 * t); a = u * ouv; frange = .12 * noise.noise(Vector((u * 6, 1, 4))) + .1 * abs(u) ** 2
                z = haut(4.74) - t * (1.3 - frange); g = liss(haut(4.8), haut(4.55), z); bas = liss(4.35, 3.75, z)
                rx = (.2 + .13 * g + .05 * bas) - .05 * liss(3.8, 3.4, z); ry = .24 + .16 * g - .06 * bosse(z, 4.2, .15) + .02 * bas; meche = .013 * math.sin(a * 15 + z * 3) + .02 * noise.noise(Vector((u * 5, z * 2.2, 0)))
                r = 1 - couche * .13; ligne.append(bm.verts.new((math.sin(a) * (rx + meche) * r, .07 + math.cos(a) * (ry + meche) * r, z)))
            gr.append(ligne)
        for j in range(NZ):
            for i in range(NA): q = (gr[j][i], gr[j + 1][i], gr[j + 1][i + 1], gr[j][i + 1]); faces.append(bm.faces.new(q if couche else q[::-1]))
        if couche: ext2 = gr
        else: ext1 = gr
    for i in range(NA): faces.append(bm.faces.new((ext1[NZ][i], ext1[NZ][i + 1], ext2[NZ][i + 1], ext2[NZ][i])))
    for j in range(NZ):
        for i in (0, NA): faces.append(bm.faces.new((ext1[j][i], ext1[j + 1][i], ext2[j + 1][i], ext2[j][i])))
    for v in {v for f in faces for v in f.verts}: poids(v, tete(v.co))
    for f in faces: f.material_index = HA; f.smooth = True
    # Mèches du devant, de part et d'autre de la raie.
    f = Forme('m'); H = haut
    for s in (-1, 1):
        for d in range(3): e = d * .022; f.tube([(.05 + s * .02, -.2 + e, H(4.83)), (s * .2 + .02, -.27 + e, H(4.72)), (s * (.3 + e * .4), -.17 + e * 2, H(4.52)), (s * (.31 + e * .3), -.11 + e * 2, H(4.3)), (s * .29, -.14 + e * 2, 4.12), (s * .25, -.2 + e * 2, 3.86 - d * .05)], lambda t: .045 * (1 - .7 * t ** 3) * (.55 + min(1, t * 5) * .45), 'x', 7, 6)
    ajouter(f, HA, tete)
for f in bm.faces: f.smooth = True
L = bm.verts.layers.deform.verify(); perdus = [v for v in bm.verts if sum(v[L].values()) < .01]; assert not perdus, f'{len(perdus)} points sans os'
bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if f.material_index in (noms.index('Cuir'),)]); bm.to_mesh(me); bm.free(); me.update()
# Au plus quatre os par sommet.
bpy.context.view_layer.objects.active = corps; corps.select_set(True); bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
print('TRIANGLES', sum(len(p.vertices) - 2 for p in me.polygons), [a.name for a in bpy.data.actions])
bpy.ops.export_scene.gltf(filepath=SORTIE, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='ACTIONS', export_texcoords=False, export_force_sampling=True, export_optimize_animation_size=True)
