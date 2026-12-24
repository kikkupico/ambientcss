---
title: Upgrading to v4
---

Version 4 lights a whole panel with one lamp, and gives the components a new
default look. Your app will look different.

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

**The knob has no ribbed grip.** `knurling` and `knurlColor` are gone. The default
`indicator` is a line; use `indicator="circle"` for a dot.

**`AmbientSelect` has one style.** `look={{ shape: "round" }}` belonged to the old look
and does nothing in the new one.

**The old kits are gone.** That is `groundedKit` and `consoleKit`, with `ConsoleKnob`,
`ConsoleToggle`, and the parts and classes they were made of, such as `KnobBody`,
`FaderCap` and `.amb-knob`. The new look's parts all start with `Plugin`. To keep an old
look, copy its parts from version 3 into a [kit](/ambient-components/kits) of your own.

A kit that leaves out a family of controls now gets the new default for it.

## `@ambientcss/css`

**Sizes are in px.** `--amb-thickness` and `--amb-elevation` used to count steps. Multiply
an old thickness by 4.5 and an old elevation by 8. The classes, such as
`amb-elevation-2`, already do this. `--amb-fillet-width: 1` is now 1px.

**A size belongs to the element you set it on.** Parts inside it no longer inherit it.

**`amb-groove` is gone.** A recess is a part with a negative thickness:

```html
<div class="ambient amb-surface" style="--amb-thickness: -4.5"></div>
```

**Curves have one variable.** `--amb-curve` replaces `--amb-curve-scale` and
`--amb-curve-delta`.

**Shadows, edges and curves look different**, in and out of a scene. They are fitted to
a new set of renders.

