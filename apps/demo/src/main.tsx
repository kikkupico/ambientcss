/* Two apps share this entry: the demo at / (with its kits page at /kits)
   and Bake (the one-light CSS compiler) at /bake. The route is picked BEFORE either is imported, so the
   demo's global stylesheets never reach Bake, and Bake's dark tool chrome never
   reaches the demo. The Workers asset config serves index.html for both (SPA
   fallback), and for old /traced links, which open the demo with it on. */
if (/^\/bake\/?$/.test(location.pathname)) void import("./bake/main");
else if (__DEV__ && /^\/film\/?$/.test(location.pathname)) void import("./film/main");
else void import("./demo-main");
