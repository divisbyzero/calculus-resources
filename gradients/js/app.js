// The page: the topics, the map, and the question being worked on. A problem has one part, or several
// on the same map (an exam-style set), done in order.
import { TOPICS, MAP_KINDS, ARROW, generate } from './problems.js';
import { checkArrow, checkSteeper, checkSign, checkPoint } from './check.js';
import { baseMap, mark, solutionMarks, answers, arrow, starAt, boxAt } from './draw.js';
import { W, H } from './field.js';
import { EMBED, groupKinds, nextKind, setUpEmbed } from './embed.js';

const $ = (id) => document.getElementById(id);
const katex = globalThis.katex;
const tex = (s, displayMode = false) => katex.renderToString(s, { throwOnError: false, displayMode });
// (the span keeps "x-axis" on one line, and punctuation goes into the math, so that it stays there too)
const math = (html) => html.replace(/\$[xy]\$-axis/g, '<span class="nowrap">$&</span>').replace(/\$([^$]+)\$([.,;?]?)/g, (_, t, end) => tex(t + end));

const TITLES = {
  gradient: 'Gradient vectors', steeper: 'Comparing rates of change', partial: 'Partial derivatives', directional: 'Directional derivatives', zero: 'Directions of zero change',
  critical: 'Maxima, minima and saddle points', set: 'Exam-style set', mixed: 'Mixed practice',
};
const GROUP = { gradient: 'The gradient', steeper: 'The gradient', partial: 'Rates of change', directional: 'Rates of change', zero: 'Rates of change', critical: 'Critical points', set: 'Putting it all together' };

const state = { topic: 'gradient', kind: 'temp', seed: 0, p: null, parts: [], now: 0, view: null, refOpen: false };
const params = new URLSearchParams(location.search);

// ---------- the kind of map (remembered in the browser) ----------

const STORE = 'gradients:map';
function savedMap() {
  const asked = params.get('map');
  if (MAP_KINDS.includes(asked)) return asked;
  if (EMBED) return 'any';
  try {
    const s = localStorage.getItem(STORE);
    return MAP_KINDS.includes(s) ? s : 'any';
  } catch (e) {
    return 'any';
  }
}
const chosenMap = () => document.querySelector('input[name=map]:checked').value;
const setMap = (v) => (document.querySelector(`input[name=map][value=${v}]`).checked = true);

// ---------- problem codes: topic-kind-seed, such as gradient-temp-4821 ----------

const CODE_RE = new RegExp(`^#?(${TOPICS.join('|')})(?:-(${MAP_KINDS.join('|')}))?(?:-(\\d{1,9}))?$`);
const isTopic = (t) => TOPICS.includes(t);
const makeCode = (topic, kind, seed) => `${topic}-${kind}-${seed}`;
function newCode(topic, kind = null) {
  const k = kind || (chosenMap() === 'any' ? MAP_KINDS[Math.floor(Math.random() * 2)] : chosenMap());
  let seed;
  do seed = 1000 + Math.floor(Math.random() * 9000);
  while (seed === state.seed);
  return makeCode(topic, k, seed);
}

