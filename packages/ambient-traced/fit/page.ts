/* One element, framed as ambient3d's calibration rig frames its plate: centred
   on the reference ground, 1px = 1mm, seen from so far off that the view is
   the rig's orthographic one (?eye=1100 for the shipped perspective). */
import "../../ambient-css/src/ambient.css";
import "../src/traced.css";
import { mountTraced } from "../src/index";

const q = new URLSearchParams(location.search);
const root = document.getElementById("root")!;
const plate = document.getElementById("plate")!;
if (!q.has("bare")) root.dataset.ambtRig = "";
plate.className = q.get("class") ?? "";
plate.style.cssText += q.get("style") ?? "";
root.style.cssText += q.get("scene") ?? "";
for (const css of JSON.parse(q.get("decals") ?? "[]") as string[]) {
  const d = document.createElement("div");
  d.className = "amb-surface decal";
  d.style.cssText = css;
  plate.before(d);
}
const traced = mountTraced(root, {
  bloom: Number(q.get("bloom") ?? 0),
  maxScale: 4,
  maxSamples: Number(q.get("samples") ?? 256),
  viewerDistance: Number(q.get("eye") ?? 1e6),
  onFrame: (s) => {
    if (traced.enabled && s.samples >= s.maxSamples) document.title = "ready";
  }
});
if (q.has("bare")) {
  // fit/scenes.mjs brings its own scene.
  (window as unknown as { trace: (html: string) => void }).trace = async (html) => {
    root.className = "";
    root.style.cssText = "width:600px;height:448px";
    plate.outerHTML = html;
    if (await traced.prepare()) traced.enable();
  };
} else if (await traced.prepare()) traced.enable();
