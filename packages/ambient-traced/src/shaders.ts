/* WGSL for the ray traced renderer.

   The scene is a list of convex 2.5D slabs — extruded rounded rectangles with
   a cut edge — because that is exactly what Ambient CSS models an element as.
   Every ray/slab test below is closed-form: no marching, no BVH. A tile grid
   built on the CPU gives each pixel the short list of slabs that could matter
   to a ray starting there.

   Units: 1 CSS px = 1 mm, the ambient3d rig's scale. x right, y down, z
   towards the viewer. Radiance is normalised so a white diffuse face under
   exposure 1 reads 1.0 — which is what makes a flat, open surface land on the
   same tone --amb-lit paints. */

export const PRIM_FLOATS = 44;
export const LIGHT_FLOATS = 12;
export const FRAME_BYTES = 96;

export const FLAG = {
  glass: 1,
  groove: 2,
  fillet: 4,
  spun: 8,
  /** Casts, but is not itself drawn (an .ambient box with no paint). */
  unseen: 16
} as const;

const common = /* wgsl */ `
struct Frame {
  size: vec2f,        // canvas, device px
  origin: vec2f,      // canvas top-left in scene px
  shift: vec2i,       // history offset, device px
  eye: vec2f,         // virtual viewer, scene px
  scale: f32,         // device px per CSS px
  eyeZ: f32,
  tile: f32,          // tile edge, CSS px
  headroom: f32,      // peak luminance over SDR white; 1 = SDR
  tileCols: u32,
  frame: u32,         // running sample index
  spp: u32,
  history: u32,       // 0 = discard all history
  bloom: f32,
  adapt: f32,         // the room's exposure; the eye's idea of bright
  maxSamples: f32,
  tileRows: u32,
}
`;

