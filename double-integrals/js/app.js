// Activity 1: given a region, set up the iterated integral.
// Activity 2: given an iterated integral, reverse the order of integration.
//
// Activity 1 has three modes (one button each):
//   dydx – a region that can be done dy dx; the student sets it up dy dx
//   dxdy – a region that can be done dx dy; the student sets it up dx dy
//   any  – "Choose the order": any region; the student picks the order first (an order
//          that doesn't work is turned away at once), then sets it up
// Activity 2 has three: start from dy dx, start from dx dy, or either ("Mixed").
// (Old links to the modes "both" and "one" open "any".)
// In dydx and dxdy we never ask for an order whose strips run from a curve back to
// itself (e.g. x = ±sqrt(y) for y = x^2); in "any" mode such an answer is accepted,
// with a note explaining why it works.
//
// Every problem can be broken into steps: choose the order (in "any", if it isn't chosen
// yet), the outer limits, then where each strip enters R and where it leaves.
import { TEMPLATES } from './templates.js';
import { makeRng } from './rng.js';
import { parseExpr, plainText } from './mathenv.js';
import { regionPolygon } from './region.js';
import { RegionPlot, COLORS } from './plot.js';
import { checkSetup, checkOuterLimits, checkInnerLimit, ORDER_INFO, whyUnavailable, keptOriginalLimits } from './check.js';
import { startMathInput, refreshMathInput, setLimit, focusBox } from './mathinput.js';
import { nextKind, setUpEmbed } from './embed.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;

const tex = (s, display = false) => katex.renderToString(s, { throwOnError: false, displayMode: display });
const renderMath = (node) =>
  globalThis.renderMathInElement(node, {
    delimiters: [{ left: '$', right: '$', display: false }],
    throwOnError: false,
  });

const ORDERS = ['dydx', 'dxdy'];
const KEYS = ['a', 'b', 'lo', 'hi'];
const other = (o) => (o === 'dydx' ? 'dxdy' : 'dydx');
const L = (o) => `$${ORDER_INFO[o].label}$`;

const state = {
  mode: 'any',
  code: null,
  problem: null,
  poly: null,
  plot: null,
  solved: { dydx: false, dxdy: false },
  activity: 'setup', // 'setup' or 'reverse'
  given: null, // reverse: the order of the integral we show
  target: null, // reverse: the order the student writes
  strips: false,
  anim: null,
  picking: false,
  answerSeen: false, // already shown once for this problem: don't ask again
  answerAsked: false, // Show answer clicked once; waiting for the second click
  stepwise: false, // broken into steps
  stepOrder: null, // the order the steps set up (null until chosen)
  steps: [],
  current: 0,
};

// ---------- modes ----------

const usable = (p, o) => !!(p.orders[o] && !p.orders[o].self);

// (f is replaced by the problem's own name for the function: see fname)
const SETUP = 'Set up $\\iint_R f(x,y)\\,dA$ as an iterated integral';
// The integrand's name, f, g or h, from the seed: a problem code always reads the same.
const fname = (seed) => 'fgh'[(seed * 7 + 1) % 3];
const bothUsable = (p) => usable(p, 'dydx') && usable(p, 'dxdy');
const MODES = {
  // Activity 1: set up the integral
  dydx: {
    activity: 'setup',
    accepts: (p) => usable(p, 'dydx'),
    task: `${SETUP} in the order $dy\\,dx.$`,
  },
  dxdy: {
    activity: 'setup',
    accepts: (p) => usable(p, 'dxdy'),
    task: `${SETUP} in the order $dx\\,dy.$`,
  },
  any: {
    activity: 'setup',
    accepts: () => true,
    task: `Decide which order of integration to use, then s${SETUP.slice(1)}.`,
  },

  // Activity 2: reverse the order of a given integral.
  // Only regions where both orders are single, natural integrals.
  'from-dydx': { activity: 'reverse', accepts: bothUsable, given: () => 'dydx' },
  'from-dxdy': { activity: 'reverse', accepts: bothUsable, given: () => 'dxdy' },
  reverse: { activity: 'reverse', accepts: bothUsable, given: (seed) => (seed % 2 ? 'dydx' : 'dxdy') },
};
const isMode = (m) => Object.hasOwn(MODES, m);
const choosesOrder = (mode) => mode === 'any';

// ---------- problem codes: "<mode>-<template#>-<seed>" ----------

function generate(templateIndex, seed) {
  const T = TEMPLATES[templateIndex];
  return T.generate(makeRng(seed * 7919 + templateIndex * 104729 + 17));
}

function parseCode(str) {
  const m = /^#?(?:(any|one|dydx|dxdy|both|from-dydx|from-dxdy|reverse)-)?(\d+)-(\d+)$/.exec((str || '').trim());
  if (!m) return null;
  const t = +m[2] - 1;
  if (t < 0 || t >= TEMPLATES.length) return null;
  // "both" and "one" (set up in both orders, find the order that works) are gone: "any" covers them
  const mode = !m[1] || m[1] === 'both' || m[1] === 'one' ? 'any' : m[1];
  return { mode, t, seed: +m[3] };
}

