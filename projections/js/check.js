// Checking answers: each check gives { ok, html }, the feedback as HTML with $…$ for math.
import { add, sub, scale, dot, len, dist, angle, comp, proj, orth } from './vec.js';
import { V, PROJ, COMP, ORTH, mistakes, orthMistakes } from './problems.js';

const yes = (html) => ({ ok: true, html });
const no = (html) => ({ ok: false, html });

// A vector that the student drew, from tail to tip (in the picture's units), for one step of
// 'draw'. It's right when it is within part.tol of the answer as a vector, and starts within part.tol of where it
// should (O for a projection, the tip of proj_b a for orth_b a).
export function checkDraw(part, tail, tip) {
  const v = sub(tip, tail);
  if (len(v) < 0.15) return no('Draw a vector: press where it starts and drag to its tip, or click its tail and then its tip.');
  const right = dist(v, part.vec) <= part.tol;
  const there = dist(tail, part.tail) <= part.tol;
  if (right && there) return yes(part.solution);
  if (right) {
    if (part.want === 'proj') return no(`Your vector has the right direction and length, but $${PROJ(...part.names)}$ starts at $O,$ where $${V('a')}$ and $${V('b')}$ start.`);
    const [P, O, of] = [PROJ(...part.names), ORTH(...part.names), V(part.names[1])];
    return no(`Your vector has the right direction and length. Draw it from the tip of $${P},$ so that $${P} + ${O} = ${of}.$`);
  }
  return part.want === 'orth' ? wrongOrth(part, v) : wrongProj(part, v);
}

function wrongProj(part, v) {
  const { onto, of, names: [n, m] } = part;
  const P = PROJ(n, m);
  const acute = dot(onto, of) > 0;
  const near = mistakes(onto, of).find((k) => dist(v, k.tip) <= part.tol);
  const way = acute
    ? `The angle between $${V('a')}$ and $${V('b')}$ is acute, so $${P}$ points the same way as $${V(n)}.$`
    : `The angle between $${V('a')}$ and $${V('b')}$ is obtuse (more than $90^\\circ$), so $${P}$ points opposite to $${V(n)}.$`;
  if (near?.why === 'reversed') return no(`Your vector has the right length, but it points the wrong way. ${way}`);
  if (near?.why === 'swapped') return no(`That’s $${PROJ(m, n)},$ which lies along $${V(m)}.$ $${P}$ lies along the line through $${V(n)}.$`);
  if (near?.why === 'perpendicular') return no(`Your vector is perpendicular to $${V(n)}$: that’s the part of $${V(m)}$ that’s left over, $${ORTH(n, m)}.$ $${P}$ lies along the line through $${V(n)}.$`);
  if (near?.why === 'itself') return no(`That’s $${V(m)}$ itself. $${P}$ lies along the line through $${V(n)}$: where does the perpendicular from the tip of $${V(m)}$ meet that line?`);
  if (near?.why === 'turned') return no(`Your vector lies along $${V(n)}$ and is as long as $${V(m)}.$ But $${P}$ is shorter: its tip is where the perpendicular from the tip of $${V(m)}$ meets the line through $${V(n)}$, not where a circle around $O$ would meet it.`);
  const t = angle(v, onto);
  if (t < 8 || t > 172) {
    if ((t < 90) !== acute) return no(`Your vector lies along the line through $${V(n)},$ but it points the wrong way. ${way}`);
    return no(`Your vector points the right way along $${V(n)},$ but it’s too ${len(v) > len(part.vec) ? 'long' : 'short'}. Its tip should be where the perpendicular from the tip of $${V(m)}$ meets the line through $${V(n)}.$`);
  }
  if (Math.abs(t - 90) < 8) return no(`Your vector is perpendicular to $${V(n)}.$ $${P}$ lies along the line through $${V(n)}.$`);
  return no(`$${P}$ lies along the line through $${V(n)},$ and your vector doesn’t. Drop a perpendicular from the tip of $${V(m)}$ to that line.`);
}

