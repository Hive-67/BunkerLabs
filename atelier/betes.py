"""Animaux : un corps d'un seul tenant, sculpté, posé sur un squelette ; le jeu calcule la démarche.
   blender -b -P betes.py -- <sortie> betes1,betes2,oiseaux
   Repère des tableaux : (avant, haut, demi-largeur, demi-hauteur). L'animal regarde vers -y dans Blender, donc +z dans le jeu."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils import *
from mathutils.bvhtree import BVHTree
S, C = math.sin, math.cos
def V(x, u, z): return Vector((x, -u, z))
def lis(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def catmull(L, k):
    q = [L[0]] + list(L) + [L[-1]]; R = []
    for i in range(1, len(q) - 2):
        for j in range(k): t = j / k; R.append([.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(*q[i - 1:i + 3])])
    R.append(list(L[-1])); return R
def fuseau(f, L, x=0, mat='poil', n=18, k=4, uv=1.0):
    """Volume lissé qui suit une ligne dans le plan de l'animal. L = [(avant, haut, demi-largeur, demi-épaisseur)]"""
    R = catmull([tuple(p) for p in L], k); A = []; long = 0; Ls = []
    for sens in (0, 1):                                                                      # bouts arrondis
        a, b = (R[0], R[1]) if not sens else (R[-1], R[-2]); l = math.hypot(a[0] - b[0], a[1] - b[1]) or 1; d = ((a[0] - b[0]) / l, (a[1] - b[1]) / l)
        if a[3] < .02: continue
        X = [[a[0] + d[0] * a[3] * .55 * S(q), a[1] + d[1] * a[3] * .55 * S(q), a[2] * C(q), a[3] * C(q)] for q in (.45, .9, 1.3)]; R = (list(reversed(X)) + R) if not sens else (R + X)
    for i, (u, z, rx, rz) in enumerate(R):
        a, b = R[max(i - 1, 0)], R[min(i + 1, len(R) - 1)]; du, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(du, dz) or 1; nu, nz = -dz / l, du / l; long += math.hypot(u - R[i - 1][0], z - R[i - 1][1]) if i else 0; Ls.append(long)
        A.append([f.bm.verts.new(V(x + S(TAU * j / n) * max(rx, .001), u + nu * C(TAU * j / n) * max(rz, .001), z + nz * C(TAU * j / n) * max(rz, .001))) for j in range(n)])
    fs = []
    for i in range(len(A) - 1):
        for j in range(n):
            q = f.bm.faces.new((A[i][j], A[i][(j + 1) % n], A[i + 1][(j + 1) % n], A[i + 1][j])); fs.append(q)
            for l, w in zip(q.loops, ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))): l[f.uv].uv = (w[0] / n, Ls[w[1]] * uv)
    fs += [f.bm.faces.new(A[0]), f.bm.faces.new(list(reversed(A[-1])))]; bmesh.ops.recalc_face_normals(f.bm, faces=fs); f._fin(fs, mat, 1); return A
def paire(f, L, x, **k):
    for s in (-1, 1): fuseau(f, L, s * x, **k)
def brosses(o, L):
    """Coups de pouce dans la glaise : (centre, rayons, poussée), symétriques."""
    P = [((s * c[0], -c[1], c[2]), r if hasattr(r, '__len__') else (r, r, r), (s * p[0], -p[1], p[2])) for (c, r, p) in L for s in ((-1, 1) if abs(c[0]) > 1e-6 else (1,))]
    for v in o.data.vertices:
        d = Vector()
        for (c, r, p) in P:
            e = sum(((v.co[i] - c[i]) / r[i]) ** 2 for i in range(3))
            if e < 9: d += Vector(p) * math.exp(-e)
        v.co += d
def chair(f, voxel, tris, lissage=6, facteur=.5, coups=(), grain=0, freq=6, etire=(1, 1, 1)):
    """Fond tous les volumes en un seul corps, le sculpte, puis l'allège."""
    m = f.mats[0]; o = f.objet(ao=0, angle=180); modif(o, 'REMESH', mode='VOXEL', voxel_size=voxel); modif(o, 'SMOOTH', factor=facteur, iterations=lissage); brosses(o, coups); me = o.data
    if grain:
        n = [v.normal.copy() for v in me.vertices]
        for v, k in zip(me.vertices, n): p = Vector((v.co.x * etire[0], v.co.y * etire[1], v.co.z * etire[2])) * freq; v.co += k * grain * frac(p, 3)
    me.update(); t = sum(len(p.vertices) - 2 for p in me.polygons); modif(o, 'DECIMATE', ratio=min(1, tris / t), use_collapse_triangulate=True); me = o.data; me.materials.clear(); me.materials.append(matiere(m)); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.polygons.foreach_set('material_index', [0] * len(me.polygons)); boite_uv(o, 1); return o
def oreille(f, base, dirv, long, larg, mat='poil', int_='chair', creux=.5, courbe=0, n=6, m=6, s=1):
    """Oreille en cornet : face poilue dehors, rose dedans."""
    b = V(*base); d = V(*dirv).normalized(); av = V(0, 1, 0); c = d.cross(av).normalized() * s; h = c.cross(d).normalized() * s
    if h.y > 0: h = -h
    for (e, ma, inv) in ((.0, mat, 0), (larg * .07, int_, 1)):
        G = []
        for i in range(n + 1):
            t = i / n; w = larg * (.55 + 1.15 * t - 1.7 * t ** 2.4) if i < n else .001; L = []
            for j in range(m + 1): a = (j / m - .5) * 2; L.append(f.bm.verts.new(b + d * long * t + c * a * w * .5 * (1 - .25 * abs(a) * creux) + h * ((a * a) * w * creux * .55 + e - courbe * long * t * t)))
            G.append(L)
        fs = [f.bm.faces.new((G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j])[::-1 if inv else 1]) for i in range(n) for j in range(m)]; f._fin(fs, ma, 1)
YEUX = []
def peau(o): return BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
def colle(b, P, d=.002):
    """Pose une suite de points sur la peau."""
    R = []
    for p in P: h = b.find_nearest(V(*p)); R.append(h[0] + h[1] * d)
    return R
def oeil(f, b, x, u, z, r, mat='oeil', avant=.35, fente=(.42, .42), enfonce=.50, paup='bord', amande=1.25):
    """Globe enchâssé dans la peau, bordé d'une paupière en amande ; fente = demi-angles de la pupille (largeur, hauteur)"""
    for s in (-1, 1):
        h = b.find_nearest(V(s * x, u, z)); n = (h[1] + Vector((0, -avant, 0))).normalized(); c = h[0] - h[1] * r * enfonce; f.boule(r, T(*c), mat, 3); YEUX.append((c.copy(), n, r, fente))
        lat = Vector((0, 0, 1)).cross(n).normalized(); ha = n.cross(lat); M = Matrix((lat, ha, n)).transposed().to_4x4(); M.translation = c
        f.tour([(r * .84, r * .50), (r * 1.02, r * .58), (r * 1.20, r * .34), (r * 1.22, -r * .10)], M @ Matrix.Diagonal((amande, .92, 1, 1)), paup, 16)
def collier(b, c, n1, n2, r, mat, larg=.03, d=.006, k=28):
    """Anneau plat qui épouse le cou."""
    c, n1, n2 = V(*c), V(*n1).normalized(), V(*n2).normalized(); P = []
    for i in range(k + 1):
        a = TAU * i / k; w = n1 * C(a) + n2 * S(a); h = b.ray_cast(c, w); P.append((h[0] if h[0] else c + w * .1) + w * d)
    return P
