// Checking answers: each check gives { ok, html }, the feedback as HTML with $…$ for math.
import { sameBand } from './problems.js';
import { W, H } from './field.js';

const yes = (html) => ({ ok: true, html });
const no = (html) => ({ ok: false, html });

// An arrow for the gradient at p.at, at an angle on the map (y down). Within 15° is right.
export const ARROW_TOLERANCE = 15;
export function checkArrow(p, angle, words) {
  const want = Math.atan2(p.at.fy, p.at.fx);
  let off = Math.abs(((angle - want) * 180) / Math.PI) % 360;
  if (off > 180) off = 360 - off;
  if (p.zero) return checkZero(p, angle, off, words);
  if (off <= ARROW_TOLERANCE) return yes(p.solution);
  const g = `$\\nabla ${words.f}$`;
  if (p.tops.some((t) => Math.cos(angle - t) > Math.cos(Math.PI / 15))) return no(`Your arrow points toward a local maximum, but ${g} doesn’t have to point that way. It points in the direction of the fastest increase <i>at $${p.at.id}$</i>. What angle does it make with the level curve through $${p.at.id}$?`);
  if (off >= 180 - ARROW_TOLERANCE - 5) return no(`Your arrow is perpendicular to the level curve, but it points the wrong way. ${g} points in the direction in which the ${words.value} <i>increases</i> fastest.`);
  if (off > 70 && off < 110) return no(`Your arrow points along the level curve, where the ${words.value} doesn’t change. ${g} points in the direction of the fastest increase.`);
  if (off < 70) return no(`Your arrow does point toward ${words.higher} values, but ${g} points in the direction of the <i>fastest</i> increase. What angle does it make with the level curve?`);
  return no(`Your arrow points toward ${words.lower} values. ${g} points in the direction in which the ${words.value} increases fastest.`);
}

// A direction in which the directional derivative is zero, off degrees from the gradient: either way along
// the level curve.
function checkZero(p, angle, off, words) {
  if (Math.abs(off - 90) <= ARROW_TOLERANCE) return yes(p.solution);
  const u = '$\\vec{\\mathbf w}$';
  if (p.chords.some((t) => Math.cos(angle - t) > Math.cos(Math.PI / 18))) return no(`The tip of your vector is back on the level curve, but ${u} should point the way the curve goes <i>at $${p.at.id}$</i>. The curve bends, so that’s a different direction: along the tangent line at $${p.at.id}$.`);
  if (off <= 25 || off >= 155) return no(`Your ${u} is perpendicular to the level curve. That’s the direction in which the ${words.value} ${off < 90 ? 'increases' : 'decreases'} <i>fastest</i>, so the rate of change isn’t zero.`);
  return no(`Going in the direction of your ${u}, you cross the level curves toward ${off < 90 ? words.higher : words.lower} values, so the rate of change is ${off < 90 ? 'positive' : 'negative'}. Which way can you go without crossing them?`);
}

export function checkSteeper(p, id, words) {
  if (id === p.answer) return yes(p.solution);
  return no(
    p.less
      ? `The contours near $${id}$ are closer together than near $${p.answer}$. Where the contours are close together, does the ${words.value} change quickly or slowly?`
      : `The contours near $${id}$ are farther apart than near $${p.answer}$. Where the contours are far apart, does the ${words.value} change quickly or slowly?`,
  );
}

export function checkSign(p, s, words) {
  if (s === p.answer) return yes(p.solution);
  const way = p.vec ? `in the direction of $\\vec{\\mathbf ${p.vec}}$` : p.dir[0] ? 'to the east (the positive $x$-direction)' : 'to the north (the positive $y$-direction)';
  if (p.answer === 'zero') return no(`Look at the level curve through $${p.at.id}$. How does it run compared with the direction ${p.vec ? `of $\\vec{\\mathbf ${p.vec}}$` : way.replace(/^to the /, '').replace(/ \(.*/, '')}?`);
  if (s === 'zero') return no(`It would be zero if that direction ran along the level curve at $${p.at.id}$. It crosses the level curves here. Are the values getting larger or smaller?`);
  return no(`Start at $${p.at.id}$ and go a little way ${way}. Read the numbers on the contours: is the ${words.value} ${s === 'positive' ? 'increasing' : 'decreasing'}?`);
}

// A click for a maximum, minimum or saddle: near one counts (within tol), and so does anywhere in the
// same band around it, since the contours don't show exactly where it is.
const NAME = { max: 'local maximum', min: 'local minimum', saddle: 'saddle point' };
export function checkPoint(p, F, crit, at, tol, words) {
  const hit = (c) => {
    const d = Math.hypot(c.x - at.x, c.y - at.y);
    return d <= tol || (d < (c.type === 'saddle' ? 50 : 75) && sameBand(F, c, at));
  };
  const near = [...crit].sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
  const right = near.find((c) => c.type === p.want && hit(c));
  if (right) return { ...yes(p.solution), hit: right };
  if (F.depth && F.value(at.x, at.y) < 0) return no('That’s on land, where the depth isn’t defined. Look in the water.');
  const other = near.find(hit);
  if (other) {
    const why = { max: `the ${words.value} decreases in every direction from it`, min: `the ${words.value} increases in every direction from it`, saddle: `the ${words.value} increases in two opposite directions and decreases in the two between them` }[other.type];
    return no(`That looks like a ${NAME[other.type]}: ${why}. Look for a ${NAME[p.want]}.`);
  }
  const close = near.find((c) => c.type === p.want && Math.hypot(c.x - at.x, c.y - at.y) < 2.3 * tol);
  if (close) return no(`You’re close. ${p.want === 'saddle' ? 'Move to the middle, between the contours that bend away from each other.' : 'Move to the middle of the closed contours.'}`);
  if (p.want !== 'saddle' && (at.x < 25 || at.y < 25 || at.x > W - 25 || at.y > H - 25)) return no('That’s at the edge of the map, where you can’t see what happens on every side. Look for closed contours.');
  return no(`Here the ${words.value} keeps increasing in one direction and decreasing in the opposite one, so the gradient isn’t zero. ${p.want === 'saddle' ? `Look ${words.pass}.` : 'Look for closed contours.'}`);
}