function wrongOrth(part, v) {
  const [n, m] = part.names;
  const [P, O] = [PROJ(n, m), ORTH(n, m)];
  const near = orthMistakes(part.onto, part.of).find((k) => dist(v, k.tip) <= part.tol);
  if (near?.why === 'reversed') return no(`Your vector is perpendicular to $${V(n)},$ but it points the wrong way. $${P} + ${O} = ${V(m)},$ so $${O}$ goes from the tip of $${P}$ toward the tip of $${V(m)}.$`);
  if (near?.why === 'again') return no(`That’s $${V(m)}$ again. But $${O} = ${V(m)} - ${P}$: it is the part of $${V(m)}$ that is perpendicular to $${V(n)}.$`);
  if (near?.why === 'back') return no(`That’s $-${P}.$ $${O} = ${V(m)} - ${P}$ is perpendicular to $${V(n)}.$`);
  const t = angle(v, part.onto);
  if (Math.abs(t - 90) < 8) return no(`Your vector is perpendicular to $${V(n)},$ as it should be, but it’s too ${len(v) > len(part.vec) ? 'long' : 'short'}. Since $${P} + ${O} = ${V(m)},$ drawn from the tip of $${P}$ it ends at the tip of $${V(m)}.$`);
  if (t < 8 || t > 172) return no(`Your vector lies along $${V(n)}.$ $${O}$ is the part of $${V(m)}$ that is perpendicular to $${V(n)}.$`);
  return no(`$${O}$ is perpendicular to $${V(n)},$ and $${P} + ${O} = ${V(m)}.$ Where does it start, and where does it end?`);
}

export function checkSign(part, s) {
  if (s === part.answer) return yes(part.solution);
  const angleWord = { positive: 'acute', negative: 'obtuse', zero: 'a right angle' }[s];
  return no(`It would be ${s} if the angle between $${V('a')}$ and $${V('b')}$ were ${angleWord}. Look again at that angle${s === 'zero' || part.answer === 'zero' ? ', and compare it with a right angle' : ''}.`);
}

export function checkWhich(part, name) {
  if (name === part.answer) return yes(part.solution);
  const c = part.cands.find((k) => k.name === name);
  const word = { positive: 'acute', negative: 'obtuse', zero: 'a right angle' }[c.sign];
  return no(`The angle between $${V('a')}$ and $${V(name)}$ is ${word}, so $${COMP(name, 'a')}$ is ${c.sign}. You want it ${part.want}.`);
}

