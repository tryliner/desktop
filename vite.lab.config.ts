import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import icons from "unplugin-icons/vite";
import path from "path";
import pkg from "./package.json" with { type: "json" };

process.chdir(import.meta.dirname);

export default defineConfig({
  root: import.meta.dirname,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    "import.meta.env.VITE_PROFILE_SOURCE": JSON.stringify("local"),
  },
  plugins: [react(), tailwindcss(), icons({ compiler: "jsx", jsx: "react" })],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    port: 5186,
    strictPort: true,
    open: false,
  },
});
