// main.js
import * as d3 from "d3";
import { drawMap } from "./map.js";
import { createGrid, computeBaseField, applyInfluencers } from "./field.js";
import { renderContours } from "./contours.js";
import { setupUI, drawInfluencers } from "./ui.js";
import { downloadSVG } from "./exporter.js";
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
// uiState will be an object with slider state and setSlidersFromInfluencer utility
(async function init() {
  ({ projection, geoPath, groups, frame } = await drawMap(svg, { width, height, margin }));

  // Grid placed over frame
  grid = createGrid(frame, 320, 200);

  // UI
  uiState = setupUI(document, handleUI, () => influencers.find(d => d.id === selectedInf));

  // Base field & first render
  recomputeAndRender();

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
    recomputeAndRender();
  });

  // Keyboard delete removes selected influencer
  d3.select(window).on("keydown", (e) => {
    if (e.key === "Delete" || e.key === "Backspace") {
      if (selectedInf) {
        influencers = influencers.filter(d => d.id !== selectedInf);
        selectedInf = null;
        recomputeAndRender();
      }
    }
  });
})();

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
        console.log("Updated selected influencer:", inf);
      }
    }
    // Only update the properties of uiState, not the whole object
    Object.keys(msg.state).forEach(k => { uiState[k] = msg.state[k]; });
    recomputeAndRender();
  } else if (msg.type === "reset") {
    influencers = [];
    selectedInf = null;
    recomputeAndRender();
  } else if (msg.type === "download") {
    // Export in current mode
    downloadSVG(svg, uiState.bwMode ? "us-isotherms-bw.svg" : "us-isotherms.svg", uiState.bwMode);
  }
}

function recomputeAndRender() {
  // Set a custom property on the SVG for UI rendering
  svg.node().__bwMode = uiState.bwMode;
  // 1) Redraw map if mode changed
  svg.selectAll("#g-map, #g-contours, #g-labels, #g-influencers").remove();
  ({ projection, geoPath, groups, frame } = drawMap(svg, { width, height, margin, bwMode: uiState.bwMode }));

  // 2) Base field
  baseValues = computeBaseField(frame, grid, { beta: uiState.beta, noiseAmp: uiState.noise, seed: uiState.noiseSeed });

  // 3) Add influencers
  currentValues = baseValues.slice();
  applyInfluencers(currentValues, grid, influencers);

  // 4) Draw contours (and labels)
  const { gContours, gLabels, gInfluencers } = groups;
  const { kmin, kmax, thresholds } = renderContours(svg, groups, frame, grid, currentValues, {
    step: uiState.step,
    fillBands: uiState.fillBands && !uiState.bwMode,
    bwMode: uiState.bwMode,
    labelSpacing: uiState.labelSpacing
  });

  // Legend (hide in B&W mode)
  const legendSel = d3.select("#legend");
  const legendTitle = document.getElementById("legendTitle");
  if (uiState.bwMode) {
    legendSel.html("");
    if (legendTitle) legendTitle.style.display = "none";
  } else {
    drawLegend(legendSel, thresholds, kmin, kmax);
    if (legendTitle) legendTitle.style.display = "";
  }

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
}

function drawLegend(sel, thresholds, tmin, tmax) {
  sel.html("");
  const frag = document.createDocumentFragment();
  const label = document.createElement("div");
  label.textContent = `${Math.round(tmin)} to ${Math.round(tmax)}`;
  label.style.fontSize = "12px";
  label.style.color = "#9aa1a9";
  frag.appendChild(label);

  const sw = document.createElement("div");
  sw.style.display = "grid";
  sw.style.gridTemplateColumns = "repeat(8, 1fr)";
  sw.style.gap = "4px";
  thresholds.forEach((t, i) => {
    if (i % Math.ceil(thresholds.length / 8) !== 0) return;
    const s = document.createElement("div");
    s.className = "swatch";
    s.title = `${t}`;
    s.style.background = tempColor(t, tmin, tmax);
    sw.appendChild(s);
  });
  frag.appendChild(sw);
  sel.node().appendChild(frag);
}
