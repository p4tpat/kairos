import { defineConfig, loadEnv } from "vite";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

function figmaAssetResolver() {
  return {
    name: "figma-asset-resolver",
    resolveId(id: string) {
      if (id.startsWith("figma:asset/")) {
        const filename = id.replace("figma:asset/", "");
        return path.resolve(__dirname, "src/assets", filename);
      }
      return null;
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendPort = env.BACKEND_PORT || process.env.BACKEND_PORT || "8000";
  const backendTarget =
    env.BACKEND_URL ||
    process.env.BACKEND_URL ||
    `http://localhost:${backendPort}`;
  const frontendPort = Number(
    env.FRONTEND_PORT || process.env.FRONTEND_PORT || 5173,
  );

  return {
    plugins: [figmaAssetResolver(), react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      allowedHosts: true,
      port: frontendPort,
      proxy: {
        "/api": {
          target: backendTarget,
          changeOrigin: true,
          configure: (proxy, _options) => {
            proxy.on("error", (err, _req, res) => {
              if (res && !res.headersSent) {
                res.writeHead(502, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ detail: "Backend server offline" }));
              }
            });
          },
        },
        "/auth": {
          target: backendTarget,
          changeOrigin: true,
          bypass: (req) => {
            if (
              req.headers.accept &&
              req.headers.accept.includes("text/html")
            ) {
              return "/index.html";
            }
          },
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes("node_modules/react/") ||
              id.includes("node_modules/react-dom/") ||
              id.includes("node_modules/react-router/")
            ) {
              return "vendor-react";
            }
            if (id.includes("node_modules/@radix-ui/")) {
              return "vendor-radix";
            }
            if (
              id.includes("node_modules/recharts/") ||
              id.includes("node_modules/d3-") ||
              id.includes("node_modules/victory-vendor/")
            ) {
              return "vendor-charts";
            }
            if (id.includes("node_modules/lucide-react/")) {
              return "vendor-icons";
            }
            return undefined;
          },
        },
      },
    },
    assetsInclude: ["**/*.svg", "**/*.csv"],
  };
});