def pose(o, os):                                                                           # tout l'objet suit un seul os
    g = o.vertex_groups.get(os) or o.vertex_groups.new(name=os); g.add(list(range(len(o.data.vertices))), 1, 'REPLACE'); return o
def piece(nom, os, fn, ech=1, angle=50, ao=.6):
    f = Forme(nom, 5); fn(f); return pose(f.objet(ech=ech, ao=0, angle=angle), os)
def squelette(nom, OS):
    """OS = [(nom, parent, tête, queue)]"""
    a = bpy.data.armatures.new(nom + '_os'); o = bpy.data.objects.new(nom + '_os', a); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for n, p, t, q in OS:
        b = a.edit_bones.new(n); b.head = V(*t); b.tail = V(*q)
        if (b.tail - b.head).length < .01: b.tail = b.head + Vector((0, 0, .02))
        if p: b.parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return o
def lier(corps, arm, sans=()):
    """Blender calcule quels os tirent chaque point (diffusion de chaleur)."""
    for b in arm.data.bones: b.use_deform = b.name not in sans
    bpy.ops.object.select_all(action='DESELECT'); corps.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    vides = [v for v in corps.data.vertices if sum(g.weight for g in v.groups) < .05]
    if vides:
        print('POIDS manquants', corps.name, len(vides)); B = [(b.name, b.head_local, b.tail_local) for b in arm.data.bones if b.use_deform]
        for v in vides:
            def d(b): e = b[2] - b[1]; t = max(0, min(1, (v.co - b[1]).dot(e) / max(e.length_squared, 1e-9))); return (v.co - b[1] - e * t).length
            n = min(B, key=d)[0]; (corps.vertex_groups.get(n) or corps.vertex_groups.new(name=n)).add([v.index], 1, 'REPLACE')
    for b in arm.data.bones: b.use_deform = True
def suivre(o, corps):
    """Un accessoire souple (collier, licol) prend les poids de la peau la plus proche."""
    for g in corps.vertex_groups:
        if g.name not in o.vertex_groups: o.vertex_groups.new(name=g.name)
    b = BVHTree.FromObject(corps, bpy.context.evaluated_depsgraph_get()); me = corps.data
    for v in o.data.vertices:
        h = b.find_nearest(v.co)[2]; vs = [me.vertices[i] for i in me.polygons[h].vertices]; w = {}
        for q in vs:
            for g in q.groups: n = corps.vertex_groups[g.group].name; w[n] = w.get(n, 0) + g.weight / len(vs)
        for n, k in w.items(): o.vertex_groups[n].add([v.index], k, 'REPLACE')
    return o
def peindre_yeux(o):
    me = o.data; d = me.color_attributes['Color'].data; ns = [m.name for m in me.materials]
    for p in me.polygons:
        if ns[p.material_index][:4] != 'oeil': continue
        for i in p.vertices:
            v = me.vertices[i].co; c, n, r, (fl, fh) = min(YEUX, key=lambda e: (e[0] - v).length); w = (v - c).normalized(); lat = Vector((0, 0, 1)).cross(n).normalized(); x = math.asin(max(-1, min(1, w.dot(lat)))); y = math.asin(max(-1, min(1, w.dot(n.cross(lat)))))
            q = (x / fl) ** 2 + (y / fh) ** 2; e = math.acos(max(-1, min(1, w.dot(n)))); k = .02 if q < 1 else (1 - .75 * lis(.72, 1.0, e)) * (.75 + .35 * lis(1, 2.4, q)); d[i].color = (k, k, k, 1)
def assembler(nom, arm, morceaux, tris_loin, teinte=None, ao=.8, dist=1.2, sol=0):
    """Réunit corps et détails, calcule les ombres douces, fabrique la version légère."""
    for m in morceaux:
        if 'Color' not in m.data.color_attributes: m.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        if m.parent is None: m.parent = arm
    bpy.ops.object.select_all(action='DESELECT')
    for m in morceaux: m.select_set(True)
    o = morceaux[0]; bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); o.name = nom; o.data.name = nom
    for m in list(o.modifiers): o.modifiers.remove(m)
    ombrer(o, ao, sol, dist); peindre_yeux(o)
    if teinte:
        me = o.data; d = me.color_attributes['Color'].data; mt = [''] * len(me.vertices)
        for p in me.polygons:
            for i in p.vertices: mt[i] = me.materials[p.material_index].name
        for v in me.vertices:
            k = teinte(v.co.x, -v.co.y, v.co.z, v.normal, mt[v.index])
            if k: c = d[v.index].color; d[v.index].color = (c[0] * k[0], c[1] * k[1], c[2] * k[2], 1)
    l = o.copy(); l.data = o.data.copy(); l.name = nom + '_l'; bpy.context.collection.objects.link(l); t = sum(len(p.vertices) - 2 for p in l.data.polygons); modif(l, 'DECIMATE', ratio=min(1, tris_loin / t), use_collapse_triangulate=True)
    for x in (o, l): m = x.modifiers.new('os', 'ARMATURE'); m.object = arm; x.parent = arm
    return o
