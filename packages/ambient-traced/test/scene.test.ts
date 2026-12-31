import { describe, expect, it } from "vitest";
import { lampTint, parseColor, toLinear } from "../src/color";
import { exposureOf, splitColor, stack } from "../src/scene";
import { FLAG, LIGHT_FLOATS } from "../src/shaders";
import { studioLight } from "../src/studio";

type Args = { box: [number, number, number, number]; thickness?: number; elevation?: number; alpha?: number; knurl?: number };

const item = ({ box: [l, t, r, b], thickness = 0, elevation = 0, alpha = 1, knurl = 0 }: Args) =>
  ({
    el: {},
    look: { part: thickness < 0 ? "sunk" : thickness > 0 || elevation > 0 ? "raised" : null, thickness, elevation, glass: false, alpha, knurl, color: [0.5, 0.5, 0.5] },
    box: { l, t, r, b },
    layer: 0, zb: 0, zt: 0, flags: 0, wall: [0, 0, 0], support: 0
  }) as unknown as Parameters<typeof stack>[0][number];

const page = () => item({ box: [-1e4, -1e4, 1e4, 1e4] });

describe("parseColor", () => {
  it("reads the two forms computed style produces", () => {
    expect(parseColor("rgb(255, 0, 0)")).toEqual([1, 0, 0, 1]);
    expect(parseColor("rgba(0, 0, 0, 0.25)")[3]).toBe(0.25);
    expect(parseColor("color(srgb 0.5 0.5 0.5 / 0.5)")).toEqual([toLinear(0.5), toLinear(0.5), toLinear(0.5), 0.5]);
    expect(parseColor("color(srgb-linear 0.82 0.82 0.82)")).toEqual([0.82, 0.82, 0.82, 1]);
  });
  it("normalises the lamp tint to unit peak", () => {
    expect(Math.max(...lampTint(200, 0.4))).toBeCloseTo(1);
    expect(lampTint(90, 0)).toEqual([1, 1, 1]);
  });
});

describe("splitColor", () => {
  it("recovers the albedo the CSS multiplied by exposure", () => {
    const e = exposureOf(0.9, 0.7);
    const { rho, emit } = splitColor([0.82 * e, 0.82 * e, 0.82 * e], e, 0);
    expect(rho[0]).toBeCloseTo(0.82);
    expect(emit).toEqual([0, 0, 0]);
  });
  it("calls light no surface could reflect emission, and conserves it", () => {
    const { rho, emit } = splitColor([0.1, 0.8, 0.7], 0.08, 0);
    expect(emit[1]).toBeGreaterThan(0.5);
    expect(rho[1] * 0.08 + emit[1]).toBeCloseTo(0.8);
  });
});

describe("stack", () => {
  it("floats by elevation and stands by thickness", () => {
    const [, panel] = stack([page(), item({ box: [0, 0, 100, 100], thickness: 4.5, elevation: 16 })]);
    expect([panel!.zb, panel!.zt]).toEqual([16, 20.5]);
  });
  it("carries a thumb wider than its track on the panel, not in the slot", () => {
    const s = stack([page(), item({ box: [10, 0, 18, 100], thickness: -4.5 }), item({ box: [2, 40, 26, 76], thickness: 4.5 })]);
    expect(s[2]!.zb).toBe(0);
  });
  it("does not let printed ink rest on the knurl ring around a cap", () => {
    const s = stack([
      page(),
      item({ box: [5, 5, 95, 95], thickness: 9 }),
      item({ box: [0, 0, 100, 100], knurl: 48 }),
      item({ box: [45, 12, 55, 22] })
    ]);
    expect(s[3]!.zb).toBe(9);
  });
  it("measures a cap in an opening from the panel, and stands it on the floor", () => {
    const s = stack([page(), item({ box: [0, 0, 200, 200], thickness: 16 }), item({ box: [20, 20, 80, 60], thickness: -9 }), item({ box: [22, 22, 40, 58], thickness: 2.5 })]);
    expect([s[2]!.zb, s[2]!.zt]).toEqual([16, 7]);
    expect([s[3]!.zb, s[3]!.zt]).toEqual([7, 18.5]);
  });
  it("does not dig a second gap in an opening", () => {
    const s = stack([page(), item({ box: [0, 0, 80, 40], thickness: -9 }), { ...item({ box: [10, 5, 40, 35], thickness: -9 }), el: null }]);
    expect(s[2]!.flags & FLAG.unseen).toBeTruthy();
  });
  it("lines a gap with what the part says it is cut in, or else what it is on", () => {
    const gap = (ground: number[] | null) => {
      const it = item({ box: [10, 5, 40, 35], thickness: -9 });
      return { ...it, el: null, look: { ...it.look, color: [1, 0.2, 0], ground } } as unknown as typeof it;
    };
    const lined = (ground: number[] | null) => stack([page(), item({ box: [0, 0, 80, 40], thickness: 9 }), gap(ground)])[2]!;
    expect(lined(null).wall).toEqual([0.5, 0.5, 0.5]);
    expect(lined([0, 0, 0]).wall).toEqual([0, 0, 0]);
    expect(lined([0, 0, 0]).look.color).toEqual([0, 0, 0]);
  });
});

describe("studioLight", () => {
  const light = { x: 0, y: -1, key: 1, fill: 0.5, distance: 0, span: 448, lead: 0 };
  /** Light on a level face `t` of the way through the fade, summed over the lamps. */
  const face = (d: number[], t: number) => {
    let e = 0;
    for (let i = 0; i < 3; i++) {
      const [y, z, hw, hh, uy, uz, rad, area] = d.slice(20 + i * 8, 28 + i * 8) as [number, number, number, number, number, number, number, number];
      const n = 24;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const u = ((a + 0.5) / n) * 2 - 1;
        const v = ((b + 0.5) / n) * 2 - 1;
        const q = [u * hw, y + uy * v * hh - (0.5 - t) * d[10]!, z + uz * v * hh];
        const r2 = q[0]! ** 2 + q[1]! ** 2 + q[2]! ** 2;
        const facing = -(q[1]! * uz - q[2]! * uy) / Math.sqrt(r2);
        e += (rad * area * Math.max(0, facing) * (q[2]! / Math.sqrt(r2))) / r2 / Math.PI / n / n;
      }
    }
    return e;
  };
  it("fills the shader's struct", () => expect(studioLight({ ...light, box: null }, 0)).toHaveLength(LIGHT_FLOATS));
  it("lights a face as brightly as the CSS does, however far or large", () => {
    for (const distance of [0, 1]) for (const span of [448, 900]) {
      const d = studioLight({ ...light, distance, span, box: { l: 0, t: 0, r: (span * 600) / 448, b: span } }, 0);
      // --_ref makes this exactly the key level at t = .2; the lamp model is the rig's, not the fit's.
      expect(face(d, 0.2) / 0.6396).toBeGreaterThan(1.03);
      expect(face(d, 0.2) / 0.6396).toBeLessThan(1.14);
    }
  });
  it("follows the fade to the near end of a long scene", () => {
    const d = studioLight({ ...light, box: { l: 0, t: 0, r: 600, b: 2000 } }, 0);
    expect(d[13]).toBe(224);
  });
});