function newCode(mode) {
  for (let tries = 0; tries < 500; tries++) {
    const t = Math.floor(Math.random() * TEMPLATES.length);
    const seed = 1000 + Math.floor(Math.random() * 9000);
    const code = `${mode}-${t + 1}-${seed}`;
    if (code !== state.code && MODES[mode].accepts(generate(t, seed))) return code;
  }
  return `any-1-1000`;
}

// ---------- integral builders (one per order) ----------

const builders = {};

function makeBuilders() {
  const host = $('builders');
  for (const o of ORDERS) {
    const block = document.createElement('div');
    block.className = 'builder-block';
    block.dataset.order = o;
    const box = (k, label) =>
      `<input class="lim" data-key="${k}" autocomplete="off" spellcheck="false" aria-label="${label}">`;
    block.innerHTML = `
      <div class="builder">
        <div class="int">${box('b', 'Outer upper limit')}<span class="int-glyph">${tex('\\displaystyle\\int')}</span>${box('a', 'Outer lower limit')}</div>
        <div class="int">${box('hi', 'Inner upper limit')}<span class="int-glyph">${tex('\\displaystyle\\int')}</span>${box('lo', 'Inner lower limit')}</div>
        <span class="integrand">${tex(`${state.fname}(x,y)\\,${ORDER_INFO[o].label}`)}</span>
      </div>
      <div class="preview-row"><span class="preview-label">Your integral:</span><span class="preview"></span></div>`;
    host.appendChild(block);
    const inputs = {};
    block.querySelectorAll('input.lim').forEach((el) => {
      const k = el.dataset.key;
      inputs[k] = el;
      el.addEventListener('input', () => {
        el.classList.remove('ok', 'bad', 'error');
        updatePreview(o);
      });
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') {
          if (e.key === 'Escape') endPick();
          return;
        }
        if (state.picking) return reveal(o, k);
        // Enter moves on to the next empty limit box, then checks.
        const boxes = [...$('builders').querySelectorAll('input.lim')].filter((b) => (b._mf || b).offsetParent);
        const i = boxes.indexOf(el);
        const next = [...boxes.slice(i + 1), ...boxes.slice(0, i)].find((b) => !b.value.trim() && !b.readOnly);
        if (el.value.trim() && next) focusBox(next);
        else check();
      });
      el.addEventListener('mousedown', (e) => {
        if (!state.picking) return;
        e.preventDefault();
        reveal(o, k);
      });
    });
    builders[o] = { block, inputs, preview: block.querySelector('.preview') };
  }
}

function clearBuilder(o) {
  for (const k of KEYS) {
    const el = builders[o].inputs[k];
    unreveal(el);
    setLimit(el, '');
    el.classList.remove('ok', 'bad', 'error');
  }
  updatePreview(o);
}

function part(o, k) {
  const p = parseExpr(builders[o].inputs[k].value);
  if (p.empty) return '\\square';
  if (p.error) return '\\color{#dc2626}{?}';
  return p.tex;
}

function updatePreview(o) {
  builders[o].preview.innerHTML = tex(
    `\\int_{${part(o, 'a')}}^{${part(o, 'b')}}\\!\\int_{${part(o, 'lo')}}^{${part(o, 'hi')}} ${state.fname}(x,y)\\,${ORDER_INFO[o].label}`,
    true
  );
}

// The radio's choice (null if none yet).
const chosenOrder = () => {
  const r = document.querySelector('input[name=order]:checked');
  return r ? r.value : null;
};

// The orders the student is currently working on.
function activeOrders() {
  if (state.stepwise) return state.stepOrder ? [state.stepOrder] : [];
  if (state.activity === 'reverse') return [state.target];
  const o = chosenOrder();
  return o ? [o] : [];
}

function updateBuilderVisibility() {
  const act = activeOrders();
  for (const o of ORDERS) builders[o].block.hidden = !act.includes(o);
}

// ---------- loading a problem ----------

