// Trigonometric Essentials: short problems on each topic of the course's sheet, one
// answer at a time, with hints, feedback that names the mistake, and a worked
// solution. Side lengths from a reference triangle are done step by step.
//
// A problem code is "<topic>-<seed>", or "<topic>-a-<seed>" with every angle of the
// unit circle (the switch), e.g. circle-a-4821. A link to a topic (#circle) opens a
// new problem of that kind.
import { generate, TOPICS } from './problems.js';
import { EMBED, embedFlag, groupKinds, nextKind, setUpEmbed } from './embed.js';
import { referenceHtml, REF_TITLE, REF_WHAT } from './reference.js';
import { parseExpr } from './mathenv.js';
import { startMathInput, refreshMathInput, focusBox } from './mathinput.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const texHtml = (s, display = false) => katex.renderToString(s, { throwOnError: false, displayMode: display });
const renderMath = (node) => {
  globalThis.renderMathInElement(node, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
    ],
    throwOnError: false,
  });
  placeSideLabels(node);
};

// A figure label beside a line (see figure() in figures.js) sits at a point of the line with
// the line's normal (nx, ny). Move it out along the normal by half its extent in that direction
// plus a gap, so the whole box clears the line, however wide the label and however the figure
// is scaled.
const LABEL_GAP = 5;
function placeSide(el) {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (!w) return; // not laid out yet (a hidden panel): the observer places it once it shows
  const nx = +el.dataset.nx;
  const ny = +el.dataset.ny;
  const d = LABEL_GAP + (Math.abs(nx) * w + Math.abs(ny) * h) / 2;
  el.style.transform = `translate(calc(-50% + ${(nx * d).toFixed(1)}px), calc(-50% + ${(ny * d).toFixed(1)}px))`;
}
const sideObserver = typeof ResizeObserver === 'function' ? new ResizeObserver((es) => es.forEach((e) => placeSide(e.target))) : null;
function placeSideLabels(node) {
  node.querySelectorAll('.lbl.beside').forEach((el) => {
    placeSide(el);
    sideObserver?.observe(el);
  });
}

const TITLES = {
  angles: 'Radians and degrees',
  soh: 'Trigonometric functions',
  values: 'Trigonometric values',
  sides: 'Sides',
  circle: 'The unit circle',
  graphs: 'Graphs',
  identities: 'Basic identities',
  mixed: 'Mixed practice',
};
const GROUP = { angles: 'Angles and right triangles', soh: 'Angles and right triangles', values: 'Reference triangles', sides: 'Reference triangles', circle: 'Beyond right triangles', graphs: 'Beyond right triangles', identities: 'Beyond right triangles', mixed: 'Mixed practice' };
// The switch for every angle of the unit circle matters only here.
const USES_ALL = ['circle', 'mixed'];
const SIDE_STEPS = [
  ['Identify the reference triangle', '$45^\\circ\\text{–}45^\\circ\\text{–}90^\\circ$ or $30^\\circ\\text{–}60^\\circ\\text{–}90^\\circ$'],
  ['Find the constant of proportionality', '$k$ = known side ÷ corresponding side'],
  ['Multiply the reference triangle’s sides by $k$', ''],
];

const state = { topic: 'angles', seed: 0, flags: { all: false }, p: null, current: 0, solved: false, refOpen: false, shownAny: false };

// ---------- the switch (remembered in the browser) ----------

const FLAG_STORE = 'trig:all-angles';
const savedAll = () => {
  try {
    return localStorage.getItem(FLAG_STORE) === '1';
  } catch (e) {
    return false;
  }
};

// ---------- problem codes ----------

const isTopic = (t) => TOPICS.includes(t);
const CODE_RE = new RegExp(`^#?(${TOPICS.join('|')})(?:-(a))?(?:-(\\d+))?$`);
function parseCode(str) {
  const m = CODE_RE.exec((str || '').trim());
  if (!m) return null;
  return { topic: m[1], all: m[3] ? !!m[2] : m[2] ? true : null, seed: m[3] ? +m[3] : null };
}
const makeCode = (topic, all, seed) => `${topic}${all && USES_ALL.includes(topic) ? '-a' : ''}-${seed}`;
function newCode(topic) {
  let seed;
  do seed = 1000 + Math.floor(Math.random() * 9000);
  while (seed === state.seed);
  return makeCode(topic, $('flag-all').checked, seed);
}

