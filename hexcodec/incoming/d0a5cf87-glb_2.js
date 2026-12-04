// glb.js — read a .glb model and sample points on its surface (port of morphing-particle-swarm's _sampleSurface,
// without Three.js: the GLB container is parsed directly — 12-byte header, JSON chunk, BIN chunk — per the glTF 2.0 spec).
// Area-weighted, low-discrepancy samples give repeatable coverage of the mesh.

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function parseGLB(buf) {
  const dv = new DataView(buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("not a .glb file");
  let off = 12, json = null, bin = null;
  while (off < dv.byteLength) { const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true), start = off + 8;
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(dv.buffer, start, len)));
    else if (type === 0x004e4942) bin = new DataView(dv.buffer, start, len);
    off = start + len; }
  if (!json || !bin) throw new Error("glb has no JSON or BIN chunk");
  const read = (ai, comps) => { const a = json.accessors[ai], bv = json.bufferViews[a.bufferView], base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const size = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType], stride = bv.byteStride || size * comps, out = [];
    for (let i = 0; i < a.count; i++) for (let c = 0; c < comps; c++) { const p = base + i * stride + c * size;
      out.push(a.componentType === 5126 ? bin.getFloat32(p, true) : a.componentType === 5125 ? bin.getUint32(p, true) : a.componentType === 5123 ? bin.getUint16(p, true) : bin.getUint8(p)); }
    return out; };
  const tris = [];
  for (const m of json.meshes ?? []) for (const pr of m.primitives) { if ((pr.mode ?? 4) !== 4) continue;
    const P = read(pr.attributes.POSITION, 3), I = pr.indices !== undefined ? read(pr.indices, 1) : P.map((_, i) => i).slice(0, P.length / 3);
    for (let i = 0; i + 2 < I.length; i += 3) tris.push([0, 1, 2].map(k => [P[I[i + k] * 3], P[I[i + k] * 3 + 1], P[I[i + k] * 3 + 2]])); }
  return tris;   // node transforms are not applied (the original samples mesh space too)
}

const area = ([a, b, c]) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); };

/** n points on the surface, area-weighted, normalised to fit a unit cube centred on 0. */
export function sampleSurface(tris, n, seed = 1, normalise = true) {
  if (n <= 0) return [];
  const triangles = [], cumulativeArea = [];
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let totalArea = 0;
  for (const triangle of tris) {
    const weight = area(triangle);
    if (!Number.isFinite(weight) || weight <= 0) continue;
    triangles.push(triangle);
    cumulativeArea.push(totalArea += weight);
    if (!normalise) continue;
    for (const point of triangle) for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], point[axis]);
      max[axis] = Math.max(max[axis], point[axis]);
    }
  }
  if (!triangles.length) throw new Error("mesh has no non-degenerate triangles");

  const center = normalise ? min.map((value, axis) => (value + max[axis]) / 2) : [0, 0, 0];
  const scale = normalise ? Math.max(...max.map((value, axis) => value - min[axis])) : 1;
  const random = rng(seed);
  const triangleOffset = random(), uOffset = random(), vOffset = random();
  // Distinct low-discrepancy steps keep triangle selection and surface coordinates decorrelated.
  const triangleStep = Math.sqrt(2) - 1;
  const uStep = Math.sqrt(3) - 1;
  const vStep = Math.sqrt(5) - 2;
  const points = [];
  for (let i = 0; i < n; i++) {
    const targetArea = ((triangleOffset + i * triangleStep) % 1) * totalArea;
    let lo = 0, hi = triangles.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulativeArea[mid] <= targetArea) lo = mid + 1;
      else hi = mid;
    }
    const [a, b, c] = triangles[lo];
    const radius = Math.sqrt((uOffset + i * uStep) % 1);
    const v = (vOffset + i * vStep) % 1;
    const bWeight = radius * (1 - v), cWeight = radius * v;
    points.push(a.map((value, axis) =>
      (value + bWeight * (b[axis] - value) + cWeight * (c[axis] - value) - center[axis]) / scale));
  }
  return points;
}

/** Seen from an angle (radians about the vertical axis), as 2-D screen targets in 0..1. */
export const project = (pts, yaw = 0.6, pitch = 0.35) => pts.map(([x, y, z]) => {
  const x1 = x * Math.cos(yaw) + z * Math.sin(yaw), z1 = -x * Math.sin(yaw) + z * Math.cos(yaw), y1 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
  return { x: 0.5 + x1 * 0.5, y: 0.5 - y1 * 0.5, depth: z1 }; });   // 0.5: a unit cube turned any way stays on screen
