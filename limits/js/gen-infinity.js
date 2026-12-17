// Infinite limits (x → a, vertical asymptotes), limits at infinity (x → ±∞, horizontal
// asymptotes), and finding the asymptotes of a function.
import { Q } from './q.js';
import { fromRoots, ptex, pcode, deg, lead, linTex, trim } from './poly.js';
import { checkValue, checkList, combine, qv, iv, num, infOf, DNE, INF, NINF } from './check.js';
import { frac, limTex, toTex, row, weighted, valueStep, cx } from './common.js';

// (x)(x+2)(x+2) → x(x+2)^2
const prodTex = (rs) => {
  const counts = new Map();
  for (const t of rs) counts.set(t, (counts.get(t) || 0) + 1);
  const ks = [...counts.keys()].sort((a, b) => (a === 0 ? -1 : b === 0 ? 1 : 0));
  return ks.map((t) => {
    const n = counts.get(t);
    const base = t === 0 ? 'x' : `(${linTex(t)})`;
    return n === 1 ? base : `${base}^{${n}}`;
  }).join('');
};

const sgn = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);
const posneg = (s) => (s > 0 ? 'positive' : 'negative');
const PI2 = num(Math.PI / 2, '\\frac{\\pi}{2}', 'pi/2');
const NPI2 = num(-Math.PI / 2, '-\\frac{\\pi}{2}', '-pi/2');

// ± √k / c as a value
function rootOver(s, k, c) {
  const sign = s * sgn(c) < 0 ? '-' : '';
  const r = Math.sqrt(k);
  if (Number.isInteger(r)) return qv(Q(s * r, c));
  const C = Math.abs(c);
  return num((s * r) / c, C === 1 ? `${sign}\\sqrt{${k}}` : `${sign}\\frac{\\sqrt{${k}}}{${C}}`, C === 1 ? `${sign}sqrt(${k})` : `${sign}sqrt(${k})/${C}`);
}

// ---------- infinite limits ----------

// The sign of a quotient on one side of a, as words: the numerator goes to t ≠ 0 and the denominator to 0
// through values of sign sb.
function signWords(at, side, t, sb) {
  const s = sgn(t) * sb;
  return `As $x \\to ${toTex(at, side)},$ the numerator goes to $${t}$ and the denominator goes to $0$ through ${posneg(sb)} values. So the quotient is ${posneg(s)} and grows without bound: the limit is $${s > 0 ? '\\infty' : '-\\infty'}.$`;
}

