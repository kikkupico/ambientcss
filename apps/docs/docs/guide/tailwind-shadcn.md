---
title: Tailwind and shadcn/ui
description: Light a Tailwind or shadcn/ui app with one lamp, with real heights in place of shadow utilities.
---

## Tailwind

In Tailwind 4, import the stylesheet into the components layer:

```css
@import "tailwindcss";
@import "@ambientcss/css/ambient.css" layer(components);
```

Without the layer, it beats every utility, and sizes such as `[--amb-thickness:6]` are ignored. In
Tailwind 3, import it before `@tailwind utilities`.

```html
<button class="ambient amb-surface amb-fillet rounded-lg px-3 py-2 text-white
               [--amb-albedo:#d9480f] [--amb-thickness:4] active:[--amb-thickness:1]">Save</button>
```

A lit part gets its colour from `--amb-albedo` and its shadow from its height, so leave out `bg-*`, `border`,
`shadow-*` and `ring-*`. For focus use `outline-*`: a ring is a shadow, and would replace the light.

## shadcn/ui

This sets up the stylesheet and a lamp for light and dark:

```bash
npx shadcn@latest add kikkupico/ambientcss/ambient
```

Then:

1. Put `amb-scope` on `<body>` and `amb-scene` on the page's main container. Dialogs and menus are drawn
   outside the container, and get the same lamp from the scope.
2. Edit the components in `components/ui`. A card becomes `ambient amb-surface amb-fillet [--amb-thickness:6]`,
   an input `ambient amb-surface [--amb-thickness:-3]`, and a dialog also floats: `[--amb-elevation:24]
   [--amb-bounce:0]`. Your pages don't change.
3. Darken `--muted-foreground` a little, and give `--primary` a real colour: paint is darker under a lamp than
   in a flat theme.

The [skill for AI agents](./ai-agents.md) has the full list, component by component, and does it for you.
[Kits](../ambient-components/kits.md) of knobs, faders and switches install the same way.
