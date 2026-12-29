import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Proxies /api so the refresh cookie stays same-origin
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss()],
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
    },
  };
});
