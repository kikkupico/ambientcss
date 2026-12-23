import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { AmbientProvider } from "@ambientcss/components";
import "@ambientcss/css/ambient.css";
import "@ambientcss/components/styles.css";
import { Console } from "../console/Console";
import { FRAME, frameAt, LIVE_SECONDS } from "./score";
import { ROOMS, roomStyle } from "../rooms";
import "./film.css";

/* The console alone on its desk, one moment at a time, for tools/hero-film.
   /film?mode=day|night in the dev server; not in the build. */
const mode = new URLSearchParams(location.search).get("mode") === "day" ? "day" : "night";
const room = ROOMS[mode];
const root = createRoot(document.getElementById("root")!);

const show = (time: number) => {
  const { patch, playhead } = frameAt(time);
  flushSync(() =>
    root.render(
      <AmbientProvider
        className="film console-desk"
        theme={room.theme}
        style={{ ...roomStyle(room), width: FRAME.width, height: FRAME.height }}
      >
        <Console patch={patch} onChange={() => undefined} time={time} playhead={playhead} />
      </AmbientProvider>,
    ),
  );
};
show(0);
Object.assign(window, { showFilm: show, filmRoom: room, filmFrame: FRAME, filmSeconds: LIVE_SECONDS });
