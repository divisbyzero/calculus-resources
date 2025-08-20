// contours.js
import * as d3 from "d3";

// Build a custom planar transform so contours (grid coords) map to screen px
function geoPlanarTransform(xScale, yScale) {
  return d3.geoTransform({
    point(x, y) { this.stream.point(xScale(x), yScale(y)); }
  });
}

export function renderContours(svg, groups, frame, grid, values, opts) {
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
    .attr("stroke", bwMode ? "#000" : "#e6e9ef")
    .attr("stroke-width", bwMode ? 2.5 : 1.1)
    .attr("stroke-opacity", bwMode ? 1 : 0.9);

  lineEnter.merge(lineSel)
    .attr("d", d => geoPath(d.geom))
    .attr("stroke", bwMode ? "#000" : "#e6e9ef")
    .attr("stroke-width", bwMode ? 2.5 : 1.1)
    .attr("stroke-opacity", bwMode ? 1 : 0.9);

  lineSel.exit().remove();


  // Labels — place one label per threshold on the longest ring (best readability)
  const labelSel = gLabels.selectAll("g.isoLabel").data(contourData, d => d.t);
  const labelEnter = labelSel.enter().append("g").attr("class", "isoLabel");

  labelEnter.each(function (d) {
    const gid = `label-path-${d.t}`;
    const g = d3.select(this);

    // Build a dedicated path for textPath (longest ring)
    const pathD = longestRingPath(d.geom, geoPath);
    if (pathD) {
      g.append("path")
        .attr("id", gid)
        .attr("d", pathD)
        .attr("fill", "none")
        .attr("stroke", "none");

      const text = g.append("text")
        .attr("font-size", 18)
        .attr("font-weight", 600)
        .attr("fill", bwMode ? "#000" : "#e6e9ef")
        .attr("paint-order", "stroke")
        .attr("stroke", bwMode ? "#fff" : "#0b0d11")
        .attr("stroke-width", bwMode ? 2 : 3);

      text.append("textPath")
        .attr("href", `#${gid}`)
        .attr("startOffset", "50%")
        .attr("text-anchor", "middle")
        .text(`${d.t}°F`);
    } else {
      // Fallback: place label at centroid of largest ring
      const centroid = largestRingCentroid(d.geom);
      if (centroid) {
        g.append("text")
          .attr("x", centroid[0])
          .attr("y", centroid[1])
          .attr("font-size", 18)
          .attr("font-weight", 600)
          .attr("fill", bwMode ? "#000" : "#e6e9ef")
          .attr("paint-order", "stroke")
          .attr("stroke", bwMode ? "#fff" : "#0b0d11")
          .attr("stroke-width", bwMode ? 2 : 3)
          .attr("text-anchor", "middle")
          .text(`${d.t}°F`);
      }
    }
  });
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

  labelSel.each(function (d) {
    const pathD = longestRingPath(d.geom, geoPath);
    if (!pathD) return;
    d3.select(this).select("path").attr("d", pathD);
    // Update text color in case of mode switch
    d3.select(this).select("text")
      .attr("font-size", 18)
      .attr("font-weight", 600)
      .attr("fill", bwMode ? "#000" : "#e6e9ef")
      .attr("stroke", bwMode ? "#fff" : "#0b0d11")
      .attr("stroke-width", bwMode ? 2 : 3);
  });

  labelSel.exit().remove();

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
