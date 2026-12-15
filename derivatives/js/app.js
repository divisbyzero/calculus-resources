// Derivative review.
//
// Step by step (four modes): the derivative is found one step at a time, each
// step checked before the next opens.
//   steps-basic     differentiate each term of a sum
//   steps-product   f and g, f', g', then y' from them
//   steps-quotient  f', g', then y' from f, g, f', g'
//   steps-chain     the "outside" f and the "inside" g with h = f(g(x)), f'(x),
//                   f'(g(x)), g'(x), then y' from them
// In the last three, the rule itself is hidden until asked for: using it is the point.
// On your own (six modes): basic, product, quotient, chain and mixed (type the
// derivative), and which (choose the rule to start with, then find the derivative).
//
// A problem code is "<mode>-<seed>", or "<mode>-<flags>-<seed>" when a toggle is on
// (flags: i for inverse trig, b for other bases), e.g. steps-chain-i-4821.
import { generate, parseFlags, flagsCode, samples } from './problems.js';
import { d, tex, subst, X } from './expr.js';
import { ruleTex, TABLE, COMBINE_SHORT, CHAIN_WORDS } from './rules.js';
import { checkDerivative, checkFinal, checkOuter, checkOuterAt, checkProductPick, checkProductRule, checkQuotientRule, checkChainPick, checkChainRule } from './check.js';
import { solutionHtml, ownHints, hintFor, ruleWhy, pickWhy, WHICH_HINT, chainPlugged, productPlugged, quotientPlugged, grouped } from './explain.js';
import { buildTex, productOptions, pieces, chainOptions } from './build.js';
import { parseExpr } from './mathenv.js';
import { startMathInput, refreshMathInput, focusBox } from './mathinput.js';
import { makeRng } from './rng.js';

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

// ---------- modes ----------

const MODES = {
  'steps-basic': { group: 'guided', kind: 'basic', title: 'Basic derivatives' },
  'steps-product': { group: 'guided', kind: 'product', title: 'Product rule' },
  'steps-quotient': { group: 'guided', kind: 'quotient', title: 'Quotient rule' },
  'steps-chain': { group: 'guided', kind: 'chain', title: 'Chain rule' },
  basic: { group: 'own', kind: 'basic', title: 'Basic derivatives' },
  product: { group: 'own', kind: 'product', title: 'Product rule' },
  quotient: { group: 'own', kind: 'quotient', title: 'Quotient rule' },
  chain: { group: 'own', kind: 'chain', title: 'Chain rule' },
  mixed: { group: 'own', kind: 'mixed', title: 'Random—advanced' },
  which: { group: 'own', kind: 'which', title: 'Random' },
};
const STEPPABLE = ['basic', 'product', 'quotient', 'chain'];

const state = {
  mode: 'steps-basic',
  code: null,
  seed: 0,
  flags: { inv: false, bases: false }, // the current problem's
  p: null,
  steps: [],
  current: 0,
  solved: false,
  phase: null, // "Which rule?": 'choose', then 'derive'
  hints: [],
  hintsShown: 0,
  answerAsked: false,
  answerSeen: false,
};

// ---------- the toggles (remembered in the browser) ----------

const FLAG_STORE = 'derivatives:functions';
const savedFlags = () => parseFlags(localStorage.getItem(FLAG_STORE) || '');
function setFlags(flags) {
  localStorage.setItem(FLAG_STORE, flagsCode(flags));
  $('flag-inv').checked = flags.inv;
  $('flag-bases').checked = flags.bases;
}
const chosenFlags = () => ({ inv: $('flag-inv').checked, bases: $('flag-bases').checked });

// ---------- problem codes ----------

const MODE_RE = Object.keys(MODES)
  .sort((a, b) => b.length - a.length)
  .join('|');
const CODE_RE = new RegExp(`^#?(${MODE_RE})(?:-([ib]{1,2}))?(?:-(\\d+))?$`);

// { mode, flags (or null if the code doesn't say), seed (or null) }
function parseCode(str) {
  const m = CODE_RE.exec((str || '').trim());
  if (!m) return null;
  return { mode: m[1], flags: m[2] ? parseFlags(m[2]) : m[3] ? parseFlags('') : null, seed: m[3] ? +m[3] : null };
}
const makeCode = (mode, flags, seed) => `${mode}${flagsCode(flags) ? '-' + flagsCode(flags) : ''}-${seed}`;
function newCode(mode, flags = chosenFlags()) {
  let seed;
  do seed = 1000 + Math.floor(Math.random() * 9000);
  while (seed === state.seed);
  return makeCode(mode, flags, seed);
}

