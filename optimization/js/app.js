// Optimization in two variables: critical points and the second derivatives test, and
// absolute extrema on a closed and bounded region, one step at a time, with hints,
// feedback that names the mistake, and a worked solution.
//
// A problem code is "<topic>-<seed>", e.g. abs-4821. A link to a topic (#abs)
// opens a new problem of that kind.
import { generate, TOPICS } from './problems.js';
import { nextKind, setUpEmbed } from './embed.js';
import { referenceHtml, REF_TITLE, REF_WHAT } from './reference.js';
import { parseExpr } from './mathenv.js';
import { pointsTex, numbersTex } from './check.js';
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
  placeDotLabels(node);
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

// A label beside a point (max, min: data-dx, data-dy, the point in % of the figure) goes at one of
// the point's four corners: the first, in the order up-right, up-left, down-right, down-left, that
// clears the pieces' numbers, the other points, the labels already placed, and the figure's edges;
// if none does, the one that overlaps them least. Measured on the page, since the text keeps its
// size as the figure shrinks. Placed again whenever the figure changes size.
const DOT_GAP = [9, 11];
const CORNERS = [[1, -1], [-1, -1], [1, 1], [-1, 1]];
function placeDots(box) {
  const labels = [...box.querySelectorAll('.lbl[data-dx]')];
  if (!labels.length || !box.offsetWidth) return;
  const area = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const B = box.getBoundingClientRect();
  const fixed = [...box.querySelectorAll('.piece-num, svg circle')].map((el) => el.getBoundingClientRect());
  const placed = [];
  for (const el of labels) {
    const at = ([sx, sy]) => {
      el.style.left = `calc(${el.dataset.dx}% + ${sx * DOT_GAP[0]}px)`;
      el.style.top = `calc(${el.dataset.dy}% + ${sy * DOT_GAP[1]}px)`;
      el.classList.toggle('l', sx > 0);
      el.classList.toggle('r', sx < 0);
    };
    let best = null;
    for (const c of CORNERS) {
      at(c);
      const r = el.getBoundingClientRect();
      const inside = area(r, B);
      // (its own point is a circle too, but it never overlaps a label at a corner)
      const bad = [...fixed, ...placed].reduce((s, o) => s + area(r, o), 0) + (r.width * r.height - inside);
      if (!best || bad < best.bad - 0.5) best = { c, bad, r };
      if (bad < 0.5) break;
    }
    at(best.c);
    placed.push(el.getBoundingClientRect());
  }
}
const dotObserver = typeof ResizeObserver === 'function' ? new ResizeObserver((es) => es.forEach((e) => placeDots(e.target))) : null;
function placeDotLabels(node) {
  const boxes = new Set([...node.querySelectorAll('.lbl[data-dx]')].map((el) => el.closest('.fig-box')));
  boxes.forEach((box) => {
    placeDots(box);
    dotObserver?.observe(box);
  });
}

// The chip above a problem: its group, then (for the test) its title, then "In steps" once
// it's broken into steps. local-steps and abs-steps aren't in the picker any more, but their
// links still open a problem already in steps.
const TITLES = { classify: 'The second derivatives test' };
const IN_STEPS = ['local-steps', 'abs-steps'];
const GROUP = { 'local-steps': 'Local extrema', local: 'Local extrema', classify: 'Local extrema', 'abs-steps': 'Absolute extrema', abs: 'Absolute extrema' };

const state = { topic: 'local', seed: 0, p: null, current: 0, solved: false, refOpen: false, shownAny: false };

// ---------- problem codes ----------

const isTopic = (t) => TOPICS.includes(t);
// longest names first, so "local-steps" isn't read as "local"
const CODE_RE = new RegExp(`^#?(${[...TOPICS].sort((x, y) => y.length - x.length).join('|')})(?:-(\\d+))?$`);
function parseCode(str) {
  const m = CODE_RE.exec((str || '').trim());
  if (!m) return null;
  return { topic: m[1], seed: m[2] ? +m[2] : null };
}
const makeCode = (topic, seed) => `${topic}-${seed}`;
function newCode(topic) {
  let seed;
  do seed = 1000 + Math.floor(Math.random() * 9000);
  while (seed === state.seed);
  return makeCode(topic, seed);
}

// ---------- loading a problem ----------

function load(code) {
  const c = parseCode(code) || parseCode(newCode('local'));
  const seed = c.seed ?? +newCode(c.topic).split('-').pop();
  const full = makeCode(c.topic, seed);
  // Each new problem starts with the reference closed, so it's tried from memory first.
  Object.assign(state, { topic: c.topic, seed, current: 0, solved: false, shownAny: false, refOpen: false, stepwise: false });
  state.p = generate(c.topic, {}, seed);
  if (location.hash.slice(1) !== full) history.replaceState(null, '', `#${full}`);
  $('problem-code').textContent = full;
  $('problem-code').href = `#${full}`;
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === c.topic.replace(/-steps$/, '')));
  render();
}

