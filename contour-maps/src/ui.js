import * as d3 from "d3";
import { US_CITIES } from "./cityData.js";
import { INFLUENCER_PARAMS, randomSeed } from "./utils.js";
import { DEFAULT_PLOT_TYPE, PLOT_TYPES } from "./plotTypes.js";
import { DISTANCE_UNITS, MATCHING_DISTANCE_UNIT } from "./scaleBar.js";

export function setupUI(doc, onChange, getSelectedInfluencer) {
    const ids = ["amp", "sigx", "sigy", "theta", "step", "beta", "tmin", "noise",
        "elevBase", "riseNS", "riseEW", "roughness", "indexEvery", "riverAmount", "jaggedness", "cliffHeight", "canyonDepth",
        "canyonWidth", "volcanoHeight", "craterWidth", "passHeight", "passDepth", "maxDepth", "depthRelief",
        "dropoffHeight", "channelDepth"];
    const spans = {
        amp: "ampVal", sigx: "sigxVal", sigy: "sigyVal", theta: "thetaVal", step: "stepVal", beta: "betaVal", tmin: "tminVal", noise: "noiseVal",
        elevBase: "elevBaseVal", riseNS: "riseNSVal", riseEW: "riseEWVal", roughness: "roughnessVal", indexEvery: "indexEveryVal",
        riverAmount: "riverAmountVal", jaggedness: "jaggednessVal", cliffHeight: "cliffHeightVal", canyonDepth: "canyonDepthVal",
        canyonWidth: "canyonWidthVal", volcanoHeight: "volcanoHeightVal", craterWidth: "craterWidthVal",
        passHeight: "passHeightVal", passDepth: "passDepthVal", maxDepth: "maxDepthVal", depthRelief: "depthReliefVal",
        dropoffHeight: "dropoffHeightVal", channelDepth: "channelDepthVal"
    };
    const plotTypeSelect = doc.getElementById("plotType");
    let state = {
        plotType: plotTypeSelect && Object.hasOwn(PLOT_TYPES, plotTypeSelect.value) ? plotTypeSelect.value : DEFAULT_PLOT_TYPE,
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
        // Topographic maps
        terrainStyle: doc.getElementById("terrainStyle")?.value || "rolling",
        featureSize: +doc.getElementById("featureSize").value,
        jaggedness: +doc.getElementById("jaggedness").value,
        showCliff: !!doc.getElementById("cliffToggle")?.checked,
        cliffHeight: +doc.getElementById("cliffHeight").value,
        showCanyon: !!doc.getElementById("canyonToggle")?.checked,
        cliffVariant: 0,
        canyonVariant: 0,
        canyonDepth: +doc.getElementById("canyonDepth").value,
        canyonWidth: +doc.getElementById("canyonWidth").value,
        showVolcano: !!doc.getElementById("volcanoToggle")?.checked,
        volcanoHeight: +doc.getElementById("volcanoHeight").value,
        craterWidth: +doc.getElementById("craterWidth").value,
        volcanoVariant: 0,
        showPass: !!doc.getElementById("passToggle")?.checked,
        passHeight: +doc.getElementById("passHeight").value,
        passDepth: +doc.getElementById("passDepth").value,
        passVariant: 0,
        elevBase: +doc.getElementById("elevBase").value,
        riseNS: +doc.getElementById("riseNS").value,
        riseEW: +doc.getElementById("riseEW").value,
        roughness: +doc.getElementById("roughness").value,
        interval: +doc.getElementById("interval").value,
        indexEvery: +doc.getElementById("indexEvery").value,
        units: doc.querySelector('input[name="units"]:checked')?.value || "ft",
        colorStyle: doc.getElementById("colorStyle").value,
        showIntervalNote: !!doc.getElementById("intervalNoteToggle")?.checked,
        showWater: !!doc.getElementById("waterToggle")?.checked,
        waterLevel: +doc.getElementById("waterLevel").value,
        showRivers: !!doc.getElementById("riversToggle")?.checked,
        // Under the water: contour lines (true) or shaded by depth (false)
        showUnderwater: (doc.getElementById("underwaterStyle")?.value || "lines") === "lines",
        riverAmount: +doc.getElementById("riverAmount").value,
        showPeaks: !!doc.getElementById("peaksToggle")?.checked,
        showPits: !!doc.getElementById("pitsToggle")?.checked,
        mapWidth: +doc.getElementById("mapWidth").value,
        mapWidthUnit: doc.getElementById("mapWidthUnit").value,
        showScaleBar: !!doc.getElementById("scaleBarToggle")?.checked,
        // Depth maps
        waterBody: doc.getElementById("waterBody")?.value || "lake",
        landSide: doc.getElementById("landSide")?.value || "west",
        maxDepth: +(doc.getElementById("maxDepth")?.value ?? 100),
        depthRelief: +(doc.getElementById("depthRelief")?.value ?? 20),
        landStyle: doc.getElementById("landStyle")?.value || "lines",
        // Depth maps size the drop-off (their cliff) and channel (their canyon) for water
        dropoffHeight: +(doc.getElementById("dropoffHeight")?.value ?? 30),
        channelDepth: +(doc.getElementById("channelDepth")?.value ?? 30),
        cities: [],
        noiseSeed: randomSeed(),
    };
    // Dragging a slider with the pointer: report start and end, so the map can draw quickly
    // while it moves and in full detail when it's released
    let sliderDragActive = false;
    doc.addEventListener("pointerdown", e => {
        if (e.target && e.target.matches && e.target.matches('input[type="range"]')) {
            sliderDragActive = true;
            onChange({ type: "interaction", active: true });
        }
    });
    const endSliderDrag = () => {
        if (!sliderDragActive) return;
        sliderDragActive = false;
        onChange({ type: "interaction", active: false });
    };
    window.addEventListener("pointerup", endSliderDrag);
    window.addEventListener("pointercancel", endSliderDrag);

    // Expose a way to randomize noise seed
    function randomizeNoise() {
        state.noiseSeed = randomSeed();
        onChange({ type: "params", state: { ...state } });
    }

    // Show the controls and wording for the current plot type. Elements marked
    // data-plot-type="<id>" (or a space-separated list of ids) are shown only for those plot types.
    function applyPlotTypeUI() {
        const pt = PLOT_TYPES[state.plotType];
        if (plotTypeSelect) plotTypeSelect.value = pt.id;
        // Keep ?type=<id> in the address bar, so reloading or bookmarking the page keeps the map type
        const win = doc.defaultView;
        if (win && win.history && win.location) {
            const url = new URL(win.location.href);
            if (url.searchParams.get("type") !== pt.id) {
                url.searchParams.set("type", pt.id);
                win.history.replaceState(null, "", url);
            }
        }
        doc.querySelectorAll("[data-plot-type]").forEach(el => { el.hidden = !el.dataset.plotType.split(/\s+/).includes(pt.id); });
        const setText = (id, text) => { const el = doc.getElementById(id); if (el) el.textContent = text; };
        setText("extremaTitle", pt.text.popoverTitle);
        setText("ampLabelText", pt.text.ampLabel);
        setText("labelSpacingLabel", pt.text.labelSpacing);
        setText("mapHint", pt.text.mapHint);
        updateAmpSlider();
        updateUnitLabels();
        updateLandformRows();
        updateLandSideRow();
    }

    // The point's height/amplitude slider range depends on the plot type (and, for
    // topographic maps, on the contour interval)
    function updateAmpSlider() {
        const ampInput = doc.getElementById("amp");
        if (!ampInput) return;
        const range = PLOT_TYPES[state.plotType].ampSlider(state);
        ampInput.min = range.min;
        ampInput.max = range.max;
        ampInput.step = range.step;
    }

    // Feet / meters only change the unit names shown; the numbers stay as they are
    function updateUnitLabels() {
        doc.querySelectorAll(".unit-label").forEach(el => { el.textContent = state.units; });
        const ampUnit = doc.getElementById("ampUnit");
        if (ampUnit) ampUnit.textContent = state.plotType === "topographic" || state.plotType === "depth" ? ` ${state.units}` : "";
        // Base elevation moves in 5 ft or 1 m steps
        const elevBaseInput = doc.getElementById("elevBase");
        if (elevBaseInput) elevBaseInput.step = state.units === "m" ? 1 : 5;
        updateMapSizeHint();
    }

    // "Feature size: 4.26 mi" - the terrain's standard feature size (400 px across the
    // 940 px map) times the slider's percentage, in the map's distance unit
    function updateFeatureSizeLabel() {
        const val = doc.getElementById("featureSizeVal"), unit = doc.getElementById("featureSizeUnit");
        if (!val || !unit) return;
        const size = (400 / 940) * state.mapWidth * (state.featureSize / 100);
        val.textContent = String(+size.toPrecision(3));
        unit.textContent = (DISTANCE_UNITS[state.mapWidthUnit] || DISTANCE_UNITS.mi).short;
    }

    // "Map is 10 × 6.49 mi" - the frame's real-world size implied by the map width
    const MAP_ASPECT = 610 / 940; // frame height / width
    function updateMapSizeHint() {
        updateFeatureSizeLabel();
        const hint = doc.getElementById("mapSizeHint");
        if (!hint) return;
        const unit = (DISTANCE_UNITS[state.mapWidthUnit] || DISTANCE_UNITS.mi).short;
        const fmt = v => String(+v.toPrecision(3));
        hint.textContent = `Map is ${fmt(state.mapWidth)} × ${fmt(state.mapWidth * MAP_ASPECT)} ${unit}.`;
    }

    // Switching plot type starts a fresh map in that mode: points are cleared and the
    // noise pattern re-rolled; each mode keeps its own slider settings.
    if (plotTypeSelect) plotTypeSelect.addEventListener("change", () => {
        if (!Object.hasOwn(PLOT_TYPES, plotTypeSelect.value)) return;
        state.plotType = plotTypeSelect.value;
        state.noiseSeed = randomSeed();
        applyPlotTypeUI();
        onChange({ type: "plotType", state: { ...state } });
    });

    const intervalSelect = doc.getElementById("interval");
    if (intervalSelect) intervalSelect.addEventListener("change", () => {
        state.interval = +intervalSelect.value;
        updateAmpSlider();
        onChange({ type: "params", state: { ...state } });
    });
    const mapWidthUnitSelect = doc.getElementById("mapWidthUnit");
    doc.querySelectorAll('input[name="units"]').forEach(radio => radio.addEventListener("change", () => {
        if (!radio.checked) return;
        state.units = radio.value;
        // Keep the map's distance unit in the same system (miles <-> kilometers, feet <-> meters)
        state.mapWidthUnit = MATCHING_DISTANCE_UNIT[state.units][state.mapWidthUnit] || state.mapWidthUnit;
        if (mapWidthUnitSelect) mapWidthUnitSelect.value = state.mapWidthUnit;
        updateUnitLabels();
        onChange({ type: "params", state: { ...state } });
    }));
    const mapWidthInput = doc.getElementById("mapWidth");
    if (mapWidthInput) mapWidthInput.addEventListener("input", () => {
        const w = +mapWidthInput.value;
        if (!(w > 0) || !Number.isFinite(w)) { // keep the last valid width until the entry is valid
            const hint = doc.getElementById("mapSizeHint");
            if (hint) hint.textContent = "Enter a width greater than 0.";
            return;
        }
        state.mapWidth = w;
        updateMapSizeHint();
        onChange({ type: "params", state: { ...state } });
    });
    if (mapWidthUnitSelect) mapWidthUnitSelect.addEventListener("change", () => {
        state.mapWidthUnit = mapWidthUnitSelect.value;
        updateMapSizeHint();
        onChange({ type: "params", state: { ...state } });
    });
    const scaleBarToggle = doc.getElementById("scaleBarToggle");
    if (scaleBarToggle) scaleBarToggle.addEventListener("change", () => {
        state.showScaleBar = !!scaleBarToggle.checked;
        onChange({ type: "params", state: { ...state } });
    });
    const colorStyleSelect = doc.getElementById("colorStyle");
    if (colorStyleSelect) colorStyleSelect.addEventListener("change", () => {
        state.colorStyle = colorStyleSelect.value;
        onChange({ type: "params", state: { ...state } });
    });
    const intervalNoteToggle = doc.getElementById("intervalNoteToggle");
    if (intervalNoteToggle) intervalNoteToggle.addEventListener("change", () => {
        state.showIntervalNote = !!intervalNoteToggle.checked;
        onChange({ type: "params", state: { ...state } });
    });
    const waterToggle = doc.getElementById("waterToggle");
    const riversToggle = doc.getElementById("riversToggle");
    // Rivers need water to flow into (and lakes to flow through), so they need "Add water"
    const underwaterStyleSelect = doc.getElementById("underwaterStyle");
    function updateRiversAvailability() {
        if (riversToggle) riversToggle.disabled = !state.showWater;
        if (underwaterStyleSelect) underwaterStyleSelect.disabled = !state.showWater;
        const hint = doc.getElementById("riversHint");
        if (hint) hint.textContent = state.showWater
            ? "Fewer, larger rivers to the left; more, smaller streams to the right."
            : "Turn on \"Add water\" to show rivers.";
    }
    if (waterToggle) waterToggle.addEventListener("change", () => {
        state.showWater = !!waterToggle.checked;
        updateRiversAvailability();
        onChange({ type: "params", state: { ...state } });
    });
    if (underwaterStyleSelect) underwaterStyleSelect.addEventListener("change", () => {
        state.showUnderwater = underwaterStyleSelect.value === "lines";
        onChange({ type: "params", state: { ...state } });
    });
    if (riversToggle) riversToggle.addEventListener("change", () => {
        state.showRivers = !!riversToggle.checked;
        onChange({ type: "params", state: { ...state } });
    });
    const waterLevelInput = doc.getElementById("waterLevel");
    if (waterLevelInput) waterLevelInput.addEventListener("input", () => {
        const level = parseFloat(waterLevelInput.value);
        if (!Number.isFinite(level)) return; // keep the last valid level while typing
        state.waterLevel = level;
        onChange({ type: "params", state: { ...state } });
    });
    const peaksToggle = doc.getElementById("peaksToggle");
    if (peaksToggle) peaksToggle.addEventListener("change", () => {
        state.showPeaks = !!peaksToggle.checked;
        onChange({ type: "params", state: { ...state } });
    });
    const pitsToggle = doc.getElementById("pitsToggle");
    if (pitsToggle) pitsToggle.addEventListener("change", () => {
        state.showPits = !!pitsToggle.checked;
        onChange({ type: "params", state: { ...state } });
    });
    const terrainStyleSelect = doc.getElementById("terrainStyle");
    if (terrainStyleSelect) terrainStyleSelect.addEventListener("change", () => {
        state.terrainStyle = terrainStyleSelect.value;
        onChange({ type: "params", state: { ...state } });
    });
    const featureSizeInput = doc.getElementById("featureSize");
    if (featureSizeInput) featureSizeInput.addEventListener("input", () => {
        state.featureSize = +featureSizeInput.value;
        updateFeatureSizeLabel();
        onChange({ type: "params", state: { ...state } });
    });
    // Cliff, canyon, and volcano: a checkbox each, revealing its sliders when checked
    const landforms = [["cliffToggle", "showCliff", ["cliffHeightRow", "dropoffHeightRow"], "cliffVariant"],
        ["canyonToggle", "showCanyon", ["canyonDepthRow", "channelDepthRow", "canyonWidthRow"], "canyonVariant"],
        ["passToggle", "showPass", ["passHeightRow", "passDepthRow"], "passVariant"],
        ["volcanoToggle", "showVolcano", ["volcanoHeightRow", "craterWidthRow"], "volcanoVariant"]];
    // A landform's sliders show when it's checked, its checkbox is shown for this plot type
    // (depth maps have no mountain pass), and the slider is for this plot type (depth maps
    // have their own, smaller, drop-off and channel sliders)
    function updateLandformRows() {
        landforms.forEach(([toggleId, key, rowIds]) => {
            const toggle = doc.getElementById(toggleId);
            const available = !toggle || !toggle.closest("[hidden]");
            rowIds.forEach(rowId => {
                const row = doc.getElementById(rowId);
                if (!row) return;
                const forType = !row.dataset.plotType || row.dataset.plotType.split(/\s+/).includes(state.plotType);
                row.hidden = !state[key] || !available || !forType;
            });
        });
    }
    landforms.forEach(([toggleId, key, , variantKey]) => {
        const el = doc.getElementById(toggleId);
        if (el) el.addEventListener("change", () => {
            state[key] = !!el.checked;
            // Each time it's switched on, the feature takes a new random course
            if (state[key]) state[variantKey] = 1 + Math.floor(Math.random() * 1000000);
            updateLandformRows();
            onChange({ type: "params", state: { ...state } });
        });
    });
    // Depth maps: a lake or a coast (with the land on one side)
    const waterBodySelect = doc.getElementById("waterBody");
    const landSideSelect = doc.getElementById("landSide");
    function updateLandSideRow() {
        const row = doc.getElementById("landSideRow");
        if (row) row.hidden = state.waterBody !== "coast";
    }
    if (waterBodySelect) waterBodySelect.addEventListener("change", () => {
        state.waterBody = waterBodySelect.value;
        updateLandSideRow();
        onChange({ type: "params", state: { ...state } });
    });
    const landStyleSelect = doc.getElementById("landStyle");
    if (landStyleSelect) landStyleSelect.addEventListener("change", () => {
        state.landStyle = landStyleSelect.value;
        onChange({ type: "params", state: { ...state } });
    });
    if (landSideSelect) landSideSelect.addEventListener("change", () => {
        state.landSide = landSideSelect.value;
        onChange({ type: "params", state: { ...state } });
    });
    const randomizeTerrainBtn = doc.getElementById("randomizeTerrain");
    if (randomizeTerrainBtn) randomizeTerrainBtn.addEventListener("click", randomizeNoise);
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
            if (INFLUENCER_PARAMS.includes(id) && typeof getSelectedInfluencer === "function") {
                const inf = getSelectedInfluencer();
                if (inf) inf[id] = state[id];
            }
            onChange({ type: "params", state: { ...state } });
        });
    });
    // labelSpacing slider — always attach listener; only update span if present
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

    // Choosing an action in the File menu closes it, like a normal menu.
    function closeFileMenu() {
        const fileMenu = doc.getElementById("fileMenu");
        if (fileMenu) fileMenu.hidden = true;
    }

    doc.getElementById("download").addEventListener("click", () => { closeFileMenu(); onChange({ type: "download" }); });
    const imgBtn = doc.getElementById("downloadImage");
    if (imgBtn) imgBtn.addEventListener("click", () => { closeFileMenu(); onChange({ type: "downloadImage" }); });

    const newMapBtn = doc.getElementById("newMap");
    // New Map re-rolls the noise seed here, in the UI's own state, so later slider
    // changes (which send this state) keep the new pattern instead of reverting it.
    if (newMapBtn) newMapBtn.addEventListener("click", () => {
        state.noiseSeed = randomSeed();
        onChange({ type: "newMap", state: { ...state } });
    });

    const exportSettingsBtn = doc.getElementById("exportSettings");
    if (exportSettingsBtn) exportSettingsBtn.addEventListener("click", () => { closeFileMenu(); onChange({ type: "exportSettings" }); });

    const importSettingsBtn = doc.getElementById("importSettings");
    const importSettingsFile = doc.getElementById("importSettingsFile");
    if (importSettingsBtn && importSettingsFile) {
        importSettingsBtn.addEventListener("click", () => { closeFileMenu(); importSettingsFile.click(); });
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
        if (typeof newState.plotType === "string" && Object.hasOwn(PLOT_TYPES, newState.plotType)) {
            state.plotType = newState.plotType;
        }
        const numericKeys = ["amp", "sigx", "sigy", "theta", "step", "beta", "tmin", "noise", "labelSpacing", "noiseSeed",
            "elevBase", "riseNS", "riseEW", "roughness", "interval", "indexEvery", "mapWidth", "waterLevel", "riverAmount",
            "featureSize", "jaggedness", "cliffHeight", "canyonDepth", "cliffVariant", "canyonVariant",
            "canyonWidth", "volcanoHeight", "craterWidth", "volcanoVariant", "passHeight", "passDepth", "passVariant",
            "maxDepth", "depthRelief", "dropoffHeight", "channelDepth"];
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
        if (newState.terrainStyle === "rugged") {
            // "Rugged mountains" was removed: it is close to hills and valleys at ~50% jaggedness
            newState = { ...newState, terrainStyle: "rolling",
                jaggedness: Math.min(100, 50 + (Number.isFinite(+newState.jaggedness) ? +newState.jaggedness / 2 : 0)) };
            state.jaggedness = newState.jaggedness;
            const j = doc.getElementById("jaggedness"), jv = doc.getElementById("jaggednessVal");
            if (j) j.value = state.jaggedness;
            if (jv) jv.textContent = state.jaggedness;
        }
        if (typeof newState.terrainStyle === "string" && terrainStyleSelect
            && [...terrainStyleSelect.options].some(o => o.value === newState.terrainStyle)) {
            state.terrainStyle = newState.terrainStyle;
            terrainStyleSelect.value = state.terrainStyle;
        } else if (newState.plotType === "topographic" && !("terrainStyle" in newState)) {
            // Topographic maps saved before terrain styles existed used rolling hills
            state.terrainStyle = "rolling";
            if (terrainStyleSelect) terrainStyleSelect.value = "rolling";
            if (!("featureSize" in newState)) { state.featureSize = 100; if (featureSizeInput) featureSizeInput.value = 100; }
        }
        // Maps saved before the jaggedness slider existed had none
        if (newState.plotType === "topographic" && !("jaggedness" in newState)) {
            state.jaggedness = 0;
            const j = doc.getElementById("jaggedness"), jv = doc.getElementById("jaggednessVal");
            if (j) j.value = 0;
            if (jv) jv.textContent = 0;
        }
        if (newState.waterBody === "lake" || newState.waterBody === "coast") {
            state.waterBody = newState.waterBody;
            if (waterBodySelect) waterBodySelect.value = state.waterBody;
        }
        if (newState.landStyle === "lines" || newState.landStyle === "shaded") {
            state.landStyle = newState.landStyle;
            if (landStyleSelect) landStyleSelect.value = state.landStyle;
        }
        if (["west", "north", "east", "south"].includes(newState.landSide)) {
            state.landSide = newState.landSide;
            if (landSideSelect) landSideSelect.value = state.landSide;
        }
        if (newState.units === "ft" || newState.units === "m") {
            state.units = newState.units;
            doc.querySelectorAll('input[name="units"]').forEach(r => { r.checked = r.value === state.units; });
        }
        if (newState.colorStyle === "classic" || newState.colorStyle === "tint") {
            state.colorStyle = newState.colorStyle;
            if (colorStyleSelect) colorStyleSelect.value = state.colorStyle;
        }
        if ("showIntervalNote" in newState) {
            state.showIntervalNote = !!newState.showIntervalNote;
            if (intervalNoteToggle) intervalNoteToggle.checked = state.showIntervalNote;
        }
        if ("showWater" in newState) {
            state.showWater = !!newState.showWater;
            if (waterToggle) waterToggle.checked = state.showWater;
        }
        landforms.forEach(([toggleId, key, , variantKey]) => {
            // Topographic maps saved before these landforms existed have none of them
            if (!(key in newState) && newState.plotType !== "topographic") return;
            state[key] = !!newState[key];
            // Maps saved before variants existed used the original course (variant 0)
            if (newState.plotType === "topographic" && !(variantKey in newState)) state[variantKey] = 0;
            const el = doc.getElementById(toggleId);
            if (el) el.checked = state[key];
        });
        // Canyons saved before the width slider existed had the normal width
        if (newState.plotType === "topographic" && !("canyonWidth" in newState)) {
            state.canyonWidth = 100;
            const w = doc.getElementById("canyonWidth"), wv = doc.getElementById("canyonWidthVal");
            if (w) w.value = 100;
            if (wv) wv.textContent = 100;
        }
        updateLandformRows();
        if ("showUnderwater" in newState) {
            state.showUnderwater = !!newState.showUnderwater;
            if (underwaterStyleSelect) underwaterStyleSelect.value = state.showUnderwater ? "lines" : "shaded";
        }
        if ("showRivers" in newState) {
            state.showRivers = !!newState.showRivers;
            if (riversToggle) riversToggle.checked = state.showRivers;
        }
        updateRiversAvailability();
        // Maps saved before peaks and pits had separate checkboxes stored one "showExtrema" setting
        const legacyExtrema = "showExtrema" in newState ? !!newState.showExtrema : undefined;
        const peaks = "showPeaks" in newState ? !!newState.showPeaks : legacyExtrema;
        const pits = "showPits" in newState ? !!newState.showPits : legacyExtrema;
        if (peaks !== undefined) {
            state.showPeaks = peaks;
            if (peaksToggle) peaksToggle.checked = peaks;
        }
        if (pits !== undefined) {
            state.showPits = pits;
            if (pitsToggle) pitsToggle.checked = pits;
        }
        if (Object.hasOwn(DISTANCE_UNITS, newState.mapWidthUnit)) {
            state.mapWidthUnit = newState.mapWidthUnit;
            if (mapWidthUnitSelect) mapWidthUnitSelect.value = state.mapWidthUnit;
        }
        if ("showScaleBar" in newState) {
            state.showScaleBar = !!newState.showScaleBar;
            if (scaleBarToggle) scaleBarToggle.checked = state.showScaleBar;
        }
        applyPlotTypeUI();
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
        INFLUENCER_PARAMS.forEach(id => {
            const input = doc.getElementById(id);
            if (input) input.value = inf[id];
            const spanEl = doc.getElementById(spans[id]);
            if (spanEl) spanEl.textContent = inf[id];
            state[id] = inf[id];
        });
        // Do NOT call onChange here, just update UI and state
    }

    // Generic dropdown-style popover: opens anchored below its trigger button,
    // closes on outside click, on Escape, or when toggled again. Popovers wired
    // through this function also close each other, so only one is open at a time.
    const menuPopovers = [];
    function wireMenuPopover(triggerId, popoverId) {
        const trigger = doc.getElementById(triggerId);
        const popover = doc.getElementById(popoverId);
        if (!trigger || !popover) return;
        const close = () => { popover.hidden = true; };
        menuPopovers.push({ popover, close });
        const open = () => {
            menuPopovers.forEach(p => { if (p.popover !== popover) p.close(); });
            const rect = trigger.getBoundingClientRect();
            popover.hidden = false;
            // Right-align under the button, unless that would run off the left edge of the window
            const width = popover.offsetWidth;
            if (rect.right - width < 8) {
                popover.style.right = "auto";
                popover.style.left = "8px";
            } else {
                popover.style.left = "auto";
                popover.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
            }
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

    // The extrema popover is docked at a fixed spot (see #extremaPopover in
    // style.css) rather than tracking the point, so editing sliders never
    // covers the area around the point you're actually looking at.
    function showExtremaPopover() {
        const pop = doc.getElementById("extremaPopover");
        if (pop) pop.hidden = false;
    }
    function hideExtremaPopover() {
        const pop = doc.getElementById("extremaPopover");
        if (pop) pop.hidden = true;
    }

    applyPlotTypeUI();
    updateRiversAvailability();

    return {
        ...state, setSlidersFromInfluencer, applyState,
        showExtremaPopover, hideExtremaPopover
    };
}

// onDragState (optional): called with true when a point starts being dragged, false when released
export function drawInfluencers(g, influencers, selectId, onSelect, onDrag, onDragState = null) {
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
    merged.call(d3.drag()
        .on("start", (event, d) => {
            onSelect(d.id);
            if (onDragState) onDragState(true);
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
            if (onDragState) onDragState(false);
        })
    );

    sel.exit().remove();
}