// ---------- helpers ----------

const showMsgs = (host, msgs) => {
  host.innerHTML = msgs.map((m) => `<div class="msg ${m.kind}">${m.html}</div>`).join('');
  renderMath(host);
};
const ddx = (h) => `\\frac{d}{dx}${grouped(tex(h))}`;
// How a problem is asked: d/dx(h); y = h, asking for dy/dx, y' or "the derivative";
// or f(x) = h, asking for f'(x) or "the derivative". Chosen from the seed, so a
// problem code always reads the same. The product, quotient and chain rules use f
// and g for the pieces, so there (and in mixed problems) the function is h(x).
//   given  what is shown ("y = ...", or d/dx(...))
//   ask    the instruction, e.g. "Find $f'(x)$"
//   lhs    the left side of the answer box
//   y, dy  the function and its derivative in the basic rules' build-up
function notation(p, seed) {
  const r = makeRng((seed * 48271 + 11) >>> 0);
  const way = ['ddx', 'dydx', 'yprime', 'fprime'][Math.floor(r.next() * 4)];
  const plain = r.next() < 0.5; // "Find the derivative" rather than the symbol
  const h = tex(p.h);
  const F = (p.from || p.kind) === 'basic' ? 'f' : 'h';
  switch (way) {
    case 'dydx':
      return { given: `y = ${h}`, ask: 'Find $\\dfrac{dy}{dx}$', lhs: '\\frac{dy}{dx}', y: 'y', dy: '\\frac{dy}{dx}', named: true };
    case 'yprime':
      return { given: `y = ${h}`, ask: plain ? 'Find the derivative' : "Find $y'$", lhs: "y'", y: 'y', dy: "y'", named: true };
    case 'fprime':
      return { given: `${F}(x) = ${h}`, ask: plain ? 'Find the derivative' : `Find $${F}'(x)$`, lhs: `${F}'(x)`, y: `${F}(x)`, dy: `${F}'(x)`, named: true };
  }
  return { given: ddx(p.h), ask: 'Find the derivative', lhs: ddx(p.h), y: 'y', dy: "y'", named: false };
}

// "plugged = simplified", or just one when they're the same
const andThen = (plugged, h) => {
  const t = tex(d(h));
  return plugged === t ? plugged : `${plugged} = ${t}`;
};

// ---------- the rules panel ----------

const PANEL = {
  basic: { title: 'The basic rules', formulas: [['constMultiple', 'Constant multiple rule'], ['sum', 'Sum rule']] },
  product: { title: 'The product rule', formulas: [['product', '']] },
  quotient: { title: 'The quotient rule', formulas: [['quotient', '']] },
  chain: { title: 'The chain rule', formulas: [['chain', ''], ['chainWords', 'In words']] },
  mixed: { title: 'The rules', formulas: [['product', 'Product rule'], ['quotient', 'Quotient rule'], ['chain', 'Chain rule']] },
};
PANEL.which = { title: 'The rules', formulas: [['sum', 'Sum rule'], ...PANEL.mixed.formulas] };

// The steps of each method, for the panel: [title, description].
const METHOD = {
  basic: [
    ['Rewrite roots and reciprocals as powers', '$\\sqrt{x} = x^{1/2}$, $\\frac{1}{x^2} = x^{-2}$'],
    ['Differentiate term by term', 'keeping each constant factor'],
  ],
  product: [
    ['Identify $f$ and $g$', 'two functions of $x$, multiplied'],
    ["Find $f'(x)$", ''],
    ["Find $g'(x)$", ''],
    ['Put it together', "$f'g + fg'$"],
  ],
  quotient: [
    ["Find $f'(x)$", 'the derivative of the numerator'],
    ["Find $g'(x)$", 'the derivative of the denominator'],
    ['Put it together', "$\\dfrac{f'g - fg'}{g^2}$"],
  ],
  chain: [
    ['Choose $f$ and $g$', 'the “outside” and “inside” functions, with $h(x) = f\\bigl(g(x)\\bigr)$'],
    ["Find $f'(x)$", 'the derivative of the “outside” function'],
    ["Find $f'\\bigl(g(x)\\bigr)$", "$f'$ evaluated at the “inside” function"],
    ["Find $g'(x)$", 'the derivative of the “inside” function'],
    ['Put it together', "$f'\\bigl(g(x)\\bigr)\\,g'(x)$"],
  ],
};

