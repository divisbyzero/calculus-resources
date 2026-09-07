// exporter.js
// import { clipPathToRect } from './clipper.js';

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
    a.click();
    URL.revokeObjectURL(url);
}

// Save the current map's parameters (sliders, noise seed, extrema) as a JSON file
// so the exact map can be reopened and edited later via importSettings.
export async function downloadSettings(settings, filename = "isotherm-settings.json") {
    const json = JSON.stringify(settings, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    await saveBlob(blob, filename, [
        { description: "Isotherm Generator Settings", accept: { "application/json": [".json"] } }
    ]);
}

export async function downloadSVG(svg, filename = "us-isotherms.svg", bwMode = false) {
    // Always define clone as the very first line
    const clone = svg.node().cloneNode(true);
    const frameRect = clone.querySelector('#frame');
    // Insert a white background rect covering the entire SVG as the first child
    const svgWidth = clone.getAttribute('width') || clone.width?.baseVal?.value;
    const svgHeight = clone.getAttribute('height') || clone.height?.baseVal?.value;
    if (svgWidth && svgHeight) {
        const svgNS = 'http://www.w3.org/2000/svg';
        const bgRect = clone.ownerDocument.createElementNS(svgNS, 'rect');
        bgRect.setAttribute('x', 0);
        bgRect.setAttribute('y', 0);
        bgRect.setAttribute('width', svgWidth);
        bgRect.setAttribute('height', svgHeight);
        bgRect.setAttribute('fill', '#fff');
        bgRect.setAttribute('id', 'export-bg');
        clone.insertBefore(bgRect, clone.firstChild);
    }

    // Remove any land-based clipPath and <use href="#land-path"> from export
    // NOTE: keep land defs and uses intact so editors like Illustrator can see the actual land geometry.
    // Always define clone as the very first line
    // ...existing code...

    // We will perform a hard-crop later (resize + translate wrapper) so no need to create clipPaths here.
    // Keep isotherm label groups so numeric labels are preserved in the exported SVG
    // Remove influencer ellipses, points, and text from export (always, regardless of mode)
    clone.querySelectorAll('g.inf').forEach(el => {
        el.parentNode && el.parentNode.removeChild(el);
    });
    // DO NOT remove <clipPath>, <defs>, or clip-path attributes. These are needed for frame clipping in the export.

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
        // Labels
        clone.querySelectorAll('g.isoLabel text').forEach(el => {
            el.setAttribute('fill', '#000');
            el.setAttribute('stroke', '#fff');
            el.setAttribute('stroke-width', 2);
        });
        // Remove fill bands
        clone.querySelectorAll('path.band').forEach(el => {
            el.parentNode && el.parentNode.removeChild(el);
        });
        // Set background to white
        clone.style.background = '#fff';
    }

    // Ensure proper xmlns for portability
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");

    // Hard-crop the exported SVG to the frame rectangle so editors that ignore clipPaths still see
    // only the framed area. We do this by resizing the exported SVG to the frame's width/height,
    // setting viewBox to 0..w/h and translating existing content by -frame.x,-frame.y.
    if (frameRect) {
        const fx = parseFloat(frameRect.getAttribute('x') || 0);
        const fy = parseFloat(frameRect.getAttribute('y') || 0);
        const fw = parseFloat(frameRect.getAttribute('width') || svgWidth || 1000);
        const fh = parseFloat(frameRect.getAttribute('height') || svgHeight || 650);
        clone.setAttribute('width', fw);
        clone.setAttribute('height', fh);
        clone.setAttribute('viewBox', `0 0 ${fw} ${fh}`);
        clone.setAttribute('overflow', 'hidden');
        // Move all non-defs into a wrapper <g> translated so frame becomes origin
        const svgNS = 'http://www.w3.org/2000/svg';
        const wrapper = clone.ownerDocument.createElementNS(svgNS, 'g');
        wrapper.setAttribute('transform', `translate(${-fx},${-fy})`);
        // Move nodes except defs into wrapper
        const children = Array.from(clone.childNodes);
        children.forEach(node => {
            if (node.nodeName && node.nodeName.toLowerCase() === 'defs') return;
            wrapper.appendChild(node);
        });
        // Remove existing non-def children (they've been moved)
        const olds = Array.from(clone.querySelectorAll('*'));
        olds.forEach(n => {
            if (n.parentNode === clone && n.nodeName.toLowerCase() !== 'defs') n.parentNode.removeChild(n);
        });
        clone.appendChild(wrapper);
    }
    // Remove any remaining clipPath elements and clip-path attributes  we've hard-cropped the SVG
    clone.querySelectorAll('[clip-path]').forEach(el => el.removeAttribute('clip-path'));
    clone.querySelectorAll('clipPath').forEach(el => el.parentNode && el.parentNode.removeChild(el));

    // Illustrator is known to drop strokes/complex paint-order on roundtrip; make exported SVG
    // more robust by ensuring land and state geometry have visible fills/strokes, and label
    // text uses a simple filled style (no stroke/paint-order) so numbers import reliably.
    // Land: give a very light fill (not pure white) so it remains visible even if strokes are lost.
    clone.querySelectorAll('#land-path').forEach(el => {
        try { el.setAttribute('fill', '#f6f7f9'); } catch (e) { }
        try { el.setAttribute('stroke', '#1f2632'); el.setAttribute('stroke-width', 0.8); } catch (e) { }
    });
    // Countries / country outlines
    clone.querySelectorAll('#countries-path').forEach(el => {
        try { el.setAttribute('fill', '#ffffff'); el.setAttribute('stroke', '#1f2632'); el.setAttribute('stroke-width', 0.8); } catch (e) { }
    });
    // State lines: make them a tad stronger for robustness
    clone.querySelectorAll('path').forEach(el => {
        const cls = el.getAttribute('class');
        if (cls === null || cls === '' || cls === 'iso') return; // skip isotherms
        try { if (el.getAttribute('fill') === 'none') { el.setAttribute('stroke', '#1f2632'); el.setAttribute('stroke-width', 0.6); } } catch (e) { }
    });
    // Labels: remove stroke-based outlining and set simple filled black text
    clone.querySelectorAll('text.autoLabel, text').forEach(el => {
        try { el.setAttribute('fill', '#000'); } catch (e) { }
        try { el.removeAttribute('stroke'); el.removeAttribute('stroke-width'); el.removeAttribute('paint-order'); } catch (e) { }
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
    // Prepare an export-ready SVG clone using the same steps as downloadSVG
    const clone = svg.node().cloneNode(true);
    const frameRect = clone.querySelector('#frame');
    const svgWidth = clone.getAttribute('width') || clone.width?.baseVal?.value;
    const svgHeight = clone.getAttribute('height') || clone.height?.baseVal?.value;
    const svgNS = 'http://www.w3.org/2000/svg';
    if (svgWidth && svgHeight) {
        const bgRect = clone.ownerDocument.createElementNS(svgNS, 'rect');
        bgRect.setAttribute('x', 0);
        bgRect.setAttribute('y', 0);
        bgRect.setAttribute('width', svgWidth);
        bgRect.setAttribute('height', svgHeight);
        bgRect.setAttribute('fill', '#fff');
        bgRect.setAttribute('id', 'export-bg');
        clone.insertBefore(bgRect, clone.firstChild);
    }

    // Remove interactive overlays and labels
    clone.querySelectorAll('g.isoLabel').forEach(el => el.parentNode && el.parentNode.removeChild(el));
    clone.querySelectorAll('g.inf').forEach(el => el.parentNode && el.parentNode.removeChild(el));

    // Remove any clipPaths that might be problematic, then add a simple frame clip
    clone.querySelectorAll('clipPath').forEach(el => el.parentNode && el.parentNode.removeChild(el));
    if (frameRect) {
        let defs = clone.querySelector('defs');
        if (!defs) {
            defs = clone.ownerDocument.createElementNS(svgNS, 'defs');
            clone.insertBefore(defs, clone.firstChild);
        }
        const frameClipId = 'clip-frame-export-img';
        const clipRect = frameRect.cloneNode(true);
        clipRect.removeAttribute('id');
        const clipPath = clone.ownerDocument.createElementNS(svgNS, 'clipPath');
        clipPath.setAttribute('id', frameClipId);
        clipPath.appendChild(clipRect);
        defs.appendChild(clipPath);
        const gContours = clone.querySelector('#g-contours');
        if (gContours) {
            gContours.removeAttribute('clip-path');
            gContours.setAttribute('clip-path', `url(#${frameClipId})`);
        }
    }

    // B&W adjustments (keep similar to downloadSVG)
    if (bwMode) {
        clone.querySelectorAll('#land-path').forEach(el => { el.setAttribute('fill', '#fff'); el.setAttribute('stroke', '#000'); });
        clone.querySelectorAll('path.iso').forEach(el => { el.setAttribute('stroke', '#000'); el.setAttribute('stroke-opacity', 1); });
        clone.querySelectorAll('path.band').forEach(el => el.parentNode && el.parentNode.removeChild(el));
        clone.style.background = '#fff';
    }

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

    // Hard-crop to frame so PNG only contains framed area
    if (frameRect) {
        const fx = parseFloat(frameRect.getAttribute('x') || 0);
        const fy = parseFloat(frameRect.getAttribute('y') || 0);
        const fw = parseFloat(frameRect.getAttribute('width') || svgWidth || 1000);
        const fh = parseFloat(frameRect.getAttribute('height') || svgHeight || 650);
        clone.setAttribute('width', fw);
        clone.setAttribute('height', fh);
        clone.setAttribute('viewBox', `0 0 ${fw} ${fh}`);
        clone.setAttribute('overflow', 'hidden');
        const wrapper = clone.ownerDocument.createElementNS(svgNS, 'g');
        wrapper.setAttribute('transform', `translate(${-fx},${-fy})`);
        const children = Array.from(clone.childNodes);
        children.forEach(node => {
            if (node.nodeName && node.nodeName.toLowerCase() === 'defs') return;
            wrapper.appendChild(node);
        });
        const olds = Array.from(clone.querySelectorAll('*'));
        olds.forEach(n => {
            if (n.parentNode === clone && n.nodeName.toLowerCase() !== 'defs') n.parentNode.removeChild(n);
        });
        clone.appendChild(wrapper);
    }

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(clone);
    const img = new Image();
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    await new Promise((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = (e) => reject(e);
        img.src = url;
    });

    // Draw onto canvas at desired scale
    const w = svgWidth || clone.viewBox?.baseVal?.width || 1000;
    const h = svgHeight || clone.viewBox?.baseVal?.height || 650;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    // White background
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Trigger download
    canvas.toBlob(async (blob) => {
        await saveBlob(blob, filename, [
            { description: "PNG Image", accept: { "image/png": [".png"] } }
        ]);
        URL.revokeObjectURL(url);
    }, type);
}

