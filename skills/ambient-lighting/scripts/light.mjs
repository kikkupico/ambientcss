/* light({ ambient, ... }) returns one stylesheet. Lights a design system that is already there: its own selectors stand in for
   Ambient's classes, so neither its HTML nor its components change.

     ambient        the text of node_modules/@ambientcss/css/src/ambient.css
     raised, sunk   selectors of things that stand up, and of wells
     curved         those of the raised that bulge a little, by --amb-curve
     scene, scope   the page, and what is drawn outside it (menus, dialogs)
     drawn          parts that are pseudo-elements. These can't wear a class or sit
                    in :is(), so the rules are written out for each
     theme          CSS for the heights and the paints. match(<colour>) in it is the
                    paint that comes out as that colour, on a flat face under this lamp */

/** The end of the brackets that open at `from` */
const close = (text, from, open, shut) => {
  for (let i = from, depth = 0; i < text.length; i++) {
    if (text[i] === open) depth++;
    if (text[i] === shut && !--depth) return i;
  }
  throw new Error(`Not closed: ${text.slice(from, from + 60)}`);
};

const match = (css) => {
  for (let at; (at = css.indexOf("match(")) >= 0; ) {
    const end = close(css, at + 5, "(", ")");
    const paint = ["r", "g", "b"].map((c) => `max(0, (${c} - var(--_amb-ss)) / var(--_amb-dd))`).join(" ");
    css = `${css.slice(0, at)}color(from ${css.slice(at + 6, end)} srgb-linear ${paint})${css.slice(end + 1)}`;
  }
  return css;
};

export function light({ ambient, raised, sunk, curved = [], scene, scope = [], also = [], drawn = [], theme }) {
  let css = ambient.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n\s*\n+/g, "\n");
  const rule = (selector) => {
    const at = css.indexOf(`\n${selector} {`);
    if (at < 0) throw new Error(`ambient.css has no rule for ${selector}`);
    const open = css.indexOf("{", at);
    return css.slice(open + 1, close(css, open, "{", "}")).trim();
  };

  const base = [
    rule("*"),
    "--amb-chamfer-width: 1; --amb-fillet-width: 1; --amb-gap: 0; --amb-elevation: 0; --amb-chamfer: 0; --amb-fillet: 0; --amb-shade: 1;",
    rule(":where(:root, .ambient, .amb-surface-concave, .amb-surface-concave-h, .amb-surface-convex)"),
    rule(".ambient"),
    rule(":where(.amb-scene, .amb-scope) *"),
  ].join("\n");
  const flat = `${base}\nbackground: var(--amb-lit);`;
  const dome = `${base}\n${rule(".amb-surface-concave, .amb-surface-convex")}\n${rule(".amb-surface-convex")}\n--amb-curve: .3; --amb-fillet: 1;`;
  /* High contrast mode takes shadows and paints away. ambient.css outlines what wears .ambient, not these. */
  const written = drawn.map(({ on, shape = "flat", edit = (x) => x, css: own }) => `${on} {\n${edit(shape === "dome" ? dome : flat)}\n${own}\n}\n@media (forced-colors: active) { ${on} { outline: 1px solid; outline-offset: -1px; } }`);

  /* Parts place themselves. */
  css = css.replace(/:where\(\.ambient\) \{\s*position: relative;/, ":where(.ambient) {");
  const names = { ambient: [...raised, ...sunk, ...also], "amb-surface": [...raised, ...sunk].filter((part) => !curved.includes(part)), "amb-surface-convex": curved, "amb-fillet": raised, "amb-scene": [scene], "amb-scope": scope };
  for (const [name, list] of Object.entries(names)) {
    if (list.length) css = css.replace(new RegExp(`(^|[\\s,(])\\.${name}(?![\\w-])(?=[^{};]*\\{)`, "gm"), (_, lead) => `${lead}:is(.${name}, ${list.join(", ")})`);
  }
  return `/* Made from @ambientcss/css by its light.mjs. MIT, github.com/kikkupico/ambientcss */\n${css}\n${written.map(match).join("\n")}\n${match(theme)}`;
}
