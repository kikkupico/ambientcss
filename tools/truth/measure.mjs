/* Runs in the page: every lit part as a solid, with the part it is on. px = mm. */
export function measure() {
  const scene = document.querySelector(".amb-scene");
  const origin = scene.getBoundingClientRect();
  const probe = scene.appendChild(document.createElement("i"));
  const linear = (color) => {
    probe.style.color = `color-mix(in srgb-linear, ${color}, ${color})`;
    return getComputedStyle(probe).color.match(/-?[\d.]+(e-?\d+)?/g).slice(0, 3).map(Number);
  };
  const parts = [...scene.querySelectorAll(".ambient")];
  const solids = parts.map((el) => {
    const style = getComputedStyle(el);
    const number = (name) => parseFloat(style.getPropertyValue(`--amb-${name}`)) || 0;
    const has = (name) => el.classList.contains(name);
    const r = el.getBoundingClientRect();
    const [w, h] = [r.width, r.height];
    const curve = (number("curve") * w) / 4;
    return {
      on: parts.indexOf(el.parentElement.closest(".ambient")),
      box: [r.left - origin.left, r.top - origin.top, r.right - origin.left, r.bottom - origin.top],
      radius: Math.min(parseFloat(style.borderTopLeftRadius), w / 2, h / 2),
      height: number("thickness"), up: number("elevation"), gap: number("gap"), edge: number("fillet-width"),
      sink: has("amb-surface-concave") ? curve : has("amb-surface-convex") ? -curve : 0,
      rim: has("amb-edge-cut") ? "cut" : has("amb-edge-satin") ? "satin" : null,
      mat: { "amb-mat-brushed": "brushed", "amb-mat-brushed-round": "spun", "amb-mat-blasted": "blasted", "amb-mat-shiny": "shiny", "amb-mat-glass": "glass" }[el.className.match(/amb-mat-[\w-]+/)?.[0]] ?? null,
      paint: linear(style.getPropertyValue("--_paint")),
    };
  });
  const ground = linear(getComputedStyle(scene).getPropertyValue("--amb-ground"));
  probe.remove();
  return { ground, solids };
}
