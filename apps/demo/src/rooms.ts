import type { CSSProperties } from "react";
import type { AmbientTheme } from "@ambientcss/components";

/** A room: the lamp, the paint and one accent. Everything on the page comes from it. */
export type Room = {
  theme: Required<Omit<AmbientTheme, "highlightColor" | "lumeHue">>;
  /** What things stand on, and what they are painted. */
  desk: string;
  paint: string;
  /** Things that give light, and the caps painted to match. */
  accent: string;
  signal: string;
};

export type Mode = "day" | "night" | "scifi" | "custom";

export const ROOMS: Record<Exclude<Mode, "custom">, Room> = {
  day: {
    theme: { lightX: -0.35, lightY: -1, keyLight: 0.72, fillLight: 0.7, lightDistance: 0.25, lightHue: 40, lightSaturation: 2 },
    desk: "#c9ccd2",
    paint: "#e7e9ec",
    accent: "#ff6a1f",
    signal: "#ff5a1a",
  },
  night: {
    theme: { lightX: 0, lightY: -1, keyLight: 0.95, fillLight: 0.2, lightDistance: 0, lightHue: 230, lightSaturation: 0 },
    desk: "#2a2c34",
    paint: "#40444f",
    accent: "#ff7a2f",
    signal: "#ff8148",
  },
  scifi: {
    theme: { lightX: 0.5, lightY: -1, keyLight: 0.9, fillLight: 0.22, lightDistance: 0.1, lightHue: 190, lightSaturation: 25 },
    desk: "#16262f",
    paint: "#24414d",
    accent: "#3cf2e0",
    signal: "#19c9bb",
  },
};

/** Is the paint dark enough to need the dark page around it? */
export function isDark(room: Room): boolean {
  const n = parseInt(room.paint.slice(1), 16);
  return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 140;
}

export function roomStyle(room: Room): CSSProperties {
  return {
    "--amb-albedo": room.desk,
    "--console-paint": room.paint,
    "--console-signal": room.signal,
    "--ambx-accent": room.accent,
  } as CSSProperties;
}

/** The same panel in less light: the lamp and the room go down, and dark paint up
 *  by as much. The rooms' dark is all in their paint, which leaves a white part as
 *  bright at night as by day; a part with paint of its own needs the light to be
 *  low as well. Day's pale paint has nowhere to go, so day stays as it is. */
export function lowerLight(room: Room, to = 0.45): Room {
  const linear = (v: number) => (v > 10 ? ((v / 255 + 0.055) / 1.055) ** 2.4 : v / 255 / 12.92);
  const encoded = (v: number) => Math.round(255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : v * 12.92));
  const palest = Math.max(...[room.desk, room.paint].flatMap(hex).map(linear));
  const level = Math.max(palest, to + (1 - to) * Math.min(1, palest / 0.8));
  const lift = (color: string) => `#${hex(color).map((v) => encoded(linear(v) / level).toString(16).padStart(2, "0")).join("")}`;
  const { keyLight, fillLight } = room.theme;
  return { ...room, theme: { ...room.theme, keyLight: keyLight * level, fillLight: fillLight * level }, desk: lift(room.desk), paint: lift(room.paint) };
}

const hex = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
const mixColor = (a: string, b: string, t: number) => {
  const to = hex(b);
  return `#${hex(a).map((v, i) => Math.round(v + (to[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
};

/** Part of the way from one room to another. */
export function mixRooms(a: Room, b: Room, t: number): Room {
  const theme = { ...a.theme };
  for (const key of Object.keys(theme) as (keyof Room["theme"])[]) theme[key] += (b.theme[key] - theme[key]) * t;
  return {
    theme,
    desk: mixColor(a.desk, b.desk, t),
    paint: mixColor(a.paint, b.paint, t),
    accent: mixColor(a.accent, b.accent, t),
    signal: mixColor(a.signal, b.signal, t),
  };
}
