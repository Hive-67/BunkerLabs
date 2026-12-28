"""Boîte à outils commune aux scripts Blender d'Abydara.
   Axes : dans Blender x = est, y = nord, z = haut. Dans le jeu : x, y = haut, z = sud. L'export fait la conversion."""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler, noise
PI, TAU = math.pi, math.tau
A = sys.argv[sys.argv.index('--') + 1:]; SORTIE = A[0]; GROUPES = A[1].split(',') if len(A) > 1 else None

def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = t; p.get_devices(); [setattr(d, 'use', d.type == t) for d in p.devices]; s.cycles.device = 'GPU'; break
        except Exception: pass
    s.cycles.samples = 96; s.world = bpy.data.worlds.new('m'); s.world.light_settings.distance = 3.0
def matiere(n):
    return bpy.data.materials.get(n) or bpy.data.materials.new(n)
def T(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1): return Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4() @ (Matrix.Diagonal((s, s, s, 1)) if not hasattr(s, '__len__') else Matrix.Diagonal((*s, 1)))
def frac(p, o=4): return noise.fractal(p, 1.0, 2.1, o, noise_basis='PERLIN_ORIGINAL')

class Forme:
    """Assemble des morceaux dans un seul objet ; chaque morceau a sa matière."""
    def __init__(s, nom, g=1): s.nom = nom; s.bm = bmesh.new(); s.mats = []; s.r = random.Random(g); s.uv = s.bm.loops.layers.uv.new('UVMap'); s.pose = s.bm.faces.layers.int.new('uvfait'); s.M = Matrix()
    def im(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def _fin(s, faces, mat, uvfait=0):
        i = s.im(mat)
        for f in faces: f.material_index = i; f.smooth = True; f[s.pose] = uvfait
    def _biseau(s, faces, b, seg, mat):
        s._fin(faces, mat)                                                          # avant le biseau : les faces refaites gardent leur matière
        if b > 0:
            e = list({x for f in faces for x in f.edges if x.calc_face_angle(0) > .35}); r = bmesh.ops.bevel(s.bm, geom=e, offset=b, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True); faces = [f for f in set(faces) | set(r['faces']) if f.is_valid]
        s._fin(faces, mat); return faces
    def boite(s, w, d, h, M=None, mat='gres', b=.05, seg=1, usure=0, coupe=0):
        """Boîte centrée. usure : coins déplacés au hasard. coupe : subdivisions (pour la déformer ensuite)."""
        m = s.M @ (M or Matrix()); v = bmesh.ops.create_cube(s.bm, size=1)['verts']; faces = list({f for x in v for f in x.link_faces})
        for x in v: x.co = Vector((x.co.x * w, x.co.y * d, x.co.z * h)) + Vector([s.r.uniform(-usure, usure) for _ in range(3)])
        for x in v: x.co = m @ x.co
        return s._biseau(faces, b, seg, mat)
    def prisme(s, pts, e, M=None, mat='gres', b=.04, seg=1):
        """Contour (x, z) épaissi de e le long de y, centré."""
        m = s.M @ (M or Matrix()); a = [s.bm.verts.new(m @ Vector((x, -e / 2, z))) for x, z in pts]; c = [s.bm.verts.new(m @ Vector((x, e / 2, z))) for x, z in pts]; n = len(pts)
        f = [s.bm.faces.new(a), s.bm.faces.new(list(reversed(c)))] + [s.bm.faces.new((a[i], c[i], c[(i + 1) % n], a[(i + 1) % n])) for i in range(n)]
        bmesh.ops.recalc_face_normals(s.bm, faces=f); return s._biseau(f, b, seg, mat)
    def tour(s, prof, M=None, mat='gres', seg=24, ech=5, lobes=0, prof_lobe=0, uvr=None, ferme=False, a0=0, a1=TAU):
        """Révolution d'un profil (rayon, hauteur) autour de z. lobes : cannelures."""
        m = s.M @ (M or Matrix()); plein = abs(a1 - a0 - TAU) < 1e-6; k = seg if plein else seg + 1; R = []; L = [0]
        for i in range(1, len(prof)): L.append(L[-1] + math.dist(prof[i], prof[i - 1]))
        rm = uvr or max(p[0] for p in prof)
        for (r, z) in prof:
            R.append([s.bm.verts.new(m @ Vector((r * (1 + prof_lobe * math.cos(lobes * (a0 + (a1 - a0) * j / seg))) * math.cos(a0 + (a1 - a0) * j / seg), r * (1 + prof_lobe * math.cos(lobes * (a0 + (a1 - a0) * j / seg))) * math.sin(a0 + (a1 - a0) * j / seg), z))) for j in range(k)])
        n = len(prof); f = []; tours = max(1, round(TAU * rm / ech)) / seg if plein else rm * (a1 - a0) / ech / seg
        for i in range(n if ferme else n - 1):
            i2 = (i + 1) % n
            for j in range(seg):
                j2 = (j + 1) % k; q = [R[i][j], R[i][j2], R[i2][j2], R[i2][j]]; uv = [(j * tours, L[i] / ech), ((j + 1) * tours, L[i] / ech), ((j + 1) * tours, L[i2] / ech), (j * tours, L[i2] / ech)]
                try: x = s.bm.faces.new(q)
                except ValueError: continue
                for l, w in zip(x.loops, uv): l[s.uv].uv = w
                f.append(x)
        s._fin(f, mat, 1); return R
    def fermer(s, anneau, mat, haut=True): f = s.bm.faces.new(anneau if haut else list(reversed(anneau))); s._fin([f], mat); return f
    def tube(s, pts, ray, seg=8, mat='bois', M=None, ech=2, bouts=True, plat=1):
        m = s.M @ (M or Matrix()); pts = [Vector(p) for p in pts]; n = len(pts); ray = ray if hasattr(ray, '__len__') else [ray] * n; R = []; L = 0; haut = Vector((0, 0, 1)); prev = None; Ls = []
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized(); u = (prev - t * prev.dot(t)) if prev else (Vector((1, 0, 0)) if abs(t.x) < .8 else Vector((0, 1, 0))).cross(t); u.normalize(); prev = u; w = t.cross(u); L += (p - pts[i - 1]).length if i else 0; Ls.append(L)
            R.append([s.bm.verts.new(m @ (p + (u * math.cos(TAU * j / seg) + w * math.sin(TAU * j / seg) * plat) * ray[i])) for j in range(seg)])
        f = []
        for i in range(n - 1):
            for j in range(seg):
                x = s.bm.faces.new((R[i][j], R[i][(j + 1) % seg], R[i + 1][(j + 1) % seg], R[i + 1][j])); f.append(x)
                for l, w in zip(x.loops, ((j / seg, Ls[i] / ech), ((j + 1) / seg, Ls[i] / ech), ((j + 1) / seg, Ls[i + 1] / ech), (j / seg, Ls[i + 1] / ech))): l[s.uv].uv = w
        s._fin(f, mat, 1)
        if bouts: s._fin([s.bm.faces.new(list(reversed(R[0]))), s.bm.faces.new(R[-1])], mat)
        return R
    def secteur(s, r0, r1, a0, a1, e0, e1, n=3, mat='gres', M=None, b=.04, usure=0):
        """Portion de couronne à plat (axe z), de la hauteur e0 à e1."""
        m = s.M @ (M or Matrix()); g = []; u = lambda: s.r.uniform(-usure, usure)
        dz, dr = u(), u()
        for z in (e0, e1): g.append([[s.bm.verts.new(m @ Vector((r * math.cos(a0 + (a1 - a0) * i / n), r * math.sin(a0 + (a1 - a0) * i / n), z + (dz if z == e1 else 0)))) for i in range(n + 1)] for r in (r0, r1 + dr)])
        f = []; (a, c), (d, e) = g
        for i in range(n): f += [(a[i], a[i + 1], c[i + 1], c[i]), (d[i], e[i], e[i + 1], d[i + 1]), (a[i], d[i], d[i + 1], a[i + 1]), (c[i], c[i + 1], e[i + 1], e[i])]
        f += [(a[0], c[0], e[0], d[0]), (a[n], d[n], e[n], c[n])]; f = [s.bm.faces.new(q) for q in f]; bmesh.ops.recalc_face_normals(s.bm, faces=f); return s._biseau(f, b, 1, mat)
    def boule(s, r, M=None, mat='gres', sub=2, uv=0):
        m = s.M @ (M or Matrix()); v = bmesh.ops.create_icosphere(s.bm, subdivisions=sub, radius=r, matrix=m)['verts']; f = list({q for x in v for q in x.link_faces}); s._fin(f, mat); return v
    def feuille(s, base, dirv, haut, long, larg, mat, plis=2, chute=.4, creux=.25, uvl=1):
        """Feuille en ruban : effilée, pliée au milieu, qui retombe."""
        base = Vector(base); d = Vector(dirv).normalized(); c = d.cross(Vector(haut)); c = c.normalized() if c.length > 1e-4 else Vector((1, 0, 0)); h = c.cross(d).normalized(); L = []
        for i in range(plis + 1):
            t = i / plis; p = base + d * long * t - Vector((0, 0, 1)) * chute * long * t * t; w = larg * (1 - t) ** .7 * (.55 + .9 * t if t < .5 else 1) if i < plis else 0
            L.append((p, w, t))
        f = []
        pv = None
        for p, w, t in L:
            if w > 0: v = [s.bm.verts.new(s.M @ (p - c * w / 2 + h * w * creux)), s.bm.verts.new(s.M @ p), s.bm.verts.new(s.M @ (p + c * w / 2 + h * w * creux))]
            else: v = [s.bm.verts.new(s.M @ p)]
            if pv:
                tp = pt
                if len(v) == 3: q = [((pv[0], pv[1], v[1], v[0]), ((0, tp), (.5, tp), (.5, t), (0, t))), ((pv[1], pv[2], v[2], v[1]), ((.5, tp), (1, tp), (1, t), (.5, t)))]
                else: q = [((pv[0], pv[1], v[0]), ((0, tp), (.5, tp), (.5, t))), ((pv[1], pv[2], v[0]), ((.5, tp), (1, tp), (.5, t)))]
                for vs, uv in q:
                    x = s.bm.faces.new(vs); f.append(x)
                    for l, w2 in zip(x.loops, uv): l[s.uv].uv = (w2[0], w2[1] * uvl)
            pv, pt = v, t
        s._fin(f, mat, 1); return f
    def deformer(s, fn):
        for v in s.bm.verts: v.co = fn(v.co.copy())
    def couper(s, long):
        """Subdivise les arêtes plus longues que « long » (pour l'usure et les ombres)."""
        for _ in range(6):
            e = [x for x in s.bm.edges if x.calc_length() > long * 1.5]
            if not e: break
            bmesh.ops.subdivide_edges(s.bm, edges=e, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(s.bm, faces=[f for f in s.bm.faces if len(f.verts) > 4])
    def objet(s, ech=5, angle=40, ao=1, sol=None, uvs=None, garder=False):
        """Termine l'objet : matières projetées à la bonne échelle, angles vifs, ombres douces dans les couleurs de sommets."""
        bm = s.bm; bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.normal_update()
        for f in bm.faces:
            if f[s.pose]: continue
            e = (uvs or {}).get(s.mats[f.material_index], ech); n = f.normal; a = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops: c = l.vert.co; l[s.uv].uv = ((c.y * (1 if n.x > 0 else -1), c.z), (c.x * (-1 if n.y > 0 else 1), c.z), (c.x, c.y))[a]; l[s.uv].uv = l[s.uv].uv / e
        me = bpy.data.meshes.new(s.nom); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(s.nom, me); bpy.context.collection.objects.link(o)
        for m in s.mats: me.materials.append(matiere(m))
        if angle < 180: me.set_sharp_from_angle(angle=math.radians(angle))
        if ao: ombrer(o, ao, sol)
        return o

def ombrer(o, force=1, sol=None, dist=3.0):
    """Ombre douce de chaque creux, calculée par Cycles et gardée dans la couleur des sommets."""
    me = o.data
    if 'Color' not in me.color_attributes: me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    me.color_attributes.active_color = me.color_attributes['Color']; me.color_attributes.render_color_index = me.color_attributes.active_color_index
    s = bpy.context.scene; s.world.light_settings.distance = dist; vus = [(x, x.hide_render) for x in s.objects]
    for x, _ in vus: x.hide_render = x is not o
    p = None
    if sol is not None: bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, sol)); p = bpy.context.object
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    if p: bpy.data.objects.remove(p)
    for x, h in vus: x.hide_render = h
    d = me.color_attributes['Color'].data; n = len(d); import numpy as np; c = np.empty(n * 4, np.float32); d.foreach_get('color', c); c = c.reshape(-1, 4); a = np.clip(c[:, 0], 0, 1); a = 1 - (1 - a) * force
    c[:, 0] = a ** .85; c[:, 1] = a; c[:, 2] = a ** 1.12; c[:, 3] = 1; d.foreach_set('color', c.ravel())
