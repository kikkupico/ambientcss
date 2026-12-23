/* The lamps of ambient3d's v4 studio (ambient3d/v4/stage.py: `lamp`, `studio`),
   which .amb-scene is fitted to. Same places, same sizes, same power; the CSS
   levels become this rig's the way the CSS itself does it (--_ref). */

/** What the CSS says about one scene's light. */
export type SceneLight = {
  x: number;
  y: number;
  key: number;
  fill: number;
  distance: number;
  /** Page the fade covers, px. */
  span: number;
  lead: number;
  /** The scene's box in root coordinates; none for a light without a scene. */
  box: { l: number; t: number; r: number; b: number } | null;
};

/** The rig's frame is 600 x 448 mm with the lit face 40 mm up. */
const FRAME = 448;
const ASPECT = 600 / 448;
const LEVEL = 40;

/** 14 header floats' worth of light, then three lamps. See `struct Light`. */
export function studioLight(s: SceneLight, level: number): number[] {
  const d = Math.max(0, Math.min(1, s.distance));
  const l = Math.hypot(s.x, s.y) || 1;
  const [ax, ay] = s.x || s.y ? [s.x / l, s.y / l] : [0, -1];
  const ref =
    (0.935 + (0.112 - 0.226 * d) * d) * Math.exp(-0.2 / (0.4 + 0.23 * d)) + 0.103 + (0.276 - 0.092 * d) * d;
  const key = (s.key * 0.6396) / ref;
  const span = Math.max(1, s.span);

  // Where the fade is half way: over the middle of the scene, or as far in from
  // its lamp side as the fade is long. Same as the gradient of .amb-scene::after.
  let anchor = [0, 0];
  let across = 0;
  let wide = 1;
  let near = 0.3; // t = .2, everywhere: a light without a scene
  let far = 0.3;
  if (s.box) {
    const w = s.box.r - s.box.l;
    const h = s.box.b - s.box.t;
    const half = (Math.abs(w * ax) + Math.abs(h * ay)) / 2;
    const off = half - Math.min(half, span / 2 + s.lead);
    anchor = [(s.box.l + s.box.r) / 2 + ax * off, (s.box.t + s.box.b) / 2 + ay * off];
    across = (Math.abs(w * ay) + Math.abs(h * ax)) / 2;
    // Lamps as wide as the scene, if that is wider than the rig's frame. (Not its
    // shadow on the lamp, which swells at 45 degrees: the rig's lamps only turn.)
    wide = Math.max(1, Math.hypot(w * ay, h * ax) / span / ASPECT);
    near = 0.7; // t = -.2 ...
    far = -0.8; // ... to 1.3
  }

  const grow = span / FRAME;
  const mix = (a: number, b: number) => a + (b - a) * d;
  const reach = mix(1, 2.6);
  const lamp = (y: number, z: number, ty: number, tz: number, w: number, h: number, watts: number) => {
    const n = Math.hypot(ty - y, tz - z);
    const [fy, fz] = [(ty - y) / n, (tz - z) / n];
    return [
      y * grow, (z - LEVEL) * grow,
      (w / 2) * grow * wide, (h / 2) * grow,
      -fz, fy,
      (watts * key) / (Math.PI * w * h),
      w * h * grow * grow * wide
    ];
  };
  return [
    ax * 800, ay * 800, 800, 280,
    1, 1, 1, s.key * 0.6396,
    s.fill * 0.5773, 1, span, level,
    anchor[0]!, anchor[1]!, ax, ay,
    far, near, across, 0,
    ...lamp(390 * reach, 215 * reach, 60 / reach, 40, mix(1100, 520), mix(200, 430), 3.1e6 * reach * reach),
    ...lamp(900, 130, 0, 45, 1600, 60, 0.45e6),
    ...lamp(-900, 95, 0, 45, 1600, 50, 5e6)
  ];
}
