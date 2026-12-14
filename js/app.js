// Page logic: the problem picker, showing a problem, answering it, hints,
// and the graphs.
import { MODES, GROUPS, generate, LETTERS } from './problems.js';
import { Viewer } from './viewer.js';
import { drawTrace, drawFamily } from './trace2d.js';
import { PLANE_AXES } from './conics.js';
import { specCoefs, BOX } from './surfaces.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const renderMath = (node) =>
  globalThis.renderMathInElement(node, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
    ],
    throwOnError: false,
  });
const renderTexSpans = (root) =>
  root.querySelectorAll('.tex[data-tex]').forEach((el) => katex.render(el.dataset.tex, el, { throwOnError: false }));

const state = {
  mode: 'random', // the selected picker card: 'random' or a focused question type
  p: null, // the current problem
  solved: false, // answered or answer shown
  asking: false, // "Show answer" clicked once; waiting for the second click
  hintShown: false,
  graphShown: false,
};

let main = null; // the single large graph
let cells = []; // the four small graphs: { el, host, viewer, pick }

// ---------- picker ----------
// The main choice is a random question of any kind. Students who want to
// work on one kind of question can open "Focus on one kind of question".

const quadricOnly = () => $('quadric-only').checked;

function buildPicker() {
  const groups = $('focus-groups');
  for (const [g, info] of Object.entries(GROUPS)) {
    const box = document.createElement('div');
    box.className = 'picker-group';
    box.dataset.group = g;
    box.innerHTML = `<div class="group-label"><span class="group-name">${info.title}</span><span class="group-desc">${info.desc}</span></div><div class="mode-cards"></div>`;
    const cards = box.querySelector('.mode-cards');
    for (const [mode, m] of Object.entries(MODES).filter(([, x]) => x.group === g)) {
      const b = document.createElement('button');
      b.className = 'mode-card';
      b.dataset.mode = mode;
      b.innerHTML = `<span class="mode-title">${m.title}</span>`;
      cards.appendChild(b);
    }
    groups.appendChild(box);
  }
  document.querySelectorAll('.mode-card').forEach((b) =>
    b.addEventListener('click', () => {
      state.mode = b.dataset.mode;
      newProblem();
    }),
  );
  renderTexSpans($('picker'));
}

function markPicker() {
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.mode));
  const m = MODES[state.mode];
  $('focus-status').innerHTML = m ? `· now: ${GROUPS[m.group].title} › ${m.title}` : '';
  if (m) $('focus').open = true;
}

// ---------- problems ----------

function newProblem(seed) {
  const modes = Object.keys(MODES);
  const mode = state.mode === 'random' ? modes[Math.floor(Math.random() * modes.length)] : state.mode;
  seed ??= 1 + Math.floor(Math.random() * 99999);
  const p = generate(mode, seed, quadricOnly());
  show(p);
  history.replaceState(null, '', `#${p.code}`);
}

function show(p) {
  state.p = p;
  state.solved = false;
  state.asking = false;
  state.hintShown = false;
  state.graphShown = false;
  markPicker();

  const info = MODES[p.mode];
  const kind = $('problem-kind');
  kind.className = `problem-kind ${info.group}`;
  kind.innerHTML = `${GROUPS[info.group].title}<span class="sep">·</span>${info.title}`;
  $('prompt').innerHTML = p.prompt;
  renderMath($('prompt'));

  // what we're given
  const given = $('given');
  given.replaceChildren();
  if (p.given?.equation) {
    given.innerHTML = katex.renderToString(p.given.equation, { displayMode: true, throwOnError: false });
  } else if (p.given?.families) {
    const { coefs, axes } = p.given.families;
    given.innerHTML = '<div class="families"></div>';
    const box = given.firstChild;
    for (const axis of axes) {
      const [h, v] = PLANE_AXES[axis];
      const fig = document.createElement('figure');
      fig.className = 'family';
      fig.innerHTML =
        `<figcaption>Planes $${axis} = k$<span class="sub">drawn in the $${h}${v}$-plane</span></figcaption>` +
        `<svg class="trace-plot" role="img" aria-label="Traces in the planes ${axis} = k"></svg><div class="legend"></div>`;
      box.appendChild(fig);
      fig.querySelector('.legend').innerHTML = drawFamily(fig.querySelector('svg'), coefs, axis, BOX);
    }
    renderMath(given);
  }

  // the answers to choose from
  const choices = $('choices');
  choices.replaceChildren();
  choices.className = 'choices';
  choices.hidden = p.kind !== 'choice';
  if (p.kind === 'choice') {
    if (p.choices.some((c) => c.math)) choices.classList.add('math');
    for (const c of p.choices) {
      const b = document.createElement('button');
      b.className = 'choice';
      b.dataset.key = c.key;
      b.innerHTML = c.html;
      b.addEventListener('click', () => choose(c.key, b));
      choices.appendChild(b);
    }
    renderMath(choices);
  }
  const match = $('match');
  match.replaceChildren();
  match.hidden = p.kind !== 'match';
  if (p.kind === 'match') {
    p.rows.forEach((row, i) => {
      const li = document.createElement('li');
      li.className = 'match-row';
      li.innerHTML =
        `<span class="num">${i + 1}.</span><span class="eq"></span>` +
        `<select aria-label="Graph for equation ${i + 1}"><option value="">Graph…</option>${LETTERS.map((L, j) => `<option value="${j}">${L}</option>`).join('')}</select>`;
      katex.render(row.tex, li.querySelector('.eq'), { throwOnError: false });
      li.querySelector('select').addEventListener('change', () => {
        li.classList.remove('bad');
        resetAsk();
      });
      match.appendChild(li);
    });
  }

  $('check-btn').hidden = p.kind !== 'match';
  $('hint-btn').hidden = !p.hint;
  $('hint-btn').disabled = false;
  $('hint').hidden = true;
  $('answer-btn').disabled = false;
  $('feedback').replaceChildren();
  resetAsk();
  $('next-btn').className = 'btn';
  $('problem-code').textContent = p.code;
  $('problem-code').href = `#${p.code}`;

  showGraphs(p);
}

