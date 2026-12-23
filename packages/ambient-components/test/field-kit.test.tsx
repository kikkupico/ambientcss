import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  AmbientButton,
  AmbientFader,
  AmbientKitProvider,
  AmbientKnob,
  AmbientSelect,
  AmbientSlider,
  AmbientSwitch,
  fieldKit
} from "../src";

const field = (children: React.ReactNode) => render(<AmbientKitProvider kit={fieldKit}>{children}</AmbientKitProvider>);

afterEach(() => vi.restoreAllMocks());

describe("fieldKit", () => {
  it("dresses every family, and warns about none of the presets' own props", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    field(
      <>
        <AmbientKnob aria-label="knob" />
        <AmbientFader aria-label="fader" />
        <AmbientSlider aria-label="slider" />
        <AmbientButton>go</AmbientButton>
        <AmbientSwitch aria-label="switch" />
        <AmbientSelect aria-label="bank" options={[{ value: "1" }, { value: "2" }]} defaultValue="1" />
      </>
    );
    expect(screen.getByLabelText("knob").className).toContain("amb-field-skirted");
    expect(screen.getByLabelText("fader").className).toContain("amb-field-travel");
    expect(screen.getByLabelText("slider").className).toContain("amb-field-travel");
    expect(screen.getByRole("button", { name: "go" }).className).toContain("amb-field-button-pill");
    expect(screen.getByLabelText("switch").className).toContain("amb-field-switch");
    expect(screen.getByRole("radiogroup").className).toContain("amb-field-bank");
    expect(warn).not.toHaveBeenCalled();
  });

  it("draws the knob asked for, and turns only its pointer", () => {
    const { container } = field(
      <>
        <AmbientKnob aria-label="core" variant="core" />
        <AmbientKnob aria-label="encoder" variant="encoder" />
        <AmbientKnob aria-label="skirt" />
      </>
    );
    expect(screen.getByLabelText("core").className).toContain("amb-field-core");
    expect(screen.getByLabelText("encoder").className).toContain("amb-field-encoder");
    expect(container.querySelector(".ambx-frame-actuator .amb-field-pointer")).not.toBeNull();
    expect(container.querySelector(".ambx-frame-actuator .amb-field-stem")).toBeNull();
  });

  it("paints a control by name or by any CSS colour", () => {
    const { container } = field(
      <>
        <AmbientFader aria-label="named" look={{ color: "black" }} />
        <AmbientFader aria-label="css" look={{ color: "#2a6df4" }} />
      </>
    );
    const [named, css] = container.querySelectorAll<HTMLElement>(".amb-field-thumb");
    expect(named!.className).toContain("amb-field-black");
    expect(css!.style.getPropertyValue("--amb-albedo")).toBe("#2a6df4");
  });

  it("keeps a button's name and click", async () => {
    const onClick = vi.fn();
    field(<AmbientButton onClick={onClick}>Bypass</AmbientButton>);
    await userEvent.click(screen.getByRole("button", { name: "Bypass" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