function load(code) {
  let parsed = parseCode(code);
  if (!parsed) return load(newCode(state.mode));
  let problem = generate(parsed.t, parsed.seed);
  if (!MODES[parsed.mode].accepts(problem)) parsed = { ...parsed, mode: 'any' }; // hand-edited link
  code = `${parsed.mode}-${parsed.t + 1}-${parsed.seed}`;

  const mode = MODES[parsed.mode];
  state.mode = parsed.mode;
  state.activity = mode.activity;
  state.given = mode.given ? mode.given(parsed.seed) : null;
  state.target = state.given && other(state.given);
  state.code = code;
  state.fname = fname(parsed.seed);
  state.problem = problem;
  state.poly = regionPolygon(problem);
  state.solved = { dydx: false, dxdy: false };
  history.replaceState(null, '', '#' + code);
  $('problem-code').textContent = code;
  $('problem-code').href = '#' + code;
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.mode));
  const card = document.querySelector(`.mode-card[data-mode="${state.mode}"]`);
  const group = card.closest('.picker-group');
  const kind = $('problem-kind');
  kind.className = `problem-kind ${state.activity}`;
  kind.innerHTML = `${group.querySelector('.group-name').textContent}<span class="sep">·</span>${card.querySelector('.mode-title').innerHTML}`;
  state.chip = kind.innerHTML;

  if (state.activity === 'reverse') {
    const d = problem.orders[state.given];
    $('statement').innerHTML =
      `<span>Reverse the order of integration: rewrite this integral over a region $R$ as an integral in the order $${ORDER_INFO[state.target].label}.$</span>` +
      `<span class="given">${tex(integralTex(d, state.given), true)}</span>`;
  } else {
    $('statement').innerHTML = `Let $R$ be ${problem.statement}. ${mode.task.replace('f(x,y)', `${state.fname}(x,y)`)}`;
  }
  renderMath($('statement'));

  state.plot = new RegionPlot($('plot'), problem, state.poly);
  if (state.activity === 'reverse') state.plot.showPointLabels(false); // no corners are given
  renderLegend();

  // order radios: shown only when the student must choose the order.
  // In the practice modes the (hidden) radio still records the order.
  $('order-choice').hidden = !choosesOrder(state.mode);
  document.querySelectorAll('input[name=order]').forEach((r) => {
    r.checked = r.value === state.mode;
    r.disabled = false;
    r.closest('label').classList.remove('unavailable');
  });

  // the whole problem, not broken into steps
  Object.assign(state, { stepwise: false, stepOrder: null, steps: [], current: 0 });
  $('steps').hidden = true;
  $('steps').innerHTML = '';
  $('build').hidden = true;
  $('builders').hidden = false;
  $('stepwise-offer').hidden = false;
  $('stepwise-offer').after($('actions'));
  for (const id of ['check-btn', 'reveal-btn', 'answer-btn']) $(id).hidden = false;

  for (const o of ORDERS) clearBuilder(o);
  updateBuilderVisibility();
  endPick();
  $('feedback').innerHTML = '';
  $('answer').hidden = true;
  cancelAnswerConfirm();
  state.answerSeen = false;
  $('answer-btn').textContent = 'Show answer';
  $('points-btn').hidden = state.activity === 'setup' && problem.pointsGiven;
  $('points-btn').textContent = 'Show intersection points';
  // Strips follow the order being set up. Only when reversing (two orders in play) can
  // the student switch (and while choosing the order in steps: see renderSteps).
  $('strip-orient').hidden = state.activity !== 'reverse';
  setRegionVisible(false);
  setStripOrientRadio(state.target === 'dxdy' ? 'h' : 'v');
  stopStrips();
}

function integralTex(d, o) {
  return `\\int_{${d.a.tex}}^{${d.b.tex}}\\!\\int_{${d.lo.tex}}^{${d.hi.tex}} ${state.fname}(x,y)\\,${ORDER_INFO[o].label}`;
}

function curveName(c, html = true) {
  if (c.kind === 'seg') return `the edge from $(${c.p.join(', ')})$ to $(${c.q.join(', ')})$`;
  return html ? `$${c.tex}$` : c.tex;
}

function swatch(i) {
  return `<span class="swatch" style="background:${COLORS[i % COLORS.length]}"></span>`;
}

function renderLegend() {
  const { curves } = state.problem;
  const lg = $('legend');
  if (curves.every((c) => c.kind === 'seg')) {
    lg.innerHTML = '';
    return;
  }
  lg.innerHTML = curves.map((c, i) => `<span class="legend-item">${swatch(i)}${curveName(c)}</span>`).join('');
  renderMath(lg);
}

// ---------- checking ----------

function selfNote(o) {
  const d = state.problem.orders[o];
  const { inner, strips } = ORDER_INFO[o];
  return (
    `Each ${strips} strip starts and ends on the same curve, $${d.self}.$ ` +
    `This order works only because we can solve $${d.self}$ for $${inner}$ on each side: ` +
    `$${inner} = ${d.lo.tex}$ and $${inner} = ${d.hi.tex}.$`
  );
}

function showMessages(msgs) {
  $('feedback').innerHTML = msgs.map((m) => `<div class="msg ${m.kind}">${m.html}</div>`).join('');
  renderMath($('feedback'));
}

function runCheck(o) {
  const b = builders[o];
  const vals = Object.fromEntries(KEYS.map((k) => [k, b.inputs[k].value]));
  const res = checkSetup(state.problem, o, vals, state.plot.regionBox);
  for (const k of KEYS) {
    const el = b.inputs[k];
    el.classList.remove('ok', 'bad', 'error');
    if (res.fields[k] && !el.classList.contains('revealed')) el.classList.add(res.fields[k]);
  }
  if (res.status === 'correct') state.solved[o] = true;
  return res;
}

function check() {
  endPick();
  const act = activeOrders();
  if (!act.length) {
    showMessages([{ kind: 'info', html: 'First choose an order of integration.' }]);
    return;
  }

  const o = act[0];
  const res = runCheck(o);
  let msgs = res.messages.slice();
  if (state.activity === 'reverse' && res.status !== 'correct') {
    const vals = Object.fromEntries(KEYS.map((k) => [k, builders[o].inputs[k].value]));
    if (keptOriginalLimits(state.problem, state.given, vals)) {
      msgs = [
        {
          kind: 'bad',
          html:
            `It looks like you kept the original limits and only changed $${ORDER_INFO[state.given].label}$ to $${ORDER_INFO[o].label}.$ ` +
            `Reversing the order means describing the same region with ${ORDER_INFO[o].strips} strips instead, ` +
            `so the limits have to be worked out again from the region. Try sketching it first.`,
        },
      ];
    }
  }
  if (res.status === 'correct') msgs.unshift({ kind: 'good', html: `<b>Correct!</b>${solvedNote(o)}` });
  showMessages(msgs);
}

