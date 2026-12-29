// The page: one question at a time, each with its own vectors.
import { KINDS, TYPES, MODES, GROUPS, FACTORS, V, PROJ, X, Y, generate } from './problems.js';
import { checkDraw, checkSign, checkWhich, checkPick, checkChange, checkNumber, checkVector, checkLonger } from './check.js';
import { picture, units, W, H } from './draw.js';
import { add, sub, scale, dot, dist } from './vec.js';
import { parseNumber } from './parse.js';
import { setUpEmbed } from './embed.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const tex = (s, displayMode = false) => katex.renderToString(s, { throwOnError: false, displayMode });
// (punctuation goes into the math, so that it stays on the same line)
const math = (html) => html.replace(/\$\$([^$]+)\$\$/g, (_, t) => tex(t, true)).replace(/\$([^$]+)\$([.,;:?]?)/g, (_, t, end) => tex(t + end));

const state = { mode: null, p: null, s: null, refOpen: false };
const params = new URLSearchParams(location.search);

// ---------- options in the address ----------

// types=grid or types=eye: only problems with coordinates, or only those without (and no buttons for the mode).
const types = (params.get('types') ?? '').split(',').filter((t) => KINDS.includes(t));
const kinds = types.length ? types : KINDS;
// questions=draw,sign,pick,change,number: only the types of question in these groups (see GROUPS).
const groups = (params.get('questions') ?? '').split(',').filter((g) => g in GROUPS);
const wanted = groups.length ? groups.flatMap((g) => GROUPS[g]) : null;
const typesOf = (kind) => TYPES[kind].filter((t) => !wanted || wanted.includes(t));
// The modes, for the buttons at the top: those with any of the questions wanted; or just one, with mode=geometric or
// mode=compute. There are none with types=.
const modeTypes = (mode) => MODES[mode].types.filter((t) => !wanted || wanted.includes(t));
const asked = params.get('mode');
const modes = types.length ? [] : Object.keys(MODES).filter((m) => (!Object.hasOwn(MODES, asked ?? '') || m === asked) && modeTypes(m).length);
// the mode that a problem belongs to (a geometric question may have coordinates, from a link)
const modeOf = (type) => Object.keys(MODES).find((m) => MODES[m].types.includes(type));

// ---------- problem codes: kind-type-seed, such as grid-draw-4821 ----------

const TYPE_NAMES = { draw: 'Draw', sign: 'Sign', which: 'Sign', pick: 'Recognize', change: 'What changes', number: 'Component', vector: 'Projection', longer: 'Compare' };
// (also just a kind, or a kind and a type, for any problem like that; or kind-seed)
const CODE_RE = new RegExp(`^#?(${KINDS.join('|')})(?:-(${Object.keys(TYPE_NAMES).join('|')}))?(?:-(\\d{1,9}))?$`);
const makeCode = ({ kind, type, seed }) => `${kind}-${type}-${seed}`;
const random = (xs) => xs[Math.floor(Math.random() * xs.length)];

// New problems are dealt from a deck with every type in the mode (or with types=, of each kind), so that they vary and none is left out. Half of the
// deck is drawing, which students need the most practice with. No other type comes twice in a row, if that can be helped.
let deck = [];
function deal() {
  if (!deck.length) {
    const pools = modes.length ? [[MODES[state.mode].kind, modeTypes(state.mode)]] : kinds.map((kind) => [kind, typesOf(kind)]);
    deck = pools.flatMap(([kind, all]) => {
      const draws = Array(Math.max(1, all.length - 1)).fill('draw');
      return [...all.filter((t) => t !== 'draw'), ...(all.includes('draw') ? draws : [])].map((type) => ({ kind, type }));
    });
  }
  const fresh = deck.filter((c) => c.type === 'draw' || c.type !== state.p?.type);
  const card = random(fresh.length ? fresh : deck);
  deck.splice(deck.indexOf(card), 1);
  return card;
}

function setMode(mode) {
  if (mode !== state.mode) deck = [];
  state.mode = mode;
}

