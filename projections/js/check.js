// Checking answers: each check gives { ok, html }, the feedback as HTML with $…$ for math.
import { add, sub, scale, dot, len, dist, angle } from './vec.js';
import { V, PROJ, COMP, ORTH, mistakes } from './problems.js';

const yes = (html) => ({ ok: true, html });
const no = (html) => ({ ok: false, html });

// A vector the student drew from part.tail to tip (in the picture's units), for 'draw'.
export function checkDraw(part, tip) {
  const v = sub(tip, part.tail);
  if (len(v) < 0.15) return no('Drag from the starting point to draw a vector.');
  if (dist(tip, part.tip) <= part.tol) return yes(part.solution);
  return part.want === 'orth' ? wrongOrth(part, tip) : wrongProj(part, tip);
}

function wrongProj(part, tip) {
  const { onto, of, names: [n, m] } = part;
  const P = PROJ(n, m);
  const acute = dot(onto, of) > 0;
  const near = mistakes(onto, of).find((k) => dist(tip, k.tip) <= part.tol);
  const way = acute
    ? `The angle between $${V('a')}$ and $${V('b')}$ is acute, so $${P}$ points the same way as $${V(n)}.$`
    : `The angle between $${V('a')}$ and $${V('b')}$ is obtuse (more than $90^\\circ$), so $${P}$ points opposite to $${V(n)}.$`;
  if (near?.why === 'reversed') return no(`Your vector has the right length, but it points the wrong way. ${way}`);
  if (near?.why === 'swapped') return no(`That’s $${PROJ(m, n)},$ the projection of $${V(n)}$ onto $${V(m)}.$ $${P}$ is the projection of $${V(m)}$ <i>onto</i> $${V(n)}$, so it lies along the line through $${V(n)}.$`);
  if (near?.why === 'perpendicular') return no(`Your vector is perpendicular to $${V(n)}$: that’s the part of $${V(m)}$ that’s left over, $${ORTH(n, m)}.$ $${P}$ lies along the line through $${V(n)}.$`);
  if (near?.why === 'itself') return no(`That’s $${V(m)}$ itself. $${P}$ is its shadow on the line through $${V(n)}$: where does the perpendicular from the tip of $${V(m)}$ meet that line?`);
  if (near?.why === 'turned') return no(`Your vector lies along $${V(n)}$ and is as long as $${V(m)}.$ But $${P}$ is shorter: its tip is where the perpendicular from the tip of $${V(m)}$ meets the line through $${V(n)}$, not where a circle around $O$ would meet it.`);
  const v = sub(tip, part.tail);
  const t = angle(v, onto);
  if (t < 6 || t > 174) {
    if ((t < 90) !== acute) return no(`Your vector lies along the line through $${V(n)},$ but it points the wrong way. ${way}`);
    return no(`Your vector points the right way along $${V(n)},$ but it’s too ${len(v) > len(part.tip) ? 'long' : 'short'}. Its tip should be where the perpendicular from the tip of $${V(m)}$ meets the line through $${V(n)}.$`);
  }
  if (Math.abs(t - 90) < 8) return no(`Your vector is perpendicular to $${V(n)}.$ $${P}$ lies along the line through $${V(n)}.$`);
  return no(`$${P}$ lies along the line through $${V(n)},$ and your vector doesn’t. Drop a perpendicular from the tip of $${V(m)}$ to that line.`);
}

function wrongOrth(part, tip) {
  const { onto, tail, tip: want } = part;
  const O = ORTH('b', 'a');
  const v = sub(tip, tail);
  const w = sub(want, tail);
  if (dist(v, scale(w, -1)) <= part.tol) return no(`Your vector is perpendicular to $${V('b')},$ but it points the wrong way. $${PROJ('b', 'a')} + ${O} = ${V('a')},$ so $${O}$ goes from the tip of $${PROJ('b', 'a')}$ toward the tip of $${V('a')}.$`);
  if (dist(tip, add(tail, part.of)) <= part.tol) return no(`That’s $${V('a')}$ again, moved to start at the tip of $${PROJ('b', 'a')}.$ But $${O} = ${V('a')} - ${PROJ('b', 'a')}$: it ends at the tip of $${V('a')}.$`);
  if (dist(tip, [0, 0]) <= part.tol) return no(`That’s $-${PROJ('b', 'a')}.$ $${O} = ${V('a')} - ${PROJ('b', 'a')}$ ends at the tip of $${V('a')}.$`);
  const t = angle(v, onto);
  if (Math.abs(t - 90) < 6) return no(`Your vector is perpendicular to $${V('b')},$ as it should be, but it’s too ${len(v) > len(w) ? 'long' : 'short'}. Since $${PROJ('b', 'a')} + ${O} = ${V('a')},$ its tip is at the tip of $${V('a')}.$`);
  if (t < 6 || t > 174) return no(`Your vector lies along $${V('b')}.$ $${O}$ is the part of $${V('a')}$ that is perpendicular to $${V('b')}.$`);
  return no(`$${O}$ is perpendicular to $${V('b')},$ and $${PROJ('b', 'a')} + ${O} = ${V('a')}.$ Where does it have to end?`);
}

