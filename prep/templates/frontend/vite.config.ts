import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";

// Mesh uses Node APIs (crypto, buffer, process, stream). This plugin is the
// maintained Vite equivalent of the MeshJS polyfill guide.
export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      globals: { Buffer: true, global: true, process: true },
      protocolImports: true,
    }),
  ],
  server: { port: 5173 },
});
