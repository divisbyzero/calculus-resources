// ui.js
import * as d3 from "d3";

export function setupUI(doc, onChange) {
  const ids = ["amp", "sigx", "sigy", "theta", "step", "beta", "noise"];
  const spans = { amp: "ampVal", sigx: "sigxVal", sigy: "sigyVal", theta: "thetaVal", step: "stepVal", beta: "betaVal", noise: "noiseVal" };
  const state = {
    amp: +doc.getElementById("amp").value,
    sigx: +doc.getElementById("sigx").value,
    sigy: +doc.getElementById("sigy").value,
    theta: +doc.getElementById("theta").value,
    step: +doc.getElementById("step").value,
    beta: +doc.getElementById("beta").value,
    noise: +doc.getElementById("noise").value,
    fillBands: doc.getElementById("fillToggle").checked,
  };
  ids.forEach(id => (doc.getElementById(spans[id]).textContent = state[id]));

  ids.forEach(id => {
    doc.getElementById(id).addEventListener("input", e => {
      state[id] = id === "noise" ? +e.target.value : +e.target.value;
      doc.getElementById(spans[id]).textContent = state[id];
      onChange({ type: "params", state: { ...state } });
    });
  });
  doc.getElementById("fillToggle").addEventListener("change", e => {
    state.fillBands = !!e.target.checked;
    onChange({ type: "params", state: { ...state } });
  });

  doc.getElementById("reset").addEventListener("click", () => onChange({ type: "reset" }));
  doc.getElementById("download").addEventListener("click", () => onChange({ type: "download" }));

  return state;
}

export function drawInfluencers(g, influencers, selectId, onSelect, onDrag) {
  const sel = g.selectAll("g.inf").data(influencers, d => d.id);
  const enter = sel.enter().append("g").attr("class", "inf").style("cursor", "move");

  enter.append("ellipse")
    .attr("class", "inf-ellipse")
    .attr("fill", "none")
    .attr("stroke", "#a6da95")
    .attr("stroke-dasharray", "4 2")
    .attr("stroke-width", 1.2)
    .attr("opacity", 0.9);

  enter.append("circle")
    .attr("r", 4)
    .attr("fill", "#a6da95")
    .attr("stroke", "#0b0d11")
    .attr("stroke-width", 1);

  enter.append("text")
    .attr("y", -8)
    .attr("text-anchor", "middle")
    .attr("font-size", 11)
    .attr("fill", "#a6da95");

  const merged = enter.merge(sel);

  merged
    .attr("transform", d => `translate(${d.x},${d.y}) rotate(${d.theta || 0})`)
    .classed("selected", d => d.id === selectId);

  merged.select("ellipse")
    .attr("rx", d => (d.sigx || 1) * 2)
    .attr("ry", d => (d.sigy || 1) * 2);

  merged.select("text")
    .text(d => `${d.amp >= 0 ? "+" : ""}${d.amp}°F`);

  merged.call(d3.drag()
    .on("start", (event, d) => onSelect(d.id))
    .on("drag", (event, d) => onDrag(d.id, event.x, event.y))
  );

  sel.exit().remove();
}
