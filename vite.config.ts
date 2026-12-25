import type { ChildProcess } from "node:child_process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import icons from "unplugin-icons/vite";
import electron from "vite-plugin-electron/simple";
import path from "path";
import pkg from "./package.json" with { type: "json" };
import { contentSecurityPolicyPlugin } from "./vite.csp.ts";

export default defineConfig(({ command, mode }) => {
  const channel =
    process.env.LINER_CHANNEL ??
    loadEnv(mode, process.cwd(), ["LINER_CHANNEL"]).LINER_CHANNEL ??
    "production";
  if (command === "serve") {
    const devEnv = loadEnv(mode, process.cwd(), ["LINER_", "VITE_API_URL"]);
    for (const name of ["VITE_API_URL"]) {
      if (devEnv[name] && !process.env[name]) process.env[name] = devEnv[name];
    }
  }

  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [
      react(),
      tailwindcss(),
      icons({ compiler: "jsx", jsx: "react" }),
      contentSecurityPolicyPlugin(),
      electron({
        main: {
          entry: "electron/main.ts",
          onstart({ startup }) {
            const launch = async () => {
              await startup();
              const app = (process as unknown as { electronApp?: ChildProcess })
                .electronApp;
              if (!app) return;
              app.removeAllListeners("exit");
              app.on("exit", (code: number | null) => {
                if (code === 75) void launch();
                else process.exit(code ?? 0);
              });
            };
            void launch();
          },
          vite: {
            define: {
              __LINER_CHANNEL__: JSON.stringify(channel),
            },
            build: {
              rolldownOptions: {
                // loaded lazily on linux; keep it a runtime dependency instead
                // of bundling dbus-next's optional x11 address fallback
                external: ["dbus-next"],
              },
            },
          },
        },
        preload: {
          input: "electron/preload.ts",
          vite: {
            build: {
              rollupOptions: {
                output: {
                  format: "cjs",
                  entryFileNames: "preload.cjs",
                },
              },
            },
          },
        },
      }),
    ],
    clearScreen: false,
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
        "next/navigation": path.resolve(
          import.meta.dirname,
          "./src/lib/navigation.tsx",
        ),
        "next/link": path.resolve(
          import.meta.dirname,
          "./src/lib/navigation.tsx",
        ),
        "next/image": path.resolve(
          import.meta.dirname,
          "./src/components/ui/AppImage.tsx",
        ),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
    },
    build: {
      outDir: "dist",
      emptyOutDir: true,
      chunkSizeWarningLimit: 2048,
    },
  };
});
