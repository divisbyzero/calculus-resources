// Basic Integration: short problems on antiderivatives, definite integrals and what they're used
// for, with hints, feedback that names the mistake, and a worked solution. Most problems can be
// broken into steps.
//
// A problem code is "<topic>-<seed>", with the switches that were on in between: i for inverse
// trig functions and b for other bases, e.g. indefinite-ib-4821. A link to a topic (#evaluate) opens
// a new problem of that kind.
import { generate, TOPICS, USES_FLAGS } from './problems.js';
import { EMBED, embedFlag, groupKinds, nextKind, setUpEmbed } from './embed.js';
import { referenceHtml, REF_TITLE, REF_WHAT } from './reference.js';
import { parseExpr } from './mathenv.js';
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
  });

const TITLES = {
  indefinite: 'Find the antiderivatives',
  initial: 'Find the constant',
  areas: 'Areas and properties',
  evaluate: 'Evaluating definite integrals',
  ftc1: 'Derivative of an integral',
  average: 'Average value',
  motion: 'Net change and motion',
};
const GROUP = {
  indefinite: 'Indefinite integrals and antiderivatives',
  initial: 'Indefinite integrals and antiderivatives',
  areas: 'Definite integrals',
  evaluate: 'Definite integrals',
  ftc1: 'Definite integrals',
  average: 'Using integrals',
  motion: 'Using integrals',
};

const state = { topic: 'indefinite', seed: 0, flags: { inv: false, bases: false }, p: null, current: 0, solved: false, refOpen: false, shownAny: false };

// ---------- the switches (remembered in the browser) ----------

const FLAG_STORE = 'basic-integration:functions';
function savedFlags() {
  let s = '';
  try {
    s = localStorage.getItem(FLAG_STORE) || '';
  } catch (e) {}
  return { inv: s.includes('i'), bases: s.includes('b') };
}
const chosenFlags = () => ({ inv: $('flag-inv').checked, bases: $('flag-bases').checked });
function setFlags(f) {
  $('flag-inv').checked = f.inv;
  $('flag-bases').checked = f.bases;
}
const letters = (f) => (f.inv ? 'i' : '') + (f.bases ? 'b' : '');

// ---------- problem codes ----------

// older topics, now part of others (so that old links and types= still work)
const OLD = { rules: 'indefinite', sums: 'indefinite', rewrite: 'indefinite', graph: 'areas', properties: 'areas' };
const isTopic = (t) => TOPICS.includes(t) || t in OLD;
const CODE_RE = new RegExp(`^#?(${[...TOPICS, ...Object.keys(OLD)].join('|')})(?:-(i?b?))?(?:-(\\d+))?$`);
function parseCode(str) {
  const m = CODE_RE.exec((str || '').trim());
  if (!m) return null;
  const on = m[2] || '';
  return { topic: OLD[m[1]] || m[1], flags: m[3] || on ? { inv: on.includes('i'), bases: on.includes('b') } : null, seed: m[3] ? +m[3] : null };
}
const makeCode = (topic, flags, seed) => `${topic}${letters(flags) && USES_FLAGS.includes(topic) ? `-${letters(flags)}` : ''}-${seed}`;
function newCode(topic) {
  topic = OLD[topic] || topic;
  let seed;
  do seed = 1000 + Math.floor(Math.random() * 9000);
  while (seed === state.seed);
  return makeCode(topic, chosenFlags(), seed);
}

// ---------- loading a problem ----------

// A new problem of a topic from a link without a seed (#indefinite, or #indefinite-i to turn a switch on).
function openTopic(c) {
  if (c.flags) setFlags(c.flags);
  load(newCode(c.topic));
}

function load(code) {
  const c = parseCode(code) || parseCode(newCode('indefinite'));
  if (c.seed === null) return openTopic(c);
  // The switches follow the problem (a shared link, say), so New problem gives more like it.
  if (USES_FLAGS.includes(c.topic)) setFlags(c.flags);
  const full = makeCode(c.topic, c.flags, c.seed);
  // Each new problem starts with the reference closed, so it's tried from memory first.
  Object.assign(state, { topic: c.topic, seed: c.seed, flags: c.flags, current: 0, solved: false, shownAny: false, refOpen: false, stepwise: false });
  state.p = generate(c.topic, state.flags, c.seed);
  if (location.hash.slice(1) !== full) history.replaceState(null, '', `#${full}`);
  $('problem-code').textContent = full;
  $('problem-code').href = `#${full}`;
  $('options-note').textContent = '';
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === c.topic));
  render();
}

