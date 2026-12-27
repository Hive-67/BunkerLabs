"""Le film d'ouverture : un plan de 8 secondes par carte de src/donnees/intro.json. Silhouettes seulement, aucun visage d'acteur.
Usage : blender -b -P film.py -- <dossier des sources> <sortie> <plan 1..17> [essai]   (essai = trois images fixes)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
from mathutils import noise
SRC, SORTIE, PLAN = ARGS[0], ARGS[1], int(ARGS[2]); ESSAI = len(ARGS) > 3; IPS, FIN = 24, 192
vider(); S = bpy.context.scene; S.frame_start, S.frame_end = 1, FIN; S.render.fps = IPS; pi = math.pi; R = random.Random(PLAN * 7)
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
lisse = lambda t: t * t * (3 - 2 * t)

# ---------- Matières ----------
CACHE = {}
def metal(nom, c, rug=.45, me=.9, relief=.15, ech=3.0, use=.35):
    if nom in CACHE: return CACHE[nom]
    m = bpy.data.materials.new(nom); nt = m.node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = ech; n.inputs['Detail'].default_value = 8; nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    k = rampe(nt, n.outputs[0], .35, .7); nt.links.new(melange(nt, calc(nt, 'MULTIPLY', k, use), lin(c), tuple(min(1, v * 2.4 + .02) for v in lin(c))), b.inputs['Base Color']); nt.links.new(calc(nt, 'MULTIPLY_ADD', n.outputs[0], .4, rug - .2), b.inputs['Roughness']); b.inputs['Metallic'].default_value = me
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = relief; bp.inputs['Distance'].default_value = .02; nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal']); CACHE[nom] = m; return m
def lum(nom, c, f):
    if nom in CACHE: return CACHE[nom]
    m = bpy.data.materials.new(nom); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*lin(c), 1); b.inputs['Emission Strength'].default_value = f; CACHE[nom] = m; return m
def cle(prise, *vals):
    for f, v in vals: prise.default_value = v; prise.keyframe_insert('default_value', frame=f)
KIT = {'metal': ('#6a5a49', .42), 'clair': ('#8d775c', .38), 'fonce': ('#262320', .5), 'laiton': ('#a8783a', .3), 'cuivre': ('#94563a', .35), 'cable': ('#141414', .7), 'tissu': ('#5b5246', .9), 'tissu2': ('#38444a', .9), 'cuir': ('#4a2f20', .6), 'papier': ('#b8ab90', .9), 'terre': ('#1d140d', 1), 'roche': ('#a89c86', .95), 'coque': ('#7d776f', .5), 'sombre': ('#171615', .55)}
LUMS = {'stase': ('#4fb4ff', 7), 'ambre': ('#ffb060', 6), 'sarcelle': ('#6fe3e1', 5), 'rouge': ('#ff3a24', 3), 'niveau': ('#ff5a3a', 3), 'four': ('#ff7a2a', 3), 'ecran': ('#4fc8d8', 1.6), 'feu': ('#ff8a3a', .1), 'hublot': ('#ffc27a', 2.6), 'lueur': ('#ff9a45', 8), 'moteur': ('#ff8a3c', 22), 'corps': ('#02060a', 0)}
def matiere(n):
    if n in LUMS: return lum(n, *LUMS[n])
    if n == 'verre':
        if n not in CACHE: m = bpy.data.materials.new('verre'); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.5, .8, .95, 1); b.inputs['Roughness'].default_value = .08; b.inputs['Alpha'].default_value = .22; b.inputs['Emission Color'].default_value = (.1, .4, .6, 1); b.inputs['Emission Strength'].default_value = .25; m.surface_render_method = 'BLENDED'; CACHE[n] = m
        return CACHE[n]
    c, r = KIT.get(n, ('#555555', .6)); return metal(n, c, r, .85 if n in ('metal', 'clair', 'fonce', 'laiton', 'cuivre', 'coque', 'sombre') else 0)
# ---------- Objets ----------
def importer(f):
    av = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f)); return [o for o in bpy.data.objects if o not in av]
PIECES = {}
def piece(nom, loc=(0, 0, 0), rot=0, ech=1, parent=None):
    if not PIECES:
        for o in importer('kit.glb'):
            if o.type == 'MESH':
                for s in o.material_slots: s.material = matiere(s.material.name.split('.')[0])
                PIECES[o.name] = o
            o.hide_render = True
    o = PIECES[nom].copy(); o.hide_render = False; S.collection.objects.link(o); o.rotation_mode = 'XYZ'; o.parent = parent; o.location = loc; o.rotation_euler = (0, 0, rot); o.scale = (ech,) * 3 if not isinstance(ech, tuple) else ech; return o
def vide(loc=(0, 0, 0), parent=None): e = bpy.data.objects.new('v', None); S.collection.objects.link(e); e.location = loc; e.parent = parent; return e
def bouger(o, *cles):
    for f, l, *r in cles:
        o.location = l; o.keyframe_insert('location', frame=f)
        if r: o.rotation_euler = r[0]; o.keyframe_insert('rotation_euler', frame=f)
def objet(f, loc=(0, 0, 0), rot=(0, 0, 0)): o = f.objet({m: matiere(m) if not m in CACHE else CACHE[m] for m in f.mats}); o.location = loc; o.rotation_euler = rot; return o
def lampe(genre, loc, c, e, taille=.5, vers=None, angle=None):
    l = bpy.data.lights.new('l', genre); l.color = lin(c); l.energy = e; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = loc
    if genre == 'AREA': l.size = taille
    elif genre == 'SPOT': l.shadow_soft_size = taille; l.spot_size = angle or 1; l.spot_blend = .6
    elif genre == 'SUN': l.angle = taille
    else: l.shadow_soft_size = taille
    if vers is not None: o.rotation_euler = (Vector(vers) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
def camera(cles, focale=35, tremble=0.0, flou=None):
    """cles : [(t 0..1, position, cible, focale ?)]. Mouvement lissé, tremblement léger possible."""
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; c.clip_end = 5000; c.clip_start = .03; o.rotation_mode = 'QUATERNION'; q0 = None
    for f in range(1, FIN + 1, 2):
        t = (f - 1) / (FIN - 1); a = [k for k in cles if k[0] <= t][-1]; b = next((k for k in cles if k[0] > t), a); u = 0 if a is b else (t - a[0]) / (b[0] - a[0]); u = lisse(u) if len(cles) > 2 else u * .75 + lisse(u) * .25
        p, v = Vector(a[1]).lerp(Vector(b[1]), u), Vector(a[2]).lerp(Vector(b[2]), u); tr = tremble(t) if callable(tremble) else tremble
        if tr: p += Vector([noise.noise(Vector((f * .09, k * 9, 2))) for k in range(3)]) * tr; v += Vector([noise.noise(Vector((f * .13, k * 7, 8))) for k in range(3)]) * tr
        q = (v - p).to_track_quat('-Z', 'Y')
        if q0 and q.dot(q0) < 0: q.negate()
        q0 = q; o.location = p; o.rotation_quaternion = q; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f); fa, fb = (k[3] if len(k) > 3 else focale for k in (a, b)); c.lens = fa + (fb - fa) * u; c.keyframe_insert('lens', frame=f)
    if flou: c.dof.use_dof = True; c.dof.focus_distance = flou[0]; c.dof.aperture_fstop = flou[1]
    return o
# ---------- Personnages ----------
GENS = {}
def personne(genre='homme', anim='repos', loc=(0, 0, 0), rot=0, coul=('#2a3034', '#16181a'), vers=None, duree=(1, FIN), vit=1.0, dec=None, taille=1.76, peau='#5a4030', cheveux='#15100c'):
    """rot = 0 : regarde vers -y. vers : position d'arrivée."""
    if genre not in GENS:
        l = importer(genre + '.glb'); a = next(o for o in l if o.type == 'ARMATURE'); GENS[genre] = (a, [o for o in l if o.type == 'MESH' and len(o.data.vertices) > 100], {x.name.split('.')[0]: x for x in bpy.data.actions})
        for o in l: o.hide_render = True
    A, M, actes = GENS[genre]; e = vide(loc); e.rotation_euler = (0, 0, rot); k = taille / 5.0; e.scale = (k, k, k); a = A.copy(); a.data = A.data; S.collection.objects.link(a); a.parent = e; a.location = (0, 0, 0); a.animation_data_clear(); a.animation_data_create()
    act = actes[anim]; d = R.random() * (act.frame_range[1] - act.frame_range[0]) if dec is None else dec; t = a.animation_data.nla_tracks.new(); s = t.strips.new('s', 1, act)
    try: s.action_slot = act.slots[0]
    except Exception: pass
    n = act.frame_range[1] - act.frame_range[0]
    if anim == 'chute': s.frame_start = duree[0]; s.extrapolation = 'HOLD'; s.scale = 1 / vit; s.frame_end = duree[0] + n / vit
    else: s.action_frame_start = act.frame_range[0]; s.scale = 1 / vit; s.repeat = 60; s.frame_start = 1 - d; s.frame_end = s.frame_start + n / vit * 60
    for m0 in M:
        m = m0.copy(); m.data = m0.data; S.collection.objects.link(m); m.parent = a; m.hide_render = False
        for md in m.modifiers:
            if md.type == 'ARMATURE': md.object = a
        for sl in m.material_slots:
            n0 = sl.material.name.split('.')[0]; c = {'Skin': peau, 'Barbe': peau, 'Hair': cheveux, 'Veste': coul[0], 'Shirt': coul[1], 'Pants': '#14171a', 'Cuir': '#100c0a', 'Eyes': '#050505'}.get(n0, '#222222'); sl.link = 'OBJECT'; sl.material = metal('p' + c, c, .75, 0, .02, 3, .1)
    if vers: bouger(e, (duree[0], loc), (duree[1], vers))
    return e
