import path from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  resolve: {
    // Matches "paths" in tsconfig.json: the dashboard's source, not the Worker's.
    alias: { "@": path.join(import.meta.dirname, "src/client") },
  },
});
