import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  define: { __DEV__: command === "serve" },
  plugins: [react()],
  base: "/",
  resolve: {
    conditions: ["development"],
  },
}));