// ---------- graphs ----------

function showGraphs(p) {
  const multi = !!p.graphs;
  $('layout').classList.toggle('multi', multi);
  $('single').hidden = multi;
  $('grid').hidden = !multi;
  $('graph-label').textContent = multi ? 'Graphs' : 'Graph';
  if (multi) {
    ensureCells();
    p.graphs.forEach((spec, i) => {
      const c = cells[i];
      c.el.className = 'cell';
      c.pick.hidden = p.kind !== 'graph-choice';
      c.pick.disabled = false;
      c.viewer.setSlice(null);
      c.viewer.setSurface(spec);
      c.viewer.resetView();
    });
  } else {
    setSliceUI(null);
    if (p.graph.hidden) {
      $('graph-placeholder').hidden = false;
      $('graph-view').hidden = true;
    } else {
      revealGraph();
    }
  }
}

function revealGraph() {
  const p = state.p;
  if (!p.graph) return;
  state.graphShown = true;
  $('graph-placeholder').hidden = true;
  $('graph-view').hidden = false;
  if (!main) {
    main = new Viewer($('graph-host'));
    main.setSeeThrough($('see-through').checked);
  }
  if (main.spec !== p.graph.spec) {
    main.setSurface(p.graph.spec);
    main.resetView();
  }
  main.resize();
  updateSlice();
}

function ensureCells() {
  if (cells.length) return;
  const grid = $('grid');
  cells = LETTERS.map((L, i) => {
    const el = document.createElement('div');
    el.className = 'cell';
    el.innerHTML = `<span class="cell-letter">${L}</span><div class="cell-host"></div><button class="btn small cell-pick">This one</button>`;
    grid.appendChild(el);
    const host = el.querySelector('.cell-host');
    const pick = el.querySelector('.cell-pick');
    pick.addEventListener('click', () => pickGraph(i));
    return { el, host, pick, viewer: null };
  });
  for (const c of cells) {
    c.viewer = new Viewer(c.host, { distance: 29 });
    c.viewer.setSeeThrough($('see-through').checked);
  }
}

// Slice controls under the single graph.
function setSliceUI(s) {
  const radio = document.querySelector(`input[name=slice][value="${s ? s.axis : ''}"]`);
  radio.checked = true;
  if (s) $('slice-k').value = Math.round(s.k * 10);
  updateSlice();
}

function currentSlice() {
  const axis = document.querySelector('input[name=slice]:checked').value;
  return axis ? { axis, k: +$('slice-k').value / 10 } : null;
}

function updateSlice() {
  const s = currentSlice();
  $('slice-controls').hidden = !s;
  $('trace-figure').hidden = !s;
  if (!main || !state.graphShown) return;
  main.setSlice(s);
  if (!s) return;
  const plane = katex.renderToString(`${s.axis} = ${s.k}`);
  $('slice-label').innerHTML = plane;
  drawTrace($('trace-svg'), specCoefs(state.p.graph.spec), s.axis, s.k, main.L);
  $('trace-caption').innerHTML = `The trace in the plane ${plane}`;
}

// ---------- answering ----------

function say(kind, html, extraClass = '') {
  const fb = $('feedback');
  fb.innerHTML = `<div class="msg ${kind} ${extraClass}">${html}</div>`;
  renderMath(fb);
}

function choose(key, btn) {
  const p = state.p;
  if (state.solved) return;
  resetAsk();
  if (key === p.answer) {
    btn.classList.add('correct');
    finish(`<p><b>Yes!</b></p>${p.explain}`, 'good');
  } else {
    btn.classList.add('wrong');
    btn.disabled = true;
    say('bad', p.wrong(key));
  }
}

