// Integration by Parts.
//
// Every problem is done whole (the three cards below), and Break it into steps opens the
// same problem in one of the two step modes (also reachable by link: #steps, #steps-def).
// The steps: the integral is done one step at a time, each step checked
// before the next opens. For each use of parts: choose u and dv, find du and v, then write
// ∫ u dv = uv − ∫ v du. Then integrate what's left and put it together, or, when the
// integral you started with comes back (∫ e^x sin x dx), solve for it.
//   steps      indefinite (one or two rounds of parts)
//   steps-def  definite (one round): then evaluate [uv]_a^b and ∫_a^b v du
// The cards:
//   choose-u   multiple choice: which u and dv?
//   anti       type the antiderivative
//   def        type the value of a definite integral
import { TEMPLATES } from './templates.js';
import { DERIVATIVES, INTEGRALS, sheetHtml } from './sheet.js';
import { makeRng } from './rng.js';
import { parseExpr, compile } from './mathenv.js';
import { checkChoice, checkDuV, checkFormula, checkAnti, checkFinal, checkNumber, combine, numTex } from './check.js';
import { startMathInput, refreshMathInput, focusBox } from './mathinput.js';
import { EMBED, embedFlag, nextKind, setUpEmbed } from './embed.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const tex = (s, display = false) => katex.renderToString(s, { throwOnError: false, displayMode: display });
const renderMath = (node) =>
  globalThis.renderMathInElement(node, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
    ],
    throwOnError: false,
  });

// ---------- modes ----------

const MODES = {
  steps: { group: 'guided', definite: false, kind: 'steps' },
  'steps-def': { group: 'guided', definite: true, kind: 'steps', accepts: (p) => p.rounds.length === 1 && !!p.def?.uv },
  'choose-u': { group: 'own', definite: false, kind: 'choose', accepts: (p) => p.rounds[0].bad.length >= 2 && !p.boom },
  anti: { group: 'own', definite: false, kind: 'anti' },
  def: { group: 'own', definite: true, kind: 'value', accepts: (p) => !!p.def },
};
const isMode = (m) => Object.hasOwn(MODES, m);

const state = {
  picker: 'anti', // the card that is selected (New problem gives more of it)
  mode: 'anti', // the mode of this problem
  code: null,
  t: 0,
  seed: 0,
  p: null,
  steps: [],
  current: 0,
  solved: false,
  cs: [1, 1], // the constant factor in each round's u (u = c · the steps' u)
  typed: [],
  hints: [],
  hintsShown: 0,
  answerAsked: false,
  answerSeen: false,
};


// ---------- the toggles (remembered in the browser) ----------
// A template with needs: 'inv' or 'bases' is used for new problems only when that toggle is on.

const FLAG_STORE = 'integration-by-parts:functions';
function savedFlags() {
  const s = localStorage.getItem(FLAG_STORE) || '';
  return { inv: s.includes('i'), bases: s.includes('b') };
}
const chosenFlags = () => ({ inv: $('flag-inv').checked, bases: $('flag-bases').checked });
function setFlags(f) {
  if (!EMBED) localStorage.setItem(FLAG_STORE, (f.inv ? 'i' : '') + (f.bases ? 'b' : ''));
  $('flag-inv').checked = f.inv;
  $('flag-bases').checked = f.bases;
}
const allowed = (t, f = chosenFlags()) => !TEMPLATES[t].needs || f[TEMPLATES[t].needs];

// The sheet of integrals, and of derivatives (folded away: they are needed for du).
function renderRules() {
  $('rules').innerHTML =
    sheetHtml(INTEGRALS, (t) => tex(t)) +
    `<details class="sheet-more"><summary>Derivatives</summary>${sheetHtml(DERIVATIVES, (t) => tex(t))}</details>`;
}

// ---------- problem codes: "<mode>-<template#>-<seed>" ----------

function generate(t, seed, definite) {
  return TEMPLATES[t].generate(makeRng(seed * 7919 + t * 104729 + 17), definite);
}

function parseCode(str) {
  const m = /^#?(steps|steps-def|choose-u|anti|def)-(\d+)-(\d+)$/.exec((str || '').trim());
  if (!m) return null;
  const t = +m[2] - 1;
  if (t < 0 || t >= TEMPLATES.length) return null;
  return { mode: m[1], t, seed: +m[3] };
}

