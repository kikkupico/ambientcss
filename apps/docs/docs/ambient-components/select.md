---
title: AmbientSelect
---

import { SelectPreview, SelectMultiPreview, SelectSizesPreview } from "@site/src/components/ComponentPreviews";

`AmbientSelect` is a row or column of keys in one frame, for picking a mode, a bank
or a track. The selected key sits lower, its label brightens, and a strip lights
under it.

## Interactive preview

<SelectPreview />

## Multi-select

Pass `multiple` to let several keys be on at once. The group's semantics
change with it — single select is a `radiogroup` of `radio`s where the arrow
keys move focus *and* selection; `multiple` is a `group` of `checkbox`es where
every key is tabbable and <kbd>Space</kbd> toggles the one you are on.

<SelectMultiPreview />

## Colour

The strip is the accent colour, `--ambx-accent`. Set another for the group with
`color`, or for one key with that option's own `color`.

## Orientation and sizes

`orientation="vertical"` (the default) stacks the keys; `"horizontal"` lays it
out as a row, and the arrow keys follow. `size` scales the key and its legend.

Keys are square by default — a bank of glyphs stays a bank of glyphs — but a
longer legend is allowed to widen one: the size is a floor, not a fixed width.
In a column every key then stretches to the widest, so the bank stays a
bank. If you want uniform keys with long names, legend them with icons and put
the names in `ariaLabel`.

<SelectSizesPreview />

## Props

| Prop | Type | Default |
| --- | --- | --- |
| `options` | `AmbientSelectOption[]` | — |
| `value` | `string \| string[]` | uncontrolled |
| `defaultValue` | `string \| string[]` | — |
| `onChange` | `(value: string \| string[]) => void` | — |
| `multiple` | `boolean` | `false` |
| `orientation` | `"vertical" \| "horizontal"` | `"vertical"` |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` |
| `color` | `string` | `--ambx-accent` |
| `label` | `string` | — |

`AmbientSelectOption` is `{ value, label?, ariaLabel?, color?, disabled? }`.

`AmbientSelect` is a preset over `AmbientBank`, whose parts apply per key
rather than once. To change what a key looks like, pass `keyParts`. A key's parts can
read their own option with `useBankKey()` and their own lit state from
`--ambx-percent` or `useControlState()`. See
[Composing controls](./composing).
`label` takes any node and falls back to `value`; `ariaLabel` supplies the
accessible name and the hover title, and is needed whenever the legend is a
glyph or an icon, which has no name of its own.

Also inherits all `HTMLAttributes<HTMLDivElement>` props.

## Examples

### Controlled single select

```tsx
const [bank, setBank] = useState("3");

<AmbientSelect
  label="Bank"
  color="#00b4dc"
  options={[{ value: "1" }, { value: "2" }, { value: "3" }, { value: "4" }]}
  value={bank}
  onChange={(next) => setBank(next as string)}
/>
```

### Multi-select with a per-key colour

```tsx
<AmbientSelect
  multiple
  orientation="horizontal"
  options={[
    { value: "A" },
    { value: "B", color: "#f59e0b" },
    { value: "C" },
    { value: "D", disabled: true }
  ]}
  defaultValue={["A", "C"]}
/>
```