// What to add to "Correct!" for the order o.
function solvedNote(o) {
  let extra = '';
  if (state.problem.orders[o].self) extra += ' ' + selfNote(o);
  if (state.activity === 'reverse') extra += ' Both integrals describe the same region.';
  if (choosesOrder(state.mode)) {
    const p = state.problem;
    const ot = other(o);
    if (!p.orders[ot]) {
      // (the other order was never on offer: nothing to add)
    } else if (p.orders[ot].self) {
      extra += ` The ${L(ot)} order also works, but only because $${p.orders[ot].self}$ can be solved for $${ORDER_INFO[ot].inner}$ on each side.`;
    } else if (state.solved[ot]) {
      extra += ' You’ve now set it up in both orders.';
    } else if (!state.stepwise) {
      extra += ` This region can also be described in the ${L(ot)} order. Try it!`;
    }
  }
  return extra;
}

// In "Choose the order": a pick is checked at once. An order that doesn't work is turned
// away (and crossed out); if both work, the student is told so. Returns whether it works.
function orderPicked(o, show) {
  const p = state.problem;
  if (!p.orders[o]) {
    show([{ kind: 'warn', html: `<b>That order doesn’t work here.</b> ${whyUnavailable(p, o)} Use the ${L(other(o))} order instead.` }]);
    return false;
  }
  const ot = other(o);
  if (p.orders[ot]) {
    const only = p.orders[ot].self
      ? ` (${L(ot)} works only because $${p.orders[ot].self}$ can be solved for $${ORDER_INFO[ot].inner}$ on each side)`
      : '';
    show([{ kind: 'info', html: `Either order works for this region${only}. You’re using ${L(o)}.` }]);
  } else show([]);
  return true;
}

// ---------- revealing one limit ----------

function startPick() {
  const act = activeOrders();
  if (!act.length) {
    showMessages([{ kind: 'info', html: 'First choose an order of integration.' }]);
    return;
  }
  if (act.length === 1 && !state.problem.orders[act[0]]) {
    // this order is unavailable: say so, as Check does
    showMessages(checkSetup(state.problem, act[0], {}, state.plot.regionBox).messages);
    return;
  }
  state.picking = true;
  $('builders').classList.add('picking');
  $('pick-prompt').hidden = false;
  $('reveal-btn').textContent = 'Cancel';
}

function endPick() {
  state.picking = false;
  $('builders').classList.remove('picking');
  $('pick-prompt').hidden = true;
  $('reveal-btn').textContent = 'Show a limit';
}

function reveal(o, k) {
  const lim = state.problem.orders[o][k];
  const el = builders[o].inputs[k];
  setLimit(el, lim.text ?? plainText(lim.s), lim.tex);
  el.classList.remove('ok', 'bad', 'error');
  el.classList.add('revealed');
  el.readOnly = true;
  el.title = 'This limit was revealed';
  endPick();
  updatePreview(o);
}

function unreveal(el) {
  el.classList.remove('revealed');
  el.readOnly = false;
  el.title = '';
}

// ---------- showing the region ----------

// The graph starts hidden so students sketch R themselves first.
function setRegionVisible(on) {
  $('region-view').hidden = !on;
  $('region-placeholder').hidden = on;
  if (!on) stopStrips();
  updateButtons();
}

// Gray out (and disable) buttons that don't apply right now.
function updateButtons() {
  const graph = regionVisible();
  const noOrder = activeOrders().length === 0;
  // (while choosing the order in steps, the strips can be shown either way)
  $('strip-btn').disabled = !graph || (noOrder && !state.stepwise);
  $('points-btn').disabled = !graph;
  $('check-btn').disabled = noOrder;
  $('reveal-btn').disabled = noOrder;
}
const regionVisible = () => !$('region-view').hidden;

// ---------- strips ----------

function setStripOrientRadio(v) {
  document.querySelector(`input[name=strip-orient][value=${v}]`).checked = true;
}

function stripOrient() {
  if (!$('strip-orient').hidden) return document.querySelector('input[name=strip-orient]:checked').value;
  return activeOrders()[0] === 'dxdy' ? 'h' : 'v';
}

function setStripFromSlider() {
  const orient = stripOrient();
  const [lo, hi] = state.plot.stripRange(orient);
  const t = lo + ((hi - lo) * $('strip-slider').value) / 1000;
  const info = state.plot.setStrip(orient, t);
  if (!info) return;
  const v = orient === 'v' ? 'x' : 'y';
  const [enter, leave] = info.curves;
  const key = `${orient}${enter}-${leave}`;
  const cap = $('strip-caption');
  if (cap.dataset.key !== key) {
    const C = state.problem.curves;
    const dir = orient === 'v' ? ['bottom', 'top'] : ['left', 'right'];
    cap.innerHTML =
      `At <span class="tval"></span>, the strip enters $R$ at the ${dir[0]} through ${swatch(enter)}${curveName(C[enter])} ` +
      `and leaves at the ${dir[1]} through ${swatch(leave)}${curveName(C[leave])}.`;
    renderMath(cap);
    cap.dataset.key = key;
  }
  cap.querySelector('.tval').textContent = `${v} = ${t.toFixed(2)}`;
}

