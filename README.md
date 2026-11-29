# Isotherm Generator

Interactive isotherm (contour) generator for the contiguous United States, built for generating weather-map examples for a multivariable calculus course (in-class, on exams, and for homework).

This is a small Vite + D3 app. It draws temperature contours over a rectangular US map frame, and lets you add "points of extreme temperature" (local highs/lows) that reshape the contours around them.

Live demo
---------
The site is published at:

https://divisbyzero.github.io/isothermgenerator/

Quick features
--------------
- Interactive contour map of the contiguous 48 states + DC, drawn with D3 and topojson
- **Points of extreme temperature**: click the map to add a local high/low, drag to move it, and tune its amplitude, σₓ, σᵧ, and rotation in a popover editor (docked in the sidebar footprint so it never covers the map). Delete a single point from its popover (or press Delete/Backspace while it's selected), or use "New Map" to clear everything and start fresh
- **Cities**: add any of ~100 US cities (the largest cities overall, the largest city in every contiguous state, every state capital, plus a few specifically added ones) via a searchable picker; city dots are placed using the same real map projection as the state boundaries, so they line up accurately. City name labels avoid overlapping each other, the isotherm numbers, and the map's edge — a label is simply omitted rather than drawn overlapping
- **Map Settings** (gear icon): temperature label spacing, x/y axis indicator, compass rose, and a Black & White mode for printing
- **File menu** (folder icon): Save/Load the entire map (sliders, noise seed, points, selected cities) as a JSON file so you can reopen and keep editing it later, plus Download SVG and Download PNG. In Chromium-based browsers (Chrome, Edge) these open a native "Save As" dialog so you can pick the folder and filename; other browsers fall back to a normal browser download. The Settings and File menus close on Escape or a click outside them
- Configurable isotherm step, minimum temperature, north-south temperature range, and noise (with a "Randomize Noise" button for quick variation)
- Exports are hard-cropped to the map frame for reliable editing, and never include the points/ellipses used to build the map

Local development
-----------------
Prerequisites: Node 20.19+ or 22.12+ (required by Vite 7) and npm.

1. Install dependencies

```bash
npm ci
```

2. Start dev server

```bash
npm run dev
```

Open http://localhost:5173/isothermgenerator/ and interact.

> Use `npm run dev` for local development, not a static file server (e.g. VS Code's "Go Live" / Live Server). This app's JavaScript uses module imports that only resolve through Vite's bundler — opening it with a plain static server will load the page shell but leave the map area blank.

Build (produce production assets)

```bash
npm run build
```

The production build output will be in `dist/`. To check it locally, run `npm run preview` and open http://localhost:4173/isothermgenerator/.

Tests

```bash
npm test
```

This runs the unit tests in `tests/` with [Vitest](https://vitest.dev/) (requires Node 22.12+). They cover the pure logic (temperature field, noise, label collision layout, contour path measurement, city data); the deploy workflow runs them before every build.

Lint

```bash
npm run lint
```

This checks the code with [ESLint](https://eslint.org/) using its recommended rules (configured in `eslint.config.js`); the deploy workflow also runs it.

Export notes
------------
- Use "Download SVG" for a vector version. The SVG produced is hard-cropped to the map frame so it should be editor-friendly.
- Use "Download PNG" for a raster image. The PNG exporter rasterizes the prepared SVG at 2× resolution by default; for a higher-resolution PNG, change the `scale` argument passed to `downloadImage` in `src/main.js` (its default is defined in `src/exporter.js`).
- "Save map…" writes a JSON file with everything needed to reopen and keep editing the same map later ("Load map…" reads it back in).
- Both save and download actions try to open your browser's native file-save dialog first (Chromium-based browsers); if that API isn't available, the file downloads normally instead.

Publishing to GitHub Pages (automated)
-------------------------------------
The workflow in `.github/workflows/deploy.yml` runs on every push to `main`. It installs dependencies with `npm ci` on Node 22, builds the site, and publishes the `dist/` output to the `gh-pages` branch, which GitHub Pages serves at https://divisbyzero.github.io/isothermgenerator/.

One-time setup (already done for this repository): in Settings → Pages, set the source to "Deploy from a branch", branch `gh-pages`, folder `/ (root)`.

About the base path: GitHub Pages serves the site under `/<repository-name>/`. `vite.config.js` sets `base: '/isothermgenerator/'`, which is what `npm run dev`, `npm run build`, and `npm run preview` use locally. The workflow overrides it with `--base "/<repository-name>/"`, so the deployed site keeps working even if the repository is renamed.

Manual deploy (alternative)
---------------------------
If you prefer not to use Actions, run `npm run deploy`. It builds the site and pushes `dist/` to the `gh-pages` branch using the `gh-pages` package. GitHub Pages must be set up as described above.

License
-------
MIT. See [LICENSE](LICENSE).