// In the guided product, quotient and chain rules, writing y' from the pieces is the point, so the
// rule stays hidden until the student asks for it (the button, or the last
// step's hint) or the steps are done.
function revealRule() {
  if (!state.ruleHidden) return;
  state.ruleHidden = false;
  renderMethod();
}

function renderMethod() {
  const M = MODES[state.mode];
  const panel = PANEL[M.kind];
  $('method-title').textContent = panel.title;
  $('formula').innerHTML = state.ruleHidden
    ? '<button class="btn small reveal-rule" type="button">Remind me of the rule</button>'
    : panel.formulas
        .map(([k, name]) => `${name ? `<span class="formula-name">${name}</span>` : ''}${k === 'chainWords' ? `<p class="formula-words">${CHAIN_WORDS}</p>` : texHtml(COMBINE_SHORT[k], true)}`)
        .join('');
  $('formula').querySelector('.reveal-rule')?.addEventListener('click', revealRule);
  const guided = M.group === 'guided';
  const items = guided ? state.steps.map((s) => [s.title, s.desc || '']) : METHOD[M.kind] || [];
  $('method').hidden = !items.length;
  $('method').innerHTML = items
    .map(([title, desc], i) => {
      const cls = !guided ? '' : i < state.current || state.solved ? 'done' : i === state.current ? 'current' : '';
      return `<li class="${cls}"><span class="m-title">${title}</span>${desc ? `<span class="m-desc">${desc}</span>` : ''}</li>`;
    })
    .join('');
  renderMath($('method'));
}

// The table of basic derivatives: the inverse trig and other-base rows only when
// they are in use.
function renderRules() {
  const f = state.flags;
  const names = { inv: 'Inverse trig', bases: 'Other bases ($a > 0$, $a \\ne 1$)' };
  $('rules').innerHTML = TABLE.filter((row) => row.group === 'core' || f[row.group])
    .map((row, i) => {
      const head = row.group === 'core' ? '' : `<div class="rule-group-name">${names[row.group]}</div>`;
      return `<div class="${i ? 'rule-group' : ''}">${head}${row.names.map((n) => `<div class="rule">${texHtml(`\\displaystyle ${ruleTex(n)}`)}</div>`).join('')}</div>`;
    })
    .join('');
  renderMath($('rules'));
}

// ---------- step by step ----------

const square = '\\square';
function partTex(str, vars) {
  const r = parseExpr(str, vars);
  if (r.empty) return square;
  if (r.error) return '\\color{#dc2626}{?}';
  return r.tex;
}

