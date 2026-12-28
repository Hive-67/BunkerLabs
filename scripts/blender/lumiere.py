"""Éclaire tout le vaisseau avec Cycles. Voir scripts/lumiere.mjs. Deux mesures par mode d'éclairage :
 - le sol, photographié de dessus (ombres nettes sous les meubles) ;
 - l'espace : une grille de points, six petites facettes par point, et la lumière reçue par chacune."""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
import numpy as np
from mathutils.bvhtree import BVHTree
D = ARGS[0]; MODES = ARGS[1:] or ['secours', 'normal', 'stable', 'plein']; PX = 20; PAS = .5; SOL, SONDES = (int(os.environ.get(k, v)) for k, v in (('SOL', 128), ('SONDES', 96)))
P = json.load(open(os.path.join(D, 'plan.json'))); X0, Z0, X1, Z1 = P['limites']; vider(); S = bpy.context.scene
def mat(nom, c, r=1.0, me=0.0):
    m = bpy.data.materials.new(nom); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me; return m
def maillage(nom, a, m):
    n = len(a) // 3; me = bpy.data.meshes.new(nom); co = np.stack([a[0::3], -a[2::3], a[1::3]], 1); me.vertices.add(n); me.vertices.foreach_set('co', co.ravel()); me.loops.add(n); me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32)); me.polygons.add(n // 3); me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32)); me.update(calc_edges=True)
    me.materials.append(m); o = bpy.data.objects.new(nom, me); S.collection.objects.link(o); o.visible_camera = False; return o, co
lire = lambda n: np.fromfile(os.path.join(D, n + '.bin'), dtype=np.float32)
(murs, cm), (objets, co) = maillage('mur', lire('mur'), mat('m', (.20, .20, .20))), maillage('objet', lire('objet'), mat('o', (.17, .17, .17)))
def plan(nom, r, z, m, visible): me = bpy.data.meshes.new(nom); me.from_pydata([(r[0], -r[1], z), (r[2], -r[1], z), (r[2], -r[3], z), (r[0], -r[3], z)], [], [(0, 1, 2, 3)]); me.materials.append(m); o = bpy.data.objects.new(nom, me); S.collection.objects.link(o); o.visible_camera = visible
sol = mat('sol', (.24, .24, .24)); noir = mat('p', (.10, .10, .10))
for p in P['pieces']: plan('sol', p['rect'], 0, sol, True); plan('plafond', p['rect'], p['hauteur'] + (1.4 if p.get('verriere') else .3), noir, False)

# ----- Les lampes. Chacune garde son genre : on règle sa force à chaque mode -----
L = []
def lampe(genre, pos, c, taille, vers=None, angle=None, force=None):
    l = bpy.data.lights.new('l', genre); l.color = lin(c); o = bpy.data.objects.new('l', l); o.location = (pos[0], -pos[2], pos[1])
    if genre == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = taille; l.spread = math.radians(angle or 180)
    elif genre == 'SPOT': l.shadow_soft_size = taille; l.spot_size = math.radians(angle or 60); l.spot_blend = .55
    else: l.shadow_soft_size = taille
    if vers: o.rotation_euler = Vector((vers[0], -vers[2], vers[1])).to_track_quat('-Z', 'Y').to_euler()
    S.collection.objects.link(o); L.append((l, force, o))
rang = {'secours': 0, 'normal': 1, 'stable': 2, 'plein': 3}
for i, l in enumerate(P['lampes']):
    f = {m: P['modes'][m][i] for m in rang}; bleu = l['zone'] == 'stases'
    lampe('AREA', (l['x'] + l['dx'] * .16, 2.22, l['z'] + l['dz'] * .16), l['couleur'], (.66, .1), (l['dx'] * .5, -1, l['dz'] * .5), 150, lambda m, f=f: f[m] * (62 if m != 'secours' else 46))   # une applique éclaire surtout sous elle
    lampe('AREA', (l['x'] + l['dx'] * .16, 2.30, l['z'] + l['dz'] * .16), l['couleur'], (.66, .06), (l['dx'] * .35, 1, l['dz'] * .35), 130, lambda m, f=f: f[m] * 16)                                # et lèche un peu le mur au-dessus
for l in P['plafonniers']:
    k = {'mort': (0, 0, .25, 1), 'faible': (0, .35, .7, 1), 'bon': (0, .85, 1, 1)}[l['etat']]
    lampe('AREA', (l['x'], l['y'] - .06, l['z']), l['couleur'], (1.1, .42), (0, -1, 0), 96, lambda m, k=k, h=l['y']: k[rang[m]] * 105 * max(1, h / 3.2) ** 1.5)
for l in P['projecteurs']: lampe('SPOT', l['pos'], l['couleur'], .12, l['vers'], l.get('angle', 50), lambda m, f=l['force']: f[rang[m]])
for l in P['lueurs']:                                              # les lignes de lumière moulées dans les grandes formes
    lampe('AREA', (l['x'], l['y'], l['z']), l['couleur'], (l['l'], l['h']), (l['dx'], l['dy'], l['dz']), 150, lambda m, l=l: l['puissance'] * l['force'][rang[m]] / l['force'][1])
    zl = -Vector((l['dx'], -l['dz'], l['dy'])).normalized(); xl = Vector((1, 0, 0)) if l['axe'] == 'x' else Vector((0, 1, 0)); xl = (xl - zl * xl.dot(zl)).normalized()   # la longueur suit l'axe de la ligne
    L[-1][2].rotation_euler = Matrix((xl, zl.cross(xl), zl)).transposed().to_euler()
