# @ambientcss/components

React knobs, faders, sliders, switches, buttons and key banks that look like real hardware. Keyboard and
screen reader support is built in, and a **kit** gives them all another look.
[Demo](https://ambientcss.com/#components) · [Docs](https://kikkupico.github.io/ambientcss/ambient-components/overview/)

**Kits:** Plugin and Field are in the package. Arcade, Receiver (1970s hi-fi), Halo (stage controller) and Line are files
you copy in: `npx shadcn@latest add kikkupico/ambientcss/arcade-kit`, or
[without shadcn](https://kikkupico.github.io/ambientcss/ambient-components/kits/#kits-to-download).

**With an AI agent:** `npx skills add kikkupico/ambientcss`, then ask for a panel, or for a new kit.

## Install

```bash
npm install @ambientcss/components @ambientcss/css
```

## Usage

```tsx
import "@ambientcss/css/ambient.css";
import "@ambientcss/components/styles.css";

import { AmbientButton, AmbientKnob, AmbientProvider } from "@ambientcss/components";

export function Example() {
  return (
    <AmbientProvider style={{ "--amb-albedo": "#3f434f" } as React.CSSProperties}
      theme={{ lightX: 0, lightY: -1, lightDistance: 0, keyLight: 0.95, fillLight: 0.2 }}>
      <AmbientButton>Play</AmbientButton>
      <AmbientKnob value={40} onChange={(next) => console.log(next)} />
    </AmbientProvider>
  );
}
```

## Two layers

Every control is a **mechanism** — kinematics, value, state and ARIA — plus a
**skin**. The named components are presets that pair one with a set of parts;
underneath, the mechanism has no appearance of its own and will wear whatever
you give it.

```tsx
import { AmbientRotary, PluginCap, PluginTicks } from "@ambientcss/components";

<AmbientRotary
  value={gain} onChange={setGain}
  travel={{ start: -135, sweep: 270 }}
  input="drag"
  className="amb-plugin-knob amb-plugin-knob-ticked"
  parts={{
    panel: <PluginTicks />,
    base: <PluginCap className="amb-dome" />,
    actuator: <MyPointer />,
  }}
/>
```

Parts drop into four frames — `panel`, `base`, `actuator`, `fixture` — painted
in that order, of which only `actuator` moves. The control publishes its state
on its own root as `--ambx-percent`, `--ambx-angle`, `--ambx-size` and friends,
so a part can be pure CSS with no React state at all; `useControlState()` is the
same data typed, for parts that need JS.

Mechanisms: `AmbientRotary`, `AmbientTravel`, `AmbientPress`, `AmbientLatch`,
`AmbientBank`. Or take the hooks — `useRotary`, `useTravel`, `usePress`,
`useLatch`, `useBank` — and render the markup yourself.

Full guide: [Composing controls](https://kikkupico.github.io/ambientcss/ambient-components/composing).
