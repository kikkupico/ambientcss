import { cn } from "../lib/cn";
import type { ControlKit, KitDress, KitLook } from "../core/kit";
import type { AmbientMaterial } from "../core/material";
import {
  PluginCap,
  PluginKey,
  PluginPointer,
  PluginSlot,
  PluginSwitchSlot,
  PluginTicks
} from "../parts/plugin";

/* The look of a well-made audio plug-in: caps with a bright-cut edge standing
   off a painted panel, openings that go dark, one lit accent. The default every
   preset falls back to. */

function rotary(look: KitLook): KitDress {
  const markers = (look.markers as "none" | "ends" | "full" | undefined) ?? "none";
  return {
    className: cn("amb-plugin-knob", markers === "full" && "amb-plugin-knob-ticked"),
    parts: {
      panel: markers === "none" ? null : <PluginTicks count={markers === "ends" ? 2 : 21} />,
      /* The cap stays put and only the pointer turns: a round cap looks the same
         at any angle, and light that turned with it would not. */
      base: <PluginCap className="amb-surface-convex" material={look.material as AmbientMaterial | undefined} />,
      actuator: <PluginPointer dot={look.indicator === "circle"} />
    }
  };
}

function travel(look: KitLook): KitDress {
  return {
    className: "amb-plugin-travel",
    parts: {
      base: <PluginSlot />,
      actuator: (
        <PluginCap className="amb-plugin-thumb" material={look.material as AmbientMaterial | undefined} />
      )
    }
  };
}

function press(look: KitLook): KitDress {
  const shape = (look.shape as "pill" | "round" | "square" | undefined) ?? "pill";
  return {
    className: cn("amb-plugin-button", `amb-plugin-button-${shape}`),
    parts: {
      actuator: (
        <PluginCap material={look.material as AmbientMaterial | undefined}>
          <span className="amb-plugin-text">{look.children as React.ReactNode}</span>
        </PluginCap>
      )
    }
  };
}

function latch(): KitDress {
  return {
    className: "amb-plugin-switch",
    parts: { base: <PluginSwitchSlot />, actuator: <PluginCap /> }
  };
}

function bank(): KitDress {
  return { className: "amb-plugin-bank amb-plugin-tray ambient amb-surface", parts: { actuator: <PluginKey /> } };
}

export const pluginKit: ControlKit = {
  name: "plugin",
  rotary,
  travel,
  press,
  latch,
  bank,
  looks: {
    rotary: ["material", "markers", "indicator"],
    travel: ["material", "orientation"],
    press: ["material", "shape", "children"],
    latch: [],
    bank: []
  }
};