# ---------- Porte des étoiles ----------
def eau():
    m = bpy.data.materials.new('eau'); nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0]); W = N.new('ShaderNodeValue'); cle(W.outputs[0], (1, 0), (FIN, 3.2))
    n = N.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = 1.5; n.inputs['Detail'].default_value = 4; n.inputs['Distortion'].default_value = 1.4; L.new(tc.outputs['Object'], n.inputs['Vector']); L.new(W.outputs[0], n.inputs['W'])
    v = N.new('ShaderNodeTexVoronoi'); v.voronoi_dimensions = '4D'; v.feature = 'SMOOTH_F1'; v.inputs['Scale'].default_value = 1.7; L.new(tc.outputs['Object'], v.inputs['Vector']); L.new(W.outputs[0], v.inputs['W'])
    k = calc(nt, 'MULTIPLY', rampe(nt, n.outputs[0], .38, .72), rampe(nt, v.outputs[0], .1, .75)); r = N.new('ShaderNodeVectorMath'); r.operation = 'LENGTH'; L.new(tc.outputs['Object'], r.inputs[0]); bord = rampe(nt, r.outputs['Value'], 1.7, 2.6)
    c = melange(nt, calc(nt, 'MAXIMUM', k, calc(nt, 'MULTIPLY', bord, .8)), lin('#0a3f9a'), lin('#a8dcff')); L.new(c, b.inputs['Emission Color']); L.new(calc(nt, 'MULTIPLY_ADD', k, 3.2, .9), b.inputs['Emission Strength']); b.inputs['Base Color'].default_value = (.01, .05, .15, 1); b.inputs['Roughness'].default_value = .1
    return m
def porte(loc=(0, 0, 0), rot=0, ouverte=True, allume=None, berceau=True, pierre=False, tourne=0.0, vortex=None):
    """allume : images où s'allume chaque chevron. vortex : image où l'eau jaillit (la porte s'ouvre à ce moment)."""
    e = vide(loc); e.rotation_euler = (0, 0, rot); piv = vide((0, 0, 3.0), e); a = piece('porte_anneau', parent=piv)
    f = Forme('int'); f.tour([(2.48, -.18), (2.84, -.27), (2.84, .27), (2.48, .18)], 'fonce', 96, axe='y', ferme=True)
    for k in range(39):
        an = k * 2 * pi / 39
        for s in (-1, 1):
            for j in range(3): f.boite(math.cos(an + .03 * (j - 1)) * (2.58 + .05 * R.randrange(4)), s * .238, math.sin(an + .03 * (j - 1)) * (2.58 + .05 * R.randrange(4)) - .02, .05, .03, .05, 'laiton', .004)
    i = objet(f); i.parent = piv; bouger(i, (1, (0, 0, 0), (0, 0, 0)), (FIN, (0, 0, 0), (0, tourne, 0)))
    for k in range(9):
        c = piece('chevron', parent=piv); c.rotation_euler = (0, k * 2 * pi / 9, 0); m = lum(f'chev{len(CACHE)}', '#ff8a3a', .05); c.data = c.data.copy() if False else c.data
        for sl in c.material_slots:
            if sl.material.name.startswith('feu'): sl.link = 'OBJECT'; sl.material = m
        p = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
        if allume is None: p.default_value = 14 if ouverte else .05
        elif k < len(allume): cle(p, (max(1, allume[k] - 2), .05), (allume[k] + 1, 40), (allume[k] + 9, 14))
        if pierre: pass
    if berceau: piece('berceau', parent=e); piece('berceau', rot=pi, parent=e)
    if ouverte or vortex:
        f = Forme('eau'); f.tour([(0, 0), (.6, 0), (1.2, 0), (1.9, 0), (2.5, 0)], 'eau', 64, axe='y'); CACHE['eau'] = CACHE.get('eau') or eau(); d = objet(f); d.parent = piv; l = lampe('AREA', (0, -.5, 0), '#5fb0ff', 500, 4.4); l.parent = piv; l.rotation_euler = (pi / 2, 0, 0); l2 = lampe('AREA', (0, .5, 0), '#5fb0ff', 260, 4.4); l2.parent = piv; l2.rotation_euler = (-pi / 2, 0, 0)
        if vortex:
            for o, z in ((d, 1),): o.scale = (0, 0, 0); o.keyframe_insert('scale', frame=vortex - 1); o.scale = (1, 1, 1); o.keyframe_insert('scale', frame=vortex + 5)
            for q, v in ((l, 500), (l2, 260)): q.data.energy = 0; q.data.keyframe_insert('energy', frame=vortex - 1); q.data.energy = v * 9; q.data.keyframe_insert('energy', frame=vortex + 5); q.data.energy = v; q.data.keyframe_insert('energy', frame=vortex + 26)
            bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1); me = bpy.data.meshes.new('vx'); bm.to_mesh(me); bm.free(); me.materials.append(lum('vx', '#a8dcff', 5)); [setattr(p, 'use_smooth', True) for p in me.polygons]; o = bpy.data.objects.new('vx', me); S.collection.objects.link(o); o.parent = piv
            t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = .35; dm = o.modifiers.new('d', 'DISPLACE'); dm.texture = t; dm.strength = .55; te = vide((0, 0, 0)); dm.texture_coords = 'OBJECT'; dm.texture_coords_object = te; bouger(te, (vortex, (0, 0, 0)), (vortex + 40, (0, 5, 1)))
            for dt, y, sx, sy in ((-1, 0, .01, .01), (3, -.3, 1.9, .6), (9, -1.9, 1.75, 2.6), (15, -2.1, 1.55, 2.7), (24, -.5, 1.7, .9), (29, 0, 1.2, .01)): o.location = (0, y, 0); o.scale = (sx, sy, sx); o.keyframe_insert('location', frame=vortex + dt); o.keyframe_insert('scale', frame=vortex + dt)
            o.hide_render = False; o.scale = (0, 0, 0); o.keyframe_insert('scale', frame=vortex + 30)
    if pierre:
        for o in (a,):
            for sl in o.material_slots: n = sl.material.name; sl.link = 'OBJECT'; sl.material = metal('pierre' + n, {'laiton': '#8a6a40', 'metal': '#6d6152', 'clair': '#7f705c', 'fonce': '#4a4034'}.get(n, '#6d6152'), .8, .25, .4, 4, .5)
    return e, piv
