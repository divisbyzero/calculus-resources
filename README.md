# Contour Map Generator

Interactive contour map (level curve) generator, built for making examples for a multivariable calculus course (in class, on exams, and for homework). It was originally called Isotherm Generator.

This is a static website built with [D3](https://d3js.org/): plain HTML, CSS, and JavaScript modules, with no build step. The landing page (`index.html`) shows an example of each map type; clicking one opens the generator (`map.html?type=<type>`). The **Map type** selector at the top of the generator's sidebar switches between them:

- **Temperature**: temperature contours (isotherms) over a US map, with "points of extreme temperature" (local highs/lows) that reshape the contours around them.
- **Topographic**: elevation contours on a plain rectangle, like a topographic map, built from a tilted base surface plus hills and depressions you place.

- **Depth**: depth contours (bathymetry) of a lake or a stretch of coast. The map's value is the water depth, so the shoreline (lake shores, coastlines, and the edges of islands) is the depth-0 contour.

Switching map type starts a fresh map in that mode; each mode keeps its own slider settings.

Live demo
---------
The site is published at:

https://divisbyzero.github.io/contour-map-generator/

Quick features
--------------
- Interactive contour map of the contiguous 48 states + DC, drawn with D3 and topojson
- **Points of extreme temperature**: click the map to add a local high/low, drag to move it, and tune its amplitude, σₓ, σᵧ, and rotation in a popover editor (docked in the sidebar footprint so it never covers the map). Delete a single point from its popover (or press Delete/Backspace while it's selected), or use "New Map" to clear everything and start fresh
- **Cities**: add any of ~100 US cities (the largest cities overall, the largest city in every contiguous state, every state capital, plus a few specifically added ones) via a searchable picker; city dots are placed using the same real map projection as the state boundaries, so they line up accurately. City name labels avoid overlapping each other, the isotherm numbers, and the map's edge — a label is simply omitted rather than drawn overlapping
- **Map Settings** (gear icon): temperature label spacing, x/y axis indicator, compass rose, and a Black & White mode for printing
- **File menu** (folder icon): Save/Load the entire map (map type, sliders, noise seed, points, selected cities) as a JSON file so you can reopen and keep editing it later, plus Download SVG and Download PNG. In Chromium-based browsers (Chrome, Edge) these open a native "Save As" dialog so you can pick the folder and filename; other browsers fall back to a normal browser download. The Settings and File menus close on Escape or a click outside them
- Configurable isotherm step, minimum temperature, north-south temperature range, and noise (with a "Randomize Noise" button for quick variation)
- **Topographic maps**:
  - Terrain style: *Hills and valleys* (rounded, gentle), *Ridges and valleys* (long parallel ridges in a random direction), or *Mesas and buttes* (flat-topped tablelands with cliff edges above a plain, with isolated buttes). Use the Jaggedness slider for sharp, mountainous crests (for mesas, it makes the edges more ragged and breaks off more buttes)
  - Terrain: base elevation (the height at the center of the map), north-south and east-west rise (combine them for any tilt direction; negative values fall instead of rise), relief (how tall the terrain is), feature size (how far apart its hills and valleys are, shown in map units), and jaggedness (how sharp its crests and peaks are; 0% leaves the style as is), with a "Randomize Terrain" button
  - Cliff, canyon, mountain pass, and volcano: "Add a cliff" draws one long cliff zig-zagging across the map (set its height; with water at a level between its two sides it becomes a sea cliff), and "Add a canyon" cuts a winding canyon with stepped walls (set its depth, and its width, which also swells and narrows along its length); its floor always runs downhill, so with rivers on a river follows it. Ticking either box again (or Randomize Terrain) gives it a new course. "Add a volcano" raises a volcano in the middle of the map (set its height and crater width; a crater width of 0 gives a pointed peak, and with water on the crater holds a lake); ticking it again reshapes its rim and flanks. "Add a mountain pass" raises two peaks on a short ridge with a saddle between them, in a random direction near the middle of the map (beside the volcano, if there is one); set the peak height and the pass depth (how far the saddle is below the peaks). Ticking it again turns it a new way
  - Hills and depressions: click to add a hill; give it a negative height to make a depression. Stretch and rotate one (σₓ, σᵧ, θ) to make a ridge or a ravine
  - Contours (in Settings → Contour lines): choose the contour interval (10 ft by default) and how often a darker, labeled *index contour* appears (every 5th line by default); optionally print a "CONTOUR INTERVAL … FEET/METERS" note along the bottom
  - Feet or meters: this only changes the unit names; the numbers stay the same
  - Water: check "Add water" and set a water level (0 for sea level, or a lake's surface height). Everything below it is shaded blue with a shoreline at the water level; contours below the water stay visible in blue and keep their elevation labels. In Black & White mode the water is left white and underwater contours are dashed. The sidebar shows the map's elevation range to help pick a level
  - Lakes: whenever water is on, each hollow above the water level that is at least one contour interval deep fills up to its spill point (the lowest gap in its rim) and becomes a lake, with its own shoreline and blue, labeled contours under its surface. Hollows that drain off the map edge or into the main water don't fill
  - Under the water: *Contour lines* (the default) shows the contours below the water surface, in blue, with their labels; *Shaded by depth* leaves them (and the peak/pit markers under the water) out and shades the water instead, from pale blue in the shallows to darker blue at the deepest point, for the main water and lakes alike (in Black & White mode the water is left plain)
  - Rivers (with water on): "Show rivers" draws rivers wherever enough water collects on its way downhill, through lakes and out of their spill points, to the main water or off the map edge, getting wider downstream. "River amount" goes from a few large rivers to many small streams. Shallow hollows that a river flows through fill into small ponds. In Black & White mode rivers are dash-dot so they can't be mistaken for contours
  - While you drag a slider or a point, topographic maps redraw at half resolution so dragging stays smooth, then in full detail when you let go
  - Peaks and pits (separate checkboxes in Settings): local maxima are marked ▲ and local minima ▽, each with its elevation. Only summits that rise (or pits that sink) at least one contour interval from their surroundings are marked, i.e. those with closed contours of their own. Turn this off when students should find the maxima and minima themselves
  - Map scale (in Settings → Map scale): set the map's real-world width (10 miles by default) (miles, kilometers, feet, or meters) and optionally show a scale bar with round numbers at the bottom center; the sidebar shows the implied map size (e.g. "Map is 10 × 6.49 mi"). Switching feet/meters switches miles/kilometers to match. Contour labels stay clear of the scale bar, note, compass, and axes
  - Color style (in Settings → Display): *Elevation tint* (green lowlands to brown and pale summits; the default) or *Classic* (brown lines on pale paper); Black & White mode works too
- **Depth maps**:
  - Water body: a *Lake* (the shoreline closes up inside the map) or a *Coast* (choose which side the land is on; the water deepens offshore). Depth sets how deep the lake or sea floor gets, and Bottom relief how bumpy the bottom is (and how much the shoreline wanders); the sidebar shows the deepest point on the map
  - The bottom shares the topographic terrain controls: terrain style, feature size, jaggedness, and three landforms, measured on the bottom: a *drop-off* (the cliff) and a *channel* (the canyon), with their own sliders sized for water (2–200 ft), and a *volcano* (an underwater volcano, or a volcanic island if it's tall enough)
  - Click in the water to add a deep spot; give it a negative depth to make a shoal, or an island if it rises past the surface
  - Every few depth contours are drawn darker and labeled with their depth (set how often in Settings). Only the main body of water is shown: separate puddles on land are left out
  - On land: *Contour lines* draws height contours in brown on plain land, with the darker ones labeled with their height above the water; *Shaded by height* tints the land from green lowlands to brown hills instead, with no lines (in Black & White mode the land is plain light gray)
  - Settings: contour interval, feet or meters, a "DEPTHS IN FEET · CONTOUR INTERVAL 10 FEET" note, map scale, and marks for the deepest spots (▽) and shoals (▲) with their depths. In Black & White mode the land is light gray
- Exports are hard-cropped to the map frame for reliable editing, and never include the points/ellipses used to build the map

Local development
-----------------
The site is static: edit the files and reload the page. It does need to be opened through a web server, since browsers won't run JavaScript modules from a page opened as a file (`file://`). Any static server works, for example VS Code's Live Server extension, `python3 -m http.server --bind 127.0.0.1` in the repository folder, or the one included here:

```bash
npm ci      # once: installs the local server's and the tests' tools
npm start   # then open http://127.0.0.1:8000/
```

`npm start` listens on 127.0.0.1 only (this computer), and tells the browser not to cache files, so a reload always shows your latest edits. Use `npm start -- 8080` for another port.

How the files fit together:
- `index.html` (the landing page), `map.html` (the generator), `style.css`, and the app's modules in `src/`
- `vendor/`: the two libraries the app uses, D3 and topojson-client, each as one browser-ready module. `map.html`'s import map tells the browser where they are, so the code imports them by name (`import * as d3 from "d3"`), the same way the tests do
- `data/`: the US state and world country outlines for the temperature map (from the us-atlas and world-atlas packages)
- `images/examples/`: the landing page's example maps

Every link and path in the site is relative, so it works from any folder of any website.

Node 22.12+ and npm are only needed for the tools below: the local server, tests, lint, updating `vendor/` and `data/`, and making the landing page examples.

Tests

```bash
npm test
```

This runs the unit tests in `tests/` with [Vitest](https://vitest.dev/). They cover the pure logic (temperature field, terrain and depth fields, noise, lakes and rivers, label collision layout, contour styles, saved maps, city data); the deploy workflow runs them before every deploy.

Lint

```bash
npm run lint
```

This checks the code with [ESLint](https://eslint.org/) using its recommended rules (configured in `eslint.config.js`); the deploy workflow also runs it.

Updating D3, topojson-client, or the map outlines

`vendor/` and `data/` are copied from npm packages (versions listed in `vendor/README.md`). To update them, change the versions in `package.json`, then run

```bash
npm install
npm run vendor
```

and commit the changed files. The tests use the packages in `node_modules`, so `npm run vendor` keeps the browser on the same versions; the pull request check fails if they differ.

Landing page examples
---------------------
The example images on the landing page (`images/examples/<type>.webp`) are screenshots of real maps, made from the saved maps in `scripts/examples/<type>.json`. To remake them (for example after changing how maps are drawn), run

```bash
npm run examples                 # all of them
npm run examples -- topographic  # just one
```

This needs Node 22+ and Google Chrome (set `CHROME_PATH` if Chrome isn't in the usual place). It starts a temporary local web server and headless Chrome, both on 127.0.0.1 only, loads each saved map into the generator, and saves a screenshot of the map. To change an example, edit its JSON file, or make the map in the generator, use "Save map…", and save over the file.

Adding a map type: add it to `PLOT_TYPES` in `src/plotTypes.js` and to the **Map type** selector in `map.html`, save an example map as `scripts/examples/<type>.json`, run `npm run examples -- <type>`, and add a card for it to `index.html`.

Export notes
------------
- Use "Download SVG" for a vector version. The SVG produced is hard-cropped to the map frame so it should be editor-friendly.
- Use "Download PNG" for a raster image. The PNG exporter rasterizes the prepared SVG at 2× resolution by default; for a higher-resolution PNG, change the `scale` argument passed to `downloadImage` in `src/main.js` (its default is defined in `src/exporter.js`).
- "Save map…" writes a JSON file with everything needed to reopen and keep editing the same map later ("Load map…" reads it back in).
- Both save and download actions try to open your browser's native file-save dialog first (Chromium-based browsers); if that API isn't available, the file downloads normally instead.

Publishing to GitHub Pages (automated)
-------------------------------------
The workflow in `.github/workflows/deploy.yml` runs on every push to `main`. It runs lint and the tests, then copies the site's files (`index.html`, `map.html`, `style.css`, `src/`, `vendor/`, `data/`, `images/`) as they are to the `gh-pages` branch, which GitHub Pages serves at https://divisbyzero.github.io/contour-map-generator/. Nothing is built, so the published files are exactly the ones in the repository. A new top-level file or folder that the site uses must be added to the workflow's list. It can also be run by hand from the Actions tab ("Run workflow").

One-time setup (already done for this repository): in Settings → Pages, set the source to "Deploy from a branch", branch `gh-pages`, folder `/ (root)`.

After an update, a browser that visited recently may show the old version for a few minutes (GitHub Pages lets browsers cache files for up to 10 minutes); a hard reload (Shift+Reload) shows the new one.

License
-------
MIT. See [LICENSE](LICENSE).
