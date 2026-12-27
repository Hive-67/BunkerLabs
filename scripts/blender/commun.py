"""Outils partagés par les scripts Blender de DESTINÉ : formes chanfreinées, matières usées, rendu.
Axes de Blender : x vers l'est, y vers le nord, z vers le haut. Dans le jeu : x, z = -y, y = z."""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def gpu(samples=64, debruiter=False):
    s = bpy.context.scene; s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'; s.cycles.samples = samples; s.cycles.use_denoising = debruiter; s.cycles.use_adaptive_sampling = False
    if debruiter: s.cycles.denoiser = 'OPTIX'
    s.render.film_transparent = False; return s

# Un chanfrein lissé est beau sur un modèle de jeu ; pour une texture, la face doit rester bien plate.
CHANFREIN_LISSE = [True]

class Forme:
    """Accumule des volumes dans un seul maillage. Chaque volume a sa matière et son chanfrein."""
    def __init__(self, nom):
        self.nom = nom; self.bm = bmesh.new(); self.mats = []
    def _m(self, mat):
        if mat not in self.mats: self.mats.append(mat)
        return self.mats.index(mat)
    def _finir(self, avant, mat, ch, seg, M, lisse=False):
        bm = self.bm; faces = [f for f in bm.faces if f not in avant]; i = self._m(mat)
        vs = list({v for f in faces for v in f.verts})
        if M is not None: bmesh.ops.transform(bm, matrix=M, verts=vs)
        if ch > 0:
            es = [e for e in {e for f in faces for e in f.edges} if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.5]
            r = bmesh.ops.bevel(bm, geom=es, offset=ch, segments=seg, affect='EDGES', profile=0.6, clamp_overlap=True)
            faces = [f for f in bm.faces if f not in avant]
        for f in faces: f.material_index = i; f.smooth = lisse or (ch > 0 and CHANFREIN_LISSE[0])
        return faces
    def boite(self, x, y, z, l, p, h, mat='metal', ch=0.01, seg=1, rot=0, incl=0):
        """Boîte posée : (x, y, z) = centre du dessous ; l en x, p en y, h en z."""
        av = set(self.bm.faces); bmesh.ops.create_cube(self.bm, size=1)
        M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Rotation(incl, 4, 'X') @ Matrix.Translation((0, 0, h / 2)) @ Matrix.Diagonal((l, p, h, 1))
        return self._finir(av, mat, min(ch, l * .45, p * .45, h * .45), seg, M)
    def cyl(self, x, y, z, r, h, mat='metal', n=20, r2=None, ch=0.0, axe='z', seg=1, rot=0):
        av = set(self.bm.faces); bmesh.ops.create_cone(self.bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
        R = {'z': Matrix.Identity(4), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'y': Matrix.Rotation(-math.pi / 2, 4, 'X')}[axe]
        T = Matrix.Translation((0, 0, h / 2)) if axe == 'z' else Matrix.Identity(4)
        fs = self._finir(av, mat, ch, seg, Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z') @ R @ T)
        for f in fs: f.smooth = len(f.verts) == 4
        return fs
    def tore(self, x, y, z, R, r, mat='laiton', n=48, m=10, axe='z', a0=0, a1=2 * math.pi):
        plein = a1 - a0 > 2 * math.pi - 1e-4; bm = self.bm; i = self._m(mat); an = []
        Q = {'z': Matrix.Identity(3), 'y': Matrix.Rotation(math.pi / 2, 3, 'X'), 'x': Matrix.Rotation(math.pi / 2, 3, 'Y')}[axe]
        for k in range(n if plein else n + 1):
            a = a0 + (a1 - a0) * k / n
            an.append([bm.verts.new(Vector((x, y, z)) + Q @ Vector(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))) for b in [2 * math.pi * q / m for q in range(m)]])
        for k in range(n):
            A, B = an[k], an[(k + 1) % len(an)]
            for q in range(m): f = bm.faces.new((A[q], B[q], B[(q + 1) % m], A[(q + 1) % m])); f.material_index = i; f.smooth = True
        if not plein:
            for A, inv in ((an[0], False), (an[-1], True)): f = bm.faces.new(A if inv else A[::-1]); f.material_index = i
    def tour(self, pts, mat='metal', n=32, a0=0, a1=2 * math.pi, x=0, y=0, z=0, axe='z', ferme=False, lisse=True):
        """Solide de révolution : pts = [(rayon, hauteur), ...]."""
        plein = a1 - a0 > 2 * math.pi - 1e-4; bm = self.bm; i = self._m(mat); an = []
        Q = {'z': Matrix.Identity(3), 'y': Matrix.Rotation(math.pi / 2, 3, 'X'), 'x': Matrix.Rotation(math.pi / 2, 3, 'Y')}[axe]
        for k in range(n if plein else n + 1):
            a = a0 + (a1 - a0) * k / n; an.append([bm.verts.new(Vector((x, y, z)) + Q @ Vector((r * math.cos(a), r * math.sin(a), h))) for r, h in pts])
        P = len(pts)
        for k in range(n):
            A, B = an[k], an[(k + 1) % len(an)]
            for q in range(P if ferme else P - 1):
                v = [A[q], B[q], B[(q + 1) % P], A[(q + 1) % P]]
                try: f = bm.faces.new(v); f.material_index = i; f.smooth = lisse
                except ValueError: pass
        if ferme and not plein:
            for A, inv in ((an[0], True), (an[-1], False)): f = bm.faces.new(A if inv else A[::-1]); f.material_index = i
    def tube(self, pts, r, mat='cable', m=8, lisse=6):
        """Câble ou tuyau le long de points (courbe adoucie)."""
        P = [Vector(p) for p in pts]; S = []
        for k in range(len(P) - 1):
            a, b, c, d = P[max(0, k - 1)], P[k], P[k + 1], P[min(len(P) - 1, k + 2)]
            for q in range(lisse):
                t = q / lisse; S.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        S.append(P[-1]); bm = self.bm; i = self._m(mat); an = []; h = None
        for k, s in enumerate(S):
            d = (S[min(k + 1, len(S) - 1)] - S[max(k - 1, 0)]).normalized(); ref = h if h is not None else (Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))); u = (ref - d * ref.dot(d)).normalized(); v = d.cross(u); h = u  # repère transporté : le tuyau ne vrille pas
            rr = r(k / (len(S) - 1)) if callable(r) else r
            an.append([bm.verts.new(s + (u * math.cos(2 * math.pi * q / m) + v * math.sin(2 * math.pi * q / m)) * rr) for q in range(m)])
        for A, B in zip(an, an[1:]):
            for q in range(m): f = bm.faces.new((A[q], A[(q + 1) % m], B[(q + 1) % m], B[q])); f.material_index = i; f.smooth = True
        for A in (an[0][::-1], an[-1]): f = bm.faces.new(A); f.material_index = i
    def prisme(self, pts, h, mat='metal', ch=0.01, M=None):
        """Contour (x, y) extrudé en z."""
        av = set(self.bm.faces); f = self.bm.faces.new([self.bm.verts.new((x, y, 0)) for x, y in pts]); r = bmesh.ops.extrude_face_region(self.bm, geom=[f])
        bmesh.ops.translate(self.bm, vec=(0, 0, h), verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)])
        fs = [q for q in self.bm.faces if q not in av]; bmesh.ops.recalc_face_normals(self.bm, faces=fs); return self._finir(av, mat, ch, 1, M)
    def objet(self, matieres, recalc=True, col=None):
        if recalc: bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.nom); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(matieres[m] if not isinstance(m, bpy.types.Material) else m)
        o = bpy.data.objects.new(self.nom, me); (col or bpy.context.scene.collection).objects.link(o); return o

