// map.js
import * as d3 from "d3";
import * as topojson from "topojson-client";
import nation10 from "us-atlas/nation-10m.json" assert { type: "json" };
import states10 from "us-atlas/states-10m.json" assert { type: "json" };

export async function drawMap(svg, opts) {
  const { width, height, margin } = opts;

  const gDefs = svg.select("defs").empty() ? svg.append("defs") : svg.select("defs");

  // Projection
  const projection = d3.geoAlbersUsa()
    .translate([width / 2, height / 2])
    .scale(Math.min(width, height) * 1.25);

  const geoPath = d3.geoPath(projection);

  // Geo data
  const nation = topojson.feature(nation10, nation10.objects.nation);
  const states = topojson.mesh(states10, states10.objects.states, (a, b) => a !== b);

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
