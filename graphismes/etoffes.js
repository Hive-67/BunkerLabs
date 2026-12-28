/* ABYDARA · les bannières sont de vrais tissus : un filet de points reliés, poussé par le vent, tiré par son poids.
   Près du joueur seulement ; au loin, le jeu garde son ondulation simple. */
(function () {
  'use strict';
  var T = window.THREE, ABY = window.ABY, sin = Math.sin, cos = Math.cos;
  ABY.Etoffes = function (toiles, peu) {
    var L = toiles.map(function (m, k) {
      var p = m.geometry.parameters, nx = p.widthSegments + 1, ny = p.heightSegments + 1, a = m.geometry.attributes.position.array, P = Float32Array.from(a), V = Float32Array.from(a), W = [], C = [], i, j, id = function (i, j) { return j * nx + i; }, base = m.userData.base;
      if (base) { P.set(base); V.set(base); } function lien(a, b, r) { var dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1]; C.push(a, b, Math.hypot(dx, dy), r); }
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { W.push(j === 0 ? 0 : 1); if (i) lien(id(i - 1, j), id(i, j), 1); if (j) lien(id(i, j - 1), id(i, j), 1); if (i && j) { lien(id(i - 1, j - 1), id(i, j), .5); lien(id(i, j - 1), id(i - 1, j), .5); } if (i > 1) lien(id(i - 2, j), id(i, j), .12); if (j > 1) lien(id(i, j - 2), id(i, j), .08); }
      m.geometry.attributes.position.setUsage(T.DynamicDrawUsage); m.geometry.attributes.normal.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; return { m: m, nx: nx, ny: ny, P: P, V: V, W: W, C: Float32Array.from(C), N: m.geometry.attributes.normal.array, ph: k * 1.7, acc: 0, actif: false, lar: p.width };
    });
    function pas(e, h, t, vent) {
      var P = e.P, V = e.V, W = e.W, N = e.N, n = W.length, i, k, c = cos(e.m.rotation.y), s = sin(e.m.rotation.y), raf = .55 + .45 * sin(t * .9 + e.ph) + .30 * sin(t * 2.3 + e.ph * 2.1), an = .45 + .8 * sin(t * .23 + e.ph * .3) + .35 * sin(t * .71 + e.ph), F = (3 + 17 * vent) * Math.max(.1, raf), wx = cos(an) * F, wz = sin(an) * F + 2 * sin(t * 1.7 + e.ph), lx = wx * c - wz * s, lz = wx * s + wz * c, h2 = h * h;
      for (i = 0; i < n; i++) { if (!W[i]) continue; k = i * 3; var x = P[k], y = P[k + 1], z = P[k + 2], vx = (x - V[k]), vy = (y - V[k + 1]), vz = (z - V[k + 2]), tu = sin(y * 2.1 + t * 6.3 + e.ph) * .45 + sin(x * 3.3 - t * 8.7 + y) * .30, ax = lx * (1 + tu) - vx / h, ay = -vy / h, az = lz * (1 + tu) + tu * F * .35 - vz / h, pn = ax * N[k] + ay * N[k + 1] + az * N[k + 2], am = .988; V[k] = x; V[k + 1] = y; V[k + 2] = z; P[k] = x + vx * am + (N[k] * pn * 1.9 + ax * .10) * h2; P[k + 1] = y + vy * am + (N[k + 1] * pn * 1.9 - 15) * h2; P[k + 2] = z + vz * am + (N[k + 2] * pn * 1.9 + az * .10) * h2; }
      var C = e.C, m = C.length; for (var it = 0; it < 5; it++) for (i = 0; i < m; i += 4) { var a = C[i] * 3, b = C[i + 1] * 3, wa = W[C[i]], wb = W[C[i + 1]], w = wa + wb; if (!w) continue; var dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, q = (d - C[i + 2]) / d * C[i + 3] / w; if (C[i + 3] < .2 && q > 0) continue; dx *= q; dy *= q; dz *= q; if (wa) { P[a] += dx; P[a + 1] += dy; P[a + 2] += dz; } if (wb) { P[b] -= dx; P[b + 1] -= dy; P[b + 2] -= dz; } }
      normales(e);
    }
    function normales(e) { var P = e.P, N = e.N, nx = e.nx, ny = e.ny; for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) { var l = (j * nx + Math.max(i - 1, 0)) * 3, r = (j * nx + Math.min(i + 1, nx - 1)) * 3, u = (Math.max(j - 1, 0) * nx + i) * 3, d = (Math.min(j + 1, ny - 1) * nx + i) * 3, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, q = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), k = (j * nx + i) * 3; N[k] = x * q; N[k + 1] = y * q; N[k + 2] = z * q; } }
    /* renvoie vrai si la toile est prise en charge ici */
    this.maj = function (dt, t, x, z, vent) {
      for (var i = 0; i < L.length; i++) { var e = L[i], d = Math.hypot(e.m.position.x - x, e.m.position.z - z); e.actif = d < (peu ? 26 : 62); if (!e.actif) continue; e.acc = Math.min(e.acc + dt, .05); var n = 0; while (e.acc >= 1 / 60 && n++ < 3) { e.acc -= 1 / 60; pas(e, 1 / 60, t, vent); } if (n) { var g = e.m.geometry.attributes; g.position.array.set(e.P); g.position.needsUpdate = g.normal.needsUpdate = true; } }
    };
    this.tient = function (i) { return L[i] && L[i].actif; };
    /* souffle d'un coup lourd */
    this.souffle = function (x, y, z, f) { L.forEach(function (e) { var dx = e.m.position.x - x, dz = e.m.position.z - z, d = Math.hypot(dx, dz); if (!e.actif || d > 14) return; var c = cos(e.m.rotation.y), s = sin(e.m.rotation.y), k = f * (1 - d / 14) * .02; dx /= d || 1; dz /= d || 1; for (var i = 0; i < e.W.length; i++) if (e.W[i]) { e.V[i * 3] -= (dx * c - dz * s) * k; e.V[i * 3 + 2] -= (dx * s + dz * c) * k; } }); };
  };
})();
