// Shared math.js instance and helpers for parsing student input, in the variables x and y.
// "predictable" mode makes sqrt(-1) return NaN instead of a complex number.
export const M = globalThis.math.create(globalThis.math.all, { predictable: true });

// log_b(x), written logb(b, x) in math.js code.
const logb = function (b, x) {
  return Math.log(x) / Math.log(b);
};
logb.toTex = '\\log_{${args[0]}}\\left(${args[1]}\\right)';
M.import({ logb });

const CONSTANTS = new Set(['e', 'pi']);
const FUNCTIONS = new Set([
  'sqrt', 'cbrt', 'nthRoot', 'log', 'logb', 'exp', 'abs',
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot',
  'asin', 'acos', 'atan',
]);

const POWERED = 'sin|cos|tan|sec|csc|cot|ln';
// A function name standing alone, as in "sin" or "sin + 1"
const FN_NAMES = /^(ln|log|exp|sqrt|cbrt|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|asin|acos|atan)$/;
const FN_WORDS = 'ln|exp|sqrt|cbrt|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|asin|acos|atan';

const NO_BARE_LOG =
  'Write $\\ln$ for the natural logarithm, as in <code>ln(x)</code>, and $\\log_b$ for a logarithm with base $b,$ as in <code>log_2(x)</code> or <code>log_10(x)</code>.';

