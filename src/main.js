import * as d3 from "d3";
import { drawMap } from "./map.js";
import { createGrid, applyInfluencers } from "./field.js";
import { renderContours } from "./contours.js";
import { setupUI, drawInfluencers } from "./ui.js";
import { renderAnnotations, annotationFootprints } from "./annotations.js";
import { niceScaleBar, DISTANCE_UNITS } from "./scaleBar.js";
import { findExtrema } from "./extrema.js";
import { renderSpotHeights } from "./spotHeights.js";
import { computeLakes, lakeShoreField } from "./lakes.js";
import { computeRivers, riverThreshold, riverPaths, lakeOrPond } from "./rivers.js";
import { WATER_COLORS } from "./contourStyles.js";
import { getCityPositions, reserveCityDots, renderCities } from "./cities.js";
import { US_CITIES } from "./cityData.js";
import { createLabelLayout } from "./labelLayout.js";
import { downloadSVG, downloadImage, downloadSettings } from "./exporter.js";
import { INFLUENCER_PARAMS } from "./utils.js";
import { getPlotType, PLOT_TYPES } from "./plotTypes.js";
import { buildSettings, parseSettings } from "./settings.js";

const svg = d3.select("#svgRoot");
const width = +svg.attr("viewBox").split(" ")[2];
const height = +svg.attr("viewBox").split(" ")[3];

const margin = { top: 10, right: 20, bottom: 10, left: 20 };

// Resolution of the value grid laid over the map frame
const GRID_NX = 320, GRID_NY = 200;
// Clicking within this many px of an existing point selects it instead of adding one
const HIT_RADIUS = 10;

let projection, groups, frame;
// The value grid, plus a half-resolution one used for quick redraws while a slider or a
// point is being dragged on a topographic map (a full-resolution redraw follows on release)
let gridFull, gridQuick, baseValues, currentValues;
let interactionActive = false;
let influencers = [];
let selectedInf = null;
let uiState;
// What the basemap was last drawn for (plot type's basemap, B&W, paper color); the
// basemap is only redrawn when this changes, since redrawing it causes a visible flash
let lastMapKey = undefined;

// uiState will be an object with slider state and setSlidersFromInfluencer utility
(async function init() {
    ({ projection, groups, frame } = await drawMap(svg, { width, height, margin }));

    // Grid placed over frame
    gridFull = createGrid(frame, GRID_NX, GRID_NY);
    gridQuick = createGrid(frame, GRID_NX / 2, GRID_NY / 2);

    // The landing page links here as map.html?type=<plot type id>
    const requestedType = new URLSearchParams(window.location.search).get("type");
    const plotTypeSelect = document.getElementById("plotType");
    if (plotTypeSelect && Object.hasOwn(PLOT_TYPES, requestedType)) plotTypeSelect.value = requestedType;

    uiState = setupUI(document, handleUI, () => influencers.find(d => d.id === selectedInf));

    // remember what the initial (US) map was drawn for, so the first render doesn't redraw it
    lastMapKey = mapKey({ ...uiState, plotType: "temperature" });

    // Base field & first render
    await recomputeAndRender();

    // Add or select influencer on click
    svg.on("click", (event) => {
        const [mx, my] = d3.pointer(event, svg.node());
        // Avoid clicks on the panel side; we only react if inside frame
        if (mx < frame.x || mx > frame.x + frame.width || my < frame.y || my > frame.y + frame.height) {
            return;
        }
        // Check if click is near an existing influencer
        const hit = influencers.find(d => Math.hypot(d.x - mx, d.y - my) < HIT_RADIUS);
        if (hit) {
            selectedInf = hit.id;
            if (uiState.setSlidersFromInfluencer) uiState.setSlidersFromInfluencer(hit);
            // Update global uiState to match selected influencer
            INFLUENCER_PARAMS.forEach(k => { uiState[k] = hit[k]; });
            recomputeAndRender();
            return;
        }
        // Otherwise, add a new influencer with requested defaults
        const id = `inf-${Date.now()}`;
        const newInf = { id, x: mx, y: my, ...getPlotType(uiState.plotType).newInfluencer(uiState) };
        influencers.push(newInf);
        selectedInf = id;
        if (uiState.setSlidersFromInfluencer) uiState.setSlidersFromInfluencer(newInf);
        recomputeAndRender();
    });

    // Keyboard delete removes selected influencer (but not while focus is in a
    // form control, e.g. adjusting a slider or typing in the city search box)
    d3.select(window).on("keydown", (e) => {
        const t = e.target;
        const inFormControl = t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
        if ((e.key === "Delete" || e.key === "Backspace") && selectedInf && !inFormControl) {
            handleUI({ type: "deleteSelected" });
        }
    });

    // Clicking anywhere outside the map and outside the extrema popover closes
    // it and deselects the point (clicks on the map itself have their own
    // select/create/drag handling above, so they're excluded here).
    document.addEventListener("pointerdown", (e) => {
        if (!selectedInf) return;
        const popoverEl = document.getElementById("extremaPopover");
        const svgEl = svg.node();
        if (popoverEl && popoverEl.contains(e.target)) return;
        if (svgEl && svgEl.contains(e.target)) return;
        handleUI({ type: "deselect" });
    });
})().catch(err => console.error("Failed to initialize the map", err));

