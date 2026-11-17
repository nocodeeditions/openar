/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icon.svg", "runtime/**/*"],
      manifest: {
        name: "AR",
        short_name: "AR",
        description: "Créer des expériences de réalité augmentée, même hors ligne",
        lang: "fr",
        display: "standalone",
        background_color: "#17181b",
        theme_color: "#17181b",
        icons: [
          { src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json}"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // Les liens de test et l'API sont servis par le serveur, jamais par la page de l'éditeur mise en cache.
        navigateFallbackDenylist: [/^\/test\//, /^\/api\//],
      },
    }),
  ],
  // MindAR (tfjs) importe node-fetch dans une branche réservée à Node.
  resolve: { alias: { "node-fetch": fileURLToPath(new URL("./src/vendor/node-stub.ts", import.meta.url)) } },
  build: { target: "es2022", chunkSizeWarningLimit: 1500 },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
