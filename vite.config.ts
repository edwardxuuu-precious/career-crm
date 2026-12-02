import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createDataApiMiddleware } from "./server/storage.mjs";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "career-crm-local-api",
      configureServer(server) {
        server.middlewares.use(createDataApiMiddleware());
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
});
