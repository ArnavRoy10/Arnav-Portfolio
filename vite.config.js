import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:3000",
      "/og": "http://127.0.0.1:3000",
      "/app": "http://127.0.0.1:3000",
      "/robots.txt": "http://127.0.0.1:3000",
      "/sitemap.xml": "http://127.0.0.1:3000",
    },
  },
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 1200,
  },
});
