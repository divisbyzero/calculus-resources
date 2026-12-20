// Shared math.js instance and helpers for parsing student input.
// "predictable" mode makes sqrt(-1) return NaN instead of a complex number.
export const M = globalThis.math.create(globalThis.math.all, { predictable: true });

const ALLOWED_CONSTANTS = new Set(['e', 'pi']);
const ALLOWED_FUNCTIONS = new Set([
  'sqrt', 'cbrt', 'nthRoot', 'log', 'exp', 'abs',
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot',
  'asin', 'acos', 'atan',
]);

// A function name standing alone, as in "sin" or "sin + 1"
const FN_NAMES = /^(ln|log|exp|sqrt|cbrt|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|asin|acos|atan)$/;
const FN_WORDS = 'ln|log|exp|sqrt|cbrt|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|asin|acos|atan';
const POWERED = 'sin|cos|tan|sec|csc|cot|ln';

// Turn common calculus notation into math.js syntax.
export function preprocess(str) {
  let s = str
    .replace(/[−–]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/\*\*/g, '^')
    // a number before e means times e (2e-1 is 2e - 1, not 0.2): no scientific notation
    .replace(/(\d|\.)\s*e(?![a-zA-Z])/g, '$1*e')
    // xe^x is x times e^x (and xye^x, xe)
    .replace(/(?<![a-zA-Z])([xytu]+)e(?![a-zA-Z])/g, '$1*e')
    // sin^-1 x, tan^(-1)(x): the inverse functions
    .replace(/\b(sin|cos|tan)\s*\^\s*(?:-\s*1|\(\s*-\s*1\s*\))(?![0-9])/g, 'arc$1');
  // |x| -> abs(x)
  for (let i = 0; i < 4 && /\|/.test(s); i++) s = s.replace(/\|([^|]*)\|/g, '(abs($1))');
  return s
    // a number right after a closing parenthesis multiplies: (x + 1)2, 6/(3x^2 + 6)^4 6x
    .replace(/\)\s*(?=\d|\.\d)/g, ')*')
    // sin^2(x), sin^2 x -> (sin(x))^2
    .replace(new RegExp(`(?<![a-z])(${POWERED})\\s*\\^\\s*(\\d+|\\([^()]*\\))\\s*\\(([^()]*)\\)`, 'g'), '($1($3))^$2')
    .replace(new RegExp(`(?<![a-z])(${POWERED})\\s*\\^\\s*(\\d+)\\s*([a-z]|\\d+)(?![a-z0-9(])`, 'g'), '($1($3))^$2')
    // "ln 4", "sin x", "lnx" -> "ln(4)", "sin(x)", "ln(x)"
    .replace(new RegExp(`(?<![a-z])(${FN_WORDS})\\s*(\\d+(?:\\.\\d+)?|pi|[xye])(?![a-z0-9.(])`, 'g'), '$1($2)')
    .replace(/(?<![a-z])ln(?![a-z])/g, 'log')
    .replace(/(?<![a-z])arc(sin|cos|tan)(?![a-z])/g, 'a$1');
}

// Parse a student-entered expression.
// Returns {empty} | {error} | {node, code, vars:Set, tex}
export function parseExpr(str) {
  const s = preprocess((str || '').trim());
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
      if (!ALLOWED_FUNCTIONS.has(name)) badFns.add(name || '?');
    }
    if (n.isSymbolNode && !(parent && parent.isFunctionNode && path === 'fn')) {
      if (n.name === 'x' || n.name === 'y') vars.add(n.name);
      else if (!ALLOWED_CONSTANTS.has(n.name)) unknown.add(n.name);
    }
    if (n.isAssignmentNode || n.isFunctionAssignmentNode || n.isBlockNode) unknown.add('=');
  });
  if (unknown.has('=')) {
    return { error: 'Enter only the expression for the limit (for example sqrt(x)), not an equation.' };
  }
  if (badFns.size) {
    return { error: `Unknown function: ${[...badFns].join(', ')}. Use sqrt, ln, e^x, sin, arcsin, …` };
  }
  if (unknown.size) {
    const names = [...unknown];
    const fnName = names.find((n) => FN_NAMES.test(n));
    if (fnName) return { error: `${fnName} needs something to act on, in parentheses: for example ${fnName}(x).` };
    let msg = `Unknown symbol: ${names.join(', ')}.`;
    if (names.some((n) => /[xy]/.test(n))) {
      msg += ' Use * between variables, e.g. 2*x*y.';
    } else {
      msg += ' The only variables allowed are x and y (plus the constants e and pi).';
    }
    return { error: msg };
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

// Compile a trusted (template) expression into a JS function of one variable.
const fnCache = new Map();
export function fn1(expr, v) {
  const key = v + '|' + expr;
  if (!fnCache.has(key)) {
    const code = M.compile(expr);
    fnCache.set(key, (t) => evalCode(code, { [v]: t }));
  }
  return fnCache.get(key);
}

export function evalConst(expr) {
  return evalCode(M.compile(expr));
}

export function close(a, b, tol = 1e-6) {
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * (1 + Math.abs(b));
}

// Turn a template limit (math.js string) into the plain notation students type,
// e.g. "(1/2)*y + (0)" -> "y/2", "log(4)" -> "ln(4)", "exp(x)" -> "e^x".
export function plainText(s) {
  let out = s;
  // simplify only when no function is applied to a constant (simplify would evaluate ln(4) to 1.386…)
  if (!/[a-z]+\(\s*[\d.]+\s*\)/.test(s)) {
    try {
      out = M.simplify(s).toString();
    } catch (e) {
      out = s;
    }
  }
  return out
    .replace(/\s*([\^*/])\s*/g, '$1')
    .replace(/(\d)\*([xy])/g, '$1$2')
    .replace(/\bexp\(1\)/g, 'e')
    .replace(/\bexp\(([xy]|\d+)\)/g, 'e^$1')
    .replace(/\blog\(/g, 'ln(')
    .replace(/\ba(sin|cos|tan)\(/g, 'arc$1(');
}
