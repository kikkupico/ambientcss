---
name: ambient-lighting
description: Gives an existing app or design system physically consistent light with Ambient CSS (@ambientcss/css), in plain CSS, Tailwind, shadcn/ui, daisyUI, Radix Themes or any framework. Replaces hand-made box-shadows and borders with real heights under one lamp. Use when asked to add depth, realistic shadows, a tactile, skeuomorphic, neumorphic or hardware look, to make shadows consistent, or when a project already uses @ambientcss/css.
license: MIT
---

# Light an app with Ambient CSS

One lamp lights the page. Parts have a **height or depth in px**, not a shadow. Every shadow, edge and
highlight follows from the two. Never write a `box-shadow`, a gradient or a highlight by hand for a lit part.

## 1. Look before changing

- Find the framework, the entry stylesheet, the theme tokens and how dark mode is switched.
- List what makes depth now: `box-shadow`, `shadow-*`, `ring-*`, `border`, gradients on surfaces.
- Take screenshots of the main screens, light and dark, to compare with.
- For a whole app, do one screen first and show it. Ask before restyling the rest if the user asked for less.

**With shadcn/ui, stop here** and follow [references/tailwind-shadcn.md](references/tailwind-shadcn.md): a script lights
the whole app from one stylesheet, and no component is edited. With Tailwind alone, read it for its import line;
without that, sizes set by utilities are ignored.

**With another component library** (daisyUI, Radix Themes, Bootstrap, an in-house one), follow
[references/design-systems.md](references/design-systems.md): one stylesheet over its own class names, and its colours kept.

Decide which of the two it is, and say so:

- **An app of text, forms and tables**: light it quietly. Heights of 1 to 2 px, wells of -1, `amb-scope` on `<body>` and
  no `amb-scene`. The gain is that keys, fields and menus are told apart at a glance. It won't look like another app.
- **A page of controls** (a player, a mixer, a thermostat, a game, a landing page): use the sizes below, a scene, a
  colour, a material. This is where light changes the picture.

## 2. Install, and set one lamp

```bash
npm i @ambientcss/css
```

```css
@import "@ambientcss/css/ambient.css";

:root {
  --amb-albedo: #e6e8ec;              /* the paint of the page and everything on it */
  --amb-light-x: -.4;                 /* -1 left, 1 right */
  --amb-light-y: -1;                  /* -1 above, 1 below */
  --amb-light-distance: 1;            /* 0 near and dramatic, 1 far and even */
  --amb-key-light-intensity: .9;      /* the lamp */
  --amb-fill-light-intensity: .85;    /* the room: less means darker shadows */
  --amb-light-saturation: 0%;         /* white light; the default is a cool tint */
}
.dark { --amb-albedo: #33363d; --amb-key-light-intensity: .8; --amb-fill-light-intensity: .4; }
```

- Page paint: `#dfe1e6` to `#eceef2` pale, `#26282e` to `#40444f` dark. Pure white and pure black leave no
  room for highlights or shadows.
- Put `class="amb-scope"` on `<body>`, and `class="amb-scene"` on the page's main container. The scene paints its
  own background and fades with distance. The scope gives the same lamp to dialogs, menus and toasts,
  which are usually drawn at the end of `<body>`, outside the scene.
- Use one scene per page. Scenes don't nest, and they clip what overflows them.

## 3. Turn each part into a thing with a height

Every lit part is `ambient` + a surface + a size. Remove its old background, border and shadow, but let a text field keep its border. The sizes are for a
page of controls: divide them by three in an app of text and forms.

If the design system marks its parts (`data-slot`, a class for each, plain elements), don't touch the markup: write one
stylesheet that gives those selectors the classes' rules, with `scripts/light.mjs`.

| Part | Classes | Size |
| --- | --- | --- |
| Card, panel | `ambient amb-surface amb-fillet` | `--amb-thickness: 6` |
| Button | `ambient amb-surface amb-fillet` | `--amb-thickness: 4`, pressed `1` |
| Input, track, well, tab list | `ambient amb-surface` | `--amb-thickness: -3` to `-5` |
| Thumb, chosen tab in a well | `ambient amb-surface amb-fillet` | `--amb-thickness: 4` |
| Dialog, menu | `ambient amb-surface amb-fillet` | `--amb-thickness: 6; --amb-elevation: 24; --amb-bounce: 0` |
| Tag, divider, text, icon | not lit | |

- Same paint as the page is the default, and usually right: height does the separating.
- Colour is `--amb-albedo`, never `background`. Hover: `--amb-shade: 1.1`.
- Text on the page's paint: `color: var(--amb-label)`.
- `--amb-thickness` and `--amb-elevation` are plain numbers (px, no unit) and are not inherited.
  `--amb-albedo` and `--amb-shade` are: reset them on a child that has its own.

## 4. Rules that are easy to miss

1. **A plate of another colour** needs `--amb-ground: <its colour>` for what stands on it, so shadows are mixed for it.
2. **Over black** (a slot, a screen, a bezel), set `--amb-bounce: 0` on the part, or it throws a glow onto nothing.
3. **A part taller than about half its width** (a stem, a ball) needs `amb-tall` and `--amb-width: <its width>`.
4. **Focus rings must be an `outline`.** A ring made with `box-shadow` replaces the part's light.
5. **Something that glows** (an LED, a lit label) needs `amb-self-lit`, or the scene dims it.
6. **Light rooms darken paint**: grey text that passed on white may not here. Measure, don't assume.
7. A brand colour that is white or black makes a grey button. Use a real colour for the main action.
8. Don't transition or animate the light, thicknesses or `box-shadow` across many parts. Move parts with `transform`.
9. **Fields keep their border**: a well has no edge on the side away from the lamp. In the dark its shadow can't be seen
   at all: draw the rim of inputs and tracks with a thin light border.
10. `amb-mat-*` classes use `::before` and set `overflow: hidden`. Put them on an inner face if that is taken.

Materials, to use on a few parts only: `amb-mat-shiny`, `amb-mat-glass`, `amb-mat-brushed`,
`amb-mat-brushed-round` (round parts), `amb-mat-blasted`. Edges: `amb-chamfer`, `amb-fillet`, with
`amb-edge-satin` or `amb-edge-cut` for bare metal.

## 5. Check it by looking

Take the same screenshots again, light and dark, with a dialog open and an input focused. Compare, and fix:

- All shadows fall the same way, and dialogs match the page.
- No old `shadow-*`, `border` or `bg-*` is left on lit parts, except the border of a text field.
- Text has a contrast of 4.5:1 on the paint **as drawn** (sample the screenshot, not the token).
- Raised things are things one can press or hold. If everything is raised, nothing is: remove some.

Then run the project's own typecheck, tests and build.

## More

- Knobs, faders, switches and themed control kits for React: the `ambient-kits` skill.
- Every variable and class: <https://kikkupico.github.io/ambientcss/ambient-css/scene/> and
  <https://kikkupico.github.io/ambientcss/ambient-css/classes/>
