# redondos.org design

What the site is, how it looks and moves, and why. This file describes the
current state: a change that makes it wrong updates it in the same pull request.

## 1. Atmosphere and identity

A dark room and one line of text made of dust. The page is a business card:
who, what he does, how to reach him.

The signature is that the name is not printed but held. About twenty-seven
thousand grains of light sit in the letterforms because a spring keeps each one
there, and anything that disturbs them (the opening, a cursor, a finger) shows
it.
Everything else on the page stays still and quiet so that this one idea carries
it.

### The screen

- **Primary action:** write to the address. It is the only control and the
  only thing in the accent colour.
- **Reading order:** the name, then the tagline, then the address.
- **Required content:** the name "Angelo Olivera"; the tagline "builds things,
  breaks things, writes the post-mortem"; the address, which copies itself
  when used, with a confirmation.
- **Left out on purpose:** navigation, a footer, social icons, a portrait, a
  light theme, a hint that the name reacts to the pointer, and a separate copy
  button (the address is the copy button).

## 2. Colour

Dark only. Every colour is defined in OKLCH and written to CSS as sRGB.

| Role | CSS variable | OKLCH | sRGB | Contrast on the background |
|---|---|---|---|---|
| Background | `--bg` | 0.145 0.008 265 | `#090a0e` | |
| Text | `--ink` | 0.93 0.008 265 | `#e5e8ed` | 16.1 : 1 |
| Secondary text | `--ink-muted` | 0.74 0.012 265 | `#a7abb3` | 8.6 : 1 |
| Faint text | `--ink-faint` | 0.64 0.012 265 | `#888c94` | 5.9 : 1 |
| Accent | `--accent` | 0.88 0.06 *h* | `#f2d1ad` at *h* = 70 | 13.5 : 1 at the weakest hue |

The particles use lightness 0.81 to 0.89 and chroma 0.09 at the same hue *h*,
shifted by up to 14 degrees across the width of the name and by up to 11
degrees between neighbouring grains, so the name is never one flat colour.

**The drift.** *h* starts at 70 degrees, a warm sand, and gains half a degree a
second: one turn of the wheel in twelve minutes. Lightness and chroma never
change, so every hue it passes through is a pastel of the same weight. That is
the reason for OKLCH: in HSL the same rotation would swing in brightness. The
accent follows the particles: once a second the script writes the current
colour to `--accent`, and a CSS transition smooths the step.

Rules:

- The accent marks the address and its focus ring. Nothing decorative uses it.
- The neutrals are tinted cool (hue 265, very low chroma) so that the warm
  starting hue reads against them.
- A new colour is added to this table before it is used.

## 3. Typography

One family, [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), in
two weights. The brief asked for an OFL monospace, self-hosted. The files are
the latin subset, 21 kB each, preloaded, with `font-display: swap`. The
fallback stack is the system monospace.

| Role | Size | Weight | Line height | Tracking |
|---|---|---|---|---|
| Name | 3.6rem | 800 | 1.05 | -0.02em |
| Tagline, address | 0.9375rem | 400 | 1.6 | 0 |
| "copy" hint, "copied" status | 0.8125rem | 400 | 1.6 | 0 |

The name is 3.6rem on every screen. At that size its fourteen characters are
exactly as wide as the fifty-two characters of the tagline, so the two read as
one block. It does not grow with the window: the page is a card, and a name
that scaled up with the screen turned it into a poster. It is set in the
heaviest weight because the grains need area to stand in: thin strokes turn
into a dotted line. The tagline keeps the owner's punctuation and lower case.

## 4. Spacing and layout

Spacing uses three steps on a 4 px base: `--space-2` (8 px), `--space-3`
(12 px), `--space-6` (24 px).

