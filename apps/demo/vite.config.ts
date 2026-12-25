import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  define: { __DEV__: command === "serve" },
  plugins: [react()],
  base: "/",
  build: {
    rollupOptions: {
      /* The demo, the comparisons, and the page of one of them. The other is plain HTML. */
      input: ["index.html", "compare/index.html", "compare/radix/plain.html", "compare/radix/lit.html"],
    },
  },
  resolve: {
    conditions: ["development"],
    /* The kits to download live in the docs, which have a React of their own. */
    dedupe: ["react", "react-dom", "@ambientcss/components"],
  },
}));
