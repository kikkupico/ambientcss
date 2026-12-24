# Design a new kit

A kit is a plain object: for each family of controls, the parts to draw and the class for its root. Paint only; the
control moves the parts. Start from a finished one and read it whole first:

- short: `https://kikkupico.github.io/ambientcss/kits/line-kit.tsx` and `line-kit.css`
- lit, with every family: `arcade-kit.tsx` and `arcade-kit.css`, in the same place

## 1. Decide from real things

Look at photos of the object. Write down, before any code:

- three materials at most, with their paints;
- what each control **is** on that object: a rocker, a bat toggle, a spinner, a ball-top lever. A kit
  is recognised by its shapes, not its colours;
- heights and widths in proportion: a skirt .07 to .2 of the knob's size, a cap .25 to .35;
- how a value is read at a glance: a pointer, printed dots, lamps;
- the one accent, and what is lit from inside.

Don't copy a brand's name, logo or exact product.

## 2. The parts

| Family | Used by | Frames |
| --- | --- | --- |
| `rotary` | knob | `panel` printed scale, `base` the body, `actuator` turns, `fixture` stays on top |
| `travel` | fader, slider | `panel` ticks, `base` slot, `actuator` thumb |
| `press` | button | `actuator` the cap, which sizes the button; the root is the opening |
| `latch` | switch | `base` slot, `actuator` thumb, slides with the value |
| `bank` | select | `actuator`, drawn once per key; `useBankKey()` gives its `option` |

```tsx
export const myKit: ControlKit = {
  name: "my",
  rotary: (look) => ({ className: "my-knob", parts: { base: <span className="my-cap ambient amb-surface amb-fillet amb-tall" />, actuator: <span className="my-pointer" /> } }),
  looks: { rotary: ["material", "markers", "indicator"] },
};
```

- Families left out fall back to the default kit.
- The controls always send some look props: `material`, `markers`, `indicator` (rotary), `material`,
  `orientation` (travel), `material`, `shape`, `children` (press). List them in `looks`, or each use warns.
- A button's text is `look.children`. Draw it.

## 3. The stylesheet

- Parts in a frame are `position: absolute; inset: 0`, sized in fractions of `--ambx-size`. Key and button caps are in flow.
- `--_n: tan(atan2(var(--ambx-size), 1px))` on the root gives the size as a plain number, for heights:
  `--amb-thickness: calc(.3 * var(--_n))`.
- State: `--ambx-percent` (0 to 1), `--ambx-angle`, `--ambx-travel-start`, `--ambx-travel-sweep`; `[data-dragging]`,
  `[aria-pressed="true"]` on a toggle button, `.ambx-key[data-on]` for the chosen key.
- Never write a `box-shadow`, gradient or highlight for light. Give the part a height, an edge and a material.
- `amb-tall` and `--amb-width` on parts taller than half their width. `--amb-bounce: 0` on parts over black.
- **Round lit parts stay in `base`. Only the pointer turns**, or its highlights turn with it. If a lit part must turn, turn
  its light back, on two elements: see `.arcade-turn` and `.arcade-insert`.
- Metal (`amb-mat-brushed`, `amb-mat-brushed-round`) goes on a face inside the edge, with paint about `color(srgb-linear .5 .5 .5)`.
- Lamps: `amb-self-lit`, always present and shown with `opacity`, so nothing changes layers.
- A mask that ends at 100% leaves a hairline: end it at 97%.
- No animations that never stop, and no `filter` or `backdrop-filter` on moving parts: phones can't keep up.
- Prefix every class with the kit's name. Style the root's sizes for `sm`, `md` and `lg`, its `:disabled` and `:focus-visible`.

## 4. Check it

Make a page with every control in the kit, twice: on a pale panel (`#dfe1e6`) and a dark one (`#33363d`, `keyLight` .6,
`fillLight` .35). Take screenshots and look for:

- the value of each control readable from across the room, at 0, half and full;
- text with a contrast of 4.5:1 on both panels;
- on and off, pressed and released clearly different;
- the shadow of the tallest part not covering the label.

Then look at the photos again: would someone name the object from the panel alone?