# ---------- Matières usées, évaluées au rendu ----------
def bruit_tore(nt, periode_x, periode_y, rayon, detail=6, decal=0.0, axes='XY'):
    """Bruit qui se raccorde parfaitement sur ses bords : on enroule la position sur un tore (bruit 4D)."""
    N, L = nt.nodes, nt.links; g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], s.inputs[0]); out = []
    for ax, per in ((axes[0], periode_x), (axes[1], periode_y)):
        k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 2 * math.pi / per; L.new(s.outputs[ax], k.inputs[0])
        for op in ('COSINE', 'SINE'):
            m = N.new('ShaderNodeMath'); m.operation = op; L.new(k.outputs[0], m.inputs[0]); q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = rayon; q.inputs[2].default_value = decal; L.new(m.outputs[0], q.inputs[0]); out.append(q.outputs[0])
    c = N.new('ShaderNodeCombineXYZ'); [L.new(out[i], c.inputs[i]) for i in range(3)]
    n = N.new('ShaderNodeTexNoise'); n.noise_dimensions = '4D'; n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = 0.62; L.new(c.outputs[0], n.inputs['Vector']); L.new(out[3], n.inputs['W'])
    return n.outputs[0]
def calc(nt, op, a, b=None, c=None, borne=False):
    m = nt.nodes.new('ShaderNodeMath'); m.operation = op; m.use_clamp = borne
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if hasattr(v, 'links'): nt.links.new(v, m.inputs[i])
        else: m.inputs[i].default_value = v
    return m.outputs[0]
def rampe(nt, v, a, b):  # 0 sous a, 1 au-dessus de b
    r = nt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value = a; r.inputs[2].default_value = b; nt.links.new(v, r.inputs[0]); return r.outputs[0]
def melange(nt, k, a, b, mode='MIX'):
    m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = mode; m.clamp_result = False
    for s, v in ((m.inputs[0], k), (m.inputs[6], a), (m.inputs[7], b)):
        if hasattr(v, 'links'): nt.links.new(v, s)
        else: s.default_value = v if not isinstance(v, tuple) or len(v) == 4 else (*v, 1)
    return m.outputs[2]
def lin(h):
    h = h.lstrip('#'); return tuple(((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))
