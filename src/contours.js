// contours.js
import * as d3 from "d3";

// Build a custom planar transform so contours (grid coords) map to screen px
function geoPlanarTransform(xScale, yScale) {
    return d3.geoTransform({
        point(x, y) { this.stream.point(xScale(x), yScale(y)); }
    });
}

export function renderContours(svg, groups, frame, grid, values, opts) {
    // (labels are automatically placed each render)
    const { gContours, gLabels } = groups;
    const { nx, ny } = grid;
    const { step = 5, fillBands = true, bwMode = false, labelSpacing = 240 } = opts;

    const kmin = d3.min(values), kmax = d3.max(values);
    // Diagnostic logging to help debug missing contours after migration
    try {
        console.log('[debug][contours] nx,ny:', nx, ny, 'kmin,kmax:', kmin, kmax, 'step:', step);
    } catch (e) { console.warn('[debug][contours] logging failed', e); }
    const thresholds = d3.range(Math.floor(kmin / step) * step, Math.ceil(kmax / step) * step + 0.5, step);

    // Scales from grid-space to pixels
    const xScale = d3.scaleLinear().domain([0, nx]).range([frame.x, frame.x + frame.width]);
    const yScale = d3.scaleLinear().domain([0, ny]).range([frame.y, frame.y + frame.height]);
    const planar = geoPlanarTransform(xScale, yScale);
    const geoPath = d3.geoPath(planar);

    const contourGen = d3.contours().size([nx, ny]).smooth(true);
    const contourData = thresholds.map(t => ({ t, geom: contourGen.contour(values, t) }));
    console.log('[debug][contours] generated contourData count:', contourData.length, 'sample geom:', contourData[0] && !!contourData[0].geom);

    // Optional filled bands (skip in B&W mode)
    const fill = d3.scaleSequential().domain([kmin, kmax]).interpolator(d3.interpolateTurbo);
    const bandSel = gContours.selectAll("path.band")
        .data(fillBands && !bwMode ? contourData : [], d => d.t);

    bandSel.enter()
        .append("path")
        .attr("class", "band")
        .attr("d", d => geoPath(d.geom))
        .attr("fill", d => fill(d.t))
        .attr("opacity", 0.22)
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
        .attr("stroke", "#000")
        .attr("stroke-width", bwMode ? 2.5 : 1.1)
        .attr("stroke-opacity", bwMode ? 1 : 0.9);

    lineEnter.merge(lineSel)
        .attr("d", d => geoPath(d.geom))
        .attr("stroke", "#000")
        .attr("stroke-width", bwMode ? 2.5 : 1.1)
        .attr("stroke-opacity", bwMode ? 1 : 0.9);

    lineSel.exit().remove();


    // Adaptive multi-label placement: compute several readable label positions
    // per contour based on path length and available interior points.
    const validContourData = contourData.filter(d =>
        d.geom && d.geom.coordinates && d.geom.coordinates.length > 0 && d.geom.coordinates.some(polygon => polygon.some(ring => ring.length > 2))
    );

    // Build flattened labels array by inspecting each rendered path
    const labelsData = [];
    const globalPad = 28; // inset from frame edges
    const desiredSpacing = labelSpacing; // desired px between labels along a long path (from UI)
    const minLabelSeparation = 90; // min px between labels on same line

    validContourData.forEach(d => {
        const pathId = `iso-${d.t}`;
        const pathEl = document.getElementById(pathId);
        if (!pathEl) return;
        let total = 0;
        try { total = pathEl.getTotalLength(); } catch { total = 0; }
        if (!total || isNaN(total) || total <= 0) return;

        // Determine how many labels: roughly total/desiredSpacing (at least 1)
        // Cap the number of labels per contour to avoid excessive layout work on very long paths
        const approxCount = Math.max(1, Math.min(5, Math.round(total / desiredSpacing)));
        const placed = [];
        const cx = frame.x + frame.width / 2;
        const cy = frame.y + frame.height / 2;

        // First, sample candidate points along the entire path (strict pass)
        let candidatesStrict = [];
        // Reduce sampling work: target a fixed upper bound of samples per path
        const MAX_SAMPLES = 200;
        const scanStep = Math.max(2, Math.floor(total / MAX_SAMPLES));
        for (let t = 0; t <= total; t += scanStep) {
            const p = pathEl.getPointAtLength(t);
            const t1 = Math.max(0, t - 4);
            const t2 = Math.min(total, t + 4);
            const p1 = pathEl.getPointAtLength(t1);
            const p2 = pathEl.getPointAtLength(t2);
            if (!p || !p1 || !p2) continue;
            // strict acceptability checks
            if (p.x < frame.x + globalPad || p.x > frame.x + frame.width - globalPad || p.y < frame.y + globalPad || p.y > frame.y + frame.height - globalPad) continue;
            const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;
            const absAngle = Math.abs(((angle % 180) + 180) % 180);
            if (absAngle > 75 && absAngle < 105) continue;
            candidatesStrict.push({ t, x: p.x, y: p.y, angle });
        }

        // If strict candidates are too few, do a relaxed pass to gather more options
        let candidates = candidatesStrict.slice();
        if (candidates.length < approxCount) {
            const smallerPad = Math.max(8, Math.floor(globalPad / 2));
            const candidatesRelax = [];
            // Relaxed pass uses fewer samples (every other sample) to keep work bounded
            const relaxStep = Math.max(2, scanStep * 2);
            for (let t = 0; t <= total; t += relaxStep) {
                const p = pathEl.getPointAtLength(t);
                const t1 = Math.max(0, t - 4);
                const t2 = Math.min(total, t + 4);
                const p1 = pathEl.getPointAtLength(t1);
                const p2 = pathEl.getPointAtLength(t2);
                if (!p || !p1 || !p2) continue;
                if (p.x < frame.x + smallerPad || p.x > frame.x + frame.width - smallerPad || p.y < frame.y + smallerPad || p.y > frame.y + smallerPad) continue;
                const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;
                const absAngle = Math.abs(((angle % 180) + 180) % 180);
                // allow slightly more vertical candidates in relaxed pass
                if (absAngle > 85 && absAngle < 95) continue;
                candidatesRelax.push({ t, x: p.x, y: p.y, angle });
            }
            // merge unique by t (round to int)
            const seen = new Set(candidates.map(c => Math.round(c.t)));
            candidatesRelax.forEach(c => { if (!seen.has(Math.round(c.t))) candidates.push(c); });
        }
        if (candidates.length === 0) return; // nothing to place on this path

        // Alternate selection: place labels at roughly-even horizontal (x) targets
        // across the frame so they appear evenly distributed left→right.
        candidates.sort((a, b) => a.t - b.t);
        const n = candidates.length;
        const m = approxCount;
        const leftX = frame.x + globalPad;
        const rightX = frame.x + frame.width - globalPad;
        const xSpan = Math.max(1, rightX - leftX);
        const used = new Set();
        for (let k = 1; k <= m; k++) {
            const xTarget = leftX + (k * xSpan) / (m + 1);
            // find candidate nearest in x that is not used and not too close
            let bestJ = -1, bestDx = Infinity;
            for (let j = 0; j < n; j++) {
                if (used.has(j)) continue;
                const c = candidates[j];
                const dx = Math.abs(c.x - xTarget);
                if (dx < bestDx) {
                    // ensure separation from already chosen on this path
                    let tooClose = false;
                    for (const u of used) {
                        const q = candidates[u];
                        const ddx = c.x - q.x, ddy = c.y - q.y;
                        if (ddx * ddx + ddy * ddy < minLabelSeparation * minLabelSeparation) { tooClose = true; break; }
                    }
                    if (tooClose) continue;
                    bestDx = dx; bestJ = j;
                }
            }
            if (bestJ === -1) {
                // fallback: allow reuse if necessary (pick absolute nearest)
                for (let j = 0; j < n; j++) {
                    const c = candidates[j];
                    const dx = Math.abs(c.x - xTarget);
                    if (dx < bestDx) { bestDx = dx; bestJ = j; }
                }
            }
            if (bestJ >= 0) {
                used.add(bestJ);
                const c = candidates[bestJ];
                let rot = c.angle; const aa = ((rot % 360) + 360) % 360; if (aa > 90 && aa < 270) rot -= 180;
                labelsData.push({ id: `iso-${d.t}-${k}`, t: d.t, x: c.x, y: c.y, angle: rot });
            }
        }
    });

    // Global dedupe: remove labels that are visually stacked/very close (across all contours)
    const dedupeRadius = 18; // px
    const finalLabels = [];
    for (const L of labelsData) {
        let clash = false;
        for (const F of finalLabels) {
            const dx = L.x - F.x, dy = L.y - F.y;
            if (dx * dx + dy * dy < dedupeRadius * dedupeRadius) { clash = true; break; }
        }
        if (!clash) finalLabels.push(L);
    }
    // replace labelsData with deduped set
    labelsData.length = 0;
    Array.prototype.push.apply(labelsData, finalLabels);

    // Bind flattened labelsData
    const labelSel = gLabels.selectAll("text.autoLabel").data(labelsData, d => d.id);
    const labelEnter = labelSel.enter().append("text").attr("class", "autoLabel");
    const labelMerge = labelEnter.merge(labelSel);
    labelMerge
        .attr("font-size", 18)
        .attr("font-weight", 600)
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "central")
        .attr("pointer-events", "none")
        .attr("transform", d => `translate(${d.x},${d.y}) rotate(${d.angle})`)
        .attr("fill", bwMode ? "#000" : "#e6e9ef")
        .attr("paint-order", "stroke")
        .attr("stroke", bwMode ? "#fff" : "#0b0d11")
        .attr("stroke-width", bwMode ? 2 : 3)
        .text(d => `${d.t}`);
    labelSel.exit().remove();

    // Compute centroid of the largest ring in a MultiPolygon geometry
    function largestRingCentroid(geom) {
        if (!geom || !geom.coordinates || geom.coordinates.length === 0) return null;
        let best = null, bestLen = 0;
        geom.coordinates.forEach(polygon => {
            polygon.forEach(ring => {
                if (ring.length > bestLen) {
                    bestLen = ring.length;
                    best = ring;
                }
            });
        });
        if (!best) return null;
        // Average x/y
        let x = 0, y = 0;
        best.forEach(([xi, yi]) => { x += xi; y += yi; });
        return [x / best.length, y / best.length];
    }

    // (labels updated above)

    return { kmin, kmax, thresholds };
}

// Extract the longest polygon ring as a standalone SVG path string
function longestRingPath(geom, geoPath) {
    if (!geom || !geom.coordinates || geom.coordinates.length === 0) return null;
    // geom is MultiPolygon → array of polygons → array of rings
    let best = null, bestLen = 0;

    const path = d3.path();
    geom.coordinates.forEach(polygon => {
        polygon.forEach(ring => {
            // path.beginPath(); // Not needed for d3.path()
            ring.forEach(([x, y], i) => {
                if (i === 0) path.moveTo(x, y); else path.lineTo(x, y);
            });
            path.closePath();
            // geoPath can’t measure this custom path directly; approximate by sampling
            const d = path.toString();
            const len = approximatePathLength(d, 64);
            if (len > bestLen) { bestLen = len; best = d; }
        });
    });
    return best;
}

// Quick path-length approximation (resamples commands)
function approximatePathLength(d, samples = 64) {
    try {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute("d", d);
        return p.getTotalLength();
    } catch {
        // Fallback if browser cannot compute
        return samples;
    }
}