# ---------- Mondes ----------
def monde(c, f=1.0): w = bpy.data.worlds.new('w'); S.world = w; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*lin(c), 1); b.inputs[1].default_value = f; return w
def espace(teintes=('#0a1622', '#3a5a78', '#c79a68'), force=1.0, graine=0, axe=(.4, .8, .15), etoiles=1.0):
    w = bpy.data.worlds.new('w'); S.world = w; nt = w.node_tree; N, L = nt.nodes, nt.links; bg = N['Background']; tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (graine, graine * 2, 0); L.new(tc.outputs['Generated'], mp.inputs[0]); v = mp.outputs[0]
    def br(e, d, dist=.6): n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = e; n.inputs['Detail'].default_value = d; n.inputs['Distortion'].default_value = dist; L.new(v, n.inputs['Vector']); return n.outputs[0]
    dt = N.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; L.new(tc.outputs['Generated'], dt.inputs[0]); dt.inputs[1].default_value = Vector(axe).normalized(); bande = calc(nt, 'SUBTRACT', 1.0, rampe(nt, calc(nt, 'ABSOLUTE', dt.outputs['Value']), 0, .62))
    n1, n2 = br(1.6, 9, 1.2), br(3.4, 10, .8); k = calc(nt, 'MULTIPLY', rampe(nt, n1, .4, .78), calc(nt, 'MULTIPLY_ADD', bande, 1.1, .08)); c = melange(nt, k, lin(teintes[0]), lin(teintes[1])); c = melange(nt, calc(nt, 'MULTIPLY', rampe(nt, n2, .52, .8), bande), c, lin(teintes[2])); c = melange(nt, calc(nt, 'MULTIPLY', rampe(nt, br(5, 8), .5, .72), .75), c, lin('#020304'))
    tot = N.new('ShaderNodeVectorMath'); tot.operation = 'SCALE'; L.new(c, tot.inputs[0]); tot.inputs['Scale'].default_value = .55 * force; acc = tot.outputs[0]
    for e, s, f in ((90, .06, 5), (190, .085, 2.2), (42, .035, 16)):
        vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = e; L.new(v, vo.inputs['Vector']); g = calc(nt, 'SUBTRACT', 1.0, rampe(nt, vo.outputs['Distance'], s * .3, s)); sr = N.new('ShaderNodeSeparateColor'); L.new(vo.outputs['Color'], sr.inputs[0]); g = calc(nt, 'MULTIPLY', g, calc(nt, 'MULTIPLY', calc(nt, 'POWER', sr.outputs[0], 5.0), f * etoiles)); cc = N.new('ShaderNodeCombineColor'); L.new(g, cc.inputs[0]); L.new(calc(nt, 'MULTIPLY', g, .93), cc.inputs[1]); L.new(calc(nt, 'MULTIPLY', g, calc(nt, 'MULTIPLY_ADD', sr.outputs[1], .5, .7)), cc.inputs[2]); ad = N.new('ShaderNodeVectorMath'); L.new(acc, ad.inputs[0]); L.new(cc.outputs[0], ad.inputs[1]); acc = ad.outputs[0]
    L.new(acc, bg.inputs[0]); bg.inputs[1].default_value = 1; return w
def brume(d, c='#ffffff', taille=60, haut=12, z=6, aniso=.4):
    f = Forme('b'); f.boite(0, 0, z - haut / 2, taille, taille, haut, 'brume', 0); m = bpy.data.materials.new('brume'); nt = m.node_tree; nt.nodes.clear(); v = nt.nodes.new('ShaderNodeVolumePrincipled'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(v.outputs[0], o.inputs['Volume']); v.inputs['Density'].default_value = d; v.inputs['Color'].default_value = (*lin(c), 1); v.inputs['Anisotropy'].default_value = aniso; CACHE['brume'] = m; return objet(f)
def terrain(taille, n, h, mat, loc=(0, 0, 0)):
    me = bpy.data.meshes.new('t'); vs = []; 
    for j in range(n + 1):
        for i in range(n + 1): x, y = (i / n - .5) * taille, (j / n - .5) * taille; vs.append((x, y, h(x, y)))
    me.from_pydata(vs, [], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new('t', me); o.location = loc; S.collection.objects.link(o); return o
def poussieres(n, boite, centre, c='#ffd9a0', f=3, r=.012, vit=(.3, .1, .15)):
    me = bpy.data.meshes.new('po'); bm = bmesh.new()
    for i in range(n): bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r * R.uniform(.2, .8), matrix=Matrix.Translation([centre[k] + (R.random() - .5) * boite[k] for k in range(3)]))
    bm.to_mesh(me); bm.free(); me.materials.append(lum('po' + c, c, f * .45)); o = bpy.data.objects.new('po', me); S.collection.objects.link(o); bouger(o, (1, (0, 0, 0)), (FIN, tuple(v * 8 for v in vit))); return o
def texture_ship(q, l, h, loc, rot, rep, coul=1.0):
    """Un pan de sol ou de mur du vaisseau, avec les textures du jeu."""
    m = CACHE.get('tx' + q)
    if not m:
        m = bpy.data.materials.new('tx' + q); nt = m.node_tree; b = nt.nodes['Principled BSDF']; tx = {}
        for s in ('couleur', 'normale', 'orm'): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(SRC, f'{q}-{s}.png')); t.image.colorspace_settings.name = 'sRGB' if s == 'couleur' else 'Non-Color'; tx[s] = t
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx['normale'].outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal']); o = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tx['orm'].outputs[0], o.inputs[0]); nt.links.new(o.outputs[1], b.inputs['Roughness']); nt.links.new(o.outputs[2], b.inputs['Metallic']); nt.links.new(melange(nt, 1.0, tx['couleur'].outputs[0], (1.5 * coul,) * 3, 'MULTIPLY'), b.inputs['Base Color']); CACHE['tx' + q] = m
    me = bpy.data.meshes.new('pl'); me.from_pydata([(-l / 2, 0, 0), (l / 2, 0, 0), (l / 2, 0, h), (-l / 2, 0, h)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new()
    for i, u in enumerate(((0, 0), (rep[0], 0), (rep[0], rep[1]), (0, rep[1]))): uv.data[i].uv = u
    me.materials.append(m); o = bpy.data.objects.new('pl', me); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o); return o
def salle(l, p, h=3.2, lampes='#ffb060', force=60, plafond=True, pas=4, fond=True):
    """Une salle du vaisseau : de y = 0 (fond) à y = -p (vers la caméra)."""
    texture_ship('sol', l, p, (0, 0, 0), (pi / 2, 0, 0), (l / 4, p / 4))
    n = max(1, round(h / 3.2))
    if fond: texture_ship('mur', l, h, (0, 0, 0), (0, 0, 0), (l / 4, n))
    for s in (-1, 1): texture_ship('mur', p, h, (s * l / 2, -p / 2, 0), (0, 0, -s * pi / 2), (p / 4, n))
    if plafond: f = Forme('pf'); f.boite(0, -p / 2, h, l, p, .2, 'fonce', 0); [f.boite(0, -p * (k + .5) / 6, h - .25, l, .3, .25, 'metal', .03) for k in range(6)]; objet(f)
    k = -1.0
    while k > -p:
        for s in (-1, 1): piece('pilastre', (s * l / 2, k, 0), pi / 2, (1, 1, h / 3.2)); f = Forme('la'); f.boite(0, 0, 0, .06, .7, .09, 'la' + lampes, .01); CACHE['la' + lampes] = lum('la' + lampes, lampes, 14); objet(f, (s * (l / 2 - .06), k - pas / 2, 2.3)); lampe('AREA', (s * (l / 2 - .25), k - pas / 2, 2.3), lampes, force, .6, (0, k - pas / 2, .8))
        k -= pas
def vaisseau(loc=(0, 0, 0), rot=(0, 0, 0), ech=1.0, detail=1.0):
    o = next(o for o in importer('destinee.glb') if o.type == 'MESH'); o.parent = None; o.rotation_mode = 'XYZ'  # fabriqué une fois par destinee.py
    for s in o.material_slots: s.material = matiere(s.material.name.split('.')[0])
    e = vide(loc); e.rotation_euler = rot; e.scale = (ech,) * 3; o.parent = e; return e

# ---------- Les plans ----------
MIL, CIV = ('#22282a', '#131516'), [('#4a3a2c', '#7a7264'), ('#30404a', '#5a5a5a'), ('#5a2f28', '#8a8070'), ('#3a4030', '#1a1a1a'), ('#54504a', '#2a3a44')]
def plan1():  # Gizeh, 1928 : l'anneau dans la fosse, au crépuscule
    monde('#6a5a58', .5); sable = metal('sable', '#94703f', .95, 0, .5, 1.2, .25); terrain(160, 220, lambda x, y: noise.fractal(Vector((x * .05, y * .05, 1)), 1, 2, 4) * 2.4 * min(1, max(0, (math.hypot(x, y) - 7) / 14)) + 2.6 * lisse(min(1, max(0, (math.hypot(x, y) - 6) / 5))) - 2.4, sable)
    e, piv = porte((0, 0, -3.3), 0, False, berceau=False, pierre=True); e.rotation_euler = (-.32, .1, .25)
    for x, y, h in ((-34, 62, 24), (22, 84, 30), (52, 70, 15)): f = Forme('py'); bm = f.bm; bmesh.ops.create_cone(bm, segments=4, radius1=h * 1.1, radius2=.1, depth=h); f._m('pyr'); CACHE['pyr'] = sable; objet(f, (x, y, h / 2), (0, 0, pi / 4))
    lampe('SUN', (0, 0, 30), '#ffb070', 5.0, .02, (18, 9, 6.5)); lampe('SUN', (0, 0, 30), '#7a90c0', 1.6, .2, (-10, 10, 10))
    for x, y in ((-3.6, -3.4), (3.9, -2.6), (4.8, 2.6)): f = Forme('lt'); f.cyl(0, 0, 0, .02, 1.6, 'cable', 8); f.boite(0, 0, 1.6, .14, .14, .2, 'ambre', .02); objet(f, (x, y, -2.35)); lampe('POINT', (x, y, -.6), '#ffa550', 130, .1)
    for i, (x, y, r) in enumerate(((-1.8, -4.6, 2.9), (2.6, -4.4, 3.5), (-4.4, -1.4, 1.9), (.4, -5.6, 3.1), (4.4, .4, 4.6))): personne('homme', 'repos', (x, y, -2.4), r, (['#8a7a5a', '#6a5a40', '#a89878'][i % 3], '#cfc2a0'))
    brume(.005, '#e8b890', 150, 30, 8); poussieres(260, (26, 26, 8), (0, -6, 2), '#ffcf90', 1.2, .012); camera([(0, (-9, -15, 5.2), (0, 0, -.6)), (1, (-4.5, -12.5, 2.2), (.6, 0, .2))], 32)
def base(h=9): # hangar de béton
    beton = metal('beton', '#4a4d50', .85, 0, .25, .8, .2); CACHE['beton'] = beton; f = Forme('ba'); f.boite(0, 0, -.2, 22, 40, .2, 'beton', 0); f.boite(0, 7, 0, 22, .5, h, 'beton', 0); [f.boite(s * 9, 0, 0, .6, 40, h, 'beton', 0) for s in (-1, 1)]; [f.boite(s * 8.5, y, 0, .7, .9, h, 'beton', .05) for s in (-1, 1) for y in range(-14, 7, 4)]; f.boite(0, -4, .1, 3, 6.4, .12, 'fonce', .02); [f.boite(s * 1.5, -4, .2, .06, 6.4, .9, 'metal', .01) for s in (-1, 1)]; [f.tube([(s * 3.4, 1, .3), (s * 5, .4, .1), (s * 7, -2, .1), (s * 8, -6, .1)], .11, 'cable', 8, 6) for s in (-1, 1)]; [f.boite(s * 8.6, y + 2, 4.8, .1, .9, .16, 'ambre', .02) for s in (-1, 1) for y in range(-14, 6, 4)]; objet(f)
def plan2():  # la base souterraine : la porte s'ouvre
    monde('#050a10', .3); base(); porte((0, 0, 0), 0, False, [12, 24, 36, 48, 60, 72, 84, 94, 102], tourne=2.2, vortex=112); lampe('AREA', (0, -8, 8.5), '#90a8c0', 1400, 6, (0, -2, 0)); lampe('AREA', (-7, 3, 7), '#ff9a50', 200, 1.5, (0, 0, 2)); lampe('AREA', (7, 3, 7), '#ff9a50', 200, 1.5, (0, 0, 2))
    for i in range(7): personne('homme', 'repos', (-5.4 + i * 1.75 + (.6 if i > 2 else 0), -10.4 - (i % 2) * .9, 0), pi + R.uniform(-.1, .1), MIL)
    brume(.018, '#a0b8d0', 40, 10, 5); camera([(0, (-3.2, -16.5, 2.2), (0, 0, 2.6)), (1, (.6, -13.2, 1.75), (0, 0, 3.0))], 30, lambda t: .28 if .57 < t < .75 else .03)
def plan3():  # un monde inconnu, quatre silhouettes
    espace(('#3a2a4a', '#8a5a78', '#e0a878'), 1.6, 3, (0, .3, 1), .4); sol = metal('mousse', '#3c4a38', .95, 0, .5, 1.5, .3); terrain(200, 200, lambda x, y: noise.fractal(Vector((x * .035, y * .035, 5)), 1, 2, 5) * 5 * min(1, max(0, (math.hypot(x, y) - 7) / 22)) + max(0, y - 30) * .22, sol); porte((0, 5, -.2), 0, True)
    for r, x, y, z, c in ((26, -46, 170, 62, '#8a7a90'), (8, 24, 150, 74, '#c0a088')): bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=r); me = bpy.data.meshes.new('pl'); bm.to_mesh(me); bm.free(); [setattr(p, 'use_smooth', True) for p in me.polygons]; me.materials.append(metal('pl' + c, c, .9, 0, .3, .12, .5)); o = bpy.data.objects.new('pl', me); o.location = (x, y, z); S.collection.objects.link(o)
    for i in range(26): a = R.choice((R.uniform(-.5, 3.6), R.uniform(3.6, 5.8))); d = R.uniform(8, 34) if a < 3.6 else R.uniform(24, 40); piece(R.choice(('roche_a', 'roche_b', 'roche_c')), (math.cos(a) * d, 5 + math.sin(a) * d, noise.fractal(Vector((math.cos(a) * d * .035, (5 + math.sin(a) * d) * .035, 5)), 1, 2, 5) * 5 * min(1, max(0, (math.hypot(math.cos(a) * d, 5 + math.sin(a) * d) - 7) / 22)) - .3), R.random() * 6, R.uniform(1, 3.4))
    lampe('SUN', (0, 0, 9), '#ffb890', 2.6, .03, (9, -12, 1.5)); 
    for i, x in enumerate((-2.1, -.7, .8, 2.2)): personne('femme' if i == 2 else 'homme', 'marche', (x, 2.4 - (i % 2) * 1.1, 0), 0, MIL, (x * 1.35, -4.6 - (i % 2) * 1.1, 0), vit=1.0)
    brume(.006, '#d8a8a0', 190, 40, 10); camera([(0, (5.2, -12.5, 1.2), (0, 0, 2.8)), (1, (3.2, -14.8, 1.9), (-.4, 0, 3.0))], 28, .03)
