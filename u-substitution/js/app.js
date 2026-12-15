// u-substitution review.
//
// Step by step (two modes): the integral is done one step at a time, each step
// checked before the next opens.
//   steps      indefinite: choose u, find du, rewrite, integrate, back-substitute
//   steps-def  definite:   choose u, find du, change the limits, rewrite, integrate, evaluate
// Quick practice (four modes, plus a random mix of them):
//   choose-u   multiple choice: which u?
//   anti       type the antiderivative
//   def        type the value of a definite integral
//   mc         multiple choice: which antiderivative? (the wrong ones are common mistakes)
import { TEMPLATES, RULES } from './templates.js';
import { makeRng } from './rng.js';
import { parseExpr, compile, close } from './mathenv.js';
import { checkU, checkDu, checkLimit, checkULimits, checkXLimits, checkLabeledXLimits, withLimits, checkG, checkGanti, checkF, checkValue, whyWrong } from './check.js';
import { setMathInput, mathInputSaved, refreshMathInput, focusBox } from './mathinput.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const tex = (s, display = false) => katex.renderToString(s, { throwOnError: false, displayMode: display });
const renderMath = (node) =>
  globalThis.renderMathInElement(node, { delimiters: [{ left: '$', right: '$', display: false }], throwOnError: false });

// ---------- modes ----------

const MODES = {
  steps: { group: 'guided', definite: false, kind: 'steps' },
  'steps-def': { group: 'guided', definite: true, kind: 'steps' },
  'choose-u': { group: 'quick', definite: false, kind: 'choose', accepts: (p) => p.badU.length >= 2 },
  anti: { group: 'quick', definite: false, kind: 'anti' },
  def: { group: 'quick', definite: true, kind: 'value' },
  mc: { group: 'quick', definite: false, kind: 'mc', accepts: (p) => wrongChoices(p).length >= 3 },
};
const MIX = ['choose-u', 'anti', 'def', 'mc', 'mc'];

const state = {
  picker: 'steps', // the card that is selected (may be 'mix')
  mode: 'steps', // the mode of this problem
  code: null,
  t: 0,
  seed: 0,
  p: null,
  steps: [],
  current: 0,
  solved: false,
  hints: [],
  hintsShown: 0,
  answerAsked: false,
  answerSeen: false,
};

// ---------- problem codes: "<mode>-<template#>-<seed>" ----------

function generate(t, seed, definite) {
  return TEMPLATES[t].generate(makeRng(seed * 7919 + t * 104729 + 17), definite);
}

function parseCode(str) {
  const m = /^#?(steps|steps-def|choose-u|anti|def|mc)-(\d+)-(\d+)$/.exec((str || '').trim());
  if (!m) return null;
  const t = +m[2] - 1;
  if (t < 0 || t >= TEMPLATES.length) return null;
  return { mode: m[1], t, seed: +m[3] };
}

function newCode(picker) {
  const mode = picker === 'mix' ? MIX[Math.floor(Math.random() * MIX.length)] : picker;
  const M = MODES[mode];
  for (let tries = 0; tries < 300; tries++) {
    const t = Math.floor(Math.random() * TEMPLATES.length);
    const seed = 1000 + Math.floor(Math.random() * 9000);
    const code = `${mode}-${t + 1}-${seed}`;
    if (code === state.code || (state.p && t === state.t && tries < 50)) continue; // a different kind of problem
    if (!M.accepts || M.accepts(generate(t, seed, M.definite))) return code;
  }
  return `${mode}-1-1000`;
}

// ---------- helpers ----------

