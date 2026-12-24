/* Halo: a kit for @ambientcss/components. MIT.

   Keep this file next to halo-kit.css, then:

     import { AmbientKitProvider } from "@ambientcss/components";
     import { haloKit } from "./halo-kit";

     <AmbientKitProvider kit={haloKit}>…your controls…</AmbientKitProvider>

   A stage controller: black rubber where it is held, piano black on the knob caps
   and keys, and light that shows every value. Rings of LEDs round the knobs, a
   meter in each fader's slot, and keys lit from behind.

   variant        AmbientKnob: "level" (default) lights from the start,
                  "pan" lights from the middle
   shape          AmbientButton: "pill", "round", "square"
   --ambx-accent  the light. Set --halo-accent to give this kit another, on the
                  whole panel or on one control. */

import type { ReactNode } from "react";
import { useBankKey } from "@ambientcss/components";
import type { ControlKit, KitDress, KitLook } from "@ambientcss/components";
import "./halo-kit.css";

/** The ring's shape on the outside, its lamps on the inside: one mask each. */
function Ring({ className }: { className: string }) {
  return (
    <span className="halo-ring">
      <span className={`halo-lamps ${className}`} />
    </span>
  );
}

function rotary(look: KitLook): KitDress {
  return {
    className: `halo-knob halo-knob-${look.variant === "pan" ? "pan" : "level"}`,
    parts: {
      panel: (
        <>
          <span className="halo-well ambient amb-surface" />
          <Ring className="halo-lamps-off" />
          {/* The glow is on the outside, as a mask would cut it off */}
          <span className="halo-glow amb-self-lit">
            <Ring className="halo-lamps-on" />
          </span>
        </>
      ),
      /* Round, lit parts stay put. Only the grip and the pointer turn. */
      base: (
        <>
          <span className="halo-rubber halo-body ambient amb-surface amb-fillet amb-tall" />
          <span className="halo-rubber halo-gloss halo-cap ambient amb-surface-concave amb-fillet amb-mat-shiny" />
        </>
      ),
      actuator: (
        <>
          <span className="halo-grip" />
          <span className="halo-pointer" />
        </>
      ),
    },
  };
}

function travel(): KitDress {
  return {
    className: "halo-travel",
    parts: {
      base: (
        <span className="halo-slot ambient amb-surface">
          <span className="halo-meter halo-meter-off" />
          <span className="halo-meter halo-meter-on amb-self-lit" />
        </span>
      ),
      actuator: (
        <span className="halo-rubber halo-thumb ambient amb-surface amb-fillet">
          <span className="halo-ridges" />
          <span className="halo-thumb-light" />
        </span>
      ),
    },
  };
}

/** A key, and the light that leaks out round it. */
function Pad({ children }: { children: ReactNode }) {
  return (
    <span className="halo-pad">
      <span className="halo-rubber halo-gloss halo-key ambient amb-surface amb-fillet amb-mat-shiny">
        <span className="halo-text">{children}</span>
      </span>
      <span className="halo-leak amb-self-lit" />
      <span className="halo-text halo-text-on amb-self-lit" aria-hidden>
        {children}
      </span>
    </span>
  );
}

function press(look: KitLook): KitDress {
  return {
    className: `halo-button halo-button-${(look.shape as string | undefined) ?? "pill"} halo-opening ambient amb-surface`,
    parts: { actuator: <Pad>{look.children as ReactNode}</Pad> },
  };
}

function latch(): KitDress {
  return {
    className: "halo-switch",
    parts: {
      base: (
        <span className="halo-trough ambient amb-surface">
          <span className="halo-trough-light amb-self-lit" />
        </span>
      ),
      actuator: (
        <span className="halo-rubber halo-sled ambient amb-surface amb-fillet">
          <span className="halo-ridges" />
        </span>
      ),
    },
  };
}

function BankKey() {
  const { option } = useBankKey();
  return (
    <span className="halo-opening ambient amb-surface">
      <Pad>{option.label ?? option.value}</Pad>
    </span>
  );
}

function bank(): KitDress {
  return { className: "halo-bank", parts: { actuator: <BankKey /> } };
}

export const haloKit: ControlKit = {
  name: "halo",
  rotary,
  travel,
  press,
  latch,
  bank,
  variants: { rotary: ["level", "pan"] },
  /* The presets always send some of these; this kit chooses its own materials. */
  looks: {
    rotary: ["material", "markers", "indicator"],
    travel: ["material", "orientation"],
    press: ["material", "shape", "children"],
    latch: [],
    bank: [],
  },
};
