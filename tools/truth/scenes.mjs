/* Small layouts that put the classes together the way real pages do. Each asks one
   question that the single-class sheets (ambient3d/v4/shapes.py) can't. They use the
   public classes and properties only. Blender's version is built from the page itself,
   so nothing here is described twice.

   Positions are px in the parent, from its top left. */

/* As the docs ask: a plate of another paint says so to what stands on it. */
const box = (classes, [x, y, w, h], radius, vars = {}, inside = []) => {
  if (vars.albedo && [inside].flat(9).length) inside = [`<div style="display:contents;--amb-ground:${vars.albedo}">`, inside, "</div>"];
  const css = Object.entries(vars).map(([k, v]) => `--amb-${k}:${v};`).join("");
  return `<div class="ambient ${classes}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${radius}px;${css}">${[inside].flat(9).join("")}</div>`;
};
const flat = (...a) => box("amb-surface amb-fillet", ...a);
const well = (at, radius, depth, vars = {}, inside) => box("amb-surface", at, radius, { thickness: -depth, ...vars }, inside);
const round = (classes, cx, cy, d, vars, inside) => box(classes, [cx - d / 2, cy - d / 2, d, d], d / 2, vars, inside);
const rgb = (r, g = r, b = r) => `color(srgb-linear ${r} ${g} ${b})`;

const PALE = rgb(0.72), WHITE = rgb(0.8), DARK = rgb(0.045), BLACK = rgb(0.012), GREY = rgb(0.17);
const RED = rgb(0.62, 0.02, 0.012), YELLOW = rgb(0.78, 0.45, 0.02), BLUE = rgb(0.02, 0.09, 0.5), TEAL = rgb(0.02, 0.22, 0.24), ORANGE = rgb(0.8, 0.12, 0.012);

/** `lamp` position, key, fill and distance as an app would set them. */
export const LIGHTS = {
  day: { x: -0.35, y: -1, key: 0.72, fill: 0.7, distance: 0.25 },
  night: { x: 0, y: -1, key: 0.95, fill: 0.2, distance: 0 },
  corner: { x: 0.707, y: -0.707, key: 0.85, fill: 0.4, distance: 0.5 },
  lifted: { x: -0.354, y: -0.354, key: 0.8, fill: 0.35, distance: 0.5 },
  overhead: { x: 0, y: 0, key: 0.75, fill: 0.35, distance: 0.5 },
  warm: { x: 0.707, y: -0.707, key: 0.85, fill: 0.4, distance: 0.5, hue: 35, saturation: 30 },
};

