// exporter.js
export function downloadSVG(svg, filename = "us-isotherms.svg", bwMode = false) {
  const clone = svg.node().cloneNode(true);
  // Remove all isotherm label groups (to prevent stray label paths/text in export)
  clone.querySelectorAll('g.isoLabel').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });
  // Remove all <defs> elements (to prevent stray paths/text in export)
  clone.querySelectorAll('defs').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });
  // Remove all <clipPath> elements
  clone.querySelectorAll('clipPath').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });
  // Remove all clip-path attributes
  clone.querySelectorAll('[clip-path]').forEach(el => {
    el.removeAttribute('clip-path');
  });
  // Remove the legend from export (always, regardless of mode)
  clone.querySelectorAll('#legend').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });


  // Remove influencer ellipses, points, and text from export (always, regardless of mode)
  clone.querySelectorAll('g.inf').forEach(el => {
    el.parentNode && el.parentNode.removeChild(el);
  });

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
