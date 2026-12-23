import { useEffect, useRef, useState } from "react";
import { AmbientProvider } from "@ambientcss/components";
import { Console } from "./console/Console";
import { START, STEPS, stepSeconds } from "./console/patch";
import { roomStyle } from "./rooms";
import type { Room } from "./rooms";

const WIDTH = 800;
/** Any smaller and a finger can't work it; it scrolls sideways instead. */
const SMALLEST = 0.72;

/** The console as a working control panel, scaled down to fit narrow screens. */
export function LiveConsole({ room }: { room: Room }) {
  const [patch, setPatch] = useState(START);
  const [time, setTime] = useState(0);
  const [scale, setScale] = useState(1);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setScale(Math.max(SMALLEST, Math.min(1, entry!.contentRect.width / WIDTH))));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!patch.playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const passed = Math.max(0, now - last) / 1000;
      last = now;
      setTime((t) => t + passed);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [patch.playing]);

  const step = stepSeconds(patch);
  const beat = Math.floor(time / step);
  return (
    <div ref={box} className="live">
      <AmbientProvider className="live-desk console-desk" theme={room.theme} style={{ ...roomStyle(room), zoom: scale }}>
        <Console patch={patch} onChange={setPatch} time={time} playhead={patch.playing ? beat % STEPS : null} />
      </AmbientProvider>
    </div>
  );
}
