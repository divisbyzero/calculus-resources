// Embedding: index.html?embed shows just the problem, without the title, the topic picker or the
// credits, for putting in a frame in course notes (a PreTeXt <interactive iframe="…">, say).
//   types=a,b   New problem gives only these kinds, at random. The names are the first part of a
//               problem code (the part before the number), as in the address of an open problem.
//   other, all, inv, bases
//               the app's switches, turned on. In a frame they start off and aren't remembered.
// A problem code (#name-4821) or a kind (#name) after the address opens that problem or kind, as
// it does in the full app. Each copy of this file is the same in every app.
const params = new URLSearchParams(location.search);
export const EMBED = params.has('embed');
export const embedFlag = (name) => params.has(name);

// The kind of problem for New problem: one of types= at random, or else the same kind as now.
export function nextKind(current, isKind) {
  const types = (params.get('types') ?? '').split(',').map((t) => t.trim()).filter(isKind);
  return types.length ? types[Math.floor(Math.random() * types.length)] : current;
}

export function setUpEmbed() {
  if (!EMBED) return;
  document.body.classList.add('embed');
  // "Open in the full app": the same problem, in a new tab
  const open = document.getElementById('embed-open');
  open?.addEventListener('click', () => (open.href = location.pathname + location.hash));
  reportHeight();
}

// In a frame, tell the page around it how tall this page is, now and whenever that changes (a new
// problem, steps opened, the on-screen keyboard), so that course notes can fit the frame to the
// problem: postMessage({type: 'embed-height', height}). Pages that don't listen ignore it.
function reportHeight() {
  if (window.parent === window || typeof ResizeObserver !== 'function') return;
  const report = () =>
    window.parent.postMessage({ type: 'embed-height', height: document.documentElement.getBoundingClientRect().height }, '*');
  new ResizeObserver(report).observe(document.documentElement);
}