// ---------- loading a problem ----------

function load(code) {
  const c = parseCode(code) || parseCode(newCode('angles'));
  const seed = c.seed ?? +newCode(c.topic).split('-').pop();
  const all = c.all ?? $('flag-all').checked;
  const full = makeCode(c.topic, all, seed);
  // Each new problem starts with the reference closed, so it's tried from memory first.
  Object.assign(state, { topic: c.topic, seed, flags: { all }, current: 0, solved: false, shownAny: false, refOpen: false, figShown: false, stepwise: false });
  state.p = generate(c.topic, state.flags, seed);
  if (location.hash.slice(1) !== full) history.replaceState(null, '', `#${full}`);
  $('problem-code').textContent = full;
  $('problem-code').href = `#${full}`;
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === c.topic));
  render();
}

function render() {
  const p = state.p;
  const from = p.from || p.topic;
  $('problem-kind').innerHTML = state.topic === 'mixed' ? `Mixed practice <span class="sep">·</span> ${TITLES[from]}` : `${GROUP[from]} <span class="sep">·</span> ${TITLES[from]}`;
  $('prompt').innerHTML = p.prompt;
  renderMath($('prompt'));
  renderFigure();
  const multi = p.steps.length > 1;
  $('work').innerHTML = multi
    ? `<ol class="steps">${p.steps.map((s, i) => stepHtml(s, i, true)).join('')}</ol>`
    : `<div class="single">${stepHtml(p.steps[0], 0, false)}</div>`;
  renderMath($('work'));
  $('work').querySelectorAll('.step').forEach(wireStep);
  refreshMathInput();
  $('solution').hidden = true;
  $('solution').innerHTML = '';
  $('next-btn').classList.remove('primary');
  renderPanel();
  activate(0, !!state.loaded);
  state.loaded = true;
}

function renderFigure() {
  const hf = state.p.hiddenFigure;
  let html = state.p.figure(state.solved ? Infinity : state.current);
  // a picture to be asked for: a button until then (once the problem is done, the solution has it)
  if (hf && !state.solved) {
    html = state.figShown ? hf.html : `<button class="btn small" id="show-figure" type="button">${hf.label}</button>`;
  }
  $('figure').innerHTML = html;
  $('figure').hidden = !html;
  if (html) renderMath($('figure'));
  $('show-figure')?.addEventListener('click', () => {
    state.figShown = true;
    renderFigure();
  });
}

// ---------- the side panel ----------

function renderPanel() {
  const p = state.p;
  $('ref-title').textContent = REF_TITLE[p.ref];
  const steps = p.steps.length > 1;
  $('method').hidden = !steps;
  if (steps) {
    $('method').innerHTML = SIDE_STEPS.map(([t, d], i) => {
      const cls = state.solved || i < state.current ? 'done' : i === state.current ? 'current' : '';
      return `<li class="${cls}"><span class="m-title">${t}</span>${d ? `<span class="m-desc">${d}</span>` : ''}</li>`;
    }).join('');
    renderMath($('method'));
  }
  $('ref-toggle').textContent = state.refOpen ? 'Hide the reference' : 'Show the reference';
  $('ref-toggle').setAttribute('aria-expanded', state.refOpen ? 'true' : 'false');
  $('reference').hidden = !state.refOpen;
  if (state.refOpen) {
    $('reference').innerHTML = referenceHtml(p.ref, state.flags);
    renderMath($('reference'));
  }
}

// ---------- steps ----------

const inputHtml = (key, label, size) =>
  `<input class="ans${size ? ' ' + size : ''}" data-key="${key}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${label}">`;

// A row's cells: { tex } (math), { text } (plain words, such as a label) or { key } (a box).
function rowHtml(parts) {
  const lead = parts.filter((x) => !x.key).map((x) => x.tex ?? x.text).join(' … ');
  const cell = (x) => (x.key ? inputHtml(x.key, lead, x.size) : x.text !== undefined ? `<span class="row-text">${x.text}</span>` : texHtml(x.tex));
  return `<div class="row">${parts.map(cell).join('')}</div>`;
}