function infiniteFamily(r) {
  const kind = weighted(r, [[28, 'simple'], [18, 'square'], [22, 'two'], [8, 'ln'], [16, 'trig'], [8, 'exp']]);
  const a = r.pick([-4, -3, -2, -1, 1, 2, 3, 4, 5]);
  const rollSide = () => weighted(r, [[38, '-'], [38, '+'], [24, '']]);
  if (kind === 'simple' || kind === 'square' || kind === 'two') {
    // top: a constant or x + p, not 0 at a
    let p;
    do p = r.int(-5, 5);
    while (a + p === 0);
    const constTop = r.next() < 0.35;
    const top = constTop ? r.pick([1, 2, 3, 5, -1, -2, -4]) : null;
    const topTex = constTop ? `${top}` : linTex(-p);
    const topCode = constTop ? `${top}` : `(x + (${p}))`;
    const t = constTop ? top : a + p;
    let b;
    do b = r.int(-5, 5);
    while (b === a);
    const side = kind === 'square' ? weighted(r, [[25, '-'], [25, '+'], [50, '']]) : rollSide();
    // the sign of the denominator on each side of a
    const bottomSign = { simple: (s) => s, square: () => 1, two: (s) => s * sgn(a - b) }[kind];
    const D = kind === 'simple' ? fromRoots([a]) : kind === 'square' ? fromRoots([a, a]) : fromRoots([a, b]);
    const botTex = kind === 'square' ? `(${linTex(a)})^2` : ptex(D);
    const botCode = kind === 'square' ? `(x - (${a}))^2` : pcode(D);
    const sideVal = (s) => infOf(sgn(t) * bottomSign(s));
    const value = side === '-' ? sideVal(-1) : side === '+' ? sideVal(1) : sideVal(-1) === sideVal(1) ? sideVal(1) : DNE;
    const factorNote = kind === 'two' ? ` Factor the denominator: $${botTex} = (${linTex(a)})(${linTex(b)}),$ and $${linTex(b)} \\to ${a - b}.$` : '';
    const sideW = (s) => signWords(a, s > 0 ? '+' : '-', t, bottomSign(s));
    let why;
    if (side) why = sideW(side === '-' ? -1 : 1);
    else if (value === DNE) why = `${sideW(-1)} ${sideW(1)} The two sides don’t agree, so the two-sided limit does not exist.`;
    else why = `On both sides of $x = ${a},$ the denominator is positive (it’s a square) and the numerator is near $${t},$ so the quotient is ${posneg(sgn(t))} and grows without bound: the limit is $${value.tex}.$`;
    return {
      tex: frac(topTex, botTex),
      code: `${topCode}/(${botCode})`,
      at: `${a}`,
      atNum: a,
      side,
      value,
      plug: `Plugging in $x = ${a}$ gives $\\frac{${t}}{0}{:}$ a nonzero number over $0.$`,
      sideHint: side
        ? `Find the sign of the denominator for $x$ a little ${side === '-' ? 'less' : 'more'} than $${a}$ (try $x = ${a + (side === '-' ? -0.1 : 0.1)}$).${factorNote}`
        : `Look at each side of $x = ${a}$ separately: find the sign of the denominator for $x$ a little less than $${a},$ and a little more.${factorNote}`,
      why,
    };
  }
  if (kind === 'ln') {
    const c = r.pick([0, 0, 1, 2, -1, 3]);
    return {
      tex: `\\ln(${linTex(c)})`.replace('\\ln(x)', '\\ln x'),
      code: `log(x - (${c}))`,
      at: `${c}`,
      atNum: c,
      side: '+',
      value: NINF,
      plug: `$${c === 0 ? 'x' : linTex(c)} \\to 0^+,$ and $\\ln u \\to -\\infty$ as $u \\to 0^+.$`,
      sideHint: 'Picture the graph of $y = \\ln u{:}$ it has a vertical asymptote at $u = 0,$ and goes down along it.',
      why: `As $x \\to ${c}^+,$ $${linTex(c)}$ goes to $0$ through positive values, and $\\ln u \\to -\\infty$ as $u \\to 0^+$ (the graph of $\\ln$ goes down along the $y$-axis).`,
    };
  }
  if (kind === 'trig') {
    const [tex, code, at, atNum, side, value, why] = r.pick([
      ['\\tan x', 'tan(x)', '\\frac{\\pi}{2}', Math.PI / 2, '-', INF, 'As $x \\to \\frac{\\pi}{2}^-,$ $\\sin x \\to 1$ and $\\cos x \\to 0$ through positive values, so $\\tan x = \\frac{\\sin x}{\\cos x} \\to \\infty.$'],
      ['\\tan x', 'tan(x)', '\\frac{\\pi}{2}', Math.PI / 2, '+', NINF, 'As $x \\to \\frac{\\pi}{2}^+,$ $\\sin x \\to 1$ and $\\cos x \\to 0$ through negative values, so $\\tan x = \\frac{\\sin x}{\\cos x} \\to -\\infty.$'],
      ['\\tan x', 'tan(x)', '-\\frac{\\pi}{2}', -Math.PI / 2, '+', NINF, 'As $x \\to -\\frac{\\pi}{2}^+,$ $\\sin x \\to -1$ and $\\cos x \\to 0$ through positive values, so $\\tan x = \\frac{\\sin x}{\\cos x} \\to -\\infty.$'],
      ['\\tan x', 'tan(x)', '\\frac{\\pi}{2}', Math.PI / 2, '', DNE, 'From the left $\\tan x \\to \\infty$ and from the right $\\tan x \\to -\\infty,$ so the two-sided limit does not exist.'],
      ['\\cot x', 'cos(x)/sin(x)', '0', 0, '+', INF, 'As $x \\to 0^+,$ $\\cos x \\to 1$ and $\\sin x \\to 0$ through positive values, so $\\cot x = \\frac{\\cos x}{\\sin x} \\to \\infty.$'],
      ['\\cot x', 'cos(x)/sin(x)', '0', 0, '-', NINF, 'As $x \\to 0^-,$ $\\cos x \\to 1$ and $\\sin x \\to 0$ through negative values, so $\\cot x = \\frac{\\cos x}{\\sin x} \\to -\\infty.$'],
      ['\\sec x', '1/cos(x)', '\\frac{\\pi}{2}', Math.PI / 2, '-', INF, 'As $x \\to \\frac{\\pi}{2}^-,$ $\\cos x \\to 0$ through positive values, so $\\sec x = \\frac{1}{\\cos x} \\to \\infty.$'],
      ['\\csc x', '1/sin(x)', '0', 0, '-', NINF, 'As $x \\to 0^-,$ $\\sin x \\to 0$ through negative values, so $\\csc x = \\frac{1}{\\sin x} \\to -\\infty.$'],
      ['\\csc x', '1/sin(x)', '\\pi', Math.PI, '-', INF, 'As $x \\to \\pi^-,$ $\\sin x \\to 0$ through positive values, so $\\csc x = \\frac{1}{\\sin x} \\to \\infty.$'],
    ]);
    return {
      tex, code, at, atNum, side, value, why,
      plug: `Write $${tex}$ in terms of $\\sin x$ and $\\cos x{:}$ at $x = ${at}$ its denominator is $0$ and its numerator isn’t.`,
      sideHint: `Find the signs of $\\sin x$ and $\\cos x$ for $x$ just ${side === '-' ? 'less than' : side === '+' ? 'more than' : 'on each side of'} $${at}$ (picture the unit circle, or the graphs).`,
    };
  }
  // e^{1/x}
  const side = r.pick(['-', '+']);
  return {
    tex: 'e^{1/x}',
    code: 'exp(1/x)',
    at: '0',
    atNum: 0,
    side,
    value: side === '+' ? INF : iv(0),
    plug: 'Look at the exponent first: $\\frac{1}{x}$ goes to $\\infty$ or $-\\infty,$ depending on the side.',
    sideHint: `As $x \\to 0^${side},$ $\\frac{1}{x} \\to ${side === '+' ? '\\infty' : '-\\infty'}.$ What does $e^u$ do as $u \\to ${side === '+' ? '\\infty' : '-\\infty'}?$`,
    why:
      side === '+'
        ? 'As $x \\to 0^+,$ $\\frac{1}{x} \\to \\infty,$ and $e^u \\to \\infty$ as $u \\to \\infty.$ So $e^{1/x} \\to \\infty.$'
        : 'As $x \\to 0^-,$ $\\frac{1}{x} \\to -\\infty,$ and $e^u \\to 0$ as $u \\to -\\infty.$ So $e^{1/x} \\to 0.$',
    zeroOk: true,
  };
}

