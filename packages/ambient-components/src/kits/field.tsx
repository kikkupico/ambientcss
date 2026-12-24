import { cn } from "../lib/cn";
import type { ControlKit, KitDress, KitLook } from "../core/kit";
import type { AmbientMaterial } from "../core/material";
import { FieldCap, FieldKey, FieldTurn } from "../parts/field";
import type { FieldColor } from "../parts/field";

/* The look of small, well-made hardware: moulded caps in plain colours, tight
   square keys, printed marks. Needs "@ambientcss/components/field.css". */

const material = (look: KitLook) => look.material as AmbientMaterial | undefined;
const color = (look: KitLook, own: FieldColor) => (look.color as FieldColor | undefined) ?? own;

function rotary(look: KitLook): KitDress {
  if (look.variant === "core") {
    /* A machined tube with a coloured core, its pointer a slot through the wall */
    const c = color(look, "accent");
    return {
      className: "amb-field-knob amb-field-core",
      parts: {
        base: <FieldCap color="panel" className="amb-field-tube amb-tall" material={material(look)} />,
        actuator: (
          <FieldTurn color={c}>
            <span className="amb-field-bore ambient amb-surface" />
            <span className="amb-field-slit ambient amb-surface" />
          </FieldTurn>
        )
      }
    };
  }
  const c = color(look, "white");
  if (look.variant === "encoder") {
    return {
      className: "amb-field-knob amb-field-encoder",
      parts: {
        panel: <FieldCap color="panel" className="amb-field-ring" />,
        base: (
          <>
            <FieldCap color={c} className="amb-field-body amb-tall" />
            <FieldCap color={c} className="amb-field-top amb-surface-concave" material={material(look)} />
          </>
        ),
        actuator: (
          <FieldTurn color={c}>
            <span className="amb-field-dimple ambient amb-surface" />
          </FieldTurn>
        )
      }
    };
  }
  return {
    className: "amb-field-knob amb-field-skirted",
    parts: {
      /* Round parts stay put and only the pointer turns: light that turned with
         them would be wrong. */
      base: <FieldCap color={c} className="amb-field-skirt amb-surface-concave" />,
      actuator: (
        <FieldTurn color={c}>
          <span className="amb-field-pointer ambient amb-surface amb-fillet" />
        </FieldTurn>
      ),
      fixture: <FieldCap color={c} className="amb-field-stem amb-surface-concave amb-tall" material={material(look)} />
    }
  };
}

function travel(look: KitLook): KitDress {
  return {
    className: "amb-field-travel",
    parts: {
      panel: <span className="amb-field-index" />,
      base: <span className="amb-field-slot ambient amb-surface" />,
      actuator: <FieldCap color={color(look, "grey")} className="amb-field-thumb amb-surface-concave amb-tall" material={material(look)} />
    }
  };
}

function press(look: KitLook): KitDress {
  const round = look.shape === "round";
  return {
    className: cn("amb-field-button amb-field-opening ambient amb-surface", `amb-field-button-${(look.shape as string | undefined) ?? "pill"}`),
    parts: {
      actuator: (
        <FieldCap
          color={color(look, round ? "panel" : "black")}
          className={cn("amb-field-key", round && "amb-surface-concave")}
          material={material(look)}
        >
          <span className="amb-field-text">{look.children as React.ReactNode}</span>
        </FieldCap>
      )
    }
  };
}

function latch(look: KitLook): KitDress {
  return {
    className: "amb-field-switch",
    parts: {
      base: <span className="amb-field-trough ambient amb-surface" />,
      actuator: <FieldCap color={color(look, "white")} className="amb-field-sled" />
    }
  };
}

function bank(look: KitLook): KitDress {
  return { className: "amb-field-bank", parts: { actuator: <FieldKey color={color(look, "pale")} /> } };
}

export const fieldKit: ControlKit = {
  name: "field",
  rotary,
  travel,
  press,
  latch,
  bank,
  variants: { rotary: ["skirt", "core", "encoder"] },
  looks: {
    rotary: ["material", "color"],
    travel: ["material", "orientation", "color"],
    press: ["material", "shape", "children", "color"],
    latch: ["color"],
    bank: ["color"]
  }
};
