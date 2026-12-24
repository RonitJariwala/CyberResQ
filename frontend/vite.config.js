import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// "npm run dev" shows changes instantly and passes API calls to the Python server.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": { target: "http://127.0.0.1:8000", changeOrigin: true } } },
});