function pickGraph(i) {
  const p = state.p;
  if (state.solved) return;
  resetAsk();
  if (i === p.answer) {
    cells[i].el.classList.add('correct');
    finish(`<p><b>Yes!</b> It’s graph ${LETTERS[i]}.</p>${p.explain}`, 'good');
  } else {
    cells[i].el.classList.add('wrong');
    cells[i].pick.disabled = true;
    say('bad', p.wrong(i));
  }
}

function checkMatch() {
  const p = state.p;
  if (state.solved) return;
  resetAsk();
  const rows = [...$('match').children];
  const picks = rows.map((li) => li.querySelector('select').value);
  if (picks.some((v) => v === '')) {
    say('warn', 'Choose a graph for every equation.');
    return;
  }
  let right = 0;
  rows.forEach((li, i) => {
    const ok = +picks[i] === p.rows[i].answer;
    li.classList.toggle('ok', ok);
    li.classList.toggle('bad', !ok);
    if (ok) {
      right++;
      li.querySelector('select').disabled = true;
    }
  });
  if (right === rows.length) {
    finish(`<p><b>All four match!</b></p>${p.explain}`, 'good');
  } else {
    say('bad', `${right} of ${rows.length} are right. Change the ones marked in red, then check again.`);
  }
}

// The problem is over: answered correctly, or the answer was shown.
function finish(html, kind) {
  const p = state.p;
  state.solved = true;
  resetAsk();
  $('choices').classList.add('done');
  $('choices').querySelectorAll('.choice').forEach((b) => (b.disabled = true));
  $('match').querySelectorAll('select').forEach((s) => (s.disabled = true));
  cells.forEach((c) => (c.pick.disabled = true));
  $('hint-btn').disabled = true;
  $('answer-btn').disabled = true;
  say(kind, html);
  $('next-btn').className = 'btn primary';
  if (p.graph) {
    revealGraph();
    if (p.slice) setSliceUI(p.slice);
  }
}

function showAnswer() {
  const p = state.p;
  if (state.solved) return;
  if (!state.asking) {
    let suggestion = null;
    if (p.hint && !state.hintShown) suggestion = 'Want a hint first? Click <b>Show a hint</b>.';
    else if (p.graph && !state.graphShown) suggestion = 'Want to look at the graph first? Click <b>Show graph</b>.';
    if (suggestion) {
      state.asking = true;
      $('answer-btn').textContent = 'Yes, show the answer';
      $('answer-btn').classList.add('confirming');
      say('info', `${suggestion} Or click <b>Yes, show the answer</b>.`);
      return;
    }
  }
  if (p.kind === 'choice') {
    const c = p.choices.find((x) => x.key === p.answer);
    $('choices').querySelector(`[data-key="${CSS.escape(p.answer)}"]`).classList.add('revealed');
    finish(`<p>The answer is <b>${c.html}</b>.</p>${p.explain}`, 'answer');
  } else if (p.kind === 'graph-choice') {
    cells[p.answer].el.classList.add('revealed');
    finish(`<p>The answer is graph <b>${LETTERS[p.answer]}</b>.</p>${p.explain}`, 'answer');
  } else {
    [...$('match').children].forEach((li, i) => {
      const sel = li.querySelector('select');
      if (+sel.value !== p.rows[i].answer || sel.value === '') {
        sel.value = String(p.rows[i].answer);
        li.classList.remove('bad');
        li.classList.add('revealed');
      }
    });
    finish(`<p>Here are the matches.</p>${p.explain}`, 'answer');
  }
}

function resetAsk() {
  if (state.asking) {
    state.asking = false;
    const fb = $('feedback').querySelector('.msg.info');
    if (fb) fb.remove();
  }
  $('answer-btn').textContent = 'Show answer';
  $('answer-btn').classList.remove('confirming');
}

function showHint() {
  const p = state.p;
  resetAsk();
  state.hintShown = true;
  $('hint').innerHTML = `<b>Hint.</b> ${p.hint}`;
  $('hint').hidden = false;
  $('hint-btn').disabled = true;
  renderMath($('hint'));
}

// ---------- reference ----------

