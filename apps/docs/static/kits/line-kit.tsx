/* Line: a kit for @ambientcss/components. MIT.

   Keep this file next to line-kit.css, then:

     import { AmbientKitProvider } from "@ambientcss/components";
     import { lineKit } from "./line-kit";

     <AmbientKitProvider kit={lineKit}>…your controls…</AmbientKitProvider>

   Outlines in the panel's label colour, filled in where something is on. No light
   at all, so it is a short example of all five kinds of control. */

import type { ReactNode } from "react";
import type { ControlKit } from "@ambientcss/components";
import { useBankKey } from "@ambientcss/components";
import "./line-kit.css";

function LineKey() {
  const { option } = useBankKey();
  return <span className="line-cap">{option.label ?? option.value}</span>;
}

export const lineKit: ControlKit = {
  name: "line",
  rotary: () => ({
    className: "line-knob",
    parts: { base: <span className="line-ring" />, actuator: <span className="line-pointer" /> },
  }),
  travel: () => ({
    className: "line-travel",
    parts: {
      base: (
        <>
          <span className="line-rail" />
          <span className="line-rail line-rail-rest" />
        </>
      ),
      actuator: <span className="line-ring" />,
    },
  }),
  press: (look) => ({
    className: "line-button",
    parts: { actuator: <span className="line-cap">{look.children as ReactNode}</span> },
  }),
  latch: () => ({
    className: "line-switch",
    parts: { base: <span className="line-ring" />, actuator: <span className="line-ring line-thumb" /> },
  }),
  bank: () => ({ className: "line-bank", parts: { actuator: <LineKey /> } }),
  /* The presets always send some of these; the line kit has one look. */
  looks: {
    rotary: ["material", "markers", "indicator"],
    travel: ["material", "orientation"],
    press: ["material", "shape", "children"],
    latch: [],
    bank: [],
  },
};
