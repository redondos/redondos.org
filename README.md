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
| `bun install` | Installs the build dependencies: Vite, TypeScript and the Bun type definitions. |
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

- `?still` shows the settled frame without animation. Visitors whose system
  asks for reduced motion get this by default.
- `?motion` plays the animation even when the system asks for reduced motion.

## Layout of the code

| Path | Role |
|---|---|
| `index.html` | The whole page. Name, tagline and address are real text; the canvas only decorates. |
| `src/style.css` | Layout, type, colour, and the reveal that follows the particles. |
| `src/main.ts` | Starts the piece once the page is styled, and falls back to plain text when WebGL2 is missing. |
| `src/email.ts` | Makes the address copy itself when used, instead of opening the mail client, and says so. |
| `src/piece/` | The particle piece: simulation, drawing, letter sampling, pointer, frame-rate governor. |
| `src/piece/shaders/` | GLSL. `step.vert.glsl` is the simulation; the others draw. |
| `src/fonts/` | JetBrains Mono, latin subset, with its license. |
| `scripts/capture.ts` | The OG image, icon and screenshot commands. |

[DESIGN.md](DESIGN.md) records the design decisions and the reasons for them.

## Deploy

Cloudflare Pages builds `main`: build command `bun run build`, output directory
`dist`. A merge to `main` is a deploy.

Analytics is Cloudflare Web Analytics, which sets no cookies. Use one of these
two routes and never both, or page views are counted twice:

- Enable Web Analytics on the Pages project (Metrics tab). Cloudflare then adds
  its snippet to the pages on the next deploy. Nothing in this repository
  changes.
- Or set the build variable `CF_BEACON` to the JSON found in the
  `data-cf-beacon` attribute of the snippet Cloudflare shows. The build then
  embeds the snippet itself. The value belongs in the Pages project settings,
  not in this repository.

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