function buildSteps(p) {
  const nt = state.nt;
  const xs = samples(p.domain);
  const deriv = (n, v = 'x') => tex(d(n, v));
  const derivStep = (title, prompt, lead, n, v = 'x') => ({
    title,
    prompt,
    rows: [{ lead, key: 'd', vars: [v] }],
    preview: (val) => `${lead} ${val.d}`,
    check: (val) => checkDerivative(n, val.d, xs, { fallback: 'Not quite. Try the hint.' }),
    hint: hintFor(n, v),
    summary: `${lead} ${deriv(n, v)}`,
  });

  switch (p.kind) {
    case 'basic':
      return p.terms.map((t, i) => ({
        title: `Differentiate $${tex(t)}$`,
        prompt:
          i === 0
            ? 'By the sum rule, the derivative is the sum of the derivatives of the terms. Build it up one term at a time: differentiate the boxed term.'
            : i === p.terms.length - 1
              ? 'The box has moved to the last term. Differentiate it to finish the derivative.'
              : 'The box has moved to the next term. Differentiate it.',
        rows: [{ lead: `\\displaystyle ${ddx(t)} =`, key: 'd', vars: ['x'] }],
        preview: (v) => `${ddx(t)} = ${v.d}`,
        check: (v) => checkDerivative(t, v.d, xs, { fallback: 'Not quite. Try the hint.' }),
        hint: hintFor(t),
        summary: `${ddx(t)} = ${deriv(t)}`,
      }));
    case 'product':
      return [
        {
          title: 'Choose $f$ and $g$',
          desc: 'two functions of $x$, multiplied',
          prompt: `Which two of these functions multiply to give $${tex(p.h)}$? Choose two. They are $f(x)$ and $g(x)$, in either order.`,
          pick: [{ key: 'fg', options: productOptions(p, state.seed), max: 2 }],
          check: (v) => checkProductPick(p, v.fg),
          hint: `Multiply two of them together. You want the two whose product is $${tex(p.h)}$.`,
          summary: `f(x) = ${tex(p.f)}, \\qquad g(x) = ${tex(p.g)}`,
        },
        derivStep("Find $f'(x)$", `Differentiate $f(x) = ${tex(p.f)}$.`, "f'(x) =", p.f),
        derivStep(
          "Find $g'(x)$",
          `Differentiate $g(x) = ${tex(p.g)}$.`,
          "g'(x) =",
          p.g
        ),
        {
          title: 'Use the product rule',
          desc: "put $f$, $g$, $f'$ and $g'$ together",
          prompt: `Here are the four pieces. Use the product rule to put them together and write $${nt.lhs}$. There’s no need to simplify.`,
          pieces: pieces(p),
          rows: [{ lead: `\\displaystyle ${nt.lhs} =`, key: 'd', vars: ['x'] }],
          preview: (v) => `${nt.lhs} = ${v.d}`,
          check: (v) => checkProductRule(p, v.d),
          hint: "Here is the product rule: $\\dfrac{d}{dx}\\bigl(f(x)\\,g(x)\\bigr) = f'(x)\\,g(x) + f(x)\\,g'(x)$. Put in the four pieces.",
          reveals: true,
          summary: `${nt.lhs} = ${andThen(productPlugged(p.f, p.g), p.h)}`,
        },
      ];
    case 'quotient':
      return [
        { ...derivStep("Find $f'(x)$", `The numerator is $f(x) = ${tex(p.f)}$. Find its derivative.`, "f'(x) =", p.f), desc: 'the derivative of the numerator' },
        { ...derivStep("Find $g'(x)$", `The denominator is $g(x) = ${tex(p.g)}$. Find its derivative.`, "g'(x) =", p.g), desc: 'the derivative of the denominator' },
        {
          title: 'Use the quotient rule',
          desc: "put $f$, $g$, $f'$ and $g'$ together",
          prompt: `Here are the four pieces. Use the quotient rule to put them together and write $${nt.lhs}$. There’s no need to simplify.`,
          pieces: pieces(p),
          rows: [{ lead: `\\displaystyle ${nt.lhs} =`, key: 'd', vars: ['x'] }],
          preview: (v) => `${nt.lhs} = ${v.d}`,
          check: (v) => checkQuotientRule(p, v.d),
          hint: "Here is the quotient rule: $\\dfrac{d}{dx}\\left(\\dfrac{f(x)}{g(x)}\\right) = \\dfrac{f'(x)\\,g(x) - f(x)\\,g'(x)}{\\bigl(g(x)\\bigr)^2}$. Put in the four pieces.",
          reveals: true,
          summary: `${nt.lhs} = ${andThen(quotientPlugged(p.f, p.g), p.h)}`,
        },
      ];
    case 'chain': {
      // f is kept as F(u) inside the app, and always shown as a function of x.
      const chainOpts = chainOptions(p, state.seed);
      const inX = (F) => tex(subst(F, 'u', X));
      const f = subst(p.F, 'u', X);
      const g = tex(p.g);
      const fp = tex(d(f));
      const FG = "f'\\bigl(g(x)\\bigr)";
      return [
        {
          title: 'Choose $f$ and $g$',
          desc: 'the “outside” and “inside” functions',
          prompt: `Write the function as a composition: choose an “outside” function $f(x)$ and an “inside” function $g(x)$ so that $f\\bigl(g(x)\\bigr) = ${tex(p.h)}$.`,
          pick: [
            { key: 'F', lead: 'f(x) =', options: chainOpts.outside, max: 1, show: inX },
            { key: 'g', lead: 'g(x) =', options: chainOpts.inside, max: 1 },
          ],
          check: (v) => checkChainPick(p, v.g[0] || null, v.F[0] || null),
          hint: 'The “outside” function $f$ is the last thing you would do to compute a value of the function. The “inside” function $g$ is what $f$ is applied to: plug $g(x)$ into $f(x)$ in place of $x$, and you get the function back.',
          summary: `f(x) = ${inX(p.F)}, \\qquad g(x) = ${g}`,
        },
        {
          ...derivStep("Find $f'(x)$", `Differentiate the “outside” function, $f(x) = ${inX(p.F)}$.`, "f'(x) =", f),
          desc: 'the derivative of the “outside” function',
          check: (v) => checkOuter(p, v.d),
        },
        {
          title: `Find $${FG}$`,
          desc: "$f'$ evaluated at the “inside” function",
          prompt: `Now evaluate $f'$ at the “inside” function: plug $g(x) = ${g}$ into $f'(x) = ${fp}$ in place of $x$.`,
          rows: [{ lead: `${FG} =`, key: 'd', vars: ['x'] }],
          preview: (v) => `${FG} = ${v.d}`,
          check: (v) => checkOuterAt(p, v.d),
          hint: `Wherever $x$ appears in $f'(x) = ${fp}$, write $\\left(${g}\\right)$ instead.`,
          summary: `${FG} = ${tex(subst(d(p.F, 'u'), 'u', p.g))}`,
        },
        {
          ...derivStep("Find $g'(x)$", `Differentiate the “inside” function, $g(x) = ${g}$.`, "g'(x) =", p.g),
          desc: 'the derivative of the “inside” function',
        },
        {
          title: 'Use the chain rule',
          desc: `put $${FG}$ and $g'(x)$ together`,
          prompt: `Here are the pieces. Use the chain rule to put them together and write $${nt.lhs}$. There’s no need to simplify.`,
          pieces: pieces(p),
          rows: [{ lead: `\\displaystyle ${nt.lhs} =`, key: 'd', vars: ['x'] }],
          preview: (v) => `${nt.lhs} = ${v.d}`,
          check: (v) => checkChainRule(p, v.d),
          hint: `Here is the chain rule: $\\dfrac{d}{dx}f\\bigl(g(x)\\bigr) = ${FG}\\,g'(x)$. Put in the pieces.`,
          reveals: true,
          summary: `${nt.lhs} = ${andThen(chainPlugged(p.F, p.g), p.h)}`,
        },
      ];
    }
  }
  return [];
}

