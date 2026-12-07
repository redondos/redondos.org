import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

// Text the owner has not written yet is marked class="draft". It may be built
// locally for a look, never in CI, so it cannot reach main and the deploy.
const noDraftsInCi: Plugin = {
  name: "no-drafts-in-ci",
  apply: "build",
  transformIndexHtml(html, context) {
    if (process.env["CI"] && html.includes('class="draft"')) {
      throw new Error(`${context.filename} still has draft text (class="draft")`);
    }
    return html;
  },
};

export default defineConfig({
  plugins: [noDraftsInCi],
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, "index.html"),
        work: resolve(import.meta.dirname, "work/index.html"),
      },
    },
  },
});
