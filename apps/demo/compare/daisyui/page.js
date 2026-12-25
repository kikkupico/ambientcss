/* Working buttons, and two copies kept in step. The lamp is one number on <html>. */
{
  const parts = [...document.querySelectorAll("input, select, button")];
  const read = () => parts.map((e) => e.matches("[role=tab]") ? e.classList.contains("tab-active") : e.matches("button") ? e.getAttribute("aria-pressed") : /checkbox|radio/.test(e.type) ? e.checked : e.value);
  const write = (v) => parts.forEach((e, i) => {
    if (e.matches("[role=tab]")) e.classList.toggle("tab-active", v[i] === true);
    else if (e.matches("button")) { if (e.hasAttribute("aria-pressed")) e.setAttribute("aria-pressed", v[i] === "true"); }
    else if (/checkbox|radio/.test(e.type)) e.checked = !!v[i]; else e.value = v[i];
  });
  const tell = () => parent !== self && parent.postMessage({ parts: read() }, location.origin);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.matches("[role=tab]")) document.querySelectorAll("[role=tab]").forEach((t) => t.classList.toggle("tab-active", t === b));
    else if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
    tell();
  });
  document.addEventListener("input", tell);
  addEventListener("message", (e) => {
    if (e.source !== parent || e.origin !== location.origin) return;
    if (Array.isArray(e.data?.parts)) write(e.data.parts);
    if (typeof e.data?.lamp === "number") document.documentElement.style.setProperty("--lamp-x", e.data.lamp);
  });
  const size = () => parent !== self && parent.postMessage({ height: document.querySelector("main").offsetHeight + 64 }, location.origin);
  new ResizeObserver(size).observe(document.querySelector("main"));
}
