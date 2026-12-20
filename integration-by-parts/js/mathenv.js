// Shared math.js instance and helpers for parsing student input.
// "predictable" mode makes sqrt(-1) return NaN instead of a complex number.
export const M = globalThis.math.create(globalThis.math.all, { predictable: true });

// log_b(x), written logb(b, x) in math.js code. (A bare log is ln, as in math.js.)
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

const TRIG = 'sin|cos|tan|sec|csc|cot|ln';
// A function name standing alone, as in "sin" or "sin + 1"
const FN_NAMES = /^(ln|log|exp|sqrt|cbrt|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|asin|acos|atan)$/;
const FN_WORDS = 'ln|log|exp|sqrt|cbrt|sin|cos|tan|sec|csc|cot|arcsin|arccos|arctan|asin|acos|atan';

// Turn common calculus notation into math.js syntax.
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
    .replace(/\btan\s*\^\s*-1/g, 'arctan')
    .replace(/\bsin\s*\^\s*-1/g, 'arcsin')
    .replace(/\bcos\s*\^\s*-1/g, 'arccos')
    // Logarithms with a base: log_2(x), log_{10} x, log10(x) -> logb(2, x), ...
    .replace(/(?<![a-z])log(2|10)(?=\s*\()/g, 'log_$1')
    .replace(/(?<![a-z])log\s*_\s*(?:\{\s*(\d+|e)\s*\}|\(\s*(\d+|e)\s*\)|(\d+|e))/g, 'log_$1$2$3')
    .replace(/(?<![a-z])log_e(?![a-z0-9])/g, 'ln')
    .replace(/(?<![a-z])log_(\d+)\s*\(/g, 'logb($1, ')
    .replace(/(?<![a-z])log_(\d+)\s*(\d+(?:\.\d+)?|[xu]|pi|e)(?![a-z0-9.(])/g, 'logb($1, $2)');
  // |x| -> abs(x) (innermost first, so ln|ln x| works)
  for (let i = 0; i < 4 && /\|/.test(s); i++) s = s.replace(/\|([^|]*)\|/g, '(abs($1))');
  // Differentials: "d x" -> "dx"; "2xdx", "cos(u)du" -> "2x dx", "cos(u) du";
  // a trailing differential multiplies everything before it in a product or
  // quotient ("1/u du" is (1/u) du), but not a sum: "x^2 + 1 dx" needs parentheses.
  s = s
    .replace(/(?<![a-zA-Z])d\s+([xu])(?![a-zA-Z0-9])/g, 'd$1')
    .replace(/([0-9a-zA-Z)\]])d([xu])(?![a-zA-Z0-9])/g, '$1 d$2')
    .replace(/^(.*\S)\s*\*?\s*(?<![a-zA-Z])d([xu])\s*$/, '$1 * d$2');
  return (
    s
      // a number right after a closing parenthesis multiplies: (x + 1)2, 6/(3x^2 + 6)^4 6x
      .replace(/\)\s*(?=\d|\.\d)/g, ')*')
      // sin^2(x), sin^2 x -> (sin(x))^2
      .replace(new RegExp(`(?<![a-z])(${TRIG})\\s*\\^\\s*(\\d+|\\([^()]*\\))\\s*\\(([^()]*)\\)`, 'g'), '($1($3))^$2')
      .replace(new RegExp(`(?<![a-z])(${TRIG})\\s*\\^\\s*(\\d+)\\s*([a-z]|\\d+)(?![a-z0-9(])`, 'g'), '($1($3))^$2')
      // "ln 4", "sin x", "lnx" -> "ln(4)", "sin(x)", "ln(x)"
      .replace(new RegExp(`(?<![a-z])(${FN_WORDS})\\s*(\\d+(?:\\.\\d+)?|pi|[xue])(?![a-z0-9.(])`, 'g'), '$1($2)')
      .replace(/(?<![a-z])ln(?![a-z])/g, 'log')
      .replace(/(?<![a-z])arc(sin|cos|tan)(?![a-z])/g, 'a$1')
  );
}

