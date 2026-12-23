---
"@ambientcss/css": major
"@ambientcss/components": major
---

One lamp lights a whole panel, and the components have a new default look.

**`@ambientcss/css`**

- `.amb-scene` lights everything inside it with one lamp and one room. The light fades across the panel, from dramatic to even with `--amb-light-distance` (`0` near to `1` far).
- New shapes and edges answer to that lamp: `.amb-raised`, `.amb-sunk`, `.amb-dome`, `.amb-dish`, `.amb-edge`, `.amb-edge-satin`, `.amb-edge-cut` and `.amb-self-lit`. They are fitted to Blender renders.
- The existing classes take the scene's light when inside one, and look the same as before outside.

**`@ambientcss/components`**

- **Breaking:** every preset uses the new `pluginKit`. It takes the panel's paint, so the same controls suit dark, pale and coloured panels. `knurling`, `knurlColor` and the select's `look={{ shape: "round" }}` do nothing in it.
- **Breaking:** `AmbientProvider` is a scene. It paints a panel in `--amb-albedo` and clips what overflows. Pass `scene={false}` to set the light only.
- **Breaking:** `groundedKit` is removed. Its parts are still exported.
- `theme.lightDistance` sets how near the lamp is.
