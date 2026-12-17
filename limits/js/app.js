// Limits and Continuity: short problems on each topic, with hints, feedback that names the
// mistake, and a worked solution. Algebraic limits and l'Hôpital's rule can also be walked
// through step by step.
//
// A problem code is "<topic>-<seed>", or "<topic>-o-<seed>" with the other indeterminate
// forms switched on, e.g. lhopital-o-4821. A link to a topic (#trig) opens a new problem of
// that kind.
import { generate, TOPICS, USES_OTHER } from './problems.js';
import { EMBED, embedFlag, groupKinds, nextKind, setUpEmbed } from './embed.js';
import { referenceHtml, REF_TITLE, REF_WHAT } from './reference.js';
import { parseExpr } from './mathenv.js';
import { tidyTex } from './common.js';
import { startMathInput, refreshMathInput, focusBox } from './mathinput.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const texHtml = (s, display = false) => katex.renderToString(s, { throwOnError: false, displayMode: display });
const renderMath = (node) =>
  globalThis.renderMathInElement(node, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
    ],
    throwOnError: false,
    preProcess: tidyTex,
  });

const TITLES = {
  graph: 'From a graph',
  algebra: 'Algebraic limits',
  trig: 'Trigonometric limits',
  lhopital: 'L’Hôpital’s rule',
  infinite: 'Infinite limits',
  atinf: 'Limits at infinity',
  asymptotes: 'Asymptotes',
  continuity: 'Continuity',
};
const GROUP = {
  graph: 'Finding limits',
  algebra: 'Finding limits',
  trig: 'Finding limits',
  lhopital: 'Finding limits',
  infinite: 'Infinity and asymptotes',
  atinf: 'Infinity and asymptotes',
  asymptotes: 'Infinity and asymptotes',
  continuity: 'Continuity',
};

const state = { topic: 'graph', seed: 0, flags: { other: false }, p: null, current: 0, solved: false, refOpen: false, shownAny: false };

// ---------- the switch (remembered in the browser) ----------

const FLAG_STORE = 'limits:other-forms';
const savedOther = () => {
  try {
    return localStorage.getItem(FLAG_STORE) === '1';
  } catch (e) {
    return false;
  }
};

// ---------- problem codes ----------

// an older topic: piecewise (now part of continuity)
const OLD = { piecewise: 'continuity' };
const isTopic = (t) => TOPICS.includes(t);
const CODE_RE = new RegExp(`^#?(${TOPICS.join('|')}|piecewise)(?:-(o))?(?:-(\\d+))?$`);
function parseCode(str) {
  const m = CODE_RE.exec((str || '').trim());
  if (!m) return null;
  return { topic: OLD[m[1]] || m[1], other: m[3] ? !!m[2] : m[2] ? true : null, seed: m[3] ? +m[3] : null };
}
const makeCode = (topic, other, seed) => `${topic}${other && USES_OTHER.includes(topic) ? '-o' : ''}-${seed}`;
function newCode(topic) {
  let seed;
  do seed = 1000 + Math.floor(Math.random() * 9000);
  while (seed === state.seed);
  return makeCode(topic, $('flag-other').checked, seed);
}

// ---------- loading a problem ----------

// A new problem of a topic from a link without a seed (#lhopital, or #lhopital-o to switch the other forms on).
function openTopic(c) {
  if (c.other !== null && USES_OTHER.includes(c.topic)) $('flag-other').checked = c.other;
  load(newCode(c.topic));
}

function load(code) {
  const c = parseCode(code) || parseCode(newCode('graph'));
  const seed = c.seed ?? +newCode(c.topic).split('-').pop();
  const other = c.other ?? $('flag-other').checked;
  if (c.other !== null && USES_OTHER.includes(c.topic)) $('flag-other').checked = other;
  const full = makeCode(c.topic, other, seed);
  // Each new problem starts with the reference closed, so it's tried from memory first.
  Object.assign(state, { topic: c.topic, seed, flags: { other }, current: 0, solved: false, shownAny: false, refOpen: false, stepwise: false });
  state.p = generate(c.topic, state.flags, seed);
  if (location.hash.slice(1) !== full) history.replaceState(null, '', `#${full}`);
  $('problem-code').textContent = full;
  $('problem-code').href = `#${full}`;
  $('options-note').textContent = '';
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === c.topic));
  render();
}

