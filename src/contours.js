// contours.js
import * as d3 from "d3";
import { createLabelLayout, estimateTextWidth, rotatedLabelBox } from "./labelLayout.js";
import { TEMPERATURE_CONTOUR_STYLE } from "./contourStyles.js";

// Build a custom planar transform so contours (grid coords) map to screen px
function geoPlanarTransform(xScale, yScale) {
    return d3.geoTransform({
        point(x, y) { this.stream.point(xScale(x), yScale(y)); }
    });
}

// Point-at-length lookup for a path made only of straight segments (M/L/Z
// commands, which is all d3.geoPath emits for contour polygons). Label placement
// samples thousands of points per redraw; doing that arithmetic here is far
// faster than calling the browser's SVG getPointAtLength() for each one, which
// dominated redraw time. Returns null for any other path syntax, so the caller
// can fall back to the browser's measurement.
export function polylinePointAtLength(d) {
    const segs = []; // [x0, y0, x1, y1, lengthAtStart, segmentLength]
    let startX = 0, startY = 0, x = 0, y = 0, total = 0;
    const lineTo = (nx, ny) => {
        const len = Math.hypot(nx - x, ny - y);
        segs.push([x, y, nx, ny, total, len]);
        total += len; x = nx; y = ny;
    };
    // Command letters; 'e'/'E' is excluded since it only appears in numbers (exponents)
    for (const cmd of d.match(/[A-DF-Za-df-z][^A-DF-Za-df-z]*/g) || []) {
        const op = cmd[0];
        const nums = cmd.slice(1).trim().split(/[\s,]+/).filter(Boolean).map(Number);
        if (nums.length % 2 !== 0 || nums.some(n => !Number.isFinite(n))) return null;
        if (op === "M") {
            if (nums.length < 2) return null;
            startX = x = nums[0]; startY = y = nums[1];
            for (let i = 2; i < nums.length; i += 2) lineTo(nums[i], nums[i + 1]);
        } else if (op === "L") {
            for (let i = 0; i < nums.length; i += 2) lineTo(nums[i], nums[i + 1]);
        } else if (op === "Z") {
            lineTo(startX, startY);
        } else {
            return null; // curves, relative commands, etc. - not expected from d3.geoPath
        }
    }
    if (!segs.length) return null;
    return (t) => {
        // Last segment starting at or before t (binary search), then interpolate within it
        let lo = 0, hi = segs.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (segs[mid][4] <= t) lo = mid; else hi = mid - 1;
        }
        const [x0, y0, x1, y1, s0, len] = segs[lo];
        const u = len > 0 ? Math.min(1, Math.max(0, (t - s0) / len)) : 0;
        return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u };
    };
}

// Contour polygons from d3.contours are closed along the grid's border where the
// region runs off the map. As filled shapes that's right, but as stroked lines those
// border pieces draw a stray line along the map edge (visible when dashed). This keeps
// only the real contour lines: a MultiLineString of each ring's runs between border
// segments (a segment is a border segment when both its ends lie on the border).
export function interiorContourLines(geom, nx, ny) {
    const onBorder = p => p[0] <= 0 || p[1] <= 0 || p[0] >= nx || p[1] >= ny;
    const lines = [];
    for (const polygon of geom.coordinates) {
        for (const ring of polygon) {
            const runs = [];
            let run = [];
            for (let k = 0; k < ring.length - 1; k++) {
                const a = ring[k], b = ring[k + 1];
                if (onBorder(a) && onBorder(b)) {
                    if (run.length > 1) runs.push(run);
                    run = [];
                    continue;
                }
                if (run.length === 0) run.push(a);
                run.push(b);
            }
            if (run.length > 1) runs.push(run);
            // A ring is closed, so if it was split, its last run continues into its first
            const split = runs.length > 1 || (runs.length === 1 && runs[0].length < ring.length);
            if (split && runs.length > 1 && runs[0][0] === ring[0] && runs[runs.length - 1].at(-1) === ring[ring.length - 1]) {
                const last = runs.pop();
                runs[0] = last.concat(runs[0].slice(1));
            }
            lines.push(...runs);
        }
    }
    return { type: "MultiLineString", coordinates: lines };
}

// At most this many depth-shading bands under the water (topographic maps)
const MAX_SHADE_BANDS = 200;

