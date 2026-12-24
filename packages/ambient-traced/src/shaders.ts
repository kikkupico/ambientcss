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

export const PRIM_FLOATS = 52;
export const LIGHT_FLOATS = 44;
export const FRAME_BYTES = 96;

/** What a frosted pane lets through to its own shadow: of the lamp, and of
 *  everything else. Fitted against the rig's glass frames (fit/rig.py). */
export const GLASS_KEY = 0.8;
export const GLASS_FILL = 1;

export const FLAG = {
  glass: 1,
  groove: 2,
  fillet: 4,
  spun: 8,
  /** Casts, but is not itself drawn (an .ambient box with no paint). */
  unseen: 16,
  /** Its round-over is bare metal. */
  rim: 32,
  /** Print: shows its own colour whatever the light. */
  ink: 64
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
  spec: f32, inner: f32, crown: f32, frost: f32,
  band: vec2f, rimRough: f32, pad0: f32,
  rim: vec3f, pad1: f32,
  reach: vec4f,       // where the shadows it casts are followed to
}

struct Light {
  pos: vec3f, radius: f32,
  tint: vec3f, key: f32,
  fill: f32,
  studio: f32,        // 1: lit by \`lamps\`; 0: by the softbox at \`pos\`
  span: f32, level: f32,
  anchor: vec2f, axis: vec2f,
  low: f32, high: f32, across: f32, pad0: f32,
  lamps: array<Lamp, 3>,
}

/* One lamp of the v4 studio, in the rig's frame: x across, y towards the lamp,
   z up from the lit face. */
struct Lamp { at: vec2f, half: vec2f, up: vec2f, rad: f32, area: f32 }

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
const RIM = 32u;
const INK = 64u;
/* --amb-albedo is a metal's painted tone; aluminium's .49 stands for the .91
   it really reflects (ambient3d/traced_materials.py). */
const METAL = 0.91 / 0.49;
const GLASS_KEY = ${GLASS_KEY};
const GLASS_FILL = ${GLASS_FILL};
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

/* ---- micro-relief: Blender's Noise Texture, bit for bit --------------------

   Perlin fBm at the settings of amb_params._height_field (Detail 2,
   Roughness .6, and the node's default Scale of 5), hashed as Cycles does,
   so a plate here carries the same grain as the same plate in the rig. */

fn rotl(x: u32, k: u32) -> u32 { return (x << k) | (x >> (32u - k)); }
fn hash3(p: vec3i) -> u32 {
  let k = vec3u(p);
  let i = 0xdeadbeefu + 12u + 13u;
  var a = i + k.x; var b = i + k.y; var c = i + k.z;
  c ^= b; c -= rotl(b, 14u);
  a ^= c; a -= rotl(c, 11u);
  b ^= a; b -= rotl(a, 25u);
  c ^= b; c -= rotl(b, 16u);
  a ^= c; a -= rotl(c, 4u);
  b ^= a; b -= rotl(a, 14u);
  c ^= b; c -= rotl(b, 24u);
  return c;
}
fn grad3(hash: u32, p: vec3f) -> f32 {
  let h = hash & 15u;
  let u = select(p.y, p.x, h < 8u);
  let vt = select(p.z, p.x, h == 12u || h == 14u);
  let v = select(vt, p.y, h < 4u);
  return select(u, -u, (h & 1u) != 0u) + select(v, -v, (h & 2u) != 0u);
}
fn perlin(p: vec3f) -> f32 {
  let i = vec3i(floor(p));
  let f = fract(p);
  let w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var c: array<f32, 8>;
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1u) & 1, (k >> 2u) & 1);
    c[k] = grad3(hash3(i + o), f - vec3f(o));
  }
  let x = mix(vec4f(c[0], c[2], c[4], c[6]), vec4f(c[1], c[3], c[5], c[7]), w.x);
  let y = mix(x.xz, x.yw, w.y);
  return 0.982 * mix(y.x, y.y, w.z);
}
fn height(p: vec3f) -> f32 {
  let q = p * 5.0;
  return 0.5 + 0.5 * (perlin(q) + 0.6 * perlin(q * 2.0) + 0.36 * perlin(q * 4.0)) / 1.96;
}

