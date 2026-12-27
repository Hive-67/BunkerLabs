// Déplacement sur maillage de navigation (navmesh), calculé au chargement avec recast-navigation-js.
import { init, NavMeshQuery } from 'recast-navigation';
import { generateSoloNavMesh } from 'recast-navigation/generators';

let pret = null;

export class Navigation {
  /** @param geo { positions: Float32Array, indices: Uint32Array } : sols, murs et obstacles. */
  static async creer(geo, { rayon = 0.36 } = {}) {
    if (!pret) pret = init();
    await pret;
    const cs = 0.2, ch = 0.2;
    const r = generateSoloNavMesh(geo.positions, geo.indices, {
      cs, ch, walkableSlopeAngle: 40, walkableHeight: Math.ceil(2 / ch), walkableClimb: Math.floor(0.3 / ch), walkableRadius: Math.ceil(rayon / cs),
      maxEdgeLen: 60, maxSimplificationError: 1.1, minRegionArea: 12, mergeRegionArea: 30, maxVertsPerPoly: 6, detailSampleDist: 6, detailSampleMaxError: 1,
    });
    if (!r.success) throw new Error('Le maillage de navigation n\'a pas pu être calculé : ' + (r.error || ''));
    const n = new Navigation(); n.navMesh = r.navMesh; n.requete = new NavMeshQuery(r.navMesh); n.demi = { x: 1.6, y: 1.0, z: 1.6 };
    return n;
  }
  /** Le point praticable le plus proche de (x, z), ou null. */
  pointProche(x, z, portee = 1.6) {
    const r = this.requete.findClosestPoint({ x, y: 0.1, z }, { halfExtents: { x: portee, y: 1, z: portee } });
    if (!r.success || !r.polyRef) return null;
    return { x: r.point.x, z: r.point.z };
  }
  /** Glisse de p vers q en restant sur le maillage (le long des murs). */
  glisser(p, q) {
    const d = this.requete.findNearestPoly({ x: p.x, y: 0.1, z: p.z }, { halfExtents: { x: 0.8, y: 1, z: 0.8 } }); if (!d.success || !d.nearestRef) return p;
    const r = this.requete.moveAlongSurface(d.nearestRef, d.nearestPoint, { x: q.x, y: d.nearestPoint.y, z: q.z }); if (!r.success) return p;
    // Le premier pas depuis un point hors du maillage est adouci : pas de téléportation visible.
    const x = r.resultPosition.x, z = r.resultPosition.z, dd = Math.hypot(x - p.x, z - p.z), max = Math.hypot(q.x - p.x, q.z - p.z) + 0.04; if (dd <= max) return { x, z };
    return { x: p.x + ((x - p.x) / dd) * max, z: p.z + ((z - p.z) / dd) * max };
  }
  /** Chemin entre deux points : liste de { x, z }, ou null s'il n'y en a pas. */
  chemin(depuis, vers) {
    const a = this.pointProche(depuis.x, depuis.z, 2.5), b = this.pointProche(vers.x, vers.z, 2.5);
    if (!a || !b) return null;
    const r = this.requete.computePath({ x: a.x, y: 0.1, z: a.z }, { x: b.x, y: 0.1, z: b.z }, { halfExtents: this.demi, maxPathPolys: 512, maxStraightPathPoints: 256 });
    if (!r.success || !r.path?.length) return null;
    const pts = r.path.map((p) => ({ x: p.x, z: p.z }));
    // Chemin incomplet : la cible est dans une zone coupée du reste.
    const fin = pts[pts.length - 1];
    if (Math.hypot(fin.x - b.x, fin.z - b.z) > 0.6) return { points: pts, partiel: true };
    return { points: pts, partiel: false };
  }
  liberer() { this.requete?.destroy(); this.navMesh?.destroy(); }
}

/** Intersection de deux segments 2D : retourne t sur [p, q] (0 à 1) ou null. */
export function croise(px, pz, qx, qz, ax, az, bx, bz) {
  const rx = qx - px, rz = qz - pz, sx = bx - ax, sz = bz - az, den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((ax - px) * sz - (az - pz) * sx) / den, u = ((ax - px) * rz - (az - pz) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}
