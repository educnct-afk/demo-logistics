/* ---------- shapes, textures and paint shared by the 3D scene ---------- */
const clamp3 = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix3 = (a, b, t) => a + (b - a) * t;
const lin3 = s => [1, 3, 5].map(i => { const c = parseInt(s.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
function tools3(T, r) {
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711), aniso = Math.min(8, r.capabilities.getMaxAnisotropy()), font = '"Geist Variable",system-ui,sans-serif';
  const box = (a, b, c) => new T.BoxGeometry(a, b, c), cyl = (q, l, n = 20) => new T.CylinderGeometry(q, q, l, n).rotateX(Math.PI / 2), rod = (q, l, n = 10) => new T.CylinderGeometry(q, q, l, n);
  const slab = (pts, depth, bevel = .05, seg = 3) => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new T.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 6 }).translate(0, 0, -depth / 2 + bevel); };
  // a box with softened edges; the light catches them
  const soft = (a, b, c, e = .02) => slab([[-a / 2 + e, -b / 2 + e], [a / 2 - e, -b / 2 + e], [a / 2 - e, b / 2 - e], [-a / 2 + e, b / 2 - e]], c, e, 2);
  const tube = (pts, q, n = 24, m = 8) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, q, m);
  const plainColour = (g, c) => { g = g.index ? g.toNonIndexed() : g; const v = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) v.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };

  // textures are measured in metres, so scratches keep one size on every part
  function metreUV(g, scale = 1) { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i += 3) { let nx = 0, ny = 0, nz = 0; for (let j = 0; j < 3; j++) { nx += Math.abs(n.getX(i + j)); ny += Math.abs(n.getY(i + j)); nz += Math.abs(n.getZ(i + j)); } for (let j = i; j < i + 3; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j); u[j * 2] = (nx > ny && nx > nz ? z : x) * scale; u[j * 2 + 1] = (ny > nx && ny >= nz ? z : y) * scale; } } g.setAttribute('uv', new T.BufferAttribute(u, 2)); }
  // collects shapes by material and merges them, so a whole vehicle is a handful of draw calls
  function kit() {
    const bins = new Map(); return {
      add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z)); if (!mat.userData.keep) metreUV(g, mat.userData.scale || 1); if (!mat.vertexColors) g.deleteAttribute('color'); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(g); return this; },
      to(group, shadow = true) { bins.forEach((l, m) => { const o = new T.Mesh(T.mergeGeometries(l), m); o.castShadow = o.receiveShadow = shadow; group.add(o); }); return group; }
    };
  }
  // pressed steel sheet: a trapezoid wave along x, facing +z, darker in the hollows
  function ribs(len, h, pitch = .29, d = .045) {
    const n = Math.round(len / pitch), q = len / n, prof = []; for (let i = 0; i < n; i++) prof.push([i * q, 0], [(i + .3) * q, 0], [(i + .45) * q, d], [(i + .85) * q, d]); prof.push([len, 0]);
    const pos = [], nor = [], uv = [], co = [], ys = [0, h * .06, h * .5, h * .94, h], dark = [.55, .82, 1, .86, .6];
    for (let i = 1; i < prof.length; i++) { const [a, za] = prof[i - 1], [b, zb] = prof[i], l = Math.hypot(b - a, zb - za), nx = -(zb - za) / l, nz = (b - a) / l; for (let j = 1; j < ys.length; j++) [[a, j - 1, za], [b, j - 1, zb], [b, j, zb], [a, j - 1, za], [b, j, zb], [a, j, za]].forEach(([x, k, z]) => { const s = (z > d / 2 ? 1 : .74) * dark[k]; pos.push(x - len / 2, ys[k], z); nor.push(nx, 0, nz); uv.push(x / len, ys[k] / h); co.push(s, s, s); }); }
    const g = new T.BufferGeometry(); for (const [k, a, m] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', co, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, m)); return g;
  }

  /* noise that repeats without a seam */
  function field(n, base, oct, gain = .5) {
    const out = new Float32Array(n * n); let amp = 1, sum = 0; for (let o = 0; o < oct; o++) { const f = base << o, g = Float32Array.from({ length: f * f }, rnd); for (let y = 0; y < n; y++) { const v = y / n * f, j = v | 0, b = v - j, tb = b * b * (3 - 2 * b), r0 = (j % f) * f, r1 = ((j + 1) % f) * f; for (let x = 0; x < n; x++) { const u = x / n * f, i = u | 0, a = u - i, ta = a * a * (3 - 2 * a), i1 = (i + 1) % f; out[y * n + x] += amp * mix3(mix3(g[r0 + i], g[r0 + i1], ta), mix3(g[r1 + i], g[r1 + i1], ta), tb); } } sum += amp; amp *= gain; } for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
  }
  const data = (n, fill, colour) => { const a = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const c = fill(i, i % n, i / n | 0); a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = c[3] === undefined ? 255 : c[3]; } const t = new T.DataTexture(a, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (colour) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  const N = 256, big = field(N, 4, 6, .58), fine = field(N, 32, 3, .6), blot = field(N, 3, 4, .5);
  // r: broad noise, g: wear for roughness, b: fine grain
  const noiseT = data(N, i => [big[i] * 255, clamp3(.62 + (big[i] - .5) * 1.3 + (fine[i] - .5) * .5) * 255, fine[i] * 255, blot[i] * 255]);
  const wearT = data(N, i => { const v = clamp3(.68 + (big[i] - .5) * 1.5 + (fine[i] - .5) * .35) * 255; return [v, v, v]; });
  const dustT = data(N, i => { const d = clamp3((blot[i] - .52) * 2.6) * .3 + (fine[i] - .5) * .07; return [255 * clamp3(1 - d * .75), 255 * clamp3(1 - d * .9), 255 * clamp3(1 - d * 1.15)]; }, true);

  function paint(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; t.redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; }; return t; }
  const std = (color, rough = .6, metal = 0, o = {}) => { const { keep, scale, ...rest } = o, m = new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, roughnessMap: wearT, ...rest }); m.userData = { keep, scale: scale || .5 }; return m; };
  const gloss = (color, o = {}) => { const m = new T.MeshPhysicalMaterial({ color, roughness: .46, metalness: 0, clearcoat: 1, clearcoatRoughness: .07, roughnessMap: wearT, map: dustT, ...o }); m.userData = { scale: .4 }; return m; };
  const glow = (c, k, o = {}) => { const m = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), fog: false, ...o }); m.userData = { keep: true, base: new T.Color(c) }; return m; };
  return { T, rnd, box, cyl, rod, slab, soft, tube, plainColour, metreUV, kit, ribs, field, data, paint, std, gloss, glow, font, noiseT, wearT, dustT, aniso };
}