function render() {
  const p = state.p;
  const inSteps = state.stepwise || IN_STEPS.includes(p.topic);
  $('problem-kind').innerHTML = [GROUP[p.topic], TITLES[p.topic], inSteps && 'In steps'].filter(Boolean).join(' <span class="sep">·</span> ');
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
  const html = state.p.figure(state.solved ? Infinity : state.current);
  $('figure').innerHTML = html;
  $('figure').hidden = !html;
  if (html) renderMath($('figure'));
}

// ---------- the side panel ----------

function renderPanel() {
  const p = state.p;
  $('ref-title').textContent = REF_TITLE[p.ref];
  const steps = p.steps.length > 1 && p.method;
  $('method').hidden = !steps;
  if (steps) {
    // the method's entry for the current step (several steps can share one)
    const at = state.solved ? Infinity : p.steps[state.current]?.phase ?? state.current;
    $('method').innerHTML = p.method.map(([t, d], i) => {
      const cls = i < at ? 'done' : i === at ? 'current' : '';
      return `<li class="${cls}"><span class="m-title">${t}</span>${d ? `<span class="m-desc">${d}</span>` : ''}</li>`;
    }).join('');
    renderMath($('method'));
  }
  $('ref-toggle').textContent = state.refOpen ? 'Hide the reference' : 'Show the reference';
  $('ref-toggle').setAttribute('aria-expanded', state.refOpen ? 'true' : 'false');
  $('reference').hidden = !state.refOpen;
  if (state.refOpen) {
    $('reference').innerHTML = referenceHtml(p.ref);
    renderMath($('reference'));
  }
}

// ---------- steps ----------

const inputHtml = (key, label, size) =>
  `<input class="ans${size ? ' ' + size : ''}" data-key="${key}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${label}">`;

