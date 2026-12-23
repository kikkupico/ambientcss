/** Linear-light sRGB, plus alpha. */
export type RGBA = readonly [number, number, number, number];

export const toLinear = (c: number): number => {
  const a = Math.abs(c);
  return Math.sign(c) * (a <= 0.04045 ? a / 12.92 : ((a + 0.055) / 1.055) ** 2.4);
};

const CLEAR: RGBA = [0, 0, 0, 0];
const cache = new Map<string, RGBA>();
let scratch: CanvasRenderingContext2D | null | undefined;

/* Computed colours serialise as rgb()/rgba() or, once color-mix or relative
   colour syntax is involved, color(srgb …). Those two are parsed directly
   because they change every frame of a transition; anything rarer (oklab,
   display-p3, lab) is handed to a 2D canvas, which gamut-maps it. */
export function parseColor(css: string): RGBA {
  const hit = cache.get(css);
  if (hit) return hit;
  let out = parseDirect(css);
  if (!out) {
    if (scratch === undefined && typeof document !== "undefined") {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      scratch = c.getContext("2d", { willReadFrequently: true });
    }
    if (scratch) {
      scratch.clearRect(0, 0, 1, 1);
      scratch.fillStyle = "#0000";
      scratch.fillStyle = css;
      scratch.fillRect(0, 0, 1, 1);
      const d = scratch.getImageData(0, 0, 1, 1).data;
      out = [toLinear(d[0]! / 255), toLinear(d[1]! / 255), toLinear(d[2]! / 255), d[3]! / 255];
    }
  }
  if (cache.size > 2000) cache.clear();
  cache.set(css, out ?? CLEAR);
  return out ?? CLEAR;
}

function parseDirect(css: string): RGBA | null {
  const m = /^(rgba?|color)\(\s*(srgb-linear|srgb)?\s*([^)]*)\)$/.exec(css);
  if (!m) return css === "transparent" ? CLEAR : null;
  if (m[1] === "color" && !m[2]) return null;
  const v = m[3]!
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map((t) => (t === "none" ? 0 : t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t)));
  if (v.length < 3 || v.some(Number.isNaN)) return null;
  const a = v[3] ?? 1;
  if (m[2] === "srgb-linear") return [v[0]!, v[1]!, v[2]!, a];
  const k = m[1] === "color" ? 1 : 1 / 255;
  return [toLinear(v[0]! * k), toLinear(v[1]! * k), toLinear(v[2]! * k), a];
}

/** The lamp's own colour at unit peak, from the --amb-light-* hue/saturation. */
export function lampTint(hue: number, sat: number): [number, number, number] {
  const f = (n: number) => {
    const k = (n + (((hue % 360) + 360) % 360) / 30) % 12;
    const l = 0.7;
    const a = sat * Math.min(l, 1 - l);
    return toLinear(l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  const c = [f(0), f(8), f(4)] as [number, number, number];
  const peak = Math.max(...c, 1e-4);
  return [c[0] / peak, c[1] / peak, c[2] / peak];
}