export function renderContours(svg, groups, frame, grid, values, opts) {
    // (labels are automatically placed each render)
    const { gContours, gLabels } = groups;
    const { nx, ny } = grid;
    const { step = 5, fillBands = true, bwMode = false, labelSpacing = 240, layout = createLabelLayout(), style = TEMPERATURE_CONTOUR_STYLE } = opts;
    const LABEL_FONT_SIZE = style.label.fontSize;
    const labelText = style.label.text || (t => `${t}`);

    const kmin = d3.min(values), kmax = d3.max(values);
    const thresholds = style.thresholds(step, kmin, kmax);

    // Scales from grid-space to pixels
    const xScale = d3.scaleLinear().domain([0, nx]).range([frame.x, frame.x + frame.width]);
    const yScale = d3.scaleLinear().domain([0, ny]).range([frame.y, frame.y + frame.height]);
    const planar = geoPlanarTransform(xScale, yScale);
    const geoPath = d3.geoPath(planar);

    const contourGen = d3.contours().size([nx, ny]).smooth(true);
    // Optionally trace each level a hair below its nominal value (topographic maps): a
    // contour at exactly the height of a perfectly flat area (e.g. a plain at 1000 ft with
    // relief 0) has no well-defined position and follows the grid cells; just below it,
    // the line falls where the ground has measurably dipped. Labels keep the exact level.
    const eps = style.levelOffset ? style.levelOffset(step) : 0;
    const contourData = thresholds.map(t => ({ t, geom: contourGen.contour(values, t - eps) }));

    // Optional filled bands (skip in B&W mode)
    const fill = style.bandColor(kmin, kmax);
    // Optionally only some levels get bands (depth maps leave the land plain when it has contours)
    const bandData = !fillBands || bwMode ? [] : style.bandFilter ? contourData.filter(style.bandFilter) : contourData;
    const bandSel = gContours.selectAll("path.band")
        .data(bandData, d => d.t);

    const bandMerge = bandSel.enter()
        .append("path")
        .attr("class", "band")
        .attr("d", d => geoPath(d.geom))
        .attr("fill", d => fill(d.t))
        .attr("opacity", style.bandOpacity)
        .attr("stroke", "none")
        .merge(bandSel)
        .attr("d", d => geoPath(d.geom))
        .attr("fill", d => fill(d.t));
    bandSel.exit().remove();

    // Isotherm strokes
    const lineSel = gContours.selectAll("path.iso")
        .data(contourData, d => d.t);

    const lineEnter = lineSel.enter()
        .append("path")
        .attr("class", "iso")
        .attr("id", d => `iso-${d.t}`)
        .attr("fill", "none")
        .attr("stroke", d => style.line.stroke(d, bwMode))
        .attr("stroke-width", d => style.line.width(d, bwMode))
        .attr("stroke-opacity", d => style.line.opacity(d, bwMode));

    // Stroked lines skip the map-border pieces of each contour polygon (topographic maps)
    const strokeGeom = g => (style.omitBorderStrokes ? interiorContourLines(g, nx, ny) : g);

    // Lakes (topographic maps with water): a contour line never crosses a shoreline (the
    // shoreline is itself a contour at a different height), so each piece of a contour
    // lies entirely in a lake or entirely on land. Pieces below their lake's surface are
    // drawn separately, in the underwater style.
    const lakes = style.water && style.water.lakes && style.water.lakes.count > 0 ? style.water.lakes : null;
    const lakeLevelNear = (x, y) => {
        // Contour coordinates put grid sample (i, j) at (i + 0.5, j + 0.5); check the 2x2 samples around
        const i0 = Math.floor(x - 0.5), j0 = Math.floor(y - 0.5);
        let best = NaN;
        for (let dj = 0; dj <= 1; dj++) for (let di = 0; di <= 1; di++) {
            const i = Math.min(nx - 1, Math.max(0, i0 + di)), j = Math.min(ny - 1, Math.max(0, j0 + dj));
            const L = lakes.levelAt[j * nx + i];
            if (!Number.isNaN(L) && !(L <= best)) best = L;
        }
        return best;
    };
    const noLines = { type: "MultiLineString", coordinates: [] };
    contourData.forEach(d => {
        // Optionally leave some levels without a line (depth maps: the shoreline is drawn on
        // its own, and shaded land has no contours)
        if (style.line.skip && style.line.skip(d)) { d.dryLines = noLines; d.lakeLines = null; return; }
        const lines = strokeGeom(d.geom);
        if (!lakes || lines.type !== "MultiLineString") { d.dryLines = lines; d.lakeLines = null; return; }
        const dry = [], wet = [];
        for (const run of lines.coordinates) {
            const mid = run[Math.floor(run.length / 2)];
            (lakeLevelNear(mid[0], mid[1]) > d.t ? wet : dry).push(run);
        }
        d.dryLines = { type: "MultiLineString", coordinates: dry };
        d.lakeLines = wet.length ? { type: "MultiLineString", coordinates: wet } : null;
    });
    // Underwater features hidden: drop contours below the main water level and the pieces
    // under lakes (their labels go with them, since labels are placed along these lines)
    if (style.water && style.water.hideUnderwater) {
        contourData.forEach(d => {
            d.lakeLines = null;
            if (d.t < style.water.level) d.dryLines = { type: "MultiLineString", coordinates: [] };
        });
    }

    const lineMerge = lineEnter.merge(lineSel)
        .attr("d", d => geoPath(d.dryLines))
        .attr("stroke", d => style.line.stroke(d, bwMode))
        .attr("stroke-width", d => style.line.width(d, bwMode))
        .attr("stroke-opacity", d => style.line.opacity(d, bwMode));
    // Optional extra classes (e.g. "index" / "minor" contours on topographic maps)
    if (style.line.className) lineMerge.attr("class", d => `iso ${style.line.className(d)}`);
    // Optional dash pattern per line (e.g. underwater contours in black and white)
    if (style.line.dash) lineMerge.attr("stroke-dasharray", d => style.line.dash(d, bwMode));

    // Water (topographic maps): everything below style.water.level is filled, and a
    // shoreline is drawn exactly at the water level.
    const water = style.water || null;
    let waterGeom = null, shoreGeom = null;
    if (water) {
        const below = new Float32Array(values.length);
        for (let k = 0; k < values.length; k++) below[k] = -values[k];
        waterGeom = contourGen.contour(below, -(water.level - eps)); // where height <= level
        shoreGeom = contourGen.contour(values, water.level - eps);
    }
    // Lake surfaces: the zero line of the lakes' shore field is every lake's shoreline
    const lakeGeom = lakes ? contourGen.contour(lakes.shoreField, eps) : null;

    // Water shaded by depth (topographic maps, instead of underwater contours): bands of the
    // water's depth below its surface (the main water's level, or a lake's), every `step`,
    // over the plain water fill. Not in black and white, where nothing is filled.
    let shadeData = [];
    if (water && water.shade && !bwMode) {
        const depth = new Float32Array(values.length);
        let deepest = 0;
        for (let k = 0; k < values.length; k++) {
            let d = water.level - values[k];
            if (lakes) { const L = lakes.levelAt[k]; if (L - values[k] > d) d = L - values[k]; }
            depth[k] = d > 0 ? d : 0;
            if (depth[k] > deepest) deepest = depth[k];
        }
        const s = water.shade.step;
        for (let t = s; t < deepest && shadeData.length < MAX_SHADE_BANDS; t += s) {
            shadeData.push({ t, geom: contourGen.contour(depth, t), color: water.shade.color(t, deepest) });
        }
    }
    const shadeSel = gContours.selectAll("path.water-shade").data(shadeData, d => d.t);
    const shadeMerge = shadeSel.enter().append("path").attr("class", "water-shade").attr("stroke", "none")
        .merge(shadeSel)
        .attr("d", d => geoPath(d.geom))
        .attr("fill", d => d.color);
    shadeSel.exit().remove();
    const waterFill = water ? water.fill(bwMode) : null;
    const waterSel = gContours.selectAll("path.water").data(waterFill ? [waterGeom, lakeGeom].filter(Boolean) : []);
    const waterMerge = waterSel.enter().append("path").attr("class", "water").attr("stroke", "none")
        .merge(waterSel)
        .attr("d", g => geoPath(g))
        .attr("fill", waterFill);
    waterSel.exit().remove();
    const shoreSel = gContours.selectAll("path.shoreline").data(water ? [shoreGeom, lakeGeom].filter(Boolean) : []);
    const shoreMerge = shoreSel.enter().append("path").attr("class", "shoreline").attr("fill", "none")
        .merge(shoreSel)
        .attr("d", g => geoPath(strokeGeom(g)))
        .attr("stroke", water ? water.shore(bwMode) : null)
        .attr("stroke-width", water ? water.shoreWidth : null);
    shoreSel.exit().remove();

    // Contour pieces under a lake's surface, styled like other underwater contours
    const lakeLineData = contourData.filter(d => d.lakeLines);
    const underwater = d => ({ t: d.t, underwater: true });
    const lakeLineSel = gContours.selectAll("path.iso-lake").data(lakeLineData, d => d.t);
    const lakeLineMerge = lakeLineSel.enter().append("path").attr("fill", "none")
        .merge(lakeLineSel)
        .attr("id", d => `iso-lake-${d.t}`)
        .attr("class", d => `iso-lake ${style.line.className ? style.line.className(d) : ""}`.trim())
        .attr("d", d => geoPath(d.lakeLines))
        .attr("stroke", d => style.line.stroke(underwater(d), bwMode))
        .attr("stroke-width", d => style.line.width(d, bwMode))
        .attr("stroke-dasharray", d => (style.line.dash ? style.line.dash(underwater(d), bwMode) : null));
    lakeLineSel.exit().remove();

    // Opaque bands must stack lowest-to-highest elevation, all beneath the lines; bands
    // added later (e.g. after switching color style) would otherwise cover the lines.
    // Water sits above the bands and below the contour lines; the shoreline is on top.
    if (style.strictLayering) {
        bandMerge.order();
        waterMerge.raise();
        shadeMerge.order().raise();
        lineMerge.raise();
        lakeLineMerge.raise();
        shoreMerge.raise();
    }

    lineSel.exit().remove();

    // Adaptive multi-label placement: compute several readable label positions
    // per contour based on path length and available interior points.
    const validContourData = contourData.filter(d => style.label.isLabeled(d) &&
        d.geom && d.geom.coordinates && d.geom.coordinates.length > 0 && d.geom.coordinates.some(polygon => polygon.some(ring => ring.length > 2))
    );

    // Build flattened labels array by inspecting each rendered path
    const labelsData = [];
    const globalPad = 28; // inset from frame edges
    const desiredSpacing = labelSpacing; // desired px between labels along a long path (from UI)

    // Each labeled contour's dry path, plus (on topographic maps with lakes) its
    // underwater-in-a-lake path, whose labels are drawn in the underwater style
    const labelTargets = [];
    validContourData.forEach(d => {
        labelTargets.push({ d, pathId: `iso-${d.t}`, wet: false });
        if (d.lakeLines) labelTargets.push({ d, pathId: `iso-lake-${d.t}`, wet: true });
    });
    labelTargets.forEach(({ d, pathId, wet }) => {
        const pathEl = document.getElementById(pathId);
        if (!pathEl) return;
        let total;
        try { total = pathEl.getTotalLength(); } catch { total = 0; }
        if (!total || isNaN(total) || total <= 0) return;

        // Determine how many labels: roughly total/desiredSpacing (at least 1)
        // Cap the number of labels per contour to avoid excessive layout work on very long paths
        const approxCount = Math.max(1, Math.min(5, Math.round(total / desiredSpacing)));

        // Sample candidate points along the entire path, keeping only those well
        // inside the frame and not near-vertical. Contours that only graze the
        // frame edge get no candidates, and so no label.
        const candidates = [];
        // Reduce sampling work: target a fixed upper bound of samples per path
        const MAX_SAMPLES = 200;
        const scanStep = Math.max(2, Math.floor(total / MAX_SAMPLES));
        const pointAt = polylinePointAtLength(pathEl.getAttribute("d") || "") || (len => pathEl.getPointAtLength(len));
        for (let t = 0; t <= total; t += scanStep) {
            const p = pointAt(t);
            const t1 = Math.max(0, t - 4);
            const t2 = Math.min(total, t + 4);
            const p1 = pointAt(t1);
            const p2 = pointAt(t2);
            if (!p || !p1 || !p2) continue;
            // strict acceptability checks
            if (p.x < frame.x + globalPad || p.x > frame.x + frame.width - globalPad || p.y < frame.y + globalPad || p.y > frame.y + frame.height - globalPad) continue;
            const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;
            const absAngle = Math.abs(((angle % 180) + 180) % 180);
            if (absAngle > 75 && absAngle < 105) continue;
            candidates.push({ t, x: p.x, y: p.y, angle });
        }

        if (candidates.length === 0) return; // nothing to place on this path

        // Alternate selection: place labels at roughly-even horizontal (x) targets
        // across the frame so they appear evenly distributed left→right.
        candidates.sort((a, b) => a.t - b.t);
        const m = approxCount;
        const leftX = frame.x + globalPad;
        const rightX = frame.x + frame.width - globalPad;
        const xSpan = Math.max(1, rightX - leftX);
        const usedIdx = new Set();
        // Optionally keep labels of the same level apart, so a small closed loop gets one
        // label instead of a ring of repeated numbers (used for topographic maps)
        const minSameLevel = style.label.minSameLevelSpacing ? style.label.minSameLevelSpacing(desiredSpacing) : 0;
        const placedHere = [];
        const text = labelText(d.t);
        const labelW = estimateTextWidth(text, LABEL_FONT_SIZE);
        const labelH = LABEL_FONT_SIZE * 1.2;
        for (let k = 1; k <= m; k++) {
            const xTarget = leftX + (k * xSpan) / (m + 1);
            // Try candidates nearest xTarget first; skip any that would overlap
            // an already-placed label (isotherm or city), reserving the first that fits.
            const order = candidates
                .map((c, idx) => ({ idx, dx: Math.abs(c.x - xTarget) }))
                .sort((a, b) => a.dx - b.dx);
            for (const { idx } of order) {
                if (usedIdx.has(idx)) continue;
                const c = candidates[idx];
                if (minSameLevel && placedHere.some(p => Math.hypot(p.x - c.x, p.y - c.y) < minSameLevel)) continue;
                let rot = c.angle; const aa = ((rot % 360) + 360) % 360; if (aa > 90 && aa < 270) rot -= 180;
                const box = rotatedLabelBox(c.x, c.y, labelW, labelH, rot);
                if (layout.tryPlace(box)) {
                    usedIdx.add(idx);
                    placedHere.push(c);
                    labelsData.push({ id: `${pathId}-${k}`, t: d.t, x: c.x, y: c.y, angle: rot, ...(wet ? { underwater: true } : {}) });
                    break;
                }
                // otherwise this candidate collides with something already placed; try the next
            }
            // If every candidate collided, this slot is simply skipped - no label there.
        }
    });

    // Bind flattened labelsData
    const labelSel = gLabels.selectAll("text.autoLabel").data(labelsData, d => d.id);
    const labelEnter = labelSel.enter().append("text").attr("class", "autoLabel");
    const labelMerge = labelEnter.merge(labelSel);
    labelMerge
        .attr("font-size", LABEL_FONT_SIZE)
        .attr("font-weight", 600)
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "central")
        .attr("pointer-events", "none")
        .attr("transform", d => `translate(${d.x},${d.y}) rotate(${d.angle})`)
        .attr("fill", d => style.label.fill(bwMode, d))
        .attr("paint-order", "stroke")
        .attr("stroke", d => style.label.stroke(bwMode, d))
        .attr("stroke-width", style.label.strokeWidth(bwMode))
        .text(d => labelText(d.t));
    // Tell the SVG exporter to keep this label color instead of making it plain black
    if (style.label.keepFillOnExport) labelMerge.attr("data-keep-fill", "true");
    labelSel.exit().remove();

    // The shorelines as drawn (sea and lakes), in pixels, so rivers can end exactly on them
    const shorelines = [];
    if (water) {
        for (const g of [shoreGeom, lakeGeom]) {
            if (!g) continue;
            const lines = strokeGeom(g);
            const runs = lines.type === "MultiLineString" ? lines.coordinates : lines.coordinates.flat();
            for (const run of runs) shorelines.push(run.map(([x, y]) => [xScale(x), yScale(y)]));
        }
    }

    return { kmin, kmax, thresholds, shorelines };
}
