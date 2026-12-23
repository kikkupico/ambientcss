import { useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { AmbientProvider, AmbientSelect, AmbientSwitch } from "@ambientcss/components";
import { AmbientTraced } from "@ambientcss/traced/react";
import type { AmbientTracedStatus } from "@ambientcss/traced/react";
import "@ambientcss/traced/traced.css";
import { RoomDialog } from "./RoomDialog";
import { isDark, roomStyle } from "./rooms";
import type { Mode, Room } from "./rooms";
import { useRoom } from "./useRoom";

const ICONS: Record<Mode, ReactNode> = {
  day: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  night: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  scifi: <path d="M12 3c.9 5.4 3.6 8.1 9 9-5.4.9-8.1 3.6-9 9-.9-5.4-3.6-8.1-9-9 5.4-.9 8.1-3.6 9-9z" />,
  custom: (
    <>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.6" />
      <circle cx="8" cy="17" r="2.6" />
    </>
  ),
};
const NAMES: Record<Mode, string> = { day: "Day", night: "Night", scifi: "Sci-fi", custom: "Custom" };

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export function Scene({ room, className = "", style, ...rest }: { room: Room; className?: string; style?: CSSProperties; children: ReactNode } & Omit<HTMLAttributes<HTMLElement>, "style">) {
  return (
    <div {...rest} className="panel">
      <AmbientProvider className={`scene ${className}`} theme={room.theme} style={{ ...roomStyle(room), "--amb-albedo": room.paint, ...style } as CSSProperties}>
        {rest.children}
      </AmbientProvider>
    </div>
  );
}

const LINKS = [
  ["Home", "/"],
  ["Kits", "/kits"],
  ["GitHub", "https://github.com/kikkupico/ambientcss"],
  ["Docs", "https://kikkupico.github.io/ambientcss/"],
  ["Bake CSS", "/bake"],
] as const;

/** What the demo's pages share: the light switches on top, the room they set,
 *  ray tracing and the links at the end. */
export function Shell({ children, end, onCustom }: {
  children: (room: Room, status: AmbientTracedStatus) => ReactNode;
  /** Goes above the links. */
  end?: ReactNode;
  onCustom?: () => void;
}) {
  const { mode, room, pick, tune } = useRoom();
  const [tuning, setTuning] = useState(false);
  const [tracing, setTracing] = useState(() => location.pathname.startsWith("/traced"));
  const [status, setStatus] = useState<AmbientTracedStatus>("css");
  const here = location.pathname.replace(/(.)\/$/, "$1");

  return (
    <div className="page" data-dark={isDark(room)} style={roomStyle(room)}>
      <AmbientProvider scene={false} className="modes" theme={room.theme} style={{ ...roomStyle(room), "--amb-albedo": room.paint } as CSSProperties}>
        <AmbientSwitch
          size="md"
          label={status === "unsupported" ? "Needs WebGPU" : status === "preparing" ? "Starting" : "Ray traced"}
          aria-label="Ray traced"
          value={tracing && status !== "unsupported"}
          disabled={status === "unsupported"}
          onChange={setTracing}
        />
        <AmbientSelect
          size="sm"
          orientation="horizontal"
          aria-label="Light"
          options={(Object.keys(NAMES) as Mode[]).map((value) => ({ value, ariaLabel: NAMES[value], label: <Icon>{ICONS[value]}</Icon> }))}
          value={mode}
          onChange={(next) => {
            pick(next as Mode);
            if (next !== "custom") return;
            setTuning(true);
            onCustom?.();
          }}
        />
      </AmbientProvider>
      {tuning ? <RoomDialog room={room} onChange={tune} onClose={() => setTuning(false)} /> : null}

      <AmbientTraced enabled={tracing} onStatus={setStatus}>
        {children(room, status)}
        <footer className="end">
          {end}
          <nav>
            {LINKS.filter(([, href]) => href !== here).map(([name, href]) => (
              <a key={name} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : null)}>
                {name}
              </a>
            ))}
          </nav>
        </footer>
      </AmbientTraced>
    </div>
  );
}