def plan4():  # les Anciens : une cité, et des vaisseaux qui s'en vont
    espace(('#142434', '#6a7a90', '#e0a070'), 1.5, 4, (.2, .9, .12), .5); eauM = metal('mer', '#0c2430', .12, .3, .35, .6, .1); terrain(900, 4, lambda x, y: 0, eauM); f = Forme('cite')
    for i in range(150):
        a, d = R.random() * 6.3, 26 * R.random() ** .7; h = (30 * math.exp(-d / 9) + 2) * R.uniform(.5, 1.25); r = R.uniform(.5, 1.7); x, y = math.cos(a) * d, math.sin(a) * d; n = R.choice((6, 8, 8, 12)); f.cyl(x, y, 0, r, h * .7, 'coque', n, ch=.05); f.cyl(x, y, h * .7, r * .7, h * .25, 'coque', n, ch=.05); f.cyl(x, y, h * .95, r * .3, h * .3, 'laiton', n, r2=.02)
        for k in range(int(h * 2.2)): b = R.random() * 6.3; f.boite(x + math.cos(b) * r, y + math.sin(b) * r, R.uniform(.5, h * .68), .06, .16, .1, R.choice(('hublot', 'hublot', 'sarcelle')), 0, rot=b)
    f.cyl(0, 0, -.5, 30, 1, 'coque', 48, ch=.2); f.cyl(0, 0, 0, 2.2, 44, 'coque', 8, r2=.7, ch=.05); f.cyl(0, 0, 44, .4, 10, 'laiton', 8, r2=.02); f.cyl(0, 0, 30, 1.9, .5, 'sarcelle', 24); objet(f, (0, 0, 0)); lampe('SUN', (0, 0, 20), '#ffb070', 4.5, .03, (30, 14, 9)); lampe('SUN', (0, 0, 20), '#6090c0', 2.0, .3, (-20, 20, 0))
    for i, (x, y, z, e) in enumerate(((20, 6, 30, 2.4), (40, 50, 52, 2.2))): v = vaisseau((x, y, z), (0, 0, 0), e, .5); bouger(v, (1, (x, y, z), (.42, .1, 2.2)), (FIN, (x + 34, y + 22, z + 22), (.5, .12, 2.2)))
    brume(.0016, '#c8b0a0', 700, 120, 50, .6); camera([(0, (-46, -76, 7), (6, 0, 26)), (1, (-34, -70, 10), (10, 0, 36))], 30)