export const SCENES = {
  cards: {
    asks: "Cards that float at three heights, with raised and sunk controls on them: the usual web page.",
    ground: PALE, lights: ["day", "night", "overhead"],
    html: [
      flat([40, 50, 230, 300], 16, { thickness: 8, elevation: 12, albedo: WHITE }, [
        well([24, 28, 182, 40], 8, 3), flat([24, 100, 182, 44], 10, { thickness: 4, albedo: ORANGE }), flat([24, 170, 80, 80], 12, { thickness: 6 }), well([126, 170, 80, 80], 12, 6)]),
      flat([320, 50, 230, 130], 16, { thickness: 2, elevation: 4, albedo: WHITE }, round("amb-surface amb-fillet", 65, 65, 60, { thickness: 5 })),
      flat([320, 230, 230, 130], 16, { thickness: 2, elevation: 28, albedo: WHITE }, flat([110, 40, 90, 50], 10, { thickness: 3, albedo: GREY })),
    ],
  },
  form: {
    asks: "Caps that ride in openings: toggles, a slider, a checkbox and a field.",
    ground: PALE, lights: ["day", "night", "lifted"],
    html: [
      well([50, 50, 110, 52], 26, 7, { albedo: GREY }, flat([4, 4, 44, 44], 22, { thickness: 4, albedo: WHITE, bounce: 0 })),
      well([210, 50, 110, 52], 26, 7, { albedo: ORANGE }, flat([62, 4, 44, 44], 22, { thickness: 4, albedo: WHITE, bounce: 0 })),
      well([380, 56, 170, 40], 8, 4),
      well([60, 190, 300, 12], 6, 9, { albedo: BLACK }, flat([120, -16, 26, 44], 6, { thickness: 12, albedo: WHITE, bounce: 0 })),
      well([430, 160, 70, 70], 12, 5, {}, flat([13, 13, 44, 44], 7, { thickness: 1, albedo: ORANGE })),
      flat([50, 300, 220, 70], 35, { thickness: 6, gap: 1.6 }), flat([330, 300, 220, 70], 12, { thickness: 0.8, gap: 1.6 }),
    ],
  },
  keys: {
    asks: "Keys side by side in one tray, some pressed: do neighbours shade each other and the tray?",
    ground: DARK, lights: ["day", "night", "corner"],
    html: well([50, 60, 500, 260], 14, 9, { albedo: BLACK }, [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
      flat([6 + (i % 4) * 123, 6 + Math.floor(i / 4) * 125, 119, 121], 9, { thickness: [4, 1, 4, 4, 4, 4, 1, 8][i], bounce: 0, albedo: [WHITE, WHITE, ORANGE, GREY, GREY, WHITE, ORANGE, DARK][i] }))),
  },
  neighbours: {
    asks: "Tall parts near low ones: a knob's shadow falls over keys, a slot and the edge of a plate.",
    ground: PALE, lights: ["night", "corner", "overhead"],
    html: [
      round("amb-surface amb-fillet", 110, 110, 90, { thickness: 34, albedo: WHITE }), flat([60, 190, 100, 40], 6, { thickness: 4 }), well([190, 70, 14, 200], 7, 12, { albedo: BLACK }),
      flat([300, 60, 250, 170], 12, { thickness: 8 }, [round("amb-surface amb-fillet", 60, 60, 60, { thickness: 24, albedo: GREY }), well([110, 40, 110, 90], 8, 6)]),
      round("amb-surface amb-fillet", 300, 330, 70, { thickness: 26, albedo: GREY }), flat([350, 290, 120, 90], 10, { thickness: 5 }), flat([90, 300, 120, 60], 8, { thickness: 14 }),
    ],
  },
  metals: {
    asks: "Metal faceplates that carry parts, with cut edges: tone of brushed, spun and rubber next to paint.",
    ground: DARK, lights: ["day", "night", "corner"],
    html: [
      box("amb-surface amb-fillet amb-edge-cut amb-mat-brushed", [40, 50, 330, 160], 10, { thickness: 5, albedo: rgb(0.49) }, []),
      round("amb-surface amb-fillet amb-edge-cut amb-mat-brushed-round", 470, 130, 140, { thickness: 12, albedo: rgb(0.49) }),
      box("amb-surface amb-fillet amb-mat-blasted", [40, 260, 150, 130], 12, { thickness: 8, albedo: rgb(0.066) }),
      flat([225, 260, 150, 130], 12, { thickness: 8 }),
      box("amb-surface amb-fillet amb-edge-satin", [410, 260, 140, 130], 12, { thickness: 8, albedo: GREY }),
    ],
  },
  curves: {
    asks: "Dishes and domes where hardware has them: in a ring, in a tray and on a cap.",
    ground: PALE, lights: ["day", "night", "lifted"],
    html: [
      well([50, 60, 130, 130], 65, 8, { albedo: BLACK }, round("amb-surface-concave amb-fillet", 65, 65, 118, { thickness: 5, curve: 0.2, bounce: 0 })),
      well([235, 60, 130, 130], 65, 8, { albedo: BLACK }, round("amb-surface-convex amb-fillet", 65, 65, 118, { thickness: 5, curve: 0.3, bounce: 0 })),
      round("amb-surface-concave amb-fillet", 490, 125, 120, { thickness: 16, curve: 0.3, albedo: GREY }),
      round("amb-surface-convex amb-fillet", 115, 320, 110, { thickness: 6, curve: 0.4, albedo: ORANGE }),
      flat([220, 260, 160, 120], 14, { thickness: 10 }, round("amb-surface-concave amb-fillet", 80, 60, 80, { thickness: 5, curve: 0.2 })),
      round("amb-surface-concave amb-fillet", 490, 320, 110, { thickness: 10, curve: 0.15 }),
    ],
  },
  arcade: {
    asks: "Saturated domes in collars on a black panel, and a ball on a stick: strong colour and tall shadows.",
    ground: BLACK, lights: ["day", "night", "corner"],
    html: [
      flat([40, 60, 200, 200], 14, { thickness: 3, albedo: GREY }, round("amb-surface-convex amb-fillet amb-tall", 100, 100, 80, { thickness: 44, width: 80, curve: 0.8, albedo: RED })),
      [[320, 130, YELLOW], [420, 100, RED], [520, 130, BLUE], [320, 250, WHITE], [420, 220, TEAL], [520, 250, ORANGE]].map(([x, y, c]) =>
        round("amb-surface amb-fillet", x, y, 84, { thickness: 5, albedo: c }, round("amb-surface-convex amb-fillet", 42, 42, 62, { thickness: 5, curve: 0.25, albedo: c }))),
      flat([60, 330, 130, 50], 25, { thickness: 6, albedo: WHITE }), flat([240, 330, 130, 50], 25, { thickness: 6, albedo: RED }),
    ],
  },
  paints: {
    asks: "Colour on colour under a white and a tinted lamp.",
    ground: TEAL, lights: ["day", "corner", "warm"],
    html: [WHITE, BLACK, RED, YELLOW, BLUE, GREY].map((c, i) =>
      flat([45 + (i % 3) * 180, 50 + Math.floor(i / 3) * 180, 150, 150], 14, { thickness: 8, albedo: c }, i % 2 ? well([35, 35, 80, 80], 12, 6) : flat([35, 35, 80, 80], 40, { thickness: 10, albedo: [RED, 0, TEAL, 0, YELLOW][i] }))),
  },
  gloss: {
    asks: "Gloss in use: a screen under a bezel, a lacquered key and a glossy disc, next to matte parts.",
    /* Not overhead: Blender's gloss then mirrors the lamp itself, which the CSS leaves out by choice. */
    ground: PALE, lights: ["day", "night", "corner"],
    html: [
      flat([40, 50, 320, 200], 16, { thickness: 6, albedo: GREY }, box("amb-surface amb-mat-shiny", [20, 20, 280, 160], 8, { thickness: -4, albedo: BLACK })),
      box("amb-surface amb-fillet amb-mat-shiny", [410, 50, 140, 90], 12, { thickness: 6, albedo: RED }),
      box("amb-surface amb-fillet amb-mat-shiny", [410, 180, 140, 140], 70, { thickness: 8, albedo: BLACK }),
      flat([40, 300, 320, 70], 12, { thickness: 6, albedo: BLACK }),
    ],
  },
  nested: {
    asks: "Plates on plates, wells in wells, and a plate in a well: do heights and depths add up?",
    ground: PALE, lights: ["day", "night", "corner"],
    html: [
      flat([40, 40, 320, 340], 20, { thickness: 26 }, well([30, 30, 260, 280], 14, 8, {}, well([30, 30, 200, 220], 10, 8, {}, well([30, 30, 140, 160], 8, 8)))),
      flat([410, 40, 150, 150], 20, { thickness: 8 }, flat([25, 25, 100, 100], 14, { thickness: 8 }, flat([25, 25, 50, 50], 8, { thickness: 8, albedo: ORANGE }))),
      well([410, 230, 150, 150], 20, 10, {}, flat([20, 20, 110, 110], 14, { thickness: 3 }, well([30, 30, 50, 50], 8, 5))),
    ],
  },
  glass: {
    asks: "Frosted panes over parts and colour, resting and lifted: blur, tone and shadow through glass.",
    /* What is behind glass is blurred a little differently on different processors. */
    spot: 3.5,
    ground: PALE, lights: ["day", "night"],
    html: [
      [ORANGE, TEAL, BLACK, ORANGE, TEAL, BLACK].map((c, i) => round("amb-surface amb-fillet", 90 + i * 84, 130 + (i % 2) * 40, 60, { thickness: 2, albedo: c })),
      box("amb-surface amb-chamfer amb-mat-glass", [40, 80, 160, 140], 14, { thickness: 4, elevation: 6 }),
      box("amb-surface amb-chamfer amb-mat-glass", [220, 80, 160, 140], 14, { thickness: 4, elevation: 14 }),
      box("amb-surface amb-chamfer amb-mat-glass", [400, 80, 160, 140], 14, { thickness: 4, elevation: 26 }),
    ],
  },
};

/** The page of one scene under one light. */
export function page(name, light, stylesheet) {
  const { ground, html } = SCENES[name];
  const l = LIGHTS[light];
  return `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="${stylesheet}"><style>body{margin:0}</style>
<div class="amb-scene" style="width:600px;height:448px;--_amb-lead:9999px;--amb-light-span:448px;--amb-albedo:${ground};--amb-light-x:${l.x};--amb-light-y:${l.y};--amb-key-light-intensity:${l.key};--amb-fill-light-intensity:${l.fill};--amb-light-distance:${l.distance};--amb-light-hue:${l.hue ?? 0};--amb-light-saturation:${l.saturation ?? 0}%">${[html].flat(9).join("")}</div>`;
}
export const SHOTS = Object.entries(SCENES).flatMap(([name, s]) => s.lights.map((light) => ({ name, light, id: `${name}-${light}` })));
