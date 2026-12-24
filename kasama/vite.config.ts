import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// The Vite dev server proxies API + WebSocket traffic to `wrangler dev`
// (Hono worker on :8787), so the browser only ever talks to one origin.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Kasama",
        short_name: "Kasama",
        description: "Go visible for a moment. Find your people.",
        display: "standalone",
        orientation: "portrait",
        background_color: "#0A0A0B",
        theme_color: "#0A0A0B",
        icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
      },
    }),
  ],
  server: {
    host: true,
    port: 5173,
    // Arena preview hosts: {port}-{sandboxId}.e2b.app (any port on this sandbox)
    allowedHosts: [".e2b.app"],
    proxy: {
      "/api": { target: "http://127.0.0.1:8787", changeOrigin: true },
      "/ws": { target: "http://127.0.0.1:8787", ws: true },
    },
  },
});
