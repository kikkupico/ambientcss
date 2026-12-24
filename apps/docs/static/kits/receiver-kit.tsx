/* Receiver: a kit for @ambientcss/components. MIT.

   Keep this file next to receiver-kit.css, then:

     import { AmbientKitProvider } from "@ambientcss/components";
     import { receiverKit } from "./receiver-kit";

     <AmbientKitProvider kit={receiverKit}>…your controls…</AmbientKitProvider>

   The front of a 1970s hi-fi: spun aluminium in black knurled skirts, engraved
   scales, bat toggles and keys with pilot lamps. Its scales and pointers are
   luminous: turn the lamp down, below about .5, and they glow in --amb-lume.

   variant        AmbientKnob: "dial" (default), "selector" (a black pointer knob)
   shape          AmbientButton: "pill", "round", "square"
   --ambx-accent  the lamps and the marks on the skirts. Set --receiver-accent to
                  give this kit another.
   --amb-lume-hue what the scales and pointers glow in (AmbientProvider: lumeHue) */

import type { CSSProperties, ReactNode } from "react";
import { useBankKey, useControlState } from "@ambientcss/components";
import type { ControlKit, KitDress, KitLook } from "@ambientcss/components";
import "./receiver-kit.css";

const vars = (values: Record<string, string | number>) => values as CSSProperties;

/** Lines out from a knob's rim, in hundredths of its size. */
function ticks(angles: number[], length: number) {
  return angles
    .map((deg) => {
      const [x, y] = [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
      return `M${(57 * x).toFixed(2)} ${(57 * y).toFixed(2)}L${((57 + length) * x).toFixed(2)} ${((57 + length) * y).toFixed(2)}`;
    })
    .join("");
}

/** Engraved round a knob: a fine scale, numbered 0 to 10. The ticks are two paths,
 *  not an element each: everything in a control is restyled as it turns. */
function DialScale({ fine = 5 }: { fine?: number }) {
  const { travelStart, travelSweep } = useControlState();
  const at = Array.from({ length: 10 * fine + 1 }, (_, i) => travelStart + (i / (10 * fine)) * travelSweep);
  return (
    <span className="receiver-scale" aria-hidden>
      <svg className="receiver-ticks" viewBox="-50 -50 100 100">
        <path d={ticks(at.filter((_, i) => i % fine !== 0), 6)} opacity=".5" />
        <path d={ticks(at.filter((_, i) => i % fine === 0), 9.6)} opacity=".95" />
      </svg>
      {at.filter((_, i) => i % fine === 0).map((deg, n) => (
        <span key={n} style={vars({ "--at": `${deg}deg` })}>
          <b className="receiver-number">{n}</b>
        </span>
      ))}
    </span>
  );
}

/** Engraved beside a fader, on both sides of its slot. */
function FaderScale() {
  return (
    <span className="receiver-rule" aria-hidden>
      {Array.from({ length: 11 }, (_, i) => (
        <i key={i} className={i % 5 === 0 ? "receiver-rule-long" : undefined} style={vars({ "--at": i / 10 })} />
      ))}
    </span>
  );
}

/** Bare aluminium: a cut edge, with a brushed or spun face inside it. */
function Metal({ className, round = false, children }: { className: string; round?: boolean; children?: ReactNode }) {
  return (
    <span className={`receiver-metal ambient amb-surface amb-fillet amb-edge-cut ${className}`}>
      <span className={`receiver-face amb-surface ${round ? "amb-mat-brushed-round" : "amb-mat-brushed"}`} />
      {children}
    </span>
  );
}

function rotary(look: KitLook): KitDress {
  if (look.variant === "selector")
    return {
      className: "receiver-knob receiver-selector",
      parts: {
        panel: <DialScale fine={1} />,
        base: <span className="receiver-black receiver-foot ambient amb-surface amb-fillet" />,
        actuator: (
          /* It turns, so the light on it is turned back: see .receiver-turned */
          <span className="receiver-turn">
            <span className="receiver-turned">
              <span className="receiver-black receiver-wing ambient amb-surface amb-fillet" />
              <span className="receiver-wing-line" />
            </span>
          </span>
        ),
      },
    };
  return {
    className: "receiver-knob receiver-dial",
    parts: {
      panel: <DialScale />,
      /* The lit parts stay put. What turns has no light on it: grooves and marks. */
      base: (
        <>
          <span className="receiver-black receiver-skirt ambient amb-surface amb-fillet amb-tall" />
          <Metal round className="receiver-top amb-tall" />
        </>
      ),
      actuator: (
        <>
          <span className="receiver-knurl" />
          <span className="receiver-mark" />
          <span className="receiver-engraved" />
        </>
      ),
    },
  };
}

function travel(): KitDress {
  return {
    className: "receiver-travel",
    parts: {
      panel: <FaderScale />,
      base: <span className="receiver-slot ambient amb-surface" />,
      actuator: (
        <Metal className="receiver-thumb">
          <span className="receiver-ribs" />
          <span className="receiver-thumb-line" />
        </Metal>
      ),
    },
  };
}

function press(look: KitLook): KitDress {
  return {
    className: `receiver-button receiver-button-${(look.shape as string | undefined) ?? "pill"} receiver-opening ambient amb-surface`,
    parts: {
      actuator: (
        <Metal className="receiver-key" round={look.shape === "round"}>
          <span className="receiver-text">{look.children as ReactNode}</span>
          <span className="receiver-press-lamp amb-self-lit" />
        </Metal>
      ),
    },
  };
}

function latch(): KitDress {
  return {
    className: "receiver-toggle",
    parts: {
      base: (
        <>
          <span className="receiver-well ambient amb-surface">
            <span className="receiver-well-light amb-self-lit" />
          </span>
          <Metal round className="receiver-nut" />
          <span className="receiver-metal receiver-lever ambient amb-surface amb-fillet amb-edge-cut" />
        </>
      ),
      actuator: <span className="receiver-metal receiver-tip ambient amb-surface-convex amb-fillet amb-edge-cut" />,
    },
  };
}

function BankKey() {
  const { option } = useBankKey();
  return (
    <Metal className="receiver-key">
      <span className="receiver-lamp">
        <span className="receiver-lamp-on amb-self-lit" />
      </span>
      <span className="receiver-text">{option.label ?? option.value}</span>
    </Metal>
  );
}

function bank(): KitDress {
  return { className: "receiver-bank receiver-opening ambient amb-surface", parts: { actuator: <BankKey /> } };
}

export const receiverKit: ControlKit = {
  name: "receiver",
  rotary,
  travel,
  press,
  latch,
  bank,
  variants: { rotary: ["dial", "selector"] },
  /* The presets always send some of these; this kit chooses its own materials. */
  looks: {
    rotary: ["material", "markers", "indicator"],
    travel: ["material", "orientation"],
    press: ["material", "shape", "children"],
    latch: [],
    bank: [],
  },
};
