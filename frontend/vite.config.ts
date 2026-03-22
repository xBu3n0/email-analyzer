import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname, ".."), "");

  return {
    envDir: "..",
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      host: env.FRONTEND_DEV_HOST || "0.0.0.0",
      port: Number(env.FRONTEND_DEV_PORT || 5173),
      proxy: {
        "/api": {
          target: env.FRONTEND_DEV_PROXY_TARGET || "http://localhost:8000",
          changeOrigin: true,
          ws: true,
        },
      },
    },
  };
});
