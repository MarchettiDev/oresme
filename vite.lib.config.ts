import { defineConfig } from "vite";

/**
 * Build del MOTOR como paquete: solo `src/oresme`, sin React y sin la app.
 * El motor no tiene dependencias de runtime, así que el bundle es autónomo.
 */
export default defineConfig({
  build: {
    outDir: "dist/lib",
    emptyOutDir: true,
    target: "es2022",
    sourcemap: true,
    minify: false,
    lib: {
      entry: "src/oresme/index.ts",
      formats: ["es"],
      fileName: () => "oresme.js",
    },
  },
});