function stepHtml(s, i, multi) {
  let inputs;
  if (s.choices) {
    const c = s.choices;
    inputs = `<div class="choices ${c.style}" role="group">${c.options.map((o, k) => `<button class="choice" type="button" data-k="${k}">${o}</button>`).join('')}</div>`;
  } else {
    inputs = `${s.rows.map(rowHtml).join('')}<div class="preview-row" hidden><span class="preview-label">Reads as</span><span class="preview"></span></div>`;
  }
  const body = `${s.prompt ? `<p class="step-prompt">${s.prompt}</p>` : ''}
      ${inputs}
      ${state.p.stepwise && !state.stepwise ? '<div class="stepwise-offer"><button class="btn small" data-act="stepwise" type="button">Walk me through it step by step</button></div>' : ''}
      <div class="step-actions">
        ${s.choices ? '' : '<button class="btn primary small" data-act="check" type="button">Check</button>'}
        <button class="btn small" data-act="hint" type="button">Hint</button>
        <button class="btn small last-resort" data-act="show" type="button">Show answer</button>
      </div>
      <div class="hints"></div>
      <div class="feedback" aria-live="polite"></div>`;
  if (!multi) return `<div class="step single-step" data-i="${i}" data-feedback-host><div class="step-body">${body}</div></div>`;
  return `
    <li class="step todo" data-i="${i}">
      <div class="step-head"><span class="step-num">${i + 1}</span><span class="step-title">${s.title}</span><span class="step-badge"></span></div>
      <div class="step-body" data-feedback-host hidden>${body}</div>
      <div class="step-summary" hidden></div>
    </li>`;
}

const stepEl = (i) => $('work').querySelector(`.step[data-i="${i}"]`);

function wireStep(li) {
  const i = +li.dataset.i;
  const s = state.p.steps[i];
  s.hintsShown = 0;
  li.querySelectorAll('input.ans').forEach((el) => {
    el.addEventListener('input', () => {
      el.classList.remove('ok', 'bad', 'error');
      updatePreview(i);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const boxes = [...li.querySelectorAll('input.ans')];
      const k = boxes.indexOf(el);
      const next = [...boxes.slice(k + 1), ...boxes.slice(0, k)].find((b) => !b.value.trim());
      if (el.value.trim() && next) focusBox(next);
      else checkStep(i);
    });
  });
  li.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => pick(i, +b.dataset.k)));
  li.querySelector('[data-act=check]')?.addEventListener('click', () => checkStep(i));
  li.querySelector('[data-act=hint]').addEventListener('click', () => showHint(i));
  li.querySelector('[data-act=stepwise]')?.addEventListener('click', stepByStep);
  const show = li.querySelector('[data-act=show]');
  show.addEventListener('click', () => {
    if (!show.classList.contains('confirming')) {
      show.classList.add('confirming');
      show.textContent = 'Show it?';
      setTimeout(() => {
        show.classList.remove('confirming');
        show.textContent = 'Show answer';
      }, 3500);
      return;
    }
    reveal(i);
  });
}

function values(li) {
  const v = {};
  li.querySelectorAll('input.ans').forEach((el) => {
    v[el.dataset.key] = el.value;
  });
  return v;
}

function updatePreview(i) {
  const li = stepEl(i);
  const s = state.p.steps[i];
  const row = li.querySelector('.preview-row');
  if (!row) return;
  const v = values(li);
  const any = Object.values(v).some((x) => x.trim());
  row.hidden = !any;
  if (!any) return;
  const part = (str) => {
    const t = str.replace(/°|\bdegrees?\b|\bdeg\b/g, '').trim();
    if (!t) return '\\square';
    if (/^\s*(undefined|dne)\s*$/i.test(t)) return '\\text{undefined}';
    const r = parseExpr(t, []);
    return r.empty ? '\\square' : r.error ? '\\color{#dc2626}{?}' : r.tex;
  };
  const lines = s.rows.map((rw) => rw.map((x) => (x.key ? part(v[x.key] || '') : x.text !== undefined ? `\\text{${x.text}}\\ ` : x.tex)).join(' '));
  // one line per box, so two answers fit on a phone
  const t = lines.length > 1 ? `\\begin{gathered}${lines.join(' \\\\ ')}\\end{gathered}` : lines[0];
  row.querySelector('.preview').innerHTML = texHtml(t, true);
}

