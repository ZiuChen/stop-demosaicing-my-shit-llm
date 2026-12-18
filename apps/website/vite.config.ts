import fs from "node:fs";
import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite-plus";

const repoName = "stop-demosaicing-my-shit-llm";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? `/${repoName}/` : "/",
  plugins: [
    vue({
      script: {
        fs: {
          fileExists: (file) => fs.existsSync(file),
          readFile: (file) => {
            try {
              return fs.readFileSync(file, "utf-8");
            } catch {
              return undefined;
            }
          },
          realpath: (file) => fs.realpathSync(file),
        },
      },
    }),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "happy-dom",
  },
});