def planete(r, loc, c1, c2, atmo, ech=3.0, lave=0):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=160, v_segments=90, radius=r); me = bpy.data.meshes.new('pl'); bm.to_mesh(me); bm.free(); [setattr(p, 'use_smooth', True) for p in me.polygons]; m = bpy.data.materials.new('pla'); nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = ech / r; n.inputs['Detail'].default_value = 12; n.inputs['Distortion'].default_value = .8; L.new(tc.outputs['Object'], n.inputs['Vector']); L.new(melange(nt, rampe(nt, n.outputs[0], .4, .62), lin(c1), lin(c2)), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = r * .02; L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    fr = N.new('ShaderNodeLayerWeight'); fr.inputs[0].default_value = .22; g = calc(nt, 'POWER', fr.outputs['Facing'], 3.0); em = calc(nt, 'MULTIPLY', g, .5)
    if lave: v = N.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 5 / r; L.new(tc.outputs['Object'], v.inputs['Vector']); k = calc(nt, 'SUBTRACT', 1.0, rampe(nt, calc(nt, 'ADD', v.outputs[0], calc(nt, 'MULTIPLY', n.outputs[0], .08)), .04, .09)); q = N.new('ShaderNodeValue'); cle(q.outputs[0], (1, 2), (110, 9), (FIN, 60)); em = calc(nt, 'ADD', em, calc(nt, 'MULTIPLY', k, q.outputs[0])); atmo = '#ff7a30'
    b.inputs['Emission Color'].default_value = (*lin(atmo), 1); L.new(em, b.inputs['Emission Strength']); me.materials.append(m); o = bpy.data.objects.new('pl', me); o.location = loc; S.collection.objects.link(o); return o
def plan5():  # le Destinée, seul
    espace(graine=5); v = vaisseau(); bouger(v, (1, (-1.2, -1, 0), (0, .06, 0)), (FIN, (1.0, -5.5, .2), (0, -.02, 0))); lampe('SUN', (0, 0, 9), '#ffd0a0', 5.5, .01, (-6, 5, 5.0)); lampe('SUN', (0, 0, 9), '#5a8ac0', 2.0, .3, (6, 5, 14)); lampe('POINT', (0, 0, 0), '#ff8a3c', 60, .4).parent = v; S.collection.objects[-1].location = (0, 4.6, .1)
    camera([(0, (5.4, -11.5, .5), (0, -1.5, .1), 30), (1, (4.3, -6.2, 2.1), (0, -2.6, .1), 26)], 28)
def plan6():  # Eli, la nuit, devant l'énigme
    monde('#04070c', .4); f = Forme('ch'); CACHE['mur6'] = metal('mur6', '#2a2c34', .9, 0, .05, 2, .1); CACHE['bois'] = metal('bois', '#3a2618', .5, 0, .1, 6, .4); f.boite(0, 2.2, 0, 9, .1, 4, 'mur6', 0); f.boite(0, 0, -.1, 9, 9, .1, 'bois', 0); f.boite(.3, 0, .72, 2.4, .8, .05, 'bois', .01); [f.boite(.3 + s * 1.1, 0, 0, .06, .7, .72, 'bois', .01) for s in (-1, 1)]; [f.boite(-2.9, 1.95, .5 + k * .5, 1.5, .35, .04, 'bois', .01) for k in range(5)]
    for k in range(4):
        x = -3.55
        while x < -2.3: l = R.uniform(.04, .1); f.boite(x, 1.95, .54 + k * .5, l * .8, .22, R.uniform(.22, .36), R.choice(('cuir', 'tissu2', 'papier', 'tissu')), .004); x += l
    f.boite(2.6, 1.0, 0, 1.6, 2.0, .5, 'tissu2', .1, 3); objet(f); L = [lum('ecr', '#5fd0ff', 3.2)]
    f = Forme('pc'); f.boite(.3, -.05, .77, .5, .34, .02, 'fonce', .005); f.boite(.3, .14, .8, .5, .02, .34, 'fonce', .005, incl=-.2); f.boite(.3, .125, .83, .45, .005, .28, 'ecr', 0, incl=-.2); f.boite(-.35, 0, .77, .3, .22, .06, 'papier', .01); f.cyl(.85, .1, .77, .04, .1, 'laiton', 16); objet(f); lampe('AREA', (.3, 0, 1.05), '#5fc8ff', 26, .4, (.3, -1, 1.3)); piece('chaise', (.3, -.75, 0), pi, 1); personne('homme', 'assis', (.3, -.62, .02), pi, ('#5a6068', '#8c2f2a'), taille=1.78, peau='#a87a5c')
    for k in range(9):  # neuf glyphes qui s'allument au-dessus de lui
        a = k / 9 * 2 * pi; f = Forme('g'); m = 'gl%d' % k; CACHE[m] = lum(m, '#6fe3e1', .02); cle(CACHE[m].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], (14 + k * 15, .03), (19 + k * 15, 14), (30 + k * 15, 5)); rr = random.Random(k * 5 + 2); pts = [(rr.uniform(-.1, .1), rr.uniform(-.13, .13)) for _ in range(4)]
        [f.tube([(p[0], 0, p[1]), (q[0], 0, q[1])], .008, m, 6, 1) for p, q in zip(pts, pts[1:])]; [f.cyl(p[0], 0, p[1], .02, .012, m, 12, axe='y') for p in pts[:3]]; f.tore(0, 0, 0, .19, .005, m, 28, 5, axe='y'); g = vide((.3 + math.sin(a) * .95, .9, 2.35 + math.cos(a) * .95)); o = objet(f); o.parent = g
    f = Forme('an'); CACHE['cer'] = lum('cer', '#6fe3e1', .9); f.tore(.3, .9, 2.35, .7, .005, 'cer', 90, 5, axe='y'); f.tore(.3, .9, 2.35, 1.2, .005, 'cer', 90, 5, axe='y'); objet(f); lampe('POINT', (.3, .5, 2.4), '#6fe3e1', 30, .5); lampe('AREA', (-3.4, -1.0, 2.9), '#ff9a50', 170, .8, (0, 1, .8)); lampe('AREA', (3, -3, 3), '#5080c0', 90, 2, (0, 1, 1)); poussieres(150, (5, 4, 3), (0, -1, 1.8), '#9fdcff', .7, .004, (.02, 0, .02)); camera([(0, (-2.3, -3.8, 1.5), (.3, .3, 1.35)), (1, (-1.2, -3.2, 1.9), (.35, .6, 2.05))], 25, .015)
def plan7():  # Icarus : la planète se déchire, on court vers la porte
    monde('#140806', .5); base(8); porte((0, 0, 0), 0, True); 
    for s in (-1, 1): l = lampe('AREA', (s * 7, -7, 7.6), '#ff3a20', 100, 2, (0, -6, 0)); [(setattr(l.data, 'energy', e), l.data.keyframe_insert('energy', frame=f)) for f in range(1, FIN, 16) for f, e in ((f, 620), (f + 8, 40))]
    for i in range(20): x = R.uniform(-3.4, 3.4); y = -5 - i * 1.15; g = 'femme' if i % 3 == 0 else 'homme'; k = 9.4; personne(g, 'course', (x, y, .0), pi + R.uniform(-.05, .05), R.choice(CIV + [MIL, MIL]), (x * .25, y + 27, 0), vit=1.15, cheveux=R.choice(('#15100c', '#3a2414', '#6a4a28')), peau=R.choice(('#5a4030', '#a87a5c', '#3a261c')))
    f = Forme('eb')
    for i in range(46): f.prisme([(-.3, -.2), (.2, -.3), (.35, .1), (0, .3)], .25, 'beton', .02, Matrix.Translation((R.uniform(-7, 7), R.uniform(-13, 5), 0)) @ Matrix.Scale(R.uniform(.2, .9), 4))
    objet(f)
    for i in range(14): o = piece('roche_' + R.choice('abc'), ech=R.uniform(.3, 1.1)); x, y, t = R.uniform(-7, 7), R.uniform(-10, 4), R.randrange(5, 170); bouger(o, (t, (x, y, 11), (0, 0, 0)), (t + 17, (x, y, .1), (3, 2, 1)), (t + 20, (x + .2, y, .2), (3.3, 2.2, 1)), (t + 23, (x + .3, y, .05), (3.4, 2.2, 1)))
    lampe('AREA', (0, -14, 7), '#ffc090', 900, 4, (0, -4, 0)); brume(.022, '#ffc0a0', 40, 9, 4.4); poussieres(420, (16, 24, 8), (0, -8, 3), '#ff8a40', 9, .014, (.2, .3, -.3)); camera([(0, (4.4, -15.5, 1.3), (0, 0, 2.2)), (1, (1.6, -9.5, 1.6), (0, 0, 2.8))], 24, .22)
def salle_porte(ouverte=True, **k):
    salle(20, 24, 6.4, '#ffb060', 90, pas=5); f = Forme('pf'); f.boite(0, -4.6, 0, 9.4, 6, .3, 'metal', .03); f.prisme([(-2.1, 0), (2.1, 0), (2.1, .01), (-2.1, .01)], .01, 'metal', 0); objet(f); [piece('pupitre', (s * 5.6, -9.5, 0), s * -.4) for s in (-1, 1)]; return porte((0, -4.4, .3), 0, ouverte, **k)
