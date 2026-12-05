import { defineConfig, type HtmlTagDescriptor, type Plugin } from "vite";

// Cloudflare Web Analytics is added only when the deploy supplies CF_BEACON:
// the JSON from the data-cf-beacon attribute of the snippet Cloudflare shows.
// It belongs in the Pages project settings, never in this repository.
function webAnalytics(): Plugin {
  const settings = process.env["CF_BEACON"];
  return {
    name: "web-analytics",
    apply: "build",
    transformIndexHtml(): HtmlTagDescriptor[] {
      if (!settings) return [];
      return [
        {
          tag: "script",
          attrs: {
            defer: true,
            src: "https://static.cloudflareinsights.com/beacon.min.js",
            "data-cf-beacon": settings,
          },
          injectTo: "body",
        },
      ];
    },
  };
}

export default defineConfig({
  plugins: [webAnalytics()],
});