function newCode(mode) {
  const M = MODES[mode];
  const pool = TEMPLATES.map((_, t) => t).filter((t) => allowed(t));
  for (let tries = 0; tries < 300; tries++) {
    const t = pool[Math.floor(Math.random() * pool.length)];
    const seed = 1000 + Math.floor(Math.random() * 9000);
    const code = `${mode}-${t + 1}-${seed}`;
    if (code === state.code || (state.p && t === state.t && tries < 50)) continue; // a different kind of problem
    if (!M.accepts || M.accepts(generate(t, seed, M.definite))) return code;
  }
  return `${mode}-1-1000`;
}

// ---------- writing the math ----------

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
// Whether LaTeX has a + or - outside all braces and parentheses.
function isSum(t) {
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if ('{(['.includes(ch)) depth++;
    else if ('})]'.includes(ch)) depth--;
    else if ((ch === '+' || ch === '-') && depth === 0 && i > 0) return true;
  }
  return false;
}
// t, in parentheses if it is a sum or starts with a minus sign (for "a − t")
const paren = (t) => (t.startsWith('-') || isSum(t) ? `\\left(${t}\\right)` : t);
// "… dx", with dx alone for dv = 1 · dx
const withDx = (e) => (e.s === '1' ? 'dx' : `${e.tex}\\,dx`);
// " − ∫ w dx", or " + ∫ g dx" when w = −g
const lim = (D) => (D ? `_{${D.a.tex}}^{${D.b.tex}}` : '');
const minusInt = (w, D = null) => (w.tex.startsWith('-') ? `+ \\int${lim(D)} ${w.tex.slice(1)}\\,dx` : `- \\int${lim(D)} ${w.tex}\\,dx`);
const intOf = (e, D = null) => `\\int${D ? `_{${D.a.tex}}^{${D.b.tex}}` : ''} ${e.tex}\\,dx`;
const evalTex = (t, D) => `\\left. ${t} \\,\\right|_{${D.a.tex}}^{${D.b.tex}}`;
const isExact = (t) => !/\\ln|\\pi|e|\\sqrt/.test(t);
const valueTex = (e) => {
  const v = compile(e.s)({});
  return `${e.tex}${isExact(e.tex) ? '' : ` \\approx ${v.toFixed(4)}`}`;
};
const nm = (e) => compile(e.s)({});
// A typed answer as TeX, for the summaries
function typedTex(str, vars) {
  const r = parseExpr(str, vars);
  return r.error || r.empty ? '?' : r.tex;
}
// a plain-text constant, for filling in a box: 2, 1/2, -3
const cPlain = (c) => numTex(c).replace(/^(-?)\\frac\{(\d+)\}\{(\d+)\}$/, '$1$2/$3');

// The worked solution.
function solutionHtml(p, definite) {
  const D = p.def;
  const [R1, R2] = p.rounds;
  let html = `<p>Let $u = ${R1.u.tex}$ and $dv = ${withDx(R1.dv)}.$ Then $du = ${withDx(R1.du)}$ and $v = ${R1.v.tex}.$</p>`;
  if (R2) html += `<p>For the new integral, $${intOf(R2.I)},$ use parts again: let $u = ${R2.u.tex}$ and $dv = ${withDx(R2.dv)}.$ Then $du = ${withDx(R2.du)}$ and $v = ${R2.v.tex}.$</p>`;
  const lines = [];
  if (definite && R1 && !R2 && D.uv) {
    lines.push(`${intOf(p.f, D)} &= ${evalTex(R1.uv.tex, D)} ${minusInt(R1.w, D)}`);
    lines.push(`&= ${D.uv.tex} - \\Big[ ${p.last.W.tex} \\Big]_{${D.a.tex}}^{${D.b.tex}}`);
    const diff = `${D.uv.tex} - ${paren(D.rest.tex)}`;
    if (diff !== D.value.tex) lines.push(`&= ${diff}`);
    lines.push(`&= ${valueTex(D.value)}`);
    html += tex(`\\begin{aligned} ${lines.join(' \\\\ ')} \\end{aligned}`, true);
    if (p.last.note) html += `<p class="check-line">For $${intOf(p.last.w)}{:}$ ${p.last.note}</p>`;
    return html;
  }
  // (with two rounds, keep the new integral as round 2 works on it, sign and all)
  lines.push(`${intOf(p.f)} &= ${R1.uv.tex} ${R2 ? `- \\int ${R1.w.tex}\\,dx` : minusInt(R1.w)}`);
  if (!R2) {
    lines.push(`&= ${R1.uv.tex} - ${paren(p.last.W.tex)} + C`);
  } else {
    lines.push(`&= ${R1.uv.tex} - \\left(${R2.uv.tex} ${minusInt(R2.w)}\\right)`);
    if (!p.boom) lines.push(`&= ${R1.uv.tex} - \\left(${R2.uv.tex} - ${paren(p.last.W.tex)}\\right) + C`);
  }
  if (p.boom) {
    const k = p.boom.k;
    const kt = numTex(k.p / k.q);
    const kt1 = kt === '1' ? '' : kt;
    lines.push(`&= ${R1.uv.tex} - ${paren(R2.uv.tex)} - ${kt1}${intOf(p.f)}`);
    html += tex(`\\begin{aligned} ${lines.join(' \\\\ ')} \\end{aligned}`, true);
    html += `<p>The integral we started with has come back. Add $${kt1}${intOf(p.f)}$ to both sides:</p>`;
    html += tex(`\\left(1 + ${kt}\\right)${intOf(p.f)} = ${R1.uv.tex} - ${paren(R2.uv.tex)}`, true);
    html += `<p>and divide by $${numTex(1 + k.p / k.q)}{:}$</p>`;
    html += tex(`${intOf(p.f)} = ${p.F.tex} + C`, true);
  } else {
    if (lines[lines.length - 1] !== `&= ${p.F.tex} + C`) lines.push(`&= ${p.F.tex} + C`); // (unless it is the line above)
    html += tex(`\\begin{aligned} ${lines.join(' \\\\ ')} \\end{aligned}`, true);
    if (p.last.note) html += `<p class="check-line">For $${intOf(p.last.w)}{:}$ ${p.last.note}</p>`;
  }
  if (definite) {
    html += `<p>So</p>` + tex(`${intOf(p.f, D)} = ${evalTex(p.F.tex, D)} = ${valueTex(D.value)}`, true);
  } else {
    html += `<p class="check-line">Check: $\\dfrac{d}{dx}\\Big( ${p.F.tex} \\Big) = ${p.f.tex}.$</p>`;
  }
  return html;
}

