import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";

// Mesh uses Node APIs (crypto, buffer, process, stream). This plugin is the
// maintained Vite equivalent of the MeshJS polyfill guide.
const offchain = fileURLToPath(new URL("../off-chain/dist/index.js", import.meta.url));

export default defineConfig({
  // Relative asset URLs: the same `dist` works at the domain root (Vercel) and
  // under a subpath (e.g. https://host/traccion/).
  base: "./",
  plugins: [
    react(),
    nodePolyfills({
      globals: { Buffer: true, global: true, process: true },
      protocolImports: true,
    }),
  ],
  resolve: {
    // The off-chain package is linked from ../off-chain; make its MeshJS and
    // ContractsLibrary imports resolve to the frontend's copies so the
    // polyfill shims are found.
    dedupe: ["@meshsdk/core", "@contracts-library/meshjs"],
    alias: { "campaign-engine-off-chain": offchain },
  },
  server: {
    port: 5173,
    // In development, forward the demo API to the local demo server so the
    // dashboard has the same zero-wallet mode as the hosted build.
    proxy: {
      "/api": {
        target: process.env.DEMO_API ?? "http://localhost:4173",
        changeOrigin: true,
      },
    },
  },
});