def plan8():  # l'arrivée : on est jeté à bord
    monde('#0a1018', .6); salle_porte(); lampe('AREA', (0, -13, 6), '#ffc080', 520, 5, (0, -9, 0)); lampe('AREA', (-7, -15, 5), '#ffb060', 300, 2, (0, -9, 1))
    for i in range(11): x = R.uniform(-3.4, 3.4); y = -8.2 - R.random() * 5.5; t = 1 + i * 13; e = personne('femme' if i % 3 == 1 else 'homme', 'chute', (x * .3, -4.6, 1.3), R.uniform(-.7, .7), R.choice(CIV + [MIL]), duree=(t, 0), vit=1.5, cheveux=R.choice(('#15100c', '#3a2414'))); bouger(e, (max(1, t - 1), (x * .3, -4.3 if i > 2 else -5, 1.0)), (t + 14, (x, y, 0)), (FIN + 1, (x, y - .3, 0)))
    brume(.03, '#90b0d8', 30, 7, 3.3); poussieres(240, (14, 16, 5), (0, -9, 2.4), '#a8d0ff', 1.5, .008); camera([(0, (-6.2, -17, 1.2), (0, -6, 1.9)), (1, (-3.6, -16.4, 1.0), (0, -6, 2.3))], 25, lambda t: .16 * (1 - t))
def plan9():  # saison 1 : le vaisseau plonge dans une étoile pour se recharger
    monde('#120502', .3); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=200, v_segments=120, radius=60); me = bpy.data.meshes.new('so'); bm.to_mesh(me); bm.free(); [setattr(p, 'use_smooth', True) for p in me.polygons]; m = bpy.data.materials.new('so'); nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord'); W = N.new('ShaderNodeValue'); cle(W.outputs[0], (1, 0), (FIN, .5))
    def n4(e, d, di): n = N.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = e; n.inputs['Detail'].default_value = d; n.inputs['Distortion'].default_value = di; L.new(tc.outputs['Object'], n.inputs['Vector']); L.new(W.outputs[0], n.inputs['W']); return n.outputs[0]
    k = calc(nt, 'MULTIPLY', rampe(nt, n4(.09, 10, 2.5), .32, .7), calc(nt, 'MULTIPLY_ADD', n4(.5, 8, 1.5), 1.0, .1)); L.new(melange(nt, k, lin('#8a1602'), lin('#ffa040')), b.inputs['Emission Color']); L.new(calc(nt, 'MULTIPLY_ADD', calc(nt, 'POWER', k, 1.6), 3.4, .5), b.inputs['Emission Strength']); b.inputs['Base Color'].default_value = (0, 0, 0, 1); me.materials.append(m); o = bpy.data.objects.new('so', me); o.location = (0, -84, -26); S.collection.objects.link(o)
    v = vaisseau(); bouger(v, (1, (1, 3, 1.5), (.1, .1, 0)), (FIN, (-.5, -17, -1.5), (.16, -.06, 0))); lampe('AREA', (0, -40, -10), '#ff8a30', 60000, 40, (0, 0, 0)); lampe('SUN', (0, 0, 0), '#ff7a30', 1.2, .3, (0, 10, 5)); poussieres(700, (40, 60, 24), (0, -14, 0), '#ffb060', 14, .03, (0, 3.2, .4)); camera([(0, (4.8, 11.5, 3.6), (0, -6, 0), 26), (1, (2.4, 3.8, 2.4), (-.3, -18, -1.8), 22)], 26, lambda t: .05 + .3 * t)
def plan10():  # saison 1 : l'attaque à bord
    monde('#080303', .25); salle(4.6, 26, 3.2, '#ff3020', 45, pas=4, fond=False); piece('conteneur', (-1.4, -9, 0), .2); piece('caisse_large', (1.4, -10.4, 0), -.3); piece('panneau', (.8, -7.2, 0), 1.2); piece('caisse', (-1.5, -10.2, 0), .5)
    for x, y, r, c in ((-1.4, -10.2, pi, MIL), (1.3, -11.5, pi + .1, MIL), (-.3, -12.6, pi, MIL), (.7, -13.8, pi - .1, MIL)): p = personne('homme', 'repos', (x, y, 0), r, c)
    for i, x in enumerate((-1.2, .2, 1.3)): personne('homme', 'marche', (x, 1 + i * .8, 0), 0, ('#1a1410', '#0c0a08'), (x, -4.6 + i * .7, 0))
    for i in range(16):
        t = R.randrange(8, 180); f = Forme('t'); s = i % 2; m = 'tir%d' % s; CACHE[m] = lum(m, ('#ffb050', '#ff5030')[s], 60); f.boite(0, 0, 0, .025, .9, .025, m, 0); o = objet(f); x = R.uniform(-1, 1); a, b = ((x, -10, 1.35), (x * .6, 2, 1.3)) if s else ((x, 0, 1.35), (x * 1.2, -17, 1.4)); bouger(o, (max(1, t - 1), (0, 0, -5)), (t, a), (t + 6, b), (t + 7, (0, 0, -5))); l = lampe('POINT', a, '#ff9040', 0, .1); [(setattr(l.data, 'energy', e), l.data.keyframe_insert('energy', frame=q)) for q, e in ((max(1, t - 1), 0), (t, 160), (t + 3, 0))]
    lampe('AREA', (0, 1.6, 2), '#80a8d0', 260, 2.4, (0, -8, 1)); brume(.05, '#ffb0a0', 30, 4, 1.8); poussieres(160, (4, 16, 3), (0, -9, 1.5), '#ff9050', 8, .006); camera([(0, (.9, -17.2, 1.5), (0, -4, 1.3)), (1, (-.2, -15.6, 1.35), (0, -4, 1.4))], 26, .12)