export function checkPick(part, name) {
  if (name === part.answer) return yes(part.solution);
  const { why } = part.cands.find((k) => k.name === name);
  const [n, m] = part.names;
  const [P, O] = [PROJ(n, m), ORTH(n, m)];
  if (part.target === 'orth') {
    if (why === 'swapped') return no(`$${V(name)}$ is perpendicular to $${V(m)}$: it’s $${ORTH(m, n)}.$ $${O}$ is perpendicular to $${V(n)}.$`);
    if (why === 'reversed') return no(`$${V(name)}$ is perpendicular to $${V(n)},$ but it points the wrong way. $${P} + ${O} = ${V(m)},$ so $${O}$ points from the line through $${V(n)}$ toward the tip of $${V(m)}.$`);
    return no(`$${V(name)}$ lies along the line through $${V(n)}$: it’s $${P}.$ $${O}$ is perpendicular to $${V(n)}.$`);
  }
  if (why === 'swapped') return no(`$${V(name)}$ lies along the line through $${V(m)}$: it’s $${PROJ(m, n)}.$ $${P}$ lies along the line through $${V(n)}.$`);
  if (why === 'reversed') return no(`$${V(name)}$ lies along the line through $${V(n)},$ but it points the wrong way. The angle between $${V('a')}$ and $${V('b')}$ is ${part.acute ? 'acute' : 'obtuse'}, so $${P}$ points ${part.acute ? 'the same way as' : 'opposite to'} $${V(n)}.$`);
  return no(`$${V(name)}$ is perpendicular to $${V(n)}$: it’s $${O}$, moved to start at $O.$ $${P}$ lies along the line through $${V(n)}.$`);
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

// Coordinates typed in for one step of 'vector': [x, y], each null if it isn't a number.
export function checkVector(part, v) {
  if (v.includes(null)) return no('Type a number for each coordinate, such as <code>1.44</code> or <code>-9/25</code>.');
  const near = (x, y) => Math.abs(x - y) <= 0.006 + 1e-9;
  const is = (w) => near(v[0], w[0]) && near(v[1], w[1]);
  if (is(part.vec)) return yes(part.solution);
  const { onto, of, names: [n, m] } = part;
  const [P, O] = [PROJ(n, m), ORTH(n, m)];
  const d = dot(onto, of);
  if (part.want === 'proj') {
    if (is(proj(of, onto))) return no(`That’s $${PROJ(m, n)}.$ $${P}$ is a multiple of $${V(n)}.$`);
    if (is(scale(part.vec, -1))) return no(`That has the wrong sign. Is $${V('a')} \\cdot ${V('b')}$ positive or negative?`);
    if (is(orth(onto, of))) return no(`That’s $${O},$ the part of $${V(m)}$ that’s left over. $${P}$ is a multiple of $${V(n)}.$`);
    if (is(scale(onto, d))) return no(`That’s $(${V(m)} \\cdot ${V(n)})\\, ${V(n)}.$ You still need to divide by $${V(n)} \\cdot ${V(n)}.$`);
    if (is(scale(onto, comp(onto, of)))) return no(`You divided by $|${V(n)}|.$ To multiply $${V(n)}$ itself, divide by $${V(n)} \\cdot ${V(n)} = |${V(n)}|^2.$`);
    if (is(scale(onto, d / dot(of, of)))) return no(`You divided by $${V(m)} \\cdot ${V(m)}.$ Divide by $${V(n)} \\cdot ${V(n)},$ for the vector you project onto.`);
  } else {
    if (is(scale(part.vec, -1))) return no(`That’s $${P} - ${V(m)}.$ Subtract the other way around: $${O} = ${V(m)} - ${P}.$`);
    if (is(add(of, proj(onto, of)))) return no(`That’s $${V(m)} + ${P}.$ Subtract instead: $${O} = ${V(m)} - ${P}.$`);
    if (is(proj(onto, of))) return no(`That’s $${P}$ again. $${O}$ is what is left of $${V(m)}$ when you take that away.`);
    if (is(sub(onto, proj(onto, of)))) return no(`That’s $${V(n)} - ${P}.$ Start with $${V(m)}$ instead: $${O} = ${V(m)} - ${P}.$`);
  }
  const right = v.map((x, i) => near(x, part.vec[i]));
  if (right[0] || right[1]) return no(`Your ${right[0] ? 'first' : 'second'} coordinate is right. Check the ${right[0] ? 'second' : 'first'} one.`);
  if (part.want === 'orth') return no(`Not quite. $${O} = ${V(m)} - ${P}$: subtract each coordinate of $${P}$ from the one of $${V(m)}.$`);
  if (len(v) > 0.05 && Math.min(angle(v, onto), 180 - angle(v, onto)) < 1) return no(`Your vector is a multiple of $${V(n)},$ as it should be, but not the right one. The number that multiplies $${V(n)}$ is $\\dfrac{${V(m)} \\cdot ${V(n)}}{${V(n)} \\cdot ${V(n)}}.$`);
  return no(`Not quite. $${P} = \\dfrac{${V(m)} \\cdot ${V(n)}}{${V(n)} \\cdot ${V(n)}}\\, ${V(n)},$ so it is a multiple of $${V(n)}.$`);
}

export function checkLonger(part, choice) {
  if (choice === part.answer) return yes(part.solution);
  return no(`Both projections use the same angle $\\theta$: $|${PROJ('b', 'a')}| = |${V('a')}|\\,|\\cos\\theta|$ and $|${PROJ('a', 'b')}| = |${V('b')}|\\,|\\cos\\theta|.$ Which of $${V('a')}$ and $${V('b')}$ is longer?`);
}