export const traceWGSL = /* wgsl */ `
${common}

struct Prim {
  c: vec2f, half: vec2f,
  rot: vec2f, zb: f32, zt: f32,
  r: f32, bevel: f32, flags: u32, light: u32,
  dish: vec2f, knurl: f32, opacity: f32,
  color: vec3f, alpha: f32,
  emit: vec3f, scatter: f32,
  rough: f32, metal: f32, aniso: f32, grain: f32,
  clip: vec4f,
  wall: vec3f, layer: f32,
  clear: f32, inner: f32, lift: f32, wave: f32,
  crown: vec2f, pad0: vec2f,
}

struct Light {
  pos: vec3f, radius: f32,
  tint: vec3f, key: f32,
  fill: f32, pad0: f32, pad1: f32, pad2: f32,
}

struct Tile { start: u32, count: u32, emitStart: u32, emitCount: u32 }

@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<storage, read> prims: array<Prim>;
@group(0) @binding(2) var<storage, read> lights: array<Light>;
@group(0) @binding(3) var<storage, read> tiles: array<Tile>;
@group(0) @binding(4) var<storage, read> lists: array<u32>;
@group(0) @binding(5) var historyIn: texture_2d<f32>;
@group(0) @binding(6) var historyOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(7) var guideOut: texture_storage_2d<rgba16float, write>;

const PI = 3.14159265;
const GLASS = 1u;
const GROOVE = 2u;
const FILLET = 4u;
const SPUN = 8u;
const UNSEEN = 16u;
const NONE = 0xffffffffu;
const EMIT_RESET = 0x80000000u;

var<private> tl: Tile;
var<private> seed: u32;
var<private> dim: u32;
var<private> sampleIndex: u32;

/* ---- sampling ---------------------------------------------------------- */

fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}

/* R2 low-discrepancy sequence, rotated per pixel (Cranley-Patterson) and
   index-permuted per dimension so no two dimensions share a lattice. */
fn rnd2() -> vec2f {
  dim += 1u;
  let k = pcg(dim * 7919u);
  let i = (sampleIndex * (2u * (k & 255u) + 1u) + (k >> 8u)) & 1023u;
  let h = pcg(seed ^ k);
  let rot = vec2f(f32(h & 0xffffu), f32(h >> 16u)) / 65536.0;
  return fract(rot + f32(i) * vec2f(0.7548776662, 0.5698402910));
}
fn rnd() -> f32 { return rnd2().x; }

fn disk(u: vec2f) -> vec2f {
  let a = 2.0 * PI * u.y;
  return sqrt(u.x) * vec2f(cos(a), sin(a));
}

fn basis(n: vec3f) -> mat3x3f {
  let s = select(-1.0, 1.0, n.z >= 0.0);
  let a = -1.0 / (s + n.z);
  let b = n.x * n.y * a;
  return mat3x3f(vec3f(1.0 + s * n.x * n.x * a, s * b, -s * n.x),
                 vec3f(b, s + n.y * n.y * a, -n.y), n);
}

/* ---- noise, for micro-relief -------------------------------------------- */

fn hash2(p: vec2f) -> f32 {
  let q = vec2u(vec2i(floor(p)) + vec2i(32768));
  return f32(pcg(q.x + pcg(q.y)) & 0xffffu) / 65535.0;
}
fn vnoise(p: vec2f) -> f32 {
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = mix(hash2(p), hash2(p + vec2f(1.0, 0.0)), u.x);
  let b = mix(hash2(p + vec2f(0.0, 1.0)), hash2(p + vec2f(1.0, 1.0)), u.x);
  return mix(a, b, u.y);
}

/* Slope across a cut, at (along, across) mm: hairlines, the coarser cuts
   between them, and a few deep strays wide enough to survive averaging. */
fn scratch(p: vec2f) -> f32 {
  let hair = vnoise(vec2f(p.x / 28.0 + 7.0, p.y * 2.3)) - 0.5;
  let cut = vnoise(vec2f(p.x / 40.0, p.y * 0.8 + 90.0)) - 0.5;
  let s = vnoise(vec2f(p.x / 60.0 + 31.0, p.y * 1.1 + 40.0));
  let stray = smoothstep(0.8, 0.95, s);
  return 0.5 * hair + 0.6 * cut + 0.5 * stray;
}

/* Lean along the cut, stroke by stroke. */
fn lean(p: vec2f) -> f32 {
  return vnoise(vec2f(p.x / 70.0 + 3.0, p.y * 0.9)) + 0.7 * vnoise(vec2f(p.x / 90.0, p.y * 0.21 + 60.0)) - 0.85;
}

/* ---- geometry ------------------------------------------------------------ */

fn toLocal(P: Prim, v: vec2f) -> vec2f {
  return vec2f(P.rot.x * v.x + P.rot.y * v.y, -P.rot.y * v.x + P.rot.x * v.y);
}
fn toWorld(P: Prim, v: vec2f) -> vec2f {
  return vec2f(P.rot.x * v.x - P.rot.y * v.y, P.rot.y * v.x + P.rot.x * v.y);
}

/* xy = outward gradient, z = signed distance (negative inside). */
fn sdf(P: Prim, q: vec2f) -> vec3f {
  let s = select(vec2f(-1.0), vec2f(1.0), q >= vec2f(0.0));
  let w = abs(q) - P.half + P.r;
  if (w.x > 0.0 && w.y > 0.0) {
    let l = max(length(w), 1e-5);
    return vec3f(s * w / l, l - P.r);
  }
  if (w.x > w.y) { return vec3f(s.x, 0.0, w.x - P.r); }
  return vec3f(0.0, s.y, w.y - P.r);
}

/* Knurled rims ripple the outline: broad ridges, narrow grooves, the
   profile KnurledFace clips to. Returns distance and its angular slope. */
fn knurlSdf(P: Prim, q: vec2f) -> vec3f {
  let l = max(length(q), 1e-4);
  let a = atan2(q.y, q.x) * P.knurl;
  let depth = P.half.x * 0.03;
  let c = 0.5 + 0.5 * cos(a);
  let rad = P.half.x - depth * pow(c, 1.6);
  let slope = 0.8 * depth * P.knurl * pow(max(c, 1e-4), 0.6) * sin(a) / l;
  let er = q / l;
  let et = vec2f(-er.y, er.x);
  return vec3f(normalize(er - et * slope * 1.6), l - rad);
}

fn covers(P: Prim, p: vec2f) -> bool {
  if (any(p < P.clip.xy) || any(p > P.clip.zw)) { return false; }
  let q = toLocal(P, p - P.c);
  if (any(abs(q) > P.half)) { return false; }
  if (P.knurl > 0.0) {
    return knurlSdf(P, q).z <= 0.0 && length(q) > P.inner;
  }
  return sdf(P, q).z <= 0.0;
}

/* Interval of a 2D ray inside a rounded rect: the union of two boxes and
   four corner discs, whose hull it is — convex, so min/max is exact. */
fn slabSpan(o: vec2f, inv: vec2f, h: vec2f) -> vec2f {
  let a = (-h - o) * inv;
  let b = (h - o) * inv;
  let lo = min(a, b);
  let hi = max(a, b);
  return vec2f(max(lo.x, lo.y), min(hi.x, hi.y));
}
fn span(P: Prim, o: vec2f, d: vec2f) -> vec2f {
  let sd = select(vec2f(-1.0), vec2f(1.0), d >= vec2f(0.0)) * max(abs(d), vec2f(1e-6));
  let inv = 1.0 / sd;
  let outer = slabSpan(o, inv, P.half);
  if (outer.x > outer.y) { return vec2f(1.0, -1.0); }
  if (P.r < 0.75) { return outer; }
  var r = vec2f(1e9, -1e9);
  let a = slabSpan(o, inv, vec2f(P.half.x, P.half.y - P.r));
  if (a.x <= a.y) { r = vec2f(min(r.x, a.x), max(r.y, a.y)); }
  let b = slabSpan(o, inv, vec2f(P.half.x - P.r, P.half.y));
  if (b.x <= b.y) { r = vec2f(min(r.x, b.x), max(r.y, b.y)); }
  let k = P.half - P.r;
  let cx = o.x - vec4f(-k.x, k.x, -k.x, k.x);
  let cy = o.y - vec4f(-k.y, -k.y, k.y, k.y);
  let A = dot(sd, sd);
  let B = cx * sd.x + cy * sd.y;
  let disc = B * B - A * (cx * cx + cy * cy - P.r * P.r);
  let ok = disc >= vec4f(0.0);
  let sq = sqrt(max(disc, vec4f(0.0)));
  let t0 = select(vec4f(1e9), (-B - sq) / A, ok);
  let t1 = select(vec4f(-1e9), (-B + sq) / A, ok);
  r.x = min(r.x, min(min(t0.x, t0.y), min(t0.z, t0.w)));
  r.y = max(r.y, max(max(t1.x, t1.y), max(t1.z, t1.w)));
  return r;
}

struct Hit { t: f32, id: u32, n: vec3f, wall: bool }

/* Closest hit. A groove only matters to a ray that starts inside it: the
   material around it is solid up to the rim, so the ray is blocked if it
   leaves the outline before it has climbed out. */
fn trace(o: vec3f, d: vec3f, self_: u32, tmax: f32) -> Hit {
  var h = Hit(tmax, NONE, vec3f(0.0), false);
  let layer = prims[self_].layer;
  for (var i = 0u; i < tl.count; i++) {
    let id = lists[tl.start + i];
    let zb = prims[id].zb;
    let zt = prims[id].zt;
    if ((prims[id].flags & GROOVE) != 0u) {
      if (o.z >= zb - 0.01 || o.z < zt - 0.05) { continue; }
    } else if (id == self_ || zt - zb < 0.05 || (d.z >= 0.0 && zt <= o.z + 0.01)) { continue; }
    let P = prims[id];
    if (P.layer < layer) { continue; }
    if ((P.flags & GROOVE) != 0u) {
      let q = toLocal(P, o.xy - P.c);
      if (sdf(P, q).z > 0.0) { continue; }
      let ld = toLocal(P, d.xy);
      let s = span(P, q, ld);
      if (s.y > 0.0 && s.y < h.t && o.z + d.z * s.y < P.zb) {
        h.t = s.y; h.id = id; h.wall = true;
        h.n = vec3f(-toWorld(P, sdf(P, q + ld * s.y).xy), 0.0);
      }
      continue;
    }
    if (P.opacity < 1.0 && rnd() > P.opacity) { continue; }
    let dz = select(-1.0, 1.0, d.z >= 0.0) * max(abs(d.z), 1e-5);
    let ta = (P.zb - o.z) / dz;
    let tb = (P.zt - o.z) / dz;
    let zin = min(ta, tb);
    let zout = max(ta, tb);
    if (zout <= 0.01 || zin >= h.t) { continue; }
    let q = toLocal(P, o.xy - P.c);
    let ld = toLocal(P, d.xy);
    let s = span(P, q, ld);
    if (s.x > s.y) { continue; }
    // Starting inside solid means standing in a groove cut into it; the
    // groove's own rim test above decides whether the ray gets out.
    if (s.x < 0.0 && s.y > 0.0 && zin < 0.0) { continue; }
    let t0 = max(s.x, max(zin, 0.01));
    let t1 = min(s.y, zout);
    if (t0 >= t1 || t0 >= h.t) { continue; }
    h.t = t0; h.id = id; h.wall = false;
    if (zin >= s.x) { h.n = vec3f(0.0, 0.0, -sign(dz)); }
    else { h.n = vec3f(toWorld(P, sdf(P, q + ld * t0).xy), 0.0); }
  }
  return h;
}

/* Transmittance towards a light. Each blocker is tested along its OWN
   scene light's direction, as the CSS does: a shadow belongs to the light
   scope of the element casting it. With one light on the page the two
   readings are the same. */
fn visible(o: vec3f, self_: u32, jitter: vec2f) -> f32 {
  var T = 1.0;
  var last = NONE;
  var d = vec3f(0.0);
  let layer = prims[self_].layer;
  for (var i = 0u; i < tl.count; i++) {
    let id = lists[tl.start + i];
    let zb = prims[id].zb;
    let zt = prims[id].zt;
    let groove = (prims[id].flags & GROOVE) != 0u;
    if (groove) {
      if (o.z >= zb - 0.01 || o.z < zt - 0.05) { continue; }
    } else if (id == self_ || zt - zb < 0.05 || zt <= o.z + 0.01) { continue; }
    let P = prims[id];
    if (P.layer < layer) { continue; }
    if (P.light != last) { last = P.light; d = lightDir(lights[last], jitter); }
    let q = toLocal(P, o.xy - P.c);
    let ld = toLocal(P, d.xy);
    let s = span(P, q, ld);
    if (groove) {
      if (sdf(P, q).z > 0.0) { continue; }
      if (s.y > 0.0 && o.z + d.z * s.y < P.zb) { return 0.0; }
      continue;
    }
    if (s.x > s.y || (s.x < 0.0 && s.y > 0.0 && P.zb < o.z)) { continue; }
    let t0 = max(s.x, max((P.zb - o.z) / d.z, 0.01));
    let t1 = min(s.y, (P.zt - o.z) / d.z);
    if (t0 < t1) {
      if ((P.flags & GLASS) != 0u) { T *= 0.74; }
      else { T *= 1.0 - P.opacity; }
      if (T < 0.01) { return 0.0; }
    }
  }
  return T;
}

/* ---- lights -------------------------------------------------------------- */

/* The lamp as one element sees it from \`p\`. The rig's softbox is only 800mm
   away, so its bearing swings visibly across a control — but on a page it has
   to be anchored somewhere, and anchoring it to the page would send shadows
   a different way at each side of the window, which no --amb-light-* value
   says. So each element gets the rig's lamp over its own centre, and the
   swing is held to a hand's breadth on anything larger. */
fn nearLamp(P: Prim, L: Light, p: vec2f) -> Light {
  let d = p - P.c;
  let l = max(length(d), 1e-3);
  var M = L;
  M.pos = vec3f(L.pos.xy - d / l * 110.0 * tanh(l / 110.0), L.pos.z);
  return M;
}

fn lightDir(L: Light, u: vec2f) -> vec3f {
  let b = basis(normalize(L.pos));
  let k = disk(u) * L.radius;
  return normalize(L.pos + b[0] * k.x + b[1] * k.y);
}

/* The studio a specular ray sees when it leaves the page: ambient3d's white
   studio (amb_model.studio_*), and for polished surfaces, which cannot find
   it any other way, the key softbox itself. Everything bright in here hangs
   off the lamp, so a reflection moves, swells and dims as the light does. */
fn studio(L: Light, d: vec3f, sharp: f32) -> vec3f {
  let sweep = select(0.7 + 0.3 * smoothstep(-0.15, 0.0, d.z), 1.0 + 2.5 * smoothstep(0.0, 0.766, d.z), d.z >= 0.0);
  var e = L.fill * 0.32680 * sweep;
  if (sharp <= 0.0) { return e * L.tint; }

  // The softbox: a square, like the rig's, facing the page.
  let dist = length(L.pos);
  let ld = L.pos / dist;
  let c = dot(d, ld);
  if (c > 0.0) {
    let b = basis(ld);
    let side = L.radius / dist;
    let k = abs(vec2f(dot(d, b[0]), dot(d, b[1]))) / c;
    let w = max(k - side + 0.05, vec2f(0.0));
    let edge = length(w) - 0.05;
    // As bright as it must be to light the page the way it does: the same
    // key from a smaller patch of sky is a hotter highlight.
    let glare = L.key * PI / (4.0 * side * side * max(ld.z, 0.2));
    e += sharp * glare * (smoothstep(0.02, -0.02, edge)
      // Halo: what the lacquer's own faint haze scatters around it.
      + 0.035 * exp(-max(edge, 0.0) * 5.0));
  }
  // A big soft reflector across the room lifts the far edge.
  let flatLen = max(length(L.pos.xy), 1.0);
  let away = -L.pos.xy / flatLen;
  let p = d.xy / max(d.z, 0.08);
  let along = dot(p, away);
  let across = dot(p, vec2f(-away.y, away.x));
  let card = step(0.0, d.z) * smoothstep(0.75, 0.0, abs(along - 1.5)) * smoothstep(1.9, 0.3, abs(across));
  e += sharp * (L.fill + 0.6 * L.key) * 1.1 * card * smoothstep(0.0, 300.0, flatLen);
  return e * L.tint;
}

/* ---- microfacet BRDF ------------------------------------------------------ */

fn ggxD(h: vec3f, a: vec2f) -> f32 {
  let k = vec3f(h.x / a.x, h.y / a.y, h.z);
  let s = dot(k, k);
  return 1.0 / (PI * a.x * a.y * s * s);
}
fn lambda(v: vec3f, a: vec2f) -> f32 {
  let k = a * v.xy;
  return 0.5 * (sqrt(1.0 + dot(k, k) / max(v.z * v.z, 1e-5)) - 1.0);
}
/* Heitz 2018: sample the visible normals. */
fn vndf(v: vec3f, a: vec2f, u: vec2f) -> vec3f {
  let vh = normalize(vec3f(a * v.xy, v.z));
  let l2 = dot(vh.xy, vh.xy);
  var t1 = vec3f(1.0, 0.0, 0.0);
  if (l2 > 1e-7) { t1 = vec3f(-vh.y, vh.x, 0.0) / sqrt(l2); }
  let t2 = cross(vh, t1);
  var k = disk(u);
  let s = 0.5 * (1.0 + vh.z);
  k.y = (1.0 - s) * sqrt(max(0.0, 1.0 - k.x * k.x)) + s * k.y;
  let nh = k.x * t1 + k.y * t2 + sqrt(max(0.0, 1.0 - dot(k, k))) * vh;
  return normalize(vec3f(a * nh.xy, max(1e-5, nh.z)));
}
fn schlick(f0: vec3f, c: f32) -> vec3f {
  return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0);
}

/* ---- shading --------------------------------------------------------------- */

/* Windowed to the reach the CPU binned emitters with, so no tile edge shows. */
fn lampFade(r: f32) -> f32 {
  let x = clamp(1.0 - (r * r) / (130.0 * 130.0), 0.0, 1.0);
  return x * x;
}

struct Surf { pos: vec3f, n: vec3f, t: vec3f, id: u32 }

fn surface(id: u32, p: vec2f) -> Surf {
  let P = prims[id];
  let q = toLocal(P, p - P.c);
  var e = sdf(P, q);
  var tilt = 0.0;
  var z = P.zt;
  var nl = vec2f(0.0);
  if (P.knurl > 0.0) {
    e = knurlSdf(P, q);
    let into = clamp((length(q) - P.inner) / max(P.half.x - P.inner, 0.1), 0.0, 1.0);
    nl = e.xy * mix(0.35, 1.5, into);
    z = P.zt - into * into * 2.0;
  } else if ((P.flags & GROOVE) != 0u) {
    // The floor meets the wall in a small cove.
    let d = -e.z;
    nl = -e.xy * 0.9 * (1.0 - smoothstep(0.0, 1.1, d));
  } else {
    let d = -e.z;
    let w = P.bevel;
    if (d < w && w > 0.0) {
      if ((P.flags & FILLET) != 0u) {
        let x = clamp(1.0 - d / w, 0.0, 0.97);
        tilt = x / sqrt(1.0 - x * x);
        z -= w * (1.0 - sqrt(1.0 - x * x));
      } else {
        // 45 degrees, with both arrises broken so they catch a hairline.
        tilt = 1.0 * smoothstep(0.0, 0.28, 1.0 - d / w) + 0.7 * smoothstep(0.75, 1.0, 1.0 - d / w);
        z -= w - d;
      }
      nl = e.xy * tilt;
    }
  }
  nl -= P.dish * q / max(P.half, vec2f(1.0));

  // Micro-relief rides in the element's own space, so it moves with it.
  var tang = vec2f(1.0, 0.0);
  if ((P.flags & SPUN) != 0u) {
    let l = max(length(q), 0.5);
    let er = q / l;
    tang = vec2f(-er.y, er.x);
    if (P.grain > 0.0) {
      // Folded, so the pattern meets itself where the angle wraps.
      let around = abs(atan2(q.y, q.x));
      nl += er * scratch(vec2f(around * 28.0, l)) * P.grain;
      // Chatter: the tool leans a little from one pass to the next.
      nl += tang * lean(vec2f(around * 28.0, l)) * P.wave;
    }
  } else if (P.aniso > 0.0) {
    nl.y += scratch(q) * P.grain;
    // A straight grain points every groove the same way, so a dead flat plate
    // is one even grey — in Blender too. What makes brushed metal read is
    // that no real sheet is flat: it bellies a little, and each stroke of
    // the belt leans its own way. Only a lean ALONG the grain matters; the
    // lobe is far too wide across it to notice.
    let belly = vnoise(vec2f(q.x / 46.0 + 11.0, q.y / 150.0)) - 0.5;
    nl.x += (lean(q) + 3.0 * belly + 3.5 * q.x / max(P.half.x, 1.0)) * P.wave;
  } else if (P.grain > 0.0) {
    let s = q * 1.15;
    nl += (vec2f(vnoise(s), vnoise(s + vec2f(57.0, 13.0))) - 0.5) * 0.42 * P.grain;
    nl += (vec2f(vnoise(s * 2.1), vnoise(s * 2.1 + vec2f(17.0, 71.0))) - 0.5) * 0.25 * P.grain;
  }

  var n = normalize(vec3f(toWorld(P, nl), 1.0));

  // The lip of any groove cut into this face is broken too.
  for (var i = 0u; i < tl.count; i++) {
    let gid = lists[tl.start + i];
    if ((prims[gid].flags & GROOVE) == 0u || gid == id) { continue; }
    let G = prims[gid];
    if (abs(G.zb - P.zt) > 0.02) { continue; }
    let g = sdf(G, toLocal(G, p - G.c));
    if (g.z > 0.0 && g.z < 0.9) {
      n = normalize(n + vec3f(-toWorld(G, g.xy) * (1.0 - g.z / 0.9) * 0.9, 0.0));
    }
  }
  return Surf(vec3f(p, z), n, vec3f(toWorld(P, tang), 0.0), id);
}

/* What a secondary ray brings back from the page: one more bounce of key,
   a room-lit floor under it, and whatever the thing itself emits. */
fn bounce(h: Hit, o: vec3f, d: vec3f) -> vec3f {
  let P = prims[h.id];
  let L = lights[P.light];
  let c = select(P.color, P.wall, h.wall);
  let ld = normalize(L.pos);
  let ndl = max(dot(h.n, ld), 0.0);
  var key = 0.0;
  if (ndl > 0.0 && L.key > 0.0) {
    let p = o + d * h.t + h.n * 0.05;
    // Inside a groove only the wall can see out; the rim test covers it.
    key = L.key * min(ndl / ld.z, 1.6) * visible(p, h.id, rnd2());
  }
  let emit = select(P.emit, vec3f(0.0), h.wall);
  return c * (key + L.fill * 0.5) + emit;
}

fn shade(S: Surf, V: vec3f) -> vec3f {
  let P = prims[S.id];
  let far = lights[P.light];
  let L = nearLamp(P, far, S.pos.xy);
  let n = S.n;
  let o = S.pos + n * 0.02;
  let ndv = max(dot(n, V), 0.05);
  var out = P.emit;

  let diffuse = P.color * (1.0 - P.metal);
  // The painted tone already includes a paint's own broad sheen, so the base
  // lobe is kept low, and hands over entirely to a clearcoat. A metal's tone
  // carries the lamp's tint, which its reflections are about to apply again.
  let f0 = mix(vec3f(0.018 * (1.0 - min(P.clear, 1.0))), min(P.color * P.lift / max(L.tint, vec3f(0.25)), vec3f(1.0)), P.metal);
  let ar = max(P.rough * P.rough, 0.004);
  // x runs ALONG the grooves, y across them. Groove walls lean sideways, so
  // it is across that light scatters: the lobe is wide in y. (Blender's
  // Principled puts the wide axis on its tangent; referents built from real
  // grooves, ambient3d/traced_metals.py, say which is which.)
  let aspect = sqrt(1.0 - 0.9 * P.aniso);
  let a = vec2f(ar * aspect, ar / aspect);

  // Tangent frame for the anisotropic lobe.
  let T = normalize(S.t - n * dot(S.t, n));
  let B = cross(n, T);
  let v = normalize(vec3f(dot(V, T), dot(V, B), ndv));

  // Key: sample the softbox.
  let ju = rnd2();
  let ld = lightDir(L, ju);
  let ndl = dot(n, ld);
  let sharp = 1.0 - smoothstep(0.18, 0.32, P.rough);
  if (ndl > 0.0 && L.key > 0.0) {
    let vis = visible(o, S.id, ju);
    if (vis > 0.0) {
      let e = L.key * ndl / normalize(L.pos).z * vis;
      out += diffuse * e;
      // Paint keeps the even tone the CSS gives it; a highlight also takes
      // the lamp's falloff across the face.
      let fall = pow(length(far.pos) / length(L.pos), 3.0);
      if (sharp < 1.0) {
        let l = vec3f(dot(ld, T), dot(ld, B), ndl);
        let h = normalize(v + l);
        let sp = ggxD(h, a) / (4.0 * v.z * l.z * (1.0 + lambda(v, a) + lambda(l, a)));
        out += schlick(f0, dot(v, h)) * min(sp * PI, 14.0) * e * fall * (1.0 - sharp) * L.tint;
      }
    }
  }

  // Emitters: one, picked in proportion to roughly what it can deliver here.
  let ec = tl.emitCount & 0xffffu;
  if (ec > 0u) {
    var total = 0.0;
    var eid = NONE;
    var ew = 0.0;
    var u = rnd();
    for (var i = 0u; i < ec; i++) {
      let id = lists[tl.emitStart + i];
      if (id == S.id) { continue; }
      let away = max(abs(toLocal(prims[id], o.xy - prims[id].c)) - prims[id].half, vec2f(0.0));
      let e = prims[id].emit;
      let w = (e.x + e.y + e.z) * prims[id].half.x * prims[id].half.y * lampFade(length(away)) / (dot(away, away) + 60.0);
      if (w <= 0.0) { continue; }
      total += w;
      // Weighted reservoir of one, recycling the random number.
      let k = w / total;
      if (u < k) { eid = id; ew = w; u = u / k; }
      else { u = (u - k) / (1.0 - k); }
    }
    if (eid != NONE) {
      let E = prims[eid];
      let k = rnd2() * 2.0 - 1.0;
      // Lamps are domes, not decals, so they are sampled a little above the
      // face that carries them; a lit groove shines from its mouth.
      let dome = min(E.half.x, E.half.y);
      let ez = select(E.zt + min(dome * 0.7, 5.0) + 0.6, E.zb + 2.6, (E.flags & GROOVE) != 0u);
      let ep = vec3f(E.c + toWorld(E, k * E.half * 0.9), ez);
      let to = ep - o;
      let r2 = dot(to, to);
      let r = sqrt(r2);
      let ed = to / r;
      let c = dot(n, ed);
      if (c > 0.0) {
        let area = 4.0 * E.half.x * E.half.y * mix(1.0, 0.785, clamp(E.r / max(dome, 0.1), 0.0, 1.0));
        let blk = trace(o, ed, S.id, r - 0.5);
        if (blk.id == NONE || blk.id == eid || (prims[blk.id].flags & GLASS) != 0u) {
          let g = min(area * c / (PI * (r2 + 20.0)), 0.8) * lampFade(r) * total / ew;
          out += (diffuse + f0 * 0.6) * E.emit * min(g, 6.0);
        }
      }
    }
  }

  // Indirect: choose a lobe, trace it.
  let F = schlick(f0, ndv);
  let ps = clamp(max(F.x, max(F.y, F.z)) * 1.4 + (1.0 - P.rough) * 0.25, 0.12, 0.85);
  if (rnd() < ps) {
    let h = vndf(v, a, rnd2());
    let l = reflect(-v, h);
    if (l.z > 0.0) {
      let d = normalize(T * l.x + B * l.y + n * l.z);
      let w = schlick(f0, dot(v, h)) * (1.0 + lambda(v, a)) / (1.0 + lambda(v, a) + lambda(l, a));
      let hit = trace(o, d, S.id, 400.0);
      var Li: vec3f;
      if (hit.id != NONE) { Li = bounce(hit, o, d); }
      else { Li = studio(L, d, sharp); }
      out += w * min(Li, vec3f(18.0)) / ps;
    }
  } else {
    let u = rnd2();
    let k = disk(u);
    let l = vec3f(k, sqrt(max(0.0, 1.0 - u.x)));
    let d = basis(n) * l;
    let hit = trace(o, d, S.id, 400.0);
    var Li: vec3f;
    if (hit.id != NONE) { Li = bounce(hit, o, d); }
    else { Li = vec3f(L.fill); }
    out += diffuse * Li / (1.0 - ps);
  }

  // Clearcoat, over anything glossy: a thin mirror that sees the studio.
  if (P.clear > 0.0) {
    // The coat pools into a crown of its own, over a body that stays flat.
    let q = toLocal(P, S.pos.xy - P.c) / max(P.half, vec2f(1.0));
    let nc = normalize(vec3f(n.xy / max(n.z, 0.1) + toWorld(P, q * P.crown), 1.0));
    let r = reflect(-V, nc);
    // Past the horizon the studio's own floor answers, so no edge shows.
    var hit = Hit(300.0, NONE, vec3f(0.0), false);
    if (r.z > 0.0) { hit = trace(o, r, S.id, 300.0); }
    var Li: vec3f;
    if (hit.id != NONE) { Li = bounce(hit, o, r); }
    else { Li = studio(L, r, 1.0); }
    out += min(Li, vec3f(40.0)) * schlick(vec3f(0.05), max(dot(nc, V), 0.05)).x * P.clear;
  }
  return out;
}

/* Topmost visible slab. The list is in CSS paint order, so the last one
   covering the pixel wins — the order the reader already sees. */
fn pick(p: vec2f, below: u32) -> u32 {
  for (var i = below; i > 0u; i--) {
    let id = lists[tl.start + i - 1u];
    if ((prims[id].flags & UNSEEN) != 0u) { continue; }
    if (covers(prims[id], p)) {
      if (prims[id].opacity < 1.0 && rnd() > prims[id].opacity) { continue; }
      return i;
    }
  }
  return 0u;
}

fn radiance(p0: vec2f) -> vec3f {
  var p = p0;
  var thr = vec3f(1.0);
  var out = vec3f(0.0);
  var from_ = tl.count;
  let V = normalize(vec3f(F.eye - p0, F.eyeZ));
  for (var depth = 0; depth < 3; depth++) {
    let slot = pick(p, from_);
    if (slot == 0u) { return out; }
    let id = lists[tl.start + slot - 1u];
    let P = prims[id];
    let S = surface(id, p);
    if ((P.flags & GLASS) == 0u) { return out + thr * shade(S, V); }

    // Frosted slab: a coat that reflects the room, a lit veil, and a rough
    // refraction of whatever really lies underneath.
    let L = lights[P.light];
    let fr = schlick(vec3f(0.05), dot(S.n, V)).x;
    let rd = reflect(-V, normalize(S.n + vec3f(disk(rnd2()) * 0.09, 0.0)));
    if (rd.z > 0.0) {
      let hit = trace(S.pos, rd, id, 300.0);
      if (hit.id == NONE) { out += thr * fr * min(studio(L, rd, 0.8), vec3f(12.0)); }
      else { out += thr * fr * bounce(hit, S.pos, rd); }
    }
    let ju = rnd2();
    let ld = lightDir(L, ju);
    let lit = max(dot(S.n, ld), 0.0) / normalize(L.pos).z * L.key * visible(S.pos, id, ju) + L.fill;
    out += thr * P.color * P.alpha * lit + thr * P.emit;
    thr *= (1.0 - P.alpha) * (1.0 - fr);
    // Refraction through the bevel bends the backdrop; frost scatters it.
    let gap = max(P.zt - P.zb, 0.5);
    p = p - S.n.xy * gap * 0.85 + disk(rnd2()) * P.scatter;
    from_ = slot - 1u;
  }
  return out;
}

/* Round to half precision by coin toss. Left to the hardware, every update
   of a long running mean rounds the same way, and a converged area drifts
   visibly away from one that was just reset beside it. */
fn toHalf(c: vec3f) -> vec3f {
  let x = max(c, vec3f(6.2e-5));
  let ulp = exp2(floor(log2(x)) - 10.0);
  let u = rnd2();
  return floor(x / ulp + vec3f(u, fract(u.x + u.y))) * ulp;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let px = vec2i(gid.xy);
  if (any(vec2f(gid.xy) >= F.size)) { return; }
  let centre = F.origin + (vec2f(gid.xy) + 0.5) / F.scale;
  let tc = vec2u(clamp((centre - F.origin) / F.tile, vec2f(0.0), vec2f(f32(F.tileCols - 1u), f32(F.tileRows - 1u))));
  tl = tiles[tc.y * F.tileCols + tc.x];

  // History, with the count of samples behind it in alpha.
  var hist = vec4f(0.0);
  let hp = px + F.shift;
  if (F.history == 1u && all(hp >= vec2i(0)) && all(vec2f(hp) < F.size)) {
    hist = textureLoad(historyIn, hp, 0);
  }
  if ((tl.emitCount & EMIT_RESET) != 0u) { hist.a = min(hist.a, f32(3u * F.spp)); }

  // Guides for the denoiser: unjittered normal and identity.
  seed = 1u; dim = 0u; sampleIndex = 0u;
  let g = pick(centre, tl.count);
  if (g > 0u) {
    let id = lists[tl.start + g - 1u];
    let s = surface(id, centre);
    textureStore(guideOut, px, vec4f(s.n.xy, f32(id & 1023u), s.pos.z));
  } else {
    textureStore(guideOut, px, vec4f(0.0, 0.0, -1.0, 0.0));
  }

  if (hist.a >= F.maxSamples) {
    textureStore(historyOut, px, hist);
    return;
  }

  let abs_ = vec2u(vec2i(floor(F.origin * F.scale + 0.5)) + px + vec2i(1 << 16u));
  seed = pcg(abs_.x + pcg(abs_.y));
  var sum = vec3f(0.0);
  for (var i = 0u; i < F.spp; i++) {
    sampleIndex = F.frame + i;
    dim = 0u;
    let p = F.origin + (vec2f(gid.xy) + rnd2()) / F.scale;
    let c = radiance(p);
    // NaN guard, and a firefly clamp well above any real highlight.
    if (all(c == c)) { sum += min(c, vec3f(24.0)); }
  }
  let mean = sum / f32(F.spp);
  // Linearly growing weights: what was on screen before a change is
  // forgotten quadratically rather than lingering as a ghost.
  let s = f32(F.spp);
  let a = select(2.0 * s / (hist.a + 2.0 * s), 1.0, hist.a < 1.0);
  textureStore(historyOut, px, vec4f(toHalf(mix(hist.rgb, mean, a)), hist.a + f32(F.spp)));
}
`;

