import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Deployed to GitHub Pages via Actions (see .github/workflows/deploy-pages.yml)
// at https://kolodgeeva.github.io/dev-digest-ai-marketplace/ — assets must be
// referenced under that subpath, hence `base`.
export default defineConfig({
  base: "/dev-digest-ai-marketplace/",
  plugins: [react()],
});
