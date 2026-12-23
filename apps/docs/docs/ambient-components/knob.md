---
title: AmbientKnob
---

import { KnobPreview, KnobMaterialsPreview, KnobMarkersPreview, KnobIndicatorPreview } from "@site/src/components/ComponentPreviews";

`AmbientKnob` is a rotary control that maps pointer movement to a numeric
value. It is a preset: `AmbientRotary` supplies the movement, and the parts supply
the look. Swap either.

## Interactive preview

<KnobPreview />

The cap is slightly domed and doesn't turn. Only the pointer does, so the light on
the knob stays where the lamp puts it.

## Look

### `markers`

A scale printed around the knob, along the arc the value sweeps.

- **`none`** (default): bare panel.
- **`ends`**: a tick where the travel starts and one where it stops.
- **`full`**: 21 fine ticks, longer at the ends and the middle. The knob reserves
  room for them on all sides, so it stays centred in its box.

<KnobMarkersPreview />

### `indicator`

- **`rectangle`** (default): a line near the rim.
- **`circle`**: a dot.

<KnobIndicatorPreview />

### `material`

The finish of the cap's face. Its edge stays bright-cut.

<KnobMaterialsPreview />

Colour one knob with `--amb-albedo`. Its pointer turns light or dark to match.

## Props

| Prop | Type | Default |
| --- | --- | --- |
| `value` | `number` | - |
| `min` | `number` | `0` |
| `max` | `number` | `100` |
| `step` | `number` | `1` |
| `label` | `string` | - |
| `markers` | `"none" \| "ends" \| "full"` | `"none"` |
| `indicator` | `"rectangle" \| "circle"` | `"rectangle"` |
| `material` | `"matte" \| "shiny" \| "glass" \| "brushed" \| "brushed-round" \| "blasted"` | - |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` |
| `travel` | `number \| { start, sweep }` | `270` |
| `input` | `"drag" \| "angle" \| "delta"` | `"drag"` |
| `animate` | `"auto" \| "follow" \| "ease" \| "snap"` | `"auto"` |
| `detents` | `number` | from `step` |
| `dragDistance` | `number` | `200` |
| `wrap` | `boolean` | `false` |
| `defaultValue` | `number` | `min` |
| `onChange` | `(nextValue: number) => void` | - |

There are also `knurling` and `knurlColor`, for [kits](./kits) that draw a ribbed
grip. The default knob has none, so they do nothing there.

Also accepts standard `HTMLAttributes<HTMLDivElement>` (except native `onChange`).

## Travel and pointer mapping

### `travel`

How far the knob turns, in degrees clockwise from 12 o'clock. A bare number
is a sweep centred on 12 o'clock, so `270` (the default) is the usual
8-to-4 pot and `travel={240}` is a narrower one. For an off-centre sweep,
pass `{ start, sweep }`.

Markers read the same sweep, so a tick always lands where its value points
whatever you set here.

### `input`

Three genuinely different mappings, not one with a parameter:

- **`drag`** (default) — pointer *distance* becomes a value delta. Drag up
  to increase, down to decrease; hold Shift for a quarter-speed fine mode.
  `dragDistance` is the pixels of travel for the full range. This works at
  any sweep and is the only mapping that behaves on touch, where a finger
  covers the knob it is turning.
- **`angle`** — pointer *position* becomes an absolute angle, so the knob
  jumps to wherever you press. Needs a sweep under a full turn. Past the
  ends of the travel the value holds at whichever end is nearer.
- **`delta`** — accumulated angular change, with no ends at all. This is the
  endless-encoder mapping; pair it with `wrap` to run past `max` and come
  round again.

At `travel={360}` or wider, `angle` is ambiguous — the first and last values
share a screen position — so it is rejected with a warning and falls back to
`drag`.

### `step`, `detents` and `animate`

Three independent things that look like one:

- `step` quantises the **value**. `0` leaves it continuous.
- `detents` quantises the **travel** — how many rest positions the knob
  has. It defaults to the step grid, but an endless encoder can have 24
  detents per turn with a continuous value.
- `animate` says how the face **moves** to a new position: `follow` (1:1
  with the pointer, no transition), `ease`, or `snap`. The default, `auto`,
  follows while you drag and eases otherwise.

## Building your own

`AmbientKnob` is `AmbientRotary` plus a set of parts. Replace any of them —
the parts are ordinary markup, and yours stand on exactly the same footing
as the built-ins.

```tsx
import { AmbientRotary, PluginCap, PluginTicks, useControlState } from "@ambientcss/components";

function Wedge() {
  const { percent } = useControlState();
  return <span className="my-wedge" style={{ opacity: 0.4 + percent * 0.6 }} />;
}

<AmbientRotary
  value={gain}
  onChange={setGain}
  className="amb-plugin-knob amb-plugin-knob-ticked"
  label="Drive"
  parts={{
    panel: <PluginTicks count={7} />,
    base: <PluginCap className="amb-dome" material="shiny" />,
    actuator: <Wedge />,
  }}
/>
```

Parts go into four frames, painted in this order:

| Frame | What it does |
| --- | --- |
| `panel` | static, behind the control, allowed to overflow its box |
| `base` | static, the control's own footprint |
| `actuator` | rotates to `--ambx-angle` — the moving part |
| `fixture` | static, above the actuator |

A part needs no state plumbing to react to the value: the control publishes
`--ambx-percent`, `--ambx-angle`, `--ambx-size` and the rest on its own
root, so a part can be pure CSS. `useControlState()` is the same data as
JS, for parts that have to count something.

## Example

```tsx
import { useState } from "react";

function GainKnob() {
  const [gain, setGain] = useState(45);

  return (
    <AmbientKnob
      label="Gain"
      value={gain}
      min={0}
      max={100}
      step={1}
      onChange={setGain}
    />
  );
}
```

## Behavior notes

- Value is clamped to `[min, max]` and snapped using `step`.
- Arrow keys step by `step`, Page keys by ten of it, Home/End go to the ends.
- Pass `value` for a controlled knob or `defaultValue` for an uncontrolled
  one; `onChange` fires either way.