/** Edge-avoiding à-trous wavelet. Fades itself out as samples accumulate:
 *  a converged pixel passes through untouched. */
export const denoiseWGSL = /* wgsl */ `
${common}
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<uniform> stepSize: vec4u;
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var guide: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;

fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (any(vec2f(gid.xy) >= F.size)) { return; }
  let p = vec2i(gid.xy);
  let c = textureLoad(src, p, 0);
  let keep = 1.0 - smoothstep(20.0, 110.0, c.a);
  if (keep <= 0.0) { textureStore(dst, p, c); return; }
  let g = textureLoad(guide, p, 0);
  let hi = vec2i(F.size) - 1;
  var k = array<f32, 3>(0.375, 0.25, 0.0625);
  let l0 = lum(c.rgb);
  let sigma = (0.06 + 0.7 * l0) / sqrt(max(c.a * 0.5, 1.0)) + 0.004;
  var sum = c.rgb * k[0] * k[0];
  var wsum = k[0] * k[0];
  let s = i32(stepSize.x);
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      if (x == 0 && y == 0) { continue; }
      let q = clamp(p + vec2i(x, y) * s, vec2i(0), hi);
      let gq = textureLoad(guide, q, 0);
      if (gq.z != g.z) { continue; }
      let dn = gq.xy - g.xy;
      let cq = textureLoad(src, q, 0).rgb;
      let dl = (lum(cq) - l0) / sigma;
      let w = k[abs(x)] * k[abs(y)] * exp(-dot(dn, dn) * 60.0 - dl * dl * 0.5);
      sum += cq * w;
      wsum += w;
    }
  }
  textureStore(dst, p, vec4f(mix(c.rgb, sum / wsum, keep), c.a));
}
`;