// ---------- the steps ----------

const VARS = { u: ['x'], dv: ['x', 'dx'], du: ['x', 'dx'], v: ['x'], uv: ['x'], w: ['x', 'dx'], W: ['x', 'C'], F: ['x', 'C'], B: [], R: [], V: [] };
const METHOD_DESC = {
  choose: '$u$ gets simpler when you differentiate it; $dv$ is easy to integrate',
  duv: "$du = u'(x)\\,dx,$ and $v$ is an antiderivative of $dv$",
  formula: '$\\int u\\,dv = uv - \\int v\\,du$',
  int: 'the integral that’s left',
  final: 'with $+\\,C$',
  solve: 'the original integral came back: move it to one side',
  eval: 'the value at the upper limit minus the value at the lower limit',
};

function buildSteps(p, definite) {
  const D = definite ? p.def : null;
  const steps = [];
  const two = p.rounds.length > 1;
  p.rounds.forEach((R, k) => {
    const pre = two ? `Round ${k + 1}: ` : '';
    const sameC = () => Math.abs(state.cs[k] - 1) < 1e-9;
    steps.push({
      key: 'choose',
      title: `${pre}Choose $u$ and $dv$`,
      prompt:
        k === 0
          ? 'Write the integrand as $u\\,dv.$ Choose $u,$ a factor that gets simpler when you differentiate it; $dv$ is the rest, with the $dx,$ and you must be able to integrate it.'
          : `The new integral, $${intOf(R.I)},$ needs integration by parts too. Choose $u$ and $dv$ for it.`,
      rows: [[{ tex: 'u =' }, { key: 'u' }], [{ tex: 'dv =' }, { key: 'dv' }]],
      check: (v) => {
        const res = checkChoice(p, k, v.u, v.dv);
        if (res.status === 'correct' || res.status === 'alt') {
          state.cs[k] = res.c ?? 1;
          state.typed[k] = { u: v.u, dv: v.dv };
        }
        return res;
      },
      fill: () => ({ u: R.u.s, dv: R.dv.s === '1' ? 'dx' : `(${R.dv.s}) dx` }),
      shown: () => {
        state.cs[k] = 1;
      },
      hint: R.look,
      summary: () =>
        sameC()
          ? `u = ${R.u.tex}, \\qquad dv = ${withDx(R.dv)}`
          : `u = ${typedTex(state.typed[k].u, VARS.u)}, \\qquad dv = ${typedTex(state.typed[k].dv, VARS.dv)}`,
    });
    steps.push({
      key: 'duv',
      title: `${pre}Find $du$ and $v$`,
      prompt: 'Differentiate $u$ to get $du,$ and integrate $dv$ to get $v.$ Any antiderivative will do for $v,$ so take the simplest one, with no $+\\,C.$',
      rows: [[{ tex: 'du =' }, { key: 'du' }], [{ tex: 'v =' }, { key: 'v' }]],
      check: (v) => {
        const res = checkDuV(p, k, state.cs[k], v.du, v.v);
        if (res.status === 'correct' || res.status === 'alt') state.typed[k] = { ...state.typed[k], du: v.du, v: v.v };
        return res;
      },
      fill: () => {
        const c = state.cs[k];
        if (Math.abs(c - 1) < 1e-9) return { du: `(${R.du.s}) dx`, v: R.v.s };
        return { du: `${cPlain(c)}*(${R.du.s}) dx`, v: `(${R.v.s})/(${cPlain(c)})` };
      },
      hint: `Differentiate $u,$ then multiply by $dx.$ For $v,$ find a function whose derivative is what’s in $dv$ (without the $dx$)${EMBED ? '.' : ': the basic integrals are in the panel.'} Check $v$ by differentiating it.`,
      summary: (how) =>
        sameC() || how === 'shown' || !state.typed[k]?.v
          ? sameC()
            ? `du = ${withDx(R.du)}, \\qquad v = ${R.v.tex}`
            : `du = ${numTex(state.cs[k])}\\,${withDx(R.du)}, \\qquad v = \\tfrac{1}{${numTex(state.cs[k])}}\\left(${R.v.tex}\\right)`
          : `du = ${typedTex(state.typed[k].du, VARS.du)}, \\qquad v = ${typedTex(state.typed[k].v, VARS.v)}`,
    });
    const lead = k === 0 && D ? `\\displaystyle ${intOf(p.f, D)} =` : `\\displaystyle ${intOf(R.I)} =`;
    steps.push({
      key: 'formula',
      title: `${pre}Use the formula`,
      prompt:
        k === 0 && D
          ? 'Use $\\int_a^b u\\,dv = \\left. uv \\right|_a^b - \\int_a^b v\\,du{:}$ write $uv,$ and the new integrand $v\\,du$ (ending with $dx$).'
          : 'Use $\\int u\\,dv = uv - \\int v\\,du{:}$ write $uv,$ and the new integrand $v\\,du$ (ending with $dx$).',
      // two lines, the - \int under the =: the boxes are too long for one
      grid: true,
      rows: [
        [{ tex: lead }, { key: 'uv' }, ...(k === 0 && D ? [{ tex: `\\Bigg|_{${D.a.tex}}^{${D.b.tex}}` }] : [])],
        [{ tex: k === 0 && D ? `- \\displaystyle\\int_{${D.a.tex}}^{${D.b.tex}}` : '- \\displaystyle\\int' }, { key: 'w' }],
      ],
      check: (v) => checkFormula(p, k, v.uv, v.w),
      fill: () => ({ uv: R.uv.s, w: `(${R.w.s}) dx` }),
      hint: '$uv$ is $u$ times $v,$ and the new integrand is $v$ times $du.$ Use your $u,$ $v$ and $du$ from the last two steps.',
      summary: () =>
        k === 0 && D
          ? `${intOf(p.f, D)} = ${evalTex(R.uv.tex, D)} - \\int_{${D.a.tex}}^{${D.b.tex}} ${R.w.tex}\\,dx`
          : `${intOf(R.I)} = ${R.uv.tex} ${two && k === 0 ? `- \\int ${R.w.tex}\\,dx` : minusInt(R.w)}`,
    });
  });
  const [R1, R2] = p.rounds;
  if (p.boom) {
    const k = p.boom.k;
    const kt = numTex(k.p / k.q);
    const kt1 = kt === '1' ? '' : kt;
    steps.push({
      key: 'solve',
      title: 'Solve for the integral',
      prompt:
        `Put the two rounds together:$$${intOf(p.f)} = ${R1.uv.tex} - \\left(${R2.uv.tex} ${minusInt(R2.w)}\\right) = ${R1.uv.tex} - ${paren(R2.uv.tex)} - ${kt1}${intOf(p.f)}.$$` +
        'The integral you started with has come back. Move it to the left side and solve for it, then add $+\\,C.$',
      rows: [[{ tex: `\\displaystyle ${intOf(p.f)} =` }, { key: 'F' }]],
      check: (v) => checkFinal(p, v.F),
      fill: () => ({ F: `${p.F.s} + C` }),
      hint: `Add $${kt1}${intOf(p.f)}$ to both sides: $\\left(1 + ${kt}\\right)${intOf(p.f)} = ${R1.uv.tex} - ${paren(R2.uv.tex)}.$ Then divide by $${numTex(1 + k.p / k.q)}.$`,
      summary: () => `${intOf(p.f)} = ${p.F.tex} + C`,
    });
    return steps;
  }
  const W = p.last.W;
  steps.push({
    key: 'int',
    title: 'Integrate what’s left',
    prompt: D ? 'Find an antiderivative of the new integrand. (No $+\\,C$ is needed: in a definite integral it cancels.)' : 'Find an antiderivative of the new integrand. (You can leave the constant of integration for the end.)',
    rows: [[{ tex: `\\displaystyle ${intOf(p.last.w)} =` }, { key: 'W' }]],
    check: (v) => checkAnti(p, v.W),
    fill: () => ({ W: W.s }),
    hint: p.last.note || `This is one of the basic integrals${EMBED ? '' : ' in the panel'}. Check your answer by differentiating it.`,
    summary: () => `${intOf(p.last.w)} = ${W.tex}${D ? '' : ' + C'}`,
  });
  if (D) {
    steps.push({
      key: 'eval',
      title: 'Evaluate',
      prompt: 'Evaluate each piece, then put them together. Give exact values if you can.',
      rows: [
        [{ tex: `\\displaystyle ${evalTex(R1.uv.tex, D)} =` }, { key: 'B', size: 'short' }],
        [{ tex: `\\displaystyle \\int_{${D.a.tex}}^{${D.b.tex}} ${R1.w.tex}\\,dx = ${evalTex(W.tex, D)} =` }, { key: 'R', size: 'short' }],
        [{ tex: `\\displaystyle ${intOf(p.f, D)} =` }, { key: 'V', size: 'short' }],
      ],
      check: (v) =>
        combine([
          { key: 'B', label: '$uv$', res: checkNumber(v.B, nm(D.uv), D.uv.tex) },
          { key: 'R', label: '$\\int v\\,du$', res: checkNumber(v.R, nm(D.rest), D.rest.tex) },
          {
            key: 'V',
            label: 'The integral',
            res: checkNumber(v.V, nm(D.value), D.value.tex, [[nm(D.uv) + nm(D.rest), 'Subtract the second piece: it is $\\left. uv \\right|_a^b - \\int_a^b v\\,du.$']]),
          },
        ]),
      fill: () => ({ B: D.uv.s, R: D.rest.s, V: D.value.s }),
      hint: `Evaluate each at $x = ${D.b.tex},$ then subtract its value at $x = ${D.a.tex}.$ The integral is the first value minus the second.`,
      // one line each: on one line it runs off the side
      summary: () =>
        `\\begin{aligned} ${evalTex(R1.uv.tex, D)} &= ${D.uv.tex} \\\\ \\int_{${D.a.tex}}^{${D.b.tex}} ${R1.w.tex}\\,dx &= ${D.rest.tex} \\\\ \\text{so } ${intOf(p.f, D)} &= ${valueTex(D.value)} \\end{aligned}`,
    });
    return steps;
  }
  steps.push({
    key: 'final',
    title: 'Put it together',
    prompt: 'Put the pieces together for an antiderivative of the integrand you started with, and add $+\\,C.$',
    rows: [[{ tex: `\\displaystyle ${intOf(p.f)} =` }, { key: 'F' }]],
    check: (v) => checkFinal(p, v.F),
    fill: () => ({ F: `${p.F.s} + C` }),
    hint: R2
      ? `Substitute back: $${intOf(p.f)} = ${R1.uv.tex} - \\left(${R2.uv.tex} ${minusInt(R2.w)}\\right),$ and watch the signs.`
      : `$${intOf(p.f)} = ${R1.uv.tex} ${minusInt(R1.w)}{:}$ replace the integral with the antiderivative you just found.`,
    summary: () => `${intOf(p.f)} = ${p.F.tex} + C`,
  });
  return steps;
}