function startStrips() {
  state.strips = true;
  $('strip-controls').hidden = false;
  $('strip-btn').textContent = 'Hide strips';
  $('strip-caption').dataset.key = '';
  cancelAnimationFrame(state.anim);
  // sweep once across the region, then leave the slider for the student
  const t0 = performance.now();
  const dur = 2600;
  const stepFn = (now) => {
    const s = Math.min(1, (now - t0) / dur);
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * s);
    $('strip-slider').value = Math.round(eased * 1000 * 0.98 + 10);
    setStripFromSlider();
    if (s < 1) state.anim = requestAnimationFrame(stepFn);
    else {
      $('strip-slider').value = 500;
      setStripFromSlider();
    }
  };
  state.anim = requestAnimationFrame(stepFn);
}

function stopStrips() {
  state.strips = false;
  cancelAnimationFrame(state.anim);
  $('strip-controls').hidden = true;
  $('strip-btn').textContent = 'Show strips';
  if (state.plot) state.plot.clearStrip();
}

// ---------- answer ----------

// The first click on Show answer suggests a smaller hint; a second click shows it.
// Skipped once the student has it right (they're just comparing).
function smallerHints() {
  const hints = [];
  if (!$('reveal-btn').disabled) hints.push('<b>Show a limit</b> to see just one of the limits');
  if (!regionVisible()) hints.push('<b>Show region</b> to check your sketch');
  else if (!$('strip-btn').disabled && !state.strips) hints.push('<b>Show strips</b> to see how the strips enter and leave $R$');
  if (!$('stepwise-offer').hidden) hints.push('<b>Break it into steps</b>');
  return hints;
}

function askBeforeAnswer() {
  state.answerAsked = true;
  const btn = $('answer-btn');
  btn.textContent = 'Yes, show the answer';
  btn.classList.add('confirming');
  const hints = smallerHints();
  const lead = hints.length
    ? `Before you look at the whole answer, try a smaller hint: ${hints.join(', or ')}.`
    : 'Are you sure you want to see the whole answer?';
  showMessages([{ kind: 'info nudge', html: `${lead} Still stuck? Click <b>Yes, show the answer</b>.` }]);
}

function cancelAnswerConfirm() {
  if (!state.answerAsked) return;
  state.answerAsked = false;
  $('answer-btn').textContent = 'Show answer';
  $('answer-btn').classList.remove('confirming');
  document.querySelectorAll('#feedback .nudge').forEach((m) => m.remove());
}

function showAnswer() {
  const box = $('answer');
  if (!box.hidden) {
    box.hidden = true;
    $('answer-btn').textContent = 'Show answer';
    return;
  }
  const act = activeOrders();
  const solved = act.length > 0 && act.every((o) => state.solved[o]);
  if (!state.answerAsked && !solved && !state.answerSeen) {
    askBeforeAnswer();
    return;
  }
  cancelAnswerConfirm();
  state.answerSeen = true;
  const shown =
    state.activity === 'reverse'
      ? [state.target]
      : state.mode === 'dydx' || state.mode === 'dxdy'
        ? [state.mode]
        : ORDERS;
  const rows = shown.map((o) => {
    const d = state.problem.orders[o];
    if (!d) {
      const why = state.problem.why && state.problem.why[o];
      const text =
        why && why.kind === 'inverse'
          ? `is not practical: you would need to solve $${why.tex}$ for $${ORDER_INFO[o].inner}.$`
          : 'would require splitting $R$ into more than one integral.';
      return `<div class="answer-row"><span>The order ${L(o)} ${text}</span></div>`;
    }
    const integral = tex(integralTex(d, o), true);
    const note = d.self
      ? `<span class="answer-note">(works only because $${d.self}$ can be solved for $${ORDER_INFO[o].inner}$ on each side)</span>`
      : '';
    return `<div class="answer-row">${integral}${note}</div>`;
  });
  box.innerHTML = rows.join('');
  renderMath(box);
  box.hidden = false;
  $('answer-btn').textContent = 'Hide answer';
}

// ---------- broken into steps ----------

// [where a strip enters, where it leaves] for each order
const SIDES = { dydx: ['bottom', 'top'], dxdy: ['left', 'right'] };
const limitText = (lim) => lim.text ?? plainText(lim.s);
const limBox = (k, label) => `<input class="lim" data-key="${k}" autocomplete="off" spellcheck="false" aria-label="${label}">`;