/** Lens bloom at quarter resolution: a bright pass, then two blurs. */
export const bloomWGSL = /* wgsl */ `
${common}
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<uniform> mode: vec4u;
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let size = vec2i(textureDimensions(dst));
  let p = vec2i(gid.xy);
  if (any(p >= size)) { return; }
  if (mode.x == 0u) {
    let hi = vec2i(textureDimensions(src)) - 1;
    var c = vec3f(0.0);
    for (var y = 0; y < 4; y++) {
      for (var x = 0; x < 4; x++) {
        let s = textureLoad(src, min(p * 4 + vec2i(x, y), hi), 0).rgb;
        // Only what outshines paper in THIS room: a lamp too weak to flare by
        // day does at night.
        let k = smoothstep(1.0, 1.7, 1.0 / clamp(F.adapt * 1.6, 0.35, 1.0) * max(s.r, max(s.g, s.b)));
        c += min(s, vec3f(6.0)) * k;
      }
    }
    textureStore(dst, p, vec4f(c / 16.0, 1.0));
    return;
  }
  let dir = select(vec2i(0, 1), vec2i(1, 0), mode.x == 1u);
  let sigma = max(2.2 * F.scale, 1.0);
  let r = min(i32(ceil(sigma * 2.5)), 14);
  var c = vec3f(0.0);
  var ws = 0.0;
  for (var i = -r; i <= r; i++) {
    let w = exp(-f32(i * i) / (2.0 * sigma * sigma));
    c += textureLoad(src, clamp(p + dir * i, vec2i(0), size - 1), 0).rgb * w;
    ws += w;
  }
  textureStore(dst, p, vec4f(c / ws, 1.0));
}
`;