def plan11():  # saison 2 : ce qui est arrivé à Chloé
    monde('#010608', .3); f = Forme('cu'); CACHE['org'] = metal('org', '#0c1c20', .3, .4, .6, 2.5, .3); CACHE['liq'] = m = bpy.data.materials.new('liq'); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.02, .3, .32, 1); b.inputs['Alpha'].default_value = .3; b.inputs['Roughness'].default_value = .05; b.inputs['Emission Color'].default_value = (.01, .35, .4, 1); b.inputs['Emission Strength'].default_value = .5; m.surface_render_method = 'BLENDED'
    for x, y in ((0, 0), (-3.4, 2.6), (3.5, 2.9), (-6.4, 5.5), (6.6, 5.2)): f.cyl(x, y, 0, 1.05, .35, 'org', 32, r2=.85, ch=.05); f.cyl(x, y, .35, .74, 2.6, 'liq', 40); f.cyl(x, y, 2.95, .85, .7, 'org', 32, r2=1.2, ch=.05); [f.tube([(x + math.cos(a) * .9, y + math.sin(a) * .9, .1), (x + math.cos(a + .3) * 1.0, y + math.sin(a + .3) * 1.0, 1.4), (x + math.cos(a + .6) * .92, y + math.sin(a + .6) * .92, 3.1), (x + math.cos(a + .9) * 2.2, y + math.sin(a + .9) * 2.2, 4.6)], .06, 'org', 7, 6) for a in (.6, 2.0, 3.5, 5.2)]
    f.boite(0, 3, -.1, 30, 30, .1, 'org', 0); objet(f); p = personne('femme', 'repos', (0, 0, .55), .0, ('#7a3a34', '#c8bfae'), vit=.35, peau='#8ab0a8', cheveux='#1a1410', taille=1.66); bouger(p, (1, (0, 0, .5)), (96, (0, 0, .64)), (FIN, (0, 0, .52))); lampe('AREA', (0, 0, 2.9), '#40f0e0', 75, 1.0, (0, 0, 0)); lampe('AREA', (0, 0, .4), '#40f0e0', 60, 1.0, (0, 0, 3)); [lampe('POINT', (x, y, 1.5), '#20a0a0', 30, .5) for x, y in ((-3.4, 2.6), (3.5, 2.9), (-6.4, 5.5), (6.6, 5.2))]
    v = [('ve%d' % i) for i in range(5)]; f = Forme('ve')
    for i, n in enumerate(v): CACHE[n] = lum(n, '#35f0d0', 1); q = CACHE[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; [cle(q, (t, e)) for t0 in range(1 + i * 4, FIN, 48) for t, e in ((t0, .3), (t0 + 6, 16), (t0 + 20, .3))]; a = i * 1.26; f.tube([(math.cos(a) * 2.6, math.sin(a) * 2.6, .03), (math.cos(a + .4) * 1.7, math.sin(a + .4) * 1.7, .06), (math.cos(a + .7) * 1.08, math.sin(a + .7) * 1.08, .3)], .02, n, 6, 6)
    objet(f); poussieres(130, (1.2, 1.2, 2.4), (0, 0, 1.4), '#a0fff0', 4, .008, (0, 0, .12))
    for x, y, r in ((-2.4, -2.1, 3.7), (2.7, -1.4, 2.4)):  # deux silhouettes longues et maigres, à contre-jour
        CACHE['ali'] = metal('ali', '#122226', .35, .2, .2, 3, .2); f = Forme('al'); f.tour([(0, 0), (.1, 0), (.09, .9), (.15, 1.2), (.11, 1.6), (.2, 1.95), (.06, 2.1), (.05, 2.2), (.1, 2.3), (.15, 2.48), (.09, 2.62), (0, 2.66)], 'ali', 16); [f.tube([(s * .19, 0, 1.95), (s * .3, -.06, 1.5), (s * .24, -.2, 1.05), (s * .2, -.26, .75)], .035, 'ali', 7, 5) for s in (-1, 1)]; objet(f, (x, y, 0), (0, 0, r))
    brume(.045, '#70d8d8', 24, 6, 3); camera([(0, (-1.3, -6.6, 1.2), (0, 0, 1.7), 32), (1, (.4, -4.0, 1.6), (0, 0, 1.75), 36)], 34, .02)
def plan12():  # la vraie mission : un message au fond de l'univers
    monde('#02040a', .3); f = Forme('pa'); f.boite(0, -1.2, 0, 9, 3.4, .1, 'metal', .02); f.boite(0, .4, 0, 9, .3, .9, 'metal', .04); [f.boite(x, .5, .9, .16, .3, 4.4, 'metal', .03) for x in (-4.4, -1.5, 1.5, 4.4)]; f.boite(0, .5, 5.1, 9.4, .5, .5, 'metal', .05); objet(f); piece('pupitre_large', (0, -.6, .1), pi)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60); me = bpy.data.meshes.new('ci'); bm.to_mesh(me); bm.free(); m = bpy.data.materials.new('ci'); nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .05; n.inputs['Detail'].default_value = 9; n.inputs['Distortion'].default_value = 1; L.new(tc.outputs['Object'], n.inputs['Vector']); w = N.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'; w.rings_direction = 'SPHERICAL'; w.inputs['Scale'].default_value = .16; w.inputs['Distortion'].default_value = 9; w.inputs['Detail'].default_value = 6; w.inputs['Detail Scale'].default_value = .35; L.new(tc.outputs['Object'], w.inputs['Vector']); ph = w.inputs['Phase Offset']; cle(ph, (1, 0), (FIN, 5)); q = N.new('ShaderNodeValue'); cle(q.outputs[0], (1, 0), (50, .05), (150, 1), (FIN, 1))
    r = N.new('ShaderNodeVectorMath'); r.operation = 'LENGTH'; L.new(tc.outputs['Object'], r.inputs[0]); k = calc(nt, 'MULTIPLY', calc(nt, 'MULTIPLY', calc(nt, 'POWER', w.outputs[1], 14.0), rampe(nt, n.outputs[0], .3, .75)), calc(nt, 'MULTIPLY', q.outputs[0], calc(nt, 'SUBTRACT', 1.0, rampe(nt, r.outputs['Value'], 12, 42)))); vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = .9; L.new(tc.outputs['Object'], vo.inputs['Vector']); et = calc(nt, 'MULTIPLY', calc(nt, 'SUBTRACT', 1.0, rampe(nt, vo.outputs[0], .03, .1)), 3); L.new(melange(nt, rampe(nt, n.outputs[0], .4, .7), lin('#1a3a78'), lin('#ffc890')), b.inputs['Emission Color']); L.new(calc(nt, 'ADD', calc(nt, 'MULTIPLY_ADD', k, 3.2, .1), calc(nt, 'ADD', et, calc(nt, 'MULTIPLY', rampe(nt, n.outputs[0], .45, .8), .5))), b.inputs['Emission Strength']); b.inputs['Base Color'].default_value = (0, 0, 0, 1); me.materials.append(m); o = bpy.data.objects.new('ci', me); o.location = (0, 46, 12); o.rotation_euler = (pi / 2, 0, 0); S.collection.objects.link(o)
    personne('homme', 'repos', (-1.3, -1.5, .1), pi, ('#4a3c30', '#b0a690')); personne('homme', 'repos', (.9, -1.9, .1), pi + .1, MIL, taille=1.82); l = lampe('AREA', (0, 6, 5), '#ffc890', 0, 8, (0, -2, 1)); [(setattr(l.data, 'energy', e), l.data.keyframe_insert('energy', frame=q)) for q, e in ((1, 60), (60, 90), (150, 900))]; lampe('AREA', (0, -6, 5), '#406080', 50, 3, (0, 0, 1)); camera([(0, (-.5, -4.6, 1.5), (0, 4, 2.4)), (1, (0, -6.4, 1.8), (0, 4, 2.8))], 27)
def plan13():  # le blocus de drones
    espace(('#0c0a14', '#5a2a30', '#c05a38'), 2.2, 9, (.1, .9, .3), .35); v = vaisseau(ech=1.0); bouger(v, (1, (0, 6, 0), (0, .1, 0)), (FIN, (0, 1, 0), (0, -.1, 0))); f = Forme('dr'); f.prisme([(0, -.3), (.1, -.1), (.36, .12), (.1, .1), (0, .22), (-.1, .1), (-.36, .12), (-.1, -.1)], .07, 'coque', .015); f.boite(0, -.1, .07, .08, .16, .04, 'coque', .01); f.boite(0, -.22, .03, .04, .04, .03, 'droeil', .003); CACHE['droeil'] = lum('droeil', '#ff3018', 40); o0 = objet(f, (0, 0, -99))
    for i in range(170):
        o = o0.copy(); S.collection.objects.link(o); a = R.random() * 6.3; d = R.uniform(2.6, 15); y = R.uniform(-20, 12); p = Vector((math.cos(a) * d, y, math.sin(a) * d * .55)); q = Vector((math.cos(a + R.uniform(-.7, .7)) * d * R.uniform(.5, 1), y + R.uniform(1, 9), math.sin(a) * d * .45)); o.scale = (R.uniform(.7, 1.1),) * 3; rt = (R.uniform(-.3, .3), R.uniform(-.6, .6), R.uniform(-.5, .5)); bouger(o, (1, p, rt), (FIN, q, rt))
    for i in range(26): t = R.randrange(4, 180); f = Forme('t'); CACHE['tr'] = lum('tr', '#ff5a30', 70); CACHE['tb'] = lum('tb', '#80c8ff', 60); s = R.random() < .6; f.boite(0, 0, 0, .02, .8, .02, 'tr' if s else 'tb', 0); o = objet(f); a = Vector((R.uniform(-6, 6), R.uniform(-14, -6), R.uniform(-3, 4))); b = Vector((R.uniform(-2, 2), R.uniform(-1, 5), .2)); (a, b) = (a, b) if s else (b, a); dr = (b - a).to_track_quat('Y', 'Z').to_euler(); bouger(o, (max(1, t - 1), (0, 0, -90), dr), (t, a, dr), (t + 9, b, dr), (t + 10, (0, 0, -90), dr))
    for i in range(9): t = 12 + i * 20; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=.5); me = bpy.data.meshes.new('ex'); bm.to_mesh(me); bm.free(); me.materials.append(lum('ex', '#ffa050', 26)); o = bpy.data.objects.new('ex', me); S.collection.objects.link(o); o.location = (R.uniform(-5, 5), R.uniform(-9, 5), R.uniform(-1.5, 2.5)); [(setattr(o, 'scale', (s,) * 3), o.keyframe_insert('scale', frame=q)) for q, s in ((max(1, t - 1), 0), (t + 3, R.uniform(.25, .6)), (t + 13, 0))]
    lampe('SUN', (0, 0, 9), '#ffb090', 7, .02, (-8, -3, 5)); lampe('SUN', (0, 0, 9), '#6a8ac0', 2.4, .3, (6, 6, 14)); camera([(0, (-4.6, -5.2, 1.0), (0, 2.5, 0)), (1, (-2.6, -8.4, 2.3), (0, 0, 0))], 24, .12)
def rangee(n=6, ferme=None):
    for i in range(n):
        x = (i - (n - 1) / 2) * 1.9; piece('caisson', (x, -.9, 0))
        if ferme is None or i not in ferme: v = piece('caisson_verre', (x, -.9, 0)); 
        yield i, x
