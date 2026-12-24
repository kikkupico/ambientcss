---
title: Kits
---

import { FieldKitPreview, KitComparisonPreview } from "@site/src/components/ComponentPreviews";

A **kit** is a named visual identity: a bundle of parts, tokens and
presentation defaults that dresses every control beneath it.

[Composing controls](./composing) covers dressing one control by hand. A kit
is the same thing applied to a whole panel — and it is how a look travels
between projects, because a kit is a plain object and publishing one is
publishing a module.

```tsx
import { AmbientKitProvider, AmbientKnob, AmbientSwitch } from "@ambientcss/components";

<AmbientKitProvider kit={lineKit}>
  <AmbientKnob label="LEVEL" defaultValue={68} />
  <AmbientSwitch label="ON" defaultValue />
</AmbientKitProvider>
```

The call sites do not change. Only the look does — the two columns below
render the same `AmbientKnob` and `AmbientSwitch` with the same props off the
same state, and differ only in the kit above them.

<KitComparisonPreview />

Or build one without writing any of it: the [Kit Builder](/kit-builder) lists
each control on the left, runs the one you pick on a stage in the kit's own
light, and shows its parts as layers beside it — select a layer and you are
editing that part. What it hands back is
the module: a real `ControlKit`, its imports, and the scene it was drawn
under. It goes all the way down to the parts themselves: see [Composing a kit
without code](#composing-a-kit-without-code) below.

## What ships

- **`pluginKit`** — the default, used whenever no kit is set. Caps with a
  bright-cut edge over dark openings, and one accent colour. It takes the panel's
  paint.

- **`fieldKit`** — the look of small hardware: moulded caps in plain colours, tight
  square keys, a sled switch. Its parts have colours of their own, so they keep
  them on any panel. In the dark, lower the light as well as the panel's paint, or its
  white parts stay bright.

<FieldKitPreview />

`fieldKit` has a stylesheet of its own, loaded after the main one:

```tsx
import { AmbientKitProvider, AmbientKnob, AmbientButton, fieldKit } from "@ambientcss/components";
import "@ambientcss/components/styles.css";
import "@ambientcss/components/field.css";

<AmbientKitProvider kit={fieldKit}>
  <AmbientKnob label="Gain" look={{ color: "accent" }} />
  <AmbientKnob label="Pan" variant="core" />
  <AmbientButton look={{ color: "white" }}>Play</AmbientButton>
</AmbientKitProvider>
```

- `variant` picks the knob: `skirt` (the default), `core`, a small machined one, or
  `encoder`.
- `look={{ color }}` paints any control: `white`, `pale`, `grey`, `black`, `accent`,
  `panel` for the panel's own paint, or any CSS colour.
- The accent is `--ambx-accent`. Set `--amb-field-accent` to give the kit another.

You can also write your own, or start from the default in the
[Kit Builder](/kit-builder).

## Kits to download

These are not in the package. Each is two files, a module and its stylesheet, that you
put in your app and change as you like:

- **Arcade**, a cabinet's control panel: glossy domed buttons, a steel spinner, a ball-top lever, and
  rockers and keys with a lamp inside. `look={{ color }}` paints any control `red`, `blue`, `yellow`, `green`,
  `white` or `black`; `--arcade-color` takes any other colour.
- **Receiver**, a 1970s hi-fi: spun aluminium, engraved scales, bat toggles and pilot
  lamps. Its knob comes as `dial` (the default) or `selector`.
- **Halo**, a stage controller: black rubber and gloss, with LEDs that show every value. Its
  knob comes as `level` (the default) or `pan`, which lights from the middle.
- **Line**, outlines only: a short one to start your own from.

Try and download them under **Ready-made kits** in the [Kit Builder](/kit-builder). In a project with
shadcn/ui, this adds one, with the packages it needs:

```bash
npx shadcn@latest add kikkupico/ambientcss/receiver-kit
```

Anywhere else:

```bash
curl -O https://kikkupico.github.io/ambientcss/kits/receiver-kit.tsx \
     -O https://kikkupico.github.io/ambientcss/kits/receiver-kit.css
```

```tsx
import { AmbientKitProvider, AmbientKnob } from "@ambientcss/components";
import "@ambientcss/components/styles.css";
import { receiverKit } from "./receiver-kit";

<AmbientKitProvider kit={receiverKit}>
  <AmbientKnob label="Volume" />
  <AmbientKnob label="Input" variant="selector" />
</AmbientKitProvider>
```

For the others, replace `receiver` with `arcade`, `halo` or `line`. The lamps take `--ambx-accent`.
Receiver's scales and pointers are luminous: with the lamp below about `0.5` they glow in
`--amb-lume`, whose hue is `lumeHue` on `AmbientProvider`.
Like `fieldKit`, Receiver's metal has a colour of its own, so lower the light as well as the
panel's paint for a dark panel.

## Writing one

The [Kit Builder](/kit-builder) will write this file for you; what follows is
what it writes.

```tsx
import type { ControlKit } from "@ambientcss/components";
import "./line-kit.css";

export const lineKit: ControlKit = {
  name: "line",
  rotary: () => ({
    className: "line-knob",
    parts: { base: <span className="line-ring" />, actuator: <span className="line-pointer" /> }
  }),
  latch: () => ({
    className: "line-switch",
    parts: { base: <span className="line-track" />, actuator: <span className="line-thumb" /> }
  }),
  looks: { rotary: [], latch: [] }
};
```

```css
.line-ring,
.line-track,
.line-thumb {
  position: absolute;
  inset: 0;
  border: 1.5px solid var(--amb-label);
  border-radius: 999px;
}

.line-pointer {
  position: absolute;
  top: 0;
  left: calc(50% - 1px);
  width: 2px;
  height: 40%;
  background: var(--amb-label);
}

.line-thumb {
  background: color-mix(in srgb, var(--amb-label) calc(var(--ambx-percent) * 100%), transparent);
}
```

The fields:

| Field | What it does |
| --- | --- |
| `<family>` | `(look) => { parts, className }` for `rotary`, `travel`, `press`, `latch`, `bank` |
| `defaults` | presentation-only prop defaults — `travel`, `input`, `animate` |
| `looks` | which look keys each family honours, used to warn in development |
| `variants` | the named versions each family draws, default first — see [below](#more-than-one-version-of-a-control) |

**A kit may be partial.** `lineKit` dresses knobs and switches and lets everything
else fall through to `pluginKit`. That is what a
real third-party kit looks like: it is not obliged to have an opinion about
everything.

**A kit is paint, not behaviour.** Everything a part needs is already
published on the control root — `--ambx-percent`, `--ambx-angle`,
`--ambx-size`, `data-dragging` — so most of a kit is a stylesheet and a
handful of `<span>`s. The thumb of `lineKit`'s switch mixes its own
colour from `--ambx-percent`; no React state reaches it.

**`className` replaces, it does not join.** The root class is part of the
look: `.amb-plugin-knob` carries the default knob's own sizes, and a kit
that replaces the parts has no use for them.

## More than one version of a control

A kit is not limited to one look per family. A desk might want a pill
switch for most things and a lit toggle for the master bus — both latches,
both in the same kit. Every preset takes a `variant` prop, which reaches the
family's function as `look.variant`; the function branches on it, and
`variants` lists the names so a misspelt one warns in development:

```tsx
import type { ControlKit, KitDress, KitLook } from "@ambientcss/components";
import { PluginCap, PluginSwitchSlot } from "@ambientcss/components";

const latchPill = (): KitDress => ({
  className: "amb-plugin-switch",
  parts: { base: <PluginSwitchSlot />, actuator: <PluginCap /> }
});

const latchToggle = (): KitDress => ({
  className: "desk-toggle",
  parts: { base: <span className="desk-toggle-track" />, actuator: <span className="desk-toggle-thumb" /> }
});

export const deskKit: ControlKit = {
  name: "desk",
  latch: (look: KitLook) => (look.variant === "toggle" ? latchToggle() : latchPill()),
  variants: { latch: ["pill", "toggle"] },
  looks: { latch: [] }
};
```

```tsx
<AmbientKitProvider kit={deskKit}>
  <AmbientSwitch label="MUTE" />                    {/* pill — the default */}
  <AmbientSwitch label="MASTER" variant="toggle" />
</AmbientKitProvider>
```

The first name is the default: a control with no `variant`, or one the kit
does not have, gets it. A family the kit leaves to `pluginKit` ignores
`variant` entirely, the same way it ignores any other kit's look props.

In the [Kit Builder](/kit-builder), **Add version** above a control's layers
starts another version — a copy of the one you are on, or a fresh start from
any seed — and each version has its own layers and root class. Name it, and
the export writes one dress function per version and the switch above.

## Composing a kit without code

There is no shallower mode in the [Kit Builder](/kit-builder): the layer list
is always the real thing — the control's four frames (shown as Panel, Base,
Moving and Top) as a list of elements, each one either a part this package
exports or a **shape**, which is a `<span>` with a generated rule behind it.
Every layer can be opened, hidden, reordered or duplicated, including the parts
the library ships.

A shape is not a lesser way of writing a part; it is what a part is. The form
covers:

| Field | What it writes |
| --- | --- |
| Placement | `inset` (**Fill**), a centred `width`/`height`, an **Edge** anchor — including *outside* the control's box, which is what a panel graphic needs — or **Wrap content** (in flow), the one a button's cap has to use |
| Structure | **Raised** is `.ambient` (a body with edges and a shadow), **Recessed** is `.ambient` with a negative thickness, **Flat** is neither |
| Surface, edge, material | `amb-surface*`, `amb-chamfer`/`amb-fillet`, `amb-mat-*` |
| Thickness, elevation | `--amb-thickness`, `--amb-elevation`, in px |
| Colour | an albedo the light then acts on, a flat paint, the scene's recess floor, the accent, **lit by value** (mixes the accent in from `--ambx-percent`, with no React anywhere near it), or ink |
| Hold the light | keeps the highlights still on a part that turns, by turning the light the other way |

**Start from** fills the list, for one control or for the whole kit from the toolbar:
*Plugin* for the default look, or *Blank*.

Two things live beside the parts rather than in them, because they belong to
the control root: the **root class** — the library classes the kit keeps, which
carry the token table a part expects and the margin a scale ring overhangs into
— and the geometry a latch cannot express any other way, since a latch *is* its
own track. Both are fields you can see and edit, not something inferred from
what you picked.

A kit that uses shapes exports two files: the module, and the stylesheet it
imports. Every generated rule is two classes wide, so it wins on specificity
rather than on import order — which the app consuming the kit controls and the
kit does not.

## Look props are kit vocabulary

`AmbientKnob` takes `material`, `markers` and `indicator`. Kits decide which of them
mean anything.

Look props pass through, and a kit reads the ones it understands. This is
what a CSS theme already does: a stylesheet that never implemented a class
simply does not react to it. The common path stays fully typed, so a misspelt
`markers` is still a compile error, and the `looks` field makes the drop
visible rather than silent:

> `[@ambientcss/components] the "line" kit's rotary does not use \`markers\` — it is a look prop from another kit's vocabulary, so it will have no effect here.`

For another kit's vocabulary, pass `look`:

```tsx
<AmbientKnob label="LEVEL" look={{ teeth: 24 }} />
```

## Precedence

Caller prop → kit default → mechanism default. A kit that falls through for a
family has no say in that family's defaults either.

## Turning parts and light

A part in the `actuator` frame turns with the knob, and so would any highlight or
shadow on it. Keep the lit cap in `base` and turn only the pointer. If the lit part
itself has to turn, turn the light back by the same angle:

```css
.my-turning-part {
  --_x: var(--_amb-x);
  --_y: var(--_amb-y);
}

.my-turning-part > span {
  --_amb-x: calc(var(--_x) * cos(var(--ambx-angle)) + var(--_y) * sin(var(--ambx-angle)));
  --_amb-y: calc(var(--_y) * cos(var(--ambx-angle)) - var(--_x) * sin(var(--ambx-angle)));
}
```

`--_amb-x` and `--_amb-y` are where the scene has worked out its lamp to be. Parts read
those, so setting `--amb-light-x` on one part has no effect inside a scene. It takes two
elements, because a custom property can't read itself.
