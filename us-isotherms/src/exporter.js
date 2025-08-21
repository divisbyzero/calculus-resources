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
  canvas.toBlob((blob) => {
    const a = document.createElement('a');
    const url2 = URL.createObjectURL(blob);
    a.href = url2;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url2);
    URL.revokeObjectURL(url);
  }, type);
}