function renderMethod() {
  const guided = MODES[state.mode].kind === 'steps';
  const steps = guided ? state.steps : buildSteps(state.p, false);
  $('method').innerHTML = steps
    .map((s, i) => {
      const cls = !guided ? '' : i < state.current || state.solved ? 'done' : i === state.current ? 'current' : '';
      return `<li class="${cls}"><span class="m-title">${s.title}</span><span class="m-desc">${METHOD_DESC[s.key]}</span></li>`;
    })
    .join('');
  renderMath($('method'));
}

// ---------- step by step ----------

function partTex(str, vars) {
  const r = parseExpr(str, vars);
  if (r.empty) return '\\square';
  if (r.error) return '\\color{#dc2626}{?}';
  return r.tex;
}

function fieldHtml(key, label, size) {
  return `<input class="ans${size ? ' ' + size : ''}" data-key="${key}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${label}">`;
}
const rowHtml = (row) => `<div class="row">${row.map((x) => (x.key ? fieldHtml(x.key, x.key, x.size) : tex(x.tex))).join('')}</div>`;
const cellHtml = (x) => (x.key ? fieldHtml(x.key, x.key, x.size) : tex(x.tex));
// Rows laid out as a grid: text | box | text, so a second line lines up under the first.
const gridHtml = (rows) =>
  `<div class="eq-grid">${rows
    .map((r, i) => [0, 1, 2].map((j) => `<div class="eq-cell r${i} c${j}">${r[j] ? cellHtml(r[j]) : ''}</div>`).join(''))
    .join('')}</div>`;

