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

export function renderContours(svg, groups, frame, grid, values, opts) {
    // (labels are automatically placed each render)
    const { gContours, gLabels } = groups;
    const { nx, ny } = grid;
    const { step = 5, fillBands = true, bwMode = false, labelSpacing = 240, layout = createLabelLayout(), style = TEMPERATURE_CONTOUR_STYLE } = opts;
    const LABEL_FONT_SIZE = style.label.fontSize;

    const kmin = d3.min(values), kmax = d3.max(values);
    const thresholds = style.thresholds(step, kmin, kmax);

    // Scales from grid-space to pixels
    const xScale = d3.scaleLinear().domain([0, nx]).range([frame.x, frame.x + frame.width]);
    const yScale = d3.scaleLinear().domain([0, ny]).range([frame.y, frame.y + frame.height]);
    const planar = geoPlanarTransform(xScale, yScale);
    const geoPath = d3.geoPath(planar);

    const contourGen = d3.contours().size([nx, ny]).smooth(true);
    const contourData = thresholds.map(t => ({ t, geom: contourGen.contour(values, t) }));

    // Optional filled bands (skip in B&W mode)
    const fill = style.bandColor(kmin, kmax);
    const bandSel = gContours.selectAll("path.band")
        .data(fillBands && !bwMode ? contourData : [], d => d.t);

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

    const lineMerge = lineEnter.merge(lineSel)
        .attr("d", d => geoPath(d.geom))
        .attr("stroke", d => style.line.stroke(d, bwMode))
        .attr("stroke-width", d => style.line.width(d, bwMode))
        .attr("stroke-opacity", d => style.line.opacity(d, bwMode));
    // Optional extra classes (e.g. "index" / "minor" contours on topographic maps)
    if (style.line.className) lineMerge.attr("class", d => `iso ${style.line.className(d)}`);
    // Opaque bands must stack lowest-to-highest elevation, all beneath the lines; bands
    // added later (e.g. after switching color style) would otherwise cover the lines
    if (style.strictLayering) {
        bandMerge.order();
        lineMerge.raise();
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

    validContourData.forEach(d => {
        const pathId = `iso-${d.t}`;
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
        const text = `${d.t}`;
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
                    labelsData.push({ id: `iso-${d.t}-${k}`, t: d.t, x: c.x, y: c.y, angle: rot });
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
        .attr("fill", style.label.fill(bwMode))
        .attr("paint-order", "stroke")
        .attr("stroke", style.label.stroke(bwMode))
        .attr("stroke-width", style.label.strokeWidth(bwMode))
        .text(d => `${d.t}`);
    // Tell the SVG exporter to keep this label color instead of making it plain black
    if (style.label.keepFillOnExport) labelMerge.attr("data-keep-fill", "true");
    labelSel.exit().remove();

    return { kmin, kmax, thresholds };
}