function startSteps() {
  endPick();
  cancelAnswerConfirm();
  const fixed = state.activity === 'reverse' ? state.target : state.mode === 'dydx' || state.mode === 'dxdy' ? state.mode : null;
  const o = fixed || chosenOrder();
  Object.assign(state, { stepwise: true, stepOrder: o, current: 0, steps: o ? limitSteps(o) : [chooseStep()] });
  $('order-choice').hidden = true;
  $('builders').hidden = true;
  $('stepwise-offer').hidden = true;
  $('answer').hidden = true;
  for (const id of ['check-btn', 'reveal-btn', 'answer-btn']) $(id).hidden = true;
  $('feedback').innerHTML = '';
  $('problem-kind').innerHTML = `${state.chip}<span class="sep">·</span>In steps`;
  $('feedback').after($('actions')); // (in a frame, New problem goes under the result)
  $('steps').hidden = false;
  renderSteps();
}

// Choose the order (only in "Choose the order", when it isn't chosen yet).
function chooseStep() {
  const label = (o) => `<span>$${ORDER_INFO[o].label}$ <span class="choice-sub">(${ORDER_INFO[o].strips} strips)</span></span>`;
  return {
    title: 'Choose the order',
    prompt: 'Which order of integration describes $R$ with a single iterated integral?',
    choose: true,
    html: `<div class="choices">${ORDERS.map((o) => `<button class="choice" type="button" data-order="${o}">${label(o)}</button>`).join('')}</div>`,
    hint: () =>
      'Picture vertical strips across $R.$ If every one enters $R$ through the same curve and leaves through the same curve, ' +
      '$dy\\,dx$ works. Horizontal strips do the same for $dx\\,dy.$' +
      (regionVisible() ? ' Click <b>Show strips</b> to watch them.' : ' Click <b>Show region</b>, then <b>Show strips</b>, to watch them.'),
    show() {
      // an order that works, preferring one whose strips don't start and end on one curve
      const p = state.problem;
      const o = ORDERS.find((k) => usable(p, k)) || ORDERS.find((k) => p.orders[k]);
      this.el.querySelector(`.choice[data-order="${o}"]`).classList.add('revealed');
      orderChosen(o, 'shown');
    },
  };
}

function orderChosen(o, how) {
  state.stepOrder = o;
  const p = state.problem;
  const ot = other(o);
  const s = state.steps[state.current];
  s.summary = p.orders[ot]
    ? `<p>Either order works for this region${p.orders[ot].self ? ` (${L(ot)} only because $${p.orders[ot].self}$ can be solved for $${ORDER_INFO[ot].inner}$ on each side)` : ''}. Use ${L(o)}.</p>`
    : `<p>Use ${L(o)}.</p>`;
  state.steps.push(...limitSteps(o));
  // the strips now follow the order
  setStripOrientRadio(o === 'dydx' ? 'v' : 'h');
  completeStep(how);
  if (state.strips) startStrips();
}

// The given integral of a reverse problem, read as a description of R.
function givenRegionText() {
  const g = state.given;
  const d = state.problem.orders[g];
  const { inner, outer } = ORDER_INFO[g];
  return (
    `The given integral says $R$ is the region where $${d.a.tex} \\le ${outer} \\le ${d.b.tex}$ and $${d.lo.tex} \\le ${inner} \\le ${d.hi.tex}.$ ` +
    `Sketch it (or click <b>Show region</b>). Now describe the same region with ${ORDER_INFO[state.target].strips} strips. `
  );
}

function limitSteps(o) {
  const p = state.problem;
  const d = p.orders[o];
  const { inner, outer, label, strips } = ORDER_INFO[o];
  const [enters, leaves] = SIDES[o];
  const showFirst = () => (regionVisible() ? '' : 'Click <b>Show region</b>, then ');
  const curveHint = (k) =>
    d.self
      ? `Each strip starts and ends on the same curve, $${d.self}.$ Solve it for $${inner}{:}$ the ${k === 'lo' ? 'smaller' : 'larger'} solution is where the strip ${k === 'lo' ? 'enters' : 'leaves'}.`
      : `${showFirst() || 'Click '}<b>Show strips</b>: the colored dot at the ${k === 'lo' ? enters : leaves} of the strip shows the curve it ${k === 'lo' ? 'enters' : 'leaves'} through. Solve that curve’s equation for $${inner}.$`;
  const range = `$${d.a.tex}$ and $${d.b.tex}$`;
  return [
    {
      key: 'outer',
      keys: ['a', 'b'],
      title: `Find the range of $${outer}$`,
      prompt:
        (state.activity === 'reverse' ? givenRegionText() : '') +
        `With $${label},$ the outer integral is with respect to $${outer}.$ Its limits are the smallest and largest values of $${outer}$ in $R.$`,
      html: `<div class="step-row">${limBox('a', `Smallest ${outer}`)}${tex(`\\le ${outer} \\le`)}${limBox('b', `Largest ${outer}`)}</div>`,
      check: (v) => checkOuterLimits(p, o, v, state.plot.regionBox),
      answer: { a: d.a, b: d.b },
      hint: () =>
        p.pointsGiven
          ? `The corners of $R$ are given: $R$ runs from the smallest to the largest $${outer}$-coordinate among them.`
          : `The ${o === 'dydx' ? 'leftmost and rightmost' : 'lowest and highest'} points of $R$ are usually where two boundary curves meet: solve their equations together. ` +
            (regionVisible() ? 'Click <b>Show intersection points</b> to check.' : 'Click <b>Show region</b> to check your sketch.'),
      summary: () => `<p>$${d.a.tex} \\le ${outer} \\le ${d.b.tex}$</p>`,
    },
    {
      key: 'lo',
      keys: ['lo'],
      title: 'Where each strip enters $R$',
      prompt:
        `Picture a ${strips} strip through $R,$ at some $${outer}$ between ${range}. It enters $R$ at the ${enters}, through one of the boundary curves. ` +
        `Write that curve as $${inner}$ in terms of $${outer}{:}$ it’s the lower limit of the inner integral.`,
      html: `<div class="step-row">${tex(`${inner} =`)}${limBox('lo', 'Lower limit of the inner integral')}</div>`,
      check: (v) => checkInnerLimit(p, o, 'lo', v.lo),
      answer: { lo: d.lo },
      hint: () => curveHint('lo'),
      summary: () => `<p>Each strip enters at the ${enters}: $${inner} = ${d.lo.tex}$</p>`,
    },
    {
      key: 'hi',
      keys: ['hi'],
      title: 'Where each strip leaves $R$',
      prompt: `The same strip leaves $R$ at the ${leaves}. Write that curve as $${inner}$ in terms of $${outer}{:}$ it’s the upper limit of the inner integral.`,
      html: `<div class="step-row">${tex(`${inner} =`)}${limBox('hi', 'Upper limit of the inner integral')}</div>`,
      check: (v) => checkInnerLimit(p, o, 'hi', v.hi),
      answer: { hi: d.hi },
      hint: () => curveHint('hi'),
      summary: () => `<p>Each strip leaves at the ${leaves}: $${inner} = ${d.hi.tex}$</p>`,
    },
  ];
}