def exporter_os(nom):
    f = os.path.join(SORTIE, nom + '.glb'); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_apply=False, export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT', export_image_format='NONE', export_animations=False, export_skins=True, export_all_influences=False, export_influence_nb=4, export_morph=False, export_rest_position_armature=True)
    M = [o for o in bpy.data.objects if o.type == 'MESH']; print('GROUPE', nom, os.path.getsize(f) // 1024, 'ko', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in M), 'triangles', ' '.join(f"{o.name}:{sum(len(p.vertices) - 2 for p in o.data.polygons)}" for o in M), flush=True)

def quadrupede(j):
    """Squelette commun. j : racine, dos, thorax, cou (3 points), tete (2), queue (4), av et ar (5 points chacun), x (écarts), oreille"""
    OS = [('racine', None, (0, *j['racine']), (0, *j['dos'])), ('dos', 'racine', (0, *j['dos']), (0, *j['thorax'])), ('thorax', 'dos', (0, *j['thorax']), (0, *j['cou'][0])),
          ('cou1', 'thorax', (0, *j['cou'][0]), (0, *j['cou'][1])), ('cou2', 'cou1', (0, *j['cou'][1]), (0, *j['cou'][2])), ('tete', 'cou2', (0, *j['cou'][2]), (0, *j['nez']))]
    q = j['queue']; OS += [(f'queue{i + 1}', f'queue{i}' if i else 'racine', (0, *q[i]), (0, *q[i + 1])) for i in range(len(q) - 1)]
    for s, c in ((-1, 'D'), (1, 'G')):                                                      # le jeu regarde vers +z : sa gauche est +x
        b = j['oreille']; OS.append(('oreille' + c, 'tete', (s * b[0], b[1], b[2]), (s * b[3], b[4], b[5])))
        for nom, par, L, x in (('av', 'thorax', j['av'], j['xav']), ('ar', 'racine', j['ar'], j['xar'])):
            for i in range(4): OS.append((f'{nom}{c}{i + 1}', f'{nom}{c}{i}' if i else par, (s * x, *L[i]), (s * x, *L[i + 1])))
    return OS
def sabots(f, x, L, r, h, mat='sabot'):                                                    # pied fendu : deux onglons
    for u in L:
        for s in (-1, 1):
            for e in (-1, 1): f.prisme([(-r * 1.0, 0), (r * 1.25, 0), (r * .55, h), (-r * .8, h * .85)], r * .92, T(s * x + e * r * .50, -u, 0, 0, 0, -PI / 2 + e * .10), mat, r * .16)

# ----------------------------------------------------------------------------------------------- dromadaire
def dromadaire():
    f = Forme('corps', 1)
    fuseau(f, [(-1.98, 3.20, .06, .08), (-1.85, 3.13, .34, .40), (-1.45, 3.06, .54, .62), (-.9, 3.06, .60, .72), (-.3, 3.00, .69, .86), (.35, 2.92, .75, .95), (.95, 2.84, .69, .95), (1.45, 2.85, .50, .76), (1.8, 2.88, .28, .44), (1.95, 2.9, .08, .12)], n=30)
    fuseau(f, [(-1.25, 3.55, .10, .10), (-.85, 3.82, .34, .44), (-.32, 3.96, .43, .62), (.15, 3.84, .37, .50), (.62, 3.55, .14, .16)], n=22)
    fuseau(f, [(1.20, 3.10, .42, .62), (1.80, 2.80, .33, .50), (2.38, 2.76, .26, .40), (2.86, 3.08, .215, .32), (3.10, 3.60, .19, .265), (3.18, 4.10, .18, .24), (3.24, 4.48, .175, .22), (3.30, 4.66, .10, .12)], n=22)
    fuseau(f, [(3.00, 4.68, .08, .10), (3.14, 4.70, .22, .25), (3.42, 4.66, .235, .275), (3.72, 4.55, .185, .225), (4.02, 4.44, .160, .185), (4.26, 4.36, .165, .175), (4.40, 4.31, .10, .11)], n=20)
    paire(f, [(1.05, 3.20, .24, .46), (1.02, 2.70, .27, .42), (.93, 2.18, .20, .27), (1.02, 1.68, .140, .18), (1.10, 1.28, .165, .175), (1.10, 1.10, .140, .150), (1.08, .75, .090, .105), (1.08, .40, .105, .118), (1.14, .20, .125, .14), (1.20, .10, .14, .18)], .44)
    paire(f, [(-1.38, 3.24, .28, .48), (-1.26, 2.78, .32, .52), (-1.08, 2.28, .25, .35), (-1.25, 1.86, .165, .225), (-1.57, 1.45, .125, .160), (-1.67, 1.24, .132, .150), (-1.61, .82, .088, .102), (-1.55, .42, .100, .112), (-1.49, .20, .12, .13), (-1.43, .10, .13, .17)], .42)
    for u in (1.27, -1.36):
        for s in (-1, 1):
            for e in (-1, 1): f.boule(1, T(s * (.44 if u > 0 else .42) + e * .085, -u, .085, 0, 0, e * .16, (.125, .30, .085)), 'poil', 3)
    fuseau(f, [(-1.86, 3.34, .11, .12), (-2.06, 3.10, .075, .08), (-2.17, 2.70, .058, .06), (-2.21, 2.30, .06, .06), (-2.22, 1.95, .085, .09), (-2.21, 1.62, .02, .02)], n=12)
    o = chair(f, .036, 7600, 9, .5, [((.17, 3.52, 4.74), (.10, .16, .08), (.035, 0, .05)), ((.20, 3.60, 4.62), (.08, .10, .08), (-.035, 0, 0)), ((0, 4.36, 4.41), (.12, .10, .08), (0, .045, .02)), ((.07, 4.34, 4.46), (.045, .06, .04), (.02, .01, .025)), ((0, 4.42, 4.36), (.02, .10, .10), (0, -.06, 0)), ((0, 4.28, 4.17), (.10, .10, .06), (0, .02, -.035)),
        ((.45, 1.10, 1.28), (.14, .10, .13), (0, .035, 0)), ((.42, -1.72, 1.24), (.12, .10, .14), (0, -.04, 0)), ((.62, 1.05, 2.75), (.20, .40, .45), (.06, 0, 0)), ((.66, .52, 2.75), (.18, .16, .50), (-.045, 0, 0)), ((.56, -1.35, 2.75), (.20, .36, .45), (.05, 0, 0)), ((.60, -.80, 2.75), (.20, .16, .40), (-.055, 0, 0)), ((.17, 3.05, 3.55), (.10, .16, .50), (-.012, 0, 0)), ((0, 2.45, 2.42), (.14, .60, .14), (0, 0, -.05))], .010, 5, (1, 1, .55))
    OS = quadrupede(dict(racine=(-1.55, 3.05), dos=(-.75, 3.05), thorax=(.25, 2.95), cou=((1.45, 2.85), (2.60, 2.85), (3.20, 4.55)), nez=(4.40, 4.33), queue=((-1.90, 3.28), (-2.12, 2.85), (-2.21, 2.30), (-2.21, 1.62)), oreille=(.17, 3.10, 4.86, .30, 3.02, 5.08),
        av=((1.05, 2.95), (.93, 2.18), (1.10, 1.22), (1.09, .36), (1.38, .05)), xav=.44, ar=((-1.35, 2.95), (-1.06, 2.25), (-1.66, 1.26), (-1.55, .38), (-1.26, .05)), xar=.42))
    a = squelette('dromadaire', OS); lier(o, a, ('oreilleG', 'oreilleD'))
    b = peau(o)
    def tete(f):
        oeil(f, b, .21, 3.55, 4.735, .068, 'oeil', .3)
        for s in (-1, 1):
            f.tube([V(s * .10, 4.335, 4.44), V(s * .115, 4.29, 4.475), V(s * .085, 4.235, 4.505)], [.012, .022, .008], 6, 'nez', None, 1, True, .5)                                                                         # narines en fente
            f.tube([V(s * .165, 3.66, 4.765), V(s * .222, 3.58, 4.80), V(s * .222, 3.47, 4.785)], [.008, .018, .008], 5, 'sombre', None, 1)                                                                                 # cils
        f.tube([V(-.155, 4.05, 4.33), V(-.12, 4.28, 4.285), V(0, 4.395, 4.27), V(.12, 4.28, 4.285), V(.155, 4.05, 4.33)], [.004, .010, .012, .010, .004], 5, 'nez', None, 1)
    t = piece('t', 'tete', tete)
    e = [piece('e', 'oreille' + c, lambda f, s=s: oreille(f, (s * .165, 3.12, 4.86), (s * .55, -.25, .85), .27, .19, creux=.7, s=s)) for s, c in ((-1, 'D'), (1, 'G'))]
    # licol brodé : muserolle, têtière, frontal, pompons
    def anneau(f, c, n1, n2, r, mat, d=.012, a0=0, a1=TAU, k=22, plat=.45):
        c = V(*c); n1, n2 = V(*n1).normalized(), V(*n2).normalized(); P = []
        for i in range(k + 1):
            a = a0 + (a1 - a0) * i / k; w = n1 * C(a) + n2 * S(a); h = b.ray_cast(c + w * 1.6, -w); P.append((h[0] if h[0] else c + w * .2) + w * d)
        f.tube(P, r, 6, mat, None, .5, True, plat); return P
    def licol(f):
        anneau(f, (0, 3.92, 4.46), (1, 0, 0), (0, .36, 1), .030, 'etoffe'); anneau(f, (0, 3.30, 4.62), (1, 0, 0), (0, .05, 1), .030, 'etoffe')
        for s in (-1, 1):
            P = [h[0] + h[1] * .014 for h in [b.find_nearest(V(s * .30, 3.30 + .62 * i / 6, 4.58 - .10 * i / 6)) for i in range(7)]]; f.tube(P, .026, 6, 'etoffe', None, .5, True, .45); f.boule(.045, T(*P[-1]), 'or', 1)
            for i in range(3): p = P[2] + Vector((s * .03, .05 * i - .02, -.05 - .055 * i)); f.boule(.052, T(*p), ('etoffe', 'etoffe2', 'etoffe')[i], 1); f.tour([(.036, 0), (.050, -.05), (.040, -.13), (0, -.135)], T(p.x, p.y, p.z - .02), ('etoffe2', 'etoffe', 'etoffe2')[i], 7)
    l = Forme('l', 5); licol(l); l = suivre(l.objet(ech=1, ao=0, angle=60), o)
    def teinte(x, u, z, n, m):
        if m != 'poil': return None
        q = 1 - .10 * lis(3.1, 1.6, z) - .30 * lis(.55, .10, z); q *= 1 - .22 * lis(3.95, 4.55, z) * (u < 1) - .16 * lis(-.2, -1, n.z) + .02 * frac(Vector((x, u, z)) * 3, 3); mu = lis(4.05, 4.35, u) * .30; cr = lis(-2.02, -2.10, u) * lis(2.5, 2.1, z) * .62; go = lis(3.2, 2.4, z) * lis(1.6, 2.2, u) * .20
        k = q * (1 - mu) * (1 - cr) * (1 - go); return (k, k * (1 - .04 * (1 - q)), k * (1 - .10 * (1 - q) - .05 * go))
    assembler('dromadaire', a, [o, t, l] + e, 1500, teinte)
    # chargement : tapis drapé sur la bosse, bât, ballots, jarres, coffre
    g = Forme('dromadaire_charge', 4); G = []; nx, nu = 26, 16
    for i in range(nx + 1):
        L = []; ph = (i / nx - .5) * 2 * 1.92
        for j in range(nu + 1):
            u = -1.12 + 1.75 * j / nu; w = V(S(ph), 0, C(ph)); c = V(0, u, 3.15); h = b.ray_cast(c + w * 3, -w); p = (h[0] if h[0] else c + w * .8); p = p + w * (.045 + .012 * S(j * 1.3 + i * .4)); p.z -= max(0, abs(ph) - 1.55) * .55; L.append(g.bm.verts.new(p))
        G.append(L)
    for i in range(nx):
        for j in range(nu):
            q = g.bm.faces.new((G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j])); bord = i in (0, nx - 1) or j in (0, nu - 1); g._fin([q], 'or' if (i in (1, nx - 2) or j in (1, nu - 2)) and not bord else 'etoffe2' if bord else 'etoffe', 1)
            for lo, (a_, b_) in zip(q.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): lo[g.uv].uv = (b_ / nu * 1.6, a_ / nx * 3)
    for i in (0, nx):                                                                       # franges
        for j in range(nu * 2 + 1):
            p = (G[i][j // 2].co + G[i][min(nu, (j + 1) // 2)].co) / 2; g.tube([p, p + Vector((0, 0, -.09)), p + Vector((.0, 0, -.17))], [.014, .020, .004], 4, 'etoffe2', None, 1)
    for u in (-.92, .42):                                                                   # arçons de bois
        g.tube([V(-.62, u, 3.55), V(-.42, u, 4.12), V(-.10, u, 4.62), V(.10, u, 4.62), V(.42, u, 4.12), V(.62, u, 3.55)], .055, 8, 'bois_sombre', None, 1); g.tour([(.07, -.05), (.09, 0), (.07, .05)], T(0, -u, 4.64, PI / 2), 'or', 10)
    for s in (-1, 1):
        g.tube([V(s * .60, -1.10, 3.62), V(s * .60, .62, 3.62)], .045, 7, 'bois_sombre', None, 1); g.tube([V(s * .30, -1.05, 4.32), V(s * .30, .55, 4.32)], .04, 7, 'bois_sombre', None, 1)
        J = T(s * 1.02, .52, 3.02); g.tour([(0, -.62), (.16, -.60), (.33, -.36), (.38, -.05), (.32, .22), (.17, .40), (.13, .50), (.19, .58), (.17, .60), (.10, .52)], J, 'terre_peinte', 18); g.tour([(.385, -.02), (.392, .02), (.385, .06)], J, 'or', 18)
        for k in range(6): a_ = TAU * k / 6; g.tube([J @ Vector((C(a_) * .345, S(a_) * .345, .24)), J @ Vector((C(a_ + .3) * .40, S(a_ + .3) * .40, -.05)), J @ Vector((C(a_ + .6) * .33, S(a_ + .6) * .33, -.40)), J @ Vector((0, 0, -.65))], .014, 4, 'corde', None, 1)
        g.tour([(.335, .20), (.355, .24), (.335, .28)], J, 'corde', 14); g.tube([J @ Vector((0, 0, .5)), V(s * .75, -.52, 3.68)], .02, 5, 'corde', None, 1)
        R = T(s * .92, -.18, 3.25, PI / 2); g.tour([(0, -.55), (.23, -.55), (.25, -.50), (.25, .50), (.23, .55), (0, .55)], R, ('etoffe2', 'toile')[s > 0], 14)
        for z in (-.32, .32): g.tour([(.255, z - .03), (.27, z), (.255, z + .03)], R, 'corde', 14)
    B = T(0, .30, 4.72); g.boite(.86, .62, .46, B, 'bois', .03, 1)
    for x in (-.30, .30): g.boite(.07, .65, .49, B @ T(x), 'bronze', .012)
    g.tour([(0, -.62), (.20, -.62), (.22, -.55), (.22, .55), (.20, .62), (0, .62)], T(0, .92, 4.60, 0, PI / 2), 'etoffe', 14)
    for x in (-.35, .35): g.tour([(.225, x - .03), (.24, x), (.225, x + .03)], T(0, .92, 4.60, 0, PI / 2), 'or', 14)
    g.objet(ech=1.4, ao=.8, angle=45)

# ----------------------------------------------------------------------------------------------- chèvre, mouton
AVC = [(.5, 1.37, .11, .20), (.5, 1.12, .10, .155), (.445, .89, .075, .092), (.50, .63, .050, .058), (.525, .51, .058, .062), (.515, .35, .036, .041), (.515, .19, .046, .050), (.54, .10, .048, .054)]
ARC = [(-.57, 1.38, .13, .22), (-.55, 1.13, .15, .23), (-.46, .89, .10, .135), (-.56, .71, .060, .078), (-.70, .55, .048, .056), (-.715, .47, .050, .055), (-.685, .31, .036, .041), (-.665, .18, .045, .048), (-.64, .10, .048, .054)]
SQC = dict(racine=(-.62, 1.30), dos=(-.25, 1.28), thorax=(.15, 1.28), cou=((.58, 1.40), (.82, 1.62), (.99, 1.95)), nez=(1.52, 1.78), queue=((-.84, 1.42), (-.95, 1.55), (-1.04, 1.50)), oreille=(.10, .95, 2.05, .36, .90, 2.0),
           av=((.50, 1.28), (.445, .89), (.525, .50), (.515, .19), (.60, .03)), xav=.19, ar=((-.56, 1.26), (-.45, .88), (-.71, .49), (-.665, .18), (-.58, .03)), xar=.19)
def chevre():
    f = Forme('corps', 1)
    fuseau(f, [(-.88, 1.36, .04, .05), (-.78, 1.33, .18, .21), (-.5, 1.28, .26, .33), (0, 1.20, .33, .40), (.4, 1.23, .30, .385), (.68, 1.31, .21, .30), (.84, 1.38, .08, .12)], n=24)
    fuseau(f, [(.52, 1.38, .18, .29), (.76, 1.57, .145, .215), (.92, 1.79, .12, .168), (.99, 1.97, .10, .125)]); fuseau(f, [(.86, 2.03, .04, .05), (.95, 2.04, .11, .135), (1.09, 2.01, .115, .148), (1.26, 1.92, .085, .115), (1.42, 1.83, .066, .088), (1.51, 1.775, .040, .048)], n=16)
    paire(f, AVC, .19, n=14); paire(f, ARC, .19, n=14); fuseau(f, [(-.80, 1.42, .055, .055), (-.93, 1.54, .055, .05), (-1.03, 1.53, .045, .04), (-1.09, 1.46, .01, .01)], n=10)
    o = chair(f, .018, 5200, 11, .5, [((.09, 1.13, 2.06), (.05, .07, .035), (.018, 0, .022)), ((.10, 1.18, 1.98), (.04, .06, .04), (-.012, 0, 0)), ((0, 1.50, 1.80), (.05, .04, .04), (0, .012, .006)), ((.27, .50, 1.18), (.08, .16, .20), (.03, 0, 0)), ((.29, .22, 1.18), (.08, .07, .2), (-.025, 0, 0)), ((.24, -.32, 1.15), (.08, .08, .2), (-.03, 0, 0)), ((0, .30, .86), (.16, .3, .08), (0, 0, .015))], .016, 5, (1, 1, .35))
    a = squelette('chevre', quadrupede(SQC)); lier(o, a, ('oreilleG', 'oreilleD'))
    b = peau(o)
    def tete(f):
        oeil(f, b, .11, 1.14, 2.045, .040, 'oeil_j', .15, (.75, .27))                        # pupille en fente couchée
        for s in (-1, 1):
            P = [V(s * .055, .985, 2.13), V(s * .085, .955, 2.30), V(s * .135, .84, 2.46), V(s * .19, .66, 2.52), V(s * .235, .50, 2.47), V(s * .25, .40, 2.36)]; R = catmull([tuple(p) for p in P], 5); f.tube(R, [(.050 * (1 - i / 27) + .006) * (1 + .10 * (i % 2)) for i in range(len(R))], 9, 'corne', None, .4)
            f.tube([V(s * .030, 1.505, 1.80), V(s * .042, 1.480, 1.822), V(s * .035, 1.45, 1.835)], [.006, .010, .004], 5, 'nez', None, 1)
        f.tube([V(-.058, 1.38, 1.775), V(-.035, 1.48, 1.745), V(0, 1.515, 1.742), V(.035, 1.48, 1.745), V(.058, 1.38, 1.775)], [.002, .005, .006, .005, .002], 5, 'nez', None, 1)
        for i in range(9): x = (i % 3 - 1) * .022; u = 1.30 + .025 * (i // 3); f.tube([V(x, u, 1.80), V(x * 1.5, u + .01, 1.66), V(x * .9, u + .0, 1.47 + .03 * (i % 2))], [.020, .017, .002], 5, 'poil2', None, 1)
    t = piece('t', 'tete', tete); e = [piece('e', 'oreille' + c, lambda f, s=s: oreille(f, (s * .095, .965, 2.07), (s * 1, -.10, -.22), .30, .135, creux=.6, s=s)) for s, c in ((-1, 'D'), (1, 'G'))]
    p = [piece('p', f'{n}{c}4', lambda f, s=s, u=u: [f.prisme([(-.050, 0), (.062, 0), (.028, .085), (-.040, .075)], .046, T(s * .19 + k * .026, -u, 0, 0, 0, -PI / 2 + k * .10), 'sabot', .008) for k in (-1, 1)]) for s, c in ((-1, 'D'), (1, 'G')) for n, u in (('av', .55), ('ar', -.63))]
    def teinte(x, u, z, n, m):
        if m == 'corne': return (1 - .3 * lis(2.35, 2.15, z),) * 3
        if m != 'poil': return None
        t_ = frac(Vector((x * 1.2 + 3, u * 1.2, z * 1.2)) * 1.4, 2); k = 1 - .42 * lis(.02, .16, t_); k *= 1 - .45 * lis(.42, .18, z) - .10 * lis(-.2, -1, n.z); k *= 1 - .40 * lis(.03, .0, abs(x)) * lis(1.3, 1.5, z) * (u < .6); k *= 1 - .35 * lis(1.40, 1.50, u); return (k, k * .97, k * .93)
    assembler('chevre', a, [o, t] + e + p, 900, teinte, .8, .6)
def mouton():
    f = Forme('laine', 1)
    fuseau(f, [(-.98, 1.32, .06, .06), (-.84, 1.31, .27, .30), (-.5, 1.27, .39, .44), (0, 1.22, .45, .50), (.4, 1.24, .42, .48), (.70, 1.36, .30, .37), (.88, 1.52, .20, .26), (.99, 1.70, .10, .12)], n=26)
    paire(f, [(.5, 1.25, .16, .23), (.48, .95, .12, .15), (.46, .80, .07, .09)], .22, n=14); paire(f, [(-.56, 1.25, .19, .26), (-.52, .98, .15, .20), (-.48, .82, .08, .10)], .22, n=14); f.boule(1, T(0, -.99, 2.06, 0, 0, 0, (.115, .10, .09)), 'poil', 3); fuseau(f, [(-.88, 1.40, .09, .09), (-1.02, 1.25, .085, .085), (-1.06, 1.05, .05, .05)], n=10)
    o = chair(f, .020, 9000, 3, .5); me = o.data; n = [v.normal.copy() for v in me.vertices]                                                                                                                                              # boucles serrées
    for v, k in zip(me.vertices, n): d = noise.voronoi(v.co * 9.5, distance_metric='DISTANCE')[0]; v.co += k * (.050 * (1 - min(1, d[0] / .55)) - .012 + .010 * frac(v.co * 14, 2))
    me.update(); me.materials.clear(); me.materials.append(matiere('laine')); o.name = 'laine'
    f = Forme('corps', 2); fuseau(f, [(.70, 1.50, .12, .15), (.85, 1.72, .115, .15), (.95, 1.94, .10, .12)], mat='poil2'); fuseau(f, [(.86, 2.00, .04, .05), (.95, 2.01, .11, .13), (1.08, 1.97, .112, .142), (1.24, 1.88, .088, .115), (1.39, 1.79, .070, .088), (1.47, 1.74, .042, .048)], n=16, mat='poil2'); paire(f, AVC, .19, n=14, mat='poil2'); paire(f, ARC, .19, n=14, mat='poil2')
    c = chair(f, .018, 2600, 6, .5, [((.09, 1.10, 2.02), (.05, .07, .035), (.016, 0, .018)), ((0, 1.46, 1.765), (.05, .04, .04), (0, .010, .005))]); c.data.materials.clear(); c.data.materials.append(matiere('poil2'))
    a = squelette('mouton', quadrupede(SQC)); lier(o, a, ('oreilleG', 'oreilleD')); lier(c, a, ('oreilleG', 'oreilleD'))
    b = peau(c)
    def tete(f):
        oeil(f, b, .11, 1.11, 2.005, .036, 'oeil_j', .15, (.75, .27))
        for s in (-1, 1): f.tube([V(s * .030, 1.465, 1.765), V(s * .042, 1.440, 1.785), V(s * .035, 1.41, 1.80)], [.006, .010, .004], 5, 'nez', None, 1)
        f.tube([V(-.058, 1.35, 1.735), V(-.035, 1.44, 1.71), V(0, 1.475, 1.705), V(.035, 1.44, 1.71), V(.058, 1.35, 1.735)], [.002, .005, .006, .005, .002], 5, 'nez', None, 1)
    t = piece('t', 'tete', tete); e = [piece('e', 'oreille' + k, lambda f, s=s: oreille(f, (s * .095, .985, 2.03), (s * 1, -.05, -.38), .25, .12, 'poil2', creux=.6, s=s)) for s, k in ((-1, 'D'), (1, 'G'))]
    p = [piece('p', f'{n_}{k}4', lambda f, s=s, u=u: [f.prisme([(-.050, 0), (.062, 0), (.028, .085), (-.040, .075)], .046, T(s * .19 + q * .026, -u, 0, 0, 0, -PI / 2 + q * .10), 'sabot', .008) for q in (-1, 1)]) for s, k in ((-1, 'D'), (1, 'G')) for n_, u in (('av', .55), ('ar', -.63))]
    assembler('mouton', a, [o, c, t] + e + p, 1100, lambda x, u, z, n, m: (1 - .22 * lis(1.0, .75, z),) * 3 if m == 'laine' else None, 1, .35)

# ----------------------------------------------------------------------------------------------- chien du pharaon, chat du Nil
def pattes(f, L, r, mat='poil'):
    for (x, u) in L:
        for s in (-1, 1):
            f.boule(1, T(s * x, -u, r * .85, 0, 0, 0, (r, r * 1.35, r * .80)), mat, 2)
            for k in range(4): f.boule(1, T(s * x + (k - 1.5) * r * .46, -(u + r * (1.12 - .16 * abs(k - 1.5))), r * .55, 0, 0, 0, (r * .30, r * .52, r * .50)), mat, 2)
def chien():
    f = Forme('corps', 1)
    fuseau(f, [(-.74, 1.10, .03, .04), (-.65, 1.06, .135, .165), (-.35, 1.06, .150, .185), (-.05, 1.01, .185, .25), (.25, .96, .200, .32), (.48, .99, .160, .28), (.63, 1.06, .07, .11)], n=22)
    fuseau(f, [(.38, 1.10, .125, .185), (.54, 1.25, .092, .128), (.67, 1.43, .076, .096), (.76, 1.56, .070, .080)]); fuseau(f, [(.68, 1.65, .035, .045), (.76, 1.645, .098, .108), (.88, 1.62, .106, .112), (1.00, 1.565, .080, .090), (1.12, 1.53, .066, .072), (1.23, 1.512, .055, .058), (1.285, 1.507, .024, .026)], n=18)
    paire(f, [(.38, 1.12, .085, .15), (.34, .89, .075, .112), (.28, .73, .055, .070), (.33, .51, .040, .047), (.35, .31, .037, .041), (.355, .17, .033, .037), (.365, .09, .036, .042)], .125, n=14); paire(f, [(-.50, 1.10, .095, .17), (-.46, .89, .10, .165), (-.36, .69, .070, .092), (-.47, .51, .044, .055), (-.615, .355, .038, .044), (-.605, .21, .033, .037), (-.585, .09, .036, .042)], .125, n=14)
    pattes(f, [(.125, .395), (.125, -.545)], .054); fuseau(f, [(-.68, 1.13, .050, .055), (-.86, 1.03, .042, .042), (-1.05, .98, .034, .034), (-1.22, 1.07, .026, .026), (-1.31, 1.22, .010, .010)], n=10)
    o = chair(f, .0135, 5200, 5, .5, [((.07, .95, 1.675), (.04, .05, .028), (.012, 0, .014)), ((.085, 1.03, 1.60), (.030, .05, .030), (-.012, 0, 0)), ((0, 1.28, 1.525), (.03, .03, .025), (0, .010, .008)), ((0, 1.02, 1.655), (.05, .05, .03), (0, 0, -.014)), ((.17, .30, .98), (.05, .12, .16), (.022, 0, 0)), ((.15, .08, .98), (.05, .06, .16), (-.014, 0, 0)), ((.13, -.42, .92), (.05, .12, .14), (.016, 0, 0)), ((0, .20, .66), (.08, .3, .05), (0, 0, -.012))])
    a = squelette('chien', quadrupede(dict(racine=(-.52, 1.08), dos=(-.22, 1.08), thorax=(.10, 1.05), cou=((.46, 1.13), (.63, 1.34), (.77, 1.56)), nez=(1.29, 1.51), queue=((-.68, 1.12), (-.88, 1.02), (-1.08, .99), (-1.31, 1.22)), oreille=(.062, .80, 1.71, .13, .77, 2.03),
        av=((.37, 1.03), (.28, .74), (.35, .32), (.36, .13), (.47, .02)), xav=.125, ar=((-.48, 1.0), (-.35, .69), (-.62, .36), (-.60, .13), (-.47, .02)), xar=.125))); lier(o, a, ('oreilleG', 'oreilleD'))
    b = peau(o)
    def tete(f):
        oeil(f, b, .085, .985, 1.632, .026, 'oeil_a', .35, (.46, .46), .58, 'bord', 1.35)
        q = b.ray_cast(V(0, 1.8, 1.522), Vector((0, 1, 0)))[0]; f.boule(1, T(0, q.y + .006, 1.524, 0, 0, 0, (.028, .017, .020)), 'nez', 2); f.tube(colle(b, [(-.074, 1.05, 1.50), (-.064, 1.13, 1.485), (-.050, 1.23, 1.478), (0, 1.29, 1.474), (.050, 1.23, 1.478), (.064, 1.13, 1.485), (.074, 1.05, 1.50)]), [.002, .003, .004, .004, .004, .003, .002], 5, 'nez', None, 1)
    t = piece('t', 'tete', tete); e = [piece('e', 'oreille' + c, lambda f, s=s: oreille(f, (s * .064, .795, 1.705), (s * .30, -.10, 1), .34, .175, creux=.75, courbe=-.04, s=s)) for s, c in ((-1, 'D'), (1, 'G'))]
    f = Forme('c', 4); ax = ((0, .13, .18)); n2 = (0, .81, -.585)
    for k, (dd, r, ma, ep) in enumerate(((-.030, .011, 'or', .014), (-.015, .016, 'etoffe', .006), (.004, .016, 'etoffe', .006), (.022, .011, 'or', .014))): f.tube(collier(b, (0, .635 + dd * .585, 1.385 + dd * .81), (1, 0, 0), n2, r, ma, d=ep), r, 6, ma, None, .5)
    f.tour([(0, -.008), (.036, -.007), (.036, .007), (0, .008)], T(0, -.765, 1.265, PI / 2 - .5), 'or', 14); c = suivre(f.objet(ech=.5, ao=0, angle=50), o)
    def teinte(x, u, z, n, m):
        if m != 'poil': return None
        k = 1 - .30 * lis(.9, 1.35, z) * lis(.1, 1, n.z) - .25 * lis(1.10, 1.30, u); cl = 1 + .28 * lis(-.1, -.9, n.z) * (z > .5) + .22 * lis(.16, .06, z); return (min(1, k * cl), min(1, k * cl * .98), min(1, k * cl * .95))
    assembler('chien', a, [o, t, c] + e, 900, teinte, .8, .5)
def chat():
    f = Forme('corps', 1)
    fuseau(f, [(-.37, .49, .02, .025), (-.32, .47, .080, .098), (-.15, .455, .092, .118), (.05, .44, .098, .130), (.2, .45, .084, .118), (.30, .49, .04, .06)], n=20); fuseau(f, [(.17, .50, .070, .090), (.245, .565, .053, .066), (.30, .64, .046, .052)], n=14)
    fuseau(f, [(.268, .705, .03, .035), (.30, .708, .070, .068), (.36, .700, .080, .074), (.412, .686, .066, .058), (.442, .672, .048, .040), (.460, .666, .030, .026)], n=18)
    for s in (-1, 1): f.boule(1, T(s * .017, -.452, .658, 0, 0, 0, (.022, .020, .018)), 'poil', 2)
    paire(f, [(.17, .51, .046, .070), (.155, .385, .040, .055), (.12, .305, .031, .038), (.150, .19, .024, .027), (.155, .09, .022, .025), (.165, .04, .024, .028)], .065, n=12); paire(f, [(-.24, .48, .055, .090), (-.22, .38, .055, .088), (-.155, .285, .040, .052), (-.215, .21, .027, .034), (-.300, .14, .022, .026), (-.288, .08, .022, .024), (-.27, .03, .024, .028)], .068, n=12)
    pattes(f, [(.065, .178), (.068, -.252)], .029); fuseau(f, [(-.34, .515, .030, .030), (-.48, .50, .027, .027), (-.62, .55, .025, .025), (-.71, .68, .023, .023), (-.735, .84, .018, .018), (-.735, .87, .004, .004)], n=10)
    o = chair(f, .0082, 4200, 5, .5, [((.040, .425, .705), (.022, .025, .016), (0, -.007, .003)), ((.020, .468, .658), (.016, .018, .013), (.005, .008, 0)), ((0, .445, .69), (.012, .04, .014), (0, 0, .004)), ((.060, .36, .672), (.02, .03, .02), (.007, 0, -.002))])
    a = squelette('chat', quadrupede(dict(racine=(-.25, .47), dos=(-.10, .48), thorax=(.05, .47), cou=((.20, .52), (.26, .60), (.31, .665)), nez=(.476, .665), queue=((-.34, .515), (-.50, .50), (-.66, .59), (-.735, .87)), oreille=(.046, .325, .755, .065, .315, .85),
        av=((.165, .47), (.12, .31), (.155, .13), (.16, .06), (.22, .01)), xav=.065, ar=((-.23, .45), (-.15, .28), (-.302, .145), (-.285, .06), (-.21, .01)), xar=.068))); lier(o, a, ('oreilleG', 'oreilleD'))
    b = peau(o)
    def tete(f):
        oeil(f, b, .040, .428, .705, .0195, 'oeil_v', .45, (.27, .85), .62, 'sombre', 1.25); q = b.ray_cast(V(0, .8, .676), Vector((0, 1, 0)))[0]; f.prisme([(-.010, .006), (.010, .006), (0, -.007)], .008, T(0, q.y - .001, .676), 'nez', .002)
        f.tube(colle(b, [(0, .478, .663), (0, .474, .654), (.012, .466, .647), (.026, .452, .650)], .0005), [.0012, .0015, .0015, .0008], 4, 'nez', None, 1); f.tube(colle(b, [(0, .474, .654), (-.012, .466, .647), (-.026, .452, .650)], .0005), [.0015, .0015, .0008], 4, 'nez', None, 1)
        for s in (-1, 1):
            f.tube(colle(b, [(s * .056, .412, .702), (s * .066, .39, .706), (s * .073, .365, .712)], .001), [.0028, .0024, .0006], 4, 'sombre', None, 1)
            for k in range(3): f.tube([V(s * .022, .462, .658 + .004 * k), V(s * .066, .466, .660 + .010 * (k - 1)), V(s * .108, .452, .654 + .019 * (k - 1))], [.0010, .0008, .0003], 3, 'laine', None, 1)
    t = piece('t', 'tete', tete); e = [piece('e', 'oreille' + c, lambda f, s=s: oreille(f, (s * .050, .335, .748), (s * .34, -.02, 1), .108, .096, creux=.6, s=s)) for s, c in ((-1, 'D'), (1, 'G'))]
    f = Forme('c', 4)
    for dd in (-.007, .007): f.tube(collier(b, (0, .255 + dd * .6, .590 + dd * .8), (1, 0, 0), (0, .80, -.60), .006, 'or', d=.012), .0062, 6, 'or', None, 1)
    f.boule(.013, T(0, -.322, .530), 'or', 2); c = suivre(f.objet(ech=.5, ao=0, angle=50), o)
    def teinte(x, u, z, n, m):
        if m != 'poil': return None
        d = noise.voronoi(Vector((x * 13, u * 11, z * 13)))[0][0]; ta = lis(.42, .22, d) * (z > .10) * lis(-.5, .1, n.z + .4 * abs(n.x)); ba = lis(.2, .7, S((u if abs(u) < .32 else z + u) * 62)) * ((u < -.36) or z < .28) * .5
        ra = lis(.012, .004, abs(x)) * (n.z > .5) * .5; k = 1 - .62 * max(ta * (abs(u) < .34), ba, ra); return (k, k * .97, k * .92)
    assembler('chat', a, [o, t, c] + e, 700, teinte, .7, .25)

# ----------------------------------------------------------------------------------------------- rapaces et ibis
def plume(f, base, d, h, long, larg, mat, n=4, courbe=.06):
    """Plume : lame effilée à bout arrondi, légèrement creusée."""
    base, d, h = V(*base), V(*d).normalized(), V(*h).normalized(); c = d.cross(h).normalized(); G = []
    for i in range(n + 1): t = i / n; w = larg * (.62 + .9 * t - 1.35 * t ** 3) * .5 if i < n else larg * .10; p = base + d * long * t + h * (courbe * long * (t - t * t)); G.append([f.bm.verts.new(p - c * w - h * w * .22), f.bm.verts.new(p), f.bm.verts.new(p + c * w - h * w * .22)])
    fs = []
    for i in range(n):
        for j in range(2):
            q = f.bm.faces.new((G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j])); fs.append(q)
            for l, (a, b) in zip(q.loops, ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))): l[f.uv].uv = (a / 2, b / n)
    f._fin(fs, mat, 1)