// The derivative built up as the steps are done (see build.js).
function renderBuild() {
  const host = $('build');
  if (!host) return;
  const { label, lines } = buildTex(state.p, state.current, state.nt);
  host.hidden = !lines.length;
  host.innerHTML = `<div class="build-label">${label}</div>` + lines.map((t) => `<div class="build-math">${texHtml(t, true)}</div>`).join('');
}

function fieldHtml(key, label, size) {
  return `<input class="ans${size ? ' ' + size : ''}" data-key="${key}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${label}">`;
}

const rowHtml = (r) => `<div class="row">${texHtml(r.lead)}${fieldHtml(r.key, r.lead, r.size)}</div>`;

function stepHtml(s, i) {
  const inputs = s.pick
    ? s.pick
        .map(
          (g, gi) =>
            `<div class="pick-group">${g.lead ? `<div class="pick-lead">${texHtml(g.lead)}</div>` : ''}<div class="choices math pick n${g.options.length}" data-g="${gi}">${g.options
              .map((n, k) => `<button class="choice" data-k="${k}" aria-pressed="false">${texHtml((g.show || tex)(n))}</button>`)
              .join('')}</div></div>`
        )
        .join('')
    : `${s.rows.map(rowHtml).join('')}
        <div class="preview-row" hidden><span class="preview-label">Reads as</span><span class="preview"></span></div>`;
  const pieces = s.pieces ? `<div class="build pieces"><div class="build-math">${texHtml(s.pieces, true)}</div></div>` : '';
  const body = `<p class="step-prompt">${s.prompt}</p>
        ${pieces}
        ${inputs}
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
    el.setAttribute('aria-label', `Step ${i + 1}: ${s.rows.find((r) => r.key === el.dataset.key).lead}`);
    el.addEventListener('input', () => {
      el.classList.remove('ok', 'bad', 'error');
      updatePreview(i);
      withdraw();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      // With two boxes, Enter moves on to the next empty one, then checks.
      const boxes = [...li.querySelectorAll('input.ans')];
      const k = boxes.indexOf(el);
      const next = [...boxes.slice(k + 1), ...boxes.slice(0, k)].find((b) => !b.value.trim());
      if (el.value.trim() && next) focusBox(next);
      else checkStep(i);
    });
  });
  if (s.pick) wirePick(li, s);
  li.querySelector('[data-act=check]').addEventListener('click', () => checkStep(i));
  li.querySelector('[data-act=hint]').addEventListener('click', () => {
    const h = li.querySelector('.hint');
    h.innerHTML = s.hint;
    renderMath(h);
    h.hidden = false;
    if (s.reveals) revealRule();
  });
  li.querySelector('[data-act=show]').addEventListener('click', () => completeStep(i, 'shown'));
}

// Choosing from lists: each group of choices takes up to max of them (two for f
// and g, one each for the "outside" and "inside" functions). A click past max
// replaces the earliest choice.
function wirePick(li, s) {
  s.pick.forEach((g, gi) => {
    g.sel = [];
    const chips = [...li.querySelectorAll(`.pick[data-g="${gi}"] .choice`)];
    g.chips = chips;
    chips.forEach((b, k) =>
      b.addEventListener('click', () => {
        const at = g.sel.indexOf(k);
        if (at >= 0) g.sel.splice(at, 1);
        else {
          if (g.sel.length === g.max) g.sel.shift();
          g.sel.push(k);
        }
        li.querySelectorAll('.pick .choice').forEach((c) => c.classList.remove('wrong'));
        li.querySelector('.feedback').innerHTML = '';
        chips.forEach((c, j) => {
          c.classList.toggle('selected', g.sel.includes(j));
          c.setAttribute('aria-pressed', g.sel.includes(j) ? 'true' : 'false');
        });
        withdraw();
      })
    );
  });
}

function renderSteps() {
  state.current = 0;
  state.steps = buildSteps(state.p);
  const build = '<div id="build" class="build"></div>';
  $('work').innerHTML = `${build}<ol class="steps">${state.steps.map(stepHtml).join('')}</ol>`;
  renderMath($('work'));
  $('work').querySelectorAll('.step').forEach(wireStep);
  refreshMathInput();
  activate(0, false);
}

const stepEl = (i) => $('work').querySelector(`.step[data-i="${i}"]`);

function values(li) {
  const s = state.steps[+li.dataset.i];
  if (s.pick) return Object.fromEntries(s.pick.map((g) => [g.key, g.sel.map((k) => g.options[k])]));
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
  const parts = Object.fromEntries(Object.entries(raw).map(([k, x]) => [k, partTex(x, s.rows.find((r) => r.key === k).vars)]));
  row.querySelector('.preview').innerHTML = texHtml(s.preview(parts), true);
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
  renderBuild();
  if (focus) {
    const first = stepEl(i).querySelector('input.ans');
    if (first) focusBox(first);
    else stepEl(i).querySelector('.pick .choice')?.focus({ preventScroll: true });
    stepEl(i).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

const FIELD_CLASS = { correct: 'ok', alt: 'ok', wrong: 'bad', redo: 'error', error: 'error' };

function checkStep(i) {
  if (i !== state.current) return;
  const li = stepEl(i);
  const s = state.steps[i];
  const res = s.check(values(li));
  // a wrong choice is marked: by position for two from one list, by list for one from each
  if (s.pick) {
    for (const g of s.pick) g.sel.forEach((k, j) => g.chips[k].classList.toggle('wrong', (g.max > 1 ? res.fields[j] : res.fields[g.key]) === 'wrong'));
  }
  const fields = res.fields || { [s.rows[0].key]: res.status };
  li.querySelectorAll('input.ans').forEach((el) => {
    el.classList.remove('ok', 'bad', 'error');
    const c = FIELD_CLASS[fields[el.dataset.key]];
    if (c) el.classList.add(c);
  });
  if (res.status === 'correct' || res.status === 'alt') {
    completeStep(i, 'correct', res.messages.filter((m) => m.html));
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
  sum.innerHTML = texHtml(s.summary, true) + notes.map((m) => `<div class="msg ${m.kind} small">${m.html}</div>`).join('');
  renderMath(sum);
  sum.hidden = false;
  if (i + 1 < state.steps.length) activate(i + 1);
  else finishSteps();
}

function finishSteps() {
  state.solved = true;
  state.ruleHidden = false;
  state.current = state.steps.length;
  renderMethod();
  renderBuild();
  const shown = $('work').querySelectorAll('.step.shown').length;
  const lead = shown
    ? '<b>Done.</b> Here is the whole solution. Try another one, and see if you can do every step yourself.'
    : '<b>Well done!</b> You did every step yourself. Ready to try one on your own?';
  showMsgs($('feedback'), [{ kind: 'good', html: lead }]);
  showSolution();
  $('next-btn').classList.add('primary');
  $('feedback').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- on your own ----------

// The box for the whole derivative, in host (the work area, or below the choices in "Which rule?").
function renderTyped(host) {
  const p = state.p;
  host.insertAdjacentHTML(
    'beforeend',
    `<div class="row big">${texHtml(`\\displaystyle ${state.nt.lhs} =`)}${fieldHtml('d', 'The derivative')}</div>
     <div class="preview-row" hidden><span class="preview-label">Reads as</span><span class="preview"></span></div>`
  );
  const el = host.querySelector('input.ans');
  el.addEventListener('input', () => {
    el.classList.remove('ok', 'bad', 'error');
    const row = host.querySelector('.preview-row');
    row.hidden = !el.value.trim();
    row.querySelector('.preview').innerHTML = texHtml(`${state.nt.lhs} = ${partTex(el.value, ['x'])}`, true);
    withdraw();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') checkTyped();
  });
  refreshMathInput();
  return el;
}

function checkTyped() {
  if (state.solved || state.phase === 'choose') return;
  const el = $('work').querySelector('input.ans');
  const res = checkFinal(state.p, el.value);
  el.classList.remove('ok', 'bad', 'error');
  const c = FIELD_CLASS[res.status];
  if (c) el.classList.add(c);
  if (res.status === 'correct') {
    succeed([{ kind: 'good', html: '<b>Correct!</b> Here is a worked solution to compare with yours.' }]);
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

// ---------- which rule? ----------

const CHOICES = [
  ['basic', 'Basic rules', 'sum, constant multiple, power rule, basic derivatives'],
  ['product', 'Product rule', "$(fg)' = f'g + fg'$"],
  ['quotient', 'Quotient rule', "$\\left(\\frac{f}{g}\\right)' = \\frac{f'g - fg'}{g^2}$"],
  ['chain', 'Chain rule', "$f'\\bigl(g(x)\\bigr)\\,g'(x)$"],
];

function renderChoices() {
  $('work').innerHTML = `<div class="choices">${CHOICES.map(
    ([k, title, sub]) => `<button class="choice rule" data-rule="${k}"><span class="choice-title">${title}</span><span class="choice-sub">${sub}</span></button>`
  ).join('')}</div>`;
  renderMath($('work'));
  $('work').querySelectorAll('.choice').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (state.phase !== 'choose') return;
      withdraw();
      const k = btn.dataset.rule;
      if (k === state.p.rule) {
        btn.classList.add('correct');
        ruleFound(`<b>Yes!</b> ${ruleWhy(state.p)}`);
        return;
      }
      const w = pickWhy(state.p, k);
      btn.classList.add(w.kind === 'warn' ? 'works' : 'wrong');
      btn.disabled = true;
      const lead = w.kind === 'warn' ? '<b>That works, but there’s a better choice.</b>' : '<b>Not this one.</b>';
      showMsgs($('feedback'), [{ kind: w.kind, html: `${lead} ${w.html} Try again.` }]);
    })
  );
}

// The rule is chosen (or shown): now find the derivative, below the choices.
function ruleFound(html, kind = 'good') {
  state.phase = 'derive';
  const choices = $('work').querySelector('.choices');
  choices.classList.add('done');
  choices.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
  $('feedback').innerHTML = '';
  $('work').insertAdjacentHTML(
    'beforeend',
    `<div class="derive-now"><div class="msg ${kind}">${html}</div><p class="step-prompt">Now find the derivative.</p></div>`
  );
  const host = $('work').querySelector('.derive-now');
  renderMath(host);
  const el = renderTyped(host);
  // the buttons now work on the derivative
  state.hints = ownHints(state.p);
  state.hintsShown = 0;
  state.answerAsked = false;
  state.answerSeen = false;
  $('hints').innerHTML = '';
  $('check-btn').hidden = false;
  $('hint-btn').disabled = false;
  $('hint-btn').textContent = 'Show a hint';
  $('answer-btn').hidden = false;
  $('answer-btn').textContent = 'Show answer';
  $('answer-btn').classList.remove('confirming');
  $('steps-btn').hidden = !STEPPABLE.includes(state.p.from);
  $('help').hidden = false;
  focusBox(el);
}

// ---------- hints and the answer ----------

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
  box.innerHTML = `<h3 class="solution-title">Solution</h3>${solutionHtml(state.p, state.nt.lhs)}`;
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
    if (!$('steps-btn').hidden) options.push('<b>Do it step by step</b>');
    const tryFirst = options.length ? `Before you look at the answer, try ${options.join(' or ')}. ` : '';
    showMsgs($('feedback'), [{ kind: 'info nudge', html: `${tryFirst}Still stuck? Click <b>Yes, show the answer</b>.` }]);
    return;
  }
  withdraw();
  $('feedback').innerHTML = '';
  if (state.phase === 'choose') {
    // "Which rule?": show the rule, then go on to the derivative.
    $('work').querySelector(`.choice[data-rule="${state.p.rule}"]`).classList.add('revealed');
    ruleFound(ruleWhy(state.p), 'info');
    return;
  }
  state.answerSeen = true;
  showSolution();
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

const PROMPTS = {
  guided: (ask) => `${ask}, one step at a time.`,
  own: (ask) => `${ask}. Any correct form is accepted, so there’s no need to simplify.`,
  which: () => 'Which rule should you use first to find the derivative of this function?',
};

function load(code) {
  const c = parseCode(code);
  if (!c || c.seed === null) {
    const mode = c ? c.mode : 'steps-basic';
    if (c && c.flags) setFlags(c.flags);
    return load(newCode(mode));
  }
  const M = MODES[c.mode];
  const p = generate(M.kind, c.flags, c.seed);
  setFlags(c.flags); // the toggles follow the problem, so "New problem" gives more like it
  Object.assign(state, {
    mode: c.mode,
    code: makeCode(c.mode, c.flags, c.seed),
    seed: c.seed,
    flags: c.flags,
    p,
    nt: notation(p, c.seed),
    current: 0,
    steps: [],
    solved: false,
    ruleHidden: ['steps-product', 'steps-quotient', 'steps-chain'].includes(c.mode),
    phase: M.kind === 'which' ? 'choose' : null,
    hintsShown: 0,
    answerAsked: false,
    answerSeen: false,
  });
  history.replaceState(null, '', '#' + state.code);
  $('problem-code').textContent = state.code;
  $('problem-code').href = '#' + state.code;
  $('options-note').textContent = '';
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.mode));

  const guided = M.group === 'guided';
  const which = M.kind === 'which';
  const chip = $('problem-kind');
  chip.className = `problem-kind ${M.group}`;
  chip.innerHTML = `${guided ? 'Step by step' : 'On your own'}<span class="sep">·</span>${M.title}`;
  const nt = state.nt;
  $('prompt').innerHTML = PROMPTS[guided ? 'guided' : which ? 'which' : 'own'](nt.ask);
  renderMath($('prompt'));
  // On your own, d/dx(...) is the box's own label; otherwise the function is shown (y = ..., f(x) = ...).
  const given = which && !nt.named ? `y = ${tex(p.h)}` : guided || nt.named || which ? nt.given : '';
  $('given').innerHTML = given ? texHtml(given, true) : '';
  ['hints', 'feedback'].forEach((id) => ($(id).innerHTML = ''));
  $('solution').hidden = true;

  // buttons
  state.hints = guided ? [] : which ? [WHICH_HINT] : ownHints(p);
  $('check-btn').hidden = guided || which;
  $('hint-btn').hidden = guided;
  $('hint-btn').disabled = false;
  $('hint-btn').textContent = 'Show a hint';
  $('steps-btn').hidden = guided || which || !STEPPABLE.includes(M.kind);
  $('answer-btn').hidden = guided;
  $('answer-btn').textContent = 'Show answer';
  $('answer-btn').classList.remove('confirming');
  $('next-btn').classList.remove('primary');
  $('help').hidden = which;

  // Step by step: the buttons (just New problem) go after the solution.
  if (guided) $('solution').after($('actions'));
  else $('hints').before($('actions'));

  if (guided) renderSteps();
  else if (which) renderChoices();
  else {
    $('work').innerHTML = '';
    renderTyped($('work'));
  }
  renderMethod();
  renderRules();
}

// ---------- wiring ----------

function init() {
  document.querySelectorAll('.tex[data-tex]').forEach((n) => (n.innerHTML = texHtml(n.dataset.tex)));
  setFlags(savedFlags());

  startMathInput();

  for (const id of ['flag-inv', 'flag-bases']) {
    $(id).addEventListener('change', () => {
      setFlags(chosenFlags());
      $('options-note').textContent = 'New problems will use this setting.';
    });
  }

  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => load(newCode(b.dataset.mode))));
  $('check-btn').addEventListener('click', checkTyped);
  $('hint-btn').addEventListener('click', showHint);
  $('answer-btn').addEventListener('click', showAnswer);
  $('next-btn').addEventListener('click', () => load(newCode(state.mode)));
  $('steps-btn').addEventListener('click', () => {
    const kind = MODES[state.mode].kind === 'which' ? state.p.from : MODES[state.mode].kind;
    load(makeCode(`steps-${kind}`, state.flags, state.seed));
  });
  // Doing anything else withdraws the "are you sure?" about the answer.
  document.addEventListener(
    'click',
    (e) => {
      if (state.answerAsked && !e.target.closest('#answer-btn')) withdraw();
    },
    true
  );
  // A link to a problem code opens that problem; a link to a mode (#chain, #chain-i, …) opens a new problem of that kind.
  const open = () => {
    const h = location.hash.slice(1);
    if (h && h === state.code) return;
    load(parseCode(h) ? h : 'steps-basic');
  };
  window.addEventListener('hashchange', open);
  open();
}

init();
