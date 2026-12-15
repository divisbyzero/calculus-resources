// Optional typeset math entry with an on-screen keyboard (MathLive).
// The plain <input class="ans"> boxes stay the source of truth: when math entry
// is on, each one is hidden and a <math-field> is shown in its place. The field
// writes plain text back into the input, so checking code never sees LaTeX.

import { parseExpr } from './mathenv.js';

const STORE = 'derivatives:math-keyboard';
let lib = null; // the MathLive module, loaded on first use
let on = false;

// ---------- LaTeX (as MathLive writes it) -> plain text for parseExpr ----------

const SPACES = new Set([',', ';', ':', '!', ' ', 'quad', 'qquad', 'enspace', 'thinspace']);
const TIMES = new Set(['cdot', 'times', 'ast']);
const DELIMS = { lbrack: '(', rbrack: ')', lparen: '(', rparen: ')', lbrace: '(', rbrace: ')', vert: '|', lvert: '|', rvert: '|', mid: '|' };
const NAMES = { exponentialE: 'e', differentialD: 'd', mathrm: '', operatorname: '', mathit: '', text: '' };

export function latexToPlain(s) {
  let i = 0;
  const space = () => {
    while (s[i] === ' ') i++;
  };
  const name = () => {
    if (!/[a-zA-Z]/.test(s[i])) return s[i++] ?? '';
    let n = '';
    while (/[a-zA-Z]/.test(s[i] ?? '')) n += s[i++];
    return n;
  };
  // A braced group or a single token.
  const group = () => {
    space();
    if (s[i] === '{') {
      i++;
      const r = seq('}');
      i++;
      return r;
    }
    return token();
  };
  const seq = (end) => {
    let out = '';
    while (i < s.length && s[i] !== end) out += token();
    return out;
  };
  const token = () => {
    const c = s[i];
    if (c === '{') return `(${group()})`;
    if (c === '^') {
      i++;
      return `^(${group()})`;
    }
    if (c === '_') {
      i++;
      group();
      return '';
    }
    if (c === '~') {
      i++;
      return ' ';
    }
    if (c !== '\\') {
      i++;
      return c;
    }
    i++;
    const cmd = name();
    if (SPACES.has(cmd)) return ' ';
    if (TIMES.has(cmd)) return '*';
    if (cmd in DELIMS) return DELIMS[cmd];
    if (cmd === 'left' || cmd === 'right' || cmd === 'bigl' || cmd === 'bigr') {
      space();
      const d = s[i] === '\\' ? (i++, name()) : s[i++];
      return d === '.' ? '' : DELIMS[d] ?? d;
    }
    if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
      const a = group();
      const b = group();
      return `((${a})/(${b}))`;
    }
    if (cmd === 'sqrt') {
      space();
      let n = null;
      if (s[i] === '[') {
        i++;
        n = seq(']');
        i++;
      }
      const a = group();
      if (n === null || n.trim() === '2') return `sqrt(${a})`;
      if (n.trim() === '3') return `cbrt(${a})`;
      return `nthRoot(${a}, ${n})`;
    }
    if (cmd === 'placeholder') {
      if (s[i] === '[') {
        i++;
        seq(']');
        i++;
      }
      group();
      return '';
    }
    // \log_{2}(x) -> log_2 (x)
    if (cmd === 'log' && s[i] === '_') {
      i++;
      return ` log_${group().trim()} `;
    }
    if (cmd in NAMES) {
      if (NAMES[cmd]) return NAMES[cmd];
      return ` ${group()} `;
    }
    // \pi, \sin, \ln, \arcsin, ...: keep the name, padded so "2\pi x" stays readable.
    return ` ${cmd} `;
  };
  return seq(undefined).replace(/\s+/g, ' ').trim();
}

// ---------- on-screen keyboard ----------

const fnKey = (name, label = name) => ({ latex: `\\${name}\\left(#0\\right)`, label, class: 'small' });
const KEYBOARD = {
  label: 'Derivatives',
  tooltip: 'Keys for derivatives',
  rows: [
    [
      { latex: 'x', class: 'big' },
      { latex: 'u', class: 'big' },
      '[separator-5]',
      '7', '8', '9',
      { latex: '\\frac{#@}{#?}', label: '<span style="font-size:1.1em">a/b</span>', class: 'small' },
      '[separator-5]',
      { latex: '#@^{#?}', class: 'small' },
      { latex: '\\sqrt{#0}', class: 'small' },
      { latex: 'e^{#0}', class: 'small' },
      fnKey('ln'),
      { latex: '\\log_{#?}\\left(#0\\right)', label: 'log<sub>□</sub>', class: 'small' },
    ],
    [
      { latex: '\\pi' },
      { latex: 'e' },
      '[separator-5]',
      '4', '5', '6',
      { latex: '\\cdot', label: '×' },
      '[separator-5]',
      fnKey('sin'),
      fnKey('cos'),
      fnKey('tan'),
      fnKey('sec'),
      fnKey('csc'),
    ],
    [
      '[(]',
      '[)]',
      '[separator-5]',
      '1', '2', '3',
      '-',
      '[separator-5]',
      fnKey('cot'),
      fnKey('arcsin'),
      fnKey('arccos'),
      fnKey('arctan'),
      { latex: '\\sqrt[3]{#0}', class: 'small' },
    ],
    [
      '[left]',
      '[right]',
      '[separator-5]',
      '0', '.', '+',
      { latex: '\\frac{#@}{#?}', label: '÷', class: 'small' },
      '[separator-5]',
      { label: '⌫', command: ['performWithFeedback', 'deleteBackward'], class: 'action' },
      { label: 'Next', command: ['performWithFeedback', 'moveToNextPlaceholder'], class: 'action', width: 1.5 },
      { label: 'Check', command: ['performWithFeedback', 'commit'], class: 'action primary', width: 2.5 },
    ],
  ],
};

