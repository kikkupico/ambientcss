import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { AmbientProvider } from "../src";

describe("AmbientProvider", () => {
  it("can set the light without being a scene", () => {
    const { container } = render(<AmbientProvider scene={false} className="mine" />);
    expect((container.firstChild as HTMLElement).className).toBe("amb-scope mine");
  });

  it("lights its contents as one scene, at the theme's lamp distance", () => {
    const { container } = render(<AmbientProvider className="mine" theme={{ lightDistance: 0 }} />);
    const el = container.firstChild as HTMLElement;
    expect(el.className).toBe("amb-scene mine");
    expect(el.style.getPropertyValue("--amb-light-distance")).toBe("0");
  });
});
