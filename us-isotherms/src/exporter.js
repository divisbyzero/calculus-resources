// exporter.js
// import { clipPathToRect } from './clipper.js';
export function downloadSVG(svg, filename = "us-isotherms.svg", bwMode = false) {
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
  // Remove <clipPath id="clip-land">
  clone.querySelectorAll('clipPath#clip-land').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });
  // Remove any <use href="#land-path"> inside <defs>
  clone.querySelectorAll('defs use[href="#land-path"]').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });
  // Always define clone as the very first line
  // ...existing code...

  // Add a frame clipPath to the export SVG and apply it to #g-contours
  const gContours = clone.querySelector('#g-contours');
  if (frameRect && gContours) {
    // Remove all <clipPath> elements
    clone.querySelectorAll('clipPath').forEach(el => {
      el.parentNode && el.parentNode.removeChild(el);
    });
    // Remove all <use href="#land-path"> inside <defs>
    clone.querySelectorAll('defs use[href="#land-path"]').forEach(el => {
      el.parentNode && el.parentNode.removeChild(el);
    });
    // Create a new <clipPath> for the frame
    const frameClipId = 'clip-frame-export';
    const svgNS = 'http://www.w3.org/2000/svg';
    let defs = clone.querySelector('defs');
    if (!defs) {
      defs = clone.ownerDocument.createElementNS(svgNS, 'defs');
      clone.insertBefore(defs, clone.firstChild);
    }
    // Remove any existing clipPath with this ID
    const oldClip = defs.querySelector(`#${frameClipId}`);
    if (oldClip) defs.removeChild(oldClip);
    // Clone the frame rect for the clipPath
    const clipRect = frameRect.cloneNode(true);
    clipRect.removeAttribute('id');
    // Create the clipPath element
    const clipPath = clone.ownerDocument.createElementNS(svgNS, 'clipPath');
    clipPath.setAttribute('id', frameClipId);
    clipPath.appendChild(clipRect);
    defs.appendChild(clipPath);
    // Remove any existing clip-path attribute from #g-contours
    gContours.removeAttribute('clip-path');
    // Apply the frame clipPath to #g-contours
    gContours.setAttribute('clip-path', `url(#${frameClipId})`);
  }
  // Remove all isotherm label groups (to prevent stray label paths/text in export)
  clone.querySelectorAll('g.isoLabel').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });
  // Remove the legend from export (always, regardless of mode)
  clone.querySelectorAll('#legend').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });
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

  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(clone);
  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.download = filename;
  a.href = url;
  a.click();
  URL.revokeObjectURL(url);
}
