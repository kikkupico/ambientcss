import { useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { AmbientButton, AmbientFader, AmbientKnob, AmbientProvider } from "@ambientcss/components";
import { roomStyle } from "./rooms";
import type { Room } from "./rooms";

type Theme = Room["theme"];
const PAINTS = [
  ["paint", "Panel"],
  ["desk", "Desk"],
  ["accent", "Accent"],
] as const;
const HUES = 28;
const SWEEP = 270;
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
/** How far the ball travels, as a share of half the pad. */
const REACH = 0.74;

/** A ball in a square dish: where it sits is where the lamp hangs. */
function LampPad({ x, y, onChange }: { x: number; y: number; onChange: (x: number, y: number) => void }) {
  /* A lamp straight overhead has no direction to cast shadows in. */
  const move = (nx: number, ny: number) => (Math.hypot(nx, ny) < 0.05 ? onChange(0, -0.05) : onChange(nx, ny));
  const follow = (e: PointerEvent<HTMLElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const at = (p: number, start: number, size: number) => clamp((((p - start) / size) * 2 - 1) / REACH);
    move(at(e.clientX, box.left, box.width), at(e.clientY, box.top, box.height));
  };
  const range = { type: "range", min: -1, max: 1, step: 0.05 } as const;
  const place = (v: number) => `${50 + clamp(v) * REACH * 50}%`;
  return (
    <div className="room-pad ambient amb-surface" onPointerDown={follow} onPointerMove={follow}>
      <input {...range} aria-label="Lamp, left to right" value={x} onChange={(e) => move(Number(e.target.value), y)} />
      <input {...range} aria-label="Lamp, top to bottom" value={y} onChange={(e) => move(x, Number(e.target.value))} />
      <span className="room-ball ambient amb-surface-convex" style={{ left: place(x), top: place(y) }} />
    </div>
  );
}

export function RoomDialog({ room, onChange, onClose }: { room: Room; onChange: (room: Room) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const opened = useRef(room);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);

  const { theme } = room;
  const set = (part: Partial<Theme>) => onChange({ ...room, theme: { ...theme, ...part } });
  const percent = (key: "keyLight" | "fillLight" | "lightDistance") => ({
    value: Math.round(theme[key] * 100),
    onChange: (v: number) => set({ [key]: v / 100 }),
  });
  /* Lit by the room it sets, but never so dimly that the controls get lost. */
  const lit = { ...theme, keyLight: Math.max(0.5, theme.keyLight), fillLight: Math.max(0.2, theme.fillLight) };

  return (
    <dialog
      ref={ref}
      className="room"
      aria-labelledby="room-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <AmbientProvider className="room-face" theme={lit} style={{ ...roomStyle(room), "--amb-albedo": room.paint } as CSSProperties}>
        <h2 id="room-title">Your own room</h2>
        <div className="room-line">
          <div className="room-part">
            <LampPad x={theme.lightX} y={theme.lightY} onChange={(lightX, lightY) => set({ lightX, lightY })} />
            <span className="room-name">Lamp position</span>
          </div>
          <div className="room-faders">
            <AmbientFader label="Lamp" size="md" {...percent("keyLight")} />
            <AmbientFader label="Room" size="md" {...percent("fillLight")} />
          </div>
        </div>
        <div className="room-line">
          <AmbientKnob label="Distance" size="sm" {...percent("lightDistance")} />
          <AmbientKnob label="Tint" size="sm" value={theme.lightSaturation} onChange={(lightSaturation) => set({ lightSaturation })} />
          <div className="room-hue">
            {Array.from({ length: HUES }, (_, i) => (
              <i
                key={i}
                className="amb-self-lit"
                style={{ "--at": `${-SWEEP / 2 + (SWEEP * i) / (HUES - 1)}deg`, background: `hsl(${(360 * i) / (HUES - 1)} 90% 58%)` } as CSSProperties}
              />
            ))}
            <AmbientKnob label="Hue" size="sm" max={360} travel={SWEEP} value={theme.lightHue} onChange={(lightHue) => set({ lightHue })} />
          </div>
        </div>
        <div className="room-line">
          {PAINTS.map(([key, name]) => (
            <label key={key} className="room-part room-paint">
              <input
                type="color"
                value={room[key]}
                onChange={(e) => onChange({ ...room, [key]: e.target.value, ...(key === "accent" ? { signal: e.target.value } : null) })}
              />
              <span className="ambient amb-surface amb-fillet amb-edge-cut" style={{ "--amb-albedo": room[key] } as CSSProperties} />
              <span className="room-name">{name}</span>
            </label>
          ))}
        </div>
        <div className="room-line">
          <AmbientButton size="sm" onClick={() => onChange(opened.current)}>
            Reset
          </AmbientButton>
          <AmbientButton size="sm" onClick={() => ref.current?.close()}>
            Done
          </AmbientButton>
        </div>
      </AmbientProvider>
    </dialog>
  );
}