function samplesOf(p) {
  const [lo, hi] = p.domain;
  return Array.from({ length: 9 }, (_, i) => lo + ((hi - lo) * (i + 0.41)) / 9);
}
const sameUpToConst = (p, a, b) => {
  const ds = samplesOf(p).map((x) => compile(a)({ x }) - compile(b)({ x }));
  return ds.every((d) => Number.isFinite(d) && close(d, ds[0], 1e-7));
};
// The wrong antiderivatives, leaving out any that equal an earlier one.
function wrongChoices(p) {
  const out = [];
  for (const w of p.wrongF) {
    if (sameUpToConst(p, w.F.s, p.F.s)) continue;
    if (out.some((o) => sameUpToConst(p, o.F.s, w.F.s))) continue;
    out.push(w);
  }
  return out;
}
function shuffle(arr, seed) {
  const r = makeRng(seed * 31 + 7);
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const showMsgs = (host, msgs) => {
  host.innerHTML = msgs.map((m) => `<div class="msg ${m.kind}">${m.html}</div>`).join('');
  renderMath(host);
};
const intTex = (p, definite) =>
  definite ? `\\int_{${p.def.a.tex}}^{${p.def.b.tex}} ${p.f.tex}\\,dx` : `\\int ${p.f.tex}\\,dx`;
const ruleTex = (p) => p.rules.map((k) => `$${RULES[k]}$`).join(' and ');
// The evaluation bar:  G(u) |_a^b
const evalTex = (G, a, b) => `\\left. ${G} \\,\\right|_{${a}}^{${b}}`;
const isExact = (t) => !/\\ln|\\pi|e|\\sqrt/.test(t);

// The worked solution. For a definite integral, the method the student chose
// ('u': change to u-limits, 'x': keep the x-limits) comes first, then the other one.
function solutionHtml(p, definite, limits = 'u') {
  const D = p.def;
  let html = `<p>Let $u = ${p.u.tex}$. Then $du = ${p.du.tex}\\,dx$, so $${p.solve}$.</p>`;
  if (!definite) {
    html += tex(
      `\\begin{aligned} ${intTex(p, false)} &= \\int ${p.g.tex}\\,du \\\\ &= ${p.G.tex} + C \\\\ &= ${p.F.tex} + C \\end{aligned}`,
      true
    );
    html += `<p class="check-line">Check: $\\dfrac{d}{dx}\\Big[ ${p.F.tex} \\Big] = ${p.f.tex}$.</p>`;
    return html;
  }
  const v = compile(D.value.s)({});
  const value = `${D.value.tex}${isExact(D.value.tex) ? '' : ` \\approx ${v.toFixed(4)}`}`;
  const uWay =
    `<p>When $x = ${D.a.tex}$, $u = ${D.ua.tex}$; when $x = ${D.b.tex}$, $u = ${D.ub.tex}$. So</p>` +
    tex(
      `\\begin{aligned} ${intTex(p, true)} &= \\int_{${D.ua.tex}}^{${D.ub.tex}} ${p.g.tex}\\,du \\\\ ` +
        `&= ${evalTex(p.G.tex, D.ua.tex, D.ub.tex)} \\\\ &= ${value} \\end{aligned}`,
      true
    );
  const xa = `x = ${D.a.tex}`;
  const xb = `x = ${D.b.tex}`;
  const xWay =
    `<p>Keep the limits, but while the integral is in terms of $u$, write them as $${xa}$ and $${xb}$: they are still values of $x$. So</p>` +
    tex(
      `\\begin{aligned} ${intTex(p, true)} &= \\int_{${xa}}^{${xb}} ${p.g.tex}\\,du \\\\ ` +
        `&= ${evalTex(p.G.tex, xa, xb)} \\\\ &= ${evalTex(p.F.tex, D.a.tex, D.b.tex)} \\\\ &= ${value} \\end{aligned}`,
      true
    );
  const ways = { u: ['Changing the limits to $u$-values', uWay], x: ['Keeping the $x$-limits', xWay] };
  const [first, second] = limits === 'x' ? ['x', 'u'] : ['u', 'x'];
  html += `<h4 class="way-title">${ways[first][0]}</h4>${ways[first][1]}`;
  html += `<h4 class="way-title other">Or: ${ways[second][0].toLowerCase()}</h4>${ways[second][1]}`;
  return html;
}

// ---------- the method panel ----------

const METHOD = {
  u: ['Choose $u$', 'an inside function whose derivative is also in the integrand, up to a constant factor'],
  du: ['Find $du$', "$du = u'(x)\\,dx$"],
  lim: ['Change the limits', 'from $x$-values to $u$-values'],
  g: ['Rewrite in terms of $u$', 'replace every $x$ and $dx$, so that only $u$ and $du$ are left'],
  G: ['Integrate', 'with respect to $u$'],
  F: ['Back-substitute', 'replace $u$ with its formula in $x$'],
  val: ['Evaluate', 'at the $u$-limits: no need to go back to $x$'],
  gx: ['Rewrite in terms of $u$', 'keep the limits, written as $x = a$ and $x = b$'],
  Gx: ['Integrate', 'with respect to $u$; the limits are still $x$-values'],
  Fx: ['Back-substitute', 'replace $u$ with its formula in $x$'],
  valx: ['Evaluate', 'at the $x$-limits'],
};
// The two methods for a definite integral, offered before step 1.
const LIMIT_METHODS = {
  u: {
    title: 'Change to $u$-limits',
    desc: 'Find the values of $u$ that go with the $x$-limits, and use them from then on.',
  },
  x: {
    title: 'Keep the $x$-limits',
    desc: 'While the integral is in terms of $u$, write the limits as $x = a$ and $x = b$. Go back to $x$ before evaluating.',
  },
};
// The steps. For a definite integral they depend on the method for the limits
// (limits: 'u' or 'x'), which the student chooses before step 1.
const stepKeys = (definite, limits = 'u') => {
  if (!definite) return ['u', 'du', 'g', 'G', 'F'];
  return limits === 'x' ? ['u', 'du', 'gx', 'Gx', 'Fx', 'valx'] : ['u', 'du', 'lim', 'g', 'G', 'val'];
};

// Keep "$x$-limits" and the like on one line.
const noBreak = (html) => html.replace(/\$([xu])\$-([a-z]+)/g, '<span class="nw">$$$1$$-$2</span>');

function renderMethod() {
  const definite = MODES[state.mode].definite;
  const guided = MODES[state.mode].kind === 'steps';
  // Quick practice shows the u-limits method; step by step shows the chosen one.
  const limits = guided ? state.limits : 'u';
  if (definite && !limits) {
    $('method').innerHTML =
      noBreak('<li class="current"><span class="m-title">Choose a method for the limits</span><span class="m-desc">change them to $u$-limits, or keep the $x$-limits</span></li>') +
      '<li class="later"><span class="m-title">Then the steps</span><span class="m-desc">they depend on the method you choose</span></li>';
    renderMath($('method'));
    return;
  }
  const keys = stepKeys(definite, limits);
  $('method').innerHTML = keys
    .map((k, i) => {
      const cls = !guided ? '' : i < state.current || state.solved ? 'done' : i === state.current ? 'current' : '';
      return `<li class="${cls}"><span class="m-title">${METHOD[k][0]}</span><span class="m-desc">${noBreak(METHOD[k][1])}</span></li>`;
    })
    .join('');
  renderMath($('method'));
}

// ---------- step by step ----------

const square = '\\square';
function partTex(str, vars) {
  const m = /^\s*([xu])\s*=(.*)$/.exec(str || '');
  if (m) return `${m[1]} = ${partTex(m[2], vars)}`;
  const r = parseExpr(str, vars);
  if (r.empty) return square;
  if (r.error) return '\\color{#dc2626}{?}';
  return r.tex;
}

function buildSteps(p, definite, limits = 'u') {
  const D = p.def;
  const f = {
    u: ['x'], du: ['x', 'dx'], ua: [], ub: [], g: ['u', 'du'], ga: [], gb: [], G: definite ? ['u'] : ['u', 'C'], Ga: [], Gb: [], F: ['x', 'C'], val: [],
    gx: ['u', 'du'], gxa: [], gxb: [], Gx: ['u'], Gxa: [], Gxb: [], Fx: ['x'], Fa: [], Fb: [], valx: [],
  };
  const steps = {
    u: {
      prompt: 'Choose an inside function whose derivative also appears in the integrand (up to a constant factor).',
      rows: [{ lead: 'u =', key: 'u' }],
      preview: (v) => `u = ${v.u}`,
      check: (v) => checkU(p, v.u),
      hint: p.look,
      summary: `u = ${p.u.tex}`,
    },
    du: {
      prompt: `Differentiate $u = ${p.u.tex}$, and write $du$ in terms of $x$ and $dx$.`,
      rows: [{ lead: 'du =', key: 'du' }],
      preview: (v) => `du = ${v.du}`,
      check: (v) => checkDu(p, v.du),
      hint: `Find $\\frac{du}{dx}$, the derivative of $${p.u.tex}$, then multiply by $dx$.`,
      summary: `du = ${p.du.tex}\\,dx`,
    },
    gx: definite && {
      prompt: `Rewrite the integral in terms of $u$. Keep the limits, but write them as $x = ${D.a.tex}$ and $x = ${D.b.tex}$: they are still values of $x$.`,
      rows: [{ lead: `\\displaystyle ${intTex(p, true)} =`, bigInt: true, limits: ['gxa', 'gxb'], key: 'gx' }],
      preview: (v) => `\\int_{${v.gxa}}^{${v.gxb}} ${v.gx}`,
      check: (v) => withLimits(checkG(p, v.gx), 'gx', checkLabeledXLimits(p, v.gxa, v.gxb, 'gxa', 'gxb')),
      hint: `Since $du = ${p.du.tex}\\,dx$, we have $${p.solve}$. For the limits, write $x = ${D.a.tex}$ below and $x = ${D.b.tex}$ above.`,
      summary: `${intTex(p, true)} = \\int_{x = ${D.a.tex}}^{x = ${D.b.tex}} ${p.g.tex}\\,du`,
    },
    Gx: definite && {
      prompt: 'Find an antiderivative with respect to $u$, and write the limits on the evaluation bar. They are still values of $x$.',
      rows: [{ lead: `\\displaystyle \\int_{x = ${D.a.tex}}^{x = ${D.b.tex}} ${p.g.tex}\\,du =`, key: 'Gx', bar: ['Gxa', 'Gxb'] }],
      preview: (v) => evalTex(v.Gx, v.Gxa, v.Gxb),
      check: (v) => withLimits(checkGanti(p, v.Gx, true), 'Gx', checkLabeledXLimits(p, v.Gxa, v.Gxb, 'Gxa', 'Gxb')),
      hint: `Use ${ruleTex(p)}.${p.ruleNote ? ' ' + p.ruleNote : ''} The limits on the bar are the same: $x = ${D.a.tex}$ and $x = ${D.b.tex}$.`,
      summary: `\\int_{x = ${D.a.tex}}^{x = ${D.b.tex}} ${p.g.tex}\\,du = ${evalTex(p.G.tex, `x = ${D.a.tex}`, `x = ${D.b.tex}`)}`,
    },
    Fx: definite && {
      prompt: `Go back to $x$: replace $u$ with $${p.u.tex}$. Now the limits on the bar are plain $x$-values.`,
      rows: [{ lead: `\\displaystyle ${evalTex(p.G.tex, `x = ${D.a.tex}`, `x = ${D.b.tex}`)} =`, key: 'Fx', bar: ['Fa', 'Fb'] }],
      preview: (v) => evalTex(v.Fx, v.Fa, v.Fb),
      check: (v) => withLimits(checkF(p, v.Fx, true), 'Fx', checkXLimits(p, v.Fa, v.Fb, 'Fa', 'Fb')),
      hint: `Replace each $u$ in $${p.G.tex}$ with $${p.u.tex}$. The limits are $${D.a.tex}$ and $${D.b.tex}$.`,
      summary: `${evalTex(p.G.tex, `x = ${D.a.tex}`, `x = ${D.b.tex}`)} = ${evalTex(p.F.tex, D.a.tex, D.b.tex)}`,
    },
    valx: definite && {
      prompt: 'Evaluate: the value at the upper limit minus the value at the lower limit.',
      rows: [{ lead: `\\displaystyle ${evalTex(p.F.tex, D.a.tex, D.b.tex)} =`, key: 'valx', size: 'short' }],
      preview: (v) => `${v.valx}`,
      check: (v) => checkValue(p, v.valx, 'x'),
      hint: `Evaluate $${p.F.tex}$ at $x = ${D.b.tex}$, then subtract its value at $x = ${D.a.tex}$.`,
      summary: `${evalTex(p.F.tex, D.a.tex, D.b.tex)} = ${D.value.tex}`,
    },
    lim: definite && {
      prompt: `Find the values of $u$ that go with the limits $x = ${D.a.tex}$ and $x = ${D.b.tex}$.`,
      rows: [
        { lead: `\\text{When } x = ${D.a.tex}\\text{:}\\quad u =`, key: 'ua', size: 'short' },
        { lead: `\\text{When } x = ${D.b.tex}\\text{:}\\quad u =`, key: 'ub', size: 'short' },
      ],
      preview: (v) => `x = ${D.a.tex} \\;\\Rightarrow\\; u = ${v.ua}, \\qquad x = ${D.b.tex} \\;\\Rightarrow\\; u = ${v.ub}`,
      check: (v) => {
        const a = checkLimit(p, 'a', v.ua);
        const b = checkLimit(p, 'b', v.ub);
        const ok = (r) => r.status === 'correct';
        const msgs = [];
        if (!ok(a)) msgs.push(...a.messages.map((m) => ({ ...m, html: `<b>Lower limit:</b> ${m.html}` })));
        if (!ok(b)) msgs.push(...b.messages.map((m) => ({ ...m, html: `<b>Upper limit:</b> ${m.html}` })));
        if (ok(a) && ok(b) && compile(D.ub.s)({}) < compile(D.ua.s)({})) {
          msgs.push({ kind: 'info', html: 'The new upper limit is smaller than the lower one. That’s fine: keep them in this order.' });
        }
        return { status: ok(a) && ok(b) ? 'correct' : 'wrong', messages: msgs, fields: { ua: a.status, ub: b.status } };
      },
      hint: `Plug each $x$-limit into $u = ${p.u.tex}$.`,
      summary: `x = ${D.a.tex} \\;\\Rightarrow\\; u = ${D.ua.tex}, \\qquad x = ${D.b.tex} \\;\\Rightarrow\\; u = ${D.ub.tex}`,
    },
    g: {
      prompt: definite
        ? 'Rewrite the integral in terms of $u$, with the $u$-limits: replace every $x$ and $dx$, so that only $u$ and $du$ are left.'
        : 'Rewrite the integral in terms of $u$: replace every $x$ and $dx$, so that only $u$ and $du$ are left.',
      rows: [
        definite
          ? { lead: `\\displaystyle ${intTex(p, true)} =`, bigInt: true, limits: ['ga', 'gb'], key: 'g' }
          : { lead: `\\displaystyle ${intTex(p, false)} = \\int`, key: 'g' },
      ],
      preview: (v) => (definite ? `\\int_{${v.ga}}^{${v.gb}} ${v.g}` : `\\int ${v.g}`),
      check: (v) => (definite ? withLimits(checkG(p, v.g), 'g', checkULimits(p, v.ga, v.gb, 'ga', 'gb')) : checkG(p, v.g)),
      hint: `Since $du = ${p.du.tex}\\,dx$, we have $${p.solve}$.${definite ? ' The limits are the $u$-values from step 4.' : ''}`,
      summary: definite
        ? `${intTex(p, true)} = \\int_{${D.ua.tex}}^{${D.ub.tex}} ${p.g.tex}\\,du`
        : `${intTex(p, false)} = \\int ${p.g.tex}\\,du`,
    },
    G: {
      prompt: definite
        ? 'Find an antiderivative with respect to $u$, and write the limits on the evaluation bar.'
        : 'Find an antiderivative with respect to $u$.',
      rows: [
        definite
          ? { lead: `\\displaystyle \\int_{${D.ua.tex}}^{${D.ub.tex}} ${p.g.tex}\\,du =`, key: 'G', bar: ['Ga', 'Gb'] }
          : { lead: `\\displaystyle \\int ${p.g.tex}\\,du =`, key: 'G' },
      ],
      preview: (v) => (definite ? evalTex(v.G, v.Ga, v.Gb) : v.G),
      check: (v) => (definite ? withLimits(checkGanti(p, v.G, true), 'G', checkULimits(p, v.Ga, v.Gb, 'Ga', 'Gb')) : checkGanti(p, v.G)),
      hint: `Use ${ruleTex(p)}.${p.ruleNote ? ' ' + p.ruleNote : ''}${definite ? ' The limits on the bar are the same $u$-limits.' : ''}`,
      summary: definite
        ? `\\int_{${D.ua.tex}}^{${D.ub.tex}} ${p.g.tex}\\,du = ${evalTex(p.G.tex, D.ua.tex, D.ub.tex)}`
        : `\\int ${p.g.tex}\\,du = ${p.G.tex} + C`,
    },
    F: {
      prompt: `Write the answer in terms of $x$: replace $u$ with $${p.u.tex}$.`,
      rows: [{ lead: `\\displaystyle ${intTex(p, false)} =`, key: 'F' }],
      preview: (v) => v.F,
      check: (v) => checkF(p, v.F),
      hint: `Replace each $u$ in $${p.G.tex}$ with $${p.u.tex}$.`,
      summary: `${intTex(p, false)} = ${p.F.tex} + C`,
    },
    val: definite && {
      prompt: 'Evaluate: the value at the upper limit minus the value at the lower limit.',
      rows: [{ lead: `\\displaystyle ${evalTex(p.G.tex, D.ua.tex, D.ub.tex)} =`, key: 'val', size: 'short' }],
      preview: (v) => `${v.val}`,
      check: (v) => checkValue(p, v.val, 'u'),
      hint: `Evaluate $${p.G.tex}$ at $u = ${D.ub.tex}$, then subtract its value at $u = ${D.ua.tex}$.`,
      summary: `${evalTex(p.G.tex, D.ua.tex, D.ub.tex)} = ${D.value.tex}`,
    },
  };
  return stepKeys(definite, limits).map((k) => ({ key: k, title: METHOD[k][0], vars: f, ...steps[k] }));
}

function fieldHtml(key, label, size) {
  return `<input class="ans${size ? ' ' + size : ''}" data-key="${key}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${label}">`;
}

// Limit boxes, stacked: upper on top, lower below (the lower one comes first in tab order).
const limitsHtml = ([lo, hi], cls) =>
  `<span class="limits ${cls}">${fieldHtml(lo, 'lower limit', 'lim')}${fieldHtml(hi, 'upper limit', 'lim')}</span>`;

function rowHtml(r) {
  let html = tex(r.lead);
  if (r.bigInt) html += `<span class="bigint">${tex('\\displaystyle\\int')}</span>`;
  if (r.limits) html += limitsHtml(r.limits, 'int-limits');
  html += fieldHtml(r.key, r.key, r.size);
  if (r.bar) html += limitsHtml(r.bar, 'eval-bar');
  if (r.trail) html += tex(r.trail);
  return `<div class="row">${html}</div>`;
}

function stepHtml(s, i) {
  const body = `<p class="step-prompt">${s.prompt}</p>
        ${s.rows.map(rowHtml).join('')}
        <div class="preview-row" hidden><span class="preview-label">Reads as</span><span class="preview"></span></div>
        <div class="step-actions">
          <button class="btn primary small" data-act="check">Check</button>
          <button class="btn small" data-act="hint">Hint</button>
          <button class="btn small last-resort" data-act="show">Show this step</button>
        </div>
        <div class="hint msg info" hidden></div>
        <div class="feedback" aria-live="polite"></div>`;
  return `
    <li class="step todo" data-i="${i}">
      <div class="step-head"><span class="step-num">${i + 1}</span><span class="step-title">${s.title}</span><span class="step-badge"></span></div>
      <div class="step-body" data-feedback-host hidden>${body}</div>
      <div class="step-summary" hidden></div>
    </li>`;
}

function wireStep(li) {
  const i = +li.dataset.i;
  const s = state.steps[i];
  li.querySelectorAll('input.ans').forEach((el) => {
    el.setAttribute('aria-label', `Step ${i + 1}: ${el.dataset.key}`);
    el.addEventListener('input', () => {
      el.classList.remove('ok', 'bad', 'error');
      updatePreview(i);
      withdraw();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      // With more than one box, Enter moves on to the next empty one, then checks.
      const boxes = [...li.querySelectorAll('input.ans')];
      const k = boxes.indexOf(el);
      const next = [...boxes.slice(k + 1), ...boxes.slice(0, k)].find((b) => !b.value.trim());
      if (el.value.trim() && next) focusBox(next);
      else checkStep(i);
    });
  });
  li.querySelector('[data-act=check]').addEventListener('click', () => checkStep(i));
  li.querySelector('[data-act=hint]').addEventListener('click', () => {
    const h = li.querySelector('.hint');
    h.innerHTML = s.hint;
    renderMath(h);
    h.hidden = false;
  });
  li.querySelector('[data-act=show]').addEventListener('click', () => completeStep(i, 'shown'));
}

function renderSteps() {
  const definite = MODES[state.mode].definite;
  state.current = 0;
  // A definite integral: first ask how the student handles the limits.
  if (definite && !state.limits) {
    const D = state.p.def;
    $('work').innerHTML = `
      <div class="method-choice">
        <p class="step-prompt">Before you start: how do you like to handle the limits, $x = ${D.a.tex}$ and $x = ${D.b.tex}$?</p>
        <div class="choices how">${Object.entries(LIMIT_METHODS)
          .map(([k, m]) => `<button class="choice how-opt" data-limits="${k}"><span class="how-title">${m.title}</span><span class="how-desc">${m.desc}</span></button>`)
          .join('')}</div>
      </div>`;
    renderMath($('work'));
    $('work').querySelectorAll('.how-opt').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.limits = btn.dataset.limits;
        state.preferredLimits = state.limits; // used for the next problems too, until changed
        renderSteps();
        activate(0);
      })
    );
    renderMethod();
    return;
  }
  state.steps = buildSteps(state.p, definite, state.limits || 'u');
  const chosen = definite
    ? `<div class="method-chosen"><span>Method: <b>${LIMIT_METHODS[state.limits].title}</b></span><button class="btn small" id="change-method">Change method</button></div>`
    : '';
  $('work').innerHTML = `${chosen}<ol class="steps">${state.steps.map(stepHtml).join('')}</ol>`;
  const steps = [...$('work').querySelectorAll('.step')];
  renderMath($('work'));
  steps.forEach(wireStep);
  if (definite) {
    $('change-method').addEventListener('click', () => {
      state.limits = null;
      state.solved = false;
      $('feedback').innerHTML = '';
      $('solution').hidden = true;
      $('next-btn').classList.remove('primary');
      renderSteps();
    });
  }
  refreshMathInput();
  activate(0, false);
}

