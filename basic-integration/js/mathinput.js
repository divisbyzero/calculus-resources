// Typeset math entry (MathLive), with an on-screen keyboard on request.
// The plain <input class="ans"> boxes stay the source of truth: when math entry
// has loaded, each one is hidden and a <math-field> is shown in its place. The field
// writes plain text back into the input, so checking code never sees LaTeX.

import { parseExpr } from './mathenv.js';

let lib = null; // the MathLive module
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
  // A braced group or a single character, as LaTeX (not converted).
  const rawGroup = () => {
    space();
    if (s[i] !== '{') return s[i++] ?? '';
    let depth = 0;
    const start = i;
    for (; i < s.length; i++) {
      if (s[i] === '\\') i++;
      else if (s[i] === '{') depth++;
      else if (s[i] === '}' && --depth === 0) break;
    }
    return s.slice(start + 1, i++);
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
    if (['left', 'right', 'mleft', 'mright', 'bigl', 'bigr'].includes(cmd)) {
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
    // \log_{2}(x) -> log_2 (x). Typing "log2(x)" or "log_2(x)" puts more than the
    // base in the subscript (MathLive starts one after "log" and keeps typing into it),
    // so split it: the leading number is the base, the rest is the argument.
    if (cmd === 'log' && s[i] === '_') {
      i++;
      let raw = rawGroup();
      for (let k = 0; k < 3; k++) raw = raw.replace(/^\s*_\s*/, '').replace(/^\{([^]*)\}$/, '$1');
      const m = /^\s*(\d+|e)\s*([^]*)$/.exec(latexToPlain(raw));
      return m ? ` log_${m[1]} ${m[2]} ` : ` log_${latexToPlain(raw)} `;
    }
    if (cmd in NAMES) {
      if (NAMES[cmd]) return NAMES[cmd];
      return ` ${group()} `;
    }
    // A power on a function, \sin^{2}x: written sin^2 x, the way it is typed as text.
    if (s[i] === '^' && /^(sin|cos|tan|sec|csc|cot|ln)$/.test(cmd)) {
      i++;
      const e = group().trim();
      return /^-?\d+$/.test(e) ? ` ${cmd}^${e} ` : ` ${cmd}^(${e}) `;
    }
    // \pi, \sin, \ln, \arcsin, ...: keep the name, padded so "2\pi x" stays readable.
    return ` ${cmd} `;
  };
  return seq(undefined).replace(/\s+/g, ' ').trim();
}

// ---------- on-screen keyboard ----------

const KEYBOARD = {
  label: 'Integrals',
  tooltip: 'Keys for integrals',
  rows: [
    [
      { latex: 'x', class: 'big' },
      { latex: 'C', class: 'big' },
      '[separator-5]',
      '7', '8', '9',
      { latex: '\\frac{#@}{#?}', label: '<span style="font-size:1.1em">a/b</span>', class: 'small' },
      '[separator-5]',
      { latex: '#@^{#?}', class: 'small' },
      { latex: '\\sqrt{#0}', class: 'small' },
      { latex: 'e^{#0}', class: 'small' },
      { latex: '\\left|#0\\right|', label: '|□|', class: 'small' },
    ],
    [
      { latex: '\\pi' },
      { latex: 'e' },
      '[separator-5]',
      '4', '5', '6',
      { latex: '\\cdot', label: '×' },
      '[separator-5]',
      { latex: '\\ln\\left(#0\\right)', label: 'ln', class: 'small' },
      { latex: '\\sin\\left(#0\\right)', label: 'sin', class: 'small' },
      { latex: '\\cos\\left(#0\\right)', label: 'cos', class: 'small' },
      { latex: '\\tan\\left(#0\\right)', label: 'tan', class: 'small' },
    ],
    [
      '[(]',
      '[)]',
      '[separator-5]',
      '1', '2', '3',
      '-',
      '[separator-5]',
      { latex: '\\sec\\left(#0\\right)', label: 'sec', class: 'small' },
      { latex: '\\csc\\left(#0\\right)', label: 'csc', class: 'small' },
      { latex: '\\cot\\left(#0\\right)', label: 'cot', class: 'small' },
      { latex: '\\arctan\\left(#0\\right)', label: 'arctan', class: 'small' },
    ],
    [
      '[left]',
      '[right]',
      '[separator-5]',
      '0', '.', '+',
      { latex: '\\arcsin\\left(#0\\right)', label: 'arcsin', class: 'small' },
      '[separator-5]',
      { label: '⌫', command: ['performWithFeedback', 'deleteBackward'], class: 'action' },
      { label: 'Next', command: ['performWithFeedback', 'moveToNextPlaceholder'], class: 'action', width: 1.5 },
      { label: 'Check', command: ['performWithFeedback', 'commit'], class: 'action primary', width: 1.5 },
    ],
  ],
};

