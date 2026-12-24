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

The components are the project's own files, so edit them in `components/ui`. Pages don't change.

1. In the theme: `--background` becomes the page's paint (`#e6e8ec`, dark `#33363d`), `--amb-albedo: var(--background)`.
   Darken `--muted-foreground` (about `oklch(.42 0 0)`, dark `oklch(.78 0 0)`). Give `--primary` a real colour: the
   default is black, or white in the dark, which turns grey under a lamp.
2. `<body class="amb-scope">`, and `amb-scene` in place of `bg-background` on the main container.
3. In each component, replace the left with the right:

| File | Remove | Add |
| --- | --- | --- |
| `card` | `bg-card`, `border` or `ring-1 ring-*`, `shadow-*`, `overflow-hidden` | `ambient amb-surface amb-fillet [--amb-thickness:6]` |
| `button`, each filled or outline variant | `bg-*`, `border*`, `shadow-*`, `bg-clip-padding`, `active:translate-y-px` | `ambient amb-surface amb-fillet [--amb-thickness:4] active:[--amb-thickness:1]`, and `[--amb-albedo:var(--primary)]` for its colour |
| `button`, `ghost` and `link` | | nothing: they are not things |
| `input`, `textarea`, `select` trigger | `border*`, `bg-*`, `shadow-*` | `ambient amb-surface [--amb-thickness:-3]` |
| `switch` root | `bg-*`, `border*` | `ambient amb-surface [--amb-thickness:-4]`, `data-checked:[--amb-albedo:var(--primary)]` |
| `switch` thumb | `bg-*`, `ring-0`, `shadow-*` | `ambient amb-surface amb-fillet [--amb-thickness:4] [--amb-shade:1]` and a pale paint of its own, such as `[--amb-albedo:#e6e8ec]`, or it takes the track's |
| `tabs` list | `bg-muted` | `ambient amb-surface [--amb-thickness:-4]` |
| `tabs` trigger, chosen | `bg-background`, `shadow-sm`, `border*` | `ambient`, `data-active:bg-(--amb-lit) data-active:[--amb-thickness:4]` |
| `progress`, `slider` track | `bg-*` | `ambient amb-surface [--amb-thickness:-3]` |
| `dialog`, `popover`, `dropdown-menu`, `select` content | `bg-popover`, `border` or `ring-1`, `shadow-*` | `ambient amb-surface amb-fillet [--amb-thickness:6] [--amb-elevation:24] [--amb-bounce:0]` |

   Attribute names differ between the Base UI and Radix versions (`data-checked` or `data-[state=checked]`,
   `data-active` or `data-[state=active]`). Use the ones already in the file.
4. Focus: replace `focus-visible:ring-3 focus-visible:ring-ring/50` (or `ring-[3px]`) with
   `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`, and remove `outline-none`.
   Keep the `aria-invalid` colours, as an outline too.
5. Search `components/ui` for what is left: `grep -nE "shadow-|ring-1|bg-(card|popover|primary|input)" components/ui/*.tsx`