// Turn common calculus notation into math.js syntax. Returns { s } or { error }.
export function preprocess(str) {
  let s = str
    .replace(/[−–]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/·|×/g, '*')
    .replace(/\*\*/g, '^')
    // a number before e means times e (2e-1 is 2e - 1, not 0.2): no scientific notation
    .replace(/(\d|\.)\s*e(?![a-zA-Z])/g, '$1*e')
    // xe^x is x times e^x (and xye^x, xe)
    .replace(/(?<![a-zA-Z])([xytu]+)e(?![a-zA-Z])/g, '$1*e')
    // sin^-1 x, tan^(-1)(x): the inverse functions
    .replace(/\b(sin|cos|tan)\s*\^\s*(?:-\s*1|\(\s*-\s*1\s*\))(?![0-9])/g, 'arc$1')
    // xy, yx, xyx: products of the variables, written side by side
    .replace(/(?<![a-z])[xy]{2,}(?![a-z])/g, (m) => m.split('').join('*'));
  // Logarithms with a base: log_2(x), log_{10} x, log10(x) -> logb(2, x), ...
  s = s
    .replace(/(?<![a-z])log(2|10)(?=\s*\()/g, 'log_$1')
    .replace(/(?<![a-z])log\s*_\s*(?:\{\s*(\d+|e)\s*\}|\(\s*(\d+|e)\s*\)|(\d+|e))/g, 'log_$1$2$3')
    .replace(/(?<![a-z])log_e(?![a-z0-9])/g, 'ln')
    .replace(/(?<![a-z])log_(\d+)\s*\(/g, 'logb($1, ')
    .replace(/(?<![a-z])log_(\d+)\s*(\d+(?:\.\d+)?|[xy]|pi|e)(?![a-z0-9.(])/g, 'logb($1, $2)');
  if (/(?<![a-z])log(?![a-z_0-9])/.test(s)) return { error: NO_BARE_LOG };
  // |x| -> abs(x)
  for (let i = 0; i < 4 && /\|/.test(s); i++) s = s.replace(/\|([^|]*)\|/g, '(abs($1))');
  s = s
    // a number right after a closing parenthesis multiplies: (x + 1)2, 6/(3x^2 + 6)^4 6x
    .replace(/\)\s*(?=\d|\.\d)/g, ')*')
    // sin^2(x), sin^2 x -> (sin(x))^2
    .replace(new RegExp(`(?<![a-z])(${POWERED})\\s*\\^\\s*(\\d+|\\([^()]*\\))\\s*\\(([^()]*)\\)`, 'g'), '($1($3))^$2')
    .replace(new RegExp(`(?<![a-z])(${POWERED})\\s*\\^\\s*(\\d+)\\s*([a-z]|\\d+)(?![a-z0-9(])`, 'g'), '($1($3))^$2')
    // "ln 4", "sin x", "lnx" -> "ln(4)", "sin(x)", "ln(x)"
    .replace(new RegExp(`(?<![a-z])(${FN_WORDS})\\s*(\\d+(?:\\.\\d+)?|pi|[xye])(?![a-z0-9.(])`, 'g'), '$1($2)')
    // x(x + 1) and y(x - 2) are products, not function calls
    .replace(/(?<![a-zA-Z])([xye])\s*\(/g, '$1*(')
    .replace(/(?<![a-z])ln(?![a-z])/g, 'log')
    .replace(/(?<![a-z])arc(sin|cos|tan)(?![a-z])/g, 'a$1');
  return { s };
}

const list = (vars) => vars.join(' and ');

// Parse a student-entered expression in the given variables (some of 'x', 'y').
// Returns {empty} | {error} | {node, code, vars:Set, tex}.
export function parseExpr(str, allowed = ['x']) {
  const pre = preprocess((str || '').trim());
  if (pre.error) return { error: pre.error };
  const s = pre.s;
  if (!s) return { empty: true };
  let node;
  try {
    node = M.parse(s);
  } catch (e) {
    return { error: 'I couldn’t read this expression. Check for unbalanced parentheses or missing operators.' };
  }
  const vars = new Set();
  const unknown = new Set();
  const badFns = new Set();
  node.traverse((n, path, parent) => {
    if (n.isFunctionNode) {
      const name = n.fn && n.fn.name;
      if (!FUNCTIONS.has(name)) badFns.add(name || '?');
    }
    if (n.isSymbolNode && !(parent && parent.isFunctionNode && path === 'fn')) {
      if (CONSTANTS.has(n.name)) return;
      if (n.name === 'x' || n.name === 'y') vars.add(n.name);
      else unknown.add(n.name);
    }
    if (n.isAssignmentNode || n.isFunctionAssignmentNode || n.isBlockNode) unknown.add('=');
  });
  if (unknown.has('=')) return { error: 'Enter only the expression, not an equation.' };
  if (badFns.size) {
    const names = [...badFns];
    if (names.some((n) => /^a(sec|csc|cot)$/.test(n))) return { error: 'Write this one using arcsin, arccos or arctan.' };
    return { error: `Unknown function: ${names.join(', ')}. Use sqrt, ln, log_2, e^x, sin, arctan, …` };
  }
  if (unknown.size) {
    const names = [...unknown];
    const fnName = names.find((n) => FN_NAMES.test(n));
    if (fnName) return { error: `${fnName} needs something to act on, in parentheses: for example ${fnName}(x).` };
    let msg = `Unknown symbol: ${names.join(', ')}.`;
    if (names.some((n) => /[xy]/.test(n))) msg += ' Use * between variables and functions, e.g. x*e^y, and parentheses for functions, e.g. sin(x).';
    else msg += allowed.length ? ` The only variable here is ${list(allowed)} (plus the constants e and pi).` : '';
    return { error: msg };
  }
  for (const v of vars) {
    if (!allowed.includes(v)) {
      if (!allowed.length) return { error: 'Enter a number, not an expression with a variable in it.', wrongVar: v };
      return { error: `This should use only $${allowed.join('$ and $')}.$`, wrongVar: v };
    }
  }
  let code;
  try {
    code = node.compile();
  } catch (e) {
    return { error: 'I couldn’t evaluate this expression.' };
  }
  let tex;
  try {
    tex = node.toTex({ parenthesis: 'auto', implicit: 'hide' });
  } catch (e) {
    tex = '?';
  }
  return { node, code, vars, tex };
}

// Evaluate compiled code to a real number (NaN if undefined / complex / error).
export function evalCode(code, scope = {}) {
  try {
    const v = code.evaluate({ ...scope });
    return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  } catch (e) {
    return NaN;
  }
}

// Compile a trusted (problem) expression into a JS function of the scope.
const cache = new Map();
export function compile(expr) {
  if (!cache.has(expr)) {
    const code = M.compile(expr);
    cache.set(expr, (scope = {}) => evalCode(code, scope));
  }
  return cache.get(expr);
}

export const close = (a, b, tol = 1e-6) =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
