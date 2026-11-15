import { defineConfig } from "vite";
export default defineConfig({
  server: {
    proxy: {
      "/api": {
        target: process.env.CHHIWA_API_PROXY || "http://127.0.0.1:3000",
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      "/api": {
        target: process.env.CHHIWA_API_PROXY || "http://127.0.0.1:3000",
        changeOrigin: true,
      },
    },
  },
});
