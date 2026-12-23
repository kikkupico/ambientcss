---
title: AmbientSlider and AmbientFader
---

import { SliderFaderPreview } from "@site/src/components/ComponentPreviews";

`AmbientSlider` is horizontal and `AmbientFader` is vertical. They share the same
value model and props.

## Interactive preview

<SliderFaderPreview />

A cap with a grip line runs in a narrow dark slot.

## Shared props

| Prop | Type | Default |
| --- | --- | --- |
| `value` | `number` | - |
| `defaultValue` | `number` | `min` |
| `min` | `number` | `0` |
| `max` | `number` | `100` |
| `step` | `number` | `1` |
| `detents` | `number` | from `step` |
| `invert` | `boolean` | `false` |
| `animate` | `"auto" \| "follow" \| "ease" \| "snap"` | `"auto"` |
| `material` | `"matte" \| "shiny" \| "glass" \| "brushed" \| "brushed-round" \| "blasted"` | - |
| `label` | `string` | - |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` |
| `onChange` | `(nextValue: number) => void` | - |

Pass `value` for a controlled control or `defaultValue` for an uncontrolled
one; `onChange` fires either way.

Both are presets over `AmbientTravel`, which is one mechanism with an
`orientation`: a horizontal track runs min-at-the-left, an upright one runs
min-at-the-bottom, because that is how a fader is built. `invert` flips
either. To change how one looks, give `AmbientTravel` your own parts — see
[Composing controls](./composing).

## Example: horizontal + vertical pair

```tsx
import { useState } from "react";

function MixerPair() {
  const [pan, setPan] = useState(50);
  const [level, setLevel] = useState(72);

  return (
    <>
      <AmbientSlider label="Pan" value={pan} min={0} max={100} step={1} onChange={setPan} />
      <AmbientFader label="Level" value={level} min={0} max={100} step={1} onChange={setLevel} />
    </>
  );
}
```

## Behavior notes

- Slider maps pointer X position to value.
- Fader maps pointer Y position to value (top is higher).
- Both controls clamp and snap using `min`, `max`, and `step`.
