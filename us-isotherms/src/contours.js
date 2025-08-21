// (labels are placed automatically per-render; no persistent manual positions)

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
  const thresholds = d3.range(Math.floor(kmin / step) * step, Math.ceil(kmax / step) * step + 0.5, step);

  // Scales from grid-space to pixels
  const xScale = d3.scaleLinear().domain([0, nx]).range([frame.x, frame.x + frame.width]);
  const yScale = d3.scaleLinear().domain([0, ny]).range([frame.y, frame.y + frame.height]);
  const planar = geoPlanarTransform(xScale, yScale);
  const geoPath = d3.geoPath(planar);

  const contourGen = d3.contours().size([nx, ny]).smooth(true);
  const contourData = thresholds.map(t => ({ t, geom: contourGen.contour(values, t) }));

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
    const approxCount = Math.max(1, Math.round(total / desiredSpacing));
    // spacing targets (avoid endpoints): split into approxCount segments
    const stepLen = total / (approxCount + 1);
    const searchDelta = Math.min(24, Math.max(8, Math.floor(stepLen / 4)));
    const placed = [];
    const cx = frame.x + frame.width / 2;
    const cy = frame.y + frame.height / 2;

    // helper to check if point is acceptable
    function acceptable(p, p1, p2) {
      if (p.x < frame.x + globalPad || p.x > frame.x + frame.width - globalPad || p.y < frame.y + globalPad || p.y > frame.y + frame.height - globalPad) return false;
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;
      const absAngle = Math.abs(((angle % 180) + 180) % 180);
      if (absAngle > 75 && absAngle < 105) return false; // avoid near-vertical
      // ensure separation from other placed labels on this path
      for (const q of placed) {
        const dx = p.x - q.x, dy = p.y - q.y;
        if (dx * dx + dy * dy < minLabelSeparation * minLabelSeparation) return false;
      }
      return true;
    }

    for (let i = 1; i <= approxCount; i++) {
      const target = i * stepLen;
      // search locally around target for acceptable point
      let found = null;
      const increments = Math.max(6, Math.floor(searchDelta / 2));
      const incStep = Math.max(1, Math.floor(searchDelta / increments));
      for (let off = 0; off <= searchDelta; off += incStep) {
        for (const sign of [0, 1, -1]) {
          const t = Math.max(0, Math.min(total, target + (sign === 0 ? 0 : (sign === 1 ? off : -off))));
          const p = pathEl.getPointAtLength(t);
          const t1 = Math.max(0, t - 4);
          const t2 = Math.min(total, t + 4);
          const p1 = pathEl.getPointAtLength(t1);
          const p2 = pathEl.getPointAtLength(t2);
          if (!p || !p1 || !p2) continue;
          if (acceptable(p, p1, p2)) {
            const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;
            // upright rotation
            let rot = angle;
            const a = ((rot % 360) + 360) % 360;
            if (a > 90 && a < 270) rot -= 180;
            found = { x: p.x, y: p.y, angle: rot };
            break;
          }
        }
        if (found) break;
      }
      // fallback: scan several points along the path and pick nearest to center
      if (!found) {
        let best = null, bestD = Infinity;
        const scanStep = Math.max(4, Math.floor(total / 160));
        for (let t = 0; t <= total; t += scanStep) {
          const p = pathEl.getPointAtLength(t);
          const t1 = Math.max(0, t - 4);
          const t2 = Math.min(total, t + 4);
          const p1 = pathEl.getPointAtLength(t1);
          const p2 = pathEl.getPointAtLength(t2);
          if (!p || !p1 || !p2) continue;
          if (!acceptable(p, p1, p2)) continue;
          const dsq = (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy);
          if (dsq < bestD) { bestD = dsq; best = { p, p1, p2 }; }
        }
        if (best) {
          const angle = Math.atan2(best.p2.y - best.p1.y, best.p2.x - best.p1.x) * 180 / Math.PI;
          let rot = angle; const aa = ((rot % 360) + 360) % 360; if (aa > 90 && aa < 270) rot -= 180;
          found = { x: best.p.x, y: best.p.y, angle: rot };
        }
      }
      if (found) {
        placed.push(found);
        // add to global labelsData with index
        labelsData.push({ id: `iso-${d.t}-${placed.length}`, t: d.t, x: found.x, y: found.y, angle: found.angle });
      }
    }
  });

  // Bind flattened labelsData
  const labelSel = gLabels.selectAll("text.autoLabel").data(labelsData, d => d.id);
  const labelEnter = labelSel.enter().append("text").attr("class", "autoLabel");
  labelEnter.merge(labelSel)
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
