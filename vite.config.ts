import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import gameBuildOutput from "./scripts/build-output"

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), gameBuildOutput()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const file = id.replace(/\\/g, "/");
          if (file.includes("/node_modules/three/examples/")) return "three-addons";
          if (file.endsWith("/three/build/three.core.js")) return "three-kernel";
          if (file.includes("/node_modules/three/build/")) return "three-renderer";
          if (file.includes("/node_modules/three/")) return "three-core";
          if (/\/node_modules\/(react|react-dom|react-router|scheduler)\//.test(file)) return "react-vendor";
          if (file.includes("/src/game/")) return "game-systems";
        },
      },
    },
  },
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