export function genInfinite(r) {
  const I = infiniteFamily(r);
  const lim = limTex(I.at, I.side);
  const F = `${lim} ${I.tex}`;
  const opts = {
    wrongs: I.zeroOk ? [['inf', 'Check the side: $x \\to 0^-$ means $x$ is negative.']] : [[0, 'The denominator goes to $0,$ not the numerator. A number that isn’t $0$ divided by a number very close to $0$ is very large.']],
    signWhy: `Check the sign. ${I.side ? `For $x$ a little ${I.side === '-' ? 'less' : 'more'} than $${I.at},$ is the quotient positive or negative?` : 'Is the quotient positive or negative near $x = ' + I.at + '$?'}`,
    dneWhy: 'Look at each side separately: the limits from the left and from the right aren’t the same.',
    fallback: 'Not quite. Try a hint.',
  };
  return {
    prompt: `Find the limit. (Type <code>infinity</code> or <code>-infinity</code> for $\\infty$ or $-\\infty,$ and <code>DNE</code> if the limit does not exist, or use the buttons.)$$${F}$$`,
    ref: 'infinite',
    steps: [valueStep(F, I.value, opts, [`${I.plug} ${I.zeroOk ? '' : 'So the limit is $\\infty$ or $-\\infty$ (or, for a two-sided limit, may not exist): it depends on the sign.'}`, I.sideHint])],
    solution: `<p>${I.why}</p>`,
    numeric: { code: I.code, at: I.atNum, side: I.side, value: I.value },
  };
}

// ---------- limits at infinity ----------

function randPoly(r, n) {
  const c = Array.from({ length: n + 1 }, () => (r.next() < 0.35 ? 0 : r.int(-6, 6)));
  c[n] = r.pick([1, 2, 3, 4, 5, 6, -1, -2, -3, -4]);
  if (n > 0 && c.slice(0, n).every((x) => x === 0)) c[0] = r.pick([1, 2, 3, -1, -5]);
  return trim(c);
}

