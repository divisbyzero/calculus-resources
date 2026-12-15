// Shared math.js instance and helpers for parsing student input.
// "predictable" mode makes sqrt(-1) return NaN instead of a complex number.
export const M = globalThis.math.create(globalThis.math.all, { predictable: true });

const CONSTANTS = new Set(['e', 'pi']);
const FUNCTIONS = new Set([
  'sqrt', 'cbrt', 'nthRoot', 'log', 'exp', 'abs',
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot',
  'asin', 'acos', 'atan',
]);

const TRIG = 'sin|cos|tan|sec|csc|cot|ln';
const FN_WORDS = 'ln|log|exp|sqrt|cbrt|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|asin|acos|atan';

// Turn common calculus notation into math.js syntax.
export function preprocess(str) {
  let s = str
    .replace(/[−–]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/·|×/g, '*')
    .replace(/\*\*/g, '^')
    .replace(/\btan\s*\^\s*-1/g, 'arctan')
    .replace(/\bsin\s*\^\s*-1/g, 'arcsin')
    .replace(/\bcos\s*\^\s*-1/g, 'arccos');
  // |x| -> abs(x) (innermost first, so ln|ln x| works)
  for (let i = 0; i < 4 && /\|/.test(s); i++) s = s.replace(/\|([^|]*)\|/g, '(abs($1))');
  // A trailing "dx" or "du" (already written after the box)
  s = s.replace(/\s*\*?\s*d[xu]\s*$/, '');
  return (
    s
      // sin^2(x), sin^2 x -> (sin(x))^2
      .replace(new RegExp(`(?<![a-z])(${TRIG})\\s*\\^\\s*(\\d+|\\([^()]*\\))\\s*\\(([^()]*)\\)`, 'g'), '($1($3))^$2')
      .replace(new RegExp(`(?<![a-z])(${TRIG})\\s*\\^\\s*(\\d+)\\s*([a-z]|\\d+)(?![a-z0-9(])`, 'g'), '($1($3))^$2')
      // "ln 4", "sin x", "lnx" -> "ln(4)", "sin(x)", "ln(x)"
      .replace(new RegExp(`(?<![a-z])(${FN_WORDS})\\s*(\\d+(?:\\.\\d+)?|pi|[xue])(?![a-z0-9.(])`, 'g'), '$1($2)')
      .replace(/(?<![a-z])ln(?![a-z])/g, 'log')
      .replace(/(?<![a-z])arc(sin|cos|tan)(?![a-z])/g, 'a$1')
  );
}

const list = (vars) => vars.filter((v) => v !== 'C').map((v) => v).join(' and ');

// Parse a student-entered expression that may use only the given variables
// (some of 'x', 'u', 'C'). Returns {empty} | {error} | {node, code, vars:Set, tex}.
export function parseExpr(str, allowed = ['x']) {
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
      if (!FUNCTIONS.has(name)) badFns.add(name || '?');
    }
    if (n.isSymbolNode && !(parent && parent.isFunctionNode && path === 'fn')) {
      if (CONSTANTS.has(n.name)) return;
      if (['x', 'u', 'C'].includes(n.name)) vars.add(n.name);
      else unknown.add(n.name);
    }
    if (n.isAssignmentNode || n.isFunctionAssignmentNode || n.isBlockNode) unknown.add('=');
  });
  if (unknown.has('=')) return { error: 'Enter only the expression, not an equation.' };
  if (badFns.size) return { error: `Unknown function: ${[...badFns].join(', ')}. Use sqrt, ln, e^x, sin, arctan, …` };
  const allowedVars = allowed.filter((v) => v !== 'C');
  if (unknown.size) {
    const names = [...unknown];
    let msg = `Unknown symbol: ${names.join(', ')}.`;
    if (names.some((n) => /^d[xu]$/.test(n))) msg = `Leave out $${names.find((n) => /^d[xu]$/.test(n))}$: it’s already written after the box.`;
    else if (names.some((n) => /[xu]/.test(n))) msg += ' Use * between variables, e.g. 2*x*u, and parentheses for functions, e.g. sin(x).';
    else msg += allowedVars.length ? ` The only variable here is ${list(allowed)} (plus the constants e and pi).` : ' This answer is a number: use only numbers, e, pi, and functions.';
    return { error: msg };
  }
  for (const v of vars) {
    if (!allowed.includes(v)) {
      if (v === 'C') return { error: 'There is no need for + C here.' , wrongVar: v };
      return { error: wrongVarMsg(v, allowedVars), wrongVar: v };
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

function wrongVarMsg(v, allowedVars) {
  if (!allowedVars.length) return `This answer is a number, so it shouldn’t contain $${v}$.`;
  if (v === 'x' && allowedVars.includes('u')) return 'Write this using $u$ only: after the substitution, no $x$ should be left.';
  if (v === 'u' && allowedVars.includes('x')) return 'Write this in terms of $x$: replace $u$ with what it stands for.';
  return `This should use only $${allowedVars.join('$ and $')}$.`;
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

// Compile a trusted (template) expression into a JS function of the scope.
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