def oiseau(nom, corps, os_, aile, tete, teinte, tris, pattes_=None):
    f = Forme('corps', 1); corps(f); o = chair(f, .022, tris, 5, .5); a = squelette(nom, os_); lier(o, a, [b[0] for b in os_ if b[0][:4] in ('aile', 'plum') or b[0].startswith('patte')]); b = peau(o); M = [o, piece('t', 'tete', lambda f: tete(f, b))]
    if pattes_: M += pattes_()
    M += aile(); assembler(nom, a, M, 260, teinte, .5, .5, None)
def ailes(env, corde, y0, k=1, noir=.75):
    """Trois rangs de plumes par aile : le bras, l'avant-bras et la main suivent chacun leur os."""
    R = []
    for s, c in ((-1, 'D'), (1, 'G')):
        X = lambda t: s * (.12 + env * t)
        for os_, t0, t1, n in (('aile1', 0, .28, 5), ('aile2', .28, .62, 8), ('aile3', .62, 1.0, 9)):
            def fn(f, s=s, t0=t0, t1=t1, n=n, os_=os_):
                for i in range(n):
                    t = t0 + (t1 - t0) * (i + .5) / n; main = os_ == 'aile3'; q = (i + .5) / n; an = (.10 + 1.18 * q ** 1.25) if main else .06 * t; L = corde * (.78 + .30 * t) if not main else corde * (1.12 + .55 * S(q * PI * .72))
                    plume(f, (X(t) * (1 - .22 * q * main), y0 + .20 - .10 * main * q, 0), (s * S(an), -C(an), -.02), (0, 0, 1), L, corde * (.33 if not main else .25 - .05 * q), 'plume', 5)
                    plume(f, (X(t) * (1 - .20 * q * main), y0 + .23 - .10 * main * q, .016), (s * S(an), -C(an), -.03), (0, 0, 1), L * .52, corde * .30, 'plume2', 3); plume(f, (X(t) * (1 - .20 * q * main), y0 + .25 - .10 * main * q, .030), (s * S(an), -C(an), -.04), (0, 0, 1), L * .30, corde * .30, 'plume3', 3)
                u = lambda t: y0 + .22; f.tube([V(X(t0) * .98, u(t0), .0), V(X((t0 + t1) / 2), u(0) + .015, .012), V(X(t1) * (1 - .2 * (os_ == 'aile3')), u(0) - .08 * (os_ == 'aile3'), .0)], [.060 * k * (1 - .6 * t0), .052 * k * (1 - .5 * t0), .040 * k * (1 - .75 * t1)], 8, 'plume3', None, 1, True, .7)
            R.append(piece('a', os_ + c, fn, angle=80))
    def queue(f):
        for i in range(9): an = (i - 4) * .105; plume(f, (S(an) * .10, y0 - .62, .02 + .004 * abs(i - 4)), (S(an), -C(an), -.03), (0, 0, 1), corde * 1.05, corde * .20, 'plume', 4)
        for i in range(6): an = (i - 2.5) * .12; plume(f, (S(an) * .08, y0 - .55, .035), (S(an), -C(an), -.05), (0, 0, 1), corde * .55, corde * .20, 'plume2', 3)
    R.append(piece('q', 'queue', queue, angle=80)); return R
