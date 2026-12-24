---
title: AmbientButton
---

import { ButtonPreview, ButtonShapesPreview } from "@site/src/components/ComponentPreviews";

`AmbientButton` wraps a native `<button>` in a raised cap with a bright-cut edge.

## Interactive preview

<ButtonPreview />

The cap sits in an opening, with a dark gap around it. Pressing sinks it and turns
its label the accent colour.

## Shapes

<ButtonShapesPreview />

- **`pill`** (default): as wide as its label.
- **`round`**: a circle, for a short label or an icon.
- **`square`**: a square with soft corners.

## Sizes

`size="sm" | "md" | "lg"` scales min-width, cap padding, and label size per
shape — `"md"` is the unchanged default. See the full per-shape table in
[Design tokens](/ambient-components/design-tokens#sizes).

## Props

| Prop | Type | Default |
| --- | --- | --- |
| `shape` | `"pill" \| "round" \| "square"` | `"pill"` |
| `material` | `"matte" \| "shiny" \| "glass" \| "brushed" \| "brushed-round" \| "blasted"` | `"matte"` |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` |
| `mode` | `"momentary" \| "toggle" \| "repeat"` | `"momentary"` |
| `onPress` | `() => void` | - |
| `value` | `boolean` | - |
| `defaultValue` | `boolean` | `false` |
| `onChange` | `(on: boolean) => void` | - |
| `repeatDelay` | `number` | `400` |
| `repeatInterval` | `number` | `60` |

`material` changes the finish of the cap's face. Its edge stays bright-cut.

Colour one button with `--amb-albedo`. Its label turns light or dark to match:

```tsx
<AmbientButton style={{ "--amb-albedo": "#b3261e" } as CSSProperties}>Stop</AmbientButton>
```

Also inherits all `ButtonHTMLAttributes<HTMLButtonElement>` props.

## `mode`

A transport key, a latching mute and an auto-repeating nudge button are the
same object with three state machines and identical paint.

- **`momentary`** (default) — fires `onPress` (and `onClick`) on activation.
- **`toggle`** — stays pressed in. Drive it with `value`/`onChange` or leave
  it uncontrolled with `defaultValue`; it reports `aria-pressed`.
- **`repeat`** — fires `onPress` on the press, then repeatedly while held,
  after `repeatDelay` and every `repeatInterval` thereafter.

```tsx
<AmbientButton mode="toggle" value={muted} onChange={setMuted}>Mute</AmbientButton>
<AmbientButton mode="repeat" onPress={() => setBpm((n) => n + 1)}>+</AmbientButton>
```

`AmbientButton` is a preset over `AmbientPress`. For a key that looks like
yours, give the mechanism your own cap — see
[Composing controls](./composing).

## Examples

### Basic

```tsx
<AmbientButton>Play</AmbientButton>
```

### Disabled

```tsx
<AmbientButton disabled>Bypass</AmbientButton>
```

### Custom click handler

```tsx
<AmbientButton onClick={() => console.log("trigger")}>Trigger</AmbientButton>
```

## Default class stack

| Element | Classes |
| --- | --- |
| root | `ambx-control ambx-press ambx-press-md amb-plugin-button amb-plugin-button-pill` |
| cap | `amb-plugin-cap ambient amb-surface amb-fillet amb-edge-cut` |
| label | `amb-plugin-text` |

`ambx-press-md` follows `size`, and `amb-plugin-button-pill` follows `shape`. If you
copy the classes by hand, for a link styled as a button, include an `ambx-press-*`
class. It carries the size and padding.
