import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { AmbientProvider } from "@ambientcss/components";
import { roomStyle } from "./rooms";
import type { Room } from "./rooms";

/** A panel lit by the room. */
export function Scene({ room, className = "", style, ...rest }: { room: Room; className?: string; style?: CSSProperties; children: ReactNode } & Omit<HTMLAttributes<HTMLElement>, "style">) {
  return (
    <div {...rest} className="panel">
      <AmbientProvider className={`scene ${className}`} theme={room.theme} style={{ ...roomStyle(room), "--amb-albedo": room.paint, ...style } as CSSProperties}>
        {rest.children}
      </AmbientProvider>
    </div>
  );
}
