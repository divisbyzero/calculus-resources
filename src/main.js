import * as d3 from "d3";
import { drawMap } from "./map.js";
import { createGrid, computeBaseField, applyInfluencers } from "./field.js";
import { renderContours } from "./contours.js";
import { setupUI, drawInfluencers } from "./ui.js";
import { renderAnnotations } from "./annotations.js";
import { getCityPositions, reserveCityDots, renderCities } from "./cities.js";
import { US_CITIES } from "./cityData.js";
import { createLabelLayout } from "./labelLayout.js";
import { downloadSVG, downloadImage, downloadSettings } from "./exporter.js";
import { tempColor } from "./utils.js";

const svg = d3.select("#svgRoot");
const width = +svg.attr("viewBox").split(" ")[2];
const height = +svg.attr("viewBox").split(" ")[3];

const margin = { top: 10, right: 20, bottom: 10, left: 20 };

let projection, geoPath, groups, frame;
let grid, baseValues, currentValues;
let influencers = [];
let selectedInf = null;
let uiState;
let lastBW = undefined;

// uiState will be an object with slider state and setSlidersFromInfluencer utility
(async function init() {
    ({ projection, geoPath, groups, frame } = await drawMap(svg, { width, height, margin }));

    // Grid placed over frame
    grid = createGrid(frame, 320, 200);

    uiState = setupUI(document, handleUI, () => influencers.find(d => d.id === selectedInf));

    // remember current bwMode so we don't unnecessarily redraw the map on first render
    lastBW = uiState.bwMode;

    // Ensure influencer controls reflect current state (none at startup)
    if (uiState.setInfluencerControlsEnabled) uiState.setInfluencerControlsEnabled(influencers.length > 0);

    // Base field & first render
    await recomputeAndRender();

    // Add or select influencer on click
    svg.on("click", (event) => {
        const [mx, my] = d3.pointer(event, svg.node());
        // Avoid clicks on the panel side; we only react if inside frame
        if (mx < frame.x || mx > frame.x + frame.width || my < frame.y || my > frame.y + frame.height) {
            return;
        }
        // Check if click is near an existing influencer (within 10px)
        const hit = influencers.find(d => Math.hypot(d.x - mx, d.y - my) < 10);
        if (hit) {
            selectedInf = hit.id;
            if (uiState.setSlidersFromInfluencer) uiState.setSlidersFromInfluencer(hit);
            // Update global uiState to match selected influencer
            ["amp", "sigx", "sigy", "theta"].forEach(k => { uiState[k] = hit[k]; });
            recomputeAndRender();
            return;
        }
        // Otherwise, add a new influencer with requested defaults
        const id = `inf-${Date.now()}`;
        const newInf = {
            id, x: mx, y: my,
            amp: 10,
            sigx: 50,
            sigy: 50,
            theta: 0
        };
        influencers.push(newInf);
        selectedInf = id;
        if (uiState.setSlidersFromInfluencer) uiState.setSlidersFromInfluencer(newInf);
        if (uiState.setInfluencerControlsEnabled) uiState.setInfluencerControlsEnabled(true);
        recomputeAndRender();
    });

    // Keyboard delete removes selected influencer
    d3.select(window).on("keydown", (e) => {
        if ((e.key === "Delete" || e.key === "Backspace") && selectedInf) {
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
})();

// Convert a point in the SVG's own coordinate space (viewBox units) to page/
// client pixel coordinates, accounting for the SVG's responsive CSS scaling.
function svgToClient(x, y) {
    const svgEl = svg.node();
    const rect = svgEl.getBoundingClientRect();
    const vb = svgEl.viewBox.baseVal;
    const scaleX = rect.width / vb.width;
    const scaleY = rect.height / vb.height;
    return { clientX: rect.left + (x - vb.x) * scaleX, clientY: rect.top + (y - vb.y) * scaleY };
}

function updateExtremaPopover() {
    if (!uiState || !uiState.showExtremaPopover || !uiState.hideExtremaPopover) return;
    const inf = selectedInf && influencers.find(d => d.id === selectedInf);
    if (!inf) { uiState.hideExtremaPopover(); return; }
    const { clientX, clientY } = svgToClient(inf.x, inf.y);
    uiState.showExtremaPopover(clientX, clientY);
}

function handleUI(msg) {
    if (msg.type === "params") {
        // If an influencer is selected, update its parameters in real time
        if (selectedInf) {
            const inf = influencers.find(d => d.id === selectedInf);
            if (inf) {
                inf.amp = msg.state.amp;
                inf.sigx = msg.state.sigx;
                inf.sigy = msg.state.sigy;
                inf.theta = msg.state.theta;
            }
        }
        // Only update the properties of uiState, not the whole object
        Object.keys(msg.state).forEach(k => { uiState[k] = msg.state[k]; });
        recomputeAndRender();
    } else if (msg.type === "reset") {
        influencers = [];
        selectedInf = null;
        if (uiState.setInfluencerControlsEnabled) uiState.setInfluencerControlsEnabled(false);
        recomputeAndRender();
    } else if (msg.type === "download") {
        // Export in current mode
        downloadSVG(svg, uiState.bwMode ? "us-isotherms-bw.svg" : "us-isotherms.svg", uiState.bwMode);
    } else if (msg.type === "downloadImage") {
        // Rasterized image export (PNG)
        downloadImage(svg, uiState.bwMode ? "us-isotherms-bw.png" : "us-isotherms.png", uiState.bwMode, 'image/png', 2);
    } else if (msg.type === "newMap") {
        // Fresh start: clear extrema and re-roll the noise pattern, keep other settings as-is
        influencers = [];
        selectedInf = null;
        if (uiState.setInfluencerControlsEnabled) uiState.setInfluencerControlsEnabled(false);
        uiState.noiseSeed = Math.floor(Math.random() * 1000000);
        recomputeAndRender();
    } else if (msg.type === "deselect") {
        selectedInf = null;
        recomputeAndRender();
    } else if (msg.type === "deleteSelected") {
        if (selectedInf) {
            influencers = influencers.filter(d => d.id !== selectedInf);
            selectedInf = null;
            if (uiState.setInfluencerControlsEnabled) uiState.setInfluencerControlsEnabled(influencers.length > 0);
        }
        recomputeAndRender();
    } else if (msg.type === "exportSettings") {
        const settings = {
            type: "isotherm-generator-settings",
            version: 1,
            params: {
                step: uiState.step,
                tmin: uiState.tmin,
                beta: uiState.beta,
                noise: uiState.noise,
                noiseSeed: uiState.noiseSeed,
                labelSpacing: uiState.labelSpacing,
                bwMode: uiState.bwMode,
                fillBands: uiState.fillBands,
                showAxes: uiState.showAxes,
                showCompass: uiState.showCompass,
                showCityNames: uiState.showCityNames,
                cities: uiState.cities
            },
            influencers: influencers.map(({ id, x, y, amp, sigx, sigy, theta }) => ({ id, x, y, amp, sigx, sigy, theta }))
        };
        downloadSettings(settings, "isotherm-settings.json");
    } else if (msg.type === "importSettings") {
        const data = msg.data;
        if (!data || typeof data !== "object") return;
        influencers = Array.isArray(data.influencers)
            ? data.influencers.map((inf, idx) => ({
                id: (inf && inf.id) ? String(inf.id) : `inf-${Date.now()}-${idx}`,
                x: num(inf && inf.x, frame.x + frame.width / 2),
                y: num(inf && inf.y, frame.y + frame.height / 2),
                amp: num(inf && inf.amp, 10),
                sigx: num(inf && inf.sigx, 50),
                sigy: num(inf && inf.sigy, 50),
                theta: num(inf && inf.theta, 0)
            }))
            : [];
        selectedInf = null;
        if (uiState.setInfluencerControlsEnabled) uiState.setInfluencerControlsEnabled(influencers.length > 0);
        if (uiState.applyState) uiState.applyState(data.params || {});
        else recomputeAndRender();
    }
}

function num(v, fallback) {
    const n = +v;
    return Number.isFinite(n) ? n : fallback;
}

async function recomputeAndRender() {
    // Set a custom property on the SVG for UI rendering
    svg.node().__bwMode = uiState.bwMode;
    // 1) Redraw map only if B&W mode changed (redrawing the whole map causes a visible flash)
    const needMapRedraw = (groups == null) || (uiState.bwMode !== lastBW);
    if (needMapRedraw) {
        svg.selectAll("#g-map, #g-contours, #g-labels, #g-cities, #g-influencers, #g-annotations").remove();
        ({ projection, geoPath, groups, frame } = await drawMap(svg, { width, height, margin, bwMode: uiState.bwMode }));
        lastBW = uiState.bwMode;
    }

    // 2) Base field
    baseValues = computeBaseField(frame, grid, { beta: uiState.beta, noiseAmp: uiState.noise, seed: uiState.noiseSeed, tmin: uiState.tmin });

    // 3) Add influencers
    currentValues = baseValues.slice();
    applyInfluencers(currentValues, grid, influencers);

    // 4) Draw contours (and labels)
    const { gContours, gLabels, gCities, gInfluencers, gAnnotations } = groups;

    // Shared collision layout: reserve city dot footprints first so isotherm
    // number labels route around them, then isotherm labels reserve their own
    // spots, then city name labels are placed last around whatever's left.
    const layout = createLabelLayout();
    const cityPositions = getCityPositions(projection, new Set(uiState.cities || []), US_CITIES);
    reserveCityDots(layout, cityPositions);

    const { kmin, kmax, thresholds } = renderContours(svg, groups, frame, grid, currentValues, {
        step: uiState.step,
        fillBands: uiState.fillBands && !uiState.bwMode,
        bwMode: uiState.bwMode,
        labelSpacing: uiState.labelSpacing,
        layout
    });

    // Legend removed

    // Orientation aids (x/y axis indicator, compass rose)
    renderAnnotations(gAnnotations, frame, {
        showAxes: uiState.showAxes,
        showCompass: uiState.showCompass,
        bwMode: uiState.bwMode
    });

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
    });

    updateExtremaPopover();
}
