import * as d3 from "d3";

export function setupUI(doc, onChange, getSelectedInfluencer) {
    const ids = ["amp", "sigx", "sigy", "theta", "step", "beta", "tmin", "noise"];
    const spans = { amp: "ampVal", sigx: "sigxVal", sigy: "sigyVal", theta: "thetaVal", step: "stepVal", beta: "betaVal", tmin: "tminVal", noise: "noiseVal" };
    // Randomize noiseSeed on each load
    const randomSeed = () => Math.floor(Math.random() * 1000000);
    let state = {
        amp: +doc.getElementById("amp").value,
        sigx: +doc.getElementById("sigx").value,
        sigy: +doc.getElementById("sigy").value,
        theta: +doc.getElementById("theta").value,
        step: +doc.getElementById("step").value,
        labelSpacing: +doc.getElementById("labelSpacing").value,
        beta: +doc.getElementById("beta").value,
        tmin: +doc.getElementById("tmin").value,
        noise: +doc.getElementById("noise").value,
        fillBands: true,
        bwMode: !!doc.getElementById("bwToggle").checked,
        noiseSeed: randomSeed(),
    };
    // Expose a way to randomize noise seed
    function randomizeNoise() {
        state.noiseSeed = randomSeed();
        onChange({ type: "params", state: { ...state } });
    }
    ids.forEach(id => {
        const el = doc.getElementById(spans[id]);
        if (el) el.textContent = state[id];
    });

    ids.forEach(id => {
        const inputEl = doc.getElementById(id);
        if (!inputEl) return; // tolerate missing controls (migration differences)
        inputEl.addEventListener("input", e => {
            state[id] = +e.target.value;
            const spanEl = doc.getElementById(spans[id]);
            if (spanEl) spanEl.textContent = state[id];
            // If this is an influencer property, update the selected influencer directly
            if (["amp", "sigx", "sigy", "theta"].includes(id) && typeof getSelectedInfluencer === "function") {
                const inf = getSelectedInfluencer();
                if (inf) inf[id] = state[id];
            }
            onChange({ type: "params", state: { ...state } });
        });
    });
    // labelSpacing slider  always attach listener; only update span if present
    const labelSpan = doc.getElementById("labelSpacingVal");
    const labelInput = doc.getElementById("labelSpacing");
    if (labelInput) {
        if (labelSpan) labelSpan.textContent = labelInput.value;
        labelInput.addEventListener("input", e => {
            state.labelSpacing = +e.target.value;
            if (labelSpan) labelSpan.textContent = state.labelSpacing;
            onChange({ type: "params", state: { ...state } });
        });
    }
    // Add event for randomize noise button
    const btn = doc.getElementById("randomizeNoise");
    if (btn) btn.addEventListener("click", randomizeNoise);

    // Fill bands is always true unless B&W mode is selected

    doc.getElementById("bwToggle").addEventListener("change", e => {
        state.bwMode = !!e.target.checked;
        onChange({ type: "params", state: { ...state } });
    });

    doc.getElementById("reset").addEventListener("click", () => onChange({ type: "reset" }));
    doc.getElementById("download").addEventListener("click", () => onChange({ type: "download" }));
    const imgBtn = doc.getElementById("downloadImage");
    if (imgBtn) imgBtn.addEventListener("click", () => onChange({ type: "downloadImage" }));

    // Utility to set sliders from influencer params
    function setSlidersFromInfluencer(inf) {
        if (!inf) return;
        ["amp", "sigx", "sigy", "theta"].forEach(id => {
            const input = doc.getElementById(id);
            if (input) input.value = inf[id];
            const spanEl = doc.getElementById(spans[id]);
            if (spanEl) spanEl.textContent = inf[id];
            state[id] = inf[id];
        });
        // Do NOT call onChange here, just update UI and state
    }

    // Enable/disable the influencer controls (gray them out when disabled)
    const influencerIds = ["amp", "sigx", "sigy", "theta"];
    function setInfluencerControlsEnabled(enabled) {
        influencerIds.forEach(id => {
            const input = doc.getElementById(id);
            if (!input) return;
            input.disabled = !enabled;
            // also gently dim the label container if present
            const row = input.closest('.row');
            if (row) row.style.opacity = enabled ? '1.0' : '0.5';
        });
        // Also toggle the "Remove all extrema" reset button
        const resetBtn = doc.getElementById('reset');
        if (resetBtn) {
            resetBtn.disabled = !enabled;
            const parent = resetBtn.closest('.buttons') || resetBtn.closest('.row');
            if (parent) parent.style.opacity = enabled ? '1.0' : '0.5';
        }
    }

    // Default: no influencer on load => disable controls
    setInfluencerControlsEnabled(false);

    return { ...state, setSlidersFromInfluencer, setInfluencerControlsEnabled };
}

export function drawInfluencers(g, influencers, selectId, onSelect, onDrag) {
    // Detect B&W mode from parent SVG
    const svgEl = g.node().ownerSVGElement;
    const bwMode = svgEl && svgEl.__bwMode;

    const sel = g.selectAll("g.inf").data(influencers, d => d.id);
    const enter = sel.enter().append("g").attr("class", "inf").style("cursor", "move");

    enter.append("ellipse")
        .attr("class", "inf-ellipse")
        .attr("fill", "none")
        .attr("stroke", "#000")
        .attr("stroke-dasharray", "4 2")
        .attr("stroke-width", 1.2)
        .attr("opacity", 0.9);

    enter.append("circle")
        .attr("r", 4)
        .attr("fill", bwMode ? "#000" : "#a6da95")
        .attr("stroke", bwMode ? "#000" : "#0b0d11")
        .attr("stroke-width", 1);

    enter.append("text")
        .attr("y", -8)
        .attr("text-anchor", "middle")
        .attr("font-size", 11)
        .attr("fill", bwMode ? "#000" : "#a6da95");

    const merged = enter.merge(sel);

    merged
        .attr("transform", d => `translate(${d.x},${d.y}) rotate(${d.theta || 0})`)
        .classed("selected", d => d.id === selectId);

    merged.select("ellipse")
        .attr("rx", d => (d.sigx || 1) * 2)
        .attr("ry", d => (d.sigy || 1) * 2)
        .attr("stroke", "#000")
        .attr("opacity", d => d.id === selectId ? 0.9 : 0);

    merged.select("circle")
        .attr("fill", bwMode ? "#000" : "#a6da95")
        .attr("stroke", bwMode ? "#000" : "#0b0d11");

    merged.select("text")
        .attr("fill", bwMode ? "#000" : "#a6da95")
        .text(""); // Remove label text from influencer marker

    let dragOffset = {};
    const svg = g.node().ownerSVGElement;
    merged.call(d3.drag()
        .on("start", (event, d) => {
            onSelect(d.id);
            // Use SVG coordinates for pointer
            const [mx, my] = d3.pointer(event, svgEl);
            dragOffset[d.id] = {
                dx: d.x - mx,
                dy: d.y - my
            };
        })
        .on("drag", (event, d) => {
            const [mx, my] = d3.pointer(event, svgEl);
            const offset = dragOffset[d.id] || { dx: 0, dy: 0 };
            onDrag(d.id, mx + offset.dx, my + offset.dy);
        })
        .on("end", (event, d) => {
            delete dragOffset[d.id];
        })
    );

    sel.exit().remove();
}
