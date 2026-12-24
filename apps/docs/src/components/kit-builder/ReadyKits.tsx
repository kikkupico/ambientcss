/* Kits to take as they are. They are written by hand, not drawn in the builder,
 *  and the npm package doesn't include them: each is two files in static/kits,
 *  which the site serves and this dialog runs. */

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import useBaseUrl from "@docusaurus/useBaseUrl";
import { AmbientKitProvider, AmbientProvider } from "@ambientcss/components";
import type { ControlKit } from "@ambientcss/components";
import { saveAs, zip } from "../../lib/zip";
import { arcadeKit } from "../../../static/kits/arcade-kit";
import { haloKit } from "../../../static/kits/halo-kit";
import { lineKit } from "../../../static/kits/line-kit";
import { receiverKit } from "../../../static/kits/receiver-kit";
import type { KitConfig } from "./config";
import { buildTheme } from "./emit";
import { Icon, useCopy } from "./ExportDialog";
import { CONTROLS, ControlPreview, sceneStyle } from "./Stage";
import type { PreviewState } from "./Stage";

const READY: { file: string; label: string; kit: ControlKit; note: string }[] = [
  {
    file: "arcade-kit",
    label: "Arcade",
    kit: arcadeKit,
    note: "A cabinet's control panel: glossy domed buttons, a steel spinner, a ball-top lever and lit keys. Paint a control with look={{ color: \"red\" }}."
  },
  {
    file: "receiver-kit",
    label: "Receiver",
    kit: receiverKit,
    note: "A 1970s hi-fi: spun aluminium, engraved scales, bat toggles and pilot lamps. The knob has a “selector” version."
  },
  {
    file: "halo-kit",
    label: "Halo",
    kit: haloKit,
    note: "A stage controller: black rubber and gloss, with LEDs that show every value. The knob has a “pan” version."
  },
  { file: "line-kit", label: "Line", kit: lineKit, note: "Outlines only, with no light. A short one to start your own from." }
];

const NIGHT: CSSProperties = { "--amb-albedo": "#40444f" } as CSSProperties;

export function ReadyKitsDialog({ config, onClose }: { config: KitConfig; onClose: () => void }) {
  const [state, setState] = useState<PreviewState>({ value: 62, on: true, bank: "2" });
  const [dark, setDark] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [copied, copy] = useCopy();
  const dialog = useRef<HTMLDivElement>(null);
  const base = useBaseUrl("/kits/", { absolute: true });
  const local = useBaseUrl("/kits/");

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  const download = async (file: string) => {
    setFailed(null);
    try {
      const files = await Promise.all(
        [`${file}.tsx`, `${file}.css`].map(async (name) => {
          const response = await fetch(local + name);
          if (!response.ok) throw new Error(`${name}: ${response.status}`);
          return { name, contents: await response.text() };
        })
      );
      saveAs(`${file}.zip`, zip(files));
    } catch {
      setFailed(file);
    }
  };

  return (
    <div className="kb-dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialog} className="kb-dialog kb-ready" role="dialog" aria-modal="true" aria-labelledby="kb-ready-title" tabIndex={-1}>
        <header className="kb-dialog-head">
          <div>
            <h2 id="kb-ready-title" className="kb-dialog-title">
              Ready-made kits
            </h2>
            <p className="kb-dialog-sub">
              Two files each, to keep side by side in your app. They are written by hand, so change them in your editor:
              the builder can't open them.
            </p>
          </div>
          <div className="kb-dialog-actions">
            <button type="button" className={`kb-btn${dark ? " kb-btn-on" : ""}`} aria-pressed={dark} onClick={() => setDark(!dark)}>
              <Icon name="moon" />
              Dark panel
            </button>
            <button type="button" className="kb-btn kb-btn-ghost kb-btn-icon" aria-label="Close" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
        </header>

        <div className="kb-ready-list">
          {READY.map(({ file, label, kit, note }) => {
            const command = `curl -O ${base}${file}.tsx -O ${base}${file}.css`;
            return (
              <article key={file} className="kb-ready-kit">
                <AmbientProvider
                  theme={{ ...buildTheme(config), ...(dark ? { keyLight: 0.6, fillLight: 0.35 } : { keyLight: 0.75, fillLight: 0.65 }), lightDistance: 0.4 }}
                  className="kb-ready-stage"
                  style={{ "--ambx-accent": "#ff6a1f", "--amb-led-color": "var(--ambx-accent)", ...sceneStyle(config), ...(dark ? NIGHT : null) } as CSSProperties}
                >
                  <AmbientKitProvider kit={kit}>
                    {CONTROLS.map((control) => (
                      <div key={control.id} className="kb-ready-control" data-control={control.id}>
                        <ControlPreview control={control} size="md" state={state} onState={(patch) => setState((now) => ({ ...now, ...patch }))} label={false} />
                      </div>
                    ))}
                  </AmbientKitProvider>
                </AmbientProvider>
                <div className="kb-ready-about">
                  <h3>{label}</h3>
                  <p>{note}</p>
                  <div className="kb-ready-actions">
                    <button type="button" className="kb-btn kb-btn-primary" aria-label={`Download the ${label} kit`} onClick={() => void download(file)}>
                      <Icon name="download" />
                      Download
                    </button>
                    <button type="button" className="kb-btn" title={command} onClick={() => copy(file, command)}>
                      <Icon name={copied === file ? "check" : "copy"} />
                      {copied === file ? "Copied" : "Copy command"}
                    </button>
                  </div>
                  {failed === file ? (
                    <p role="alert">
                      That didn't work. Get <a href={`${local}${file}.tsx`} download>{file}.tsx</a> and{" "}
                      <a href={`${local}${file}.css`} download>{file}.css</a> instead.
                    </p>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