async function loadLib() {
  if (lib) return lib;
  lib = await import('../vendor/mathlive/mathlive.min.mjs');
  const { MathfieldElement } = lib;
  MathfieldElement.fontsDirectory = new URL('../vendor/mathlive/fonts/', import.meta.url).href;
  MathfieldElement.soundsDirectory = null;
  // On phones, drop the gaps between key groups so every key fits.
  const narrow = window.innerWidth < 600;
  const shrink = (k) =>
    k.label && k.label.startsWith('arc') ? { ...k, label: `<span style="font-size:0.72em">${k.label}</span>` } : k;
  const layout = narrow
    ? { ...KEYBOARD, rows: KEYBOARD.rows.map((r) => r.filter((k) => k !== '[separator-5]').map(shrink)) }
    : KEYBOARD;
  window.mathVirtualKeyboard.layouts = [layout, 'alphabetic'];
  document.body.setAttribute('theme', 'light'); // the page has no dark mode, so neither does the keyboard
  // Keep the page scrollable above the keyboard.
  window.mathVirtualKeyboard.addEventListener('geometrychange', () => {
    const h = window.mathVirtualKeyboard.boundingRect.height;
    document.body.style.paddingBottom = h ? `${h}px` : '';
    const f = document.activeElement;
    if (h && f && f.tagName === 'MATH-FIELD') f.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  return lib;
}

// ---------- swapping fields in and out ----------

function attach(input) {
  const mf = document.createElement('math-field');
  input._mf = mf;
  mf.setAttribute('aria-label', input.getAttribute('aria-label'));
  input.after(mf);
  // Touch screens: MathLive's default (its keyboard replaces the phone's own).
  // Mouse and trackpad: we open the keyboard on focus ourselves (below); typing still works.
  const touch = matchMedia('(pointer: coarse)').matches;
  mf.mathVirtualKeyboardPolicy = touch ? 'auto' : 'manual';
  mf.smartFence = true;
  mf.menuItems = [];
  const p = parseExpr(input.value, ['x', 'u']);
  mf.value = input.value && !p.error && !p.empty ? p.tex : input.value;
  input.hidden = true;
  mirror(input);

  mf.addEventListener('input', () => {
    input.value = latexToPlain(mf.value);
    input.dispatchEvent(new Event('input'));
  });
  if (!touch) {
    mf.addEventListener('focus', () => {
      if (window.mathVirtualKeyboard.visible) return;
      window.mathVirtualKeyboard.show();
      // Opening the keyboard takes focus; hand it back so physical typing works.
      requestAnimationFrame(() => mf.focus());
    });
  }
  mf.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });
  mf.addEventListener('beforeinput', (e) => {
    if (e.inputType !== 'insertLineBreak') return;
    e.preventDefault();
    // Checking: put the keyboard away so the feedback is visible, unless checking
    // moved on to another box (the next step), which then keeps it.
    // (After the key's own command, which refocuses the field.)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    setTimeout(() => {
      const next = document.activeElement;
      if (next && next !== mf && next.tagName === 'MATH-FIELD' && next.isConnected) return;
      mf.executeCommand('hideVirtualKeyboard');
      mf.blur();
      window.mathVirtualKeyboard.hide();
      const fb = input.closest('[data-feedback-host]')?.querySelector('.feedback');
      if (fb) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 250);
  });
  // Copy the input's state classes (ok/bad/revealed) and read-only flag.
  input._obs = new MutationObserver(() => mirror(input));
  input._obs.observe(input, { attributes: true, attributeFilter: ['class', 'readonly', 'title'] });
}

function mirror(input) {
  const mf = input._mf;
  mf.className = `${input.className} mf`;
  mf.readOnly = input.readOnly;
  mf.title = input.title;
}

function detach(input) {
  if (!input._mf) return;
  input._obs.disconnect();
  input._mf.remove();
  input._mf = null;
  input.hidden = false;
}

const allInputs = () => document.querySelectorAll('#work input.ans');

export async function setMathInput(enable) {
  on = enable;
  localStorage.setItem(STORE, enable ? '1' : '0');
  document.body.classList.toggle('math-input', enable);
  if (enable) {
    await loadLib();
    allInputs().forEach((el) => el._mf || attach(el));
  } else {
    if (lib) window.mathVirtualKeyboard.hide();
    allInputs().forEach(detach);
  }
}

export const mathInputSaved = () => localStorage.getItem(STORE) === '1';

// Swap math fields in for any new boxes (after the page builds a problem).
export function refreshMathInput() {
  if (on && lib) allInputs().forEach((el) => el._mf || attach(el));
}

// Focus a box, or its math field.
export function focusBox(input) {
  (input._mf || input).focus();
}