function activate(i, focus = true) {
  state.current = i;
  $('work').querySelectorAll('.step').forEach((li) => {
    const j = +li.dataset.i;
    if (li.classList.contains('single-step')) return;
    li.classList.toggle('current', j === i);
    li.classList.toggle('todo', j > i);
    li.querySelector('.step-body').hidden = j !== i;
  });
  renderPanel();
  if (focus) {
    const li = stepEl(i);
    const first = li.querySelector('input.ans');
    if (first) focusBox(first);
  }
}

const FIELD_CLASS = { correct: 'ok', wrong: 'bad', error: 'error' };
const showMsgs = (host, msgs) => {
  host.innerHTML = msgs.map((m) => `<div class="msg ${m.kind}">${m.html}</div>`).join('');
  renderMath(host);
};

function checkStep(i) {
  if (i !== state.current || state.solved) return;
  const li = stepEl(i);
  const s = state.p.steps[i];
  const res = s.check(values(li));
  li.querySelectorAll('input.ans').forEach((el) => {
    el.classList.remove('ok', 'bad', 'error');
    const st = res.fields ? res.fields[el.dataset.key] : res.status;
    if (FIELD_CLASS[st]) el.classList.add(FIELD_CLASS[st]);
  });
  if (res.status === 'correct') {
    completeStep(i, 'correct');
    return;
  }
  showMsgs(li.querySelector('.feedback'), res.messages);
}

function pick(i, k) {
  if (i !== state.current || state.solved) return;
  const li = stepEl(i);
  const c = state.p.steps[i].choices;
  const btn = li.querySelector(`.choice[data-k="${k}"]`);
  if (btn.disabled) return;
  if (k === c.correct) {
    btn.classList.add('correct');
    completeStep(i, 'correct');
    return;
  }
  btn.classList.add('wrong');
  btn.disabled = true;
  showMsgs(li.querySelector('.feedback'), [{ kind: 'bad', html: `<b>Not this one.</b> ${c.why(k)}` }]);
}

