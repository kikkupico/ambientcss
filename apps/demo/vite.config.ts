import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  define: { __DEV__: command === "serve" },
  plugins: [react()],
  base: "/",
  resolve: {
    conditions: ["development"],
    /* The kits to download live in the docs, which have a React of their own. */
    dedupe: ["react", "react-dom", "@ambientcss/components"],
  },
}));
