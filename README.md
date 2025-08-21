Isotherm Generator
=============

Interactive isotherm (contour) generator for the United States.

A small Vite + D3 app that generates isotherm contours over a rectangular US map frame, supports draggable "influencer" points (local highs/lows), SVG and PNG export, and optional Black & White mode.

Quick features
- Interactive contour map of the continental US drawn with D3 and topojson
- Add / drag / remove local extrema (influencers) and tune their amplitude/shape/rotation
- Export to SVG and PNG. Exports are hard-cropped to the map frame for reliable editing
- Configurable isotherm step, label spacing, noise, and minimum temperature

Local development
-----------------
Prerequisites: Node 16+ and npm.

1. Install dependencies

```bash
npm ci
```

2. Start dev server

```bash
npm run dev
```

Open http://localhost:5173 (Vite default) and interact.

Build (produce production assets)

```bash
npm run build
```

The production build output will be in `dist/`.

Export notes
------------
- Use the "Download SVG" button to save a vector version. The SVG produced is hard-cropped to the map frame so it should be editor-friendly.
- Use the "Download PNG" button for raster images. The PNG exporter rasterizes the prepared SVG at 2× resolution by default.
- If you plan to open the SVG in Illustrator and want a very high-resolution PNG, increase the scale variable in the exporter or let me add a UI control for DPI.

Publishing to GitHub Pages (automated)
-------------------------------------
This repository includes a GitHub Actions workflow that builds the site on push to `main` and publishes the `dist/` output to the `gh-pages` branch. To publish automatically:

1. Push your repository to GitHub (example):

```bash
git add .
git commit -m "Initial commit"
git remote add origin git@github.com:<your-username>/us-isotherms.git
git push -u origin main
```

2. (Optional) Make the repository public via the GitHub website (Settings → General → Repository visibility → Change to public), or using the GitHub CLI:

```bash
# if you have GitHub CLI installed
gh repo edit <your-username>/us-isotherms --visibility public
```

3. After the push, the workflow will run and deploy the built site to the `gh-pages` branch. In a few minutes your site will be available at:

```
https://<your-username>.github.io/us-isotherms/
```

Notes about base path: the workflow builds the site with the correct base path for the repository automatically, so you don't need extra Vite config.

Manual GitHub Pages setup (alternative)
--------------------------------------
If you prefer not to use Actions, you can build locally (`npm run build`) and push the `dist/` contents to the `gh-pages` branch yourself. Then set GitHub Pages source to the `gh-pages` branch in the repository Settings → Pages.

Support / Next steps
--------------------
If you want, I can:
- Add a UI control to set export DPI (PNG scale)
- Add a small README badge with the published site URL after you publish
- Commit and push the workflow for you, or walk through making the repo public and verifying deployment

License
-------
MIT (or pick your preferred license).
US Isotherms
=============

Interactive isotherm (contour) generator for the United States.

A small Vite + D3 app that generates isotherm contours over a rectangular US map frame, supports draggable "influencer" points (local highs/lows), SVG and PNG export, and optional Black & White mode.

Quick features
- Interactive contour map of the continental US drawn with D3 and topojson
- Add / drag / remove local extrema (influencers) and tune their amplitude/shape/rotation
- Export to SVG and PNG. Exports are hard-cropped to the map frame for reliable editing
- Configurable isotherm step, label spacing, noise, and minimum temperature

Local development
-----------------
Prerequisites: Node 16+ and npm.

1. Install dependencies

```bash
npm ci
```

2. Start dev server

```bash
npm run dev
```

Open http://localhost:5173 (Vite default) and interact.

Build (produce production assets)

```bash
npm run build
```

The production build output will be in `dist/`.

Export notes
------------
- Use the "Download SVG" button to save a vector version. The SVG produced is hard-cropped to the map frame so it should be editor-friendly.
- Use the "Download PNG" button for raster images. The PNG exporter rasterizes the prepared SVG at 2× resolution by default.
- If you plan to open the SVG in Illustrator and want a very high-resolution PNG, increase the scale variable in the exporter or let me add a UI control for DPI.

Publishing to GitHub Pages (automated)
-------------------------------------
This repository includes a GitHub Actions workflow that builds the site on push to `main` and publishes the `dist/` output to the `gh-pages` branch. To publish automatically:

1. Push your repository to GitHub (example):

```bash
git add .
git commit -m "Initial commit"
git remote add origin git@github.com:<your-username>/us-isotherms.git
git push -u origin main
```

2. (Optional) Make the repository public via the GitHub website (Settings → General → Repository visibility → Change to public), or using the GitHub CLI:

```bash
# if you have GitHub CLI installed
gh repo edit <your-username>/us-isotherms --visibility public
```

3. After the push, the workflow will run and deploy the built site to the `gh-pages` branch. In a few minutes your site will be available at:

```
https://<your-username>.github.io/us-isotherms/
```

Notes about base path: the workflow builds the site with the correct base path for the repository automatically, so you don't need extra Vite config.

Manual GitHub Pages setup (alternative)
--------------------------------------
If you prefer not to use Actions, you can build locally (`npm run build`) and push the `dist/` contents to the `gh-pages` branch yourself. Then set GitHub Pages source to the `gh-pages` branch in the repository Settings → Pages.

Support / Next steps
--------------------
If you want, I can:
- Add a UI control to set export DPI (PNG scale)
- Add a small README badge with the published site URL after you publish
- Commit and push the workflow for you, or walk through making the repo public and verifying deployment

License
-------
MIT (or pick your preferred license).
