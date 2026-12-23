import { useState } from "react";

export function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState("");
  return (
    <button type="button" className="copy" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(text), () => {})}>
      {copied === text ? "Copied" : "Copy"}
    </button>
  );
}

/** How to install it, and where to read on. */
export function Get({ command, href, link }: { command: string; href: string; link: string }) {
  return (
    <div className="get">
      <code>{command}</code>
      <Copy text={command} />
      <a className="more" href={href} target="_blank" rel="noopener noreferrer">{link}</a>
    </div>
  );
}
