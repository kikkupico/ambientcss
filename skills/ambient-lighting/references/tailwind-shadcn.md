# With Tailwind and shadcn/ui

## Tailwind 4

Import the stylesheet **into the components layer**, after Tailwind:

```css
@import "tailwindcss";
@import "@ambientcss/css/ambient.css" layer(components);
```

Without the layer, CSS outside any layer beats every utility, so `[--amb-thickness:6]` does nothing, silently.
With it, utilities win. That includes `bg-*`, `shadow-*` and `ring-*`, which must therefore go from lit parts.

In Tailwind 3, import it before `@tailwind utilities`.

Set sizes and paint with arbitrary properties:

```html
<div class="ambient amb-surface amb-fillet rounded-xl p-4 [--amb-thickness:6]">…</div>
<button class="ambient amb-surface amb-fillet rounded-lg px-3 py-2 text-white
               [--amb-albedo:var(--primary)] [--amb-thickness:4] hover:[--amb-shade:1.15] active:[--amb-thickness:1]">…</button>
```

If `tailwind-merge` drops one of two arbitrary properties, check that they are not the same property.

## shadcn/ui

Don't edit the components. A script in this skill writes one stylesheet that finds shadcn's parts by their
`data-slot` and gives them a height:

```bash
npm i @ambientcss/css
node <this skill>/scripts/shadcn-theme.mjs src/ambient-shadcn.css
```

Import it after the app's stylesheet, **outside any layer**, so that it beats `bg-card`, `border` and `shadow-*`
without removing them. It needs no other import of Ambient CSS, no `amb-scope` and no `amb-scene`.

```ts
import "./index.css"
import "./ambient-shadcn.css"
```

It works with the Base UI and the Radix versions, light and dark (`.dark`). Below the line marked "YOURS" are the lamp,
the two paints (`--page`, `--plate`) and the heights. Change them there: that part is kept when the script runs again.

What to know:

- **Heights stay at 1 to 2 px.** At 4 to 6 the same page looks like the neumorphism of 2020. Light it evenly:
  no `amb-scene`, whose fade turns a page of data grey.
- **The page can't be pure white**, or there is no room for a highlight. `--page` is just under it, cards just over the page.
- **One part, one time**: a utility loses to the stylesheet, so write `[--amb-thickness:4]!` or `[--amb-albedo:var(--chart-1)]!`.
- **Composed parts lose their `data-slot`.** `<DialogTrigger render={<Button/>}>` is a `dialog-trigger`. The script finds
  buttons by their `group/button` class; do the same for a component of the app's own.
- **The app's own components** aren't covered. Add their selector to the lists at the top of the script.
- **In the dark a shadow in a well can't be seen.** The stylesheet draws the rim of inputs and tracks there. Keep it.
- **Leave flat**: tables, badges, charts, ghost buttons, links, anything that is only text. Light does nothing for them.

Check with the app's own pages: a menu and a dialog open, an input focused and one invalid, a cell that is edited in
place, both themes. The cost is about 11 kB of CSS, compressed.