Layout: card - one region centred on both axes of the viewport -> super-center (<https://github.com/changeroa/StyleGallery/blob/main/patterns/centering/super-center.md>); scroll owner: the document, which does not scroll at ordinary sizes; anti-patterns: a fixed height that clips the card under zoom, and centring by absolute position.

- The card shrinks to the width of the name and is centred as a block; inside
  it everything is left-aligned to the name's left edge.
- The blocks are 24 px apart. The bottom padding of the page is larger than the
  top by 5vh, which lifts the card slightly above the geometric centre, where
  the eye expects a single object to sit.
- Below 33rem the name stacks into two lines and the tagline into three, one
  clause a line. That is the width under which the one-line card, 29.25rem of
  text plus the page padding, no longer fits. The breakpoint is in rem, so
  enlarged text stacks earlier. A phone held sideways is wider than that and
  gets the one-line card, which fits its height.
- `main` has a minimum height, not a fixed one. If the card ever does not fit
  (heavy zoom), the page scrolls instead of clipping.

**The canvas follows the DOM.** The heading is real text with opacity 0. The
piece reads the position of each of its letters from the browser and samples
the letter shapes at exactly those places. Size, wrapping and position are
therefore decided by CSS alone, and a resize needs no layout code in the piece.
For the same reason the piece does not start until the stylesheet has been
applied: the built page loads the script first, and a piece that measured an
unstyled page would gather its grains in the wrong place.

## 5. Components

### Name

An `h1` with one `span` per word. Hidden by opacity (still read by assistive
technology and still selectable) while the canvas draws it; shown as plain text
when WebGL2 is not available or the context is lost.

### Tagline

A paragraph with one `span` per clause, so the clauses can stack on narrow
screens.

### Address

- **Structure:** a list with one item: an `a`, which the script turns into a
  button, followed by a `role="status"` span and a hint that reads "copy".
  More links become more list items.
- **How it is written:** against address harvesters, the markup holds neither
  a link target nor the address in one piece. The text carries a decoy piece,
  which the stylesheet hides, so a program that reads the markup finds an
  address under a reserved domain, where nobody receives mail. A visitor, a
  screen reader and a copy all get the real address. The script reads the
  address as it is shown. `index.html`, `src/style.css` and `src/email.ts`
  each hold a part of this: change them together. No file spells the address
  in one piece, this one included.
- **States:** default (accent, underline at 45% strength); hover (full-strength
  underline); active (text colour, no transition); focus-visible (2 px accent
  outline, offset 0.3rem). On hover and on keyboard focus the word "copy"
  stands beside the address, in the place where "copied" follows. The script
  shows it, for a mouse only: on a touch screen a tap would leave it standing.
- **Behaviour:** using the address copies it and does nothing else; the
  status then reads "copied" for 1.8 s. It does not open the mail client: a
  visitor who only wants the address should not have an application start on
  them. For the same reason it is a button and not a link: a browser shows a
  link's target on hover, and a `mailto:` there promises that application.
  If the browser cannot copy, the address is selected instead, ready to copy
  by hand. Without script the address is plain text, not a link.
- **Hit area:** a pseudo-element extends it to 187 x 44 px without changing
  the text or the focus ring.

## 6. Motion and interaction

| Moment | What happens | Timing |
|---|---|---|
| Before the font arrives | A faint cloud of grains, densest over the name's position, drifts along the flow field | until the font loads, 2.5 s at most |
| Opening | Grains are released left to right, line by line, and are pulled into the letters along the field | the name is whole about 2.5 s after the font loads |
| Text | The tagline and the address are in place when the opening starts. They do not animate in | with the first frame of the opening |
| At rest | Each grain shimmers within about a pixel of its place; 4% of the grains never settle and drift around the name as dust | continuous |
| Pointer or finger | Grains near a moving pointer are pushed aside and dragged along, in proportion to its speed; they wander on the field and drift home | whole again in about 3 s |
| Click or tap | One radial shove where it lands. Pressing the address does not shove | same |
| Hue | See Colour | 12 minutes a turn |

- Only the piece moves on its own. Text and links never animate in: the
  address is the one thing a visitor can use, and an entrance would keep it
  from them. A new motion has to tell the visitor something. That the page
  looked plain without it is not a reason.
- A still pointer does nothing. The force follows speed, so the name always
  heals, even under the cursor.
- Motion stays near the centre. The cloud and the dust are confined to the
  area around the name and are dimmer than it.
- A moving grain spreads its light along its path. Without that, the opening
  becomes a white flash that fills the screen.
- **Reduced motion:** when the system asks for it, the piece is calm: no
  opening and no reaction to the pointer. The name is whole from its first
  frame and only shimmers in place, with the dust drifting slowly around it,
  and all text is visible at once. Nothing on the page travels or jumps.
  `?motion` gives the full animation anyway; `?still` shows one settled frame.
- **Hidden tab:** the loop stops and resumes with the tab.

## 7. Depth and surface

Flat. No borders, shadows or radii, apart from the 2 px radius of the focus
ring. The only depth is in the canvas: the background is up to 35% lighter
behind the name and falls off around it.

## 8. Accessibility and accepted debt

| Check | Result |
|---|---|
| Contrast (1.4.3, 1.4.11) | Pass. See the table in Colour; the focus ring uses the accent. |
| Focus visible (2.4.7, 2.4.11) | Pass. One control, a 2 px ring, nothing can cover it. |
| Target size (2.5.8) | Pass. The address has a 187 x 44 px hit area. |
| Keyboard (2.1.1, 2.1.2) | Pass. Tab reaches the address, Enter or Space uses it, nothing traps focus. |
| Reflow and text spacing (1.4.10, 1.4.12) | Pass. No sideways scroll at 320 px, with or without the spacing overrides, and nothing clips with them. Between 33rem and 40rem wide, the one-line card widened by those overrides scrolls sideways. |
| Dragging, authentication, help, entry | Not applicable. |
| Name and role | The name is an `h1`, the canvas is `aria-hidden`, the address is a button described as "copy", the copy confirmation is a `status`. |
| Motion | Under reduced motion only the in-place shimmer and the slow dust remain; nothing flashes. |

Accepted debt:

| Item | Why accepted | Exit |
|---|---|---|
| A client that applies no stylesheet shows the decoy address | The decoy sits under a reserved domain, so a message sent there reaches nobody and comes back to its sender. Text browsers are rare among the visitors | Drop the decoy if the address ever moves behind a form |
| Not run in Firefox or on a real phone | Run in WebKit with a GPU (desktop and phone-sized viewports) and in Chromium with software rendering, which checks correctness but not speed. The piece uses core WebGL2 (transform feedback, instancing) and no extension it cannot do without | Check the deploy preview in Firefox and on a phone |

## 9. How the piece works

- **State on the GPU.** Position and velocity of every grain live in two
  buffers that swap roles each frame; a vertex shader run as transform
  feedback writes the next state. No float textures and no required
  extensions.
- **Forces.** A curl-noise flow field (divergence free, so it stirs without
  piling grains up), a spring to each grain's home that stops growing with
  distance (far grains drift back instead of snapping), the pointer, and
  damping. Lengths are measured in units of the name's font size, so a phone
  and a wide screen behave alike.
- **Homes.** The name is drawn off-screen at a resolution where it covers about
  one cell per grain. Every cell gets one grain, so the letters fill evenly
  instead of clumping, and the cells are shuffled, so any smaller number of
  grains is still an even sample.
- **Light.** Grains add light to an off-screen texture that fades every frame,
  which turns motion into trails. The light per grain is computed from the
  grain count and the area of the letters, so the name is equally bright on
  every screen.
- **Count.** Set by the letters, not by the window: enough grains to cover the
  area of the letters 1.65 times over, between 10,000 and 50,000. A grain is
  1 px across and is never drawn smaller than 1.5 device pixels. That makes
  about 27,000 grains on a high-density screen and about 13,000 larger ones on
  a low-density screen, where the same count would fill the letters solid. A
  governor lowers the count, then the pixel scale, if frames stay slow, and
  undoes a step that did not help: a frame rate capped by the system is not a
  reason to degrade. If frames take longer than 100 ms (software rendering,
  for one), it gives up and shows the settled frame instead.
- **Failure.** Without WebGL2, or when the context is lost, the name is shown
  as text. If the script never runs, the inline script in `index.html` gives up
  after 5 s and shows everything.

## 10. Growing the page

- A second page lives at `/work/`: see section 11. It is a separate page,
  not a section of this one, so the home page stays one screen.
- More links: add items to `ul.links`.
- New content is plain text: no icons, cards, badges or labels above headings.
- More sections: add them after `.card` inside `main`. The canvas is fixed to
  the viewport today; once the page scrolls, make it `position: absolute`
  inside the first section. Homes are measured relative to the canvas, so
  nothing else changes.

## 11. The work page (`/work/`)

A plain page for recruiters and hiring managers, reached from the résumé.
The home page does not link to it, and it carries `noindex` in a meta tag and
in an `X-Robots-Tag` header (`public/_headers`). A `robots.txt` rule would
hide that `noindex` from crawlers, so there is none. The page is still public:
anyone with the link can read it.

- **No particle piece.** Only the home page moves.
- **Type:** the name (2.25rem) and the project titles (1.125rem) in JetBrains
  Mono 800; the line under each title (years, then the main tools) in the
  small mono size, faint; the text about each project in the system sans
  (1.0625rem, line height 1.65), because paragraphs read faster in it.
- **Layout:** one column, at most 42rem wide, centred; projects 60 px apart.
- **Each project:** title, years and tools, a few sentences in the first
  person, and a link to the code where it is public. Text only: no images,
  icons, cards or badges.
- **Links:** GitHub, LinkedIn and the address, in that order. The address
  is written and wired as in section 5, and comes last so that the space its
  "copy" and "copied" notes need does not open a gap between links.
- **Drafts:** text not written yet is marked `class="draft"` and shows faint
  and italic. A CI build fails while any is left (`vite.config.ts`), so a
  draft cannot be deployed.
