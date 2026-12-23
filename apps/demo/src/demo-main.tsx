import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@ambientcss/css/ambient.css";
import "@ambientcss/components/styles.css";
import "@ambientcss/components/field.css";
import "./App.css";
import { App } from "./App";
import { Kits } from "./kits/Kits";

const kits = /^\/kits\/?$/.test(location.pathname);
if (kits) {
  document.title = "Kits — Ambient CSS";
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href = "https://ambientcss.com/kits";
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {kits ? <Kits /> : <App />}
  </StrictMode>
);
