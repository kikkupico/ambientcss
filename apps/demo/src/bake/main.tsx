import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./bake.css";
import { Bake } from "./Bake";

document.title = "Bake — Ambient CSS for one light";
document
  .querySelector('meta[name="description"]')
  ?.setAttribute(
    "content",
    "Pick one lighting environment and the surfaces you need; get plain, static CSS with Ambient CSS's physically based shadows baked in."
  );
document.querySelector('link[rel="canonical"]')?.setAttribute("href", "https://ambientcss.com/bake");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Bake />
  </StrictMode>
);
