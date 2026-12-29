// Reading a number that a student types: a decimal, or an exact value such as 7/sqrt(5), -3/√10, 2√5/5,
// 7/(2*sqrt(2)) or 1.5^2. Returns the number, or null if the text isn't one.
export function parseNumber(text) {
  const src = String(text)
    .replace(/[−–]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '')
    .toLowerCase();
  if (!src) return null;
  const tokens = src.match(/\d*\.\d+|\d+|sqrt|√|[-+*/^()]/g);
  if (!tokens || tokens.join('') !== src) return null;
  let i = 0;
  const peek = () => tokens[i];
  const take = (t) => (tokens[i] === t ? (i++, true) : false);
  // sum := product (('+' | '-') product)*
  function sum() {
    let v = product();
    for (;;) {
      if (take('+')) v += product();
      else if (take('-')) v -= product();
      else return v;
    }
  }
  // product := power (('*' | '/' | nothing, as in 2sqrt(5)) power)*
  function product() {
    let v = unary();
    for (;;) {
      if (take('*')) v *= unary();
      else if (take('/')) v /= unary();
      else if (peek() !== undefined && /^(\d|\.|sqrt|√|\()/.test(peek())) v *= power();
      else return v;
    }
  }
  function unary() {
    if (take('-')) return -unary();
    if (take('+')) return unary();
    return power();
  }
  // power := atom ('^' unary)?
  function power() {
    const v = atom();
    return take('^') ? v ** unary() : v;
  }
  function atom() {
    const t = tokens[i++];
    if (t === undefined) throw new Error('end');
    if (/^[\d.]/.test(t)) return parseFloat(t);
    if (t === 'sqrt' || t === '√') return Math.sqrt(t === 'sqrt' || peek() === '(' ? atom() : power());
    if (t === '(') {
      const v = sum();
      if (!take(')')) throw new Error('paren');
      return v;
    }
    throw new Error(t);
  }
  try {
    const v = sum();
    return i === tokens.length && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}