function stepHtml(s, i) {
  const body = `<p class="step-prompt">${s.prompt}</p>
        ${s.grid ? gridHtml(s.rows) : s.rows.map(rowHtml).join('')}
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
  li.querySelector('[data-act=show]').addEventListener('click', () => {
    s.shown?.();
    const f = s.fill();
    li.querySelectorAll('input.ans').forEach((el) => {
      el.value = f[el.dataset.key] ?? '';
      el.dispatchEvent(new Event('input'));
    });
    completeStep(i, 'shown');
  });
}

function renderSteps() {
  state.current = 0;
  state.cs = [1, 1];
  state.typed = [];
  state.steps = buildSteps(state.p, MODES[state.mode].definite);
  $('work').innerHTML = `<ol class="steps">${state.steps.map(stepHtml).join('')}</ol>`;
  renderMath($('work'));
  $('work').querySelectorAll('.step').forEach(wireStep);
  refreshMathInput();
  activate(0, false);
}

const stepEl = (i) => $('work').querySelector(`.step[data-i="${i}"]`);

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
  const lines = s.rows.map((r) => r.map((x) => (x.key ? partTex(raw[x.key], VARS[x.key]) : x.tex.replace(/\\displaystyle\s*/g, ''))).join(' '));
  const t = s.grid
    ? `\\begin{aligned}${lines[0].replace(/=\s*$|= /, '&= ')} \\\\ &\\quad ${lines[1]}\\end{aligned}`
    : lines.length > 1 ? `\\begin{gathered}${lines.join(' \\\\ ')}\\end{gathered}` : lines[0];
  row.querySelector('.preview').innerHTML = tex(t, true);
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
  const keys = s.rows.flat().filter((x) => x.key).map((x) => x.key);
  const fields = res.fields || Object.fromEntries(keys.map((k) => [k, res.status]));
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
  sum.innerHTML = tex(s.summary(how), true) + notes.map((m) => `<div class="msg ${m.kind} small">${m.html}</div>`).join('');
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

// ---------- on your own ----------

function renderTyped(kind) {
  const p = state.p;
  const definite = kind === 'value';
  const lead = `\\displaystyle ${intOf(p.f, definite ? p.def : null)} =`;
  const key = definite ? 'V' : 'F';
  $('work').innerHTML = `
    <div class="row big">${tex(lead)}${fieldHtml(key, definite ? 'The value of the integral' : 'An antiderivative', definite ? 'short' : '')}</div>
    <div class="preview-row" hidden><span class="preview-label">Reads as</span><span class="preview"></span></div>`;
  const el = $('work').querySelector('input.ans');
  el.addEventListener('input', () => {
    el.classList.remove('ok', 'bad', 'error');
    const row = $('work').querySelector('.preview-row');
    row.hidden = !el.value.trim();
    row.querySelector('.preview').innerHTML = tex(partTex(el.value, VARS[key]), true);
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
  let res;
  if (kind === 'value') {
    const D = p.def;
    const at = (e, x) => compile(e.s)({ x });
    const [a, b] = [nm(D.a), nm(D.b)];
    const wrongs = p.wrongF.map((w) => [at(w.F, b) - at(w.F, a), w.why]);
    wrongs.push([at(p.F, b), 'Remember to subtract the value at the lower limit.']);
    res = checkNumber(el.value, nm(D.value), D.value.tex, wrongs);
  } else res = checkFinal(p, el.value);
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

const choiceTex = (u, dv) => `u = ${u.tex}, \\quad dv = ${withDx(dv)}`;

function renderChoices() {
  const p = state.p;
  const R = p.rounds[0];
  const items = [{ tex: choiceTex(R.u, R.dv), right: true }, ...R.bad.slice(0, 3).map((b) => ({ tex: choiceTex(b.u, b.dv), why: b.why }))];
  const order = shuffle(items, state.seed + state.t * 13);
  $('work').innerHTML = `<div class="choices">${order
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
        succeed([
          {
            kind: 'good',
            html: `<b>Yes!</b> Then $du = ${withDx(R.du)}$ and $v = ${R.v.tex},$ so the integral becomes $${R.uv.tex} ${p.rounds.length > 1 ? `- ${intOf(R.w)}` : minusInt(R.w)}$${p.rounds.length > 1 ? ', and the new integral takes parts once more' : ''}.`,
          },
        ]);
        $('solution').hidden = true;
        $('steps-btn').textContent = 'Break the rest into steps';
        $('steps-btn').classList.add('primary');
      } else {
        btn.classList.add('wrong');
        btn.disabled = true;
        showMsgs($('feedback'), [{ kind: 'bad', html: `<b>Not this one.</b> ${it.why} Try again.` }]);
      }
    })
  );
}