function atInfFamily(r) {
  const kind = weighted(r, [[40, 'rational'], [15, 'sqrt'], [9, 'conj'], [14, 'exp'], [8, 'arctan'], [14, 'osc']]);
  const dir = r.next() < 0.35 ? -1 : 1;
  const at = dir > 0 ? '\\infty' : '-\\infty';
  if (kind === 'rational') {
    const m = r.pick([1, 2, 2, 3]);
    const n = weighted(r, [[25, m - 1], [45, m], [30, m + 1]]);
    const N = randPoly(r, Math.max(0, n));
    const D = randPoly(r, m);
    const oN = r.next() < 0.3 ? 'up' : 'down';
    const oD = r.next() < 0.3 ? 'up' : 'down';
    const ln = lead(N);
    const ld = lead(D);
    const nn = deg(N);
    let value;
    if (nn < m) value = iv(0);
    else if (nn === m) value = qv(Q(ln, ld));
    else value = infOf(sgn(ln / ld) * dir ** (nn - m));
    const leadTex = (c, k) => (k === 0 ? `${c}` : `${c === 1 ? '' : c === -1 ? '-' : c}${k === 1 ? 'x' : `x^{${k}}`}`);
    const xm = m === 1 ? 'x' : `x^{${m}}`;
    const wrongs = [];
    if (nn === m && D[0] !== 0 && N[0] / D[0] !== ln / ld) wrongs.push([N[0] / D[0], `That’s the ratio of the constant terms (the value at $x = 0$). As $x \\to ${at},$ the highest powers take over.`]);
    if (nn < m) wrongs.push(['inf', 'The denominator has the higher power, so it grows faster than the numerator: the quotient goes to $0.$'], ['ninf', 'The denominator has the higher power, so it grows faster than the numerator: the quotient goes to $0.$'], [ln / ld, 'That would be right if the numerator and the denominator had the same degree. Here the denominator’s degree is higher.']);
    if (nn > m) wrongs.push([0, 'The numerator has the higher power, so it grows faster than the denominator: the quotient grows without bound.'], [ln / ld, 'That would be right if the numerator and the denominator had the same degree. Here the numerator’s degree is higher.']);
    wrongs.push(['dne', 'It has a limit. Compare the highest powers of $x$ on the numerator and the denominator.']);
    return {
      tex: frac(ptex(N, 'x', oN), ptex(D, 'x', oD)),
      code: `${pcode(N)}/${pcode(D)}`,
      at, dir, value, wrongs,
      signWhy: dir < 0 ? `Check the sign: for $x < 0,$ odd powers of $x$ are negative.` : 'Check the sign.',
      hint1: `Compare the highest powers of $x$ in the numerator and the denominator. (Or divide the numerator and the denominator by $${xm},$ the highest power of $x$ in the denominator.)`,
      hint2: `For large $|x|,$ the quotient behaves like its leading terms: $${frac(leadTex(ln, nn), leadTex(ld, m))}.$`,
      why: `Divide the numerator and the denominator by $${xm},$ the highest power in the denominator; every term with $x$ in its denominator goes to $0.$ In effect, only the leading terms matter:$$${limTex(at)} ${frac(ptex(N, 'x', oN), ptex(D, 'x', oD))} = ${limTex(at)} ${frac(leadTex(ln, nn), leadTex(ld, m))} = ${nn === m ? `${frac(ln, ld)} = ${value.tex}` : nn < m ? `${limTex(at)} ${frac(ln, leadTex(ld, m - nn))} = 0` : value.tex}$$`,
    };
  }
  if (kind === 'sqrt') {
    const k = r.pick([1, 4, 9, 16, 2, 3]);
    const b = r.pick([1, 2, 3, 5, -1, 7]);
    const c = r.pick([1, 2, 3, 5, -1, -2]);
    const d = r.int(-5, 5);
    const flip = r.next() < 0.35;
    const root = `\\sqrt{${k === 1 ? '' : k}x^2 ${b < 0 ? '-' : '+'} ${Math.abs(b)}}`;
    const rootCode = `sqrt(${k}*x^2 + (${b}))`;
    const lin = ptex([d, c]);
    const linCode = pcode([d, c]);
    const rk = Number.isInteger(Math.sqrt(k)) ? `${Math.sqrt(k)}` : `\\sqrt{${k}}`;
    // √(kx²) = √k |x|, and |x| = dir·x
    const value = flip ? (Number.isInteger(Math.sqrt(k)) ? qv(Q(dir * c, Math.sqrt(k))) : num((dir * c) / Math.sqrt(k), `${dir * c < 0 ? '-' : ''}\\frac{${Math.abs(c)}}{\\sqrt{${k}}}`, `${dir * c < 0 ? '-' : ''}${Math.abs(c)}/sqrt(${k})`)) : rootOver(dir, k, c);
    const absx = dir < 0 ? '-x' : 'x';
    // √k|x| with |x| written out: 2(-x), -x, \sqrt{3}(x)
    const kabs = rk === '1' ? absx : `${rk}(${absx})`;
    return {
      tex: flip ? frac(lin, root) : frac(root, lin),
      code: flip ? `${linCode}/${rootCode}` : `${rootCode}/${linCode}`,
      at, dir, value,
      wrongs: dir < 0 ? [[-value.v, 'Watch the sign: $\\sqrt{x^2} = |x|,$ and for $x < 0$ that’s $-x,$ not $x.$']] : [],
      signWhy: 'Check the sign.',
      hint1: `For large $|x|,$ $\\sqrt{${k === 1 ? '' : k}x^2 ${b < 0 ? '-' : '+'} ${Math.abs(b)}} \\approx \\sqrt{${k === 1 ? '' : k}x^2} = ${rk}|x|.$${dir < 0 ? ' And for $x < 0,$ $|x| = -x.$' : ''}`,
      hint2: `So the quotient behaves like $${flip ? frac(cx(c), kabs) : frac(kabs, cx(c))}.$`,
      why: `For large $|x|,$ $\\sqrt{${k === 1 ? '' : k}x^2 ${b < 0 ? '-' : '+'} ${Math.abs(b)}}$ behaves like $\\sqrt{${k === 1 ? '' : k}x^2} = ${rk === '1' ? '' : rk}|x|,$ and ${dir < 0 ? 'since $x < 0,$ $|x| = -x.$' : 'since $x > 0,$ $|x| = x.$'} So$$${limTex(at)} ${flip ? frac(lin, root) : frac(root, lin)} = ${flip ? frac(cx(c), kabs) : frac(kabs, cx(c))} = ${value.tex}$$<p>(More carefully: divide the numerator and the denominator by $${absx === 'x' ? 'x' : '-x'} = |x| = \\sqrt{x^2}$.)</p>`,
    };
  }
  if (kind === 'conj') {
    const a = r.pick([1, 2, 3, 4, 5, 6, -2, -4, -3]);
    const b = r.pick([0, 0, 1, 3, -2, 5]);
    const inner = ptex([b, a, 1]);
    const value = qv(Q(a, 2));
    return {
      tex: `\\sqrt{${inner}} - x`,
      code: `sqrt(${pcode([b, a, 1])}) - x`,
      at: '\\infty', dir: 1, value,
      wrongs: [[0, '$\\infty - \\infty$ isn’t $0{:}$ it’s indeterminate. Multiply and divide by the conjugate, $\\sqrt{' + inner + '} + x.$'], ['inf', '$\\infty - \\infty$ is indeterminate: the two parts nearly cancel. Multiply and divide by the conjugate.']],
      signWhy: 'Check the sign.',
      hint1: `It’s $\\infty - \\infty,$ which is indeterminate. Multiply and divide by the conjugate, $\\sqrt{${inner}} + x.$`,
      hint2: `$$\\sqrt{${inner}} - x = ${frac(`${inner} - x^2`, `\\sqrt{${inner}} + x`)} = ${frac(ptex([b, a]), `\\sqrt{${inner}} + x`)}$$ Now divide the numerator and the denominator by $x.$`,
      why: `Multiply and divide by the conjugate:$$\\sqrt{${inner}} - x = ${frac(ptex([b, a]), `\\sqrt{${inner}} + x`)} = ${frac(`${a}${b ? ` ${b < 0 ? '-' : '+'} ${frac(Math.abs(b), 'x')}` : ''}`, `\\sqrt{1 ${a < 0 ? '-' : '+'} ${frac(Math.abs(a), 'x')}${b ? ` ${b < 0 ? '-' : '+'} ${frac(Math.abs(b), 'x^2')}` : ''}} + 1`)}$$<p>(dividing the numerator and the denominator by $x$). As $x \\to \\infty,$ this goes to $${frac(a, '1 + 1')} = ${value.tex}.$</p>`,
    };
  }
  if (kind === 'exp') {
    const a = r.pick([1, 2, 3, 4, -2]);
    const b = r.pick([1, 2, 3, 5, -1, 6]);
    const c = r.pick([1, 2, 3]);
    const d = r.pick([1, 2, 4, 5]);
    const top = `${cx(a, 'e^x')} ${b < 0 ? '-' : '+'} ${Math.abs(b)}`;
    const bot = `${cx(c, 'e^x')} + ${d}`;
    const atInf = qv(Q(a, c));
    const atNegInf = qv(Q(b, d));
    const value = dir > 0 ? atInf : atNegInf;
    const other = dir > 0 ? atNegInf : atInf;
    return {
      tex: frac(top, bot),
      code: `(${a}*exp(x) + (${b}))/(${c}*exp(x) + ${d})`,
      at, dir, value,
      wrongs: [[other.v, dir > 0 ? 'That’s the limit as $x \\to -\\infty,$ where $e^x \\to 0.$ As $x \\to \\infty,$ $e^x$ grows without bound.' : 'That’s the limit as $x \\to \\infty.$ As $x \\to -\\infty,$ $e^x \\to 0.$']],
      signWhy: 'Check the sign.',
      hint1: dir > 0 ? 'As $x \\to \\infty,$ $e^x$ grows without bound. Divide the numerator and the denominator by $e^x.$' : 'As $x \\to -\\infty,$ $e^x \\to 0.$',
      hint2: dir > 0 ? `$$${frac(top, bot)} = ${frac(`${a} ${b < 0 ? '-' : '+'} ${Math.abs(b)}e^{-x}`, `${c} + ${d}e^{-x}`)},$$ and $e^{-x} \\to 0.$` : `So the numerator goes to $${b}$ and the denominator to $${d}.$`,
      why:
        dir > 0
          ? `Divide the numerator and the denominator by $e^x{:}$$$${frac(top, bot)} = ${frac(`${a} ${b < 0 ? '-' : '+'} ${Math.abs(b)}e^{-x}`, `${c} + ${d}e^{-x}`)} \\to ${frac(a, c)} = ${value.tex},$$<p>since $e^{-x} \\to 0$ as $x \\to \\infty.$</p>`
          : `As $x \\to -\\infty,$ $e^x \\to 0,$ so the numerator goes to $${b}$ and the denominator to $${d}{:}$ the limit is $${frac(b, d)} = ${value.tex}.$`,
    };
  }
  if (kind === 'arctan') {
    const sq = r.next() < 0.35;
    const value = sq ? PI2 : dir > 0 ? PI2 : NPI2;
    return {
      tex: sq ? '\\arctan(x^2)' : '\\arctan x',
      code: sq ? 'atan(x^2)' : 'atan(x)',
      at, dir, value,
      wrongs: [['inf', 'The graph of $y = \\arctan x$ levels off: it has horizontal asymptotes $y = -\\frac{\\pi}{2}$ and $y = \\frac{\\pi}{2}.$'], ['ninf', 'The graph of $y = \\arctan x$ levels off: it has horizontal asymptotes $y = -\\frac{\\pi}{2}$ and $y = \\frac{\\pi}{2}.$']],
      signWhy: 'Check the sign.',
      hint1: 'Picture the graph of $y = \\arctan x{:}$ it levels off at $y = \\frac{\\pi}{2}$ on the right and $y = -\\frac{\\pi}{2}$ on the left.',
      hint2: sq ? 'As $x \\to -\\infty,$ $x^2 \\to \\infty.$' : '$\\tan\\theta$ goes to $\\pm\\infty$ as $\\theta \\to \\pm\\frac{\\pi}{2}$, so $\\arctan x \\to \\pm\\frac{\\pi}{2}.$',
      why: sq ? `As $x \\to ${at},$ $x^2 \\to \\infty,$ and $\\arctan u \\to \\frac{\\pi}{2}$ as $u \\to \\infty.$` : `The graph of $y = \\arctan x$ has horizontal asymptotes $y = \\pm\\frac{\\pi}{2}{:}$ as $x \\to ${at},$ $\\arctan x \\to ${value.tex}.$`,
    };
  }
  // oscillating, and the squeeze theorem
  const [tex, code, value, wrongs, hint1, why] = r.pick([
    ['\\frac{\\sin x}{x}', 'sin(x)/x', iv(0), [[1, '$\\frac{\\sin x}{x} \\to 1$ as $x \\to 0,$ not as $x \\to \\infty.$'], ['dne', 'It does settle down: the numerator stays between $-1$ and $1$ while the denominator grows.']], 'The numerator stays between $-1$ and $1,$ and the denominator grows without bound.', '$-\\frac{1}{x} \\le \\frac{\\sin x}{x} \\le \\frac{1}{x}$ for $x > 0,$ and both sides go to $0,$ so by the squeeze theorem the limit is $0.$'],
    ['\\frac{\\cos x}{x^2}', 'cos(x)/x^2', iv(0), [[1, 'The numerator doesn’t settle down, but it stays between $-1$ and $1$ while the denominator grows.'], ['dne', 'It does settle down: the numerator stays between $-1$ and $1$ while the denominator grows.']], 'The numerator stays between $-1$ and $1,$ and the denominator grows without bound.', '$-\\frac{1}{x^2} \\le \\frac{\\cos x}{x^2} \\le \\frac{1}{x^2},$ and both sides go to $0,$ so by the squeeze theorem the limit is $0.$'],
    ['\\frac{2 + \\sin x}{x}', '(2 + sin(x))/x', iv(0), [[2, 'The numerator stays between $1$ and $3,$ but the denominator grows without bound.'], ['dne', 'It does settle down: the numerator stays between $1$ and $3$ while the denominator grows.']], 'The numerator stays between $1$ and $3,$ and the denominator grows without bound.', '$\\frac{1}{x} \\le \\frac{2 + \\sin x}{x} \\le \\frac{3}{x}$ for $x > 0,$ and both sides go to $0,$ so by the squeeze theorem the limit is $0.$'],
    ['\\cos x', 'cos(x)', DNE, [[1, '$\\cos x$ keeps oscillating between $-1$ and $1$: it never settles on one number.'], [0, '$\\cos x$ keeps oscillating between $-1$ and $1$: it never settles on one number.'], [-1, '$\\cos x$ keeps oscillating between $-1$ and $1$: it never settles on one number.']], 'Picture the graph of $y = \\cos x$ far to the right.', '$\\cos x$ keeps oscillating between $-1$ and $1$ as $x \\to \\infty,$ never settling on one number, so the limit does not exist.'],
    ['\\sin x', 'sin(x)', DNE, [[1, '$\\sin x$ keeps oscillating between $-1$ and $1$: it never settles on one number.'], [0, '$\\sin x$ keeps oscillating between $-1$ and $1$: it never settles on one number.']], 'Picture the graph of $y = \\sin x$ far to the right.', '$\\sin x$ keeps oscillating between $-1$ and $1$ as $x \\to \\infty,$ never settling on one number, so the limit does not exist.'],
  ]);
  return {
    tex, code, at: '\\infty', dir: 1, value, wrongs,
    dneWhy: 'Does it settle down to one number?',
    hint1,
    hint2: value.kind === 'dne' ? 'Does it settle down to one number, or keep oscillating?' : 'Use the squeeze theorem.',
    why: `<p>${why}</p>`,
  };
}

