// The page: one pair of vectors, and the questions about them, done in order.
import { KINDS, GROUPS, FACTORS, V, PROJ, X, Y, generate } from './problems.js';
import { checkDraw, checkU, checkSign, checkPick, checkChange, checkNumber, checkLonger } from './check.js';
import { picture, units, W, H } from './draw.js';
import { dist } from './vec.js';
import { parseNumber } from './parse.js';
import { setUpEmbed } from './embed.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const tex = (s, displayMode = false) => katex.renderToString(s, { throwOnError: false, displayMode });
// (punctuation goes into the math, so that it stays on the same line)
const math = (html) => html.replace(/\$\$([^$]+)\$\$/g, (_, t) => tex(t, true)).replace(/\$([^$]+)\$([.,;:?]?)/g, (_, t, end) => tex(t + end));

const state = { kind: 'grid', seed: 0, p: null, parts: [], now: 0, view: null, refOpen: false };
const params = new URLSearchParams(location.search);

// ---------- options in the address ----------

// types=grid or types=eye: only problems with coordinates, or only those without.
const types = (params.get('types') ?? '').split(',').filter((t) => KINDS.includes(t));
const kinds = types.length ? types : KINDS;
// questions=draw,sign,pick,change,number: only the questions in these groups (see GROUPS).
const groups = (params.get('questions') ?? '').split(',').filter((g) => g in GROUPS);
const only = groups.length ? groups.flatMap((g) => GROUPS[g]) : null;
const NAMES = { grid: 'On a grid', eye: 'By eye' };

// ---------- problem codes: kind-seed, such as grid-4821 ----------

const CODE_RE = new RegExp(`^#?(${KINDS.join('|')})(?:-(\\d{1,9}))?$`);
const makeCode = (kind, seed) => `${kind}-${seed}`;
function newCode(kind = null) {
  // (the other kind than now, if there is a choice)
  const others = kinds.filter((k) => !state.p || k !== state.kind);
  const pool = others.length ? others : kinds;
  const k = kind || pool[Math.floor(Math.random() * pool.length)];
  let seed;
  do seed = 1000 + Math.floor(Math.random() * 9000);
  while (seed === state.seed);
  return makeCode(k, seed);
}

function load(code) {
  const m = CODE_RE.exec((code || '').trim());
  if (!m || !m[2]) return load(newCode(m?.[1]));
  const [, kind, seed] = m;
  Object.assign(state, { kind, seed: +seed, now: 0, view: null, refOpen: false });
  state.p = generate(kind, +seed, only);
  state.parts = state.p.parts.map(() => ({ status: 'open', tries: [], hints: 0, confirm: false, message: null, tail: null, tip: null, hover: null, cursor: null, text: '' }));
  const full = makeCode(kind, +seed);
  if (location.hash.slice(1) !== full) history.replaceState(null, '', `#${full}`);
  $('problem-code').textContent = full;
  $('problem-code').href = `#${full}`;
  render();
}

// ---------- the picture ----------

const big = () => $('pic').clientWidth > 0 && $('pic').clientWidth < 520;
const open = () => state.parts[state.now]?.status === 'open';
const current = () => state.p.parts[state.now];
const drawing = (part) => part.type === 'draw' || part.type === 'drawU';
// The part shown: one picked from the list, or the one being answered.
const shown = () => state.view ?? state.now;

function drawPicture() {
  const { p } = state;
  const i = shown();
  const part = p.parts[i];
  const s = state.parts[i];
  const done = s.status !== 'open';
  // (once a part is done, its answer replaces the student's vector; but any u is right, so that one stays)
  const mine = !done ? s : part.type === 'drawU' ? { tail: s.tail, tip: s.tip } : null;
  const svg = $('pic');
  svg.innerHTML = picture(p, part, { big: big(), mine, hinted: s.hints >= 2, done });
  const tool = i === state.now && open() && drawing(part) ? 'draw' : 'none';
  svg.dataset.tool = tool;
  if (tool === 'draw') {
    svg.setAttribute('tabindex', '0');
    svg.setAttribute('aria-label', 'The vectors. To draw a vector, move the cursor with the arrow keys and press Space at its tail and then at its tip. Press Enter to check it.');
  } else {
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
// vector following the pointer in between). Pressing again starts a new vector.
const MOVED = 0.2; // (a press that moves less than this is a click)
function setUpPicture() {
  const svg = $('pic');
  let press = null; // { at, moved }
  const s = () => state.parts[state.now];
  svg.addEventListener('pointerdown', (e) => {
    if (e.button || svg.dataset.tool !== 'draw') return;
    e.preventDefault();
    svg.focus({ preventScroll: true });
    svg.setPointerCapture(e.pointerId);
    press = { at: position(e), moved: false, pending: !!(s().tail && !s().tip) };
    s().cursor = null;
  });
  svg.addEventListener('pointermove', (e) => {
    if (svg.dataset.tool !== 'draw') return;
    const at = position(e);
    const q = s();
    if (press) {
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
    }
  });
  const end = (e) => {
    if (!press) return;
    const q = s();
    const at = position(e);
    if (!press.moved) {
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
    const q = state.parts[state.now];
    if (!press && q?.hover) {
      q.hover = null;
      touched(q, false);
    }
  });
  // The keyboard: the arrow keys move a cursor (Shift: in small steps), Space puts the tail and then the tip
  // there, and Enter checks.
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
      else if (q.tail && !q.tip) q.tip = q.cursor;
      else [q.tail, q.tip] = [q.cursor, null];
      return touched(q);
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!way) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.05 : 0.25;
    const c = q.cursor ?? [-5, -3.5];
    q.cursor = [Math.min(X, Math.max(-X, c[0] + way[0] * step)), Math.min(Y, Math.max(-Y, c[1] + way[1] * step))];
    if (q.tail && !q.tip) q.hover = q.cursor;
    touched(q, false);
  });
}