for x, y, z in P['ecrans']: lampe('POINT', (x, y + .25, z), '#6fe3e1', .15, None, None, lambda m: 3 if m == 'secours' else 4.5)
for x, z, r, ouvert in P['caissons']: a = math.radians(r); lampe('POINT', (x + math.sin(a) * .75, 1.3, z + math.cos(a) * .75), '#ffa23a' if ouvert else '#5fb8ff', .2, None, None, lambda m: 5)
for p in P['pieces']:
    x0, z0, x1, z1 = p['rect']
    if p.get('verriere'): a, b, c, d = p['verriere']; lampe('AREA', ((a + c) / 2, p['hauteur'] + 1.3, (b + d) / 2), '#8fb8ee', (c - a, d - b), (0, -1, 0), 120, lambda m: 420)
    if p.get('baie') == 'nord': lampe('AREA', ((x0 + x1) / 2, 2.9, z0 + .3), '#7fb4e0', (x1 - x0, 4.2), (0, -.3, 1), None, lambda m: 260)
S.world = bpy.data.worlds.new('w'); S.world.color = (0, 0, 0)

# ----- Moteur : la carte graphique si elle existe, sinon le processeur -----
S.render.engine = 'CYCLES'; C = S.cycles; C.device = 'CPU'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); g = [d for d in pr.devices if d.type == 'OPTIX']
    for d in pr.devices: d.use = d.type == 'OPTIX'
    if g: C.device = 'GPU'
except Exception: pass
C.max_bounces = 6; C.diffuse_bounces = 5; C.sample_clamp_indirect = 4; C.use_adaptive_sampling = False; S.view_settings.view_transform = 'Raw' if False else 'Standard'

# ----- La grille de points : dans les salles, hors des murs et des meubles -----
nx, ny, nz = round((X1 - X0) / PAS), math.ceil(max(p['hauteur'] for p in P['pieces']) / PAS), round((Z1 - Z0) / PAS); GR = {'min': [X0, 0, Z0], 'pas': PAS, 'n': [nx, ny, nz], 'max': 6.0}
tri = np.concatenate([cm, co]); arbre = BVHTree.FromPolygons(tri.tolist(), np.arange(len(tri)).reshape(-1, 3).tolist())
pts = []
for y in range(ny):
    for z in range(nz):
        for x in range(nx):
            q = (X0 + (x + .5) * PAS, (y + .5) * PAS, Z0 + (z + .5) * PAS); p = next((p for p in P['pieces'] if p['rect'][0] + .16 < q[0] < p['rect'][2] - .16 and p['rect'][1] + .16 < q[2] < p['rect'][3] - .16 and q[1] < p['hauteur']), None)
            if not p: continue
            v = Vector((q[0], -q[2], q[1])); h = arbre.ray_cast(v, Vector((.31, .17, .93)), 12)
            if h[0] is not None and h[1].dot(Vector((.31, .17, .93))) > 0 and h[3] < 1.2: continue      # on voit l'intérieur d'une face : le point est dans un objet
            pts.append((x + nx * (z + nz * y), v))
AX = [Vector(a) for a in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0))]   # est, ouest, haut, bas, sud, nord (z du jeu = -y)
T = math.ceil(math.sqrt(len(pts) * 6)); V, U = [], []; e = .004
for n, (i, v) in enumerate(pts):
    for k, a in enumerate(AX):
        q = a.to_track_quat('Z', 'Y'); t = n * 6 + k; tx, ty = t % T, t // T
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): V.append(v + a * .004 + q @ Vector((sx * e, sy * e, 0))); U += [(tx + .5 + sx * .45) / T, (ty + .5 + sy * .45) / T]
me = bpy.data.meshes.new('sondes'); me.from_pydata(V, [], np.arange(len(V)).reshape(-1, 4).tolist()); me.uv_layers.new(name='u'); me.uv_layers[0].data.foreach_set('uv', U)
ms = mat('sondes', (1, 1, 1)); img = bpy.data.images.new('mesure', T, T, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; nd = ms.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; ms.node_tree.nodes.active = nd; me.materials.append(ms)
sondes = bpy.data.objects.new('sondes', me); S.collection.objects.link(sondes)
for k in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(sondes, 'visible_' + k, False)
print('grille', nx, ny, nz, '·', len(pts), 'points ·', T, 'px ·', len(L), 'lampes', flush=True)
P['grille'] = GR; json.dump(P, open(os.path.join(D, 'plan.json'), 'w'))

c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(X1 - X0, Z1 - Z0); o = bpy.data.objects.new('c', c); o.location = ((X0 + X1) / 2, -(Z0 + Z1) / 2, 20); S.collection.objects.link(o); S.camera = o
S.render.resolution_x = round((X1 - X0) * PX); S.render.resolution_y = round((Z1 - Z0) * PX); S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'
for mode in MODES:
    t0 = time.time()
    for l, f, _ in L: l.energy = f(mode)
    sondes.hide_render = True; C.samples = SOL; C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; S.render.filepath = os.path.join(D, mode + '-sol.png'); bpy.ops.render.render(write_still=True); t1 = time.time()
    sondes.hide_render = False; C.samples = SONDES; C.use_denoising = False; bpy.ops.object.select_all(action='DESELECT'); sondes.select_set(True); bpy.context.view_layer.objects.active = sondes
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
    px = np.empty(T * T * 4, dtype=np.float32); img.pixels.foreach_get(px); m = px.reshape(-1, 4)[:len(pts) * 6, :3].reshape(-1, 18); r = np.full((nx * ny * nz, 18), -1, dtype=np.float32); r[[i for i, _ in pts]] = m; r.tofile(os.path.join(D, mode + '-volume.bin'))
    print(mode, 'sol', round(t1 - t0), 's · espace', round(time.time() - t1), 's · moyenne', m.mean().round(3), 'maxi', m.max().round(2), flush=True)