function stepEl(i) {
  return $('steps').querySelector(`.step[data-i="${i}"]`);
}

// Draw every step: the ones done (as one-line summaries), the current one, and the ones to come.
function renderSteps() {
  const host = $('steps');
  host.innerHTML = state.steps
    .map((s, i) => {
      const status = i < state.current ? `done${s.how === 'shown' ? ' shown' : ''}` : i === state.current ? 'current' : 'todo';
      const badge = i < state.current ? (s.how === 'shown' ? 'shown' : '✓') : '';
      const body =
        i === state.current
          ? `<div class="step-body">
              <p class="step-prompt">${s.prompt}</p>
              ${s.html}
              <div class="step-actions">
                ${s.choose ? '' : '<button class="btn primary small" data-act="check" type="button">Check</button>'}
                <button class="btn small" data-act="hint" type="button">Hint</button>
                <button class="btn small last-resort" data-act="show" type="button">Show this step</button>
              </div>
              <div class="hint msg info" hidden></div>
              <div class="feedback" aria-live="polite"></div>
            </div>`
          : '';
      const summary = i < state.current ? `<div class="step-summary">${typeof s.summary === 'function' ? s.summary() : s.summary}</div>` : '';
      return `<li class="step ${status}" data-i="${i}">
          <div class="step-head"><span class="step-num">${i + 1}</span><span class="step-title">${s.title}</span><span class="step-badge">${badge}</span></div>
          ${body}${summary}
        </li>`;
    })
    .join('');
  renderMath(host);
  renderBuild();
  // While the order is being chosen, the strips can go either way.
  $('strip-orient').hidden = !(state.activity === 'reverse' || (state.stepwise && !state.stepOrder));
  updateButtons();
  const s = state.steps[state.current];
  if (!s) return;
  s.el = stepEl(state.current);
  wireStep(s);
  refreshMathInput();
  const first = s.el.querySelector('input.lim, .choice');
  if (first) (first.matches('input') ? focusBox(first) : first.focus({ preventScroll: true }));
}

function stepFeedback(s, msgs) {
  const fb = s.el.querySelector('.feedback');
  fb.innerHTML = msgs.map((m) => `<div class="msg ${m.kind}">${m.html}</div>`).join('');
  renderMath(fb);
}

function wireStep(s) {
  const li = s.el;
  li.querySelector('[data-act=check]')?.addEventListener('click', () => checkStep(s));
  li.querySelector('[data-act=hint]').addEventListener('click', () => {
    const h = li.querySelector('.hint');
    h.innerHTML = `<b>Hint:</b> ${s.hint()}`;
    renderMath(h);
    h.hidden = false;
  });
  li.querySelector('[data-act=show]').addEventListener('click', () => (s.choose ? s.show() : showStep(s)));
  li.querySelectorAll('.choice').forEach((btn) =>
    btn.addEventListener('click', () => {
      const o = btn.dataset.order;
      // (when it works, what orderPicked says goes in the step's summary instead)
      if (!orderPicked(o, (msgs) => stepFeedback(s, msgs))) {
        btn.classList.add('wrong');
        btn.disabled = true;
        return;
      }
      btn.classList.add('correct');
      orderChosen(o, 'correct');
    })
  );
  li.querySelectorAll('input.lim').forEach((el) => {
    el.addEventListener('input', () => {
      el.classList.remove('ok', 'bad', 'error');
      renderBuild();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      // Enter moves on to the next empty box of this step, then checks.
      const boxes = [...li.querySelectorAll('input.lim')];
      const next = boxes.find((b) => b !== el && !b.value.trim());
      if (el.value.trim() && next) focusBox(next);
      else checkStep(s);
    });
  });
}

