/* Two copies of a page, one over the other, with a divider between them. What is done in
   one is told to the other. */
for (const section of document.querySelectorAll<HTMLElement>("[data-compare]")) {
  const { compare = "", name = "" } = section.dataset;
  const stage = document.createElement("div");
  stage.className = "stage";
  stage.style.height = "520px";

  const frames = ["plain", "lit"].map((copy) => {
    const frame = document.createElement("iframe");
    frame.loading = "lazy";
    frame.title = copy === "lit" ? `The page with ${name} and Ambient CSS` : `The page with ${name}`;
    frame.src = `${compare}${copy}.html`;
    stage.append(frame);
    return frame;
  });

  const divider = document.createElement("button");
  divider.className = "divider";
  divider.setAttribute("role", "slider");
  divider.setAttribute("aria-label", `Divider between ${name} and ${name} with Ambient CSS`);
  divider.setAttribute("aria-valuemin", "0");
  divider.setAttribute("aria-valuemax", "100");
  divider.innerHTML = "<span><i></i><i>+ Ambient</i></span>";
  divider.querySelector("i")!.textContent = name;
  stage.append(divider);

  let at = 50;
  const move = (to: number) => {
    at = Math.min(100, Math.max(0, to));
    stage.style.setProperty("--at", `${at}%`);
    divider.setAttribute("aria-valuenow", String(Math.round(at)));
  };
  move(at);
  divider.addEventListener("pointerdown", (event) => { divider.setPointerCapture(event.pointerId); stage.classList.add("dragging"); });
  divider.addEventListener("pointermove", (event) => {
    if (!divider.hasPointerCapture(event.pointerId)) return;
    const { left, width } = stage.getBoundingClientRect();
    move(((event.clientX - left) / width) * 100);
  });
  divider.addEventListener("lostpointercapture", () => stage.classList.remove("dragging"));
  divider.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -3, ArrowRight: 3, Home: -100, End: 100 }[event.key];
    if (!step) return;
    event.preventDefault();
    move(at + step);
  });

  const under = document.createElement("div");
  under.className = "under";
  under.innerHTML = '<label>Move the lamp <input type="range" min="-100" max="100" value="-55"></label>';
  const lamp = under.querySelector("input")!;
  const [plain, lit] = frames as [HTMLIFrameElement, HTMLIFrameElement];
  lamp.addEventListener("input", () => lit.contentWindow?.postMessage({ lamp: lamp.valueAsNumber / 100 }, location.origin));

  addEventListener("message", ({ source, origin, data }: MessageEvent) => {
    if (origin !== location.origin || (source !== plain.contentWindow && source !== lit.contentWindow)) return;
    if (data?.height > 0) stage.style.height = `${data.height}px`;
    if (data?.parts) (source === plain.contentWindow ? lit : plain).contentWindow?.postMessage({ parts: data.parts }, location.origin);
  });
  section.append(stage, under);
}
export {};
