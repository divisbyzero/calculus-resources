// cities.js
// Renders markers for selected cities using the map's real projection, so each
// dot lands in the exact spot corresponding to its true lat/lon - the same
// projection used to draw the state boundaries themselves.

export function renderCities(gCities, projection, selectedNames, cityData, opts) {
    const { showNames = false, bwMode = false } = opts;
    const labelFill = bwMode ? "#000" : "#e6e9ef";
    const labelHalo = bwMode ? "#fff" : "#0b0d11";
    const dotFill = bwMode ? "#000" : "#f5d76e";
    const dotStroke = bwMode ? "#000" : "#0b0d11";

    const selected = cityData.filter(c => selectedNames.has(c.name));

    const sel = gCities.selectAll("g.city-marker").data(selected, d => d.name);
    const enter = sel.enter().append("g").attr("class", "city-marker");
    enter.append("circle").attr("r", 3.5);
    enter.append("text").attr("class", "city-label");

    const merged = enter.merge(sel);
    merged.attr("transform", d => {
        const [x, y] = projection([d.lon, d.lat]);
        return `translate(${x},${y})`;
    });

    merged.select("circle")
        .attr("fill", dotFill)
        .attr("stroke", dotStroke)
        .attr("stroke-width", 1);

    merged.select("text.city-label")
        .attr("x", 7).attr("y", 4)
        .attr("font-size", 12)
        .attr("font-weight", 600)
        .attr("fill", labelFill)
        .attr("paint-order", "stroke")
        .attr("stroke", labelHalo)
        .attr("stroke-width", bwMode ? 2 : 2.5)
        .text(d => (showNames ? d.name : ""));

    sel.exit().remove();
}
