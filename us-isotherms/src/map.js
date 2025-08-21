// map.js
import * as d3 from "d3";
import * as topojson from "topojson-client";
import nation10 from "us-atlas/nation-10m.json" assert { type: "json" };
import states10 from "us-atlas/states-10m.json" assert { type: "json" };
export function drawMap(svg, opts) {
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

  // --- True fit: define a frame, fit US to it, and draw the frame using the same coordinates ---
  // Outer frame (the visible box)
  const frameMargin = 10;
  const frameLeft = margin.left + frameMargin;
  const frameTop = margin.top + frameMargin;
  const frameRight = width - margin.right - frameMargin;
  const frameBottom = height - margin.bottom - frameMargin;
  const frameWidth = frameRight - frameLeft;
  const frameHeight = frameBottom - frameTop;

  // Inner rectangle (where the US will be fit)
  const gap = 24; // uniform gap on all sides
  const innerLeft = frameLeft + gap;
  const innerTop = frameTop + gap;
  const innerRight = frameRight - gap;
  const innerBottom = frameBottom - gap;

  // Fit the contiguous US to the inner rectangle
  const projection = d3.geoAlbersUsa()
    .fitExtent(
      [[innerLeft, innerTop], [innerRight, innerBottom]],
      contiguousStates
    );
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


  // Support B&W mode
  const bwMode = opts.bwMode || false;
  // If B&W mode, add a white background rect behind everything (so black contours are visible)
  if (bwMode) {
    svg.insert("rect", ":first-child")
      .attr("x", 0)
      .attr("y", 0)
      .attr("width", width)
      .attr("height", height)
      .attr("fill", "#fff")
      .attr("id", "svg-bw-bg");
  } else {
    // Remove the B&W background if it exists
    svg.select("#svg-bw-bg").remove();
  }
  // Fit & draw nation: always white fill, black border for visibility
  const landPath = gMap.append("path")
    .attr("id", "land-path")
    .attr("d", geoPath(nation))
    .attr("fill", "#fff")
    .attr("stroke", "#000")
    .attr("stroke-width", 1.2);

  // State lines
  gMap.append("path")
    .attr("d", geoPath(states))
    .attr("fill", "none")
    .attr("stroke", bwMode ? "#000" : "#1f2632")
    .attr("stroke-width", 0.5);

  // Clip contours to frame rectangle (to match export)
  gDefs.append("clipPath")
    .attr("id", "clip-frame")
    .append("rect")
    .attr("x", frameLeft)
    .attr("y", frameTop)
    .attr("width", frameWidth)
    .attr("height", frameHeight);
  gContours.attr("clip-path", "url(#clip-frame)");
  gLabels.attr("clip-path", "url(#clip-frame)");

  // Use the outer frame rectangle for the field area
  const frame = {
    x: frameLeft,
    y: frameTop,
    width: frameWidth,
    height: frameHeight
  };

  // nice faint frame
  gMap.append("rect")
    .attr("id", "frame")
    .attr("x", frame.x)
    .attr("y", frame.y)
    .attr("width", frame.width)
    .attr("height", frame.height)
    .attr("fill", "none")
    .attr("stroke", bwMode ? "#000" : "#232a34");

  return { projection, geoPath, groups: { gMap, gContours, gLabels, gInfluencers }, frame };
}
