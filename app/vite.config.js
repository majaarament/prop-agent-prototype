import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { apiPlugin } from "./server/api.js";

export default defineConfig(({ mode }) => {
  // Reads app/.env. ANTHROPIC_API_KEY is only used on the server, never sent to the browser.
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), apiPlugin(env)],
    // host: true lets testers open the app on a phone on the same Wi-Fi (the address shows when you run npm run dev)
    server: { host: true },
    preview: { host: true }
  };
});