def plan14():  # la stase : les caissons se ferment un à un
    monde('#03060a', .3); salle(15, 14, 3.4, '#4a7fd0', 16, pas=4); v = []
    for i in range(7):
        x = (i - 3) * 1.9; piece('caisson', (x, -.9, 0)); c = piece('caisson_verre', (x, -.9, 0)); t = 10 + i * 20; [(setattr(c, 'rotation_euler', (0, 0, a)), c.keyframe_insert('rotation_euler', frame=f)) for f, a in ((1, 2.15), (t, 2.15), (t + 26, 0))]; personne('femme' if i in (2, 5) else 'homme', 'repos', (x, -.85, .22), 0, (CIV + [MIL, MIL])[i], vit=.3); l = lampe('POINT', (x, -1.35, 1.9), '#5fb8ff', 0, .2); [(setattr(l.data, 'energy', e), l.data.keyframe_insert('energy', frame=f)) for f, e in ((t + 20, 4), (t + 28, 90), (t + 44, 34))]
    brume(.04, '#80b0e0', 20, 4, 1.9); camera([(0, (-6.6, -5.8, 1.5), (-3, -1, 1.35)), (1, (3.2, -6.4, 1.7), (2.8, -1, 1.35))], 30)
def plan15():  # un caisson cassé : Eli reste
    monde('#03060a', .3); salle(15, 14, 3.4, '#4a7fd0', 14, pas=4)
    for i in range(7):
        x = (i - 3) * 1.9; piece('caisson', (x, -.9, 0))
        if i != 4: piece('caisson_verre', (x, -.9, 0)); personne('homme', 'repos', (x, -.85, .22), 0, MIL, vit=.02); lampe('POINT', (x, -1.35, 1.9), '#5fb8ff', 30, .2)
        else: c = piece('caisson_verre', (x, -.9, 0)); c.rotation_euler = (0, 0, 1.2); l = lampe('POINT', (x, -1.5, 2.2), '#ff4a24', 0, .1); [(setattr(l.data, 'energy', e), l.data.keyframe_insert('energy', frame=f)) for f in range(1, FIN, 3) for e in (R.choice((0, 8, 60, 120)),)]
    personne('homme', 'repos', (2.4, -3.9, 0), pi - .15, ('#5a6068', '#8c2f2a'), taille=1.78, peau='#a87a5c'); piece('malle', (3.5, -3.3, 0), .3); [piece('debris', (1.9 + R.uniform(-1, 1), -2.2 + R.uniform(-.8, .6), .02), R.random() * 6, R.uniform(.6, 1.6)) for _ in range(16)]; lampe('AREA', (4.6, -6, 3), '#ffb060', 90, 1, (2.4, -3.6, 1)); brume(.035, '#80b0e0', 20, 4, 1.9); poussieres(90, (8, 6, 2.6), (1, -4, 1.4), '#a8d0ff', 1.2, .005); camera([(0, (4.6, -9.6, 2.1), (1.2, -1, 1.2)), (1, (3.4, -7.4, 1.6), (1.9, -1, 1.35))], 30)
def plan16():  # il veille
    monde('#02050a', .3); f = Forme('pa'); f.boite(0, -4, -.1, 16, 9, .1, 'metal', 0); f.boite(0, .4, 0, 16, .3, .8, 'metal', .04); [f.boite(x, .5, .8, .18, .3, 4.6, 'metal', .03) for x in (-7.5, -4.5, -1.5, 1.5, 4.5, 7.5)]; f.boite(0, .5, 5.2, 16, .5, .6, 'metal', .05); objet(f); texture_ship('sol', 16, 9, (0, .4, .005), (pi / 2, 0, 0), (4, 2.25)); [piece('pupitre', (s * 4.6, -2.6, 0), pi + s * .5) for s in (-1, 1)]; piece('fauteuil', (0, -2.6, 0), pi)
    espace(('#081420', '#3a6a88', '#a8b8d8'), 2.2, 12, (.2, .5, .8)); e = personne('homme', 'repos', (.95, -1.5, 0), pi + .12, ('#5a6068', '#8c2f2a'), taille=1.78, peau='#a87a5c'); g = vide((0, 0, 0)); k = piece('kino', (0, 0, 0), 0, 1, g); bouger(g, (1, (-2.6, -2.3, 2.3), (0, 0, 2.4)), (96, (-1.2, -1.9, 2.0), (0, 0, 2.0)), (FIN, (-.5, -1.7, 1.9), (0, 0, 1.6))); lampe('POINT', (0, -.2, 0), '#6fe3e1', 6, .05).parent = g
    lampe('AREA', (0, 5, 4), '#80b8e0', 700, 9, (0, -4, 0)); lampe('AREA', (0, -8, 3), '#ff9a50', 40, 2, (0, 0, 1)); poussieres(100, (12, 7, 4), (0, -3, 2), '#a8d0ff', 1, .006); camera([(0, (-1.2, -9.5, 1.3), (0, 0, 2.2)), (1, (.2, -6.6, 1.6), (.3, 0, 2.2))], 26)
def plan17():  # il ne l'a jamais fait
    espace(('#04060a', '#16222e', '#3a2a20'), .7, 21, etoiles=.8); LUMS['hublot'] = ('#ff5a3a', 1.2); LUMS['moteur'] = ('#ff6a2c', .6); LUMS['lueur'] = ('#ff2a1a', 2); v = vaisseau(); bouger(v, (1, (0, 0, 0), (.05, .18, .3)), (FIN, (.6, -.5, -.3), (.12, .36, .42))); lampe('SUN', (0, 0, 9), '#a8c4e8', 6.5, .01, (7, -3, 5)); lampe('SUN', (0, 0, 9), '#4a5a80', 1.4, .3, (-6, -6, 10)); l = lampe('POINT', (0, 1.95, 1.3), '#ff2a1a', 0, .1); l.parent = v; [(setattr(l.data, 'energy', e), l.data.keyframe_insert('energy', frame=f)) for t in range(1, FIN, 40) for f, e in ((t, 0), (t + 6, 160), (t + 16, 0))]
    f = Forme('de'); [f.boite(R.uniform(-7, 7), R.uniform(-9, 6), R.uniform(-2.5, 2.5), *[R.uniform(.02, .12) for _ in range(3)], R.choice(('coque', 'sombre')), .004, rot=R.random() * 6) for _ in range(120)]; bouger(objet(f), (1, (0, 0, 0), (0, 0, 0)), (FIN, (.6, .4, .3), (.03, .05, .04))); camera([(0, (4.6, -7.4, 2.6), (0, -.4, 0), 28), (1, (8.4, -12.5, 4.6), (0, -.4, 0), 34)], 28)
globals()[f'plan{PLAN}']()

# ---------- Rendu ----------
S.render.engine = 'BLENDER_EEVEE'; E = S.eevee; E.taa_render_samples = 24 if ESSAI else 32; E.use_raytracing = True; E.volumetric_tile_size = '8'; E.volumetric_samples = 48; E.use_shadows = True; E.volumetric_end = 300 if PLAN == 4 else 90
S.render.use_motion_blur = not ESSAI; S.render.motion_blur_shutter = .45; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = {4: .3, 6: .6, 11: .3, 17: .6}.get(PLAN, .2)
# Halo des lumières et léger vignettage.
g = bpy.data.node_groups.new('compo', 'CompositorNodeTree'); S.compositing_node_group = g; g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); rl = g.nodes.new('CompositorNodeRLayers'); gl = g.nodes.new('CompositorNodeGlare'); out = g.nodes.new('NodeGroupOutput')
def regler(n, **k):
    for a, v in k.items():
        s = n.inputs.get(a.replace('_', ' '))
        if s is not None:
            try: s.default_value = v
            except Exception as x: print('réglage', a, x)
regler(gl, Type='Bloom', Threshold=1.0, Strength=.45, Size=.55, Smoothness=.3); g.links.new(rl.outputs[0], gl.inputs[0]); g.links.new(gl.outputs[0], out.inputs[0]); S.render.use_compositing = True
S.render.resolution_x, S.render.resolution_y = 1280, 720
if ESSAI:
    S.render.image_settings.file_format = 'JPEG'; S.render.resolution_percentage = 50
    for k, f in enumerate((20, 100, 180)): S.frame_set(f); S.render.filepath = os.path.join(SORTIE, f'e{PLAN:02d}-{k}.jpg'); bpy.ops.render.render(write_still=True)
else:
    S.render.image_settings.media_type = 'VIDEO'; S.render.image_settings.file_format = 'FFMPEG'; F = S.render.ffmpeg; F.format = 'MPEG4'; F.codec = 'H264'; F.constant_rate_factor = 'MEDIUM'; F.ffmpeg_preset = 'BEST'; F.gopsize = 48; F.audio_codec = 'NONE'
    S.render.filepath = os.path.join(SORTIE, f'intro-{PLAN:02d}.mp4'); S.render.use_file_extension = False; bpy.ops.render.render(animation=True)