def teinter(o, fn):
    """Multiplie la couleur des sommets : fn(position, normale) -> (r, v, b)."""
    me = o.data; d = me.color_attributes['Color'].data
    for v in me.vertices: k = fn(v.co, v.normal); c = d[v.index].color; d[v.index].color = (c[0] * k[0], c[1] * k[1], c[2] * k[2], 1)
def modif(o, t, **k):
    m = o.modifiers.new(t, t)
    for a, b in k.items(): setattr(m, a, b)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier=m.name)
def boite_uv(o, ech):
    me = o.data; uv = (me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')).data
    for p in me.polygons:
        n = p.normal; a = max(range(3), key=lambda i: abs(n[i]))
        for i in p.loop_indices: c = me.vertices[me.loops[i].vertex_index].co; uv[i].uv = [x / ech for x in ((c.y * (1 if n.x > 0 else -1), c.z), (c.x * (-1 if n.y > 0 else 1), c.z), (c.x, c.y))[a]]
def sculpter(o, voxel, fn, tris, mat, ech=5, angle=42, sol=None, dist=3, lisse=True):
    """Fond tout en une seule masse, la sculpte avec fn(position, normale), puis l'allège."""
    modif(o, 'REMESH', mode='VOXEL', voxel_size=voxel); me = o.data; n = [v.normal.copy() for v in me.vertices]
    for v, k in zip(me.vertices, n): v.co = fn(v.co.copy(), k)
    me.update(); t = sum(len(p.vertices) - 2 for p in me.polygons)
    if t > tris: modif(o, 'DECIMATE', ratio=tris / t, use_collapse_triangulate=True)
    me = o.data; me.materials.clear(); me.materials.append(matiere(mat)); me.polygons.foreach_set('use_smooth', [lisse] * len(me.polygons)); me.polygons.foreach_set('material_index', [0] * len(me.polygons))
    if lisse: me.set_sharp_from_angle(angle=math.radians(angle))
    boite_uv(o, ech); ombrer(o, 1, sol, dist); return o
def exporter(nom):
    f = os.path.join(SORTIE, nom + '.glb'); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT', export_image_format='NONE', export_animations=False, export_skins=False, export_morph=False)
    t = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    print('GROUPE', nom, os.path.getsize(f) // 1024, 'ko', t, 'triangles', ' '.join(f"{o.name}:{sum(len(p.vertices) - 2 for p in o.data.polygons)}" for o in bpy.data.objects if o.type == 'MESH'), flush=True)