function updateExtremaPopover() {
    if (!uiState || !uiState.showExtremaPopover || !uiState.hideExtremaPopover) return;
    const inf = selectedInf && influencers.find(d => d.id === selectedInf);
    if (!inf) { uiState.hideExtremaPopover(); return; }
    uiState.showExtremaPopover();
}

// First-run guidance: shown until the map has at least one point.
function updateMapHint() {
    const hint = document.getElementById("mapHint");
    if (hint) hint.hidden = influencers.length > 0;
}

function handleUI(msg) {
    if (msg.type === "params") {
        // If an influencer is selected, update its parameters in real time
        if (selectedInf) {
            const inf = influencers.find(d => d.id === selectedInf);
            if (inf) INFLUENCER_PARAMS.forEach(k => { inf[k] = msg.state[k]; });
        }
        // Only update the properties of uiState, not the whole object
        Object.keys(msg.state).forEach(k => { uiState[k] = msg.state[k]; });
        recomputeAndRender();
    } else if (msg.type === "download") {
        // Export in current mode
        downloadSVG(svg, exportFileName("svg"), uiState.bwMode)
            .catch(err => console.error("SVG export failed", err));
    } else if (msg.type === "downloadImage") {
        // Rasterized image export (PNG)
        downloadImage(svg, exportFileName("png"), uiState.bwMode, 'image/png', 2)
            .catch(err => console.error("PNG export failed", err));
    } else if (msg.type === "newMap") {
        // Fresh start: clear extrema; the UI has already re-rolled the noise seed
        influencers = [];
        selectedInf = null;
        Object.keys(msg.state).forEach(k => { uiState[k] = msg.state[k]; });
        recomputeAndRender();
    } else if (msg.type === "interaction") {
        // A slider drag started or ended; redraw at full resolution when it ends
        interactionActive = !!msg.active;
        if (!interactionActive) recomputeAndRender();
    } else if (msg.type === "plotType") {
        // Switched plot type: start a fresh map in that mode (the UI re-rolled the noise seed)
        influencers = [];
        selectedInf = null;
        Object.keys(msg.state).forEach(k => { uiState[k] = msg.state[k]; });
        recomputeAndRender();
    } else if (msg.type === "deselect") {
        selectedInf = null;
        recomputeAndRender();
    } else if (msg.type === "deleteSelected") {
        if (selectedInf) {
            influencers = influencers.filter(d => d.id !== selectedInf);
            selectedInf = null;
        }
        recomputeAndRender();
    } else if (msg.type === "exportSettings") {
        downloadSettings(buildSettings(uiState, influencers), getPlotType(uiState.plotType).settingsFileName)
            .catch(err => console.error("Saving the map failed", err));
    } else if (msg.type === "importSettings") {
        const parsed = parseSettings(msg.data, { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 });
        if (!parsed) return;
        influencers = parsed.influencers;
        selectedInf = null;
        if (uiState.applyState) uiState.applyState(parsed.params);
        else recomputeAndRender();
    }
}

// e.g. "us-isotherms.svg", or "us-isotherms-bw.png" in black-and-white mode
function exportFileName(ext) {
    return `${getPlotType(uiState.plotType).exportBaseName}${uiState.bwMode ? "-bw" : ""}.${ext}`;
}

// Identifies how the basemap must be drawn for a given state
function mapKey(state) {
    const pt = getPlotType(state.plotType);
    return [pt.basemap, !!state.bwMode, pt.paperColor ? pt.paperColor(state) : ""].join("|");
}

// Grid cells represent more ground on the half-resolution grid: river and pond sizes,
// counted in cells, scale by this factor
function cellScale(grid) {
    return (grid.nx * grid.ny) / (GRID_NX * GRID_NY);
}

// "Elevations on this map: 812–1771 ft" - helps pick a water level that floods something
function updateElevationRangeHint(values, units) {
    const hint = document.getElementById("elevRangeHint");
    if (!hint) return;
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < values.length; k++) { const v = values[k]; if (v < lo) lo = v; if (v > hi) hi = v; }
    hint.textContent = `Elevations on this map: ${Math.round(lo)}–${Math.round(hi)} ${units}.`;
}

