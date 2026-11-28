import path from "path"
import { existsSync } from "node:fs"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import gameBuildOutput from "./scripts/build-output"

const publicFileExists = (relativePath: string) => existsSync(path.resolve(__dirname, "public", relativePath));
const optionalAssets = {
  tsmcModel: publicFileExists("models/tsmc/tsmc-hsinchu-hq.glb"),
  lunarTopography: publicFileExists("images/gld100-lunar-topography.png"),
  change1Map: publicFileExists("images/change1-global-map.png"),
  change2Map: publicFileExists("images/change2-7m-map.png"),
  gld100FullDataset: publicFileExists("images/gld100-full-dataset.png"),
  tsmcPhotos: publicFileExists("images/jensen-huang.png") && publicFileExists("images/nvidia.png"),
};

// https://vite.dev/config/
export default defineConfig({
  base: './',
  define: {
    __OPTIONAL_ASSETS__: JSON.stringify(optionalAssets),
  },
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