// ---------- hints and the answer ----------

function ownHints(p, kind) {
  const [R1, R2] = p.rounds;
  if (kind === 'choose') return [R1.look];
  const h = [R1.look, `Let $u = ${R1.u.tex}$ and $dv = ${withDx(R1.dv)}.$ Then $du = ${withDx(R1.du)}$ and $v = ${R1.v.tex}.$`];
  h.push(`So $${intOf(p.f)} = ${R1.uv.tex} ${R2 ? `- ${intOf(R1.w)}` : minusInt(R1.w)}.$${R2 ? ` The new integral takes parts again: let $u = ${R2.u.tex}$ and $dv = ${withDx(R2.dv)}.$` : p.last.note ? ` ${p.last.note}` : ''}`);
  if (p.boom) h.push('After the second round, the integral you started with comes back. Move it to the left side, and solve for it.');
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
  box.innerHTML = `<h3 class="solution-title">Solution</h3>${solutionHtml(state.p, MODES[state.mode].definite)}`;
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
    options.push('<b>Break it into steps</b>');
    showMsgs($('feedback'), [
      { kind: 'info nudge', html: `Before you look at the whole answer, try ${options.join(' or ')}. Still stuck? Click <b>Yes, show the answer</b>.` },
    ]);
    return;
  }
  withdraw();
  state.answerSeen = true;
  const kind = MODES[state.mode].kind;
  $('feedback').innerHTML = '';
  if (kind === 'choose') {
    const choices = $('work').querySelector('.choices');
    choices.classList.add('done');
    choices.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
    choices.querySelector('.choice[data-right]').classList.add('revealed');
    const R = state.p.rounds[0];
    showMsgs($('feedback'), [{ kind: 'info', html: `Use $u = ${R.u.tex}$ and $dv = ${withDx(R.dv)}.$ ${R.look}` }]);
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
  'choose-u': 'Choose <i>u</i> and <i>dv</i>',
  anti: 'Indefinite integral',
  def: 'Definite integral',
};
const PROMPTS = {
  steps: 'Find the integral by parts, one step at a time.',
  choose: 'Which choice of $u$ and $dv$ makes this integral simplest?',
  anti: 'Find the antiderivative. Any correct form is accepted.',
  value: 'Evaluate the definite integral. Give an exact answer if you can.',
};

