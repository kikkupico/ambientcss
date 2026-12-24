---
name: ambient-kits
description: Builds React control panels that look like real hardware with @ambientcss/components - knobs, faders, sliders, switches, buttons and key banks, dressed by a kit (arcade cabinet, 1970s hi-fi receiver, stage controller, small field hardware) or by a new kit designed for the project. Use for synth, mixer, audio plug-in, drum machine, game, retro, dashboard or smart home controls, for "make a knob", or to design a new themed kit such as a cassette deck, cockpit or pinball machine.
license: MIT
---

# Control panels and kits

The **controls** own behaviour: dragging, keyboard, value and ARIA. A **kit** owns the look. The same page works
in every kit, so never rebuild a control to change how it looks.

## Pick a kit

| Kit | Look | Get it |
| --- | --- | --- |
| `pluginKit` | Quiet caps in the panel's own paint. The default, needs no provider | in the package |
| `fieldKit` | Small moulded hardware in plain colours | in the package, with `@ambientcss/components/field.css` |
| `arcadeKit` | Glossy buttons, steel spinner, ball-top lever, lit keys | `arcade-kit` |
| `receiverKit` | 1970s hi-fi: spun aluminium, engraved scales, bat toggles | `receiver-kit` |
| `haloKit` | Black rubber and gloss, LEDs that show every value | `halo-kit` |
| `lineKit` | Outlines only, short: a base for a new kit | `line-kit` |

If none fits what was asked for, design one: read [references/new-kit.md](references/new-kit.md).

## Set up

```bash
npm i @ambientcss/css @ambientcss/components
```

The last four are two files each, copied into the project. With a `components.json` (shadcn):

```bash
npx shadcn@latest add kikkupico/ambientcss/arcade-kit
```

Without one, in the folder for components:

```bash
curl -fO https://kikkupico.github.io/ambientcss/kits/arcade-kit.tsx -fO https://kikkupico.github.io/ambientcss/kits/arcade-kit.css
```

```tsx
import "@ambientcss/css/ambient.css";              // in Tailwind 4, import it in the CSS instead: layer(components)
import "@ambientcss/components/styles.css";
import { AmbientKitProvider, AmbientKnob, AmbientProvider, AmbientSwitch } from "@ambientcss/components";
import { arcadeKit } from "./arcade-kit";

export function Panel() {
  return (
    <AmbientProvider
      theme={{ lightX: -0.4, lightY: -1, lightDistance: 0.4, keyLight: 0.8, fillLight: 0.5, lightSaturation: 0 }}
      style={{ padding: 40, borderRadius: 24, "--amb-albedo": "#33363d", "--ambx-accent": "#ff7a2f" } as React.CSSProperties}
    >
      <AmbientKitProvider kit={arcadeKit}>
        <AmbientKnob label="Speed" defaultValue={40} look={{ color: "red" }} />
        <AmbientSwitch label="Sound" defaultValue look={{ color: "green" }} />
      </AmbientKitProvider>
    </AmbientProvider>
  );
}
```

- `AmbientProvider` is the panel and its lamp (an `amb-scene`): `--amb-albedo` is the panel's paint. Scenes don't
  nest, so inside a page that is already an `amb-scene`, leave it out.
- For a dark panel, lower `keyLight` and `fillLight` as well as the paint: kits have paints of their own.

## Controls

| Control | Value | Notable props |
| --- | --- | --- |
| `AmbientKnob` | number | `min` `max` `step` `detents`, `travel` (degrees), `input`, `variant` |
| `AmbientFader`, `AmbientSlider` | number | vertical, horizontal. `min` `max` `step` `detents` |
| `AmbientSwitch` | boolean | |
| `AmbientButton` | | `onPress`; `mode="toggle"` with a boolean `value`; `shape` `pill`, `round`, `square` |
| `AmbientSelect` | string | `options={[{ value, label }]}`, `orientation`, `multiple` (then `string[]`) |

All take `value` and `onChange(next)`, or `defaultValue`; `size` `sm`, `md`, `lg`; `disabled`; `variant` and `look`
for the kit's own versions. Every control needs a `label`, `aria-label` or, for a button, text.

Each control publishes `--ambx-percent` (0 to 1) on itself, so a meter next to it can be plain CSS.

## Lay out the panel like an instrument

- Group by task, with one large control for the main thing and small ones for the rest.
- Line controls up on a grid, with the same distance from each to its label. Leave room: shadows need space.
- One accent. In Arcade, colour means something: one colour per player or function.
- Labels are printed: short, small, in `var(--amb-label)`. No cards, borders or shadows round groups: use space or a
  sunken plate (`ambient amb-surface`, `--amb-thickness: -3`).
- Keep state per control or group. One state object for a large panel redraws everything while a knob turns.

## Check it

Open it in a browser and take a screenshot, light and dark. Then drag a knob and a fader, flip a switch, press
a button, and use Tab and the arrow keys. Fix what looks wrong before you call it done, and read the
console: the package warns about look props that the kit doesn't have.