// "Deepest point on this map: 112 ft" (depth maps)
function updateDepthHint(values, units) {
    const hint = document.getElementById("depthHint");
    if (!hint) return;
    let hi = 0;
    for (let k = 0; k < values.length; k++) if (values[k] > hi) hi = values[k];
    hint.textContent = `Deepest point on this map: ${Math.round(hi)} ${units}.`;
}

// Bottom-center legend for topographic maps: scale bar and contour interval note
function buildLegend(plotType, state) {
    if (!plotType.legendNote) return null;
    const bar = state.showScaleBar ? niceScaleBar(state.mapWidth, frame.width) : null;
    return {
        note: state.showIntervalNote ? plotType.legendNote(state) : null,
        scaleBar: bar ? { bar, unitName: (DISTANCE_UNITS[state.mapWidthUnit] || DISTANCE_UNITS.mi).name } : null,
        paper: plotType.paperColor(state),
    };
}

async function recomputeAndRender() {
    const plotType = getPlotType(uiState.plotType);
    // Set a custom property on the SVG for UI rendering
    svg.node().__bwMode = uiState.bwMode;
    // 1) Redraw the basemap only if the plot type's basemap, B&W mode, or paper color changed
    // (redrawing the whole map causes a visible flash)
    const key = mapKey(uiState);
    if (groups == null || key !== lastMapKey) {
        svg.selectAll("#g-map, #g-contours, #g-rivers, #g-labels, #g-extrema, #g-frame, #g-cities, #g-influencers, #g-annotations").remove();
        ({ projection, groups, frame } = await drawMap(svg, {
            width, height, margin, bwMode: uiState.bwMode,
            basemap: plotType.basemap, paperColor: plotType.paperColor ? plotType.paperColor(uiState) : undefined
        }));
        lastMapKey = key;
    }

    // Quick, half-resolution redraws while dragging on topographic and depth maps (they are the slow ones)
    const grid = interactionActive && plotType.quickRedraw ? gridQuick : gridFull;

    // 2) Base field
    baseValues = plotType.computeBaseField(frame, grid, uiState);

    // 3) Add influencers
    currentValues = baseValues.slice();
    applyInfluencers(currentValues, grid, influencers, { cutoff: plotType.influencerCutoff || null });
    if (plotType.finishField) plotType.finishField(currentValues, grid, uiState);
    if (plotType.id === "topographic") updateElevationRangeHint(currentValues, uiState.units);
    if (plotType.id === "depth") updateDepthHint(currentValues, uiState.units);

    // 4) Draw contours (and labels)
    const { gCities, gInfluencers, gAnnotations } = groups;

    // Shared collision layout: reserve city dot footprints first so isotherm
    // number labels route around them, then isotherm labels reserve their own
    // spots, then city name labels are placed last around whatever's left.
    const layout = createLabelLayout();
    // Cities only exist on the US basemap
    const cityPositions = plotType.basemap === "us"
        ? getCityPositions(projection, new Set(uiState.cities || []), US_CITIES)
        : [];
    reserveCityDots(layout, cityPositions);

    const annotationOpts = {
        showAxes: uiState.showAxes,
        showCompass: uiState.showCompass,
        bwMode: uiState.bwMode,
        color: plotType.annotationColor(uiState),
        legend: buildLegend(plotType, uiState)
    };
    // Keep contour labels off the axes, compass, and legend (topographic maps)
    if (plotType.reserveAnnotationSpace) annotationFootprints(frame, annotationOpts).forEach(box => layout.reserve(box));

    // Lakes (topographic maps, shown whenever water is on): hollows at least one contour
    // interval deep fill up to their spill point
    let lakes = null, hydro = null;
    if (plotType.id === "topographic" && uiState.showWater && Number.isFinite(+uiState.waterLevel)) {
        const minDepth = plotType.contourStep(uiState);
        // With rivers on, shallow hollows that a river flows through also fill (ponds)
        const keep = uiState.showRivers ? lakeOrPond(minDepth, riverThreshold(uiState.riverAmount) * cellScale(grid), currentValues, grid.nx, grid.ny) : null;
        hydro = computeLakes(currentValues, grid.nx, grid.ny, { waterLevel: +uiState.waterLevel, minDepth, keep });
        const { lakes: list, levelAt } = hydro;
        lakes = { count: list.length, levelAt, shoreField: list.length ? lakeShoreField(currentValues, grid.nx, grid.ny, levelAt) : null };
    }

    // Peak and pit markers with spot heights (topographic maps). Placed before contour
    // labels so those route around them. Only summits rising (or pits sinking) at least
    // one contour interval from their surroundings are marked.
    if (groups.gExtrema) {
        const items = [];
        if ((plotType.markExtrema || plotType.spotMarkers) && (uiState.showPeaks || uiState.showPits)) {
            const { peaks, pits } = findExtrema(currentValues, grid.nx, grid.ny, { minProminence: plotType.contourStep(uiState) });
            const toItem = kind => p => ({ x: grid.xs[p.i], y: grid.ys[p.j], value: p.value, kind });
            // Depth maps choose their own markers (deepest spots and shoals)
            if (plotType.spotMarkers) {
                items.push(...plotType.spotMarkers({ peaks, pits }, uiState).map(p => toItem(p.kind)(p)));
            } else {
                // With underwater features hidden, skip markers below the main water or a lake's surface
                const hideUnder = hydro && uiState.showUnderwater === false;
                const dry = p => !hideUnder || !(p.value < hydro.seaLevel || hydro.levelAt[p.j * grid.nx + p.i] > p.value);
                if (uiState.showPeaks) items.push(...peaks.filter(dry).map(toItem("peak")));
                if (uiState.showPits) items.push(...pits.filter(dry).map(toItem("pit")));
            }
        }
        renderSpotHeights(groups.gExtrema, items, layout, {
            color: plotType.annotationColor(uiState),
            paper: plotType.paperColor ? plotType.paperColor(uiState) : "#fff",
            frame
        });
    }

    const { shorelines } = renderContours(svg, groups, frame, grid, currentValues, {
        step: plotType.contourStep(uiState),
        fillBands: plotType.showBands(uiState),
        bwMode: uiState.bwMode,
        labelSpacing: uiState.labelSpacing,
        layout,
        style: plotType.contourStyle(uiState, { lakes })
    });

    // Rivers (topographic maps with water): wherever enough water collects on its way
    // downhill, through lakes and out of their spill points, to the main water or the map edge
    if (groups.gRivers) {
        let paths = [];
        if (hydro && uiState.showRivers) {
            // River thresholds count grid cells: scale them on the half-resolution grid
            const threshold = riverThreshold(uiState.riverAmount) * cellScale(grid);
            // Same grid -> pixel mapping as the contours (sample i sits at i + 0.5 of nx cells)
            const toPx = (i, j) => [frame.x + (i + 0.5) * frame.width / grid.nx, frame.y + (j + 0.5) * frame.height / grid.ny];
            toPx.nx = grid.nx;
            paths = riverPaths(computeRivers(currentValues, grid.nx, grid.ny, hydro, { threshold }), toPx, threshold, shorelines);
        }
        const sel = groups.gRivers.selectAll("path.river").data(paths);
        sel.enter().append("path").attr("class", "river").attr("fill", "none")
            // Flat ends, so a river ending at a shoreline doesn't overhang into the water
            .attr("stroke-linecap", "butt").attr("stroke-linejoin", "round")
            .merge(sel)
            .attr("d", p => p.d)
            .attr("stroke", uiState.bwMode ? "#000" : WATER_COLORS.river)
            .attr("stroke-width", p => (uiState.bwMode ? Math.max(1.1, p.width) : p.width))
            // Dash-dot in black and white, so rivers can't be mistaken for contour lines
            .attr("stroke-dasharray", uiState.bwMode ? "6 2 1.5 2" : null);
        sel.exit().remove();
    }

    // Orientation aids (x/y axis indicator, compass rose) and, on topographic maps,
    // the scale bar and contour interval note
    renderAnnotations(gAnnotations, frame, annotationOpts);

    // City markers, placed via the real projection so they align with the state boundaries
    renderCities(gCities, cityPositions, frame, layout, {
        showNames: uiState.showCityNames,
        bwMode: uiState.bwMode
    });

    // 5) Draw influencers
    drawInfluencers(gInfluencers, influencers, selectedInf, (id) => {
        selectedInf = id;
        // When selecting an influencer, update sliders to its params
        const inf = influencers.find(d => d.id === id);
        if (uiState.setSlidersFromInfluencer && inf) uiState.setSlidersFromInfluencer(inf);
    }, (id, x, y) => {
        const inf = influencers.find(d => d.id === id);
        if (!inf) return;
        inf.x = x; inf.y = y;
        recomputeAndRender();
    }, (active) => {
        // Quick redraws while a point is dragged; full resolution when it's let go
        interactionActive = active;
        if (!active) recomputeAndRender();
    });

    updateExtremaPopover();
    updateMapHint();
}
