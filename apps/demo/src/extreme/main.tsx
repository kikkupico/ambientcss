import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@ambientcss/css/ambient.css";
import "@ambientcss/components/styles.css";
import "@ambientcss/extreme/extreme.css";
import "./extreme.css";
import { ExtremeDemo } from "./ExtremeDemo";

document.title = "Extreme mode (experimental) — Ambient CSS";
document
  .querySelector('link[rel="canonical"]')
  ?.setAttribute("href", "https://ambientcss.com/extreme");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ExtremeDemo />
  </StrictMode>
);
