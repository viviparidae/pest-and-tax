import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@domain": "/src/domain",
      "@usecases": "/src/usecases",
      "@adapters": "/src/adapters",
      "@infrastructure": "/src/infrastructure"
    }
  },
  server: {
    port: 3000,
    open: true
  }
});
