import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/zine-app/",
  plugins: [react()],
  build: { outDir: "dist", sourcemap: false }
});