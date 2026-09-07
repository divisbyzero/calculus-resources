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

    // Create a merged contiguous geometry (useful for fitting and for drawing a single land polygon)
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

    // Try to fetch world countries topology so we can draw subtle outlines for Canada/Mexico fragments
    let countries = null;
    try {
        const res = await fetch('https://unpkg.com/world-atlas@2.0.2/countries-50m.json');
        if (res.ok) {
            const worldTopo = await res.json();
            const allCountries = topojson.feature(worldTopo, worldTopo.objects.countries);
            // select only countries that project into the frame to limit drawing
            const sel = { type: 'FeatureCollection', features: [] };
            allCountries.features.forEach(f => {
                try {
                    const b = geoPath.bounds(f); // [[x0,y0],[x1,y1]] in screen coords
                    if (!(b[1][0] < frameLeft || b[0][0] > frameRight || b[1][1] < frameTop || b[0][1] > frameBottom)) {
                        sel.features.push(f);
                    }
                } catch (e) {
                    // ignore features that can't be projected
                }
            });
            if (sel.features.length) {
                countries = sel;
                console.log('[map] countries selected by projection:', sel.features.length);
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
                        } catch (e) { }
                    });
                    if (alt.features.length) {
                        countries = alt;
                        console.log('[map] countries selected by bbox overlap:', alt.features.length);
                    } else {
                        console.log('[map] no countries selected (projection and bbox checks empty)');
                    }
                } catch (e) {
                    console.log('[map] fallback bbox selection failed', e);
                }
            }
        }
    } catch (e) {
        // network failure is acceptable; countries remain null
    }

    // For state borders, mesh only contiguous
    const states = topojson.mesh(
        states10,
        states10.objects.states,
        (a, b) => a !== b && contiguousFips.has(+a.id) && contiguousFips.has(+b.id)
    );

    // For land, use contiguous states as a single feature
    const nation = contiguousStates;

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
        // Debug: log selected country ids and projected bounds
        try {
            console.log('[map] selected country ids:', countries.features.map(f => f.id || f.properties && f.properties.name));
            console.log('[map] projected bounds:', countries.features.map(f => geoPath.bounds(f)));
        } catch (e) { }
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

    // If the bundled topojson contains lakes, draw them as white shapes on top so Great Lakes become holes
    if (nation10.objects && nation10.objects.lakes) {
        try {
            const lakes = topojson.feature(nation10, nation10.objects.lakes);
            gMap.append("path")
                .attr("d", geoPath(lakes))
                .attr("fill", "#fff")
                .attr("stroke", "none");
        } catch (e) {
            // ignore if unexpected
        }
    }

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

    return { projection, geoPath, groups: { gMap, gContours, gLabels, gInfluencers, gAnnotations }, frame };
}