function load(code = '', focus = null) {
  let [, kind, type, seed] = CODE_RE.exec(code.trim()) ?? [];
  if (!kind) ({ kind, type } = deal());
  const fits = typesOf(kind);
  if (!TYPES[kind].includes(type)) type = seed ? fits[seed % fits.length] : random(fits);
  seed = seed ? +seed : 1000 + Math.floor(Math.random() * 9000);
  const mode = modeOf(type);
  if (modes.includes(mode)) setMode(mode);
  state.p = generate(kind, type, seed);
  state.s = { status: 'open', step: 0, first: null, last: 'done', tries: [], hints: 0, confirm: false, message: null, tail: null, tip: null, hover: null, cursor: null, held: null, texts: ['', ''] };
  state.refOpen = false;
  const full = makeCode(state.p);
  if (location.hash.slice(1) !== full) history.replaceState(null, '', `#${full}`);
  $('problem-code').textContent = full;
  $('problem-code').href = `#${full}`;
  render(focus);
}

// ---------- the picture ----------

const big = () => $('pic').clientWidth > 0 && $('pic').clientWidth < 520;
const open = () => state.s.status === 'open';
const drawing = () => state.p.type === 'draw';
const typing = () => state.p.type === 'number' || state.p.type === 'vector';
// What the student is doing now: one step of a drawing (proj, then orth), or else the question itself.
const step = () => state.p.part.steps?.[state.s.step] ?? state.p.part;

function drawPicture() {
  const { p, s } = state;
  const svg = $('pic');
  // (once the question is done, its answer replaces the student's vector)
  svg.innerHTML = picture(p, p.part, { big: big(), mine: open() ? s : null, step: s.step, hinted: s.hints >= 2, done: !open() });
  svg.dataset.tool = open() && drawing() ? 'draw' : 'none';
  if (open() && drawing()) {
    svg.setAttribute('tabindex', '0');
    svg.setAttribute('aria-label', 'The vectors. To draw a vector, move the cursor with the arrow keys and press Space at its tail and then at its tip. To adjust it, press Space at either end, move it, and press Space again. Press Enter to check it.');
  } else {
    svg.style.cursor = '';
    svg.removeAttribute('tabindex');
    svg.setAttribute('aria-label', 'The vectors');
  }
}

function position(e) {
  const box = $('pic').getBoundingClientRect();
  return units([Math.min(W, Math.max(0, ((e.clientX - box.left) * W) / box.width)), Math.min(H, Math.max(0, ((e.clientY - box.top) * H) / box.height))]);
}

// What the student has drawn changed: draw it, and let them check it once it's a whole vector.
function touched(s, clear = true) {
  if (clear) s.message = null;
  drawPicture();
  const check = document.querySelector('[data-act=check]');
  if (check) check.disabled = !(s.tail && s.tip);
  const fb = document.querySelector('.feedback');
  if (fb && clear) fb.innerHTML = '';
}

// Drawing a vector: press where it starts and drag to its tip; or click its tail, and then its tip (with a faint
// vector following the pointer in between). A whole vector can be adjusted: drag either end, or its shaft to move all
// of it. Pressing away from it starts a new vector.
const MOVED = 0.2; // (a press that moves less than this is a click)

