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

One stylesheet lights the whole app. No component is edited:

```bash
npm i @ambientcss/css
curl -O https://raw.githubusercontent.com/kikkupico/ambientcss/master/skills/ambient-lighting/scripts/shadcn-theme.mjs
node shadcn-theme.mjs src/ambient-shadcn.css
```

Import it after your own stylesheet, outside any layer:

```ts
import "./index.css"
import "./ambient-shadcn.css"
```

It finds shadcn's parts by their `data-slot`: buttons stand up, inputs and tracks are sunk, menus and dialogs float, in
light and dark. The lamp, the paints and the heights are at the end of the file, below "YOURS". Change them there; they
are kept when you run the script again after an update.

To change one part, mark the utility as important: `[--amb-thickness:4]!`.

The change is quiet on purpose. Tables, badges and text stay flat, and the page is a little under white, because pure
white leaves no room for a highlight.

For other design systems, see [Your design system](./design-systems.md).

The [skill for AI agents](./ai-agents.md) does this for you. [Kits](../ambient-components/kits.md) of knobs, faders and
switches install with the shadcn command.
