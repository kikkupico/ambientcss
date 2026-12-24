import { Copy } from "./Copy";
import { Head } from "./Head";
import sizes from "./sizes.json";
import speed from "./speed.json";

const DOCS = "https://kikkupico.github.io/ambientcss/";
const { css, components, styles, field, knob, traced, tracedCss } = sizes;

const kb = (...files: { gzip: number }[]) => `${(files.reduce((sum, { gzip }) => sum + gzip, 0) / 1000).toFixed(1)} kB`;
const ms = (time: number) => `${Math.round(time)} ms`;
const range = ([low = 0, high = 0]: number[]) => (Math.round(low) === Math.round(high) ? ms(high) : `${Math.round(low)}–${ms(high)}`);

type Way = { name: string; about: string; command: string; use: string; href: string; link: string };
const WAYS: Way[] = [
  {
    name: "CSS",
    about: `Every class, for any HTML. ${kb(css)} gzipped, with no JavaScript.`,
    command: "npm i @ambientcss/css",
    use: `import "@ambientcss/css/ambient.css";`,
    href: `${DOCS}ambient-css/install`,
    link: "CSS docs",
  },
  {
    name: "React components",
    about: `The controls and their styles add ${kb(components, styles)} gzipped. Controls you don't use are left out: the knob alone is ${kb(knob)} of JavaScript. The Field kit's field.css is ${kb(field)} more.`,
    command: "npm i @ambientcss/css @ambientcss/components",
    use: `import "@ambientcss/css/ambient.css";\nimport "@ambientcss/components/styles.css";\nimport { AmbientProvider, AmbientKnob } from "@ambientcss/components";`,
    href: `${DOCS}ambient-components/install`,
    link: "Components docs",
  },
  {
    name: "Tailwind and shadcn/ui",
    about: "Adds the stylesheet, and a lamp for light and dark. For a kit, end it with arcade-kit, receiver-kit, halo-kit or line-kit.",
    command: "npx shadcn@latest add kikkupico/ambientcss/ambient",
    use: "",
    href: `${DOCS}guide/tailwind-shadcn`,
    link: "Tailwind and shadcn docs",
  },
  {
    name: "With an AI agent",
    about: "Skills for Claude Code, Cursor, Codex and others. One lights an app you already have, the other builds control panels and new kits.",
    command: "npx skills add kikkupico/ambientcss",
    use: "Light this app with Ambient CSS.",
    href: `${DOCS}guide/ai-agents`,
    link: "What the skills do",
  },
  {
    name: "Ray traced mode",
    about: `Experimental. It adds ${kb(traced, tracedCss)} gzipped, and needs WebGPU. Without it, the page stays in CSS.`,
    command: "npm i @ambientcss/css @ambientcss/traced",
    use: `import "@ambientcss/css/ambient.css";\nimport "@ambientcss/traced/traced.css";\nimport { AmbientTraced } from "@ambientcss/traced/react";`,
    href: "https://github.com/kikkupico/ambientcss/tree/master/packages/ambient-traced#readme",
    link: "Ray traced docs",
  },
  {
    name: "Without a build step",
    about: "The same stylesheet, from a CDN.",
    command: `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@ambientcss/css@4/dist/ambient.css">`,
    use: "",
    href: `${DOCS}examples/css-basic`,
    link: "An example",
  },
];

/** The two ways to light the same HTML. Sizes are written by `pnpm sizes`, speeds by `pnpm speed`. */
function Modes() {
  const rows: [string, string, string][] = [
    ["Download, gzipped", kb(css), kb(css, traced, tracedCss)],
    ["First draw", ms(speed.css.open), `+ ${(speed.traced.first / 1000).toFixed(1)} s`],
    ["Turning a knob, each frame", range(speed.css.knob), `${range(speed.traced.knob)} + GPU`],
    ["Moving the light, each frame", ms(speed.css.light), `${ms(speed.traced.light)} + GPU`],
  ];
  return (
    <div className="modes">
      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">CSS</th>
            <th scope="col">Ray traced</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {cells.map((cell, i) => <td key={i}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Main thread time for the console at the top, on one computer: {speed.machine}. A frame at 60 fps has 16.7 ms.
        Drawing counts too: the moving light ran at {speed.css.lightFps} fps in CSS and {speed.traced.lightFps} ray traced.
      </p>
    </div>
  );
}

/** How to get it, and what each part costs a page. */
export function Install() {
  return (
    <section id="installation">
      <Head title="Installation">Start with the stylesheet. Add the rest if you want it.</Head>
      <div className="ways">
        {WAYS.map(({ name, about, command, use, href, link }) => (
          <div key={name} className="way">
            <div>
              <h3>{name}</h3>
              <p>{about}</p>
              <a className="more" href={href} target="_blank" rel="noopener noreferrer">{link}</a>
            </div>
            <div className="way-code">
              {[command, use].filter(Boolean).map((code) => (
                <div key={code}>
                  <pre><code>{code}</code></pre>
                  <Copy text={code} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Head sub title="Size and speed">The same HTML, in CSS and ray traced. The switch at the top of the page turns on ray tracing.</Head>
      <Modes />
    </section>
  );
}
