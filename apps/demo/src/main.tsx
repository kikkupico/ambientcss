/* Three pages share this entry: the demo at /, Bake (the one-light CSS
   compiler) at /bake, and the experimental WebGPU renderer at /traced. The
   route is picked BEFORE any of them is imported, so each page loads only its own JS and CSS — the demo's global stylesheets
   never reach Bake, and Bake's dark tool chrome never reaches the demo.
   The Workers asset config serves index.html for both (SPA fallback). */
if (/^\/bake\/?$/.test(location.pathname)) void import("./bake/main");
else if (/^\/traced\/?$/.test(location.pathname)) void import("./traced/main");
else if (__DEV__ && /^\/film\/?$/.test(location.pathname)) void import("./film/main");
else void import("./demo-main");