function load(code) {
  const m = CODE_RE.exec((code || '').trim());
  if (!m || !m[2] || !m[3]) return load(newCode(m ? m[1] : 'gradient', m?.[2]));
  const [, topic, kind, seed] = m;
  Object.assign(state, { topic, kind, seed: +seed, now: 0, refOpen: false });
  state.p = generate(topic, kind, +seed);
  state.parts = state.p.parts.map(() => ({ status: 'open', tries: [], hints: 0, confirm: false, message: null, angle: null, at: null, hit: null }));
  state.view = null;
  const full = makeCode(topic, kind, +seed);
  if (location.hash.slice(1) !== full) history.replaceState(null, '', `#${full}`);
  $('problem-code').textContent = full;
  $('problem-code').href = `#${full}`;
  $('options-note').textContent = '';
  document.querySelectorAll('.mode-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === topic));
  render();
}

// ---------- the map ----------

const big = () => $('map').clientWidth > 0 && $('map').clientWidth < 520;
let drawnBig = null;
let drawnFor = null;

const open = () => state.parts[state.now]?.status === 'open';
const current = () => state.p.parts[state.now];
// The part whose answer is shown: the one just done, or one picked from the list.
const shownPart = () => (state.view !== null ? state.view : open() ? null : state.now);

function drawMap() {
  const { p } = state;
  const b = big();
  if (drawnFor !== p || drawnBig !== b) {
    $('map-base').innerHTML = baseMap(p, b);
    [drawnFor, drawnBig] = [p, b];
  }
  const i = shownPart();
  const s = state.parts[state.now];
  const part = current();
  const picking = i === null && open() && part.type === 'steeper';
  // In a set, the vectors appear with the questions about them, and the points stay put.
  const about = i === null ? part : p.parts[i];
  let out = '';
  if (i !== null) out += solutionMarks(p, about, b, state.parts[i].hit);
  if (i === null && part.type === 'arrow' && s.angle !== null) {
    const l = ARROW;
    out += arrow(part.at.x, part.at.y, l * Math.cos(s.angle), l * Math.sin(s.angle), 'mine', b ? 5 : 4, b);
  }
  for (const m of p.marks) {
    const vectors = (m.vectors || []).filter(([name]) => about.type === 'sign' && about.at.id === m.id && about.vec === name);
    out += mark({ ...m, vectors }, b, { button: picking && part.marks.includes(m.id) });
  }
  if (i === null && part.type === 'point' && s.at) out += (part.want === 'saddle' ? boxAt : starAt)(s.at.x, s.at.y, b, 'mine');
  $('map-top').innerHTML = out;
  const svg = $('map');
  const tool = i === null && open() ? part.type : 'none';
  svg.dataset.tool = tool;
  if (tool === 'arrow' || tool === 'point') {
    svg.setAttribute('tabindex', '0');
    svg.setAttribute('aria-label', tool === 'arrow' ? `Contour map. Use the left and right arrow keys to turn the vector at ${part.at.id}.` : 'Contour map. Use the arrow keys to move the marker.');
  } else {
    svg.removeAttribute('tabindex');
    svg.setAttribute('aria-label', 'Contour map');
  }
}

function position(e) {
  const box = $('map').getBoundingClientRect();
  return { x: Math.min(W, Math.max(0, ((e.clientX - box.left) * W) / box.width)), y: Math.min(H, Math.max(0, ((e.clientY - box.top) * H) / box.height)) };
}

function aim(pos) {
  const { at } = current();
  const s = state.parts[state.now];
  if (Math.hypot(pos.x - at.x, pos.y - at.y) < 8) return;
  s.angle = Math.atan2(pos.y - at.y, pos.x - at.x);
  touched(s);
}
function touched(s) {
  s.message = null;
  drawMap();
  const check = document.querySelector('[data-act=check]');
  if (check) check.disabled = false;
  const fb = document.querySelector('.feedback');
  if (fb) fb.innerHTML = '';
}

function setUpMap() {
  const svg = $('map');
  let dragging = false;
  svg.addEventListener('pointerdown', (e) => {
    const tool = svg.dataset.tool;
    if (e.button || (tool !== 'arrow' && tool !== 'point')) return;
    e.preventDefault();
    svg.focus({ preventScroll: true });
    dragging = true;
    svg.setPointerCapture(e.pointerId);
    if (tool === 'arrow') aim(position(e));
    else place(position(e));
  });
  svg.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    if (svg.dataset.tool === 'arrow') aim(position(e));
    else if (svg.dataset.tool === 'point') place(position(e));
  });
  for (const t of ['pointerup', 'pointercancel']) svg.addEventListener(t, () => (dragging = false));
  svg.addEventListener('click', (e) => {
    const b = e.target.closest('.pick');
    if (b) answer(b.dataset.id);
  });
  svg.addEventListener('keydown', (e) => {
    const b = e.target.closest('.pick');
    if (b && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return answer(b.dataset.id);
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const s = state.parts[state.now];
    const tool = svg.dataset.tool;
    if (e.key === 'Enter' && (tool === 'arrow' || tool === 'point')) {
      e.preventDefault(); // (or the same key press would go on to the button that gets the focus next)
      return answer();
    }
    if (!way) return;
    if (tool === 'arrow') {
      e.preventDefault();
      s.angle = s.angle === null ? 0 : s.angle + ((way[0] || way[1]) * Math.PI) / 36;
      touched(s);
    } else if (tool === 'point') {
      e.preventDefault();
      const l = e.shiftKey ? 3 : 12;
      place(s.at ? { x: Math.min(W, Math.max(0, s.at.x + l * way[0])), y: Math.min(H, Math.max(0, s.at.y + l * way[1])) } : { x: W / 2, y: H / 2 });
    }
  });
}
function place(pos) {
  const s = state.parts[state.now];
  s.at = pos;
  touched(s);
}

