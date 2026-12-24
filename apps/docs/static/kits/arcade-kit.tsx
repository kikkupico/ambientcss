/* Arcade: a kit for @ambientcss/components. MIT.

   Keep this file next to arcade-kit.css, then:

     import { AmbientKitProvider } from "@ambientcss/components";
     import { arcadeKit } from "./arcade-kit";

     <AmbientKitProvider kit={arcadeKit}>…your controls…</AmbientKitProvider>

   A cabinet's control panel: glossy domed buttons in their collars, a steel
   spinner, a ball-top lever, rocker switches and keys with a lamp inside.

   look={{ color }}  every control: "red", "blue", "yellow", "green", "white", "black".
                     Set --arcade-color on a control for any other colour.
   shape             AmbientButton: "pill", "round", "square"
   --ambx-accent     the colour of what has none of its own */

import type { ReactNode } from "react";
import { useBankKey } from "@ambientcss/components";
import type { ControlKit, KitDress, KitLook } from "@ambientcss/components";
import "./arcade-kit.css";

const COLORS = ["red", "blue", "yellow", "green", "white", "black"];
const paint = (look: KitLook) => (COLORS.includes(look.color as string) ? ` arcade-${look.color as string}` : "");

function rotary(look: KitLook): KitDress {
  return {
    className: `arcade-spinner${paint(look)}`,
    parts: {
      panel: (
        <>
          <span className="arcade-dots" />
          <span className="arcade-dots arcade-dots-on" />
        </>
      ),
      /* Round, lit parts stay put. The dimple turns, and turns its light back. */
      base: (
        <>
          <span className="arcade-skirt ambient amb-surface amb-fillet" />
          <span className="arcade-steel ambient amb-surface amb-fillet amb-edge-cut amb-tall">
            <span className="arcade-face amb-surface amb-mat-brushed-round" />
          </span>
        </>
      ),
      actuator: (
        <span className="arcade-turn">
          <span className="arcade-insert ambient amb-surface-concave" />
        </span>
      ),
    },
  };
}

function travel(look: KitLook): KitDress {
  return {
    className: `arcade-lever${paint(look)}`,
    parts: {
      base: (
        <span className="arcade-plate ambient amb-surface amb-fillet amb-edge-satin">
          <span className="arcade-gate ambient amb-surface" />
        </span>
      ),
      actuator: <span className="arcade-ball ambient amb-surface-convex amb-fillet amb-mat-shiny amb-tall" />,
    },
  };
}

function press(look: KitLook): KitDress {
  const shape = (look.shape as string | undefined) ?? "pill";
  return {
    className: `arcade-button arcade-button-${shape}${paint(look)} ambient amb-surface amb-fillet`,
    parts: {
      actuator: (
        <span className="arcade-hole ambient amb-surface">
          <span className="arcade-plunger ambient amb-surface-convex amb-fillet amb-mat-shiny">
            <span className="arcade-text">{look.children as ReactNode}</span>
          </span>
        </span>
      ),
    },
  };
}

/* A rocker doesn't slide, so it is all in the base: its two halves trade heights. */
function latch(look: KitLook): KitDress {
  return {
    className: `arcade-rocker${paint(look)}`,
    parts: {
      base: (
        <span className="arcade-bezel ambient amb-surface">
          <span className="arcade-half arcade-half-on ambient amb-surface amb-fillet" />
          <span className="arcade-half arcade-half-off ambient amb-surface amb-fillet" />
          <span className="arcade-lamp amb-self-lit" />
        </span>
      ),
    },
  };
}

function LampKey() {
  const { option } = useBankKey();
  const name = option.label ?? option.value;
  return (
    <span className="arcade-key ambient amb-surface">
      <span className="arcade-lens ambient amb-surface amb-fillet">
        <span className="arcade-text">{name}</span>
      </span>
      <span className="arcade-lamp amb-self-lit" aria-hidden>
        <span className="arcade-text">{name}</span>
      </span>
    </span>
  );
}

function bank(look: KitLook): KitDress {
  return { className: `arcade-bank${paint(look)}`, parts: { actuator: <LampKey /> } };
}

export const arcadeKit: ControlKit = {
  name: "arcade",
  rotary,
  travel,
  press,
  latch,
  bank,
  /* The presets always send some of these; this kit chooses its own materials. */
  looks: {
    rotary: ["material", "markers", "indicator", "color"],
    travel: ["material", "orientation", "color"],
    press: ["material", "shape", "children", "color"],
    latch: ["color"],
    bank: ["color"],
  },
};