async function loadLib() {
  if (lib) return lib;
  lib = await import('../vendor/mathlive/mathlive.min.mjs');
  // In a frame (course notes), MathLive would hand the keyboard to the page around the frame,
  // which has no MathLive, so the keyboard never opened. Keep it in this page instead.
  if (window.self !== window.top) lib.initVirtualKeyboardInCurrentBrowsingContext();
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

// The kind of group the cursor is in: 'subsup' (an exponent), 'genfrac' (a
// fraction), 'leftright' (parentheses), 'surd' (a root), 'root' (none), or null if
// it can't be told. (This reads MathLive's model, which isn't public: the copy in
// vendor/ is fixed, so it doesn't change underneath us.)
function groupAt(mf) {
  try {
    return mf._mathfield.model.at(mf.position)?.parent?.type ?? null;
  } catch (e) {
    return null;
  }
}

function attach(input) {
  const mf = document.createElement('math-field');
  input._mf = mf;
  mf.setAttribute('aria-label', input.getAttribute('aria-label'));
  input.after(mf);
  // The on-screen keyboard opens only from the keyboard icon in the box; otherwise
  // typing is on the physical keyboard, or the phone's own.
  mf.mathVirtualKeyboardPolicy = 'manual';
  mf.smartFence = true;
  mf.menuItems = [];
  const p = parseExpr(input.value, ['x', 't', 'C']);
  mf.value = input.value && !p.error && !p.empty ? p.tex : input.value;
  input.hidden = true;
  mirror(input);

  mf.addEventListener('input', () => {
    input.value = latexToPlain(mf.value);
    input.dispatchEvent(new Event('input'));
  });
  // Space jumps out of the group the cursor is in. That's handy in an exponent or a
  // fraction (e^x ln 2, 1/x + 2), but in parentheses or a root it pulls them apart
  // (1/(x ln 3)), so there Space does nothing: spaces don't matter in the math.
  mf.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (['subsup', 'genfrac'].includes(groupAt(mf))) return;
      e.preventDefault();
      e.stopPropagation();
    },
    { capture: true }
  );
  mf.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });
  mf.addEventListener('beforeinput', (e) => {
    if (e.inputType !== 'insertLineBreak') return;
    e.preventDefault();
    // Checking. If that moved on to another box (the next box, or the next step),
    // that box gets the focus, after the key's own command, which refocuses this
    // field. Otherwise the cursor stays here, to fix the answer; an open on-screen
    // keyboard is put away so the feedback is visible.
    wanted = null;
    if (!input.readOnly) input.value = latexToPlain(mf.value); // the input event can lag behind fast typing
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    const target = wanted;
    setTimeout(() => {
      if (target && target !== mf && target.isConnected && target.offsetParent) {
        target.focus();
        return;
      }
      if (window.mathVirtualKeyboard.visible) window.mathVirtualKeyboard.hide();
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

const allInputs = () => document.querySelectorAll('#work input.ans');

function detach(input) {
  if (!input._mf) return;
  input._obs.disconnect();
  input._mf.remove();
  input._mf = null;
  input.hidden = false;
}

// Answers are entered as typeset math: MathLive loads with the page. Until it has
// loaded, or if it can't, the plain boxes work as they are. A switch at the bottom
// of the page turns it off (plain text) for every app on the site, on this device.
const PLAIN = 'mv-calc:plain-entry';
const plainChosen = () => {
  try {
    return localStorage.getItem(PLAIN) === '1';
  } catch (e) {
    return false;
  }
};

export async function startMathInput() {
  wireSwitch();
  if (plainChosen()) return;
  try {
    await loadLib();
  } catch (e) {
    console.warn('MathLive did not load, so the boxes stay plain text.', e);
    return;
  }
  if (plainChosen()) return; // switched while loading
  on = true;
  allInputs().forEach((el) => el._mf || attach(el));
}

async function setPlain(plain) {
  try {
    localStorage.setItem(PLAIN, plain ? '1' : '0');
  } catch (e) {}
  showSwitch();
  if (plain) {
    on = false;
    if (lib) window.mathVirtualKeyboard.hide();
    allInputs().forEach(detach);
  } else {
    await startMathInput();
  }
}

// The switch: <span id="entry-state"></span> <button id="entry-switch"></button>
function showSwitch() {
  const plain = plainChosen();
  document.body.classList.toggle('plain-entry', plain);
  const state = document.getElementById('entry-state');
  const btn = document.getElementById('entry-switch');
  if (state) state.textContent = plain ? 'Answers are typed as plain text.' : 'Answers are typed as typeset math.';
  if (btn) btn.textContent = plain ? 'Use typeset math' : 'Use plain text instead';
}
function wireSwitch() {
  const btn = document.getElementById('entry-switch');
  if (btn && !btn.dataset.wired) {
    btn.dataset.wired = '1';
    btn.addEventListener('click', () => setPlain(!plainChosen()));
  }
  showSwitch();
}

// Swap math fields in for any new boxes (after the page builds a problem).
export function refreshMathInput() {
  if (on && lib) allInputs().forEach((el) => el._mf || attach(el));
}

// Focus a box, or its math field. (Remembered, for Enter in a math field: see attach.)
let wanted = null;
export function focusBox(input) {
  const el = (wanted = input._mf || input);
  el.focus();
  // A math field in a step that has only just been shown may not take the focus yet.
  requestAnimationFrame(() => {
    if (wanted === el && document.activeElement !== el && el.isConnected) el.focus();
  });
}
