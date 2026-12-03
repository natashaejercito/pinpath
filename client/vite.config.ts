import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/journeys": "http://localhost:3000",
      "/feedback": "http://localhost:3000",
      "/pin-events": "http://localhost:3000",
    },
  },
});
