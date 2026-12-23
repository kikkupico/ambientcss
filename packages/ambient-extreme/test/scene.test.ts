import { describe, expect, it } from "vitest";
import { lampTint, parseColor, toLinear } from "../src/color";
import { exposureOf, splitColor, stack } from "../src/scene";
import { FLAG } from "../src/shaders";

type Args = { box: [number, number, number, number]; thickness?: number; elevation?: number; ambient?: boolean; groove?: boolean; alpha?: number; knurl?: number; parent?: object };

const item = ({ box: [l, t, r, b], thickness = 0, elevation = 0, ambient = false, groove = false, alpha = 1, knurl = 0, parent }: Args) =>
  ({
    el: { contains: (o: { parent?: object }) => o?.parent !== undefined, parent },
    look: { thickness, elevation, ambient, groove, glass: false, alpha, knurl, color: [0.5, 0.5, 0.5] },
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
    const [, panel] = stack([page(), item({ box: [0, 0, 100, 100], ambient: true, thickness: 1, elevation: 2 })]);
    expect([panel!.zb, panel!.zt]).toEqual([16, 20.5]);
  });
  it("seats a cap on its well's floor", () => {
    const s = stack([page(), item({ box: [0, 0, 50, 50], groove: true, thickness: 0.27 }), item({ box: [2, 2, 48, 48], ambient: true, thickness: 1 })]);
    expect(s[1]!.flags & FLAG.groove).toBeTruthy();
    expect(s[2]!.zb).toBeCloseTo(-1.215);
  });
  it("carries a thumb wider than its track on the panel, not in the slot", () => {
    const s = stack([page(), item({ box: [10, 0, 18, 100], groove: true, thickness: 1 }), item({ box: [2, 40, 26, 76], ambient: true, thickness: 1 })]);
    expect(s[2]!.zb).toBe(0);
  });
  it("does not let printed ink rest on the knurl ring around a cap", () => {
    const s = stack([
      page(),
      item({ box: [5, 5, 95, 95], ambient: true, thickness: 2 }),
      item({ box: [0, 0, 100, 100], knurl: 48 }),
      item({ box: [45, 12, 55, 22] })
    ]);
    expect(s[3]!.zb).toBe(9);
  });
  it("treats a finish covering its own cap as the same slab", () => {
    const s = stack([page(), item({ box: [0, 0, 40, 40], ambient: true, thickness: 1 }), item({ box: [0, 0, 40, 40], ambient: true, thickness: 1, parent: {} })]);
    // The mock's contains() inspects the child element it is handed.
    expect(s[2]!.zt).toBe(4.5);
    expect(s[1]!.flags & FLAG.unseen).toBeTruthy();
  });
});
