import { useCallback, useEffect, useRef, useState } from "react";
import { ROOMS, mixRooms } from "./rooms";
import type { Mode, Room } from "./rooms";

const GLIDE = 600;
const system = () => window.matchMedia("(prefers-color-scheme: dark)");
const systemMode = (): Mode => (system().matches ? "night" : "day");

/** The room everything is lit by. It follows the system's light or dark setting
 *  until a mode is picked, and glides from one room to the next. */
export function useRoom() {
  const [mode, setMode] = useState<Mode>(systemMode);
  const [room, setRoom] = useState<Room>(() => ROOMS[systemMode() as "day" | "night"]);
  const shown = useRef(room);
  shown.current = room;
  const frame = useRef(0);
  const picked = useRef(false);

  const go = useCallback((next: Mode) => {
    cancelAnimationFrame(frame.current);
    setMode(next);
    if (next === "custom") return;
    const from = shown.current;
    const to = ROOMS[next];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setRoom(to);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / GLIDE);
      setRoom(t === 1 ? to : mixRooms(from, to, 1 - (1 - t) ** 3));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    const query = system();
    const follow = () => {
      if (!picked.current) go(systemMode());
    };
    query.addEventListener("change", follow);
    return () => {
      query.removeEventListener("change", follow);
      cancelAnimationFrame(frame.current);
    };
  }, [go]);

  const pick = useCallback(
    (next: Mode) => {
      picked.current = true;
      go(next);
    },
    [go],
  );
  const tune = useCallback((next: Room) => {
    cancelAnimationFrame(frame.current);
    picked.current = true;
    setMode("custom");
    setRoom(next);
  }, []);

  return { mode, room, pick, tune };
}
