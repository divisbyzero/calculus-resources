// exporter.js

// Save a Blob to disk. Where the browser supports it (Chrome/Edge and other
// Chromium-based browsers), this opens the OS's native "Save As" dialog via
// the File System Access API, letting the user pick both the folder and the
// filename. Firefox, Safari, and mobile browsers don't implement that API, so
// there we fall back to the standard download-link technique - the browser
// saves the file itself (to its configured downloads location, honoring the
// suggested name), which is the most that's possible on the open web without
// that API. Either way the file always saves; only the picker UI differs.
async function saveBlob(blob, suggestedName, pickerTypes) {
    if (typeof window.showSaveFilePicker === "function") {
        try {
            const handle = await window.showSaveFilePicker({ suggestedName, types: pickerTypes });
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
            return;
        } catch (err) {
            if (err && err.name === "AbortError") return; // user cancelled the picker
            // Any other failure (e.g. picker unsupported despite the feature check): fall through
        }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = suggestedName;
    // Some browsers (notably Firefox) only honor clicks on links that are in the
    // document, and start the download asynchronously - revoking the URL right
    // after click() can cancel it. So attach the link, and revoke later.
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 40000);
}

// Save the current map's parameters (sliders, noise seed, extrema) as a JSON file
// so the exact map can be reopened and edited later via importSettings.
export async function downloadSettings(settings, filename = "isotherm-settings.json") {
    const json = JSON.stringify(settings, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    await saveBlob(blob, filename, [
        { description: "Contour Map Generator Settings", accept: { "application/json": [".json"] } }
    ]);
}

const SVG_NS = "http://www.w3.org/2000/svg";

function removeNode(el) {
    if (el.parentNode) el.parentNode.removeChild(el);
}

// Shared first steps for both exports: clone the live map, put a white
// background rect behind everything, and drop the interactive point markers
// (ellipses/dots of the points of extreme temperature), which never belong in an export.
function prepareExportClone(svg) {
    const clone = svg.node().cloneNode(true);
    const frameRect = clone.querySelector('#frame');
    const svgWidth = clone.getAttribute('width') || clone.width?.baseVal?.value;
    const svgHeight = clone.getAttribute('height') || clone.height?.baseVal?.value;
    if (svgWidth && svgHeight) {
        const bgRect = clone.ownerDocument.createElementNS(SVG_NS, 'rect');
        bgRect.setAttribute('x', 0);
        bgRect.setAttribute('y', 0);
        bgRect.setAttribute('width', svgWidth);
        bgRect.setAttribute('height', svgHeight);
        bgRect.setAttribute('fill', '#fff');
        bgRect.setAttribute('id', 'export-bg');
        clone.insertBefore(bgRect, clone.firstChild);
    }
    clone.querySelectorAll('g.inf').forEach(removeNode);
    return { clone, frameRect, svgWidth, svgHeight };
}

// Ensure proper xmlns for portability (standalone .svg files, and loading as an <img>)
function addNamespaces(clone) {
    clone.setAttribute("xmlns", SVG_NS);
    clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
}

// Hard-crop the export to the frame rectangle so editors that ignore clipPaths still see
// only the framed area: resize the SVG to the frame's width/height, set the viewBox to
// 0..w/h, and move everything except <defs> into a wrapper translated by -frame.x,-frame.y.
function cropToFrame(clone, frameRect, svgWidth, svgHeight) {
    if (!frameRect) return;
    const fx = parseFloat(frameRect.getAttribute('x') || 0);
    const fy = parseFloat(frameRect.getAttribute('y') || 0);
    const fw = parseFloat(frameRect.getAttribute('width') || svgWidth || 1000);
    const fh = parseFloat(frameRect.getAttribute('height') || svgHeight || 650);
    clone.setAttribute('width', fw);
    clone.setAttribute('height', fh);
    clone.setAttribute('viewBox', `0 0 ${fw} ${fh}`);
    clone.setAttribute('overflow', 'hidden');
    const wrapper = clone.ownerDocument.createElementNS(SVG_NS, 'g');
    wrapper.setAttribute('transform', `translate(${-fx},${-fy})`);
    Array.from(clone.childNodes).forEach(node => {
        if (node.nodeName && node.nodeName.toLowerCase() === 'defs') return;
        wrapper.appendChild(node);
    });
    clone.appendChild(wrapper);
}

export async function downloadSVG(svg, filename = "us-isotherms.svg", bwMode = false) {
    const { clone, frameRect, svgWidth, svgHeight } = prepareExportClone(svg);

    // If exporting in B&W mode, update all relevant elements
    if (bwMode) {
        // Land
        clone.querySelectorAll('#land-path').forEach(el => {
            el.setAttribute('fill', '#fff');
            el.setAttribute('stroke', '#000');
        });
        // State lines
        clone.querySelectorAll('path').forEach(el => {
            if (el.getAttribute('class') === null && el.getAttribute('fill') === 'none') {
                el.setAttribute('stroke', '#000');
            }
        });
        // Frame
        clone.querySelectorAll('#frame').forEach(el => {
            el.setAttribute('stroke', '#000');
        });
        // Isotherms
        clone.querySelectorAll('path.iso').forEach(el => {
            el.setAttribute('stroke', '#000');
            el.setAttribute('stroke-opacity', 1);
        });
        // Remove fill bands
        clone.querySelectorAll('path.band').forEach(removeNode);
        // Set background to white
        clone.style.background = '#fff';
    }

    addNamespaces(clone);
    cropToFrame(clone, frameRect, svgWidth, svgHeight);

    // Remove any remaining clipPath elements and clip-path attributes — we've hard-cropped the SVG
    clone.querySelectorAll('[clip-path]').forEach(el => el.removeAttribute('clip-path'));
    clone.querySelectorAll('clipPath').forEach(removeNode);

    // Illustrator is known to drop strokes/complex paint-order on roundtrip; make exported SVG
    // more robust by ensuring land and state geometry have visible fills/strokes, and label
    // text uses a simple filled style (no stroke/paint-order) so numbers import reliably.
    // Land: give a very light fill (not pure white) so it remains visible even if strokes are lost.
    clone.querySelectorAll('#land-path').forEach(el => {
        el.setAttribute('fill', '#f6f7f9');
        el.setAttribute('stroke', '#1f2632');
        el.setAttribute('stroke-width', 0.8);
    });
    // Countries / country outlines
    clone.querySelectorAll('#countries-path').forEach(el => {
        el.setAttribute('fill', '#ffffff');
        el.setAttribute('stroke', '#1f2632');
        el.setAttribute('stroke-width', 0.8);
    });
    // Labels: remove stroke-based outlining and set simple filled black text
    // (unless the label asked to keep its color, e.g. brown topographic contour numbers)
    clone.querySelectorAll('text.autoLabel, text').forEach(el => {
        if (!el.hasAttribute('data-keep-fill')) el.setAttribute('fill', '#000');
        el.removeAttribute('stroke');
        el.removeAttribute('stroke-width');
        el.removeAttribute('paint-order');
    });

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(clone);
    const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    await saveBlob(blob, filename, [
        { description: "SVG Image", accept: { "image/svg+xml": [".svg"] } }
    ]);
}

// Rasterize the current SVG into a PNG and trigger a download
export async function downloadImage(svg, filename = "us-isotherms.png", bwMode = false, type = 'image/png', scale = 2) {
    const { clone, frameRect, svgWidth, svgHeight } = prepareExportClone(svg);

    // Remove any clipPaths that might be problematic, then add a simple frame clip
    clone.querySelectorAll('clipPath').forEach(removeNode);
    if (frameRect) {
        let defs = clone.querySelector('defs');
        if (!defs) {
            defs = clone.ownerDocument.createElementNS(SVG_NS, 'defs');
            clone.insertBefore(defs, clone.firstChild);
        }
        const frameClipId = 'clip-frame-export-img';
        const clipRect = frameRect.cloneNode(true);
        clipRect.removeAttribute('id');
        const clipPath = clone.ownerDocument.createElementNS(SVG_NS, 'clipPath');
        clipPath.setAttribute('id', frameClipId);
        clipPath.appendChild(clipRect);
        defs.appendChild(clipPath);
        const gContours = clone.querySelector('#g-contours');
        if (gContours) {
            gContours.removeAttribute('clip-path');
            gContours.setAttribute('clip-path', `url(#${frameClipId})`);
        }
    }

    // B&W adjustments (a lighter set than downloadSVG's)
    if (bwMode) {
        clone.querySelectorAll('#land-path').forEach(el => { el.setAttribute('fill', '#fff'); el.setAttribute('stroke', '#000'); });
        clone.querySelectorAll('path.iso').forEach(el => { el.setAttribute('stroke', '#000'); el.setAttribute('stroke-opacity', 1); });
        clone.querySelectorAll('path.band').forEach(removeNode);
        clone.style.background = '#fff';
    }

    addNamespaces(clone);
    cropToFrame(clone, frameRect, svgWidth, svgHeight);

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(clone);
    const img = new Image();
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    try {
        await new Promise((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error("Could not load the map SVG as an image for PNG export"));
            img.src = url;
        });

        // Draw onto canvas at desired scale. Use the clone's size *after* the
        // hard-crop above (the frame size), so the PNG keeps the map's true proportions.
        const w = parseFloat(clone.getAttribute('width')) || clone.viewBox?.baseVal?.width || 1000;
        const h = parseFloat(clone.getAttribute('height')) || clone.viewBox?.baseVal?.height || 650;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        // White background
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Encode and save (awaited, so any failure propagates to the caller)
        const blob = await new Promise(resolve => canvas.toBlob(resolve, type));
        if (!blob) throw new Error("Could not encode the PNG image");
        await saveBlob(blob, filename, [
            { description: "PNG Image", accept: { "image/png": [".png"] } }
        ]);
    } finally {
        URL.revokeObjectURL(url);
    }
}

