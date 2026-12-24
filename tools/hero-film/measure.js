/* Runs in the page. Reads the console out of the DOM as solid things: what is
   raised, what is sunk, what is printed and what gives light, in px = mm with
   heights from the v4 properties. ambient3d/v4/console.py builds the result. */
export function measure() {
  const film = document.querySelector(".film");
  const origin = film.getBoundingClientRect();
  const probe = film.appendChild(document.createElement("i"));
  probe.style.display = "none";
  const canvas = document.createElement("canvas").getContext("2d");
  const round = (v) => Math.round(v * 1000) / 1000;

  /** Any CSS colour as linear rgb + alpha. */
  const linear = (color) => {
    probe.style.color = `color-mix(in srgb-linear, ${color}, ${color})`;
    const parts = getComputedStyle(probe).color.match(/-?[\d.]+(e-?\d+)?/g).map(Number);
    return [...parts.slice(0, 3).map((v) => Math.round(v * 1e5) / 1e5), parts[3] ?? 1];
  };
  const number = (style, name) => parseFloat(style.getPropertyValue(name)) || 0;
  const has = (el, name) => el.classList.contains(name);
  const chain = (el) => {
    const out = [];
    for (let e = el; e && e !== film; e = e.parentElement) out.push(e);
    return out;
  };
  /** Height of the face `el` lies on. A cap in an opening is measured from the
   *  panel; print in one lies on its floor. */
  const under = (el, cap) =>
    onKnob(el) +
    chain(el.parentElement).reduce((z, e) => {
      const style = getComputedStyle(e);
      const stands = has(e, "ambient") ? number(style, "--amb-thickness") : 0;
      if (stands > 0) {
        cap = true;
        return z + stands + dome(e, style);
      }
      if (stands < 0 && !cap) return z + stands;
      return z + Number(e.dataset.standsOn ?? 0);
    }, 0);
  /** A knob's pointer is a neighbour of its cap in the DOM, but lies on it. */
  const onKnob = (el) => {
    const cap = el.closest(".ambx-frame-actuator") && el.closest(".ambx-rotary")?.querySelector(".ambient");
    if (!cap) return 0;
    const style = getComputedStyle(cap);
    return number(style, "--amb-thickness") + dome(cap, style);
  };
  const dome = (el, style) => (has(el, "amb-surface-convex") ? (number(style, "--amb-curve") * el.offsetWidth) / 4 : 0);
  const angle = (el) =>
    chain(el).reduce((a, e) => {
      const m = new DOMMatrix(getComputedStyle(e).transform);
      return a + (Math.atan2(m.b, m.a) * 180) / Math.PI;
    }, 0);
  const opacity = (el) => chain(el).reduce((o, e) => o * Number(getComputedStyle(e).opacity), 1);
  const lights = (el) => chain(el).some((e) => has(e, "amb-self-lit") || getComputedStyle(e).zIndex === "10");
  const centre = (el) => {
    const r = el.getBoundingClientRect();
    return [round((r.left + r.right) / 2 - origin.left), round((r.top + r.bottom) / 2 - origin.top)];
  };

  const solids = [];
  const marks = [];
  const texts = [];
  const shapes = [];
  for (const el of film.querySelectorAll("*")) {
    const style = getComputedStyle(el);
    if (el === probe || style.display === "none" || style.visibility === "hidden") continue;
    if (el.tagName === "path") {
      const m = el.getScreenCTM();
      const n = 90;
      const length = el.getTotalLength();
      shapes.push({
        z: under(el, false),
        color: linear(style.fill),
        points: Array.from({ length: n }, (_, i) => {
          const p = el.getPointAtLength((length * i) / n).matrixTransform(m);
          return [round(p.x - origin.left), round(p.y - origin.top)];
        }),
      });
      continue;
    }
    const turned = angle(el);
    const { width: w, height: h } = Math.abs(turned) < 0.01 ? el.getBoundingClientRect() : { width: el.offsetWidth, height: el.offsetHeight };
    const radius = Math.min(parseFloat(style.borderTopLeftRadius) * (style.borderTopLeftRadius.endsWith("%") ? w / 100 : 1), w / 2, h / 2);
    const thickness = has(el, "ambient") ? number(style, "--amb-thickness") : 0;
    if (thickness) {
      const sunk = thickness < 0;
      const curve = (number(style, "--amb-curve") * w) / 4;
      solids.push({
        kind: sunk ? "sunk" : "raised",
        name: el.className.split(" ")[0],
        at: centre(el), w: round(w), h: round(h), radius: round(radius),
        z: under(el, true),
        height: thickness,
        gap: number(style, "--amb-gap"),
        inside: chain(el.parentElement).some((e) => has(e, "ambient") && number(getComputedStyle(e), "--amb-thickness") < 0),
        sink: has(el, "amb-surface-concave") ? curve : has(el, "amb-surface-convex") ? -curve : 0,
        edge: number(style, "--amb-fillet-width"),
        cut: has(el, "amb-edge-cut"),
        shiny: has(el, "amb-mat-shiny"),
        paint: linear(style.getPropertyValue("--_paint")).slice(0, 3),
      });
    } else {
      const color = linear(style.backgroundColor);
      const shown = color[3] * opacity(el);
      if (shown > 0.02 && w && h) {
        marks.push({ at: centre(el), w: round(w), h: round(h), radius: round(radius), angle: round(turned), z: under(el, false), light: lights(el), color: color.slice(0, 3), shown: round(shown) });
      }
    }
    const after = getComputedStyle(el, "::after");
    if (has(el, "amb-plugin-thumb") && after.content !== "none") {
      marks.push({ at: centre(el), w: parseFloat(after.width), h: parseFloat(after.height), radius: 1, angle: 0, z: under(el, false) + number(style, "--amb-thickness"), light: false, color: linear(after.backgroundColor).slice(0, 3), shown: 1 });
    }
    for (const node of el.childNodes) {
      if (node.nodeType !== 3 || !node.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      const text = style.textTransform === "uppercase" ? node.data.trim().toUpperCase() : node.data.trim();
      canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      canvas.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
      const m = canvas.measureText(text);
      const baseline = r.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      texts.push({
        text, z: under(el, false), light: lights(el),
        box: [r.left - m.actualBoundingBoxLeft - origin.left, baseline - m.actualBoundingBoxAscent - origin.top, r.left + m.actualBoundingBoxRight - (parseFloat(style.letterSpacing) || 0) - origin.left, baseline + m.actualBoundingBoxDescent - origin.top].map(round),
        color: linear(style.color).slice(0, 3), shown: round(opacity(el)),
      });
    }
  }
  const desk = linear(getComputedStyle(film).getPropertyValue("--amb-ground")).slice(0, 3);
  probe.remove();
  return { frame: window.filmFrame, theme: window.filmRoom.theme, desk, solids, marks, texts, shapes };
}