function render() {
  const p = state.p;
  $('problem-kind').innerHTML = `${p.topic === 'mixed' ? 'Mixed practice' : GROUP[p.from]} <span class="sep">·</span> ${TITLES[p.from]}${state.stepwise ? ' <span class="sep">·</span> In steps' : ''}`;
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
  const html = state.p.figure(state.solved);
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

// A row's cells: { tex } (math), { text } (plain words, such as a label) or { key } (a box).
function rowHtml(parts) {
  const lead = parts.filter((x) => !x.key).map((x) => x.tex ?? x.text).join(' … ').replace(/"/g, '&quot;');
  const cell = (x) =>
    x.key ? inputHtml(x.key, lead, x.size) : x.text !== undefined ? `<span class="row-text">${x.text}</span>` : `<span class="lead">${texHtml(`\\displaystyle ${x.tex}`)}</span>`;
  return `<div class="row">${parts.map(cell).join('')}</div>`;
}

function stepHtml(s, i, multi) {
  const body = `${s.prompt ? `<p class="step-prompt">${s.prompt}</p>` : ''}
      ${s.rows.map(rowHtml).join('')}
      <div class="preview-row" hidden><span class="preview-label">Reads as</span><span class="preview"></span></div>
      ${state.p.stepwise && !state.stepwise ? '<div class="stepwise-offer"><button class="btn small steps-offer" data-act="stepwise" type="button">Break it into steps</button></div>' : ''}
      <div class="step-actions">
        <button class="btn primary small" data-act="check" type="button">Check</button>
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
  li.querySelector('[data-act=check]').addEventListener('click', () => checkStep(i));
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
  const v = values(li);
  const any = Object.values(v).some((x) => x.trim());
  row.hidden = !any;
  if (!any) return;
  const part = (t) => {
    const r = parseExpr(t, ['x', 't', 'C']);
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
    completeStep(i, 'correct', res.messages);
    return;
  }
  showMsgs(li.querySelector('.feedback'), res.messages);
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

// Fill in the right answer, then go on.
function reveal(i) {
  const li = stepEl(i);
  const s = state.p.steps[i];
  li.querySelectorAll('input.ans').forEach((el) => {
    const key = el.dataset.key;
    el.value = s.answer[key];
    if (el._mf) el._mf.value = s.answerTex?.[key] ?? s.answer[key];
    el.classList.remove('ok', 'bad', 'error');
  });
  state.shownAny = true;
  completeStep(i, 'shown');
}

// notes: messages that go with a right answer (a rounded decimal, say)
function completeStep(i, how, notes = []) {
  const li = stepEl(i);
  const s = state.p.steps[i];
  li.classList.add('done');
  if (how === 'shown') li.classList.add('shown');
  li.querySelectorAll('input.ans').forEach((el) => {
    el.readOnly = true;
    if (how === 'correct') el.classList.add('ok');
  });
  li.querySelector('.step-actions').hidden = true;
  li.querySelector('.stepwise-offer')?.remove();
  li.querySelector('.preview-row').hidden = true;
  const last = i === state.p.steps.length - 1;
  if (!li.classList.contains('single-step')) {
    li.querySelector('.step-badge').textContent = how === 'shown' ? 'shown' : '✓';
    li.querySelector('.step-body').hidden = true;
    const sum = li.querySelector('.step-summary');
    sum.innerHTML = (s.summary || '') + notes.map((m) => `<div class="msg ${m.kind} small">${m.html}</div>`).join('');
    sum.hidden = !sum.innerHTML;
    renderMath(sum);
    li.classList.remove('current');
  } else {
    showMsgs(li.querySelector('.feedback'), how === 'correct' ? [{ kind: 'good', html: '<b>Correct!</b>' }, ...notes] : []);
  }
  state.current = i + 1;
  if (last) finish();
  else activate(i + 1);
}

function finish() {
  state.solved = true;
  renderFigure();
  renderPanel();
  const p = state.p;
  const head = p.steps.length > 1
    ? `<div class="msg ${state.shownAny ? 'info' : 'good'}">${state.shownAny ? 'Here is the whole solution. Try another one, and see if you can do every step yourself.' : '<b>Done!</b> Here is the whole solution.'}</div>`
    : '';
  $('solution').innerHTML = `${head}<p class="solution-title">Solution</p>${p.solution}`;
  $('solution').hidden = false;
  renderMath($('solution'));
  $('next-btn').classList.add('primary');
}

// ---------- the page ----------

function init() {
  setUpEmbed();
  setFlags(EMBED ? { inv: embedFlag('inv'), bases: embedFlag('bases') } : savedFlags());
  // In a frame with the picker's buttons for a group (group=), the switches show if they apply to the
  // group and the address doesn't already turn one on.
  const kinds = groupKinds();
  if (kinds.some((t) => USES_FLAGS.includes(t)) && !embedFlag('inv') && !embedFlag('bases')) document.querySelector('.picker .options').classList.add('embed-shown');
  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => load(newCode(b.dataset.mode))));
  $('next-btn').addEventListener('click', () => load(newCode(nextKind(state.topic, isTopic))));
  for (const id of ['flag-inv', 'flag-bases']) {
    $(id).addEventListener('change', () => {
      try {
        if (!EMBED) localStorage.setItem(FLAG_STORE, letters(chosenFlags()));
      } catch (e) {}
      $('options-note').textContent = USES_FLAGS.includes(state.topic) ? 'New problems will use this setting.' : 'This applies to indefinite integrals and antiderivatives, evaluating definite integrals and Mixed practice.';
    });
  }
  $('ref-toggle').addEventListener('click', () => {
    state.refOpen = !state.refOpen;
    renderPanel();
  });
  window.addEventListener('hashchange', () => {
    const c = parseCode(location.hash);
    if (!c) return;
    if (c.seed === null) openTopic(c);
    else if (makeCode(c.topic, c.flags, c.seed) !== makeCode(state.topic, state.flags, state.seed)) load(location.hash);
  });
  document.querySelectorAll('.tex').forEach((el) => (el.innerHTML = texHtml(el.dataset.tex)));
  renderMath($('help'));
  load(location.hash || newCode(nextKind(kinds[0] || 'indefinite', isTopic)));
  startMathInput();
}

init();
