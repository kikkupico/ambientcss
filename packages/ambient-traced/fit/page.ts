/* One plate, framed as ambient3d/traced_metals.py frames it: 80mm square,
   centred under the viewer, on the reference ground. */
import "../../ambient-css/src/ambient.css";
import "../src/traced.css";
import { mountTraced } from "../src/index";

const q = new URLSearchParams(location.search);
const root = document.getElementById("root")!;
const plate = document.getElementById("plate")!;
plate.className = q.get("class") ?? "";
plate.style.cssText += q.get("style") ?? "";
root.style.cssText += q.get("scene") ?? "";
const traced = mountTraced(root, {
  bloom: 0,
  onFrame: (s) => {
    if (traced.enabled && s.samples >= s.maxSamples) document.title = "ready";
  }
});
if (q.has("css")) document.title = "ready";
else if (await traced.prepare()) traced.enable();
