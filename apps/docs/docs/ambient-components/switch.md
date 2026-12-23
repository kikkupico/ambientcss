---
title: AmbientSwitch
---

import { SwitchPreview } from "@site/src/components/ComponentPreviews";

`AmbientSwitch` is a slide switch: a cap in a dark slot, with a strip in the accent
colour that lights when it is on. It can carry an LED too.

## Interactive preview

<SwitchPreview />

The strip fades in as the cap moves. Change its colour with `--ambx-accent`, on the
switch or anywhere above it.

## Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `boolean` | - | Controlled state. |
| `defaultValue` | `boolean` | `false` | Uncontrolled initial state. |
| `onChange` | `(on: boolean) => void` | - | Called when toggled. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Switch size variant. |
| `label` | `string` | - | Optional visible label. |
| `led` | `boolean \| string` | - | `true` for default green, string for custom color. |

Also accepts standard button props (except native `onChange`).

## Examples

### Uncontrolled

```tsx
<AmbientSwitch label="Power" defaultValue />
```

### Controlled

```tsx
const [enabled, setEnabled] = useState(false);

<AmbientSwitch value={enabled} onChange={setEnabled} label="Bypass" />
```

### Custom LED color

```tsx
<AmbientSwitch label="Record" led="#ef4444" defaultValue />
```
