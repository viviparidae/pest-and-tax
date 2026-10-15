import { defineConfig } from "vite";

export default defineConfig({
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
