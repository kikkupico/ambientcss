/* The demo, and in the dev server the page that tools/hero-film records. The
   route is picked before either is imported, so their global stylesheets never
   meet. The Workers asset config serves index.html for every path (SPA
   fallback), so old /traced links open the demo with ray tracing on. */
if (__DEV__ && /^\/film\/?$/.test(location.pathname)) void import("./film/main");
else void import("./demo-main");
