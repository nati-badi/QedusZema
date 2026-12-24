import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  plugins: [
    preact(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeManifestIcons: false,
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff,woff2,ttf}"],
        globIgnores: ["**/audio/**"],
      },
      manifest: {
        name: "Qedus Zema · ቅዱስ ዜማ",
        short_name: "Qedus Zema",
        description: "Offline Orthodox muzmur book and audio player for senbet students",
        start_url: "./",
        scope: "./",
        display: "standalone",
        theme_color: "#0B1220",
        background_color: "#0B1220",
        icons: [
          {
            src: "icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  optimizeDeps: {
    exclude: ["@ffmpeg/ffmpeg", "@ffmpeg/util"],
  },
  build: {
    outDir: "dist-app",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes("node_modules/tesseract.js") ||
            id.includes("src/utils/ocrScan")
          ) {
            return "admin-ocr";
          }
          if (
            id.includes("node_modules/@ffmpeg/") ||
            id.includes("src/utils/audioCompress")
          ) {
            return "admin-ffmpeg";
          }
        },
      },
    },
  },
});