def osailes(env, y0, nez, h=0):
    L = [('racine', None, (0, -.35, h), (0, .1, h)), ('thorax', 'racine', (0, .1, h), (0, y0 + .45, h)), ('tete', 'thorax', nez[0], nez[1]), ('queue', 'racine', (0, y0 - .55, h), (0, y0 - 1.2, h))]
    for s, c in ((-1, 'D'), (1, 'G')): X = [s * (.12 + env * t) for t in (0, .28, .62, 1)]; L += [(f'aile{i + 1}{c}', f'aile{i}{c}' if i else 'thorax', (X[i], y0 + .2, h), (X[i + 1], y0 + .2, h)) for i in range(3)]
    return L
def aigle():
    def corps(f): fuseau(f, [(-.95, .02, .03, .02), (-.72, .02, .13, .085), (-.40, .0, .20, .17), (0, -.03, .235, .22), (.35, .0, .20, .19), (.60, .07, .135, .135), (.76, .11, .115, .115), (.92, .12, .105, .10), (1.02, .11, .05, .05)], n=20)
    def tete(f, b):
        f.tube([V(0, .97, .125), V(0, 1.08, .120), V(0, 1.16, .075), V(0, 1.175, .015)], [.052, .042, .024, .003], 8, 'bec', None, 1); oeil(f, b, .10, .925, .145, .022, 'oeil_j', .5, (.5, .5), .5)
        for s in (-1, 1): f.tube([V(s * .060, 1.0, .172), V(s * .098, .92, .182), V(s * .092, .83, .172)], [.004, .013, .004], 5, 'plume3', None, 1)
    def t(x, u, z, n, m): return {'plume': (1 - .55 * lis(.35, -.55, u),) * 3, 'poil': (1 - .25 * lis(-.2, -.9, n.z),) * 3}.get(m)
    oiseau('aigle', corps, osailes(2.65, .10, ((0, .62, .08), (0, 1.05, .12))), lambda: ailes(2.65, .86, .10), tete, t, 900)