// opts.fromOffer: opened by Break it into steps, so the selected card stays (and New problem
// goes back to whole problems). opts.uDone: open in steps with step 1 (choose u and dv) already done.
function load(code, picker = state.picker, opts = {}) {
  const parsed = parseCode(code);
  if (!parsed) return load(newCode(picker), picker);
  // The toggles follow the problem (a shared link, say), so "New problem" gives more like it.
  const need = TEMPLATES[parsed.t].needs;
  if (need && !chosenFlags()[need]) setFlags({ ...chosenFlags(), [need]: true });
  $('options-note').textContent = '';
  const M = MODES[parsed.mode];
  const p = generate(parsed.t, parsed.seed, M.definite);
  if (M.accepts && !M.accepts(p)) return load(`${M.definite && p.def ? 'def' : 'anti'}-${parsed.t + 1}-${parsed.seed}`, M.definite && p.def ? 'def' : 'anti'); // a hand-edited link
  Object.assign(state, {
    picker: opts.fromOffer ? state.picker : parsed.mode,
    mode: parsed.mode,
    code: `${parsed.mode}-${parsed.t + 1}-${parsed.seed}`,
    t: parsed.t,
    seed: parsed.seed,
    p,
    current: 0,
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
  const chip = $('problem-kind');
  chip.className = `problem-kind ${M.group}`;
  chip.innerHTML = M.group === 'guided' ? `${CARD_TITLES[state.mode]}<span class="sep">·</span>In steps` : CARD_TITLES[state.mode];

  $('prompt').innerHTML = PROMPTS[kind];
  renderMath($('prompt'));
  $('given').innerHTML = kind === 'steps' || kind === 'choose' ? tex(intOf(p.f, M.definite ? p.def : null), true) : '';
  ['hints', 'feedback'].forEach((id) => ($(id).innerHTML = ''));
  $('solution').hidden = true;

  // buttons
  const typed = kind === 'anti' || kind === 'value';
  state.hints = kind === 'steps' ? [] : ownHints(p, kind);
  $('check-btn').hidden = !typed;
  $('hint-btn').hidden = kind === 'steps';
  $('hint-btn').disabled = false;
  $('hint-btn').textContent = 'Show a hint';
  $('steps-btn').hidden = kind === 'steps';
  $('stepwise-offer').hidden = kind === 'steps';
  $('steps-btn').textContent = 'Break it into steps';
  $('steps-btn').classList.remove('primary');
  $('answer-btn').hidden = kind === 'steps';
  $('answer-btn').textContent = 'Show answer';
  $('answer-btn').classList.remove('confirming');
  $('next-btn').classList.remove('primary');
  $('help').hidden = kind === 'choose';

  // Step by step: the buttons (just New problem) go after the solution.
  if (kind === 'steps') $('solution').after($('actions'));
  else $('hints').before($('actions'));

  if (kind === 'steps') renderSteps();
  else if (typed) renderTyped(kind);
  else renderChoices();
  renderMethod();
  if (kind === 'steps' && opts.uDone) {
    state.steps[0].shown();
    completeStep(0, 'correct');
  }
}

// ---------- wiring ----------

function init() {
  document.querySelectorAll('.tex[data-tex]').forEach((n) => (n.innerHTML = tex(n.dataset.tex)));

  renderRules();
  startMathInput();
  setUpEmbed();
  setFlags(EMBED ? { inv: embedFlag('inv'), bases: embedFlag('bases') } : savedFlags());
  for (const id of ['flag-inv', 'flag-bases']) {
    $(id).addEventListener('change', () => {
      setFlags(chosenFlags());
      $('options-note').textContent = 'New problems will use this setting.';
    });
  }

  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => load(newCode(b.dataset.mode), b.dataset.mode)));
  $('check-btn').addEventListener('click', checkTyped);
  $('hint-btn').addEventListener('click', showHint);
  $('answer-btn').addEventListener('click', showAnswer);
  $('next-btn').addEventListener('click', () => {
    const mode = nextKind(state.picker, isMode);
    load(newCode(mode), mode);
  });
  $('steps-btn').addEventListener('click', () => {
    // A definite integral with one round goes to the definite steps; the rest to the indefinite ones.
    const defSteps = MODES[state.mode].definite && MODES['steps-def'].accepts(generate(state.t, state.seed, true));
    const mode = defSteps ? 'steps-def' : 'steps';
    // Coming from Choose u and dv: if the student found them (not just shown them), step 1 is done.
    const uDone = MODES[state.mode].kind === 'choose' && state.solved && !state.answerSeen;
    load(`${mode}-${state.t + 1}-${state.seed}`, state.picker, { uDone, fromOffer: true });
  });
  // Doing anything else withdraws the "are you sure?" about the answer.
  document.addEventListener(
    'click',
    (e) => {
      if (state.answerAsked && !e.target.closest('#answer-btn')) withdraw();
    },
    true
  );
  // A link to a problem code opens that problem; a link to a mode (#steps, #def, …) opens a new problem of that kind.
  const open = () => {
    const h = location.hash.slice(1);
    const code = parseCode(h);
    if (code) {
      if (h !== state.code) load(h, code.mode);
    } else {
      const mode = h in MODES ? h : nextKind('anti', isMode);
      load(newCode(mode), mode);
    }
  };
  window.addEventListener('hashchange', open);
  open();
}

init();