export function genAtInf(r) {
  const H = atInfFamily(r);
  const lim = limTex(H.at);
  const F = `${lim} ${H.tex}`;
  return {
    prompt: `Find the limit. (Type <code>infinity</code> or <code>-infinity</code> for $\\infty$ or $-\\infty,$ and <code>DNE</code> if the limit does not exist, or use the buttons.)$$${F}$$`,
    ref: 'atinf',
    steps: [valueStep(F, H.value, { wrongs: H.wrongs, signWhy: H.signWhy, dneWhy: H.dneWhy, fallback: 'Not quite. Try a hint.' }, [H.hint1, H.hint2])],
    solution: H.why.startsWith('<p>') ? H.why : `<p>${H.why}</p>`,
    numeric: { code: H.code, at: H.dir > 0 ? Infinity : -Infinity, side: '', value: H.value },
  };
}

// ---------- finding the asymptotes ----------

const listPlain = (xs) => (xs.length ? xs.map((x) => (typeof x === 'object' ? x.plain : `${x}`)).join(', ') : 'none');
const listTex = (v, xs) => (xs.length ? xs.map((x) => `${v} = ${typeof x === 'object' ? x.tex : x}`).join(', \\; ') : '\\text{none}');

function asymFamily(r) {
  const kind = weighted(r, [[55, 'rational'], [12, 'exp'], [13, 'sqrt'], [10, 'ln'], [10, 'hyper']]);
  if (kind === 'rational') {
    const m = r.pick([1, 2, 2, 2]);
    const roots = [];
    while (roots.length < m) {
      const v = r.int(-5, 5);
      if (!roots.includes(v)) roots.push(v);
    }
    const hole = m === 2 && r.next() < 0.45 ? roots[0] : null;
    const n = weighted(r, [[30, m - 1], [45, m], [25, m + 1]]);
    // the numerator: lead·(x − hole)·(other factors), with no other root in common with the denominator
    const k = r.pick([1, 2, 3, -1, -2, 4]);
    const topRoots = hole !== null ? [hole] : [];
    while (topRoots.length < n) {
      const v = r.int(-5, 5);
      if (!roots.includes(v) && !topRoots.includes(v)) topRoots.push(v);
    }
    let N = fromRoots(topRoots, k);
    if (n === 0) N = [k * r.pick([1, 2, 3])];
    const D = fromRoots(roots, r.pick([1, 1, 1, 2]));
    const va = roots.filter((x) => x !== hole).sort((a, b) => a - b);
    const nn = deg(N);
    const ha = nn < m ? [iv(0)] : nn === m ? [qv(Q(lead(N), lead(D)))] : [];
    const zeros = topRoots.filter((x) => x !== hole);
    return {
      tex: frac(ptex(N), ptex(D)),
      code: `${pcode(N)}/${pcode(D)}`,
      va, ha,
      vaWhy: (v) =>
        v === hole
          ? `At $x = ${hole}$ the factor $${linTex(hole)}$ cancels from the numerator and the denominator: the graph has a hole there, not a vertical asymptote.`
          : zeros.includes(v)
            ? `At $x = ${v}$ the numerator is $0$ (and the denominator isn’t), so $f(${v}) = 0{:}$ that’s an $x$-intercept, not an asymptote.`
            : null,
      haWhy: (v) => (nn < m ? 'The denominator has the higher degree, so $f(x) \\to 0$ as $x \\to \\pm\\infty.$' : nn > m ? 'The numerator has the higher degree, so $f(x)$ grows without bound as $x \\to \\pm\\infty{:}$ there is no horizontal asymptote.' : Math.abs(v) < 1e-12 ? 'The numerator and the denominator have the same degree, so $f(x)$ approaches the ratio of the leading coefficients.' : null),
      hints: [
        `Vertical asymptotes: factor the numerator and the denominator, and cancel any common factor. The vertical asymptotes are where what’s left of the denominator is $0.$ Horizontal asymptotes: compare the degrees of the numerator and the denominator.`,
        `$$f(x) = ${frac(nn === 0 ? `${N[0]}` : `${k === 1 ? '' : k === -1 ? '-' : k}${prodTex(topRoots)}`, `${lead(D) === 1 ? '' : lead(D)}${prodTex(roots)}`)}$$ The numerator has degree $${nn}$ and the denominator has degree $${m}.$`,
      ],
      why:
        `<p>Factor: $$f(x) = ${frac(nn === 0 ? `${N[0]}` : `${k === 1 ? '' : k === -1 ? '-' : k}${prodTex(topRoots)}`, `${lead(D) === 1 ? '' : lead(D)}${prodTex(roots)}`)}$$</p>` +
        (hole !== null ? `<p>The factor $${linTex(hole)}$ cancels, so at $x = ${hole}$ there is a hole, not an asymptote.</p>` : '') +
        `<p>${va.length ? `What’s left of the denominator is $0$ at $${va.map((v) => `x = ${v}`).join('$ and $')},$ and the numerator isn’t, so ${va.length > 1 ? 'those are the vertical asymptotes' : 'that’s the vertical asymptote'}.` : 'No vertical asymptotes.'}</p>` +
        `<p>${nn < m ? 'The denominator has the higher degree, so $f(x) \\to 0$ as $x \\to \\pm\\infty{:}$ the horizontal asymptote is $y = 0.$' : nn === m ? `The numerator and the denominator have the same degree, so $f(x)$ approaches the ratio of the leading coefficients, $${frac(lead(N), lead(D))} = ${ha[0].tex}{:}$ the horizontal asymptote is $y = ${ha[0].tex}.$` : 'The numerator has the higher degree, so $f(x)$ grows without bound as $x \\to \\pm\\infty{:}$ there is no horizontal asymptote.'}</p>`,
    };
  }
  if (kind === 'exp') {
    const a = r.pick([1, 2, 3, 4, -1]);
    const d = r.pick([1, 2, 4]);
    let b;
    do b = r.pick([1, 3, 2, -2, 5, 6]);
    while (b * 1 === a * d);
    const top = `${cx(a, 'e^x')} ${b < 0 ? '-' : '+'} ${Math.abs(b)}`;
    const bot = `e^x + ${d}`;
    const yInf = iv(a);
    const yNeg = qv(Q(b, d));
    return {
      tex: frac(top, bot),
      code: `(${a}*exp(x) + (${b}))/(exp(x) + ${d})`,
      va: [], ha: [yInf, yNeg],
      vaWhy: () => `The denominator, $e^x + ${d},$ is never $0,$ so there are no vertical asymptotes.`,
      haWhy: () => null,
      hints: ['The denominator is never $0.$ For the horizontal asymptotes, find the limits as $x \\to \\infty$ and as $x \\to -\\infty$ separately: they can be different.', `As $x \\to -\\infty,$ $e^x \\to 0.$ As $x \\to \\infty,$ divide the numerator and the denominator by $e^x.$`],
      why: `<p>The denominator, $e^x + ${d},$ is always positive, so there are no vertical asymptotes.</p><p>As $x \\to \\infty,$ dividing by $e^x$ gives $${frac(`${a} ${b < 0 ? '-' : '+'} ${Math.abs(b)}e^{-x}`, `1 + ${d}e^{-x}`)} \\to ${a}.$ As $x \\to -\\infty,$ $e^x \\to 0,$ so $f(x) \\to ${frac(b, d)} = ${yNeg.tex}.$ The horizontal asymptotes are $y = ${a}$ and $y = ${yNeg.tex}.$</p>`,
    };
  }
  if (kind === 'sqrt') {
    const k = r.pick([1, 4, 9]);
    const s = Math.sqrt(k);
    const c = r.pick([-3, -2, -1, 1, 2, 3, 4]);
    return {
      tex: frac(`\\sqrt{${k === 1 ? '' : k}x^2 + 1}`, linTex(c)),
      code: `sqrt(${k}*x^2 + 1)/(x - (${c}))`,
      va: [c], ha: [iv(s), iv(-s)],
      vaWhy: () => null,
      haWhy: () => null,
      noneHa: 'There are two horizontal asymptotes: find the limits as $x \\to \\infty$ and as $x \\to -\\infty$ separately.',
      missingHa: 'There’s another: the limits as $x \\to \\infty$ and as $x \\to -\\infty$ are different. (For $x < 0,$ $\\sqrt{x^2} = |x| = -x.$)',
      hints: [`The denominator is $0$ at $x = ${c},$ where the numerator isn’t. For the horizontal asymptotes, find the limits as $x \\to \\infty$ and as $x \\to -\\infty$ separately.`, `For large $|x|,$ $\\sqrt{${k === 1 ? '' : k}x^2 + 1} \\approx ${s === 1 ? '' : s}|x|,$ and $|x| = x$ for $x > 0$ but $-x$ for $x < 0.$`],
      why: `<p>The denominator is $0$ at $x = ${c}$ and the numerator isn’t, so $x = ${c}$ is a vertical asymptote.</p><p>For large $|x|,$ $f(x)$ behaves like $\\frac{${s === 1 ? '' : s}|x|}{x},$ which is $${s}$ for $x > 0$ and $${-s}$ for $x < 0.$ So the horizontal asymptotes are $y = ${s}$ (as $x \\to \\infty$) and $y = ${-s}$ (as $x \\to -\\infty$).</p>`,
    };
  }
  if (kind === 'ln') {
    const c = r.pick([0, 1, 2, -1, 3, -2]);
    return {
      tex: `\\ln(${linTex(c)})`.replace('\\ln(x)', '\\ln x'),
      code: `log(x - (${c}))`,
      va: [c], ha: [],
      vaWhy: () => null,
      haWhy: () => '$\\ln$ grows without bound (slowly) as $x \\to \\infty,$ and isn’t defined for very negative $x{:}$ there is no horizontal asymptote.',
      hints: [`Picture the graph of $y = \\ln u{:}$ it has a vertical asymptote at $u = 0$ and keeps growing as $u \\to \\infty.$`, `Here $u = ${linTex(c)},$ which is $0$ at $x = ${c}.$`],
      why: `<p>$\\ln u \\to -\\infty$ as $u \\to 0^+,$ so $x = ${c}$ is a vertical asymptote. $\\ln u$ grows without bound as $u \\to \\infty$ (and isn’t defined for $x < ${c}$), so there is no horizontal asymptote.</p>`,
    };
  }
  const c = r.pick([-3, -2, -1, 1, 2, 3, 4]);
  const k = r.pick([1, 2, 3, -1, -2, 5]);
  const h = r.pick([-3, -2, -1, 1, 2, 3, 0]);
  const tex = `${h ? `${h} ${k < 0 ? '-' : '+'} ` : k < 0 ? '-' : ''}${frac(Math.abs(k), linTex(c))}`;
  return {
    tex,
    code: `${h} + ${k}/(x - (${c}))`,
    va: [c], ha: [iv(h)],
    vaWhy: () => null,
    haWhy: (v) => (Math.abs(v - k) < 1e-12 ? `As $x \\to \\pm\\infty,$ $${frac(Math.abs(k), linTex(c))} \\to 0.$` : null),
    hints: [`$${frac(Math.abs(k), linTex(c))}$ blows up where its denominator is $0,$ and goes to $0$ as $x \\to \\pm\\infty.$`, `So $f(x) \\to ${h}$ as $x \\to \\pm\\infty.$`],
    why: `<p>The fraction’s denominator is $0$ at $x = ${c},$ so $x = ${c}$ is a vertical asymptote. As $x \\to \\pm\\infty,$ the fraction goes to $0,$ so $f(x) \\to ${h}{:}$ the horizontal asymptote is $y = ${h}.$</p>`,
  };
}

