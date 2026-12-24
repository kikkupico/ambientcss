import { useState } from "react";

export function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState("");
  return (
    <button type="button" className="copy" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(text), () => {})}>
      {copied === text ? "Copied" : "Copy"}
    </button>
  );
}
