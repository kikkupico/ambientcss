/* Two pages share this entry: the demo at /, and Bake (the one-light CSS
   compiler) at /bake. The route is picked BEFORE either is imported, so
   each page loads only its own JS and CSS — the demo's global stylesheets
   never reach Bake, and Bake's dark tool chrome never reaches the demo.
   The Workers asset config serves index.html for /bake (SPA fallback). */
if (/^\/bake\/?$/.test(location.pathname)) void import("./bake/main");
else void import("./demo-main");
