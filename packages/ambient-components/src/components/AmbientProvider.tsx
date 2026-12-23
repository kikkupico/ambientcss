import type { CSSProperties, PropsWithChildren } from "react";
import { cn } from "../lib/cn";

export type AmbientTheme = {
  lightX?: number;
  lightY?: number;
  keyLight?: number;
  fillLight?: number;
  /** How far the lamp is, 0 near (dramatic) to 1 far (even). Only a `scene` shows it. */
  lightDistance?: number;
  lightHue?: number;
  lightSaturation?: number;
  highlightColor?: string;
  lumeHue?: number;
};

export type AmbientProviderProps = PropsWithChildren<{
  className?: string;
  style?: CSSProperties;
  theme?: AmbientTheme;
  /** Light everything inside as one scene (`.amb-scene`), with a panel of its own:
   *  the light fades across it from where the lamp is. On by default; `false` sets
   *  the light and nothing else. */
  scene?: boolean;
}>;

const VAR_MAP: Record<string, keyof AmbientTheme> = {
  "--amb-light-x": "lightX",
  "--amb-light-y": "lightY",
  "--amb-key-light-intensity": "keyLight",
  "--amb-fill-light-intensity": "fillLight",
  "--amb-light-distance": "lightDistance",
  "--amb-light-hue": "lightHue",
  "--amb-light-saturation": "lightSaturation",
  "--amb-highlight-color": "highlightColor",
  "--amb-lume-hue": "lumeHue",
};

export function AmbientProvider({ children, className, style, theme, scene = true }: AmbientProviderProps) {
  const themeVars: Record<string, string> = {};
  for (const [varName, key] of Object.entries(VAR_MAP)) {
    const value = theme?.[key];
    if (value !== undefined) {
      themeVars[varName] = key === "lightSaturation" ? `${value}%` : String(value);
    }
  }
  // Derived variables must be re-declared here so they recompute using the
  // overridden input variables on this element rather than inheriting the
  // already-resolved values from :root.
  themeVars["--amb-lume"] = [
    "color-mix(in oklab,",
    "hsl(var(--amb-lume-hue) 100% 74%) calc(clamp(0, (0.5 - var(--amb-key-light-intensity)) / 0.2, 1) * 100%),",
    "hsl(var(--amb-light-hue) var(--amb-light-saturation)",
    "calc((1 - sign(var(--amb-key-light-intensity) - 0.5)) * 50% + 25%)))",
  ].join(" ");
  themeVars["--amb-label"] =
    "hsl(var(--amb-light-hue) var(--amb-light-saturation) calc((1 - var(--amb-key-light-intensity)) * 60% + 20%))";
  // --amb-curve-delta deliberately absent: unlike these two it is declared
  // per element in ambient.css, so it already re-resolves against the light
  // overridden here. Re-declaring it would only re-copy the fit.
  const mergedStyle = { ...themeVars, ...style } as CSSProperties;

  return (
    <div className={cn(scene ? "amb-scene" : "amb-scope", className) || undefined} style={mergedStyle}>
      {children}
    </div>
  );
}