/** To the display: identity up to paper white so tones match the CSS, then
 *  a shoulder into SDR — or, on an HDR display, into its real headroom. */
export const presentWGSL = /* wgsl */ `
${common}
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var bloom: texture_2d<f32>;
@group(0) @binding(3) var samp: sampler;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0);
}

fn encode(c: vec3f) -> vec3f {
  return select(1.055 * pow(max(c, vec3f(1e-6)), vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308));
}

@fragment
fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  var c = textureLoad(src, vec2i(pos.xy), 0).rgb;
  c += textureSampleLevel(bloom, samp, pos.xy / F.size, 0.0).rgb * F.bloom;
  let knee = select(1.0, 0.86, F.headroom <= 1.0);
  let room = max(F.headroom - knee, 0.14);
  // By peak, not per channel, so a bright green lamp stays green; then let
  // the very brightest burn a little towards white, as film and eyes do.
  let m = max(c.r, max(c.g, c.b));
  if (m > knee) {
    let t = knee + room * (1.0 - exp(-(m - knee) / room));
    c = mix(c * (t / m), vec3f(t), 0.3 * (1.0 - exp(-(m - t) * 0.2)));
  }
  c = encode(c);
  let n = fract(52.9829189 * fract(dot(pos.xy, vec2f(0.06711056, 0.00583715))));
  return vec4f(c + (n - 0.5) / 255.0, 1.0);
}
`;