const list = (vars) => vars.filter((v) => v === 'x' || v === 'u').join(' and ');

// Parse a student-entered expression that may use only the given variables
// (some of 'x', 'u', 'C', and the differentials 'dx', 'du'). Returns {empty} | {error} | {node, code, vars:Set, tex}.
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
      if (['x', 'u', 'C', 'dx', 'du'].includes(n.name)) vars.add(n.name);
      else unknown.add(n.name);
    }
    if (n.isAssignmentNode || n.isFunctionAssignmentNode || n.isBlockNode) unknown.add('=');
  });
  if (unknown.has('=')) return { error: 'Enter only the expression, not an equation.' };
  if (badFns.size) return { error: `Unknown function: ${[...badFns].join(', ')}. Use sqrt, ln, log_2, e^x, sin, arctan, …` };
  const allowedVars = allowed.filter((v) => v === 'x' || v === 'u');
  if (unknown.size) {
    const names = [...unknown];
    const fnName = names.find((n) => FN_NAMES.test(n));
    if (fnName) return { error: `${fnName} needs something to act on, in parentheses: for example ${fnName}(x).` };
    let msg = `Unknown symbol: ${names.join(', ')}.`;
    if (names.includes('c') && allowed.includes('C')) msg = 'Write the constant of integration as a capital $C.$';
    else if (names.includes('v')) msg = 'Write this in terms of $x{:}$ replace $v$ with what it stands for.';
    else if (names.includes('d')) msg = 'Write the differential as $dx$ or $du,$ with nothing between the $d$ and the variable.';
    else if (names.some((n) => /[xu]/.test(n))) msg += ' Use * between variables, e.g. 2*x*u, and parentheses for functions, e.g. sin(x).';
    else msg += allowedVars.length ? ` The only variable here is ${list(allowed)} (plus the constants e and pi).` : ' This answer is a number: use only numbers, e, pi, and functions.';
    return { error: msg };
  }
  for (const v of vars) {
    if (!allowed.includes(v)) {
      if (v === 'C') {
        let why = '';
        if (allowed.includes('du') || allowed.includes('dx')) why = ' The constant of integration appears only once you integrate.';
        else if (allowed.length === 1 && allowed[0] === 'u') why = ' In a definite integral it would cancel.';
        return { error: `Leave out $+\\,C$ here.${why}`, wrongVar: v };
      }
      if (v === 'dx' || v === 'du') return { error: diffMsg(v, allowed), wrongVar: v };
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
  tex = tex.replace(/(?:~|\\cdot)?\s*(?<![a-zA-Z\\])d([xu])(?![a-zA-Z])/g, '\\,d$1').replace(/\\mathrm\{C\}/g, 'C');
  return { node, code, vars, tex };
}

// Why a differential doesn't belong in this box.
function diffMsg(v, allowed) {
  if (v === 'dx' && allowed.includes('du')) return 'After the substitution, no $dx$ should be left: only $u$ and $du.$';
  if (v === 'du' && allowed.includes('dx')) return "The right side is in terms of $x,$ so it ends with $dx{:}$ $du = u'(x)\\,dx.$";
  if (allowed.includes('C')) return `Once you integrate, the integral sign and its $${v}$ are both gone, so leave out $${v}.$`;
  return `Leave out $${v}$ here.`;
}

function wrongVarMsg(v, allowedVars) {
  if (!allowedVars.length) return `This answer is a number, so it shouldn’t contain $${v}.$`;
  if (v === 'x' && allowedVars.includes('u')) return 'Write this using $u$ only: after the substitution, no $x$ should be left.';
  if (v === 'u' && allowedVars.includes('x')) return 'Write this in terms of $x{:}$ replace $u$ with what it stands for.';
  return `This should use only $${allowedVars.join('$ and $')}.$`;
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
