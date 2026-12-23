import type { ReactNode } from "react";

/** A section's name, and beside it what to know. */
export function Head({ title, sub = false, children }: { title: string; sub?: boolean; children: ReactNode }) {
  const Title = sub ? "h3" : "h2";
  return (
    <div className={`head ${sub ? "head-sub" : ""}`}>
      <Title>{title}</Title>
      <p>{children}</p>
    </div>
  );
}
