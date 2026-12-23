/* One plate, framed as ambient3d/extreme_metals.py frames it: 80mm square,
   centred under the viewer, on the reference ground. */
import "../../ambient-css/src/ambient.css";
import "../src/extreme.css";
import { mountExtreme } from "../src/index";

const q = new URLSearchParams(location.search);
const root = document.getElementById("root")!;
const plate = document.getElementById("plate")!;
plate.className = q.get("class") ?? "";
plate.style.cssText += q.get("style") ?? "";
root.style.cssText += q.get("scene") ?? "";
const extreme = mountExtreme(root, {
  bloom: 0,
  onFrame: (s) => {
    if (extreme.enabled && s.samples >= s.maxSamples) document.title = "ready";
  }
});
if (q.has("css")) document.title = "ready";
else if (await extreme.prepare()) extreme.enable();
