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
  const { step = 5, fillBands = true, bwMode = false } = opts;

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


  // Automatic labels: one text element per visible contour path placed on the
  // first suitably-oriented point that lies inside the frame rectangle.
  const validContourData = contourData.filter(d =>
    d.geom && d.geom.coordinates && d.geom.coordinates.length > 0 && d.geom.coordinates.some(polygon => polygon.some(ring => ring.length > 2))
  );

  const labelSel = gLabels.selectAll("text.autoLabel").data(validContourData, d => d.t);
  const labelEnter = labelSel.enter().append("text").attr("class", "autoLabel");

  // Merge + update: compute position by sampling the rendered path with id `iso-<t>`
  labelEnter.merge(labelSel)
    .attr("font-size", 18)
    .attr("font-weight", 600)
    .attr("text-anchor", "middle")
    .attr("dominant-baseline", "central")
    .attr("pointer-events", "none")
    .each(function (d) {
      const el = d3.select(this);
      // Find the corresponding rendered path element
      const pathId = `iso-${d.t}`;
      const pathEl = document.getElementById(pathId);
      if (!pathEl) {
        el.remove();
        return;
      }
      let total;
      try { total = pathEl.getTotalLength(); } catch { total = 0; }
      if (!total || isNaN(total) || total <= 0) {
        el.remove();
        return;
      }

      // search for candidate points inside the frame and prefer the one
      // closest to the frame center (keeps labels away from edges).
      const pad = 24; // larger inset so labels aren't hugging the frame
      const step = Math.max(3, Math.floor(total / 180));
      const delta = Math.min(8, step);
      const candidates = [];
      const cx = frame.x + frame.width / 2;
      const cy = frame.y + frame.height / 2;
      for (let t = 0; t <= total; t += step) {
        const p = pathEl.getPointAtLength(t);
        if (p.x < frame.x + pad || p.x > frame.x + frame.width - pad || p.y < frame.y + pad || p.y > frame.y + frame.height - pad) continue;
        const t1 = Math.max(0, t - delta);
        const t2 = Math.min(total, t + delta);
        const p1 = pathEl.getPointAtLength(t1);
        const p2 = pathEl.getPointAtLength(t2);
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;
        const absAngle = Math.abs(((angle % 180) + 180) % 180);
        if (absAngle > 70 && absAngle < 110) continue; // skip near-vertical
        const dsq = (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy);
        candidates.push({ x: p.x, y: p.y, angle, dsq });
      }
      // pick candidate closest to center (if any)
      let selected = null;
      if (candidates.length) {
        candidates.sort((a, b) => a.dsq - b.dsq);
        selected = candidates[0];
      }
      if (!selected) {
        el.remove();
        return;
      }
      // Ensure label text is upright: normalize rotation into [-90,90]
      let rot = selected.angle;
      const a = ((rot % 360) + 360) % 360; // 0..360
      if (a > 90 && a < 270) rot -= 180; // flip so text is upright
      const txt = `${d.t}°F`;
      el.text(txt)
        .attr("transform", `translate(${selected.x},${selected.y}) rotate(${rot})`)
        .attr("fill", bwMode ? "#000" : "#e6e9ef")
        .attr("paint-order", "stroke")
        .attr("stroke", bwMode ? "#fff" : "#0b0d11")
        .attr("stroke-width", bwMode ? 2 : 3);
    });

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
