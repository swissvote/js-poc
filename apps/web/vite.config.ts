import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Deploy path prefix, e.g. BASE_PATH=/swissvote/demo/ for GitHub Pages
  base: process.env.BASE_PATH ?? "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    proxy: {
      // the tally server from apps/server (`bun run dev` at the repo root starts both)
      "/api": "http://localhost:8080",
      "/rpc": "http://localhost:8080",
    },
  },
  build: { chunkSizeWarningLimit: 600 },
});
