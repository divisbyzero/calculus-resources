// Drawing the picture as SVG: 640 × 440, with O in the middle and 40 to a unit (y up in the units, down on
// the screen). On a phone (big) the lines, the marks and the type are drawn larger, since the whole picture
// is smaller.
import { X, Y } from './problems.js';
import { add, sub, scale, len, unit, perp, proj, orth } from './vec.js';

export const [W, H, U] = [640, 440, 40];
const f1 = (v) => v.toFixed(1);
export const px = (v) => [W / 2 + U * v[0], H / 2 - U * v[1]];
export const units = ([x, y]) => [(x - W / 2) / U, (H / 2 - y) / U];

// The colors of the vectors (see style.css for the rest)
export const INK = { a: '#7c3aed', b: '#0f766e', extra: '#b45309', gray: '#64748b', mine: '#2563eb', answer: '#be185d' };

// ---------- pieces ----------

// An arrow from p to q (in units): a shaft and a head, sized by the width, so that arrows of any length look alike.
export function arrow(p, q, color, w, { dash = false, cls = '' } = {}) {
  const [x, y] = px(p);
  const [X2, Y2] = px(q);
  const l = Math.hypot(X2 - x, Y2 - y);
  if (l < 1) return '';
  const [ux, uy] = [(X2 - x) / l, (Y2 - y) / l];
  const h = Math.min(l * 0.55, 4.4 * w);
  const [bx, by] = [X2 - h * ux, Y2 - h * uy];
  return `<g class="vec${cls ? ` ${cls}` : ''}" color="${color}"><path d="M${f1(x)} ${f1(y)}L${f1(bx + ux)} ${f1(by + uy)}" stroke-width="${w}"${dash ? ' stroke-dasharray="7 6"' : ''}/><path class="head" d="M${f1(X2)} ${f1(Y2)}L${f1(bx - uy * h * 0.45)} ${f1(by + ux * h * 0.45)}L${f1(bx + uy * h * 0.45)} ${f1(by - ux * h * 0.45)}Z"/></g>`;
}

// A vector's name near its tip, as a bold letter with an arrow over it, and maybe a number before it (2b, −b).
// It goes past the tip, a little to one side, so that it stays clear of the arrowhead.
function name(tail, tip, letter, color, big, prefix = '') {
  const d = sub(tip, tail);
  const l = len(d) || 1;
  const off = big ? 0.62 : 0.48;
  const at = add(tip, add(scale(d, off / l), scale(perp(d), (0.18 * (big ? 1.2 : 1)) / l)));
  return label(at, letter, color, big, prefix);
}
function label(at, letter, color, big, prefix = '') {
  const fs = big ? 27 : 20;
  const [x, y] = px(at);
  const pw = prefix ? fs * 0.55 * prefix.length : 0; // (the width of the number before the letter, roughly)
  const lx = x + pw / 2; // the middle of the letter
  return `<g class="vname" fill="${color}"><text x="${f1(x)}" y="${f1(y + fs * 0.34)}" font-size="${fs}">${prefix}${letter}</text><path class="over" stroke="${color}" d="M${f1(lx - fs * 0.28)} ${f1(y - fs * 0.46)}h${f1(fs * 0.54)}m${f1(-fs * 0.15)} ${f1(-fs * 0.11)}l${f1(fs * 0.17)} ${f1(fs * 0.11)}l${f1(-fs * 0.17)} ${f1(fs * 0.11)}"/></g>`;
}

// A dashed line through O in the direction d, across the whole picture
function lineThrough(at, d, cls = 'guide') {
  const e = scale(unit(d), 30);
  const [p, q] = [px(sub(at, e)), px(add(at, e))];
  return `<path class="${cls}" d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}"/>`;
}
const segment = (p, q, cls) => {
  const [a, b] = [px(p), px(q)];
  return `<path class="${cls}" d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}"/>`;
};
// The square that marks the right angle at foot, between the directions d1 and d2
function rightAngle(foot, d1, d2, big, size = big ? 0.32 : 0.26) {
  const s = size;
  const [p, q, r] = [add(foot, scale(unit(d1), s)), add(add(foot, scale(unit(d1), s)), scale(unit(d2), s)), add(foot, scale(unit(d2), s))].map(px);
  return `<path class="square" d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}L${f1(r[0])} ${f1(r[1])}"/>`;
}
// The projection of of onto the line through onto: the dashed line, the perpendicular from the tip, the square,
// and the projection itself, from start: [what goes under a and b, what goes over them].
function shadow(onto, of, color, big, start = [0, 0]) {
  const p = proj(onto, of);
  let under = lineThrough(start, onto) + segment(add(start, of), add(start, p), 'drop');
  if (len(orth(onto, of)) > 0.3 && len(p) > 0.3) under += rightAngle(add(start, p), scale(p, -1), orth(onto, of), big);
  return [under, arrow(start, add(start, p), color, big ? 4.6 : 3.6, { cls: 'shown' })];
}
const both = (x, y) => [x[0] + y[0], x[1] + y[1]];