// ---------- answering ----------

function answer(value) {
  if (!open()) return;
  const { p } = state;
  const part = current();
  const s = state.parts[state.now];
  let res = null;
  if (part.type === 'draw') res = s.tail && s.tip && checkDraw(part, s.tail, s.tip);
  if (part.type === 'drawU') res = s.tail && s.tip && checkU(part, p.a, s.tail, s.tip);
  if (part.type === 'sign') res = checkSign(part, value);
  if (part.type === 'pick') res = checkPick(part, value);
  if (part.type === 'change') res = checkChange(part, value);
  if (part.type === 'longer') res = checkLonger(part, value);
  if (part.type === 'number') {
    s.text = $('number-in')?.value ?? s.text;
    if (!s.text.trim()) return;
    res = checkNumber(part, parseNumber(s.text));
  }
  if (!res) return;
  s.message = { good: res.ok, html: res.html };
  s.confirm = false;
  if (res.ok) s.status = 'done';
  else if (value) s.tries.push(value);
  render(res.ok ? 'next' : value ? 'choice' : part.type === 'number' ? 'input' : null);
}

function show() {
  const s = state.parts[state.now];
  if (!s.confirm) {
    s.confirm = true;
    return render('show');
  }
  s.status = 'shown';
  s.message = null;
  render('next');
}

// ---------- the question ----------

