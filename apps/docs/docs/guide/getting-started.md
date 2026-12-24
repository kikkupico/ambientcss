---
title: Getting Started
---

Ambient CSS is organized as two main packages:

- `@ambientcss/css`: CSS primitives and ambient utility classes.
- `@ambientcss/components`: React components built with those primitives.

## Install

```bash
npm install @ambientcss/components @ambientcss/css
```

If you only need CSS utilities:

```bash
npm install @ambientcss/css
```

In a Tailwind or shadcn/ui project, see [Tailwind and shadcn/ui](./tailwind-shadcn.md). To let an AI agent do it,
see [With an AI agent](./ai-agents.md).

## Basic React setup

```tsx
import type { CSSProperties } from "react";
import "@ambientcss/css/ambient.css";
import "@ambientcss/components/styles.css";

import { AmbientButton, AmbientKnob, AmbientProvider } from "@ambientcss/components";

export function Example() {
  return (
    <AmbientProvider
      theme={{
        lightX: 0,
        lightY: -1,
        lightDistance: 0,
        keyLight: 0.95,
        fillLight: 0.2,
        lightSaturation: 0
      }}
      style={{ "--amb-albedo": "#3f434f", "--ambx-accent": "#ff7a2f" } as CSSProperties}
    >
      <AmbientButton>Play</AmbientButton>
      <AmbientKnob value={40} onChange={(next) => console.log(next)} />
    </AmbientProvider>
  );
}
```

`AmbientProvider` is the panel: one lamp lights everything inside it, and
`--amb-albedo` is its colour. The controls take that colour, so there is no
separate dark theme. Try `#dfe1e6` for a pale panel.

## Basic CSS setup

```html
<div class="amb-scene" style="padding: 40px; --amb-albedo: #3f434f; --amb-light-distance: 0">
  <button class="ambient amb-surface amb-fillet amb-edge-cut"
          style="--amb-thickness: 6; border: 0; border-radius: 10px; padding: 12px 20px; color: var(--amb-label)">
    Play
  </button>
</div>
```

See [Scenes](/ambient-css/scene) for the classes.
