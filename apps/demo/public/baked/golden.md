## Baked Ambient CSS

- light mode — light "Golden hour / dusk": x 1, y -0.5, key 0.95, fill 0.45, hue 30, saturation 45%, lume hue 17
- dark mode — light "Golden hour / dusk" (dark): x 1, y -0.5, key 0.3, fill 0.04, hue 26, saturation 32%, lume hue 32, albedo #5a5a5a

Static CSS — no variables to set, no JavaScript, no dependency. Paste the stylesheet once; apply ONE of these classes per element (they are complete on their own and are not meant to be combined with each other; `-e{n}` / `-t{n}` siblings are the same recipe at another elevation / thickness — swap the class, don't add it):

- `.ambk-surface` — flat lit surface, paper-thin sheet, resting on the surface.
- `.ambk-card` — flat lit surface, paper-thin sheet, lifted 8px, 12px corners.
- `.ambk-card-e0` — flat lit surface, paper-thin sheet, resting on the surface, 12px corners.
- `.ambk-card-e2` — flat lit surface, paper-thin sheet, lifted 16px, 12px corners.
- `.ambk-card-e3` — flat lit surface, paper-thin sheet, lifted 24px, 12px corners.
- `.ambk-panel` — flat lit surface, rounded (filleted) edge, 4.5mm slab, resting on the surface, 12px corners.
- `.ambk-button` — flat lit surface, chamfered edge, 4.5mm slab, resting on the surface; :hover → lifted 8px; :active → resting on the surface, 8px corners.
- `.ambk-key` — flat lit surface, rounded (filleted) edge, glossy, 4.5mm slab, resting on the surface; :hover → lifted 8px; :active → resting on the surface, 10px corners.
- `.ambk-well` — recessed groove / well, 4.5mm deep, resting on the surface, 8px corners.
- `.ambk-knob` — convex (domed) face, deep fillet, 9mm body, resting on the surface, pill / circle.
- `.ambk-dish` — concave (dished) face, chamfered edge, 4.5mm slab, resting on the surface, pill / circle.
- `.ambk-glass` — no fill (transparent), frosted glass (put it over content), 4.5mm slab, lifted 8px, 16px corners. Note: place over other content: it blurs and tints what is behind it.
- `.ambk-metal` — flat lit surface, chamfered edge, brushed metal, 4.5mm slab, resting on the surface, 6px corners. Note: its ::before/::after carry the grain and overflow is hidden: don't use those pseudo-elements yourself.
- `.ambk-rubber` — flat lit surface, rounded (filleted) edge, bead-blasted rubber, 4.5mm slab, resting on the surface, 12px corners. Note: its ::before/::after carry the grain and overflow is hidden: don't use those pseudo-elements yourself.
- `.ambk-led` — flat lit surface, paper-thin sheet, emissive glow halo instead of a shadow, pill / circle.

Basic classes — shadow only, for any element of your own (an image, a div with its own background, a popover):

- `.ambk-elevation-1`, `.ambk-elevation-2`, `.ambk-elevation-3` — lifted 8px per level: a sheet floating over the surface.
- `.ambk-thickness-1`, `.ambk-thickness-2` — the body's height (4.5mm per level), resting on the surface: the shadow a slab casts at its own feet.
- These two DO combine: `class="ambk-elevation-1 ambk-thickness-1"` is a 4.5mm slab lifted 8px. Every pair of the listed levels is baked.
- They draw no fill: give the element a background (`var(--ambk-surface)` reads as the same material as the page). The shadow follows the element's border-radius. Don't add them to a recipe class above; they set box-shadow too.

Choosing a class: the page background is the resting surface; things that float over it (cards, menus, dialogs) take a higher elevation the more they float; things you press (buttons, keys) are slabs with an edge and a hover/active state; inputs and tracks are grooves (recessed); knobs and dials are convex; glass goes over content.

Every shadow, highlight and gradient assumes the light above, so:
- Light and dark switch on their own with the OS setting (`prefers-color-scheme`). Nothing to do.
- Put these elements on a background of #ebdac9 (light) / #36271c (dark) — `var(--ambk-surface)`: the surface colour under this light. Other backgrounds work, but the edge highlights were measured against it.
- Use #553b20 (light) / #bd9a7f (dark) — `var(--ambk-text)` for label text and #5c4023 (light) / #ffc17a (dark) — `var(--ambk-lume)` for an accent or indicator glow.
- Don't override `box-shadow`, `background` or `filter` on these classes, or you will remove the lighting. Width, height, padding, layout and text are yours to set. `border-radius` can be changed; the shadows follow it.
- Don't mirror or rotate them: the light direction is baked in.
