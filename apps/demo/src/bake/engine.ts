/* THE BAKER.

   Nothing in here re-implements Ambient CSS's lighting model. The real
   ambient.css is loaded into an isolated iframe, the chosen light is set on
   that iframe's :root (where --amb-lume / --amb-label are declared, so they
   follow it too), and each recipe's classes are put on a probe element.
   The browser then evaluates every var(), calc(), color-mix() and relative
   colour for us, and getComputedStyle hands back literals. The baker's job
   is only to (1) keep what differs from an unstyled element, (2) normalise
   it — colours to hex, numbers rounded, no-op shadow and gradient layers
   dropped — and (3) print it back as compact shorthand.

   Because the measurement IS the stylesheet, the output cannot drift from
   ambient.css: rebuild this app and it bakes whatever the source says. */

import { ambientClasses, type Level, type Light, type Recipe, type Settings } from "./model";

type Part = Record<string, string>;
export type Snap = { host: Part; before: Part | null; after: Part | null };
type StateSnaps = { hover: Snap | null; active: Snap | null };
type PartName = keyof Snap;
const PARTS: PartName[] = ["host", "before", "after"];
const PSEUDO: Record<PartName, string | undefined> = { host: undefined, before: "::before", after: "::after" };

const PROBE_W = 160;
const PROBE_H = 96;

/* Properties whose computed value is layout (used size), not style. */
const IGNORE = new Set([
  "width", "height", "inline-size", "block-size",
  "min-width", "min-height", "min-inline-size", "min-block-size",
  "max-width", "max-height", "max-inline-size", "max-block-size",
  "transform-origin", "perspective-origin",
]);

/* ---------------------------------------------------------------- colour */

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lin2srgb = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

function hex(r: number, g: number, b: number, a: number): string {
  const to = (v: number) => Math.round(clamp01(v) * 255);
  const parts = [to(r), to(g), to(b)];
  const A = to(a);
  if (A < 255) parts.push(A);
  const hx = parts.map((p) => p.toString(16).padStart(2, "0"));
  if (hx.every((h) => h[0] === h[1])) return "#" + hx.map((h) => h[0]).join("");
  return "#" + hx.join("");
}

function parseNum(tok: string | undefined, scale = 1): number {
  if (tok === undefined || tok === "none") return 0;
  if (tok.endsWith("%")) return (parseFloat(tok) / 100) * scale;
  return parseFloat(tok);
}

function oklabToRgb(L: number, A: number, B: number): [number, number, number] {
  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.291485548 * B;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  return [
    lin2srgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    lin2srgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    lin2srgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** One computed colour function → hex, or null if it is a space we leave alone. */
function colorToHex(fn: string, body: string): string | null {
  const [chan, alphaTok] = body.split("/").map((s) => s.trim());
  let toks = chan!.split(/[\s,]+/).filter(Boolean);
  let a = 1;
  if (alphaTok !== undefined) a = parseNum(alphaTok, 1);
  if (fn === "rgb" || fn === "rgba") {
    if (alphaTok === undefined && toks.length === 4) a = parseNum(toks[3], 1);
    const [r, g, b] = toks.slice(0, 3).map((t) => parseNum(t, 255) / 255);
    return hex(r!, g!, b!, a);
  }
  if (fn === "color") {
    const space = toks[0];
    toks = toks.slice(1);
    const [r, g, b] = toks.map((t) => parseNum(t, 1));
    if (space === "srgb") return hex(r!, g!, b!, a);
    if (space === "srgb-linear") return hex(lin2srgb(r!), lin2srgb(g!), lin2srgb(b!), a);
    return null;
  }
  if (fn === "oklab") {
    const [L, A, B] = [parseNum(toks[0], 1), parseNum(toks[1], 0.4), parseNum(toks[2], 0.4)];
    const [r, g, b] = oklabToRgb(L, A, B);
    return hex(r, g, b, a);
  }
  if (fn === "oklch") {
    const [L, C, H] = [parseNum(toks[0], 1), parseNum(toks[1], 0.4), parseFloat(toks[2] ?? "0")];
    const rad = (H * Math.PI) / 180;
    const [r, g, b] = oklabToRgb(L, C * Math.cos(rad), C * Math.sin(rad));
    return hex(r, g, b, a);
  }
  return null;
}

const isZeroAlphaHex = (h: string) => (h.length === 5 && h[4] === "0") || (h.length === 9 && h.endsWith("00"));

/* ------------------------------------------------------------- numbers */

function roundNum(n: string, unit: string): string {
  const v = parseFloat(n);
  const dp = unit === "px" ? 2 : 3;
  let s = (Math.round(v * 10 ** dp) / 10 ** dp).toString();
  if (s === "-0") s = "0";
  return s + unit;
}

/** Map over the parts of a value that are not inside url("..."). */
function outsideUrls(v: string, f: (s: string) => string): string {
  const out: string[] = [];
  let last = 0;
  for (const m of v.matchAll(/url\((?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^)]*)\)/g)) {
    out.push(f(v.slice(last, m.index)), m[0]);
    last = m.index! + m[0].length;
  }
  out.push(f(v.slice(last)));
  return out.join("");
}