def ibis():
    H = 1.18
    def corps(f):
        fuseau(f, [(-.62, H + .10, .02, .02), (-.45, H + .09, .10, .08), (-.15, H + .04, .165, .155), (.15, H, .175, .185), (.38, H + .05, .12, .14), (.50, H + .14, .05, .06)], n=18)
        fuseau(f, [(.34, H + .06, .085, .11), (.52, H + .16, .058, .066), (.60, H + .34, .046, .050), (.56, H + .54, .042, .046), (.60, H + .70, .046, .050), (.68, H + .78, .058, .062), (.76, H + .78, .052, .050), (.82, H + .765, .02, .02)], n=12)
    def tete(f, b):
        f.tube([V(0, .79, H + .785), V(0, .93, H + .755), V(0, 1.07, H + .665), V(0, 1.16, H + .53), V(0, 1.19, H + .42)], [.032, .024, .019, .014, .004], 8, 'sombre', None, 1); oeil(f, b, .055, .73, H + .80, .013, 'oeil_a', .3, (.5, .5), .5, 'sombre')
    def jambes():
        R = []
        for s, c in ((-1, 'D'), (1, 'G')):
            def fn(f, s=s):
                f.tube([V(s * .075, 0, H - .08), V(s * .075, .04, H - .32), V(s * .075, .02, H - .52)], [.052, .034, .020], 8, 'poil', None, 1)
            def fb(f, s=s):
                f.tube([V(s * .075, .02, H - .50), V(s * .075, -.02, H - .60), V(s * .075, .0, .30), V(s * .075, .01, .03)], [.018, .022, .014, .016], 7, 'sombre', None, 1)
                for a_ in (-.45, 0, .45, PI): L = .20 if a_ < 1 else .10; f.tube([V(s * .075, .01, .022), V(s * .075 + S(a_) * L * .5, .01 + C(a_) * L * .5, .020), V(s * .075 + S(a_) * L, .01 + C(a_) * L, .008)], [.014, .010, .003], 5, 'sombre', None, 1)
            R += [piece('j', 'patte1' + c, fn), piece('k', 'patte2' + c, fb)]
        return R
    def ail():                                                                               # ailes repliées le long du corps
        R = []
        for s, c in ((-1, 'D'), (1, 'G')):
            def fn(f, s=s):
                for i in range(8): t = i / 7; plume(f, (s * (.150 - .012 * i), .30 - .10 * i, H + .12 - .012 * i), (s * -.10, -1, .10 - .05 * t), (s * 1, 0, .55), .58 - .02 * i, .14, 'poil' if i < 6 else 'sombre', 4)
                for i in range(6): plume(f, (s * (.158 - .010 * i), .34 - .07 * i, H + .15 - .02 * i), (s * -.06, -1, -.02), (s * 1, 0, .4), .30, .12, 'poil', 3)
            R.append(piece('a', 'aile1' + c, fn, angle=80))
        def q(f):
            for i in range(9): an = (i - 4) * .16; plume(f, (S(an) * .06, -.40, H + .13), (S(an) * .8, -1, -.32), (0, .3, 1), .34, .12, 'sombre', 4)
        R.append(piece('q', 'queue', q, angle=80)); return R
    OS = [('racine', None, (0, -.30, H + .06), (0, .05, H + .05)), ('thorax', 'racine', (0, .05, H + .05), (0, .40, H + .06)), ('cou1', 'thorax', (0, .42, H + .10), (0, .60, H + .34)), ('cou2', 'cou1', (0, .60, H + .34), (0, .60, H + .70)), ('tete', 'cou2', (0, .60, H + .70), (0, .82, H + .77)), ('queue', 'racine', (0, -.40, H + .10), (0, -.75, H))]
    for s, c in ((-1, 'D'), (1, 'G')): OS += [('aile1' + c, 'thorax', (s * .14, .25, H + .12), (s * .10, -.35, H + .10)), ('patte1' + c, 'racine', (s * .075, 0, H - .06), (s * .075, .0, H - .54)), ('patte2' + c, 'patte1' + c, (s * .075, 0, H - .54), (s * .075, .01, .02))]
    def t(x, u, z, n, m):
        if m != 'poil': return None
        if z > H + .22: return (.10, .10, .12)
        return (1 - .10 * lis(-.2, -.9, n.z),) * 3
    oiseau('ibis', corps, OS, ail, tete, t, 1100, jambes)
def betes1(): dromadaire()
def betes2(): chevre(); mouton()
def betes3(): chien(); chat()
def oiseaux(): aigle(); ibis()
if __name__ == '__main__':
    for g in GROUPES: vider(); YEUX.clear(); globals()[g](); exporter_os(g)
