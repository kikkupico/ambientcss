import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@ambientcss/css/ambient.css";
import "@ambientcss/components/styles.css";
import "@ambientcss/traced/traced.css";
import "./traced.css";
import { TracedDemo } from "./TracedDemo";

document.title = "Ray traced mode (experimental) — Ambient CSS";
document
  .querySelector('link[rel="canonical"]')
  ?.setAttribute("href", "https://ambientcss.com/traced");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TracedDemo />
  </StrictMode>
);
