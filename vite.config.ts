import { defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: mode === "quest" ? [basicSsl()] : [],
  resolve: { dedupe: ["three"] },
  cacheDir:
    mode === "quest" ? "node_modules/.vite-quest" : "node_modules/.vite",
  server: { port: mode === "quest" ? 5174 : 5173 },
  build: { target: "es2022" },
}));
