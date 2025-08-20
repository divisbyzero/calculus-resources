// map.js
import * as d3 from "d3";
import * as topojson from "topojson-client";
import nation10 from "us-atlas/nation-10m.json" assert { type: "json" };
import states10 from "us-atlas/states-10m.json" assert { type: "json" };

export async function drawMap(svg, opts) {
  const { width, height, margin } = opts;

  const gDefs = svg.select("defs").empty() ? svg.append("defs") : svg.select("defs");



  // FIPS codes for contiguous US (48 states)
  const contiguousFips = new Set([
    1, 4, 5, 6, 8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 44, 45, 46, 47, 48, 49, 50, 51, 53, 54, 55, 56
  ]);

  // Get all states as features
  const statesAll = topojson.feature(states10, states10.objects.states);
  const contiguousStates = {
    type: "FeatureCollection",
    features: statesAll.features.filter(f => contiguousFips.has(+f.id))
  };

  // Fit projection to contiguous US
  // Add more horizontal padding and less vertical padding to fit the US inside the frame
  // Use fitSize to fit the width, then center vertically
  const usableWidth = width - margin.left - margin.right - 20; // 20px extra margin
  const usableHeight = height - margin.top - margin.bottom;
  const projection = d3.geoAlbersUsa()
    .fitSize([usableWidth, usableHeight], contiguousStates);

  // Center vertically by adjusting translate
  const [[x0, y0], [x1, y1]] = d3.geoPath(projection).bounds(contiguousStates);
  const mapHeight = y1 - y0;
  const extraY = (usableHeight - mapHeight) / 2;
  const translate = projection.translate();
  projection.translate([translate[0], translate[1] + extraY]);
  const geoPath = d3.geoPath(projection);

  // For state borders, mesh only contiguous
  const states = topojson.mesh(
    states10,
    states10.objects.states,
    (a, b) => a !== b && contiguousFips.has(+a.id) && contiguousFips.has(+b.id)
  );

  // For land, use contiguous states as a single feature
  const nation = contiguousStates;

  // Groups
  const gMap = svg.append("g").attr("id", "g-map");
  const gContours = svg.append("g").attr("id", "g-contours");
  const gLabels = svg.append("g").attr("id", "g-labels");
  const gInfluencers = svg.append("g").attr("id", "g-influencers");

  // Fit & draw nation
  // (AlbersUsa already fits the US nicely; we keep margins for a neat frame)
  const landPath = gMap.append("path")
    .attr("id", "land-path")
    .attr("d", geoPath(nation))
    .attr("fill", "#11161f")
    .attr("stroke", "#2a3240")
    .attr("stroke-width", 1);

  // Optional state lines (subtle)
  gMap.append("path")
    .attr("d", geoPath(states))
    .attr("fill", "none")
    .attr("stroke", "#1f2632")
    .attr("stroke-width", 0.5);

  // Clip contours to land
  gDefs.append("clipPath")
    .attr("id", "clip-land")
    .append("use")
    .attr("href", "#land-path");
  gContours.attr("clip-path", "url(#clip-land)");
  gLabels.attr("clip-path", "url(#clip-land)");

  // Compute bounding box of the land in screen coords for field area
  const landBBox = d3.select("#land-path").node().getBBox();
  const frame = {
    x: landBBox.x + margin.left,
    y: landBBox.y + margin.top,
    width: landBBox.width - margin.left - margin.right,
    height: landBBox.height - margin.top - margin.bottom
  };

  // nice faint frame
  gMap.append("rect")
    .attr("id", "frame")
    .attr("x", frame.x)
    .attr("y", frame.y)
    .attr("width", frame.width)
    .attr("height", frame.height)
    .attr("fill", "none")
    .attr("stroke", "#232a34");

  return { projection, geoPath, groups: { gMap, gContours, gLabels, gInfluencers }, frame };
}
