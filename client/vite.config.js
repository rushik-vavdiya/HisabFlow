import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { preloadHints } from "./vite.preload.js";

// Proxies /api so the refresh cookie stays same-origin
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss(), preloadHints()],
    server: {
      port: Number(env.CLIENT_PORT) || 5200,
      strictPort: true,
      proxy: { "/api": { target: env.API_URL || "http://localhost:5100", changeOrigin: true } },
    },
    preview: {
      port: Number(env.CLIENT_PORT) || 5200,
      strictPort: true,
      proxy: { "/api": { target: env.API_URL || "http://localhost:5100", changeOrigin: true } },
    },
    build: {
      target: "es2022",
      modulePreload: { polyfill: false },
      // Libraries change rarely, so they stay cached when the app is redeployed
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: "react", test: /node_modules[\\/](react|react-dom|scheduler|use-sync-external-store)[\\/]/, priority: 3 },
              { name: "router", test: /node_modules[\\/](react-router|react-router-dom)[\\/]/, priority: 2 },
              { name: "redux", test: /node_modules[\\/](@reduxjs|react-redux|redux|redux-thunk|immer|reselect)[\\/]/, priority: 2 },
              { name: "icons", test: /node_modules[\\/]lucide-react[\\/]/, priority: 2 },
            ],
          },
        },
      },
    },
  };
});
