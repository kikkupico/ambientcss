---
title: Upgrading to v4
---

Version 4 lights a whole panel with one lamp, and gives the components a new
default look. The props and class names you use still exist, but your app will look
different.

## `@ambientcss/components`

**The controls look different.** Every preset now uses `pluginKit`. It takes the
panel's colour, so the same controls work on dark, pale and coloured panels.

**`AmbientProvider` draws a panel.** It is now a [scene](/ambient-css/scene): it
paints its own background from `--amb-albedo`, fades the light across it, and clips
what overflows. To set the light and nothing else, as before:

```tsx
<AmbientProvider scene={false} theme={theme}>
```

Set the panel colour with `--amb-albedo`, not `background`:

```tsx
<AmbientProvider style={{ "--amb-albedo": "#3a3f4b" } as CSSProperties}>
```

If you nest providers, give the inner ones `scene={false}`.

**The accent has one name.** Lit parts use `--ambx-accent`. Set it on the provider.

**Some knob props do nothing in the new look.** `knurling` and `knurlColor` have no
effect, because the new knob has no ribs. The default `indicator` is a line; use
`indicator="circle"` for a dot.

**`AmbientSelect` has one style.** `look={{ shape: "round" }}` belonged to the old look
and does nothing in the new one.

**`groundedKit` is gone.** Its parts, such as `KnobBody`, `KnurledFace` and
`FaderCap`, are still exported. To keep the old knob, dress it yourself:

```tsx
import { AmbientRotary, IndicatorDot, KnobBody, KnurledFace } from "@ambientcss/components";

<AmbientRotary
  className="amb-knob"
  parts={{
    base: <KnobBody />,
    actuator: <><KnurledFace /><IndicatorDot /></>
  }}
/>
```

A [kit](/ambient-components/kits) does that once for a whole app. A kit that
leaves out a family of controls now gets the new default for it.

## `@ambientcss/css`

Nothing changes until you add `amb-scene`. Inside one, the older classes take the
scene's light, so expect different shadows and metals there.

`--amb-light-distance` is a number from `0` to `1`, and its default is `1`.
