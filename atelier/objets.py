"""Objets qui se cassent : éclats de jarres, planches de caisse, douves de tonneau, fruits.
   blender -b -P objets.py -- <sortie> casse
   Chaque morceau est un objet « ecl_<nom>__<numéro> » dans le repère de l'objet entier : le jeu les anime un par un."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from outils import *
from camp import amphore
V = Vector

def couper_cellule(src, i, graines):
    """Garde du maillage la zone la plus proche de la graine i, et referme les cassures."""
    bm = bmesh.new(); bm.from_mesh(src); si = graines[i]; terre = 0
    for j, sj in enumerate(graines):
        if j == i or not bm.verts: continue
        n = (sj - si); m = (si + sj) / 2; n = (n.normalized() + V((noise.noise(m * 9 + V((i + j, 0, 0))), noise.noise(m * 9 + V((0, i + j, 0))), noise.noise(m * 9 + V((0, 0, i + j))))) * .18).normalized() if j > i else -((si - sj).normalized() + V((noise.noise(m * 9 + V((i + j, 0, 0))), noise.noise(m * 9 + V((0, i + j, 0))), noise.noise(m * 9 + V((0, 0, i + j))))) * .18).normalized()
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=m, plane_no=n, clear_outer=True)
        e = [x for x in r['geom_cut'] if isinstance(x, bmesh.types.BMEdge) and x.is_valid and len(x.link_faces) == 1]
        if e:
            try:
                f = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=e)['geom']
                for x in f:
                    if isinstance(x, bmesh.types.BMFace): x.material_index = terre; x.smooth = False
            except Exception: pass
    return bm

def briser(nom, n, g, ep):
    o = bpy.data.objects[nom]; modif(o, 'SOLIDIFY', thickness=ep, offset=-1, use_even_offset=False); me = o.data; r = random.Random(g)
    pts = [v.co.copy() for v in me.vertices]; graines = [r.choice(pts)]
    while len(graines) < n: c = [r.choice(pts) for _ in range(26)]; graines.append(max(c, key=lambda p: min((p - q).length for q in graines) * r.uniform(.6, 1)))
    k = 0
    for i in range(n):
        bm = couper_cellule(me, i, graines)
        if len(bm.faces) < 4: bm.free(); continue
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); m2 = bpy.data.meshes.new(f'ecl_{nom}__{k:02d}'); bm.to_mesh(m2); bm.free()
        for mt in me.materials: m2.materials.append(mt)
        m2.set_sharp_from_angle(angle=.6); e = bpy.data.objects.new(m2.name, m2); bpy.context.collection.objects.link(e); m2.color_attributes.active_color = m2.color_attributes['Color']; k += 1
    bpy.data.objects.remove(o)

def casse():
    amphore('jarre_0', [(0, 0), (.16, .01), (.18, .06), (.34, .34), (.46, .72), (.47, .95), (.36, 1.20), (.19, 1.34), (.155, 1.46), (.17, 1.55), (.23, 1.60), (.22, 1.64), (.15, 1.60), (.11, 1.40)], [(s, (.17, 1.50, .36, 1.18)) for s in (0, PI)], 10, ((.475, .85), (.43, .60)))
    amphore('jarre_1', [(0, 0), (.24, .01), (.27, .06), (.46, .30), (.55, .58), (.52, .86), (.38, 1.04), (.27, 1.10), (.29, 1.17), (.35, 1.20), (.33, 1.24), (.24, 1.19), (.20, 1.05)], [], 11, ((.555, .62), (.50, .90)))
    amphore('jarre_2', [(0, 0), (.09, .0), (.12, .05), (.24, .40), (.31, .90), (.29, 1.25), (.13, 1.50), (.10, 1.78), (.15, 1.88), (.14, 1.92), (.07, 1.86)], [(s, (.11, 1.76, .28, 1.24)) for s in (0, PI)], 12, ((.315, .98), (.30, 1.10), (.27, .55)))
    briser('jarre_0', 15, 1, .035); briser('jarre_1', 15, 2, .035); briser('jarre_2', 13, 3, .030)
    # caisse 1 x 1 x 1 : deux demi-panneaux par côté, le couvercle, les montants
    k = 0
    for rz in (0, PI / 2, PI, -PI / 2):
        M = T(0, 0, 0, 0, 0, rz)
        for h in (0, 1):
            f = Forme(f'ecl_caisse__{k:02d}', 40 + k); k += 1
            for i in (0, 1): L = .96 * f.r.uniform(.86, 1); f.boite(L, .05, .225, M @ T((.96 - L) / 2 * f.r.choice((-1, 1)), -.465, -.36 + (i + 2 * h) * .24), 'bois', .012)
            f.boite(.12, .05, .47, M @ T(-.43 if h else .43, -.488, -.25 + h * .5), 'bois_sombre', .012); f.boite(.5, .045, .10, M @ T(.18 if h else -.18, -.49, -.25 + h * .5, 0, .78), 'bois_sombre', .012); f.objet(ao=.4, ech=2.5)
    for i in range(4): f = Forme(f'ecl_caisse__{k:02d}', 60 + k); k += 1; f.boite(1.0, .235, .05, T(0, -.375 + i * .25, .485), 'bois', .012); f.boite(.12, .235, .04, T(-.36 if i % 2 else .36, -.375 + i * .25, .52), 'bois_sombre', .012); f.objet(ao=.4, ech=2.5)
    for x in (-.45, .45):
        for y in (-.45, .45): f = Forme(f'ecl_caisse__{k:02d}', 60 + k); k += 1; f.boite(.10, .10, .92, T(x, y, 0), 'bois_sombre', .015); f.boite(.13, .13, .13, T(x, y, .43), 'fer', .02); f.boite(.13, .13, .13, T(x, y, -.43), 'fer', .02); f.objet(ao=.4, ech=2.5)
    # tonneau : dix douves, deux fonds en deux morceaux, trois cercles de fer
    k = 0; P = [(.76, .02), (.82, 0), (.90, .5), (.93, .95), (.90, 1.4), (.82, 1.9), (.76, 1.88)]
    for i in range(10):
        f = Forme(f'ecl_tonneau__{k:02d}', 80 + k); k += 1; a, b = i / 10 * TAU + .02, (i + 1) / 10 * TAU - .02; q = [(math.hypot(1, 0) * r, z) for r, z in P] + [(r - .09, z) for r, z in reversed(P[1:-1])]
        R = f.tour(q, None, 'bois', 3, 2, ferme=True, a0=a, a1=b); [f.fermer([x[j] for x in R], 'bois_sombre', j > 0) for j in (0, -1)]; bmesh.ops.recalc_face_normals(f.bm, faces=f.bm.faces[:]); f.objet(ao=.4)
    for z in (.12, 1.80):
        for s in (0, 1): f = Forme(f'ecl_tonneau__{k:02d}', 80 + k); k += 1; f.prisme([(math.cos(s * PI + t * PI / 8) * .76, math.sin(s * PI + t * PI / 8) * .76) for t in range(9)], .06, T(0, 0, z, PI / 2), 'bois', .01); f.objet(ao=.4, ech=2)
    for r, z in ((.86, .22), (.945, .95), (.86, 1.68)): f = Forme(f'ecl_tonneau__{k:02d}', 80 + k); k += 1; f.tour([(r, z - .05), (r + .025, z - .05), (r + .025, z + .05), (r, z + .05)], None, 'fer', 20, 2, ferme=True); f.objet(ao=.4)
    # fruits, centrés sur l'origine
    f = Forme('fruit_0', 1); f.boule(.17, None, 'fruit_orange', 2); f.deformer(lambda p: V((p.x, p.y, p.z * .95 - .012 * math.exp(-(p.x ** 2 + p.y ** 2) * 300) * (p.z > 0)))); f.tour([(.022, .150), (.018, .175), (0, .178)], None, 'bois_sombre', 5); f.objet(ao=.5)
    f = Forme('fruit_1', 2); f.boule(.17, None, 'fruit_rouge', 2); f.deformer(lambda p: p * (1 + .05 * noise.noise(p * 7))); f.tour([(.055, .14), (.045, .19), (.070, .25), (.055, .245), (.03, .19)], None, 'fruit_rouge', 8, 5, 4, .16); f.objet(ao=.5)
    f = Forme('fruit_2', 3); f.boule(.15, None, 'fruit_vert', 2); f.deformer(lambda p: V((p.x, p.y, p.z * 1.05 + max(0, .07 - math.hypot(p.x, p.y)) * (.9 if p.z > 0 else 0)))); f.tour([(.02, .20), (.013, .26), (0, .265)], None, 'bois_sombre', 5); f.objet(ao=.5)
if __name__ == '__main__':
    for g in GROUPES: vider(); globals()[g](); exporter(g)
