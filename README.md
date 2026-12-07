# redondos.org

Source for <https://redondos.org>, the personal site of Angelo Olivera.

One screen: a name, a tagline, an email address. The name is drawn by tens of
thousands of particles simulated on the GPU. They drift through a noise field,
settle into the letterforms, scatter under a cursor or a finger, and drift
back. The colour moves slowly round the hue wheel, one turn every twelve
minutes.

There is no framework and no animation library. The piece is hand-written
WebGL2, about 11 kB of JavaScript after gzip.

## Commands

[Bun](https://bun.sh) is the package manager and script runner.

| Command | What it does |
|---|---|
| `bun install` | Installs the build dependencies (Vite, TypeScript, the Bun type definitions) and Wrangler, which the deploy uses. |
| `bun run dev` | Dev server with reload. |
| `bun run build` | Type-checks, then builds the static site into `dist/`. |
| `bun run preview` | Serves `dist/` locally. |
| `bun run typecheck` | Type-checks the site and the scripts. |
| `bun run og` | Rebuilds, then re-renders `public/og.png` (1200x630), a close-up of the settled frame. |
| `bun run icons` | Rebuilds, then regenerates `public/favicon.ico` and `public/apple-touch-icon.png` from `public/icon.svg`. |
| `bun run shots` | Rebuilds, then saves pull-request screenshots (desktop and phone, settled and mid-scatter) into `screenshots/`, which git ignores. |

The last three drive a headless browser through `Bun.WebView` and need Bun
1.3.14 or newer. On macOS that is the system WebKit, with nothing to install;
elsewhere it needs Chrome or Chromium.

`public/og.png` and the two raster icons are committed, so a deploy never needs
a browser. Run `bun run og` again whenever the settled frame changes.

## URL switches

- `?still` shows the settled frame without animation.
- Visitors whose system asks for reduced motion get a calm piece: no opening,
  no reaction to the pointer, only the shimmer of the finished name.
- `?motion` plays the full animation even when the system asks for reduced
  motion.

## Layout of the code

| Path | Role |
|---|---|
| `index.html` | The home page. Name, tagline and address are real text; the canvas only decorates. |
| `work/index.html` | `/work/`, a plain page about my work for people reading my résumé. Not linked from the home page, and kept out of search engines. |
| `src/base.css` | What both pages share: the typeface, the colours and sizes, and the address. |
| `src/style.css` | Home page layout. |
| `src/work.css`, `src/work.ts` | Layout of `/work/`; its script only wires up the address. |
| `src/main.ts` | Starts the piece once the page is styled, and falls back to plain text when WebGL2 is missing. |
| `src/email.ts` | Reads the address out of the markup, which hides it from harvesters, and makes it copy itself when used, instead of opening the mail client. |
| `src/piece/` | The particle piece: simulation, drawing, letter sampling, pointer, frame-rate governor. |
| `src/piece/shaders/` | GLSL. `step.vert.glsl` is the simulation; the others draw. |
| `src/fonts/` | JetBrains Mono, latin subset, with its license. |
| `scripts/capture.ts` | The OG image, icon and screenshot commands. |
| `vite.config.ts` | Builds both pages, and fails a CI build while `/work/` still has text marked `class="draft"`. |
| `public/_headers` | Sends `X-Robots-Tag: noindex` for `/work`. |

[DESIGN.md](DESIGN.md) records the design decisions and the reasons for them.

## Deploy

A merge to `main` is a deploy. The workflow in `.github/workflows/deploy.yml`
builds the site and uploads `dist/` to Cloudflare Workers as static files.
`wrangler.jsonc` names the Worker and the domain it answers on, and the deploy
creates the DNS record and the certificate for that domain. Pull requests run
the same build and a dry run of the deploy, and publish nothing.

`www.redondos.org` is a second Worker, configured in `www/`. It has no pages
and no script, only the rule that redirects every request to the same path on
`redondos.org`. The workflow deploys it after the site.

The workflow needs two repository secrets, `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID`. The token needs edit access to the two Workers and to
Workers Routes on the zone. It does not need the right to create Workers: both
were created once by running `wrangler deploy` on a machine signed in with
`wrangler login`, and that is how to restore one that has been deleted.

Two things live in the Cloudflare zone and not in this repository. The Always
Use HTTPS setting sends plain HTTP requests to HTTPS. Web Analytics, which
sets no cookies, runs through Cloudflare's automatic setup: Cloudflare adds
its script to the page as it serves it, for requests whose `Accept` header
asks for HTML. The build does not contain the script, and a plain `curl` does
not show it. This prints 1:

```bash
curl -s -H 'Accept: text/html' https://redondos.org/ | grep -c cloudflareinsights
```

## Credits

- Typeface: [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), SIL
  Open Font License 1.1 (`src/fonts/OFL.txt`). The files are the latin subset
  distributed by [Fontsource](https://fontsource.org).
- Flow fields as a drawing medium: Tyler Hobbs,
  [Flow Fields](https://www.tylerxhobbs.com/words/flow-fields).
- Light built up from many faint grains: Anders Hoff's
  [inconvergent](https://inconvergent.net), "Grains of Sand" in particular.
- Zach Lieberman's daily sketches, the standing argument for writing this kind
  of thing by hand.
- Curl noise: Bridson, Hourihan and Nordenstam, "Curl-Noise for Procedural
  Fluid Flow" (2007).
- OKLab and OKLCH: Björn Ottosson,
  [A perceptual color space for image processing](https://bottosson.github.io/posts/oklab/).
- PCG hash for the noise lattice: Jarzynski and Olano, "Hash Functions for GPU
  Rendering" (2020).
- Dither: Jorge Jimenez's interleaved gradient noise.

Contribution rules are in [AGENTS.md](AGENTS.md).