// ---------- answering ----------

function answer(value) {
  if (!open()) return;
  const { p } = state;
  const part = current();
  const s = state.parts[state.now];
  let res;
  if (part.type === 'arrow') res = s.angle === null ? null : checkArrow(part, s.angle, p.words);
  if (part.type === 'steeper') res = checkSteeper(part, value, p.words);
  if (part.type === 'sign') res = checkSign(part, value, p.words);
  if (part.type === 'point') res = s.at && checkPoint(part, p.F, p.map.crit, s.at, Math.max(26, (16 * W) / $('map').clientWidth), p.words);
  if (!res) return;
  s.message = { good: res.ok, html: res.html };
  s.confirm = false;
  if (res.ok) {
    s.status = 'done';
    s.hit = res.hit || null;
  } else if (value) s.tries.push(value);
  render(res.ok ? 'next' : value ? 'choice' : null);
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

function answerButtons(part, s) {
  const options = part.type === 'sign' ? SIGNS : [part.a, part.b].map((m) => [m.id, `At $${m.id}$`]);
  const done = s.status !== 'open';
  return `<div class="choices row${options.length}${done ? ' done' : ''}" role="group">${options
    .map(([v, label]) => {
      const cls = s.tries.includes(v) ? ' wrong' : done && v === part.answer ? (s.status === 'done' ? ' correct' : ' revealed') : '';
      return `<button class="choice${cls}" type="button" data-answer="${v}"${done || s.tries.includes(v) ? ' disabled' : ''}><span>${math(label)}</span></button>`;
    })
    .join('')}</div>`;
}

const LETTER = (i) => String.fromCharCode(97 + i);

// When there are several right answers, say so.
function others(p, part, s) {
  const n = part.type === 'point' ? answers(p, part, s.hit).length : 1;
  const what = { max: 'local maxima', min: 'local minima', saddle: 'saddle points' }[part.want];
  return n > 1 ? ` Any of the ${what} marked on the map is a right answer.` : '';
}

function questionHtml() {
  const { p, parts } = state;
  const i = state.view ?? state.now;
  const part = p.parts[i];
  const s = parts[i];
  const set = p.parts.length > 1;
  const done = s.status !== 'open';
  let out = `<p class="ask">${set ? `<b class="letter">(${LETTER(i)})</b> ` : ''}${math(part.ask)}</p>`;
  if (part.type === 'sign' || part.type === 'steeper') out += answerButtons(part, s);
  out += `<div class="hints">${part.hints.slice(0, s.hints).map((h) => `<div class="msg info small">${math(h)}</div>`).join('')}</div>`;
  const good = s.message && s.message.good;
  out += `<div class="feedback" aria-live="polite">${s.message && !good ? `<div class="msg bad">${math(s.message.html)}</div>` : ''}${done ? `<div class="msg ${s.status === 'done' ? 'good' : 'shown'}"><b>${s.status === 'done' ? 'Correct!' : 'Answer.'}</b> ${math(part.solution)}${others(p, part, s)}</div>` : ''}</div>`;
  if (!done) {
    const needsCheck = part.type === 'arrow' || part.type === 'point';
    const ready = part.type === 'arrow' ? s.angle !== null : s.at;
    out += `<div class="step-actions">${needsCheck ? `<button class="btn primary" type="button" data-act="check"${ready ? '' : ' disabled'}>Check</button>` : ''}<button class="btn" type="button" data-act="hint"${s.hints >= part.hints.length ? ' disabled' : ''}>${s.hints ? 'Another hint' : 'Hint'}</button><button class="btn last-resort${s.confirm ? ' confirming' : ''}" type="button" data-act="show">${s.confirm ? 'Really show it?' : 'Show answer'}</button></div>`;
  } else if (set && state.now === i && i + 1 < p.parts.length) out += `<div class="step-actions"><button class="btn primary" type="button" data-act="next">Next question</button></div>`;
  else if (set && state.view !== null && state.view !== state.now) out += `<div class="step-actions"><button class="btn" type="button" data-act="back">Back to question (${LETTER(state.now)})</button></div>`;
  return out;
}

function progressHtml() {
  const { p, parts } = state;
  if (p.parts.length < 2) return '';
  const done = parts.filter((s) => s.status === 'done').length;
  const over = parts.every((s) => s.status !== 'open');
  const at = state.view ?? state.now;
  return `<div class="progress-row" role="group" aria-label="Questions">${p.parts
    .map((q, i) => `<button type="button" class="dotbtn ${parts[i].status}${i === at ? ' here' : ''}" data-part="${i}"${i > state.now ? ' disabled' : ''} title="${q.title}" aria-label="Question ${LETTER(i)}: ${q.title}">${LETTER(i)}</button>`)
    .join('')}</div>${over ? `<p class="total">You answered ${done === parts.length ? `all ${done}` : `${done} of the ${parts.length}`} questions yourself. Click a letter to see that answer on the map again.</p>` : ''}`;
}

function render(focus = null) {
  const { p } = state;
  const from = p.from;
  $('problem-kind').innerHTML = state.topic === 'mixed' ? `Mixed practice<span class="sep">·</span>${TITLES[from]}` : `${GROUP[from]}<span class="sep">·</span>${TITLES[from]}`;
  $('prompt').innerHTML = math(p.intro);
  $('progress').innerHTML = progressHtml();
  $('work').innerHTML = questionHtml();
  $('reference').hidden = !state.refOpen;
  $('ref-toggle').setAttribute('aria-expanded', state.refOpen);
  $('ref-toggle').textContent = state.refOpen ? 'Hide the reference' : 'Show the reference';
  drawMap();
  const go = { next: '[data-act=next]', show: '[data-act=show]', choice: '.choice:not(:disabled)' }[focus];
  if (focus) (document.querySelector(`#work ${go}`) || $('next-btn')).focus({ preventScroll: true });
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
      render();
    }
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
  setMap(savedMap());
  if (groupKinds().length && !params.has('map')) document.querySelector('.picker .options').classList.add('embed-shown');
  setUpMap();
  setUpWork();
  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => load(newCode(b.dataset.mode))));
  $('next-btn').addEventListener('click', () => load(newCode(nextKind(state.topic, isTopic))));
  document.querySelectorAll('input[name=map]').forEach((i) =>
    i.addEventListener('change', () => {
      try {
        if (!EMBED) localStorage.setItem(STORE, chosenMap());
      } catch (e) {}
      $('options-note').textContent = 'New problems will use this setting.';
    }),
  );
  $('ref-toggle').addEventListener('click', () => {
    state.refOpen = !state.refOpen;
    render();
  });
  $('reference').innerHTML = math($('reference').innerHTML);
  window.addEventListener('hashchange', () => {
    if (location.hash.slice(1) !== makeCode(state.topic, state.kind, state.seed) && CODE_RE.test(location.hash)) load(location.hash);
  });
  new ResizeObserver(() => {
    if (state.p && big() !== drawnBig) drawMap();
  }).observe($('map'));
  load(location.hash || newCode(nextKind(groupKinds()[0] || 'gradient', isTopic)));
}

init();