function render() {
  const p = state.p;
  $('problem-kind').innerHTML = GROUP[p.topic] === TITLES[p.topic] ? TITLES[p.topic] : `${GROUP[p.topic]} <span class="sep">·</span> ${TITLES[p.topic]}`;
  $('problem-kind').classList.toggle('guided', state.stepwise);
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
  const steps = p.steps.length > 1;
  $('method').hidden = !steps;
  if (steps) {
    $('method').innerHTML = p.steps
      .map((s, i) => {
        const cls = state.solved || i < state.current ? 'done' : i === state.current ? 'current' : '';
        return `<li class="${cls}"><span class="m-title">${s.title}</span></li>`;
      })
      .join('');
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

// Buttons beside a box that fill it in: ∞, −∞ and DNE for a limit (all three are ways a limit
// does not exist), undefined for a value. [label, plain text, LaTeX for a math field]
const QUICK = {
  limit: [
    ['DNE: $\\infty$', 'infinity', '\\infty', 'Does not exist: infinity'],
    ['DNE: $-\\infty$', '-infinity', '-\\infty', 'Does not exist: negative infinity'],
    ['DNE: other', 'DNE', '\\mathrm{DNE}', 'Does not exist, and is not infinity or negative infinity'],
  ],
  value: [['undefined', 'undefined', '\\mathrm{undefined}', 'Undefined']],
};
const quickHtml = (key, kind) =>
  QUICK[kind]
    ? `<span class="quick" role="group" aria-label="${kind === 'limit' ? 'Limits that do not exist' : 'Values'}">${QUICK[kind]
        .map(([label, plain, tex, aria], k) => `<button class="quick-btn" type="button" data-key="${key}" data-kind="${kind}" data-k="${k}" aria-label="${aria}">${label}</button>`)
        .join('')}</span>`
    : '';

// Fill a box from a button, in its math field too when typeset entry is on.
function fillBox(li, btn) {
  const input = li.querySelector(`input.ans[data-key="${btn.dataset.key}"]`);
  if (!input || input.readOnly) return;
  const [, plain, tex] = QUICK[btn.dataset.kind][+btn.dataset.k];
  input.value = plain;
  if (input._mf) input._mf.value = tex;
  input.dispatchEvent(new Event('input'));
  focusBox(input);
}

// A row's cells: { tex } (math), { text } (plain words, such as a label) or { key } (a box).
function rowHtml(parts) {
  const lead = parts.filter((x) => !x.key).map((x) => x.tex ?? x.text).join(' … ');
  // display style, so a limit's x → a sits under the lim and a fraction is full size
  const kind = (x) => x.kind || (/\\lim(?![a-z])/.test(lead) ? 'limit' : null);
  const cell = (x) =>
    x.key ? inputHtml(x.key, lead.replace(/"/g, '&quot;'), x.size) + quickHtml(x.key, kind(x)) : x.text !== undefined ? `<span class="row-text">${x.text}</span>` : texHtml(`\\displaystyle ${tidyTex(x.tex)}`);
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
  li.querySelectorAll('.quick-btn').forEach((b) => b.addEventListener('click', () => fillBox(li, b)));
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

// The words a student may type instead of a number, as LaTeX for "Reads as".
const WORDS = [
  [/^\s*\+?\s*(∞|inf|infinity|infty|oo)\s*$/i, '\\infty'],
  [/^\s*[-−]\s*(∞|inf|infinity|infty|oo)\s*$/i, '-\\infty'],
  [/^\s*(dne|does\s*not\s*exist)\s*$/i, '\\text{DNE}'],
  [/^\s*(undefined|undef)\s*$/i, '\\text{undefined}'],
  [/^\s*none\s*$/i, '\\text{none}'],
];

function updatePreview(i) {
  const li = stepEl(i);
  const s = state.p.steps[i];
  const row = li.querySelector('.preview-row');
  if (!row) return;
  const v = values(li);
  const any = Object.values(v).some((x) => x.trim());
  row.hidden = !any;
  if (!any) return;
  const one = (t) => {
    if (!t.trim()) return '\\square';
    for (const [re, tex] of WORDS) if (re.test(t)) return tex;
    const r = parseExpr(t, ['x']);
    return r.empty ? '\\square' : r.error ? '\\color{#dc2626}{?}' : r.tex;
  };
  // a list of numbers: each one
  const part = (str) => (str.includes(',') ? str.split(',').map(one).join(',\\ ') : one(str));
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
  $('flag-other').checked = EMBED ? embedFlag('other') : savedOther();
  // In a frame with the picker's buttons for a group (group=), the switch shows if it applies to the group
  // and the address doesn't already turn it on.
  const kinds = groupKinds();
  if (kinds.some((t) => USES_OTHER.includes(t)) && !embedFlag('other')) document.querySelector('.picker .options').classList.add('embed-shown');
  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => load(newCode(b.dataset.mode))));
  $('next-btn').addEventListener('click', () => load(newCode(nextKind(state.topic, isTopic))));
  $('flag-other').addEventListener('change', () => {
    try {
      if (!EMBED) localStorage.setItem(FLAG_STORE, $('flag-other').checked ? '1' : '0');
    } catch (e) {}
    if (USES_OTHER.includes(state.topic)) load(newCode(state.topic));
    else $('options-note').textContent = 'This applies to L’Hôpital’s rule problems.';
  });
  $('ref-toggle').addEventListener('click', () => {
    state.refOpen = !state.refOpen;
    renderPanel();
  });
  window.addEventListener('hashchange', () => {
    const c = parseCode(location.hash);
    if (!c) return;
    if (c.seed === null) openTopic(c);
    else if (makeCode(c.topic, c.other, c.seed) !== makeCode(state.topic, state.flags.other, state.seed)) load(location.hash);
  });
  document.querySelectorAll('.tex').forEach((el) => (el.innerHTML = texHtml(el.dataset.tex)));
  renderMath($('help'));
  const c = parseCode(location.hash);
  if (c && c.seed === null) openTopic(c);
  else load(location.hash || newCode(nextKind(kinds[0] || 'graph', isTopic)));
  startMathInput();
}

init();