function stepValues(s) {
  return Object.fromEntries([...s.el.querySelectorAll('input.lim')].map((el) => [el.dataset.key, el.value]));
}

function checkStep(s) {
  const res = s.check(stepValues(s));
  s.el.querySelectorAll('input.lim').forEach((el) => {
    el.classList.remove('ok', 'bad', 'error');
    const f = res.fields[el.dataset.key];
    if (f) el.classList.add(f);
  });
  if (res.status === 'correct') completeStep('correct');
  else stepFeedback(s, res.messages);
}

// Show this step: fill in its limits, then go on.
function showStep(s) {
  s.el.querySelectorAll('input.lim').forEach((el) => {
    const lim = s.answer[el.dataset.key];
    setLimit(el, limitText(lim), lim.tex);
  });
  completeStep('shown');
}

function completeStep(how) {
  const s = state.steps[state.current];
  s.how = how;
  state.current++;
  if (state.current >= state.steps.length) finishSteps();
  renderSteps();
}

function finishSteps() {
  const o = state.stepOrder;
  state.solved[o] = true;
  const shown = state.steps.some((s) => s.how === 'shown');
  showMessages([
    {
      kind: shown ? 'info' : 'good',
      html: `<b>${shown ? 'Here is the integral.' : 'Done!'}</b> ${tex(integralTex(state.problem.orders[o], o), true)}${solvedNote(o)}`,
    },
  ]);
}

// The integral, built up as the steps are done: a limit appears once its step is done.
function renderBuild() {
  const o = state.stepOrder;
  const host = $('build');
  if (!state.stepwise || !o) {
    host.hidden = true;
    return;
  }
  const d = state.problem.orders[o];
  const done = new Set(state.steps.slice(0, state.current).flatMap((s) => s.keys || []));
  const part = (k) => (done.has(k) ? d[k].tex : '\\square');
  host.innerHTML =
    `<span class="build-label">Your integral:</span>` +
    tex(`\\int_{${part('a')}}^{${part('b')}}\\!\\int_{${part('lo')}}^{${part('hi')}} ${state.fname}(x,y)\\,${ORDER_INFO[o].label}`, true);
  host.hidden = false;
}

// ---------- wiring ----------

function init() {
  setUpEmbed();
  document.querySelectorAll('.tex[data-tex]').forEach((n) => {
    n.innerHTML = tex(n.dataset.tex);
  });
  makeBuilders();
  startMathInput();

  document.querySelectorAll('.mode-card').forEach((b) =>
    b.addEventListener('click', () => load(newCode(b.dataset.mode)))
  );
  document.querySelectorAll('input[name=order]').forEach((r) =>
    r.addEventListener('change', () => {
      $('feedback').innerHTML = '';
      endPick();
      if (!orderPicked(r.value, showMessages)) {
        // turned away: crossed out, and no builder
        r.checked = false;
        r.disabled = true;
        r.closest('label').classList.add('unavailable');
      }
      updateBuilderVisibility();
      updateButtons();
      setStripOrientRadio(r.value === 'dydx' ? 'v' : 'h');
      if (state.strips) startStrips();
    })
  );
  document.querySelectorAll('input[name=strip-orient]').forEach((r) =>
    r.addEventListener('change', () => state.strips && startStrips())
  );
  $('check-btn').addEventListener('click', check);
  $('steps-btn').addEventListener('click', startSteps);
  $('region-btn').addEventListener('click', () => setRegionVisible(true));
  $('strip-btn').addEventListener('click', () => (state.strips ? stopStrips() : startStrips()));
  $('strip-slider').addEventListener('input', () => {
    cancelAnimationFrame(state.anim);
    setStripFromSlider();
  });
  $('points-btn').addEventListener('click', () => {
    const on = $('points-btn').textContent.startsWith('Show');
    state.plot.showPointLabels(on);
    $('points-btn').textContent = on ? 'Hide intersection points' : 'Show intersection points';
  });
  $('answer-btn').addEventListener('click', showAnswer);
  // Doing anything else (a hint, a check, typing) withdraws the "are you sure?".
  const withdraw = (e) => {
    if (state.answerAsked && !e.target.closest('#answer-btn')) cancelAnswerConfirm();
  };
  document.addEventListener('click', withdraw, true);
  $('builders').addEventListener('input', withdraw);
  $('reveal-btn').addEventListener('click', () => (state.picking ? endPick() : startPick()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') endPick();
  });
  // New problem: shown only in a frame (index.html?embed), where there is no picker
  $('next-btn').addEventListener('click', () => load(newCode(nextKind(state.mode, isMode))));
  // A link to a problem code opens that problem; a link to a kind (#dydx, #reverse, …) opens a new problem of that kind.
  const open = () => {
    const h = location.hash.slice(1);
    if (h && h === state.code) return;
    load(parseCode(h) ? h : newCode(isMode(h) ? h : nextKind('any', isMode)));
  };
  window.addEventListener('hashchange', open);
  open();
}

init();
