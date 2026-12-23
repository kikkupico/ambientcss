---
title: AmbientProvider
---

import { LightLab } from "@site/src/components/SceneExamples";

`AmbientProvider` is the panel your controls sit on. It is a
[scene](/ambient-css/scene): one lamp lights everything inside it.

## Interactive preview

<LightLab />

## Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `theme` | `AmbientTheme` | - | The light. Anything you leave out comes from the page. |
| `scene` | `boolean` | `true` | `false` sets the light and draws nothing. |
| `className` | `string` | - | Wrapper class. |
| `style` | `CSSProperties` | - | Wrapper inline style. |
| `children` | `ReactNode` | - | Wrapped content. |

Two custom properties go on `style`:

- `--amb-albedo` is the panel's colour. The controls take it too. Use it instead of
  `background`.
- `--ambx-accent` is the colour of whatever lights up, such as the strip in a switch
  that is on.

### AmbientTheme

| Field | Type |
| --- | --- |
| `lightX` | `number` |
| `lightY` | `number` |
| `keyLight` | `number` |
| `fillLight` | `number` |
| `lightDistance` | `number`, `0` near to `1` far |
| `lightHue` | `number` |
| `lightSaturation` | `number` |
| `highlightColor` | `string` |
| `lumeHue` | `number` |

## Example

```tsx
import type { CSSProperties } from "react";
import { AmbientProvider } from "@ambientcss/components";

export function AppTheme({ children }: { children: React.ReactNode }) {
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
      {children}
    </AmbientProvider>
  );
}
```

## More than one provider

A scene has its own lamp and clips what overflows it, so scenes shouldn't nest. To
change the light for part of a panel, use `scene={false}`:

```tsx
<AmbientProvider theme={{ lightX: -1, lightY: -1 }}>
  <AmbientProvider scene={false} theme={{ keyLight: 0.5 }}>
    ...
  </AmbientProvider>
</AmbientProvider>
```

Menus and tooltips that reach past the panel need to be rendered outside it.
