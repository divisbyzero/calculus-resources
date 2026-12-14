import * as d3 from "d3";
import * as topojson from "topojson-client";
// US state outlines (us-atlas) and world country outlines (world-atlas, for the
// Canada/Mexico fragments around the US), copied into data/ by scripts/vendor.mjs.
// Each is fetched once, when a US map is first drawn, and cached across calls so
// toggling B&W mode (which redraws the whole map) doesn't reload it.
const STATES_URL = new URL("../data/states-10m.json", import.meta.url);
const COUNTRIES_URL = new URL("../data/countries-50m.json", import.meta.url);
const fetchJSON = url => fetch(url).then(r => {
    if (!r.ok) throw new Error(`${url}: ${r.status} ${r.statusText}`);
    return r.json();
});
let statesPromise = null;
function fetchStates() {
    if (!statesPromise) statesPromise = fetchJSON(STATES_URL);
    return statesPromise;
}
// The countries are only decoration: if they fail to load, the map is drawn without them
let worldCountriesPromise = null;
function fetchWorldCountries() {
    if (!worldCountriesPromise) worldCountriesPromise = fetchJSON(COUNTRIES_URL).catch(() => null);
    return worldCountriesPromise;
}

export async function drawMap(svg, opts) {
    const { width, height, margin } = opts;

    const gDefs = svg.select("defs").empty() ? svg.append("defs") : svg.select("defs");

    // Plot types without geography (e.g. topographic maps) are drawn on a plain rectangle
    if (opts.basemap === "none") return drawPlainFrame(svg, gDefs, opts);

    // FIPS codes for contiguous US (48 states)
    const contiguousFips = new Set([
        1, 4, 5, 6, 8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 44, 45, 46, 47, 48, 49, 50, 51, 53, 54, 55, 56
    ]);

    // Create a merged contiguous geometry (useful for fitting and for drawing a single land polygon)
    const states10 = await fetchStates();
    const contiguousGeoms = states10.objects.states.geometries.filter(g => contiguousFips.has(+g.id));
    const mergedContiguousGeom = topojson.merge(states10, contiguousGeoms);
    const mergedContiguous = { type: 'Feature', properties: {}, geometry: mergedContiguousGeom };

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

    // Fit the contiguous US to the inner rectangle using a global Albers projection
    // (geoAlbers projects the whole globe, unlike geoAlbersUsa, so neighboring countries can be drawn)
    const projection = d3.geoAlbers()
        .fitExtent(
            [[innerLeft, innerTop], [innerRight, innerBottom]],
            mergedContiguous
        );
    const geoPath = d3.geoPath(projection);

    // Fetch (once, cached) world countries topology so we can draw subtle outlines for Canada/Mexico fragments
    let countries = null;
    try {
        const worldTopo = await fetchWorldCountries();
        if (worldTopo) {
            const allCountries = topojson.feature(worldTopo, worldTopo.objects.countries);
            // select only countries that project into the frame to limit drawing
            const sel = { type: 'FeatureCollection', features: [] };
            allCountries.features.forEach(f => {
                try {
                    const b = geoPath.bounds(f); // [[x0,y0],[x1,y1]] in screen coords
                    if (!(b[1][0] < frameLeft || b[0][0] > frameRight || b[1][1] < frameTop || b[0][1] > frameBottom)) {
                        sel.features.push(f);
                    }
                } catch {
                    // ignore features that can't be projected
                }
            });
            if (sel.features.length) {
                countries = sel;
            } else {
                // Fallback: select countries by geographic bbox overlap with the merged contiguous US
                try {
                    const mergedBB = d3.geoBounds(mergedContiguous); // [[minLon,minLat],[maxLon,maxLat]]
                    // expand slightly to capture near-border fragments
                    const pad = 2; // degrees
                    const minLon = mergedBB[0][0] - pad, minLat = mergedBB[0][1] - pad;
                    const maxLon = mergedBB[1][0] + pad, maxLat = mergedBB[1][1] + pad;
                    const alt = { type: 'FeatureCollection', features: [] };
                    allCountries.features.forEach(f2 => {
                        try {
                            const bb = d3.geoBounds(f2);
                            if (!(bb[1][0] < minLon || bb[0][0] > maxLon || bb[1][1] < minLat || bb[0][1] > maxLat)) {
                                alt.features.push(f2);
                            }
                        } catch {
                            // ignore features whose bounds can't be computed
                        }
                    });
                    if (alt.features.length) countries = alt;
                } catch {
                    // bbox fallback failed; countries remain null
                }
            }
        }
    } catch {
        // failing to load the countries data is acceptable; countries remain null
    }

    // For state borders, mesh only contiguous
    const states = topojson.mesh(
        states10,
        states10.objects.states,
        (a, b) => a !== b && contiguousFips.has(+a.id) && contiguousFips.has(+b.id)
    );

    // Create clipPath for the frame early so we can clip the base map
    gDefs.append("clipPath")
        .attr("id", "clip-frame")
        .append("rect")
        .attr("x", frameLeft)
        .attr("y", frameTop)
        .attr("width", frameWidth)
        .attr("height", frameHeight);

    // Groups (clip the base map so it doesn't spill outside the frame)
    const gMap = svg.append("g").attr("id", "g-map").attr("clip-path", "url(#clip-frame)");
    // Countries group is a child of gMap so it is drawn before land (and still clipped)
    const gCountries = gMap.append("g").attr("id", "g-countries");
    // Contours should be drawn above the map, so append contours after the map group
    const gContours = svg.append("g").attr("id", "g-contours");
    const gLabels = svg.append("g").attr("id", "g-labels");
    const gCities = svg.append("g").attr("id", "g-cities");
    const gInfluencers = svg.append("g").attr("id", "g-influencers");
    const gAnnotations = svg.append("g").attr("id", "g-annotations");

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
    // Draw merged contiguous land (single polygon) so the US is a single shape and AK/HI excluded
    // Draw neighboring country outlines into the countries group so they appear above contours
    if (countries) {
        gCountries.append('path')
            .attr('id', 'countries-path')
            .attr('d', geoPath(countries))
            .attr('fill', '#fff')
            .attr('stroke', '#000')
            .attr('stroke-width', 1.2)
            .attr('stroke-linejoin', 'round')
            .attr('stroke-opacity', 1)
            .attr('pointer-events', 'none');
    }

    gMap.append("path")
        .attr("id", "land-path")
        .attr("d", geoPath(mergedContiguous))
        .attr("fill", "#fff")
        .attr("stroke", "#000")
        .attr("stroke-width", 1.2);

    // State lines
    gMap.append("path")
        .attr("d", geoPath(states))
        .attr("fill", "none")
        .attr("stroke", bwMode ? "#000" : "#1f2632")
        .attr("stroke-width", 0.5);

    // Apply frame clip to contours and labels as well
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

    return { projection, geoPath, groups: { gMap, gContours, gLabels, gCities, gInfluencers, gAnnotations }, frame };
}