const selectHtml = (key, label, options) =>
  `<select class="ans-select" data-key="${key}" aria-label="${label}"><option value="">choose…</option>${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;

// TeX for a label read aloud: keep the words and letters
const spoken = (tex) => tex.replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\quad|\\,|[{}\\]/g, ' ').replace(/\s+/g, ' ').trim();

// own: the line gets its own Check button and feedback (j: its number)
function rowHtml(parts, j, own) {
  // cells: { tex } (math), { text } (plain words, such as a label) or a box
  const lead = spoken(parts.filter((x) => !x.key).map((x) => x.tex ?? x.text).join(' … '));
  const box = (x) => (x.kind === 'select' ? selectHtml(x.key, lead, x.options) : inputHtml(x.key, lead, x.size || (x.kind === 'points' ? 'wide' : '')));
  const cell = (x) => (x.key ? box(x) : x.text !== undefined ? `<span class="row-text">${x.text}</span>` : texHtml(x.tex));
  const row = `<div class="row" data-row="${j}">${parts.map(cell).join('')}${own ? `<button class="btn small row-check" data-act="row-check" data-row="${j}" type="button" aria-label="Check this line">Check</button>` : ''}</div>`;
  return own ? `${row}<div class="row-feedback" data-row="${j}" aria-live="polite"></div>` : row;
}
// In a guided step with more than one line of boxes, each line can be checked by itself.
const byLine = (s, multi) => multi && !s.choices && s.rows.length > 1;

function stepHtml(s, i, multi) {
  let inputs;
  if (s.choices) {
    const c = s.choices;
    inputs = `<div class="choices ${c.style}" role="group">${c.options.map((o, k) => `<button class="choice" type="button" data-k="${k}">${o}</button>`).join('')}</div>`;
  } else {
    inputs = `${s.rows.map((r, j) => rowHtml(r, j, byLine(s, multi))).join('')}<div class="preview-row" hidden><span class="preview-label">Reads as</span><span class="preview"></span></div>`;
  }
  const body = `${s.prompt ? `<p class="step-prompt">${s.prompt}</p>` : ''}
      ${inputs}
      ${state.p.stepwise && !state.stepwise ? '<div class="stepwise-offer"><button class="btn small steps-offer" data-act="stepwise" type="button">Break it into steps</button></div>' : ''}
      <div class="step-actions">
        ${s.choices ? '' : `<button class="btn primary small" data-act="check" type="button">${byLine(s, multi) ? 'Check all' : 'Check'}</button>`}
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
      if (el.classList.contains('ok')) {
        const fb = li.querySelector(`.row-feedback[data-row="${el.closest('.row')?.dataset.row}"]`);
        if (fb) fb.innerHTML = '';
      }
      el.classList.remove('ok', 'bad', 'error');
      updatePreview(i);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const row = el.closest('.row');
      if (row?.querySelector('.row-check')) {
        const inRow = [...row.querySelectorAll('input.ans')];
        const k = inRow.indexOf(el);
        const next = inRow.slice(k + 1).find((b) => !b.value.trim());
        if (el.value.trim() && next) focusBox(next);
        else checkRow(i, +row.dataset.row);
        return;
      }
      const boxes = [...li.querySelectorAll('input.ans')];
      const k = boxes.indexOf(el);
      const next = [...boxes.slice(k + 1), ...boxes.slice(0, k)].find((b) => !b.value.trim());
      if (el.value.trim() && next) focusBox(next);
      else checkStep(i);
    });
  });
  li.querySelectorAll('select.ans-select').forEach((el) => el.addEventListener('change', () => el.classList.remove('ok', 'bad', 'error')));
  li.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => pick(i, +b.dataset.k)));
  li.querySelector('[data-act=check]')?.addEventListener('click', () => checkStep(i));
  li.querySelectorAll('[data-act=row-check]').forEach((b) => b.addEventListener('click', () => checkRow(i, +b.dataset.row)));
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
  li.querySelectorAll('input.ans, select.ans-select').forEach((el) => {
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
  const typed = s.rows.flat().filter((x) => x.key && x.kind !== 'select');
  const any = typed.some((x) => (v[x.key] || '').trim());
  row.hidden = !any;
  if (!any) return;
  const BAD = '\\color{#dc2626}{?}';
  const part = (x) => {
    const t = (v[x.key] || '').trim();
    if (x.kind === 'select') return v[x.key] ? `\\quad\\text{${x.options.find(([k]) => k === v[x.key])[1]}}` : '';
    if (!t) return '\\square';
    if (x.kind === 'points') return pointsTex(t) ?? BAD;
    if (x.kind === 'nums') return numbersTex(t) ?? BAD;
    const r = parseExpr(t, x.kind === 'expr' ? x.vars || ['x', 'y'] : []);
    return r.empty ? '\\square' : r.error ? BAD : r.tex;
  };
  const lines = s.rows.map((rw) => rw.map((x) => (x.key ? part(x) : x.text !== undefined ? `\\text{${x.text}}\\ ` : x.tex)).join(' '));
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
  li.querySelectorAll('input.ans, select.ans-select').forEach((el) => {
    el.classList.remove('ok', 'bad', 'error');
    const st = res.fields ? res.fields[el.dataset.key] : res.status;
    if (FIELD_CLASS[st]) el.classList.add(FIELD_CLASS[st]);
  });
  if (res.status === 'correct') {
    completeStep(i, 'correct');
    return;
  }
  li.querySelectorAll('.row-feedback').forEach((fb) => (fb.innerHTML = ''));
  showMsgs(li.querySelector('.feedback'), res.messages);
}

// One line of a step's boxes: its boxes are marked and its messages shown under it. When every
// line is right, the step is done.
function checkRow(i, j) {
  if (i !== state.current || state.solved) return;
  const li = stepEl(i);
  const s = state.p.steps[i];
  const res = s.check(values(li));
  if (!res.fields) return checkStep(i);
  if (res.status === 'correct') {
    completeStep(i, 'correct');
    return;
  }
  const keys = s.rows[j].filter((x) => x.key).map((x) => x.key);
  li.querySelectorAll(`.row[data-row="${j}"] input.ans, .row[data-row="${j}"] select.ans-select`).forEach((el) => {
    el.classList.remove('ok', 'bad', 'error');
    const st = res.fields[el.dataset.key];
    if (FIELD_CLASS[st]) el.classList.add(FIELD_CLASS[st]);
  });
  li.querySelector('.feedback').innerHTML = '';
  const fb = li.querySelector(`.row-feedback[data-row="${j}"]`);
  const ok = keys.every((k) => res.fields[k] === 'correct');
  const msgs = res.messages.filter((m) => keys.includes(m.key)).map((m) => ({ ...m, html: m.bare ?? m.html }));
  showMsgs(fb, ok ? [{ kind: 'good', html: '<b>Correct.</b>' }] : msgs.length ? msgs : [{ kind: 'info', html: 'Fill in this line.' }]);
  // on to the next line that isn't right yet
  if (ok) {
    const next = [...li.querySelectorAll('input.ans')].find((b) => !b.classList.contains('ok') && !keys.includes(b.dataset.key));
    if (next) focusBox(next);
  }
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
    li.querySelectorAll('select.ans-select').forEach((el) => {
      el.value = s.answer[el.dataset.key];
      el.classList.remove('ok', 'bad', 'error');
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
  li.querySelectorAll('select.ans-select').forEach((el) => {
    el.disabled = true;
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
  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => load(newCode(b.dataset.mode))));
  $('next-btn').addEventListener('click', () => load(newCode(nextKind(state.topic, isTopic))));
  $('ref-toggle').addEventListener('click', () => {
    state.refOpen = !state.refOpen;
    renderPanel();
  });
  window.addEventListener('hashchange', () => {
    const c = parseCode(location.hash);
    if (!c) return;
    if (c.seed === null) load(newCode(c.topic));
    else if (makeCode(c.topic, c.seed) !== makeCode(state.topic, state.seed)) load(location.hash);
  });
  document.querySelectorAll('.tex').forEach((el) => (el.innerHTML = texHtml(el.dataset.tex)));
  renderMath($('help'));
  const c = parseCode(location.hash);
  load(c && c.seed === null ? newCode(c.topic) : location.hash || newCode(nextKind('local', isTopic)));
  startMathInput();
}

init();