// A vector u that the student drew from O, for which comp_u a should be part.want.
// Right: an angle with a of at least 100° (negative), within 10° of 90° (zero), or at most 80° (positive).
export const ZERO_TOLERANCE = 10;
export function checkU(part, a, tip) {
  if (len(tip) < 0.4) return no('Drag farther from $O$ to draw a vector.');
  const t = angle(tip, a);
  const C = COMP('u', 'a');
  const sign = t < 90 ? 'positive' : 'negative';
  if (part.want === 'zero') {
    if (Math.abs(t - 90) <= ZERO_TOLERANCE) return yes(part.solution);
    return no(`The angle between your $${V('u')}$ and $${V('a')}$ is ${t < 90 ? 'acute' : 'obtuse'}, so $${C}$ is ${sign}. When is it zero?`);
  }
  const good = part.want === 'positive' ? t <= 90 - ZERO_TOLERANCE : t >= 90 + ZERO_TOLERANCE;
  if (good) return yes(part.solution);
  if (Math.abs(t - 90) < ZERO_TOLERANCE) return no(`Your $${V('u')}$ is almost perpendicular to $${V('a')},$ so $${C}$ is nearly zero. Make the angle between them clearly ${part.want === 'negative' ? 'obtuse' : 'acute'}.`);
  return no(`The angle between your $${V('u')}$ and $${V('a')}$ is ${t < 90 ? 'acute' : 'obtuse'}, so $${C}$ is ${sign}. You want it ${part.want}.`);
}

export function checkSign(part, s) {
  if (s === part.answer) return yes(part.solution);
  const name = part.vec;
  const angleWord = { positive: 'acute', negative: 'obtuse', zero: 'a right angle' }[s];
  return no(`It would be ${s} if the angle between $${V('a')}$ and $${V(name)}$ were ${angleWord}. Look again at that angle${part.answer === 'zero' || s === 'zero' ? ', and compare it with a right angle' : ''}.`);
}

export function checkPick(part, name) {
  if (name === part.answer) return yes(part.solution);
  const c = part.cands.find((k) => k.name === name);
  const P = PROJ('b', 'a');
  if (c.why === 'swapped') return no(`$${V(name)}$ lies along $${V('a')}$: it’s $${PROJ('a', 'b')}.$ $${P}$ lies along $${V('b')}.$`);
  if (c.why === 'reversed') return no(`$${V(name)}$ lies along the line through $${V('b')},$ but it points the wrong way. The angle between $${V('a')}$ and $${V('b')}$ is ${part.acute ? 'acute' : 'obtuse'}, so $${P}$ points ${part.acute ? 'the same way as' : 'opposite to'} $${V('b')}.$`);
  return no(`$${V(name)}$ is perpendicular to $${V('b')}$: it’s $${ORTH('b', 'a')}$, moved to start at $O.$ $${P}$ lies along $${V('b')}.$`);
}

export function checkChange(part, f) {
  if (f === part.answer) return yes(part.solution);
  if (part.which === 'b' && f !== '1' && part.target === 'proj') return no(`Draw the line through the new vector. Is it a different line? Where does the perpendicular from the tip of $${V('a')}$ meet it?`);
  if (part.which === 'b' && part.target === 'comp') return no(`$${COMP('b', 'a')} = \\dfrac{${V('a')} \\cdot ${V('b')}}{|${V('b')}|}$: multiplying $${V('b')}$ by a number changes the top and the bottom. ${Math.abs(+f) === 2 ? 'Do the 2’s cancel?' : 'What happens to the sign?'}`);
  return no(`Multiplying $${V('a')}$ by $${part.k}$ moves its tip, and the foot of the perpendicular from it moves the same way. What happens to the projection?`);
}

// A number typed in for comp, or null if it isn't one.
export function checkNumber(part, x) {
  if (x === null) return no('Type a number, such as <code>2.24</code> or <code>5/sqrt(5)</code>.');
  const close = (y) => Math.abs(x - y) <= 0.006 + 1e-9;
  if (close(part.value)) return yes(part.solution);
  const { onto: n, of: m, wrong } = part;
  if (close(wrong.dot)) return no(`That’s $${V('a')} \\cdot ${V('b')}.$ Divide by the length of the vector you project onto, $|${V(n)}|.$`);
  if (close(wrong.over2)) return no(`That’s $\\dfrac{${V(m)} \\cdot ${V(n)}}{|${V(n)}|^2},$ the number that multiplies $${V(n)}$ in $${PROJ(n, m)}.$ The component divides by $|${V(n)}|$ just once.`);
  if (close(wrong.other)) return no(`That’s $${COMP(m, n)}$: you divided by $|${V(m)}|.$ For $${COMP(n, m)},$ divide by the length of the vector you project onto, $|${V(n)}|.$`);
  if (close(wrong.sign)) return no(`That has the wrong sign. The component is ${part.value < 0 ? 'negative here, since the angle between the vectors is obtuse' : 'positive here, since the angle between the vectors is acute'}.`);
  if (close(wrong.length)) return no(`That’s $|${V(m)}|.$ The component is $|${V(m)}|\\cos\\theta,$ which is shorter.`);
  return no(`Not quite. $${COMP(n, m)} = \\dfrac{${V(m)} \\cdot ${V(n)}}{|${V(n)}|}.$`);
}

export function checkLonger(part, choice) {
  if (choice === part.answer) return yes(part.solution);
  return no(`Both projections use the same angle $\\theta$: $|${PROJ('b', 'a')}| = |${V('a')}|\\,|\\cos\\theta|$ and $|${PROJ('a', 'b')}| = |${V('b')}|\\,|\\cos\\theta|.$ Which of $${V('a')}$ and $${V('b')}$ is longer?`);
}