// Which piece of the student's vector is at a point, within reach (in units): 'tail', 'tip', 'all' (the shaft) or null
function pieceAt(q, at, reach) {
  if (!q.tail || !q.tip) return null;
  const [t, h] = [dist(at, q.tail), dist(at, q.tip)];
  if (Math.min(t, h) <= reach) return h <= t ? 'tip' : 'tail';
  const d = sub(q.tip, q.tail);
  const k = Math.min(1, Math.max(0, dot(sub(at, q.tail), d) / (dot(d, d) || 1)));
  return dist(at, add(q.tail, scale(d, k))) <= reach * 0.7 ? 'all' : null;
}
function setUpPicture() {
  const svg = $('pic');
  let press = null; // { at, moved, pending, piece, from }
  // (a finger is less exact than a mouse)
  const reach = (e) => ((e.pointerType === 'touch' ? 22 : 12) * 2 * X) / svg.getBoundingClientRect().width;
  const s = () => state.s;
  svg.addEventListener('pointerdown', (e) => {
    if (e.button || svg.dataset.tool !== 'draw') return;
    e.preventDefault();
    svg.focus({ preventScroll: true });
    svg.setPointerCapture(e.pointerId);
    const at = position(e);
    const q = s();
    press = { at, moved: false, pending: !!(q.tail && !q.tip), piece: pieceAt(q, at, reach(e)), from: [q.tail, q.tip] };
    q.cursor = q.held = null;
  });
  svg.addEventListener('pointermove', (e) => {
    if (svg.dataset.tool !== 'draw') return;
    const at = position(e);
    const q = s();
    if (press?.piece) {
      const by = sub(at, press.at);
      if (dist(at, press.at) > 0.05) press.moved = true;
      if (!press.moved) return;
      const [tail, tip] = press.from;
      if (press.piece !== 'tip') q.tail = add(tail, by);
      if (press.piece !== 'tail') q.tip = add(tip, by);
      touched(q);
    } else if (press) {
      if (!press.moved && dist(at, press.at) > MOVED) {
        press.moved = true;
        if (!press.pending) [q.tail, q.tip] = [press.at, null];
      }
      if (press.moved) {
        q.tip = at;
        touched(q);
      }
    } else if (q.tail && !q.tip) {
      q.hover = at;
      touched(q, false);
    } else svg.style.cursor = { all: 'move', tail: 'grab', tip: 'grab' }[pieceAt(q, at, reach(e))] ?? '';
  });
  const end = (e) => {
    if (!press) return;
    const q = s();
    const at = position(e);
    if (!press.moved && !press.piece) {
      // a click: the tip, if a tail is waiting for one; or else a new tail
      if (press.pending && dist(at, q.tail) > MOVED) q.tip = at;
      else [q.tail, q.tip, q.hover] = [at, null, null];
      touched(q);
    }
    press = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', () => (press = null));
  svg.addEventListener('pointerleave', () => {
    const q = state.s;
    if (!press && q?.hover) {
      q.hover = null;
      touched(q, false);
    }
  });
  // The keyboard: the arrow keys move a cursor (Shift: in small steps), Space puts the tail and then the tip
  // there, and Enter checks. Space at an end of a whole vector picks that end up, and Space again puts it down.
  svg.addEventListener('keydown', (e) => {
    if (svg.dataset.tool !== 'draw') return;
    const q = s();
    if (e.key === 'Enter') {
      e.preventDefault(); // (or the same key press would go on to the button that gets the focus next)
      return answer();
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (!q.cursor) q.cursor = [-5, -3.5];
      else if (q.held) q.held = null;
      else if (q.tail && !q.tip) q.tip = q.cursor;
      else if (['tail', 'tip'].includes(pieceAt(q, q.cursor, 0.3))) {
        q.held = pieceAt(q, q.cursor, 0.3);
        q.cursor = q[q.held];
      }
      else [q.tail, q.tip] = [q.cursor, null];
      return touched(q);
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!way) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.05 : 0.25;
    const c = q.cursor ?? [-5, -3.5];
    q.cursor = [Math.min(X, Math.max(-X, c[0] + way[0] * step)), Math.min(Y, Math.max(-Y, c[1] + way[1] * step))];
    if (q.held) q[q.held] = q.cursor;
    if (q.tail && !q.tip) q.hover = q.cursor;
    touched(q, !!q.held);
  });
}

// ---------- answering ----------

const CHECKS = { sign: checkSign, which: checkWhich, pick: checkPick, change: checkChange, longer: checkLonger };
function answer(value) {
  if (!open()) return;
  const { s, p } = state;
  let res = null;
  if (drawing()) res = s.tail && s.tip && checkDraw(step(), s.tail, s.tip);
  else if (typing()) {
    const typed = s.texts.slice(0, p.type === 'vector' ? 2 : 1);
    if (!typed.some((t) => t.trim())) return;
    const xs = typed.map(parseNumber);
    res = p.type === 'vector' ? checkVector(step(), xs) : checkNumber(p.part, xs[0]);
  } else if (value) res = CHECKS[p.type](p.part, value);
  if (!res) return;
  if (res.ok && nextStep('done')) return;
  s.message = res.ok ? null : res.html;
  s.confirm = false;
  if (res.ok) s.status = 'done';
  else if (value) s.tries.push(value);
  render(res.ok ? 'next' : value ? 'start' : typing() ? 'start' : null);
}

// The projection is done (or shown): go on to the orthogonal part. False if there is no step left.
function nextStep(how) {
  if (!state.p.part.steps || state.s.step) return false;
  Object.assign(state.s, { step: 1, first: how, hints: 0, confirm: false, message: null, tail: null, tip: null, hover: null, held: null, texts: ['', ''] });
  render('start');
  return true;
}

function show() {
  const { s } = state;
  if (!s.confirm) {
    s.confirm = true;
    return render('show');
  }
  if (nextStep('shown')) return;
  Object.assign(s, { status: 'shown', last: 'shown', message: null });
  render('next');
}

// ---------- the question ----------

const SIGNS = [['positive', 'Positive'], ['negative', 'Negative'], ['zero', 'Zero']];
const CHANGES = { 1: 'It stays the same', 2: 'It is multiplied by $2$', '-1': 'It is multiplied by $-1$', '-2': 'It is multiplied by $-2$' };
function options(part) {
  if (part.type === 'sign') return SIGNS;
  if (part.cands) return part.cands.map((c) => [c.name, `$${V(c.name)}$`]);
  if (part.type === 'change') return FACTORS.map((f) => [f, CHANGES[f]]);
  if (part.type === 'longer') return [['ontob', `$${PROJ('b', 'a')}$`], ['ontoa', `$${PROJ('a', 'b')}$`]];
  return null;
}

function answerButtons(part, s) {
  const opts = options(part);
  const done = s.status !== 'open';
  const row = opts.length === 3 ? 'row3' : 'row2';
  return `<div class="choices ${row}${done ? ' done' : ''}" role="group">${opts
    .map(([v, label]) => {
      const cls = s.tries.includes(v) ? ' wrong' : done && v === part.answer ? (s.status === 'done' ? ' correct' : ' revealed') : '';
      return `<button class="choice${cls}" type="button" data-answer="${v}"${done || s.tries.includes(v) ? ' disabled' : ''}><span>${math(label)}</span></button>`;
    })
    .join('')}</div>`;
}

const escape = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// One box for a component, or two for the coordinates of a vector
function numberBox(part, s) {
  const box = (i, label) => `<input data-num="${i}" type="text" inputmode="text" autocomplete="off" spellcheck="false" value="${escape(s.texts[i])}"${open() ? '' : ' disabled'} aria-label="${label}">`;
  const boxes = part.vec ? `<span class="pair">${math('$\\langle$')}${box(0, 'First coordinate')}<span>,</span>${box(1, 'Second coordinate')}${math('$\\rangle$')}</span>` : box(0, 'Your answer');
  return `<div class="number-row${part.vec ? ' two' : ''}"><span class="what">${math(`$${part.what} =$`)}</span>${boxes}<span class="value" aria-hidden="true">${preview(s.texts)}</span></div>`;
}
// what exact answers come to, as they're typed (7/sqrt(5) ≈ 3.131)
function preview(texts) {
  const typed = texts.filter((t) => t.trim());
  const xs = typed.map(parseNumber);
  if (!typed.length || xs.includes(null) || typed.every((t) => /^[-−]?\d*\.?\d+$/.test(t.trim()))) return '';
  const shown = xs.map((x) => x.toFixed(3).replace('-', '−'));
  return state.p.type !== 'vector' ? `≈ ${shown[0]}` : shown.length === 2 ? `≈ ⟨${shown.join(', ')}⟩` : '';
}

const result = (how, html) => `<div class="msg ${how === 'done' ? 'good' : 'shown'}"><b>${how === 'done' ? 'Correct!' : 'Answer.'}</b> ${math(html)}</div>`;
function questionHtml() {
  const { s, p: { part } } = state;
  const now = step();
  // (the two drawings are asked one at a time: the second comes up when the first is done)
  const ask = (html, k) => `<p class="ask">${part.steps ? `<b class="letter">Part ${k + 1} of 2.</b> ` : ''}${math(html)}</p>`;
  let out = s.first ? ask(part.steps[0].ask, 0) + result(s.first, part.steps[0].solution) : '';
  out += ask(now.ask, s.step);
  if (options(part)) out += answerButtons(part, s);
  if (typing()) out += numberBox(now, s);
  out += `<div class="hints">${now.hints.slice(0, s.hints).map((h, k) => `<div class="msg info small">${math(h)}${k === 1 && s.step === 0 && drawing() ? ' <i>(The dashed line on the picture.)</i>' : ''}</div>`).join('')}</div>`;
  out += `<div class="feedback" aria-live="polite">${s.message ? `<div class="msg bad">${math(s.message)}</div>` : ''}${open() ? '' : result(s.last, now.solution)}</div>`;
  if (!open()) return `${out}<div class="step-actions"><button class="btn primary" type="button" data-act="next">Next problem</button></div>`;
  const check = !part.steps ? 'Check' : s.step ? 'Check the orthogonal part' : 'Check the projection';
  const ready = !drawing() || (s.tail && s.tip);
  return `${out}<div class="step-actions">${drawing() || typing() ? `<button class="btn primary" type="button" data-act="check"${ready ? '' : ' disabled'}>${check}</button>` : ''}<button class="btn" type="button" data-act="hint"${s.hints >= now.hints.length ? ' disabled' : ''}>${s.hints ? 'Another hint' : 'Hint'}</button><button class="btn last-resort${s.confirm ? ' confirming' : ''}" type="button" data-act="show">${s.confirm ? 'Really show it?' : 'Show answer'}</button></div>`;
}

// focus: what gets the focus: 'next' or 'show' (those buttons), or 'start' (where the student answers)
function render(focus = null) {
  const { p } = state;
  $('problem-kind').textContent = TYPE_NAMES[p.type];
  $('modes').hidden = modes.length < 2;
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.mode === state.mode);
  $('draw-help').hidden = !drawing();
  $('prompt').innerHTML = math(p.intro);
  $('work').innerHTML = questionHtml();
  $('next-btn').hidden = !open(); // (there is a Next problem button then)
  $('reference').hidden = !state.refOpen;
  $('ref-toggle').setAttribute('aria-expanded', state.refOpen);
  $('ref-toggle').textContent = state.refOpen ? 'Hide the reference' : 'Show the reference';
  drawPicture();
  const at = { next: '[data-act=next]', show: '[data-act=show]', start: drawing() ? '#pic' : '.choice:not(:disabled), [data-num]' }[focus];
  if (at) document.querySelector(at)?.focus({ preventScroll: true });
}