// ---------- the picture ----------

// The grid, the axes and their numbers (grid), or plain paper (eye); and the name of O.
export function background(p, big) {
  let out = `<rect class="paper" width="${W}" height="${H}"/>`;
  if (p.grid) {
    let lines = '';
    for (let x = -X; x <= X; x++) lines += `M${W / 2 + U * x} 0V${H}`;
    for (let y = Math.ceil(-Y); y <= Y; y++) lines += `M0 ${H / 2 - U * y}H${W}`;
    out += `<path class="grid" d="${lines}"/><path class="axis" d="M0 ${H / 2}H${W}M${W / 2} 0V${H}"/>`;
    const fs = big ? 17 : 12;
    let nums = '';
    for (let x = -X + 1; x < X; x++) if (x) nums += `<text x="${W / 2 + U * x}" y="${H / 2 + fs + 3}" font-size="${fs}">${x < 0 ? '−' : ''}${Math.abs(x)}</text>`;
    for (let y = Math.ceil(-Y) + 1; y < Y; y++) if (y) nums += `<text x="${W / 2 - 8}" y="${H / 2 - U * y + fs * 0.35}" font-size="${fs}" class="ynum">${y < 0 ? '−' : ''}${Math.abs(y)}</text>`;
    out += `<g class="ticks">${nums}</g>`;
  }
  const fs = big ? 24 : 18;
  out += `<text class="oname" x="${W / 2 - (big ? 14 : 11)}" y="${H / 2 + fs + 1}" font-size="${fs}">O</text>`;
  return out;
}
// The point O, where a and b start: it goes over the vectors.
const origin = (big) => `<circle class="origin" cx="${W / 2}" cy="${H / 2}" r="${big ? 6 : 4.8}"/>`;

const thick = (big) => (big ? 4.2 : 3.2);

// a and b (if it's given), with their names
function ab(p, big) {
  const o = [0, 0];
  return arrow(o, p.a, INK.a, thick(big)) + (p.b ? arrow(o, p.b, INK.b, thick(big)) : '') + name(o, p.a, 'a', INK.a, big) + (p.b ? name(o, p.b, 'b', INK.b, big) : '');
}

// What a question shows besides a and b: the replaced vector of 'change' (under a and b); and the candidates of
// 'pick' and 'which', which are what the question is about (over them).
function extras(part, p, big) {
  const o = [0, 0];
  // (a right angle is marked, as in any picture: the component is then 0)
  const right = part.type === 'sign' && part.answer === 'zero' ? p.b : part.type === 'which' ? part.cands.find((c) => c.sign === 'zero').tip : null;
  if (right) return `<g class="marked">${rightAngle(o, right, p.a, big, big ? 0.6 : 0.5)}</g>`;
  if (part.type === 'change') {
    const v = scale(part.which === 'a' ? p.a : p.b, part.k);
    const color = part.which === 'a' ? INK.a : INK.b;
    return arrow(o, v, color, thick(big) * 0.8, { dash: true }) + name(o, v, part.which, color, big, part.k === -1 ? '−' : part.k < 0 ? `−${-part.k}` : `${part.k}`);
  }
  return '';
}
function overExtras(part, big, done) {
  const o = [0, 0];
  if (part.cands) return part.cands.map((c) => (done && c.name === part.answer ? '' : arrow(o, c.tip, INK.gray, thick(big)) + name(o, c.tip, c.name, INK.gray, big))).join('');
  return '';
}

