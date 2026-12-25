import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Шаблон страницы — src/index.html: корневой index.html остаётся собранным артефактом (build.mjs копирует туда dist/index.html), иначе vite build затирал бы свой же шаблон.
export default defineConfig({
  root: path.resolve(__dirname, "src"),
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: { outDir: path.resolve(__dirname, "dist"), emptyOutDir: true },
});
