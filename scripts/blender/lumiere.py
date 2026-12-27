"""Éclaire tout le vaisseau avec Cycles et photographie la lumière reçue au sol, vue de dessus. Voir scripts/lumiere.mjs."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
import numpy as np
D, MODE = ARGS[0], ARGS[1]; PX = 20; P = json.load(open(os.path.join(D, 'plan.json'))); X0, Z0, X1, Z1 = P['limites']; H = P['H']; vider(); S = bpy.context.scene
def mat(nom, c, r=1.0, me=0.0):
    m = bpy.data.materials.new(nom); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me; return m
def maillage(nom, a, m, visible):
    n = len(a) // 3; me = bpy.data.meshes.new(nom); me.vertices.add(n); me.vertices.foreach_set('co', np.stack([a[0::3], -a[2::3], a[1::3]], 1).ravel()); me.loops.add(n); me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32)); me.polygons.add(n // 3); me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32)); me.update(calc_edges=True)
    me.materials.append(m); o = bpy.data.objects.new(nom, me); S.collection.objects.link(o); o.visible_camera = visible; return o
lire = lambda n: np.fromfile(os.path.join(D, n + '.bin'), dtype=np.float32)
maillage('mur', lire('mur'), mat('m', (.3, .25, .2)), False); objets = maillage('objet', lire('objet'), mat('o', (.25, .21, .17)), False)
def plan(nom, r, z, m, visible): me = bpy.data.meshes.new(nom); me.from_pydata([(r[0], -r[1], z), (r[2], -r[1], z), (r[2], -r[3], z), (r[0], -r[3], z)], [], [(0, 1, 2, 3)]); me.materials.append(m); o = bpy.data.objects.new(nom, me); S.collection.objects.link(o); o.visible_camera = visible
sol = mat('sol', (.4, .36, .32))
for p in P['pieces']: plan('sol', p['rect'], 0, sol, True); plan('plafond', p['rect'], H + .01, mat('p', (.12, .1, .09)), False)
def lampe(genre, pos, c, w, taille, vers=None):
    l = bpy.data.lights.new('l', genre); l.color = lin(c); l.energy = w; o = bpy.data.objects.new('l', l); o.location = (pos[0], -pos[2], pos[1])
    if genre == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = taille; o.rotation_euler = Vector((vers[0], -vers[2], vers[1])).to_track_quat('-Z', 'Y').to_euler()
    else: l.shadow_soft_size = taille
    S.collection.objects.link(o)
for l, f in zip(P['lampes'], P['modes'][MODE]):
    if f > 0: lampe('AREA', (l['x'] + l['dx'] * .14, 2.25, l['z'] + l['dz'] * .14), '#4a7fd0' if MODE == 'secours' and l['zone'] == 'stases' else l['couleur'], f * 95, (.66, .1), (l['dx'], -.55, l['dz']))
faible = MODE == 'secours'
for x, y, z in P['ecrans']: lampe('POINT', (x, y + .25, z), '#6fe3e1', 3 if faible else 5, .15)
for x, z, r, ouvert in P['caissons']: a = math.radians(r); lampe('POINT', (x + math.sin(a) * .75, 1.3, z + math.cos(a) * .75), '#ffa23a' if ouvert else '#5fb8ff', 5, .2)
for p in P['pieces']:
    x0, z0, x1, z1 = p['rect']
    if p.get('baie') == 'nord': lampe('AREA', ((x0 + x1) / 2, 2.4, z0 + .3), '#5fb0c8', 240, (x1 - x0, 2.6), (0, -.35, 1))
S.world = S.world or bpy.data.worlds.new('w'); S.world.color = (0, 0, 0)
for n in (S.world.node_tree.nodes if S.world.node_tree else []):
    if n.type == 'BACKGROUND': n.inputs[1].default_value = 0
gpu(192, True); S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 5; S.cycles.sample_clamp_indirect = 4; S.view_settings.view_transform = 'Standard'; S.view_settings.exposure = {'secours': 1.6}.get(MODE, 0.0)
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'; S.render.resolution_x = round((X1 - X0) * PX); S.render.resolution_y = round((Z1 - Z0) * PX)
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(X1 - X0, Z1 - Z0); o = bpy.data.objects.new('c', c); o.location = ((X0 + X1) / 2, -(Z0 + Z1) / 2, 20); S.collection.objects.link(o); S.camera = o
for nom, cache in (('sol', False), ('murs', True)): objets.hide_render = cache; S.render.filepath = os.path.join(D, f'{MODE}-{nom}.png'); bpy.ops.render.render(write_still=True)