// The help that the second hint draws on the picture: the line through the vector projected onto.
function guide(part, step) {
  return part.type === 'draw' ? lineThrough([0, 0], part.steps[step].onto) : '';
}

// The answer to a part, drawn once it's done or shown: [under a and b, over them].
function solution(part, p, big) {
  const w = big ? 4.6 : 3.6;
  const o = [0, 0];
  const { a, b } = p;
  switch (part.type) {
    case 'draw':
    case 'vector': {
      // (the projection, and the orthogonal part from its tip)
      const [{ onto, of, vec: tail }, { vec }] = part.steps;
      return both(shadow(onto, of, INK.answer, big), ['', arrow(tail, add(tail, vec), INK.extra, w, { cls: 'shown' })]);
    }
    case 'pick': {
      const c = part.cands.find((k) => k.name === part.answer);
      return both([shadow(part.onto, part.of, INK.answer, big)[0], ''], ['', arrow(o, c.tip, INK.answer, w, { cls: 'shown' }) + name(o, c.tip, c.name, INK.answer, big)]);
    }
    case 'which': {
      // the dashed line perpendicular to a, and the side of it where comp_b a has the right sign
      const c = part.cands.find((k) => k.name === part.answer);
      const n = scale(unit(perp(a)), 30);
      const side = scale(unit(a), part.want === 'negative' ? -30 : 30);
      const pts = [n, scale(n, -1), add(scale(n, -1), side), add(n, side)].map(px);
      const half = part.want === 'zero' ? '' : `<path class="half" d="M${pts.map((q) => `${f1(q[0])} ${f1(q[1])}`).join('L')}Z"/>`;
      return [half + lineThrough(o, n), arrow(o, c.tip, INK.answer, w, { cls: 'shown' }) + name(o, c.tip, c.name, INK.answer, big)];
    }
    case 'change':
      return part.which === 'a' ? shadow(b, scale(a, part.k), INK.answer, big) : shadow(scale(b, part.k), a, INK.answer, big);
    case 'sign':
      if (part.answer === 'zero') return ['', '']; // (the right angle is already marked)
    // falls through
    case 'number':
      return part.onto === 'b' ? shadow(b, a, INK.answer, big) : shadow(a, b, INK.answer, big);
    case 'longer':
      return both(shadow(b, a, INK.answer, big), shadow(a, b, INK.extra, big));
    default:
      return ['', ''];
  }
}

// The whole picture for a part. hinted: the guide is shown; done: the answer is shown. mine: what the student has
// drawn, { tail, tip, hover, cursor } (each a point or null): the vector from tail to tip, with a ring at each end
// to drag it by; or, with only a tail, that point and a faint vector from it to hover, the pointer; and cursor, the
// place that the arrow keys move. step: which step of a 'draw' or 'vector' part is being done (at 1, the projection is shown).
export function picture(p, part, { big = false, mine = null, step = 0, hinted = false, done = false } = {}) {
  let out = background(p, big);
  const [under, over] = done ? solution(part, p, big) : [hinted ? guide(part, step) : '', step ? arrow([0, 0], part.steps[0].vec, INK.answer, big ? 4.6 : 3.6, { cls: 'shown' }) : ''];
  out += under + extras(part, p, big) + ab(p, big) + overExtras(part, big, done) + over;
  const { tail, tip, hover, cursor } = mine ?? {};
  if (tail && tip) {
    out += arrow(tail, tip, INK.mine, thick(big) + 0.6, { cls: 'mine' });
    for (const [x, y] of [px(tail), px(tip)]) out += `<circle class="handle" cx="${f1(x)}" cy="${f1(y)}" r="${big ? 13 : 9}"/>`;
  } else if (tail) {
    if (hover) out += arrow(tail, hover, INK.mine, thick(big), { cls: 'mine preview' });
    const [x, y] = px(tail);
    out += `<circle class="tail" cx="${f1(x)}" cy="${f1(y)}" r="${big ? 6 : 4.5}"/>`;
  }
  out += origin(big);
  if (cursor) {
    const [x, y] = px(cursor);
    const r = big ? 11 : 8;
    out += `<path class="cursor" d="M${f1(x - r)} ${f1(y)}H${f1(x + r)}M${f1(x)} ${f1(y - r)}V${f1(y + r)}"/>`;
  }
  return `${out}<rect class="frame" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}"/>`;
}