function normValue(v: string): string {
  return outsideUrls(v, (s) =>
    s
      .replace(/\b(rgba?|color|oklab|oklch)\(([^()]*)\)/g, (m, fn: string, body: string) => colorToHex(fn, body) ?? m)
      .replace(/\btransparent\b/g, "#0000")
      .replace(/(?<![#\w.-])(-?(?:\d+\.\d+|\.\d+|\d+)(?:e[-+]?\d+)?)([a-z%]*)/gi, (_m, n: string, u: string) => roundNum(n, u))
  );
}

/* ---------------------------------------------------------- layer lists */

export function splitTop(v: string): string[] {
  const out: string[] = [];
  let depth = 0, quote = "", cur = "";
  for (const ch of v) {
    if (quote) {
      cur += ch;
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const hexesIn = (s: string) => s.match(/#[0-9a-f]{3,8}\b/gi) ?? [];

function shadowLayerIsNoop(layer: string): boolean {
  const colors = hexesIn(layer);
  if (colors.length && colors.every(isZeroAlphaHex)) return true;
  const rest = layer.replace(/#[0-9a-f]{3,8}\b/gi, "").trim().split(/\s+/);
  const inset = rest.includes("inset");
  const lens = rest.filter((t) => t !== "inset").map((t) => parseFloat(t));
  // an inset shadow with no offset, blur or spread paints nothing at all
  return inset && lens.every((n) => n === 0);
}

const BG_LISTS = [
  "background-image", "background-position-x", "background-position-y", "background-size",
  "background-repeat", "background-origin", "background-clip", "background-attachment", "background-blend-mode",
];
const BG_INITIAL: Record<string, string[]> = {
  "background-position-x": ["0%"],
  "background-position-y": ["0%"],
  "background-size": ["auto", "auto auto"],
  "background-repeat": ["repeat", "repeat repeat"],
  "background-origin": ["padding-box"],
  "background-clip": ["border-box"],
  "background-attachment": ["scroll"],
  "background-blend-mode": ["normal"],
};

/** Normalise a full computed map jointly (background layers drop together). */
const pruneShadow = (v: string | undefined) => {
  if (!v || v === "none") return v;
  const kept = splitTop(v).filter((l) => !shadowLayerIsNoop(l));
  return kept.length ? kept.join(", ") : "none";
};

/** Normalise a full computed map jointly (background layers drop together).
    With pruneShadows false, no-op box-shadow layers are kept in place so a
    later joint pass can drop only the ones that are no-ops in EVERY state
    (dropping per state shifts layer indices, and box-shadow then animates
    discretely instead of interpolating). */
function normMap(raw: Part, pruneShadows = true): Part {
  const m: Part = {};
  for (const k in raw) m[k] = normValue(raw[k]!);

  if (pruneShadows) m["box-shadow"] = pruneShadow(m["box-shadow"])!;
  if (m["box-shadow"] === undefined) delete m["box-shadow"];

  const img = m["background-image"];
  if (img && img !== "none") {
    const layers = splitTop(img);
    const keep = layers.map((l) => {
      if (/url\(/.test(l)) return true;
      const cs = hexesIn(l);
      return !(cs.length && cs.every(isZeroAlphaHex));
    });
    if (keep.some((k) => !k)) {
      for (const p of BG_LISTS) {
        if (!m[p]) continue;
        let list = splitTop(m[p]!);
        if (list.length !== layers.length) list = layers.map((_, i) => list[i % list.length]!);
        const kept = list.filter((_, i) => keep[i]);
        m[p] = kept.length ? kept.join(", ") : p === "background-image" ? "none" : list[0]!;
      }
    }
  }
  return m;
}

/* Longhand families that print as one shorthand: if any member differs,
   the whole family is kept so the shorthand can be written. */
const SIDES = ["top", "right", "bottom", "left"];
const FAMILIES: string[][] = [
  SIDES,
  SIDES.map((s) => `border-${s}-width`),
  SIDES.map((s) => `border-${s}-style`),
  SIDES.map((s) => `border-${s}-color`),
  ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"],
  ["overflow-x", "overflow-y"],
  BG_LISTS,
];

function diffParts(t: Part, b: Part): Part {
  const out: Part = {};
  for (const k in t) if (t[k] !== b[k]) out[k] = t[k]!;
  for (const fam of FAMILIES) {
    if (fam.some((k) => k in out)) for (const k of fam) if (t[k] !== undefined) out[k] = t[k]!;
  }
  if ("background-image" in out) {
    if (out["background-image"] === "none") for (const p of BG_LISTS) delete out[p];
    else
      for (const p of BG_LISTS.slice(1)) {
        const v = out[p];
        if (v !== undefined && splitTop(v).every((x) => BG_INITIAL[p]!.includes(x))) delete out[p];
      }
  }
  return out;
}

/* --------------------------------------------------------------- prober */

/* Logical properties (border-start-end-radius, inset-block-start…) are
   computed aliases of the physical ones, which are what get printed. */
const LOGICAL = /(^|-)(block|inline|start|end)(-|$)/;

/* Chrome lists a few shorthands (background-position, text-decoration…)
   among the computed longhands; reading both would print things twice. A
   property is a shorthand if setting it sets more than one declaration. */
const shorthands = new Map<string, boolean>();
const isShorthand = (p: string) => {
  let v = shorthands.get(p);
  if (v === undefined) {
    const st = document.createElement("div").style;
    st.setProperty(p, "inherit");
    shorthands.set(p, (v = st.length > 1));
  }
  return v;
};

const readRaw = (win: Window, el: Element, pseudo?: string): Part | null => {
  const cs = win.getComputedStyle(el, pseudo);
  if (pseudo && (cs.content === "none" || cs.content === "normal")) return null;
  const m: Part = {};
  for (let i = 0; i < cs.length; i++) {
    const p = cs[i]!;
    if (p.startsWith("--") || p.startsWith("-webkit-") || IGNORE.has(p) || LOGICAL.test(p) || isShorthand(p)) continue;
    m[p] = cs.getPropertyValue(p);
  }
  return m;
};

const FRAME_BASE = `.bk-probe{display:block;width:${PROBE_W}px;height:${PROBE_H}px;margin:0;padding:0;border:0}`;

class Frame {
  private constructor(readonly iframe: HTMLIFrameElement, private baseline: Record<PartName, Part>) {}

  get win() {
    return this.iframe.contentWindow!;
  }
  get doc() {
    return this.iframe.contentDocument!;
  }

  static async create(css: string): Promise<Frame> {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.tabIndex = -1;
    // offscreen but rendered: a display:none frame has no computed style
    Object.assign(iframe.style, {
      position: "fixed", left: "-10000px", top: "0", width: "400px", height: "400px",
      border: "0", visibility: "hidden", pointerEvents: "none",
    });
    const loaded = new Promise((r) => (iframe.onload = r));
    iframe.srcdoc = `<!doctype html><html><head><style id="css"></style><style id="light"></style><style>${FRAME_BASE}</style></head><body></body></html>`;
    document.body.appendChild(iframe);
    await loaded;
    iframe.contentDocument!.getElementById("css")!.textContent = css;
    const f = new Frame(iframe, { host: {}, before: {}, after: {} });
    f.refreshBaseline();
    return f;
  }

  setCss(css: string) {
    this.doc.getElementById("css")!.textContent = css;
    this.refreshBaseline();
  }

  setLight(light: Light) {
    const d = [
      `--amb-light-x:${light.x}`, `--amb-light-y:${light.y}`,
      `--amb-key-light-intensity:${light.key}`, `--amb-fill-light-intensity:${light.fill}`,
      `--amb-light-hue:${light.hue}`, `--amb-light-saturation:${light.sat}%`,
    ];
    if (light.albedo.trim()) d.push(`--amb-albedo:${light.albedo.trim()}`);
    this.doc.getElementById("light")!.textContent = `:root{${d.join(";")}}`;
    this.refreshBaseline();
  }

  private refreshBaseline() {
    // a pseudo baseline is the pseudo of an unstyled element, read with its
    // content forced so it reports real computed values instead of none
    const st = this.doc.createElement("style");
    st.textContent = ".bk-probe.bk-base::before,.bk-probe.bk-base::after{content:''}";
    this.doc.head.appendChild(st);
    const el = this.doc.createElement("div");
    el.className = "bk-probe bk-base";
    this.doc.body.appendChild(el);
    for (const p of PARTS) {
      const m = normMap(readRaw(this.win, el, PSEUDO[p])!);
      if (p !== "host") delete m["content"];
      this.baseline[p] = m;
    }
    el.remove();
    st.remove();
  }

  baselineOf(p: PartName) {
    return this.baseline[p];
  }

  snap(className: string, radius: number, pruneShadows = true): Snap {
    const el = this.doc.createElement("div");
    el.className = `bk-probe ${className}`;
    if (radius) el.style.borderRadius = `${radius}px`;
    this.doc.body.appendChild(el);
    const snap = {} as Snap;
    for (const p of PARTS) {
      const raw = readRaw(this.win, el, PSEUDO[p]);
      if (!raw) {
        snap[p] = null as never;
        continue;
      }
      snap[p] = diffParts(normMap(raw, pruneShadows), this.baseline[p]);
    }
    el.remove();
    return snap;
  }

  /** Read a derived ambient token (an unregistered custom property) as a literal colour. */
  token(expr: string): string {
    const el = this.doc.createElement("div");
    el.className = "bk-probe";
    el.style.color = expr;
    this.doc.body.appendChild(el);
    const v = normValue(this.win.getComputedStyle(el).color);
    el.remove();
    return v;
  }
}

/* -------------------------------------------------------------- printer */

const compress4 = (t: string, r: string, b: string, l: string) =>
  r === l ? (t === b ? (t === r ? t : `${t} ${r}`) : `${t} ${r} ${b}`) : `${t} ${r} ${b} ${l}`;

type Decl = [string, string];

function printPart(part: Part, host: Part | null): Decl[] {
  const m = { ...part };
  const out: Decl[] = [];
  const take = (k: string) => {
    const v = m[k];
    delete m[k];
    return v;
  };
  const four = (keys: string[], short: string) => {
    if (!keys.every((k) => k in m)) return;
    const [t, r, b, l] = keys.map(take) as [string, string, string, string];
    out.push([short, compress4(t, r, b, l)]);
  };

  // radius first: it is the one property the person chose rather than the light
  const radiusKeys = ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"];
  if (radiusKeys.every((k) => k in m)) {
    const vals = radiusKeys.map(take) as string[];
    const hostVals = host && radiusKeys.map((k) => host[k] ?? "0px");
    let v = vals.every((x) => x === vals[0]) ? vals[0]! : vals.join(" ");
    if (hostVals && hostVals.join() === vals.join()) v = "inherit";
    out.push(["border-radius", v]);
  }
  if ("content" in m) out.push(["content", take("content")!]);
  if ("position" in m) {
    const pos = take("position")!;
    out.push(["position", pos]);
    if ((pos === "absolute" || pos === "fixed") && m["display"] === "block") delete m["display"];
  }
  four(SIDES, "inset");
  four(SIDES.map((s) => `border-${s}-style`), "border-style");
  four(SIDES.map((s) => `border-${s}-width`), "border-width");
  four(SIDES.map((s) => `border-${s}-color`), "border-color");
  if ("overflow-x" in m && "overflow-y" in m) {
    const x = take("overflow-x")!, y = take("overflow-y")!;
    out.push(["overflow", x === y ? x : `${x} ${y}`]);
  }
  if ("background-position-x" in m && "background-position-y" in m) {
    const xs = splitTop(take("background-position-x")!), ys = splitTop(take("background-position-y")!);
    const n = Math.max(xs.length, ys.length);
    const pos = Array.from({ length: n }, (_, i) => `${xs[i % xs.length]} ${ys[i % ys.length]}`);
    m["background-position"] = pos.join(", ");
  }
  for (const k of Object.keys(m)) {
    const v = m[k]!;
    if (k === "backdrop-filter") out.push(["-webkit-backdrop-filter", v]);
    out.push([k, v]);
  }
  return out;
}

/* Shrink a printed value: drop the 0 of leading decimals, 0px → 0. */
const tighten = (v: string) =>
  outsideUrls(v, (s) =>
    s
      .replace(/(?<![\w.#])(-?)0\.(\d)/g, "$1.$2")
      .replace(/(?<![\w.#])0px\b/g, "0")
      .replace(/,\s+/g, ",")
  );

type Rule = { sel: string[]; decls: Decl[] };

function printRules(rules: Rule[], minify: boolean): string {
  // merge rules whose declaration blocks are identical (selectors never
  // conflict across recipes: every selector targets its own class)
  const merged: Rule[] = [];
  const byBody = new Map<string, Rule>();
  for (const r of rules) {
    if (!r.decls.length) continue;
    // never merge :hover / :active rules: hoisting one to an earlier
    // block's position would flip its source order against its siblings
    const body = /:(hover|active)\b/.test(r.sel.join()) ? null : JSON.stringify(r.decls);
    const prev = body === null ? undefined : byBody.get(body);
    if (prev) prev.sel.push(...r.sel);
    else {
      const n = { sel: [...r.sel], decls: r.decls };
      if (body !== null) byBody.set(body, n);
      merged.push(n);
    }
  }
  return merged
    .map((r) =>
      minify
        ? `${r.sel.join(",")}{${r.decls.map(([k, v]) => `${k}:${tighten(v)}`).join(";")}}`
        : `${r.sel.join(",\n")} {\n${r.decls.map(([k, v]) => `  ${k}:${prettyValue(k, v)};`).join("\n")}\n}`
    )
    .join(minify ? "" : "\n\n");
}

const prettyValue = (k: string, v: string) => {
  if (k === "box-shadow" || k === "background-image" || k === "transition") {
    const layers = splitTop(v);
    if (layers.length > 1) return "\n    " + layers.join(",\n    ");
  }
  return " " + v;
};

/* ------------------------------------------------------------------ API */

export type BakeResult = {
  css: string;
  notes: string;
  bytes: number;
  snaps: Record<string, Snap>;
  states: Record<string, StateSnaps>;
  tokens: { surface: string; text: string; lume: string };
};

export type Mismatch = { recipe: string; part: PartName; prop: string; expected: string | undefined; got: string | undefined };

export class Baker {
  private constructor(private probe: Frame, private check: Frame, readonly ambientCss: string) {}

  static async create(ambientCss: string): Promise<Baker> {
    const [probe, check] = await Promise.all([Frame.create(ambientCss), Frame.create("")]);
    return new Baker(probe, check, ambientCss);
  }

  bake(s: Settings, describe: (r: Recipe) => string, lightLabel: string): BakeResult {
    this.probe.setLight(s.light);
    const pre = s.prefix.trim() || "bk";
    const rules: Rule[] = [];
    const snaps: Record<string, Snap> = {};
    const states: Record<string, StateSnaps> = {};
    const tokens = {
      surface: this.probe.token("var(--amb-lit)"),
      text: this.probe.token("var(--amb-label)"),
      lume: this.probe.token("var(--amb-lume)"),
    };
    if (s.tokens)
      rules.push({
        sel: [":root"],
        decls: [
          [`--${pre}-surface`, tokens.surface],
          [`--${pre}-text`, tokens.text],
          [`--${pre}-lume`, tokens.lume],
        ],
      });

    for (const r of s.recipes) {
      const cls = `.${pre}-${r.name}`;
      const hasStates = r.hover !== null || r.active !== null;
      const at = (lvl: Level) => this.probe.snap(ambientClasses(r, lvl).join(" "), r.radius, !hasStates);
      const snap = at(r.elevation);
      const hover = r.hover !== null ? at(r.hover) : null;
      const active = r.active !== null ? at(r.active) : null;
      if (hasStates) this.jointPrune([snap, hover, active].filter((x): x is Snap => !!x));
      snaps[r.id] = snap;
      states[r.id] = { hover, active };

      // ambient positions material hosts at ZERO specificity (:where), so a
      // host that positions itself keeps its own; keep that in the output
      const host = { ...snap.host };
      const pos = host["position"];
      delete host["position"];
      if (pos) rules.push({ sel: [`:where(${cls})`], decls: [["position", pos]] });

      const hostDecls = printPart(host, null);
      const stateRules: Rule[] = [];
      const changed = new Set<string>();
      // :active is pressed WHILE hovered on a pointer, and without hover on
      // touch, so it must restate whatever differs from either
      const seq: [string, Snap | null, Snap[]][] = [
        ["hover", hover, [snap]],
        ["active", active, hover ? [snap, hover] : [snap]],
      ];
      for (const [state, ss, refs] of seq) {
        if (!ss) continue;
        for (const p of PARTS) {
          const d = this.stateDelta(p, refs.map((x) => x[p]), ss[p]);
          if (!d) continue;
          delete d["position"];
          if (p === "host") Object.keys(d).forEach((k) => changed.add(k));
          if (Object.keys(d).length)
            stateRules.push({ sel: [`${cls}:${state}${p === "host" ? "" : "::" + p}`], decls: printPart(d, null) });
        }
      }
      if (changed.size) {
        const props = [...changed].filter((k) => k === "box-shadow" || k === "backdrop-filter" || k.startsWith("background"));
        if (props.length) hostDecls.push(["transition", props.map((k) => `${k} .2s ease`).join(", ")]);
      }
      rules.push({ sel: [cls], decls: hostDecls });
      for (const p of ["before", "after"] as const) {
        if (snap[p]) rules.push({ sel: [`${cls}::${p}`], decls: printPart(snap[p]!, snap.host) });
      }
      rules.push(...stateRules);
    }

    const body = printRules(rules, s.minify);
    const L = s.light;
    const lightLine = `light ${lightLabel}: x ${L.x}, y ${L.y}, key ${L.key}, fill ${L.fill}, hue ${L.hue}, saturation ${L.sat}%${L.albedo.trim() ? `, albedo ${L.albedo.trim()}` : ""}`;
    const header = s.minify
      ? `/* ambient css, baked — ${lightLine} */\n`
      : `/* Ambient CSS, baked for ONE light — static, no custom properties to set.\n   ${lightLine}\n   Classes:\n${s.recipes
          .map((r) => `   .${pre}-${r.name} — ${describe(r)}`)
          .join("\n")}\n*/\n\n`;
    const css = header + body + "\n";
    const notes = agentNotes(s, pre, describe, lightLine, tokens);
    return { css, notes, bytes: new Blob([css]).size, snaps, states, tokens };
  }

  /** Drop the box-shadow layers that are no-ops in EVERY state, so the
      lists stay index-aligned and a :hover transition interpolates. */
  private jointPrune(list: Snap[]) {
    for (const p of PARTS) {
      const bl = this.probe.baselineOf(p)["box-shadow"] ?? "none";
      const vals = list.map((sn) => sn[p]?.["box-shadow"] ?? bl);
      const layers = vals.map((v) => (v === "none" ? null : splitTop(v)));
      const lens = new Set(layers.filter(Boolean).map((l) => l!.length));
      const aligned = lens.size === 1;
      const n = [...lens][0] ?? 0;
      const keep = Array.from({ length: n }, (_, i) => layers.some((l) => l && !shadowLayerIsNoop(l[i]!)));
      list.forEach((sn, j) => {
        const part = sn[p];
        if (!part || part["box-shadow"] === undefined) return;
        const v = aligned ? layers[j]!.filter((_, i) => keep[i]).join(", ") || "none" : pruneShadow(part["box-shadow"])!;
        if (v === bl) delete part["box-shadow"];
        else part["box-shadow"] = v;
      });
    }
  }

  /** What a state rule must restate: every property (whole family) that
      differs from any of the rules it may be layered over. */
  private stateDelta(p: PartName, refs: (Part | null)[], state: Part | null): Part | null {
    if (!state && refs.every((r) => !r)) return null;
    const bl = this.probe.baselineOf(p);
    const s = state ?? bl;
    const keys = new Set([...Object.keys(s), ...refs.flatMap((r) => Object.keys(r ?? {}))]);
    const out: Part = {};
    for (const k of keys) {
      const sv = s[k] ?? bl[k];
      if (sv !== undefined && refs.some((r) => ((r ?? bl)[k] ?? bl[k]) !== sv)) out[k] = sv;
    }
    for (const fam of FAMILIES)
      if (fam.some((k) => k in out)) for (const k of fam) { const v = s[k] ?? bl[k]; if (v !== undefined) out[k] = v; }
    if ("background-image" in out && out["background-image"] !== "none")
      for (const k of BG_LISTS.slice(1)) if (!(k in s)) delete out[k];
    delete out["content"];
    return Object.keys(out).length ? out : null;
  }

  /** Re-measure the baked CSS on its own, without ambient.css, and diff
      against the source — base styles, and the :hover / :active rules via
      stand-in classes (computed style cannot see a real pointer state). */
  verify(css: string, s: Settings, result: Pick<BakeResult, "snaps" | "states">): Mismatch[] {
    this.check.setCss(css.replace(/:hover\b/g, ".bk-is-hover").replace(/:active\b/g, ".bk-is-active"));
    const pre = s.prefix.trim() || "bk";
    const bad: Mismatch[] = [];
    const cmp = (name: string, want: Snap, got: Snap) => {
      for (const p of PARTS) {
        const a = want[p] ?? {}, b = got[p] ?? {};
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
          if (k === "display" || k.startsWith("transition")) continue;
          const av = k === "box-shadow" ? pruneShadow(a[k]) : a[k];
          if (av !== b[k] && !(av === "none" && b[k] === undefined))
            bad.push({ recipe: name, part: p, prop: k, expected: av, got: b[k] });
        }
      }
    };
    for (const r of s.recipes) {
      const want = result.snaps[r.id];
      if (!want) continue;
      const c = `${pre}-${r.name}`;
      // radius is printed into the class, so the check probe gets none inline
      cmp(r.name, want, this.check.snap(c, 0));
      const st = result.states[r.id];
      if (st?.hover) cmp(`${r.name}:hover`, st.hover, this.check.snap(`${c} bk-is-hover`, 0));
      if (st?.active)
        cmp(`${r.name}:active`, st.active, this.check.snap(`${c} bk-is-active${st.hover ? " bk-is-hover" : ""}`, 0));
    }
    return bad;
  }
}

function agentNotes(
  s: Settings,
  pre: string,
  describe: (r: Recipe) => string,
  lightLine: string,
  tokens: { surface: string; text: string; lume: string }
): string {
  const lines = [
    `## Baked Ambient CSS (${lightLine})`,
    ``,
    `Static CSS — no variables to set, no JavaScript, no dependency. Paste the stylesheet once; apply ONE of these classes per element (they are complete on their own and are not meant to be combined with each other):`,
    ``,
    ...s.recipes.map((r) => {
      const notes: string[] = [];
      if (r.material === "glass") notes.push("place over other content: it blurs and tints what is behind it");
      if (["brushed", "brushed-round", "blasted"].includes(r.material))
        notes.push("its ::before/::after carry the grain and overflow is hidden: don't use those pseudo-elements yourself");
      if (r.surface === "none" && r.material !== "glass") notes.push("transparent fill: give it a background yourself");
      return `- \`.${pre}-${r.name}\` — ${describe(r)}${r.radius ? `, ${r.radius >= 9999 ? "pill / circle" : `${r.radius}px corners`}` : ""}.${notes.length ? ` Note: ${notes.join("; ")}.` : ""}`;
    }),
    ``,
    `Every shadow, highlight and gradient assumes the light above, so:`,
    `- Put these elements on a background of ${tokens.surface}${s.tokens ? ` (\`var(--${pre}-surface)\`)` : ""}: the surface colour under this light. Other backgrounds work, but the edge highlights were measured against it.`,
    `- Use ${tokens.text}${s.tokens ? ` (\`var(--${pre}-text)\`)` : ""} for label text and ${tokens.lume}${s.tokens ? ` (\`var(--${pre}-lume)\`)` : ""} for an accent or indicator glow.`,
    `- Don't override \`box-shadow\`, \`background\` or \`filter\` on these classes, or you will remove the lighting. Width, height, padding, layout and text are yours to set. \`border-radius\` can be changed; the shadows follow it.`,
    `- Don't mirror or rotate them: the light direction is baked in.`,
  ];
  return lines.join("\n");
}