export function genAsymptotes(r) {
  const A = asymFamily(r);
  const haVals = A.ha.map((x) => x.v);
  const rows = [row('\\text{Vertical asymptotes: } x =', 'v'), row('\\text{Horizontal asymptotes: } y =', 'h')];
  return {
    prompt: `Find all the vertical and horizontal asymptotes of $$f(x) = ${A.tex}$$ Type the numbers separated by commas, or <code>none</code>.`,
    ref: 'asymptotes',
    steps: [
      {
        rows,
        check: (v) =>
          combine([
            { key: 'v', label: '\\text{Vertical}', res: checkList(v.v, A.va, { extraWhy: A.vaWhy, noneWhy: 'Where is the denominator $0$ (after canceling any common factor)?', fallback: 'Not quite. A vertical asymptote is where the denominator is $0$ (after canceling) and the numerator isn’t.' }) },
            { key: 'h', label: '\\text{Horizontal}', res: checkList(v.h, haVals, { extraWhy: A.haWhy, noneWhy: A.noneHa || 'As $x \\to \\pm\\infty,$ does $f(x)$ approach a number?', missingWhy: A.missingHa || 'There’s another: find the limits as $x \\to \\infty$ and $x \\to -\\infty$ separately.', fallback: 'Not quite. Find the limits of $f(x)$ as $x \\to \\infty$ and as $x \\to -\\infty.$' }) },
          ]),
        answer: { v: listPlain(A.va), h: listPlain(A.ha) },
        hints: A.hints,
      },
    ],
    solution: `${A.why}<p>Vertical: $${listTex('x', A.va)}.$ Horizontal: $${listTex('y', A.ha)}.$</p>`,
    asym: A,
  };
}