function showHint(i) {
  const li = stepEl(i);
  const s = state.p.steps[i];
  if (s.hintsShown >= s.hints.length) return;
  const host = li.querySelector('.hints');
  const div = document.createElement('div');
  div.className = 'msg info hint';
  div.innerHTML = s.hints[s.hintsShown++];
  // The last hint points to the reference panel, with a button that opens it.
  if (s.hintsShown === s.hints.length) {
    div.insertAdjacentHTML(
      'beforeend',
      `<p class="ref-reminder">The reference panel <span class="wide-only">on the right</span><span class="narrow-only">below</span> has ${REF_WHAT[state.p.ref]}: <button class="link-btn open-ref" type="button">show the reference</button>.</p>`
    );
    div.querySelector('.open-ref').addEventListener('click', () => {
      state.refOpen = true;
      renderPanel();
      $('ref-title').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }
  host.append(div);
  renderMath(div);
  const btn = li.querySelector('[data-act=hint]');
  btn.textContent = s.hintsShown < s.hints.length ? 'Another hint' : 'Hint';
  btn.disabled = s.hintsShown >= s.hints.length;
}

// Swap a problem asked directly for its steps, starting from the first.
function stepByStep() {
  if (!state.p.stepwise || state.solved) return;
  state.stepwise = true;
  state.p.steps = state.p.stepwise;
  render();
  activate(0);
}

// Fill in the right answer (or mark the right choice), then go on.
function reveal(i) {
  const li = stepEl(i);
  const s = state.p.steps[i];
  if (s.choices) {
    li.querySelector(`.choice[data-k="${s.choices.correct}"]`).classList.add('revealed');
  } else {
    li.querySelectorAll('input.ans').forEach((el) => {
      el.value = s.answer[el.dataset.key];
      el.classList.remove('ok', 'bad', 'error');
      el.dispatchEvent(new Event('input'));
    });
    updatePreview(i);
  }
  state.shownAny = true;
  completeStep(i, 'shown');
}

function completeStep(i, how) {
  const li = stepEl(i);
  const s = state.p.steps[i];
  li.classList.add('done');
  if (how === 'shown') li.classList.add('shown');
  li.querySelectorAll('input.ans').forEach((el) => {
    el.readOnly = true;
    if (how === 'correct') el.classList.add('ok');
  });
  li.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
  li.querySelector('.choices')?.classList.add('done');
  li.querySelector('.step-actions').hidden = true;
  li.querySelector('.stepwise-offer')?.remove();
  const fb = li.querySelector('.feedback');
  const last = i === state.p.steps.length - 1;
  if (!li.classList.contains('single-step')) {
    li.querySelector('.step-badge').textContent = how === 'shown' ? 'shown' : '✓';
    li.querySelector('.step-body').hidden = true;
    const sum = li.querySelector('.step-summary');
    sum.innerHTML = s.summary || '';
    sum.hidden = !s.summary;
    renderMath(sum);
    li.classList.remove('current');
  } else {
    showMsgs(fb, how === 'correct' ? [{ kind: 'good', html: '<b>Correct!</b>' }] : []);
  }
  state.current = i + 1;
  renderFigure();
  if (last) finish(how);
  else activate(i + 1);
}

function finish(how) {
  state.solved = true;
  renderFigure();
  renderPanel();
  const p = state.p;
  const head = p.steps.length > 1
    ? `<div class="msg ${state.shownAny ? 'info' : 'good'}">${state.shownAny ? 'Here is the whole solution. Try another one, and see if you can do every step yourself.' : '<b>Done!</b> Here is the whole solution.'}</div>`
    : '';
  $('solution').innerHTML = `${head}<p class="solution-title">${how === 'shown' && p.steps.length === 1 && !p.stepwise ? 'Answer' : 'Solution'}</p>${p.solution}`;
  $('solution').hidden = false;
  renderMath($('solution'));
  $('next-btn').classList.add('primary');
}

// ---------- the page ----------

function init() {
  setUpEmbed();
  $('flag-all').checked = EMBED ? embedFlag('all') : savedAll();
  // In a frame with the picker's buttons for a group (group=), the switch shows if it applies to the group
  // and the address doesn't already turn it on.
  const kinds = groupKinds();
  if (kinds.some((t) => USES_ALL.includes(t)) && !embedFlag('all')) document.querySelector('.picker .options').classList.add('embed-shown');
  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => load(newCode(b.dataset.mode))));
  $('next-btn').addEventListener('click', () => load(newCode(nextKind(state.topic, isTopic))));
  $('flag-all').addEventListener('change', () => {
    try {
      if (!EMBED) localStorage.setItem(FLAG_STORE, $('flag-all').checked ? '1' : '0');
    } catch (e) {}
    $('options-note').textContent = USES_ALL.includes(state.topic) ? '' : 'This applies to unit circle problems and Mixed practice.';
    if (USES_ALL.includes(state.topic)) load(newCode(state.topic));
  });
  $('ref-toggle').addEventListener('click', () => {
    state.refOpen = !state.refOpen;
    renderPanel();
  });
  window.addEventListener('hashchange', () => {
    const c = parseCode(location.hash);
    if (!c) return;
    if (c.seed === null) load(newCode(c.topic));
    else if (makeCode(c.topic, c.all, c.seed) !== makeCode(state.topic, state.flags.all, state.seed)) load(location.hash);
  });
  document.querySelectorAll('.tex').forEach((el) => (el.innerHTML = texHtml(el.dataset.tex)));
  renderMath($('help'));
  const c = parseCode(location.hash);
  load(c && c.seed === null ? newCode(c.topic) : location.hash || newCode(nextKind(kinds[0] || 'angles', isTopic)));
  startMathInput();
}

init();
