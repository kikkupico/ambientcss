import type { ControlKit } from "@ambientcss/components";
import { useBankKey } from "@ambientcss/components";
import "./line.css";

/* The docs' example kit, with all five kinds of control: outlines in the
   panel's label colour, filled in where something is on. No light at all. */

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
    parts: { actuator: <span className="line-cap">{look.children as React.ReactNode}</span> },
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