function buildGlance() {
  const k = (v) => `<i>${v}</i> = <i>k</i>`;
  const xy = `<i>x</i>, <i>y</i> = <i>k</i>`;
  const rows = [
    ['Ellipsoid', '\\frac{x^2}{a^2}+\\frac{y^2}{b^2}+\\frac{z^2}{c^2}=1', 'all ellipses (or a point or nothing)'],
    ['Cone', '\\frac{x^2}{a^2}+\\frac{y^2}{b^2}=\\frac{z^2}{c^2}', `${k('z')}: ellipses (or a point)<br>${xy}: hyperbolas (or a pair of lines)`],
    ['Hyperboloid of one sheet', '\\frac{x^2}{a^2}+\\frac{y^2}{b^2}-\\frac{z^2}{c^2}=1', `${k('z')}: ellipses<br>${xy}: hyperbolas (or a pair of lines)`],
    ['Hyperboloid of two sheets', '\\frac{z^2}{c^2}-\\frac{x^2}{a^2}-\\frac{y^2}{b^2}=1', `${k('z')}: ellipses (or a point or nothing)<br>${xy}: hyperbolas`],
    ['Elliptic paraboloid', '\\frac{z}{c}=\\frac{x^2}{a^2}+\\frac{y^2}{b^2}', `${k('z')}: ellipses (or a point or nothing)<br>${xy}: parabolas`],
    ['Hyperbolic paraboloid', '\\frac{z}{c}=\\frac{x^2}{a^2}-\\frac{y^2}{b^2}', `${k('z')}: hyperbolas (or a pair of lines)<br>${xy}: parabolas`],
  ];
  const extras = [
    ['Elliptic cylinder', '\\frac{x^2}{a^2}+\\frac{y^2}{b^2}=1', `${k('z')}: ellipses<br>${xy}: pairs of parallel lines (or a line or nothing)`],
    ['Hyperbolic cylinder', '\\frac{x^2}{a^2}-\\frac{y^2}{b^2}=1', `${k('z')}: hyperbolas<br>${xy}: pairs of parallel lines (or a line or nothing)`],
    ['Parabolic cylinder', '\\frac{y}{b}=\\frac{x^2}{a^2}', `${k('z')}: parabolas<br>${k('x')}: lines<br>${k('y')}: pairs of parallel lines (or a line or nothing)`],
    ['Plane', 'ax+by+cz=d', 'lines (or nothing, or the whole plane)'],
  ];
  const tr = (cls) => ([n, t, traces]) =>
    `<tr class="${cls}"><td>${n}</td><td>${katex.renderToString(t, { throwOnError: false })}</td><td>${traces}</td></tr>`;
  $('glance').innerHTML =
    '<table class="glance"><tr><th>Surface</th><th>Standard form</th><th>Traces</th></tr>' +
    rows.map(tr('')).join('') +
    '<tr class="extra-row glance-sub"><th colspan="3">Cylinders and planes</th></tr>' +
    extras.map(tr('extra-row')).join('') +
    '</table><p>The roles of <i>x</i>, <i>y</i> and <i>z</i> can be interchanged. A quadric surface opens along the axis of the “odd one out”: the variable with the different sign, the squared term alone on one side of a cone, or the variable to the first power.</p>' +
    '<p class="extra-row">A cylinder’s equation is missing one variable. That variable can be anything, so the cylinder runs parallel to its axis.</p>';
}

// ---------- wiring ----------

function init() {
  $('quadric-only').checked = localStorage.getItem('quadricOnly') === '1';
  buildPicker();
  buildGlance();
  showExtras();
  $('quadric-only').addEventListener('change', () => {
    localStorage.setItem('quadricOnly', quadricOnly() ? '1' : '0');
    showExtras();
    newProblem();
  });
  renderTexSpans(document.body);
  $('check-btn').addEventListener('click', checkMatch);
  $('hint-btn').addEventListener('click', showHint);
  $('answer-btn').addEventListener('click', showAnswer);
  $('next-btn').addEventListener('click', () => newProblem());
  $('show-graph-btn').addEventListener('click', () => {
    resetAsk();
    revealGraph();
  });
  $('reset-btn').addEventListener('click', () => {
    main?.resetView();
    cells.forEach((c) => c.viewer.resetView());
  });
  $('see-through').addEventListener('change', (e) => {
    main?.setSeeThrough(e.target.checked);
    cells.forEach((c) => c.viewer.setSeeThrough(e.target.checked));
  });
  document.querySelectorAll('input[name=slice]').forEach((r) => r.addEventListener('change', updateSlice));
  $('slice-k').addEventListener('input', updateSlice);
  window.addEventListener('hashchange', loadFromHash);
  if (!loadFromHash()) newProblem();
}

function showExtras() {
  document.querySelectorAll('.extra-row').forEach((el) => (el.hidden = quadricOnly()));
}

// A link such as #trace-4821 (or #trace-4821q, quadric surfaces only)
// opens that exact problem.
function loadFromHash() {
  const m = location.hash.match(/^#([a-z-]+)-(\d+)(q?)$/);
  if (!m || !MODES[m[1]]) return false;
  if (state.p && state.p.code === location.hash.slice(1)) return true;
  $('quadric-only').checked = m[3] === 'q';
  showExtras();
  show(generate(m[1], +m[2], m[3] === 'q'));
  return true;
}

init();
