---
"@ambientcss/css": patch
---

- A scene can be the page itself: `amb-scene` on `<body>` no longer turns the page black when `<html>` has no background, and the page scrolls again.
- High contrast mode (forced colours): every part with a height gets an outline, in place of the light the browser takes away. Grain, glass and the scene's fade are left out there. `light.mjs` does the same for the pseudo-elements it lights.
- The `ambient-lighting` skill and its stylesheets for shadcn/ui, daisyUI and Radix Themes let text fields keep their border: a well alone has almost no edge on the side away from the lamp.
