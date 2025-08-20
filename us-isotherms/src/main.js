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

(async function init() {
  ({ projection, geoPath, groups, frame } = await drawMap(svg, { width, height, margin }));

  // Grid placed over frame
  grid = createGrid(frame, 320, 200);

  // UI
  uiState = setupUI(document, handleUI);

  // Base field & first render
  recomputeAndRender();

  // Add influencer on click into frame
  svg.on("click", (event) => {
    const [mx, my] = d3.pointer(event, svg.node());
    console.log("SVG click event:", { mx, my, frame });
    // Avoid clicks on the panel side; we only react if inside frame
    if (mx < frame.x || mx > frame.x + frame.width || my < frame.y || my > frame.y + frame.height) {
      console.log("Click outside frame");
      return;
    }

    // If click hits an existing influencer, selection is handled by drag start; otherwise add
    const id = `inf-${Date.now()}`;
    const newInf = {
      id, x: mx, y: my,
      amp: uiState.amp,
      sigx: uiState.sigx,
      sigy: uiState.sigy,
      theta: uiState.theta
    };
    console.log("Adding influencer:", newInf);
    influencers.push(newInf);
    selectedInf = id;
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
    uiState = msg.state;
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
    bwMode: uiState.bwMode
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
  label.textContent = `${Math.round(tmin)}°F to ${Math.round(tmax)}°F`;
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
    s.title = `${t}°F`;
    s.style.background = tempColor(t, tmin, tmax);
    sw.appendChild(s);
  });
  frag.appendChild(sw);
  sel.node().appendChild(frag);
}
