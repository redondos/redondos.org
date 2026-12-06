import { defineConfig, type HtmlTagDescriptor, type Plugin } from "vite";

// The build adds Cloudflare Web Analytics only when the deploy supplies CF_BEACON:
// the JSON from the data-cf-beacon attribute of the snippet Cloudflare shows.
// It is a repository variable that the deploy workflow passes in, never a file here.
// Leave it unset while Cloudflare's automatic setup adds the script (see README.md).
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
