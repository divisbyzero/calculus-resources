// Embedding: index.html?embed shows just the problem, without the title, the topic picker or the
// credits, for putting in a frame in course notes (a PreTeXt <interactive iframe="…">, say).
//   types=a,b   New problem gives only these kinds, at random. The names are the first part of a
//               problem code (the part before the number), as in the address of an open problem.
//   group=g     the picker's buttons for one group of kinds, so that students choose (see below).
//   other, all, inv, bases
//               the app's switches, turned on (and hidden). In a frame they start off and aren't
//               remembered; with group=, a switch that applies to the group is shown, for students.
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

// group=finding: the picker's row of buttons for that group (the data-activity of a .picker-group in
// index.html), shown above the problem, so that students choose the kind of problem.
const groupEl = () => {
  const g = params.get('group');
  return EMBED && g ? document.querySelector(`.picker-group[data-activity="${CSS.escape(g)}"]`) : null;
};
// The kinds of problem in that group, in order ([] without group=).
export const groupKinds = () => [...(groupEl()?.querySelectorAll('.mode-card[data-mode]') ?? [])].map((b) => b.dataset.mode);

export function setUpEmbed() {
  if (!EMBED) return;
  document.body.classList.add('embed');
  const group = groupEl();
  if (group) {
    document.body.classList.add('embed-picker');
    group.classList.add('embed-shown');
  }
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
