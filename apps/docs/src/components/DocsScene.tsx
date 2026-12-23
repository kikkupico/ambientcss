import React, { type CSSProperties, type ReactNode, useSyncExternalStore } from "react";
import { AmbientProvider, type AmbientTheme } from "@ambientcss/components";

/* The panel every live example sits on. The paint is one choice for the whole
   site: pick another on any example and they all change, which is the point the
   examples make. Nothing else differs between them. */

type Paint = { name: string; swatch: string; albedo: string; accent: string; theme: AmbientTheme; /** Light level for `lowLight`, on a panel meant as a dark room. */ low?: number };

export const PAINTS: Paint[] = [
  {
    name: "Dark",
    swatch: "#3f434f",
    albedo: "color(srgb-linear 0.051 0.06 0.092)",
    accent: "#ff7a2f",
    theme: { lightX: 0, lightY: -1, keyLight: 0.95, fillLight: 0.2, lightDistance: 0, lightSaturation: 0 },
    low: 0.5
  },
  {
    name: "Pale",
    swatch: "#d5d8de",
    albedo: "color(srgb-linear 0.8 0.83 0.88)",
    accent: "#ff6a1f",
    theme: { lightX: 0, lightY: -1, keyLight: 0.7, fillLight: 0.75, lightDistance: 0, lightSaturation: 0 }
  },
  {
    name: "Blue",
    swatch: "#3f718c",
    albedo: "color(srgb-linear 0.04 0.16 0.26)",
    accent: "#ffd23f",
    theme: { lightX: -1, lightY: -1, keyLight: 1, fillLight: 0.35, lightDistance: 0.5, lightSaturation: 0 }
  }
];

let current = 0;
const listeners = new Set<() => void>();

function usePaint(): [number, (next: number) => void] {
  const index = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => 0
  );
  return [
    index,
    (next) => {
      current = next;
      listeners.forEach((listener) => listener());
    }
  ];
}

export function DocsScene({
  children,
  theme,
  lowLight = false,
  className = ""
}: {
  children: ReactNode;
  /** Laid over the paint's own light. */
  theme?: AmbientTheme;
  /** For parts with paint of their own. The dark panel is dark only in its
   *  paint, so a white part on it would be as bright as on the pale one: this
   *  lowers the light, and lifts the panel's paint by as much. */
  lowLight?: boolean;
  className?: string;
}) {
  const [index, setPaint] = usePaint();
  const paint = PAINTS[index]!;
  const level = (lowLight && paint.low) || 1;
  const { keyLight = 0, fillLight = 0 } = paint.theme;
  return (
    <AmbientProvider
      theme={{ ...paint.theme, keyLight: keyLight * level, fillLight: fillLight * level, highlightColor: paint.accent, ...theme }}
      className={`docs-scene ${className}`}
      style={{ "--amb-albedo": level === 1 ? paint.albedo : `color(from ${paint.albedo} srgb-linear calc(r / ${level}) calc(g / ${level}) calc(b / ${level}))`, "--ambx-accent": paint.accent } as CSSProperties}
    >
      {children}
      <div className="docs-paints" role="group" aria-label="Panel paint">
        {PAINTS.map(({ name, swatch }, i) => (
          <button
            key={name}
            type="button"
            title={`${name} panel`}
            aria-label={`${name} panel`}
            aria-pressed={i === index}
            style={{ background: swatch }}
            onClick={() => setPaint(i)}
          />
        ))}
      </div>
    </AmbientProvider>
  );
}
