---
title: Composition Examples
---

import { CompositionPreview } from "@site/src/components/ComponentPreviews";

These are practical composition patterns using multiple controls.

## Interactive preview

<CompositionPreview />

## Transport + channel strip

```tsx
import { useState } from "react";
import {
  AmbientButton,
  AmbientFader,
  AmbientKnob,
  AmbientPanel,
  AmbientSwitch
} from "@ambientcss/components";

export function ChannelStrip() {
  const [level, setLevel] = useState(68);
  const [gain, setGain] = useState(40);
  const [armed, setArmed] = useState(false);

  return (
    <AmbientPanel
      style={{
        display: "grid",
        gap: 16,
        justifyItems: "center",
        width: 220
      }}
    >
      <AmbientButton>Play</AmbientButton>
      <AmbientSwitch label="Arm" value={armed} onChange={setArmed} led="#ef4444" />
      <AmbientKnob label="Gain" value={gain} onChange={setGain} />
      <AmbientFader label="Level" value={level} onChange={setLevel} />
    </AmbientPanel>
  );
}
```

## Theme switcher shell

```tsx
import { useState } from "react";
import { AmbientProvider, AmbientPanel, AmbientSwitch } from "@ambientcss/components";

export function ThemeToggleShell() {
  const [warm, setWarm] = useState(false);

  return (
    <AmbientProvider
      style={{ padding: 40 }}
      theme={{
        lightDistance: 0.3,
        lightHue: warm ? 28 : 220,
        lightSaturation: warm ? 18 : 14
      }}
    >
      <AmbientPanel>
        <AmbientSwitch label="Warm Mode" value={warm} onChange={setWarm} />
      </AmbientPanel>
    </AmbientProvider>
  );
}
```

## Material Variants

You can specify different physical finishes for components using the `material` prop.

```tsx
import { AmbientPanel, AmbientButton } from "@ambientcss/components";

export function MaterialsDemo() {
  return (
    <div style={{ display: "flex", gap: 16 }}>
      {/* Default Matte finish */}
      <AmbientPanel material="matte">
        <AmbientButton material="matte">Matte Button</AmbientButton>
      </AmbientPanel>

      {/* Shiny finish with light-driven highlights */}
      <AmbientPanel material="shiny">
        <AmbientButton material="shiny">Shiny Button</AmbientButton>
      </AmbientPanel>

      {/* Modern Frosted Glass effect */}
      <AmbientPanel material="glass">
        <AmbientButton material="glass">Glass Button</AmbientButton>
      </AmbientPanel>
    </div>
  );
}
```
