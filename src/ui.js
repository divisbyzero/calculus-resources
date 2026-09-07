import * as d3 from "d3";
import { US_CITIES } from "./cityData.js";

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
        showAxes: !!doc.getElementById("axesToggle")?.checked,
        showCompass: !!doc.getElementById("compassToggle")?.checked,
        showCityNames: !!doc.getElementById("showCityNames")?.checked,
        cities: [],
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

    const axesToggleEl = doc.getElementById("axesToggle");
    if (axesToggleEl) axesToggleEl.addEventListener("change", e => {
        state.showAxes = !!e.target.checked;
        onChange({ type: "params", state: { ...state } });
    });

    const compassToggleEl = doc.getElementById("compassToggle");
    if (compassToggleEl) compassToggleEl.addEventListener("change", e => {
        state.showCompass = !!e.target.checked;
        onChange({ type: "params", state: { ...state } });
    });

    const showCityNamesEl = doc.getElementById("showCityNames");
    if (showCityNamesEl) showCityNamesEl.addEventListener("change", e => {
        state.showCityNames = !!e.target.checked;
        onChange({ type: "params", state: { ...state } });
    });

    // Cities picker: build the checklist once, wire the dialog open/close/search/clear
    const cityChecklistEl = doc.getElementById("cityChecklist");
    if (cityChecklistEl) {
        // With grid-auto-flow: column, a fixed row count makes entries run down
        // column 1 then down column 2, instead of alternating left/right per row.
        cityChecklistEl.style.gridTemplateRows = `repeat(${Math.ceil(US_CITIES.length / 2)}, auto)`;
        US_CITIES.forEach(city => {
            const row = doc.createElement("label");
            row.className = "city-row";
            row.dataset.cityName = city.name.toLowerCase();
            const cb = doc.createElement("input");
            cb.type = "checkbox";
            cb.value = city.name;
            cb.addEventListener("change", () => {
                const set = new Set(state.cities);
                if (cb.checked) set.add(city.name); else set.delete(city.name);
                state.cities = Array.from(set);
                onChange({ type: "params", state: { ...state } });
            });
            row.appendChild(cb);
            row.appendChild(doc.createTextNode(" " + city.name));
            cityChecklistEl.appendChild(row);
        });
    }

    const citiesDialogEl = doc.getElementById("citiesDialog");
    const addCitiesBtn = doc.getElementById("addCitiesBtn");
    if (addCitiesBtn && citiesDialogEl) {
        addCitiesBtn.addEventListener("click", () => citiesDialogEl.showModal());
    }
    const citiesDoneBtn = doc.getElementById("citiesDone");
    if (citiesDoneBtn && citiesDialogEl) {
        citiesDoneBtn.addEventListener("click", () => citiesDialogEl.close());
    }
    const citiesSelectAllBtn = doc.getElementById("citiesSelectAll");
    if (citiesSelectAllBtn && cityChecklistEl) {
        citiesSelectAllBtn.addEventListener("click", () => {
            state.cities = US_CITIES.map(c => c.name);
            cityChecklistEl.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = true; });
            onChange({ type: "params", state: { ...state } });
        });
    }
    const citiesClearBtn = doc.getElementById("citiesClear");
    if (citiesClearBtn && cityChecklistEl) {
        citiesClearBtn.addEventListener("click", () => {
            state.cities = [];
            cityChecklistEl.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
            onChange({ type: "params", state: { ...state } });
        });
    }
    const citySearchEl = doc.getElementById("citySearch");
    if (citySearchEl && cityChecklistEl) {
        citySearchEl.addEventListener("input", () => {
            const q = citySearchEl.value.trim().toLowerCase();
            cityChecklistEl.querySelectorAll(".city-row").forEach(row => {
                row.style.display = row.dataset.cityName.includes(q) ? "" : "none";
            });
        });
    }

    doc.getElementById("reset").addEventListener("click", () => onChange({ type: "reset" }));
    doc.getElementById("download").addEventListener("click", () => onChange({ type: "download" }));
    const imgBtn = doc.getElementById("downloadImage");
    if (imgBtn) imgBtn.addEventListener("click", () => onChange({ type: "downloadImage" }));

    const newMapBtn = doc.getElementById("newMap");
    if (newMapBtn) newMapBtn.addEventListener("click", () => onChange({ type: "newMap" }));

    const exportSettingsBtn = doc.getElementById("exportSettings");
    if (exportSettingsBtn) exportSettingsBtn.addEventListener("click", () => onChange({ type: "exportSettings" }));

    const importSettingsBtn = doc.getElementById("importSettings");
    const importSettingsFile = doc.getElementById("importSettingsFile");
    if (importSettingsBtn && importSettingsFile) {
        importSettingsBtn.addEventListener("click", () => importSettingsFile.click());
        importSettingsFile.addEventListener("change", (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const data = JSON.parse(reader.result);
                    onChange({ type: "importSettings", data });
                } catch (err) {
                    console.error("Failed to parse settings file", err);
                    alert("Could not read that settings file. Make sure it's a JSON file exported from this tool.");
                }
                importSettingsFile.value = ""; // allow re-importing the same file
            };
            reader.readAsText(file);
        });
    }

    // Apply an imported params object to the sliders/checkboxes and push it through onChange.
    // Only recognized, finite/boolean values are applied; unknown or malformed keys are ignored.
    function applyState(newState) {
        if (!newState || typeof newState !== "object") return;
        const numericKeys = ["amp", "sigx", "sigy", "theta", "step", "beta", "tmin", "noise", "labelSpacing", "noiseSeed"];
        numericKeys.forEach(k => {
            if (!(k in newState) || !Number.isFinite(+newState[k])) return;
            state[k] = +newState[k];
            const input = doc.getElementById(k);
            if (input) input.value = state[k];
            const spanId = spans[k] || (k === "labelSpacing" ? "labelSpacingVal" : null);
            const spanEl = spanId && doc.getElementById(spanId);
            if (spanEl) spanEl.textContent = state[k];
        });
        if ("bwMode" in newState) {
            state.bwMode = !!newState.bwMode;
            const bw = doc.getElementById("bwToggle");
            if (bw) bw.checked = state.bwMode;
        }
        if ("fillBands" in newState) state.fillBands = !!newState.fillBands;
        if ("showAxes" in newState) {
            state.showAxes = !!newState.showAxes;
            const el = doc.getElementById("axesToggle");
            if (el) el.checked = state.showAxes;
        }
        if ("showCompass" in newState) {
            state.showCompass = !!newState.showCompass;
            const el = doc.getElementById("compassToggle");
            if (el) el.checked = state.showCompass;
        }
        if ("showCityNames" in newState) {
            state.showCityNames = !!newState.showCityNames;
            const el = doc.getElementById("showCityNames");
            if (el) el.checked = state.showCityNames;
        }
        if (Array.isArray(newState.cities)) {
            state.cities = newState.cities.filter(name => typeof name === "string");
            const set = new Set(state.cities);
            const cityChecklistEl = doc.getElementById("cityChecklist");
            if (cityChecklistEl) {
                cityChecklistEl.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                    cb.checked = set.has(cb.value);
                });
            }
        }
        onChange({ type: "params", state: { ...state } });
    }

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

    // The amp/sigx/sigy/theta sliders live inside the extrema popover, which is
    // only shown while a point is selected, so they don't need their own
    // enabled/disabled styling - just the "Clear Points" button.
    function setInfluencerControlsEnabled(enabled) {
        const resetBtn = doc.getElementById('reset');
        if (resetBtn) resetBtn.disabled = !enabled;
    }
    setInfluencerControlsEnabled(false);

    // Generic dropdown-style popover: opens anchored below its trigger button,
    // closes on outside click, on Escape, or when toggled again.
    function wireMenuPopover(triggerId, popoverId) {
        const trigger = doc.getElementById(triggerId);
        const popover = doc.getElementById(popoverId);
        if (!trigger || !popover) return;
        const close = () => { popover.hidden = true; };
        const open = () => {
            const rect = trigger.getBoundingClientRect();
            popover.hidden = false;
            popover.style.left = "auto";
            popover.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
            popover.style.top = `${rect.bottom + 6}px`;
        };
        trigger.addEventListener("click", (e) => {
            e.stopPropagation();
            if (popover.hidden) open(); else close();
        });
        doc.addEventListener("click", (e) => {
            if (!popover.hidden && !popover.contains(e.target) && e.target !== trigger) close();
        });
        doc.addEventListener("keydown", (e) => {
            if (e.key === "Escape") close();
        });
    }
    wireMenuPopover("settingsBtn", "settingsPopover");
    wireMenuPopover("fileBtn", "fileMenu");

    const extremaCloseBtn = doc.getElementById("extremaClose");
    if (extremaCloseBtn) extremaCloseBtn.addEventListener("click", () => onChange({ type: "deselect" }));
    const deletePointBtn = doc.getElementById("deletePoint");
    if (deletePointBtn) deletePointBtn.addEventListener("click", () => onChange({ type: "deleteSelected" }));

    // Position the extrema popover near a map point (in page/client coordinates),
    // clamped so it stays fully inside the viewport.
    function showExtremaPopover(clientX, clientY) {
        const pop = doc.getElementById("extremaPopover");
        if (!pop) return;
        pop.hidden = false;
        const margin = 12;
        const w = pop.offsetWidth || 230;
        const h = pop.offsetHeight || 220;
        let left = clientX + 16;
        let top = clientY - h / 2;
        if (left + w > window.innerWidth - margin) left = clientX - w - 16;
        if (left < margin) left = margin;
        if (top < margin) top = margin;
        if (top + h > window.innerHeight - margin) top = window.innerHeight - h - margin;
        pop.style.right = "auto";
        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;
    }
    function hideExtremaPopover() {
        const pop = doc.getElementById("extremaPopover");
        if (pop) pop.hidden = true;
    }

    return {
        ...state, setSlidersFromInfluencer, setInfluencerControlsEnabled, applyState,
        showExtremaPopover, hideExtremaPopover
    };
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