function setUpWork() {
  $('work').addEventListener('click', (e) => {
    const choice = e.target.closest('[data-answer]');
    if (choice) return answer(choice.dataset.answer);
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'check') answer();
    if (act === 'show') show();
    if (act === 'next') load('', 'start');
    if (act === 'hint') {
      state.s.hints++;
      state.s.confirm = false;
      render();
    }
  });
  $('work').addEventListener('keydown', (e) => {
    if (e.target.dataset.num && e.key === 'Enter') {
      e.preventDefault();
      answer();
    }
  });
  $('work').addEventListener('input', (e) => {
    if (!e.target.dataset.num) return;
    const s = state.s;
    s.texts[e.target.dataset.num] = e.target.value;
    const v = document.querySelector('.number-row .value');
    if (v) v.textContent = preview(s.texts);
    const fb = document.querySelector('.feedback');
    if (fb) fb.innerHTML = '';
    s.message = null;
  });
}

function init() {
  setUpEmbed();
  setUpPicture();
  setUpWork();
  $('modes').addEventListener('click', (e) => {
    const mode = e.target.closest('[data-mode]')?.dataset.mode;
    if (!mode || mode === state.mode) return;
    setMode(mode);
    load();
  });
  $('next-btn').addEventListener('click', () => load('', 'start'));
  $('ref-toggle').addEventListener('click', () => {
    state.refOpen = !state.refOpen;
    render();
  });
  $('reference').innerHTML = math($('reference').innerHTML);
  window.addEventListener('hashchange', () => {
    if (location.hash.slice(1) !== makeCode(state.p) && CODE_RE.test(location.hash)) load(location.hash);
  });
  let drawnBig = null;
  new ResizeObserver(() => {
    if (state.p && big() !== drawnBig) {
      drawnBig = big();
      drawPicture();
    }
  }).observe($('pic'));
  state.mode = modes[0] ?? null;
  load(location.hash);
}

init();