const SIGNS = [['positive', 'Positive'], ['negative', 'Negative'], ['zero', 'Zero']];
const CHANGES = { 1: 'It stays the same', 2: 'It is multiplied by $2$', '-1': 'It is multiplied by $-1$', '-2': 'It is multiplied by $-2$' };
function options(part) {
  if (part.type === 'sign') return SIGNS;
  if (part.type === 'pick') return part.cands.map((c) => [c.name, `$${V(c.name)}$`]);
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
function numberBox(part, s) {
  const done = s.status !== 'open';
  return `<div class="number-row"><label for="number-in">${math(`$${part.what} =$`)}</label><input id="number-in" type="text" inputmode="text" autocomplete="off" spellcheck="false" value="${escape(s.text)}"${done ? ' disabled' : ''} aria-label="Your answer"><span class="value" aria-hidden="true">${preview(s.text)}</span></div>`;
}
// what an exact answer comes to, as it's typed (7/sqrt(5) ≈ 3.131)
function preview(text) {
  const x = parseNumber(text);
  return text && x !== null && !/^-?\d*\.?\d+$/.test(text.trim()) ? `≈ ${x.toFixed(3).replace('-', '−')}` : '';
}

const LETTER = (i) => String.fromCharCode(97 + i);

function questionHtml() {
  const { p, parts } = state;
  const i = shown();
  const part = p.parts[i];
  const s = parts[i];
  const done = s.status !== 'open';
  let out = `<p class="ask"><b class="letter">(${LETTER(i)})</b> ${math(part.ask)}</p>`;
  if (options(part)) out += answerButtons(part, s);
  if (part.type === 'number') out += numberBox(part, s);
  out += `<div class="hints">${part.hints.slice(0, s.hints).map((h, k) => `<div class="msg info small">${math(h)}${k === 1 && part.type === 'draw' ? ' <i>(The dashed line on the picture.)</i>' : ''}</div>`).join('')}</div>`;
  const good = s.message && s.message.good;
  out += `<div class="feedback" aria-live="polite">${s.message && !good ? `<div class="msg bad">${math(s.message.html)}</div>` : ''}${done ? `<div class="msg ${s.status === 'done' ? 'good' : 'shown'}"><b>${s.status === 'done' ? 'Correct!' : 'Answer.'}</b> ${math(part.solution)}</div>` : ''}</div>`;
  if (!done) {
    const needsCheck = drawing(part) || part.type === 'number';
    const ready = drawing(part) ? !!(s.tail && s.tip) : true;
    out += `<div class="step-actions">${needsCheck ? `<button class="btn primary" type="button" data-act="check"${ready ? '' : ' disabled'}>Check</button>` : ''}<button class="btn" type="button" data-act="hint"${s.hints >= part.hints.length ? ' disabled' : ''}>${s.hints ? 'Another hint' : 'Hint'}</button><button class="btn last-resort${s.confirm ? ' confirming' : ''}" type="button" data-act="show">${s.confirm ? 'Really show it?' : 'Show answer'}</button></div>`;
  } else if (state.now === i && i + 1 < p.parts.length) out += `<div class="step-actions"><button class="btn primary" type="button" data-act="next">Next question</button></div>`;
  else if (state.view !== null && state.view !== state.now) out += `<div class="step-actions"><button class="btn" type="button" data-act="back">Back to question (${LETTER(state.now)})</button></div>`;
  return out;
}

function progressHtml() {
  const { p, parts } = state;
  const done = parts.filter((s) => s.status === 'done').length;
  const over = parts.every((s) => s.status !== 'open');
  const at = shown();
  return `<div class="progress-row" role="group" aria-label="Questions">${p.parts
    .map((q, i) => `<button type="button" class="dotbtn ${parts[i].status}${i === at ? ' here' : ''}" data-part="${i}"${i > state.now ? ' disabled' : ''} title="${q.title}" aria-label="Question ${LETTER(i)}: ${q.title}">${LETTER(i)}</button>`)
    .join('')}</div>${over ? `<p class="total">You answered ${done === parts.length ? `all ${done}` : `${done} of the ${parts.length}`} questions yourself. Click a letter to see that answer again.</p>` : ''}`;
}

function render(focus = null) {
  const { p } = state;
  $('problem-kind').innerHTML = `${NAMES[state.kind]}<span class="sep">·</span>${p.parts.length} question${p.parts.length > 1 ? 's' : ''}`;
  $('prompt').innerHTML = math(p.intro);
  $('progress').innerHTML = progressHtml();
  $('work').innerHTML = questionHtml();
  $('reference').hidden = !state.refOpen;
  $('ref-toggle').setAttribute('aria-expanded', state.refOpen);
  $('ref-toggle').textContent = state.refOpen ? 'Hide the reference' : 'Show the reference';
  drawPicture();
  const go = { next: '[data-act=next]', show: '[data-act=show]', choice: '.choice:not(:disabled)', input: '#number-in' }[focus];
  const at = focus === 'choice' && current().type === 'number' ? '#number-in' : go;
  if (focus) (document.querySelector(`#work ${at}`) || $('next-btn')).focus({ preventScroll: true });
}

function setUpWork() {
  $('work').addEventListener('click', (e) => {
    const choice = e.target.closest('[data-answer]');
    if (choice) return answer(choice.dataset.answer);
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'check') answer();
    if (act === 'show') show();
    if (act === 'back') {
      state.view = null;
      render();
    }
    if (act === 'next') {
      state.now++;
      state.view = null;
      render('choice');
    }
    if (act === 'hint') {
      state.parts[state.now].hints++;
      state.parts[state.now].confirm = false;
      const box = $('number-in');
      if (box) state.parts[state.now].text = box.value;
      render();
    }
  });
  $('work').addEventListener('keydown', (e) => {
    if (e.target.id === 'number-in' && e.key === 'Enter') {
      e.preventDefault();
      answer();
    }
  });
  $('work').addEventListener('input', (e) => {
    if (e.target.id !== 'number-in') return;
    const s = state.parts[state.now];
    s.text = e.target.value;
    const v = document.querySelector('.number-row .value');
    if (v) v.textContent = preview(s.text);
    const fb = document.querySelector('.feedback');
    if (fb) fb.innerHTML = '';
    s.message = null;
  });
  $('progress').addEventListener('click', (e) => {
    const b = e.target.closest('[data-part]');
    if (!b) return;
    state.view = +b.dataset.part === state.now ? null : +b.dataset.part;
    render();
    document.querySelector(`[data-part="${b.dataset.part}"]`).focus({ preventScroll: true });
  });
}

function init() {
  setUpEmbed();
  setUpPicture();
  setUpWork();
  $('next-btn').addEventListener('click', () => load(newCode()));
  $('ref-toggle').addEventListener('click', () => {
    state.refOpen = !state.refOpen;
    render();
  });
  $('reference').innerHTML = math($('reference').innerHTML);
  window.addEventListener('hashchange', () => {
    if (location.hash.slice(1) !== makeCode(state.kind, state.seed) && CODE_RE.test(location.hash)) load(location.hash);
  });
  let drawnBig = null;
  new ResizeObserver(() => {
    if (state.p && big() !== drawnBig) {
      drawnBig = big();
      drawPicture();
    }
  }).observe($('pic'));
  load(location.hash);
}

init();
