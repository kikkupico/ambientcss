import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AmbientButton, AmbientFader, AmbientKnob, AmbientSelect, AmbientSwitch } from "../src";

/* The kit every preset falls back to when no kit is provided. */

describe("the default look", () => {
  it("is the plugin kit, in every family", () => {
    render(
      <>
        <AmbientKnob aria-label="knob" />
        <AmbientFader aria-label="fader" />
        <AmbientButton>go</AmbientButton>
        <AmbientSwitch aria-label="switch" />
        <AmbientSelect aria-label="bank" options={[{ value: "1" }, { value: "2" }]} defaultValue="1" />
      </>
    );
    expect(screen.getByLabelText("knob").className).toContain("amb-plugin-knob");
    expect(screen.getByLabelText("fader").className).toContain("amb-plugin-travel");
    expect(screen.getByRole("button").className).toContain("amb-plugin-button");
    expect(screen.getByLabelText("switch").className).toContain("amb-plugin-switch");
    expect(screen.getByRole("radiogroup").className).toContain("amb-plugin-bank");
  });

  it("draws the ticks a knob asks for", () => {
    const { container } = render(<AmbientKnob aria-label="knob" markers="ends" />);
    expect(container.querySelectorAll(".amb-plugin-tick")).toHaveLength(2);
  });

  it("keeps a button's name and click", async () => {
    const onClick = vi.fn();
    render(<AmbientButton onClick={onClick}>Bypass</AmbientButton>);
    await userEvent.click(screen.getByRole("button", { name: "Bypass" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