// A plain rectangle with the same frame, layer groups, and clipping as the US map,
// filled with a "paper" color, for plot types that have no geography underneath.
function drawPlainFrame(svg, gDefs, opts) {
    const { width, height, margin, bwMode = false, paperColor = "#fff" } = opts;
    const frameMargin = 10; // same frame geometry as the US map
    const frame = {
        x: margin.left + frameMargin,
        y: margin.top + frameMargin,
        width: width - margin.right - margin.left - 2 * frameMargin,
        height: height - margin.bottom - margin.top - 2 * frameMargin
    };

    gDefs.selectAll("#clip-frame").remove();
    gDefs.append("clipPath")
        .attr("id", "clip-frame")
        .append("rect")
        .attr("x", frame.x)
        .attr("y", frame.y)
        .attr("width", frame.width)
        .attr("height", frame.height);

    const gMap = svg.append("g").attr("id", "g-map").attr("clip-path", "url(#clip-frame)");
    const gContours = svg.append("g").attr("id", "g-contours").attr("clip-path", "url(#clip-frame)");
    // Rivers: above the contour lines and water, below the labels
    const gRivers = svg.append("g").attr("id", "g-rivers").attr("clip-path", "url(#clip-frame)");
    const gLabels = svg.append("g").attr("id", "g-labels").attr("clip-path", "url(#clip-frame)");
    // Peak / pit markers with spot heights
    const gExtrema = svg.append("g").attr("id", "g-extrema").attr("clip-path", "url(#clip-frame)");
    // The frame is drawn above the contours: contours that run off the map are closed
    // along its edge, and those pieces (visible when dashed) should hide under the frame
    const gFrame = svg.append("g").attr("id", "g-frame");
    const gCities = svg.append("g").attr("id", "g-cities");
    const gInfluencers = svg.append("g").attr("id", "g-influencers");
    const gAnnotations = svg.append("g").attr("id", "g-annotations");

    svg.select("#svg-bw-bg").remove();
    if (bwMode) {
        svg.insert("rect", ":first-child")
            .attr("x", 0).attr("y", 0).attr("width", width).attr("height", height)
            .attr("fill", "#fff").attr("id", "svg-bw-bg");
    }

    gMap.append("rect")
        .attr("id", "paper")
        .attr("x", frame.x).attr("y", frame.y).attr("width", frame.width).attr("height", frame.height)
        .attr("fill", paperColor);
    gFrame.append("rect")
        .attr("id", "frame")
        .attr("x", frame.x).attr("y", frame.y).attr("width", frame.width).attr("height", frame.height)
        .attr("fill", "none")
        .attr("stroke", bwMode ? "#000" : "#4a3020");

    return { projection: null, geoPath: null, groups: { gMap, gContours, gRivers, gLabels, gExtrema, gCities, gInfluencers, gAnnotations }, frame };
}