/* The finish's height field at a point in the element's own mm. GRAIN_ALONG
   40, GRAIN_ACROSS and BLAST_PERIOD 2.5, GRAIN_REPR_RADIUS 28; z is the top
   of the rig's plate, which the 3D noise also reads. Blender's y points up. */
fn relief(P: Prim, q: vec2f) -> f32 {
  let p = vec2f(q.x, -q.y);
  if ((P.flags & SPUN) != 0u) { return height(vec3f(atan2(p.y, p.x) * 28.0 / 40.0, length(p) / 2.5, 0.0)); }
  if (P.aniso > 0.0) { return height(vec3f(p.x / 40.0, p.y / 2.5, 0.15)); }
  return height(vec3f(p, 0.15) / 2.5);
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

/* Shadows are followed as far as the CPU listed their caster; they fade out over
   the last of that, or the tile grid would show. */
fn within(P: Prim, p: vec2f) -> f32 {
  let m = min(p - P.reach.xy, P.reach.zw - p);
  return clamp(min(m.x, m.y) / 12.0, 0.0, 1.0);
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
    let solid = P.opacity * within(P, o.xy);
    if (solid < 1.0 && rnd() > solid) { continue; }
    if ((P.flags & GLASS) != 0u && rnd() < GLASS_FILL) { continue; }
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
  return visibleTo(o, self_, jitter, lightDir(lights[prims[self_].light], jitter));
}
fn visibleTo(o: vec3f, self_: u32, jitter: vec2f, towards: vec3f) -> f32 {
  var T = 1.0;
  var last = NONE;
  var d = towards;
  let studio = lights[prims[self_].light].studio > 0.5;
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
    if (!studio && P.light != last) {
      last = P.light;
      if (lights[last].studio > 0.5) { d = towards; } else { d = lightDir(lights[last], jitter); }
    }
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
      if ((P.flags & GLASS) != 0u) {
        // Under a resting pane the shading is part of its measured transfer;
        // it becomes a shadow of its own as the pane lifts off.
        T *= select(GLASS_KEY, mix(1.0, GLASS_KEY, clamp((P.zb - o.z) / 4.0, 0.0, 1.0)), s.x < 0.0);
      }
      else { T *= 1.0 - P.opacity * within(P, o.xy); }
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

/* The softbox's own axes: square to the page's centre, its up edge towards
   +z, which is how the rig's Track To constraint rolls it. */
fn lampAxes(ld: vec3f) -> mat2x3f {
  let flat_ = length(ld.xy);
  if (flat_ < 1e-3) { return mat2x3f(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0)); }
  let x = vec3f(-ld.y, ld.x, 0.0) / flat_;
  return mat2x3f(x, cross(ld, x));
}

/* Mean height of the lamp's direction, over its four Gauss points: what a level
   face receives, and so what the key is normalised by. */
fn lampLevel(L: Light) -> f32 {
  let b = lampAxes(normalize(L.pos));
  let x = b[0] * L.radius * 0.57735;
  let y = b[1] * L.radius * 0.57735;
  return 0.25 * (normalize(L.pos + x + y).z + normalize(L.pos + x - y).z + normalize(L.pos - x + y).z + normalize(L.pos - x - y).z);
}

fn lightDir(L: Light, u: vec2f) -> vec3f {
  let b = lampAxes(normalize(L.pos));
  let k = (u * 2.0 - 1.0) * L.radius;
  return normalize(L.pos + b[0] * k.x + b[1] * k.y);
}

/* ---- the v4 studio: a softbox and two strips, ambient3d/v4/stage.py ------- */

/* Where a point stands under the lamps. The fade ends where the CSS's does. */
fn stand(L: Light, p: vec3f) -> vec3f {
  let r = p.xy - L.anchor;
  return vec3f(clamp(dot(r, vec2f(-L.axis.y, L.axis.x)), -L.across, L.across),
               clamp(dot(r, L.axis), L.low * L.span, L.high * L.span), p.z - L.level);
}
fn toRig(L: Light, v: vec3f) -> vec3f { return vec3f(dot(v.xy, vec2f(-L.axis.y, L.axis.x)), dot(v.xy, L.axis), v.z); }
fn fromRig(L: Light, v: vec3f) -> vec3f { return vec3f(vec2f(-L.axis.y, L.axis.x) * v.x + L.axis * v.y, v.z); }

/* The odds of sampling each lamp: about what each gives this surface. */
fn lampOdds(L: Light, q: vec3f, n: vec3f) -> vec3f {
  var w = vec3f(0.0);
  for (var i = 0; i < 3; i++) {
    let B = L.lamps[i];
    let to = vec3f(0.0, B.at) - q;
    let r2 = dot(to, to);
    let d = to / sqrt(r2);
    w[i] = B.rad * B.area * max(dot(n, d), 0.04) * max(-dot(d, vec3f(0.0, B.up.y, -B.up.x)), 0.02) / r2;
  }
  return w / max(w.x + w.y + w.z, 1e-9);
}

struct LampRay { d: vec3f, rad: f32, pdf: f32 }
fn sampleLamps(L: Light, p: vec3f, n: vec3f) -> LampRay {
  let q = stand(L, p);
  let odds = lampOdds(L, q, toRig(L, n));
  let pickLamp = rnd();
  var i = 0;
  if (pickLamp > odds.x) { i = select(2, 1, pickLamp <= odds.x + odds.y); }
  let B = L.lamps[i];
  let k = rnd2() * 2.0 - 1.0;
  let to = vec3f(k.x * B.half.x, B.at + B.up * k.y * B.half.y) - q;
  let r2 = dot(to, to);
  let d = to / sqrt(r2);
  let c = -dot(d, vec3f(0.0, B.up.y, -B.up.x));
  if (c <= 1e-4) { return LampRay(vec3f(0.0, 0.0, 1.0), 0.0, 1.0); }
  return LampRay(fromRig(L, d), B.rad, odds[i] * r2 / (c * B.area));
}

/* What a ray that leaves the page sees of the lamps, weighed against the chance
   that sampleLamps found the same light (\`pdf\` is the ray's own). */
fn seeLamps(L: Light, p: vec3f, n: vec3f, dir: vec3f, pdf: f32) -> f32 {
  let q = stand(L, p);
  let d = toRig(L, dir);
  let odds = lampOdds(L, q, toRig(L, n));
  var best = 1e9;
  var e = 0.0;
  for (var i = 0; i < 3; i++) {
    let B = L.lamps[i];
    let f = vec3f(0.0, B.up.y, -B.up.x);
    let c = -dot(d, f);
    if (c <= 1e-4) { continue; }
    let to = vec3f(0.0, B.at) - q;
    let t = -dot(to, f) / c;
    if (t <= 0.0 || t >= best) { continue; }
    let h = d * t - to;
    if (abs(h.x) > B.half.x || abs(dot(h.yz, B.up)) > B.half.y) { continue; }
    best = t;
    e = B.rad * pdf / (pdf + odds[i] * t * t / (c * B.area));
  }
  return e;
}

/* Lamp light a matte surface gives back, per unit of paint. */
fn keyOn(L: Light, p: vec3f, n: vec3f, id: u32) -> f32 {
  if (L.studio > 0.5) {
    let s = sampleLamps(L, p, n);
    let c = dot(n, s.d);
    if (c <= 0.0 || s.rad <= 0.0) { return 0.0; }
    return s.rad * c / (PI * s.pdf) * visibleTo(p, id, vec2f(0.5), s.d);
  }
  let ju = rnd2();
  let ld = lightDir(L, ju);
  let c = dot(n, ld);
  if (c <= 0.0 || L.key <= 0.0) { return 0.0; }
  return L.key * c / lampLevel(L) * visible(p, id, ju);
}
fn room(L: Light, z: f32) -> f32 {
  if (L.studio > 0.5) { return L.fill; }
  return L.fill * sky(z);
}

/* ambient3d's white studio (amb_model.studio_profile and studio_norm),
   relative to the fill an open, level face receives. */
fn sky(z: f32) -> f32 {
  return 0.32680 * select(0.7 + 0.3 * smoothstep(-0.15, 0.0, z), 1.0 + 2.5 * smoothstep(0.0, 0.766, z), z >= 0.0);
}

/* What a specular ray sees when it leaves the page. The lamp itself is only
   in view of lobes too tight to be lit by sampling it. */
fn studio(L: Light, d: vec3f, lamp: bool) -> vec3f {
  var e = L.fill * sky(d.z);
  if (lamp) {
    let dist = length(L.pos);
    let ld = L.pos / dist;
    let c = dot(d, ld);
    let side = L.radius / dist;
    if (c > 0.0 && all(abs(d * lampAxes(ld)) < vec2f(side * c))) {
      // As bright as it must be to light the page the way it does.
      e += L.key * PI / (4.0 * side * side * max(ld.z, 0.05));
    }
  }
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

/* Light a rough lobe loses by following each ray through one bounce only,
   as a function of alpha and view angle (a least-squares fit to a sampled
   table, within 0.06). Principled's multiscatter GGX puts it back. */
fn lobeLoss(a: f32, mu: f32) -> f32 {
  let m = vec3f(1.0, mu, mu * mu);
  return clamp(a * (dot(vec3f(0.876, -0.548, -0.424), m) + a * (dot(vec3f(-1.873, 4.98, -1.139), m) + a * dot(vec3f(1.184, -3.5, 1.114), m))), 0.0, 0.8);
}

/* ---- shading --------------------------------------------------------------- */

/* Windowed to the reach the CPU binned emitters with, so no tile edge shows. */
fn lampFade(r: f32) -> f32 {
  let x = clamp(1.0 - (r * r) / (130.0 * 130.0), 0.0, 1.0);
  return x * x;
}

struct Surf { pos: vec3f, n: vec3f, t: vec3f, id: u32, rim: bool, edge: bool }

fn surface(id: u32, p: vec2f) -> Surf {
  let P = prims[id];
  let q = toLocal(P, p - P.c);
  var e = sdf(P, q);
  var tilt = 0.0;
  var z = P.zt;
  var nl = vec2f(0.0);
  var rim = false;
  var edge = false;
  if (P.knurl > 0.0) {
    e = knurlSdf(P, q);
    let into = clamp((length(q) - P.inner) / max(P.half.x - P.inner, 0.1), 0.0, 1.0);
    nl = e.xy * mix(0.35, 1.5, into);
    z = P.zt - into * into * 2.0;
  } else if ((P.flags & GROOVE) != 0u) {
    nl = vec2f(0.0);
  } else {
    let d = -e.z;
    let w = P.bevel;
    if (d < w && w > 0.0) {
      edge = true;
      rim = (P.flags & RIM) != 0u;
      if ((P.flags & FILLET) != 0u) {
        let x = clamp(1.0 - d / w, 0.0, 0.999);
        tilt = x / sqrt(1.0 - x * x);
        z -= w * (1.0 - sqrt(1.0 - x * x));
      } else {
        tilt = 1.0;
        z -= w - d;
      }
      nl = e.xy * tilt;
    }
  }
  if (!rim) { nl -= P.dish * q / max(P.half, vec2f(1.0)); }

  // Micro-relief rides in the element's own space, so it moves with it.
  var tang = vec2f(1.0, 0.0);
  if ((P.flags & SPUN) != 0u) { tang = vec2f(-q.y, q.x) / max(length(q), 1e-3); }
  if (P.grain > 0.0) {
    // Blender's Bump node: P.grain is its Distance in mm.
    let h = relief(P, q);
    let g = vec2f(relief(P, q + vec2f(0.025, 0.0)), relief(P, q + vec2f(0.0, 0.025))) - h;
    nl -= g / 0.025 * P.grain;
  }
  let n = normalize(vec3f(toWorld(P, nl), 1.0));
  return Surf(vec3f(p, z), n, vec3f(toWorld(P, tang), 0.0), id, rim, edge);
}

/* A ray heading down past the element lands on whatever is drawn there. */
fn ground(o: vec3f, d: vec3f, self_: u32, drop: f32) -> vec3f {
  let p = o.xy + d.xy / max(-d.z, 0.02) * drop;
  var k = pick(p, tl.count);
  if (k > 0u && lists[tl.start + k - 1u] == self_) { k = pick(p, k - 1u); }
  if (k == 0u) { return vec3f(0.0); }
  let id = lists[tl.start + k - 1u];
  let G = prims[id];
  let L = lights[G.light];
  if (L.studio > 0.5) { return G.color * (keyOn(L, vec3f(p, G.zt + 0.02), vec3f(0.0, 0.0, 1.0), id) + L.fill) + G.emit; }
  return G.color * (L.key * visible(vec3f(p, G.zt + 0.02), id, rnd2()) + L.fill) + G.emit;
}

/* The last thing a path sees: lit by the lamp, and by half of an open sky. */
fn terminal(h: Hit, o: vec3f, d: vec3f) -> vec3f {
  let P = prims[h.id];
  let L = lights[P.light];
  let c = select(P.color, P.wall, h.wall);
  if (L.studio > 0.5) { return c * (keyOn(L, o + d * h.t + h.n * 0.05, h.n, h.id) + L.fill * 0.5) + select(P.emit, vec3f(0.0), h.wall); }
  let ld = normalize(L.pos);
  let ndl = max(dot(h.n, ld), 0.0);
  var key = 0.0;
  if (ndl > 0.0) { key = L.key * ndl / ld.z * visible(o + d * h.t + h.n * 0.05, h.id, rnd2()); }
  return c * (key + L.fill * 0.5) + select(P.emit, vec3f(0.0), h.wall);
}

/* What a secondary ray brings back from the page: lamp, and one more bounce. */
fn bounce(h: Hit, o: vec3f, d: vec3f) -> vec3f {
  let P = prims[h.id];
  let L = lights[P.light];
  let c = select(P.color, P.wall, h.wall);
  let p = o + d * h.t + h.n * 0.05;
  var e = vec3f(keyOn(L, p, h.n, h.id));
  let u = rnd2();
  let d2 = basis(h.n) * vec3f(disk(u), sqrt(max(0.0, 1.0 - u.x)));
  let h2 = trace(p, d2, h.id, 400.0);
  if (h2.id != NONE) { e += terminal(h2, p, d2); }
  else if (d2.z < 0.0) { e += ground(p, d2, h.id, max(p.z - P.zb, 0.1)); }
  else { e += room(L, d2.z); }
  return c * e + select(P.emit, vec3f(0.0), h.wall);
}

/* What a gloss face mirrors, on a white card's scale: the window of
   ambient3d/v4/stage.py (\`window\`), which the CSS draws as --_glare. It stays where
   it is whatever the lamp does. The face is crowned, 6 degrees at the rim whatever
   its size, so where it looks depends only on how far across the part a point is. */
fn mirrored(P: Prim, S: Surf) -> f32 {
  // A dome (dish < 0) is a stronger mirror, a dish one that turns the picture over.
  let k = select(1.0 - 9.51 * P.dish, min(vec2f(-1.0), -9.51 * P.dish), P.dish > vec2f(0.0));
  // It curves alike both ways, so the bands lean the same on a wide panel as on a square one.
  let g = k * vec2f(-0.906, -0.423);
  let q = dot(clamp(toLocal(P, S.pos.xy - P.c), -P.half, P.half), g) * (abs(g.x) + abs(g.y)) / max(dot(P.half, abs(g)), 1.0);
  let box = select(mix(2.7, 0.4, clamp((q - 0.04) / 1.36, 0.0, 1.0)), 0.4 * clamp(2.4 - q, 0.0, 1.0), q > 1.4);
  return box * smoothstep(0.0, 0.08, q) + 1.05 * smoothstep(-0.4, -0.32, q) * (1.0 - smoothstep(-0.16, -0.08, q));
}

/* Cycles' own two corrections for a bumped normal on a flat face: diffuse light
   fades out before the true horizon (bump_shadowing_term), and a facet may not lean
   so far that it mirrors the viewer into the face (ensure_valid_specular_
   reflection; exact for the rig's flat-on view, slope 1 is that limit). */
fn bumpShade(P: Prim, n: vec3f, l: vec3f) -> f32 {
  if (P.grain <= 0.0) { return 1.0; }
  let g = l.z / max(dot(n, l) * n.z, 1e-4);
  if (g >= 1.0) { return 1.0; }
  if (g <= 0.0) { return 0.0; }
  return g + g * g - g * g * g;
}
fn bumpMirror(P: Prim, n: vec3f) -> vec3f {
  let k = length(n.xy) / max(n.z, 1e-3);
  if (P.grain <= 0.0 || k <= 0.99) { return n; }
  return normalize(vec3f(n.xy / length(n.xy) * 0.99, 1.0));
}

fn shade(S: Surf, eye: vec3f) -> vec3f {
  var P = prims[S.id];
  // Ink is its own colour, whatever the light.
  if (P.spec <= 0.0 && P.metal <= 0.0 && all(P.color <= vec3f(0.0))) { return P.emit; }
  let far = lights[P.light];
  let studio_ = far.studio > 0.5;
  var L = far;
  if (!studio_) { L = nearLamp(P, far, S.pos.xy); }
  // The v4 rig's camera looks straight down.
  let V = select(eye, vec3f(0.0, 0.0, 1.0), studio_);
  if (S.rim) { P.color = P.rim; P.metal = 1.0; P.rough = P.rimRough; P.aniso = 0.0; P.grain = 0.0; }
  let n = S.n;
  let o = S.pos + n * 0.02;
  var out = P.emit;

  // Blender's Principled: IOR 1.5 at specular level .5 is F0 .04, and the
  // diffuse base gets what the specular layer lets through. A metal's tone
  // carries the lamp's tint, which its reflections are about to apply again.
  let gn = bumpMirror(P, S.n);
  let f0 = mix(vec3f(0.04 * P.spec), min(P.color * select(METAL, 1.0, S.rim) / max(L.tint, vec3f(0.25)), vec3f(1.0)), P.metal);
  let glossy = max(P.spec, P.metal) > 0.0;
  // Gloss mirrors the room and its window, never the lamp itself.
  let coat = P.crown > 0.0 && !S.rim;
  if (coat) { out += 0.04 * P.crown * far.key / 0.6396 * mirrored(P, S) * far.tint; }
  let gdv = max(dot(gn, V), 0.03);
  let F = select(vec3f(0.0), schlick(f0, gdv), glossy);
  let diffuse = P.color * (1.0 - P.metal) * (1.0 - max(F.x, max(F.y, F.z)) * step(P.metal, 0.5));

  let ar = max(P.rough * P.rough, 0.002);
  // x runs ALONG the grooves, y across them. Groove walls lean sideways, so
  // it is across that light scatters: the lobe is wide in y. (Blender's
  // Principled puts the wide axis on its tangent; referents built from real
  // grooves, ambient3d/traced_metals.py, say which is which.)
  let aspect = sqrt(1.0 - 0.9 * P.aniso);
  let a = vec2f(ar * aspect, ar / aspect);

  // Tangent frame for the anisotropic lobe.
  let T = normalize(S.t - gn * dot(S.t, gn));
  let B = cross(gn, T);
  let v = normalize(vec3f(dot(V, T), dot(V, B), gdv));

  let loss = lobeLoss(ar, gdv);
  let fss = f0 + (1.0 - f0) / 21.0;
  let multi = 1.0 + fss * (1.0 - loss) / (1.0 - fss * loss) * loss / (1.0 - loss);

  // Key: sample the softbox. A lobe tighter than the lamp finds it by itself.
  let tight = P.rough < 0.3;
  var ps = select(0.0, clamp(max(F.x, max(F.y, F.z)) * 1.4 + (1.0 - P.rough) * 0.25, 0.12, 0.85), glossy);
  if (P.metal >= 1.0) { ps = 1.0; }
  if (studio_) {
    let s = sampleLamps(L, S.pos, n);
    let ndl = dot(n, s.d);
    let gdl = dot(gn, s.d);
    if (s.rad > 0.0 && (ndl > 0.0 || gdl > 0.0)) {
      let e = s.rad / s.pdf * visibleTo(o, S.id, vec2f(0.5), s.d);
      out += diffuse * e / PI * max(ndl, 0.0) * bumpShade(P, n, s.d);
      if (glossy && !coat && gdl > 0.0) {
        let l = vec3f(dot(s.d, T), dot(s.d, B), gdl);
        let h = normalize(v + l);
        let D = ggxD(h, a);
        // Balance heuristic against finding the lamp by reflection, below.
        let mine = ps * D / (4.0 * v.z * (1.0 + lambda(v, a)));
        out += schlick(f0, dot(v, h)) * D / (4.0 * v.z * (1.0 + lambda(v, a) + lambda(l, a))) * e * multi * s.pdf / (s.pdf + mine);
      }
    }
  }
  let ju = rnd2();
  let ld = lightDir(L, ju);
  if (!studio_ && L.key > 0.0 && ld.z > 0.0) {
    let ndl = dot(n, ld);
    let gdl = dot(gn, ld);
    if (ndl > 0.0 || gdl > 0.0) {
      let vis = visible(o, S.id, ju);
      let e = L.key / lampLevel(L) * vis;
      out += diffuse * e * max(ndl, 0.0) * bumpShade(P, n, ld);
      if (glossy && !tight && gdl > 0.0) {
        // Paint keeps the even tone the CSS gives it; a highlight also takes
        // the lamp's falloff across the face.
        let fall = pow(length(far.pos) / length(L.pos), 3.0);
        let l = vec3f(dot(ld, T), dot(ld, B), gdl);
        let h = normalize(v + l);
        let sp = ggxD(h, a) / (4.0 * v.z * l.z * (1.0 + lambda(v, a) + lambda(l, a)));
        out += schlick(f0, dot(v, h)) * min(sp * PI, 60.0) * gdl * e * fall * multi * L.tint;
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
          out += diffuse * E.emit * min(g, 6.0);
        }
      }
    }
  }

  // Indirect: choose a lobe, trace it.
  if (rnd() <= ps) {
    let h = vndf(v, a, rnd2());
    let l = reflect(-v, h);
    if (l.z > 0.0) {
      let d = normalize(T * l.x + B * l.y + gn * l.z);
      let w = schlick(f0, dot(v, h)) * (1.0 + lambda(v, a)) / (1.0 + lambda(v, a) + lambda(l, a));
      var Li: vec3f;
      if (d.z > 0.0) {
        let hit = trace(o, d, S.id, 400.0);
        if (hit.id != NONE) { Li = bounce(hit, o, d); }
        else if (studio_) {
          Li = vec3f(L.fill);
          if (!coat) { Li += seeLamps(L, S.pos, n, d, ps * ggxD(h, a) / (4.0 * v.z * (1.0 + lambda(v, a)))); }
        } else { Li = studio(L, d, tight && !coat); }
      } else {
        Li = ground(o, d, S.id, S.pos.z - P.zb);
      }
      out += w * min(Li, vec3f(60.0)) * multi / ps;
    }
  } else {
    let u = rnd2();
    let d = basis(n) * vec3f(disk(u), sqrt(max(0.0, 1.0 - u.x)));
    let hit = trace(o, d, S.id, 400.0);
    var Li: vec3f;
    if (hit.id != NONE) { Li = bounce(hit, o, d); }
    else if (d.z < 0.0) { Li = ground(o, d, S.id, S.pos.z - P.zb); }
    else { Li = vec3f(room(L, d.z)); }
    out += diffuse * Li * bumpShade(P, n, d) / (1.0 - ps);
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

/* A rim mirrors a lamp many times brighter than the screen can show. Averaged
   as it is, a sliver of it fills the whole pixel and the edge turns to stairs,
   so each sample of an edge is brought into the screen's range BEFORE the
   average. Faces are left alone: there it would only darken the noise. */
fn tame(c: vec3f) -> vec3f {
  let m = max(c.r, max(c.g, c.b));
  if (m <= 1.0) { return c; }
  let room = max(F.headroom - 1.0, 1.0);
  return c * ((1.0 + room * (m - 1.0) / (room + m - 1.0)) / m);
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
    if ((P.flags & GLASS) == 0u) {
      let c = shade(S, V);
      return out + thr * select(c, tame(c), S.edge);
    }

    // Frosted slab: the transfer the rig measured through its own rough
    // glass (derived/notes/glass.md): a veil, the backdrop dimmed and
    // blurred, a dark band along the lit edge and a bright one opposite.
    let L = lights[P.light];
    var lit = 0.0;
    if (L.studio > 0.5) { lit = keyOn(L, S.pos, vec3f(0.0, 0.0, 1.0), id); } else { lit = L.key * visible(S.pos, id, rnd2()); }
    var veil = P.color * P.alpha * (lit + L.fill);
    let e = sdf(P, toLocal(P, p - P.c));
    let facing = dot(toWorld(P, e.xy), normalize(L.pos.xy + vec2f(1e-3, 0.0))) / 0.7071;
    let gain = select(0.0, P.band.x * clamp(facing, 0.0, 1.0), -e.z < 1.917) + select(0.0, P.band.y * clamp(-facing, 0.0, 1.0), -e.z < 2.05);
    out += thr * max(veil + vec3f(gain), vec3f(0.0)) + thr * P.emit;
    thr *= P.frost;
    let u = rnd2();
    p += P.scatter * sqrt(-2.0 * log(max(u.x, 1e-4))) * vec2f(cos(2.0 * PI * u.y), sin(2.0 * PI * u.y));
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

  // Guides, unjittered: normal and identity for the denoiser, and whether
  // this is print, for the display.
  seed = 1u; dim = 0u; sampleIndex = 0u;
  let g = pick(centre, tl.count);
  if (g > 0u) {
    let id = lists[tl.start + g - 1u];
    let s = surface(id, centre);
    textureStore(guideOut, px, vec4f(s.n.xy, f32(id & 1023u), select(0.0, 1.0, (prims[id].flags & INK) != 0u)));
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
@group(0) @binding(4) var guide: texture_2d<f32>;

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
  // Print has no highlights to make room for: the shoulder would only turn a
  // white page grey.
  let print = textureLoad(guide, vec2i(pos.xy), 0).w > 0.5;
  let knee = select(1.0, 0.86, F.headroom <= 1.0 && !print);
  let room = max(F.headroom - knee, 0.14);
  // By peak, not per channel, so a bright green lamp stays green; then let
  // the very brightest burn a little towards white, as film and eyes do.
  let m = max(c.r, max(c.g, c.b));
  if (m > knee) {
    let t = knee + room * (1.0 - exp(-(m - knee) / room));
    c = mix(c * (t / m), vec3f(t), 0.3 * (1.0 - exp(-(m - t) * 0.2)));
  }
  c = encode(c);
  if (print) { return vec4f(c, 1.0); } // flat: nothing to dither
  let n = fract(52.9829189 * fract(dot(pos.xy, vec2f(0.06711056, 0.00583715))));
  return vec4f(c + (n - 0.5) / 255.0, 1.0);
}
`;