function stepEl(i) {
  return $('work').querySelector(`.step[data-i="${i}"]`);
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
  const s = state.steps[i];
  const raw = values(li);
  const any = Object.values(raw).some((x) => x.trim());
  const row = li.querySelector('.preview-row');
  row.hidden = !any;
  if (!any) return;
  const parts = Object.fromEntries(Object.entries(raw).map(([k, x]) => [k, partTex(x, s.vars[k])]));
  row.querySelector('.preview').innerHTML = tex(s.preview(parts), true);
}

function activate(i, focus = true) {
  state.current = i;
  $('work').querySelectorAll('.step').forEach((li) => {
    const j = +li.dataset.i;
    li.classList.toggle('current', j === i);
    li.classList.toggle('todo', j > i);
    li.querySelector('.step-body').hidden = j !== i;
  });
  renderMethod();
  if (focus) {
    const first = stepEl(i).querySelector('input.ans');
    if (first) focusBox(first);
    stepEl(i).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

const FIELD_CLASS = { correct: 'ok', alt: 'ok', wrong: 'bad', redo: 'error', form: 'error', error: 'error' };

function checkStep(i) {
  if (i !== state.current) return;
  const li = stepEl(i);
  const s = state.steps[i];
  const res = s.check(values(li));
  const fields = res.fields || { [s.rows[0].key]: res.status };
  li.querySelectorAll('input.ans').forEach((el) => {
    el.classList.remove('ok', 'bad', 'error');
    const c = FIELD_CLASS[fields[el.dataset.key]];
    if (c) el.classList.add(c);
  });
  if (res.status === 'correct' || res.status === 'alt') {
    completeStep(i, 'correct', res.messages);
    return;
  }
  showMsgs(li.querySelector('.feedback'), res.messages);
}

function completeStep(i, how, notes = []) {
  const li = stepEl(i);
  const s = state.steps[i];
  li.classList.remove('current', 'todo');
  li.classList.add('done', how);
  li.querySelector('.step-body').hidden = true;
  li.querySelector('.step-badge').textContent = how === 'shown' ? 'shown' : '✓';
  const sum = li.querySelector('.step-summary');
  sum.innerHTML = tex(s.summary, true) + notes.map((m) => `<div class="msg ${m.kind} small">${m.html}</div>`).join('');
  renderMath(sum);
  sum.hidden = false;
  if (i + 1 < state.steps.length) activate(i + 1);
  else finishSteps();
}

function finishSteps() {
  state.solved = true;
  state.current = state.steps.length;
  renderMethod();
  const shown = $('work').querySelectorAll('.step.shown').length;
  const definite = MODES[state.mode].definite;
  const lead = shown
    ? '<b>Done.</b> Here is the whole solution. Try another one, and see if you can do every step yourself.'
    : `<b>Well done!</b> You did every step yourself.${definite ? '' : ' Remember that you can always check an antiderivative by differentiating it.'}`;
  showMsgs($('feedback'), [{ kind: 'good', html: lead }]);
  showSolution();
  $('next-btn').classList.add('primary');
  $('feedback').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- quick practice ----------

function renderTyped(kind) {
  const p = state.p;
  const definite = kind === 'value';
  const lead = `\\displaystyle ${intTex(p, definite)} =`;
  const key = definite ? 'val' : 'F';
  $('work').innerHTML = `
    <div class="row big">${tex(lead)}${fieldHtml(key, definite ? 'The value of the integral' : 'An antiderivative', definite ? 'short' : '')}</div>
    <div class="preview-row" hidden><span class="preview-label">Reads as</span><span class="preview"></span></div>`;
  const el = $('work').querySelector('input.ans');
  const vars = definite ? [] : ['x', 'C'];
  el.addEventListener('input', () => {
    el.classList.remove('ok', 'bad', 'error');
    const row = $('work').querySelector('.preview-row');
    row.hidden = !el.value.trim();
    const t = partTex(el.value, vars);
    row.querySelector('.preview').innerHTML = tex(t, true);
    withdraw();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') checkTyped();
  });
  refreshMathInput();
}

function checkTyped() {
  if (state.solved) return;
  const p = state.p;
  const kind = MODES[state.mode].kind;
  const el = $('work').querySelector('input.ans');
  const res = kind === 'value' ? checkValue(p, el.value) : checkF(p, el.value);
  el.classList.remove('ok', 'bad', 'error');
  const c = FIELD_CLASS[res.status];
  if (c) el.classList.add(c);
  if (res.status === 'correct' || res.status === 'alt') {
    succeed([{ kind: 'good', html: '<b>Correct!</b> Here is a worked solution to compare with yours.' }, ...res.messages]);
    return;
  }
  showMsgs($('feedback'), res.messages);
}

function succeed(msgs) {
  state.solved = true;
  showMsgs($('feedback'), msgs);
  showSolution();
  $('next-btn').classList.add('primary');
  $('hint-btn').disabled = true;
  $('answer-btn').hidden = true;
}

function renderChoices(kind) {
  const p = state.p;
  const items =
    kind === 'choose'
      ? [{ tex: `u = ${p.u.tex}`, right: true }, ...p.badU.slice(0, 3).map((b) => ({ tex: `u = ${b.u.tex}`, why: b.why }))]
      : [{ tex: `${p.F.tex} + C`, right: true }, ...wrongChoices(p).slice(0, 3).map((w) => ({ tex: `${w.F.tex} + C`, why: whyWrong(p, w) }))];
  const order = shuffle(items, state.seed + state.t * 13);
  $('work').innerHTML = `<div class="choices${kind === 'mc' ? ' math' : ''}">${order
    .map((it, i) => `<button class="choice" data-i="${i}"${it.right ? ' data-right' : ''}>${tex('\\displaystyle ' + it.tex)}</button>`)
    .join('')}</div>`;
  $('work').querySelectorAll('.choice').forEach((btn) =>
    btn.addEventListener('click', () => {
      const it = order[+btn.dataset.i];
      withdraw();
      if (it.right) {
        btn.classList.add('correct');
        $('work').querySelector('.choices').classList.add('done');
        $('work').querySelectorAll('.choice').forEach((b) => (b.disabled = true));
        if (kind === 'choose') {
          succeed([
            {
              kind: 'good',
              html:
                `<b>Yes!</b> With $u = ${p.u.tex}$, $du = ${p.du.tex}\\,dx$, so $${p.solve}$. ` +
                `The integral becomes $\\int ${p.g.tex}\\,du$, which you can do with ${ruleTex(p)}.`,
            },
          ]);
          $('solution').hidden = true;
          $('steps-btn').textContent = 'Finish it step by step';
          $('steps-btn').classList.add('primary');
        } else {
          succeed([{ kind: 'good', html: '<b>Correct!</b> Here is how to get it.' }]);
        }
      } else {
        btn.classList.add('wrong');
        btn.disabled = true;
        showMsgs($('feedback'), [{ kind: 'bad', html: `<b>Not this one.</b> ${it.why} Try again.` }]);
      }
    })
  );
}

// ---------- hints and the answer ----------

function quickHints(p, kind) {
  if (kind === 'choose') return [p.look];
  const D = p.def;
  const h = [p.look, `Let $u = ${p.u.tex}$. Then $du = ${p.du.tex}\\,dx$, so $${p.solve}$.`];
  if (kind === 'value') {
    h.push(`When $x = ${D.a.tex}$, $u = ${D.ua.tex}$, and when $x = ${D.b.tex}$, $u = ${D.ub.tex}$. So the integral is $\\int_{${D.ua.tex}}^{${D.ub.tex}} ${p.g.tex}\\,du$.`);
  } else {
    h.push(`The integral becomes $\\int ${p.g.tex}\\,du$. Use ${ruleTex(p)}.`);
  }
  return h;
}

function showHint() {
  if (state.hintsShown >= state.hints.length) return;
  const n = ++state.hintsShown;
  $('hints').innerHTML = state.hints
    .slice(0, n)
    .map((h, i) => `<div class="msg info"><b>Hint${state.hints.length > 1 ? ' ' + (i + 1) : ''}:</b> ${h}</div>`)
    .join('');
  renderMath($('hints'));
  const left = state.hints.length - n;
  $('hint-btn').textContent = left ? 'Another hint' : 'No more hints';
  $('hint-btn').disabled = !left;
}

function showSolution() {
  const box = $('solution');
  box.innerHTML = `<h3 class="solution-title">Solution</h3>${solutionHtml(state.p, MODES[state.mode].definite, state.limits || 'u')}`;
  renderMath(box);
  box.hidden = false;
}

function showAnswer() {
  if (!state.answerAsked && !state.answerSeen && !state.solved) {
    state.answerAsked = true;
    const btn = $('answer-btn');
    btn.textContent = 'Yes, show the answer';
    btn.classList.add('confirming');
    const options = [];
    if (state.hintsShown < state.hints.length) options.push('<b>Show a hint</b>');
    options.push('<b>Do it step by step</b>');
    showMsgs($('feedback'), [
      { kind: 'info nudge', html: `Before you look at the whole answer, try ${options.join(' or ')}. Still stuck? Click <b>Yes, show the answer</b>.` },
    ]);
    return;
  }
  withdraw();
  state.answerSeen = true;
  const kind = MODES[state.mode].kind;
  if (kind === 'choose' || kind === 'mc') {
    const choices = $('work').querySelector('.choices');
    choices.classList.add('done');
    choices.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
    choices.querySelector('.choice[data-right]').classList.add('revealed');
  }
  $('feedback').innerHTML = '';
  if (kind === 'choose') {
    showMsgs($('feedback'), [
      {
        kind: 'info',
        html: `Use $u = ${state.p.u.tex}$. Then $du = ${state.p.du.tex}\\,dx$, so $${state.p.solve}$, and the integral becomes $\\int ${state.p.g.tex}\\,du$.`,
      },
    ]);
  } else {
    showSolution();
  }
  $('answer-btn').hidden = true;
  $('hint-btn').disabled = true;
  $('next-btn').classList.add('primary');
}
function withdraw() {
  if (!state.answerAsked) return;
  state.answerAsked = false;
  $('answer-btn').textContent = 'Show answer';
  $('answer-btn').classList.remove('confirming');
  document.querySelectorAll('#feedback .nudge').forEach((m) => m.remove());
}

// ---------- loading a problem ----------

const CARD_TITLES = {
  steps: 'Indefinite integral',
  'steps-def': 'Definite integral',
  'choose-u': 'Choose <i>u</i>',
  anti: 'Find the antiderivative',
  def: 'Evaluate a definite integral',
  mc: 'Multiple choice',
};
const PROMPTS = {
  steps: 'Find the integral by substitution, one step at a time.',
  'choose-u': 'Which substitution makes this integral simplest?',
  anti: 'Find the antiderivative. Any correct form is accepted.',
  value: 'Evaluate the definite integral. Give an exact answer if you can.',
  mc: 'Which of these is the antiderivative?',
};

function load(code, picker = state.picker) {
  const parsed = parseCode(code);
  if (!parsed) return load(newCode(picker), picker);
  const M = MODES[parsed.mode];
  const p = generate(parsed.t, parsed.seed, M.definite);
  if (M.accepts && !M.accepts(p)) return load(`anti-${parsed.t + 1}-${parsed.seed}`, 'anti'); // a hand-edited link
  Object.assign(state, {
    picker: picker === 'mix' || picker === parsed.mode ? picker : parsed.mode,
    mode: parsed.mode,
    code: `${parsed.mode}-${parsed.t + 1}-${parsed.seed}`,
    t: parsed.t,
    seed: parsed.seed,
    p,
    current: 0,
    limits: state.preferredLimits || null,
    solved: false,
    hintsShown: 0,
    answerAsked: false,
    answerSeen: false,
  });
  history.replaceState(null, '', '#' + state.code);
  $('problem-code').textContent = state.code;
  $('problem-code').href = '#' + state.code;
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.picker));

  const kind = M.kind;
  const group = M.group === 'guided' ? 'Step by step' : 'Quick practice';
  const mix = state.picker === 'mix' ? 'Random mix<span class="sep">·</span>' : '';
  const chip = $('problem-kind');
  chip.className = `problem-kind ${M.group}`;
  chip.innerHTML = `${group}<span class="sep">·</span>${mix}${CARD_TITLES[state.mode]}`;

  $('prompt').innerHTML = PROMPTS[kind === 'steps' ? 'steps' : kind === 'choose' ? 'choose-u' : kind];
  renderMath($('prompt'));
  $('given').innerHTML = kind === 'steps' || kind === 'choose' || kind === 'mc' ? tex(intTex(p, M.definite) + (kind === 'mc' ? ' = \\;?' : ''), true) : '';
  ['hints', 'feedback'].forEach((id) => ($(id).innerHTML = ''));
  $('solution').hidden = true;

  // buttons
  const typed = kind === 'anti' || kind === 'value';
  state.hints = kind === 'steps' ? [] : quickHints(p, kind);
  $('check-btn').hidden = !typed;
  $('hint-btn').hidden = kind === 'steps';
  $('hint-btn').disabled = false;
  $('hint-btn').textContent = 'Show a hint';
  $('steps-btn').hidden = kind === 'steps';
  $('steps-btn').textContent = 'Do it step by step';
  $('steps-btn').classList.remove('primary');
  $('answer-btn').hidden = kind === 'steps';
  $('answer-btn').textContent = 'Show answer';
  $('answer-btn').classList.remove('confirming');
  $('next-btn').classList.remove('primary');
  $('mathkb').hidden = kind === 'choose' || kind === 'mc';
  $('help').hidden = kind === 'choose' || kind === 'mc';

  // Step by step: the buttons (just Next problem) go after the solution.
  if (kind === 'steps') $('solution').after($('actions'));
  else $('hints').before($('actions'));

  if (kind === 'steps') renderSteps();
  else if (typed) renderTyped(kind);
  else renderChoices(kind);
  renderMethod();
}

// ---------- wiring ----------

function init() {
  document.querySelectorAll('.tex[data-tex]').forEach((n) => (n.innerHTML = tex(n.dataset.tex)));
  $('rules').innerHTML = Object.values(RULES)
    .map((r) => `<div class="rule">${tex(r.replace(' \\quad (n \\ne -1)', ''))}${r.includes('\\ne') ? '<span class="rule-note">(n ≠ −1)</span>' : ''}</div>`)
    .join('');

  const kb = $('mathkb-toggle');
  kb.checked = mathInputSaved();
  if (kb.checked) setMathInput(true);
  kb.addEventListener('change', () => setMathInput(kb.checked));

  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => load(newCode(b.dataset.mode), b.dataset.mode)));
  $('check-btn').addEventListener('click', checkTyped);
  $('hint-btn').addEventListener('click', showHint);
  $('answer-btn').addEventListener('click', showAnswer);
  $('next-btn').addEventListener('click', () => load(newCode(state.picker)));
  $('steps-btn').addEventListener('click', () => {
    const mode = MODES[state.mode].definite ? 'steps-def' : 'steps';
    load(`${mode}-${state.t + 1}-${state.seed}`, mode);
  });
  // Doing anything else withdraws the "are you sure?" about the answer.
  document.addEventListener('click', (e) => {
    if (state.answerAsked && !e.target.closest('#answer-btn')) withdraw();
  }, true);
  // A link to a problem code opens that problem; a link to a mode (#steps, #mix, …) opens a new problem of that kind.
  const open = () => {
    const h = location.hash.slice(1);
    const code = parseCode(h);
    if (code) {
      if (h !== state.code) load(h, code.mode);
    } else {
      const mode = h in MODES || h === 'mix' ? h : 'steps';
      load(newCode(mode), mode);
    }
  };
  window.addEventListener('hashchange', open);
  open();
}

init();
