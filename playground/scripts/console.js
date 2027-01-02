// Command Prompt-style developer console for the playground.
// - Built-in commands for the page (help, clear, matrix, inspect, ...).
// - A persistent JavaScript REPL: top-level declarations stick around between commands.
// - A console mirror so console output from the whole page (script.js, timers,
//   event handlers, uncaught errors and typed code) also shows up in the terminal.

const PROMPT = 'C:\\Playground>';
const VERSION = '1.0.0';
const HISTORY_LIMIT = 100;

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------

const terminal = document.getElementById('terminal');
const output = document.getElementById('terminal-output');
const form = document.getElementById('terminal-form');
const input = document.getElementById('terminal-input');
const field = input.closest('.terminal-field');
const cursor = document.getElementById('terminal-cursor');
const launcher = document.getElementById('terminal-launcher');
const titlebar = document.getElementById('terminal-titlebar');
const minimizeButton = terminal.querySelector('[data-action="minimize"]');
const maximizeButton = terminal.querySelector('[data-action="maximize"]');
const closeButton = terminal.querySelector('[data-action="close"]');
const paneTabs = Array.from(terminal.querySelectorAll('.pane-tab'));
const editorPane = document.getElementById('editor-pane');
const editorInput = document.getElementById('editor-input');
const editorHighlight = document.getElementById('editor-highlight');
const editorHighlightCode = document.getElementById('editor-highlight-code');
const editorGutter = document.getElementById('editor-gutter');
const editorStatus = document.getElementById('editor-status');
const editorStatusText = document.getElementById('editor-status-text');
const runButton = document.getElementById('editor-run');
const exampleButton = document.getElementById('editor-example');

const prefersFinePointer = window.matchMedia('(pointer: fine)').matches;

const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

// ---------------------------------------------------------------------------
// Terminal output
// ---------------------------------------------------------------------------

let activeOutput = null;

function scrollToBottom() {
  output.scrollTop = output.scrollHeight;
}

function print(content, tone = '') {
  const target = activeOutput || output;
  const last = target.lastElementChild;
  const loose = target === output && !(last && last.classList.contains('term-line'));

  const classes = ['term-line'];
  if (tone) classes.push(`term-line--${tone}`);
  if (loose) classes.push('term-line--loose');

  const line = make('div', classes.join(' '));
  if (Array.isArray(content)) {
    content.forEach((part) => line.append(part instanceof Node ? part : String(part)));
  } else if (content instanceof Node) {
    line.append(content);
  } else {
    line.textContent = content;
  }
  target.append(line);
  scrollToBottom();
  return line;
}

function printBlock(node) {
  const block = make('div', 'term-block');
  block.append(node);
  (activeOutput || output).append(block);
  scrollToBottom();
  return block;
}

function clearScreen() {
  output.replaceChildren();
  activeOutput = null;
}

function beginEntry(command) {
  const entry = make('div', 'term-entry');
  const replay = make('div', 'term-line term-history');
  replay.append(make('span', 'term-prompt', PROMPT), ' ', make('span', 'term-command', command));

  const body = make('div', 'term-entry-output');
  entry.append(replay, body);
  output.append(entry);
  activeOutput = body;
  scrollToBottom();
  return body;
}

function showWelcome() {
  const intro = make('div', 'term-welcome');

  const title = make('div', 'term-welcome-title');
  title.append(make('span', '', 'PLAYGROUND DEV CONSOLE'), make('span', 'term-welcome-version', `v${VERSION}`));

  const tip = make('div', 'term-welcome-tip');
  tip.append(
    'JavaScript Practice · local dev console · Type ',
    make('span', 'term-inline-code', 'help'),
    ' or run JS like ',
    make('span', 'term-inline-code', '1 + 2'),
    '.'
  );

  intro.append(title, tip);
  output.append(intro);
  scrollToBottom();
}

// ---------------------------------------------------------------------------
// Value formatting
// ---------------------------------------------------------------------------

function clip(text, limit) {
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

function quoteString(value) {
  const escaped = clip(value, 400)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
  return `'${escaped}'`;
}

function formatFunction(fn) {
  const name = fn.name || '(anonymous)';
  let source = '';
  try {
    source = Function.prototype.toString.call(fn);
  } catch {
    // Some host functions refuse to stringify; the name alone is still useful.
  }
  if (/^\s*class\b/.test(source)) return `[class ${name}]`;
  return `[Function: ${name}]`;
}

function formatNode(node) {
  if (node.nodeType === Node.DOCUMENT_NODE) return '#document';
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent.trim().replace(/\s+/g, ' ');
    return text ? `#text ${JSON.stringify(clip(text, 120))}` : '#text ""';
  }
  if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
    return `#document-fragment (${node.childNodes.length} children)`;
  }
  if (node.nodeType === Node.ELEMENT_NODE) {
    const html = node.outerHTML.replace(/\s+/g, ' ').trim();
    return clip(html, 220);
  }
  return node.nodeName;
}

function inspectValue(value, depth = 0, seen = new WeakSet()) {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';

  switch (typeof value) {
    case 'string':
      return quoteString(value);
    case 'number':
      return Object.is(value, -0) ? '-0' : String(value);
    case 'bigint':
      return `${value}n`;
    case 'boolean':
      return String(value);
    case 'symbol':
      return value.toString();
    case 'function':
      return formatFunction(value);
    default:
      break;
  }

  if (value === window) return 'Window { … }';
  if (value instanceof Node) return formatNode(value);
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toString();
  if (value instanceof RegExp) return value.toString();
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (value instanceof Promise) return 'Promise { <pending> }';
  if (seen.has(value)) return '[Circular]';

  if (depth > 2) {
    if (Array.isArray(value)) return `[Array(${value.length})]`;
    if (value instanceof Map) return `Map(${value.size}) { … }`;
    if (value instanceof Set) return `Set(${value.size}) { … }`;
    return '{ … }';
  }

  seen.add(value);
  try {
    if (Array.isArray(value)) {
      const items = Array.from(value.slice(0, 30), (item) => inspectValue(item, depth + 1, seen));
      if (value.length > 30) items.push(`… ${value.length - 30} more`);
      return `[${items.join(', ')}]`;
    }

    if (value instanceof Map) {
      const entries = Array.from(value.entries())
        .slice(0, 12)
        .map(([key, item]) => `${inspectValue(key, depth + 1, seen)} => ${inspectValue(item, depth + 1, seen)}`);
      if (value.size > 12) entries.push(`… ${value.size - 12} more`);
      return `Map(${value.size}) { ${entries.join(', ')} }`;
    }

    if (value instanceof Set) {
      const items = Array.from(value.values())
        .slice(0, 12)
        .map((item) => inspectValue(item, depth + 1, seen));
      if (value.size > 12) items.push(`… ${value.size - 12} more`);
      return `Set(${value.size}) { ${items.join(', ')} }`;
    }

    if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
      const name = value.constructor?.name || 'TypedArray';
      const items = Array.from(value)
        .slice(0, 30)
        .map((item) => inspectValue(item, depth + 1, seen));
      if (value.length > 30) items.push(`… ${value.length - 30} more`);
      return `${name}(${value.length}) [${items.join(', ')}]`;
    }

    if (value instanceof ArrayBuffer) return `ArrayBuffer(${value.byteLength})`;
    if (value instanceof DataView) return `DataView(${value.byteLength})`;

    const prototype = Object.getPrototypeOf(value);
    const constructorName = value.constructor?.name;
    const prefix = prototype === null
      ? '[Object: null prototype] '
      : constructorName && constructorName !== 'Object'
        ? `${constructorName} `
        : '';

    const keys = Object.keys(value);
    if (keys.length === 0) return `${prefix}{}`;

    const parts = [];
    for (const key of keys.slice(0, 20)) {
      let formatted;
      try {
        formatted = inspectValue(value[key], depth + 1, seen);
      } catch (error) {
        formatted = `[Thrown: ${error.message}]`;
      }
      const label = /^[A-Za-z_$][\w$]*$/.test(key) ? key : quoteString(key);
      parts.push(`${label}: ${formatted}`);
    }
    if (keys.length > 20) parts.push(`… ${keys.length - 20} more`);
    return `${prefix}{ ${parts.join(', ')} }`;
  } finally {
    seen.delete(value);
  }
}

function formatResult(value) {
  return typeof value === 'string' ? quoteString(value) : inspectValue(value);
}

function formatConsoleArgs(args) {
  return args.map((arg) => (typeof arg === 'string' ? arg : inspectValue(arg))).join(' ');
}

function formatThrown(error) {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (error && typeof error === 'object' && 'name' in error && 'message' in error) {
    return `${error.name}: ${error.message}`;
  }
  return inspectValue(error);
}

function formatError(error) {
  return `Uncaught ${formatThrown(error)}`;
}

// ---------------------------------------------------------------------------
// Console mirror
// Every console.* call on the page still goes to the native developer console,
// and is copied into this terminal too. That includes logs from script.js,
// timers, event handlers, uncaught errors, and code typed into the terminal.
// ---------------------------------------------------------------------------

const nativeConsole = {};

const CONSOLE_TONES = {
  log: 'plain',
  info: 'info',
  warn: 'warn',
  error: 'error',
  debug: 'debug',
};

for (const [method, tone] of Object.entries(CONSOLE_TONES)) {
  nativeConsole[method] = typeof console[method] === 'function' ? console[method].bind(console) : () => {};
  console[method] = (...args) => {
    try {
      print(formatConsoleArgs(args), tone);
    } catch {
      // Terminal rendering should never break the page's own logging.
    }
    nativeConsole[method](...args);
  };
}

nativeConsole.dir = typeof console.dir === 'function' ? console.dir.bind(console) : nativeConsole.log;
console.dir = (...args) => {
  try {
    if (args.length > 0) print(formatConsoleArgs(args), 'plain');
  } catch {
    // Ignore formatting failures; the native console still gets the call.
  }
  nativeConsole.dir(...args);
};

nativeConsole.table = typeof console.table === 'function' ? console.table.bind(console) : null;
console.table = (data, columns) => {
  try {
    if (Array.isArray(columns) && Array.isArray(data)) {
      print(columns.map((column) => String(column)).join('  '), 'muted');
      for (const row of data) {
        const cells = columns.map((column) => {
          const value = row == null ? undefined : row[column];
          return typeof value === 'string' ? value : inspectValue(value);
        });
        print(cells.join('  '), 'plain');
      }
    } else if (Array.isArray(data)) {
      for (const row of data) print(formatConsoleArgs([row]), 'plain');
    } else {
      print(formatConsoleArgs([data]), 'plain');
    }
  } catch {
    // Ignore formatting failures; the native console still gets the call.
  }
  if (nativeConsole.table) nativeConsole.table(data, columns);
  else nativeConsole.log(data);
};

nativeConsole.assert = typeof console.assert === 'function' ? console.assert.bind(console) : null;
console.assert = (condition, ...args) => {
  if (condition) return;
  try {
    print(`Assertion failed${args.length ? `: ${formatConsoleArgs(args)}` : ''}`, 'error');
  } catch {
    // Ignore formatting failures.
  }
  if (nativeConsole.assert) nativeConsole.assert(condition, ...args);
  else nativeConsole.error('Assertion failed', ...args);
};

nativeConsole.clear = typeof console.clear === 'function' ? console.clear.bind(console) : () => {};
console.clear = () => {
  clearScreen();
  nativeConsole.clear();
};

// Uncaught errors and rejected promises show up too, just like in DevTools.
window.addEventListener('error', (event) => {
  try {
    if (event.error !== undefined && event.error !== null) print(formatError(event.error), 'error');
    else if (event.message) print(`Uncaught ${event.message}`, 'error');
  } catch {
    // Never let terminal logging interfere with the browser's error handling.
  }
});

window.addEventListener('unhandledrejection', (event) => {
  try {
    print(`Uncaught (in promise) ${formatThrown(event.reason)}`, 'error');
  } catch {
    // Same as above.
  }
});

// ---------------------------------------------------------------------------
// Persistent REPL scope
// ---------------------------------------------------------------------------

// A plain with() object is all the scope needs. Names it does not own (window,
// document, setTimeout, ...) fall through to the real global scope and keep
// their normal behaviour. Top-level declarations are rewritten to assignments,
// which become globals; resetScope() removes those again.
const scope = Object.create(null);
const RESERVED_SCOPE_KEYS = new Set(['$', '$$', 'console']);
const consoleGlobals = new Set();

function rememberConsoleGlobals(before) {
  for (const key of Reflect.ownKeys(globalThis)) {
    if (!before.has(key)) consoleGlobals.add(key);
  }
}

function resetScope() {
  for (const key of Reflect.ownKeys(scope)) {
    if (!RESERVED_SCOPE_KEYS.has(key)) delete scope[key];
  }

  // Variables declared in the console are globals under the hood. Only remove
  // the ones the console created, so page globals (like matrixRain) survive.
  for (const key of consoleGlobals) Reflect.deleteProperty(globalThis, key);
  consoleGlobals.clear();

  scope.$ = (selector, root = document) => root.querySelector(selector);
  scope.$$ = (selector, root = document) => root.querySelectorAll(selector);
  scope.console = console;
}

// ---------------------------------------------------------------------------
// Small JavaScript tokenizer
// (Only used to find top-level declarations and top-level await.)
// ---------------------------------------------------------------------------

const PUNCTUATORS = [
  '>>>=', '===', '!==', '>>>', '**=', '&&=', '||=', '??=', '<<=', '>>=', '...',
  '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=',
  '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>',
  '(', ')', '{', '}', '[', ']', ';', ',', '.', '?', ':', '+', '-', '*', '/', '%',
  '=', '<', '>', '!', '~', '&', '|', '^',
];

const NUMBER_PATTERN = /^(?:0[xX][\da-fA-F_]+n?|0[bB][01_]+n?|0[oO][0-7_]+n?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?[\d_]+)?n?)/;
const REGEX_PREFIX_KEYWORDS = new Set([
  'return', 'throw', 'case', 'delete', 'void', 'typeof', 'instanceof', 'in',
  'of', 'new', 'yield', 'await', 'do', 'else',
]);

const isLineTerminator = (char) => char === '\n' || char === '\r' || char === '\u2028' || char === '\u2029';

function skipStringLiteral(source, start, quote) {
  let i = start + 1;
  while (i < source.length) {
    const char = source[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char === quote) return i + 1;
    if (isLineTerminator(char)) return i;
    i++;
  }
  return source.length;
}

function skipTemplateExpression(source, start) {
  let i = start;
  let braces = 1;
  while (i < source.length) {
    const char = source[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char === "'" || char === '"') {
      i = skipStringLiteral(source, i, char);
      continue;
    }
    if (char === '`') {
      i = skipTemplateLiteral(source, i);
      continue;
    }
    if (char === '/' && source[i + 1] === '/') {
      i += 2;
      while (i < source.length && !isLineTerminator(source[i])) i++;
      continue;
    }
    if (char === '/' && source[i + 1] === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i++;
      i = Math.min(source.length, i + 2);
      continue;
    }
    if (char === '{') braces++;
    if (char === '}') {
      braces--;
      i++;
      if (braces === 0) return i;
      continue;
    }
    i++;
  }
  return source.length;
}

function skipTemplateLiteral(source, start) {
  let i = start + 1;
  while (i < source.length) {
    const char = source[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char === '`') return i + 1;
    if (char === '$' && source[i + 1] === '{') {
      i = skipTemplateExpression(source, i + 2);
      continue;
    }
    i++;
  }
  return source.length;
}

function skipRegexLiteral(source, start) {
  let i = start + 1;
  let inClass = false;
  while (i < source.length) {
    const char = source[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (isLineTerminator(char)) return -1;
    if (char === '[') inClass = true;
    else if (char === ']') inClass = false;
    else if (char === '/' && !inClass) {
      i++;
      while (i < source.length && /[a-z]/i.test(source[i])) i++;
      return i;
    }
    i++;
  }
  return -1;
}

function tokenize(source) {
  const tokens = [];
  const length = source.length;
  let i = 0;
  let lineBreak = false;
  let regexAllowed = true;

  const push = (type, start, end) => {
    const value = source.slice(start, end);
    tokens.push({ type, value, start, end, lineBreakBefore: lineBreak });
    lineBreak = false;

    if (type === 'num' || type === 'string' || type === 'template' || type === 'regex') {
      regexAllowed = false;
    } else if (type === 'id') {
      regexAllowed = REGEX_PREFIX_KEYWORDS.has(value);
    } else {
      regexAllowed = ![')', ']', '}', '++', '--'].includes(value);
    }
  };

  while (i < length) {
    const char = source[i];

    if (isLineTerminator(char)) {
      lineBreak = true;
      i++;
      continue;
    }
    if (/\s/.test(char)) {
      i++;
      continue;
    }

    if (char === '/' && source[i + 1] === '/') {
      i += 2;
      while (i < length && !isLineTerminator(source[i])) i++;
      continue;
    }
    if (char === '/' && source[i + 1] === '*') {
      i += 2;
      while (i < length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (isLineTerminator(source[i])) lineBreak = true;
        i++;
      }
      i = Math.min(length, i + 2);
      continue;
    }

    const start = i;

    if (/[A-Za-z_$]/.test(char)) {
      i++;
      while (i < length && /[\w$]/.test(source[i])) i++;
      push('id', start, i);
      continue;
    }

    if (/\d/.test(char) || (char === '.' && /\d/.test(source[i + 1] || ''))) {
      const match = NUMBER_PATTERN.exec(source.slice(i));
      if (match) {
        i += match[0].length;
        push('num', start, i);
        continue;
      }
    }

    if (char === "'" || char === '"') {
      i = skipStringLiteral(source, i, char);
      push('string', start, i);
      continue;
    }

    if (char === '`') {
      i = skipTemplateLiteral(source, i);
      push('template', start, i);
      continue;
    }

    if (char === '/' && regexAllowed) {
      const end = skipRegexLiteral(source, i);
      if (end !== -1) {
        i = end;
        push('regex', start, i);
        continue;
      }
    }

    let punctuator = null;
    for (const candidate of PUNCTUATORS) {
      if (source.startsWith(candidate, i)) {
        punctuator = candidate;
        break;
      }
    }

    if (punctuator) {
      i += punctuator.length;
      push('punct', start, i);
    } else {
      i++;
      push('punct', start, i);
    }
  }

  return tokens;
}

const CONTINUATION_PUNCTUATORS = new Set([
  '.', '?.', '(', '[', ',', '?', ':', '+', '-', '*', '/', '%', '**',
  '=', '==', '===', '!=', '!==', '<', '>', '<=', '>=',
  '&&', '||', '??', '&', '|', '^', '<<', '>>', '>>>', '=>',
  '+=', '-=', '*=', '/=', '%=', '**=', '&&=', '||=', '??=', '&=', '|=', '^=', '<<=', '>>=', '>>>=',
]);

const CONTINUATION_KEYWORDS = new Set(['in', 'instanceof', 'else', 'catch', 'finally']);

function endsExpression(token) {
  if (!token) return false;
  if (token.type === 'id' || token.type === 'num' || token.type === 'string' || token.type === 'template' || token.type === 'regex') {
    return true;
  }
  return token.type === 'punct' && [')', ']', '}', '++', '--'].includes(token.value);
}

function isAsiBoundary(previous, next) {
  if (!next.lineBreakBefore || !endsExpression(previous)) return false;
  if (next.type === 'template') return false; // tagged template continuation
  if (next.type === 'id' && CONTINUATION_KEYWORDS.has(next.value)) return false;
  if (next.type === 'punct' && CONTINUATION_PUNCTUATORS.has(next.value)) return false;
  return true;
}

function tokenStartsExpression(previous) {
  if (!previous) return true;
  if (previous.type === 'punct') return ![')', ']', '}', '++', '--'].includes(previous.value);
  if (previous.type === 'id') return REGEX_PREFIX_KEYWORDS.has(previous.value);
  return false;
}

function hasTopLevelAwait(tokens) {
  let depth = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    if (token.type === 'punct') {
      if (token.value === '(' || token.value === '[' || token.value === '{') depth++;
      else if (token.value === ')' || token.value === ']' || token.value === '}') depth = Math.max(0, depth - 1);
      continue;
    }

    if (depth !== 0 || token.type !== 'id' || token.value !== 'await') continue;
    if (!tokenStartsExpression(tokens[i - 1])) continue;

    const next = tokens[i + 1];
    if (!next) continue;
    if (next.type === 'punct' && ['=', ';', ',', '.', '?.', ')', ']', '}', ':'].includes(next.value)) continue;
    return true;
  }

  return false;
}

// ---------------------------------------------------------------------------
// Declaration rewriting
// Top-level let/const/var/function/class become assignments on the REPL scope.
// Without this, `let x = 5` would stay trapped inside eval's own scope.
// ---------------------------------------------------------------------------

function findMatchingBracket(tokens, openIndex, openChar, closeChar) {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type !== 'punct') continue;
    if (token.value === openChar) depth++;
    else if (token.value === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function transformVariableDeclaration(source, tokens, keywordIndex) {
  if (keywordIndex + 1 >= tokens.length) return null;

  const firstIndex = keywordIndex + 1;
  let relativeDepth = 0;
  let endOffset = tokens[tokens.length - 1].end;
  let endIndex = tokens.length - 1;
  let nextIndex = tokens.length;

  for (let j = firstIndex; j < tokens.length; j++) {
    const token = tokens[j];

    if (token.type === 'punct') {
      if (token.value === '(' || token.value === '[' || token.value === '{') {
        relativeDepth++;
      } else if (token.value === ')' || token.value === ']' || token.value === '}') {
        if (relativeDepth === 0) return null; // unbalanced; let eval report it
        relativeDepth--;
      } else if (relativeDepth === 0 && token.value === ';') {
        endOffset = token.start;
        endIndex = j - 1;
        nextIndex = j;
        break;
      }
    }

    if (relativeDepth === 0 && j > firstIndex && token.lineBreakBefore && isAsiBoundary(tokens[j - 1], token)) {
      endOffset = tokens[j - 1].end;
      endIndex = j - 1;
      nextIndex = j;
      break;
    }

    if (j === tokens.length - 1) {
      endOffset = token.end;
      endIndex = j;
      nextIndex = tokens.length;
    }
  }

  if (endIndex < firstIndex) return null;

  // Split the declarator list on top-level commas. A declarator without an
  // initializer (`let x;`) becomes `x = undefined` so reading it later does
  // not look like an undeclared variable.
  const pieces = [];
  let segmentStart = firstIndex;
  let segmentDepth = 0;
  let segmentHasEquals = false;

  const finishSegment = (segmentEnd) => {
    if (segmentEnd < segmentStart) return;
    const first = tokens[segmentStart];
    const text = source.slice(first.start, tokens[segmentEnd].end);
    if (!segmentHasEquals && first.type === 'id') pieces.push(`${text} = undefined`);
    else pieces.push(text);
  };

  for (let j = firstIndex; j <= endIndex; j++) {
    const token = tokens[j];
    if (token.type !== 'punct') continue;

    if (token.value === '(' || token.value === '[' || token.value === '{') {
      segmentDepth++;
    } else if (token.value === ')' || token.value === ']' || token.value === '}') {
      segmentDepth--;
    } else if (segmentDepth === 0 && token.value === '=') {
      segmentHasEquals = true;
    } else if (segmentDepth === 0 && token.value === ',') {
      finishSegment(j - 1);
      segmentStart = j + 1;
      segmentHasEquals = false;
    }
  }
  finishSegment(endIndex);

  const initializer = pieces.join(', ');
  if (!initializer.trim()) return null;

  return {
    edit: {
      start: tokens[keywordIndex].start,
      end: endOffset,
      text: `(${initializer});`,
    },
    nextIndex,
  };
}

function transformFunctionDeclaration(source, tokens, startIndex) {
  let functionIndex = startIndex;

  if (tokens[startIndex].value === 'async') {
    const next = tokens[startIndex + 1];
    if (!next || next.value !== 'function' || next.lineBreakBefore) return null;
    functionIndex = startIndex + 1;
  } else if (tokens[startIndex].value !== 'function') {
    return null;
  }

  let nameIndex = functionIndex + 1;
  if (tokens[nameIndex]?.value === '*') nameIndex++;

  const nameToken = tokens[nameIndex];
  if (!nameToken || nameToken.type !== 'id') return null;

  const openParen = tokens[nameIndex + 1];
  if (!openParen || openParen.value !== '(') return null;

  const closeParenIndex = findMatchingBracket(tokens, nameIndex + 1, '(', ')');
  if (closeParenIndex === -1) return null;

  const openBraceIndex = closeParenIndex + 1;
  if (tokens[openBraceIndex]?.value !== '{') return null;

  const closeBraceIndex = findMatchingBracket(tokens, openBraceIndex, '{', '}');
  if (closeBraceIndex === -1) return null;

  const start = tokens[startIndex].start;
  const end = tokens[closeBraceIndex].end;
  const text = source.slice(start, end);

  return {
    edit: { start, end, text: `(${nameToken.value} = ${text});` },
    nextIndex: closeBraceIndex + 1,
  };
}

function transformClassDeclaration(source, tokens, startIndex) {
  const nameToken = tokens[startIndex + 1];
  if (!nameToken || nameToken.type !== 'id') return null;

  let relativeDepth = 0;
  let openBraceIndex = -1;

  for (let j = startIndex + 2; j < tokens.length; j++) {
    const token = tokens[j];
    if (token.type !== 'punct') continue;

    if (token.value === '(' || token.value === '[') {
      relativeDepth++;
    } else if (token.value === ')' || token.value === ']') {
      relativeDepth = Math.max(0, relativeDepth - 1);
    } else if (token.value === '{') {
      if (relativeDepth === 0) {
        openBraceIndex = j;
        break;
      }
      relativeDepth++;
    } else if (token.value === '}') {
      relativeDepth = Math.max(0, relativeDepth - 1);
    } else if (token.value === ';' && relativeDepth === 0) {
      return null;
    }
  }

  if (openBraceIndex === -1) return null;

  const closeBraceIndex = findMatchingBracket(tokens, openBraceIndex, '{', '}');
  if (closeBraceIndex === -1) return null;

  const start = tokens[startIndex].start;
  const end = tokens[closeBraceIndex].end;
  const text = source.slice(start, end);

  return {
    edit: { start, end, text: `(${nameToken.value} = ${text});` },
    nextIndex: closeBraceIndex + 1,
  };
}

function transformDeclarations(source) {
  const tokens = tokenize(source);
  const edits = [];
  let depth = 0;
  let i = 0;

  while (i < tokens.length) {
    const token = tokens[i];

    if (token.type === 'punct') {
      if (token.value === '(' || token.value === '[' || token.value === '{') depth++;
      else if (token.value === ')' || token.value === ']' || token.value === '}') depth = Math.max(0, depth - 1);
      i++;
      continue;
    }

    if (depth !== 0 || token.type !== 'id') {
      i++;
      continue;
    }

    const previous = tokens[i - 1] || null;
    const atBoundary = !previous || previous.value === ';' || previous.value === '}' || token.lineBreakBefore;
    if (!atBoundary) {
      i++;
      continue;
    }

    let transformed = null;

    if (token.value === 'let' || token.value === 'const' || token.value === 'var') {
      transformed = transformVariableDeclaration(source, tokens, i);
    } else if (token.value === 'function' || token.value === 'async') {
      transformed = transformFunctionDeclaration(source, tokens, i);
    } else if (token.value === 'class') {
      transformed = transformClassDeclaration(source, tokens, i);
    }

    if (transformed) {
      edits.push(transformed.edit);
      i = transformed.nextIndex;
    } else {
      i++;
    }
  }

  if (edits.length === 0) return { code: source, tokens };

  let code = source;
  for (let k = edits.length - 1; k >= 0; k--) {
    const edit = edits[k];
    code = code.slice(0, edit.start) + edit.text + code.slice(edit.end);
  }
  return { code, tokens };
}

// ---------------------------------------------------------------------------
// Await support
// Synchronous code runs through direct eval (so the completion value comes for free).
// Top-level await runs in an async wrapper; the final expression gets a return.
// ---------------------------------------------------------------------------

const NON_EXPRESSION_STARTERS = new Set([
  'if', 'for', 'while', 'do', 'switch', 'try', 'function', 'class', 'return',
  'throw', 'var', 'let', 'const', 'break', 'continue', 'debugger', 'with',
  'import', 'export', 'else', 'catch', 'finally',
]);

function addReturnToLastExpression(code) {
  const tokens = tokenize(code);
  if (tokens.length === 0) return code;

  let depth = 0;
  let segmentStart = 0;
  let lastSegment = null;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    if (depth === 0) {
      if (token.type === 'punct' && token.value === ';') {
        if (i > segmentStart) lastSegment = { start: segmentStart, end: i - 1 };
        segmentStart = i + 1;
        continue;
      }

      if (i > segmentStart && token.lineBreakBefore && isAsiBoundary(tokens[i - 1], token)) {
        lastSegment = { start: segmentStart, end: i - 1 };
        segmentStart = i;
      }
    }

    if (token.type === 'punct') {
      if (token.value === '(' || token.value === '[' || token.value === '{') depth++;
      else if (token.value === ')' || token.value === ']' || token.value === '}') depth = Math.max(0, depth - 1);
    }
  }

  if (segmentStart < tokens.length) {
    lastSegment = { start: segmentStart, end: tokens.length - 1 };
  }
  if (!lastSegment) return code;

  const first = tokens[lastSegment.start];
  if (first.type === 'punct' && first.value === '{') return code;
  if (first.type === 'id' && NON_EXPRESSION_STARTERS.has(first.value)) return code;
  if (first.type === 'id' && first.value === 'async' && tokens[lastSegment.start + 1]?.value === 'function') {
    return code;
  }

  const startOffset = first.start;
  const endOffset = tokens[lastSegment.end].end;
  return `${code.slice(0, startOffset)}return (${code.slice(startOffset, endOffset)})${code.slice(endOffset)}`;
}

function runSync(code) {
  const runner = new Function('__scope', `with (__scope) { return eval(${JSON.stringify(code)}); }`);
  return runner(scope);
}

function runAsync(body) {
  const runner = new Function('__scope', `with (__scope) { return (async () => { ${body}\n})(); }`);
  return runner(scope);
}

async function evaluateJavaScript(source) {
  const { code: transformed, tokens } = transformDeclarations(source);
  scope.console = console;
  const globalsBefore = new Set(Reflect.ownKeys(globalThis));

  try {
    let result;

    if (hasTopLevelAwait(tokens)) {
      result = runAsync(addReturnToLastExpression(transformed));
    } else {
      try {
        result = runSync(transformed);
      } catch (error) {
        // `await` inside parentheses isn't caught by hasTopLevelAwait (for example
        // console.log(await fetch(...))). A direct eval SyntaxError happens before
        // anything runs, so it is safe to retry in the async wrapper.
        if (error instanceof SyntaxError && /\bawait\b/.test(source)) {
          result = runAsync(addReturnToLastExpression(transformed));
        } else {
          throw error;
        }
      }
    }

    return await result;
  } finally {
    rememberConsoleGlobals(globalsBefore);
  }
}

async function executeJavaScript(code) {
  try {
    const value = await evaluateJavaScript(code);
    if (value !== undefined) print(formatResult(value), 'result');
    return true;
  } catch (error) {
    print(formatError(error), 'error');
    return false;
  }
}

// ---------------------------------------------------------------------------
// Playground code editor
// ---------------------------------------------------------------------------

const EDITOR_STORAGE_KEY = 'playground.editor.code.v1';
const DEFAULT_CODE = [
  '// Welcome to the playground!',
  '// Edit this code, then press Run.',
  '',
  'function greet(name) {',
  '  const message = `Hello, ${name}!`;',
  '  console.log(message);',
  '  return message.toUpperCase();',
  '}',
  '',
  "greet('developer');",
  '',
].join('\n');

// Lightweight syntax highlighter for the editor overlay.
const HIGHLIGHT_PATTERN = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|(`(?:\\[\s\S]|[^`\\])*`?|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|default|break|continue|new|class|extends|super|this|import|export|from|as|async|await|try|catch|finally|throw|typeof|instanceof|in|of|delete|void|yield|static|get|set|true|false|null|undefined)\b)|(\b(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)n?\b)|([A-Za-z_$][\w$]*(?=\s*\())|(\b(?:console|document|window|globalThis|Math|JSON|Array|Object|String|Number|Boolean|Promise|Map|Set|WeakMap|WeakSet|Date|RegExp|Error|Symbol|BigInt|setTimeout|setInterval|clearTimeout|clearInterval|requestAnimationFrame|localStorage|sessionStorage|fetch)\b)/g;
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

function escapeHtml(text) {
  return text.replace(/[&<>]/g, (char) => HTML_ESCAPES[char]);
}

function highlightJavaScript(code) {
  let html = '';
  let lastIndex = 0;
  let match;

  HIGHLIGHT_PATTERN.lastIndex = 0;
  while ((match = HIGHLIGHT_PATTERN.exec(code)) !== null) {
    const [text, comment, string, keyword, number, fn, builtin] = match;
    let className = '';
    if (comment) className = 'tok-comment';
    else if (string) className = 'tok-string';
    else if (keyword) className = 'tok-keyword';
    else if (number) className = 'tok-number';
    else if (fn) className = 'tok-function';
    else if (builtin) className = 'tok-builtin';

    html += escapeHtml(code.slice(lastIndex, match.index));
    html += `<span class="${className}">${escapeHtml(text)}</span>`;
    lastIndex = match.index + text.length;
  }

  html += escapeHtml(code.slice(lastIndex));
  return html;
}

let editorLineCount = 0;
const editorWrapMedia = window.matchMedia('(max-width: 820px)');

function syncEditorWrap() {
  editorInput.setAttribute('wrap', editorWrapMedia.matches ? 'soft' : 'off');
  editorPane.classList.toggle('is-wrapped', editorWrapMedia.matches);
}

editorWrapMedia.addEventListener('change', () => {
  syncEditorWrap();
  renderEditor();
});

function syncEditorScroll() {
  editorHighlight.scrollTop = editorInput.scrollTop;
  editorHighlight.scrollLeft = editorInput.scrollLeft;
  editorGutter.scrollTop = editorInput.scrollTop;
}

function renderEditor() {
  const code = editorInput.value;
  editorHighlightCode.innerHTML = `${highlightJavaScript(code)}\u200b`;

  const lineCount = code.split('\n').length;
  if (lineCount !== editorLineCount) {
    editorLineCount = lineCount;
    let numbers = '';
    for (let i = 1; i <= lineCount; i++) numbers += `<span>${i}</span>`;
    editorGutter.innerHTML = numbers;
  }
  syncEditorScroll();
}

function saveEditorCode() {
  try {
    localStorage.setItem(EDITOR_STORAGE_KEY, editorInput.value);
  } catch {
    // localStorage can be unavailable in private windows; the editor still works.
  }
}

function loadEditorCode() {
  try {
    const saved = localStorage.getItem(EDITOR_STORAGE_KEY);
    return saved === null ? DEFAULT_CODE : saved;
  } catch {
    return DEFAULT_CODE;
  }
}

function setEditorStatus(state, message) {
  editorStatus.dataset.state = state;
  editorStatusText.textContent = message;
}

function showConsolePane(showConsole) {
  terminal.classList.toggle('show-console', showConsole);
  for (const tab of paneTabs) {
    const active = (tab.dataset.pane === 'console') === showConsole;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-pressed', String(active));
  }
}

function handleEditorChanged() {
  renderEditor();
  saveEditorCode();
  if (!busy) setEditorStatus('ready', 'Ready');
}

function insertEditorText(text) {
  editorInput.focus({ preventScroll: true });
  if (typeof document.execCommand === 'function') {
    try {
      if (document.execCommand('insertText', false, text)) {
        handleEditorChanged();
        return;
      }
    } catch {
      // Fall through to setRangeText below.
    }
  }

  const start = editorInput.selectionStart;
  const end = editorInput.selectionEnd;
  editorInput.setRangeText(text, start, end, 'end');
  handleEditorChanged();
}

function handleEditorEnter() {
  const { selectionStart, value } = editorInput;
  const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
  const beforeCaret = value.slice(lineStart, selectionStart);
  const indentMatch = beforeCaret.match(/^[ \t]*/);
  let indent = indentMatch ? indentMatch[0] : '';
  if (/[{\[(]\s*$/.test(beforeCaret)) indent += '  ';
  insertEditorText(`\n${indent}`);
}

function beginRunEntry() {
  const entry = make('div', 'term-entry');
  const replay = make('div', 'term-line term-history term-run');
  const icon = make('span', 'term-run-icon', '▶');
  icon.setAttribute('aria-hidden', 'true');
  replay.append(icon, ' ', make('span', 'term-run-name', 'playground.js'));

  const body = make('div', 'term-entry-output');
  entry.append(replay, body);
  output.append(entry);
  activeOutput = body;
  scrollToBottom();
  return body;
}

async function runPlayground() {
  if (busy) return;

  const source = editorInput.value;
  if (!source.trim()) {
    setEditorStatus('error', 'Nothing to run');
    editorInput.focus({ preventScroll: true });
    return;
  }

  const startedAt = performance.now();
  showConsolePane(true);
  beginRunEntry();
  setBusy(true);
  setEditorStatus('running', 'Running…');

  let ok = false;
  try {
    ok = await executeJavaScript(source);
  } catch (error) {
    print(formatError(error), 'error');
    ok = false;
  } finally {
    const elapsed = Math.max(1, Math.round(performance.now() - startedAt));
    activeOutput = null;
    setBusy(false);
    setEditorStatus(ok ? 'ready' : 'error', ok ? `Ran in ${elapsed} ms` : 'Error — see console');
    scrollToBottom();
  }
}

editorInput.addEventListener('keydown', (event) => {
  if (event.isComposing) return;

  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    runPlayground();
    return;
  }

  if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    handleEditorEnter();
    return;
  }

  if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    insertEditorText('  ');
  }
});

editorInput.addEventListener('input', handleEditorChanged);
editorInput.addEventListener('scroll', syncEditorScroll, { passive: true });

runButton.addEventListener('click', (event) => {
  event.stopPropagation();
  runPlayground();
});

exampleButton.addEventListener('click', (event) => {
  event.stopPropagation();

  if (editorInput.value === DEFAULT_CODE) {
    editorInput.focus({ preventScroll: true });
    return;
  }
  if (editorInput.value.trim() && !window.confirm('Replace your code with the example? Your current code will be lost.')) {
    return;
  }

  editorInput.value = DEFAULT_CODE;
  editorInput.scrollTop = 0;
  editorInput.scrollLeft = 0;
  renderEditor();
  saveEditorCode();
  setEditorStatus('ready', 'Example loaded');
  editorInput.focus({ preventScroll: true });
  editorInput.setSelectionRange(0, 0);
  syncEditorScroll();
});

for (const tab of paneTabs) {
  tab.addEventListener('click', (event) => {
    event.stopPropagation();
    const showConsole = tab.dataset.pane === 'console';
    showConsolePane(showConsole);
    if (showConsole) {
      scrollToBottom();
    } else {
      syncEditorScroll();
      editorInput.focus({ preventScroll: true });
    }
  });
}

window.addEventListener('resize', syncEditorScroll);

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

function showHelp() {
  print('Available commands', 'heading');

  const columns = [
    [
      ['help, ?', 'Show this help'],
      ['clear, cls', 'Clear the screen'],
      ['js <code>, run', 'Run JavaScript'],
      ['echo <text>', 'Print text'],
      ['matrix [on|off]', 'Toggle Matrix rain'],
      ['inspect <selector>', 'Inspect an element'],
    ],
    [
      ['reset', 'Reset screen and JS'],
      ['history', 'Recent commands'],
      ['date', 'Show date and time'],
      ['ver', 'Show console version'],
      ['whoami', 'Show the current user'],
      ['exit', 'Close playground'],
    ],
  ];

  const helpColumns = make('div', 'term-help-columns');
  for (const rows of columns) {
    const grid = make('div', 'term-help');
    for (const [command, description] of rows) {
      grid.append(make('div', 'term-help-cmd', command), make('div', 'term-help-desc', description));
    }
    helpColumns.append(grid);
  }
  printBlock(helpColumns);

  print('JavaScript', 'heading');
  print("  Run any expression: 1 + 2, document.title, $('button').click()", 'muted');
  print('  let score = 10 persists · console.log() here · Up/Down history · Tab complete', 'muted');
}

async function commandJs(args) {
  if (!args.trim()) {
    print('Usage: js <code>', 'error');
    return;
  }
  await executeJavaScript(args);
}

function commandEcho(args) {
  print(args, 'plain');
}

function commandMatrix(args) {
  const rain = window.matrixRain;
  if (!rain) {
    print('Matrix rain is not available.', 'error');
    return;
  }

  const action = args.trim().toLowerCase();
  if (action && action !== 'on' && action !== 'off' && action !== 'toggle') {
    print('Usage: matrix [on|off]', 'error');
    return;
  }

  const turnOn = action === 'on' || (action !== 'off' && !rain.running);
  if (turnOn) rain.start();
  else rain.stop();

  print(`Matrix rain ${turnOn ? 'on' : 'off'}.`, turnOn ? 'success' : 'muted');
}

function commandInspect(selector) {
  if (!selector.trim()) {
    print('Usage: inspect <selector>', 'error');
    return;
  }

  let element;
  let matches;
  try {
    element = document.querySelector(selector);
    matches = element ? document.querySelectorAll(selector).length : 0;
  } catch (error) {
    print(`Invalid selector: ${error.message}`, 'error');
    return;
  }

  if (!element) {
    print(`No element matches "${selector}".`, 'error');
    return;
  }

  print(formatNode(element), 'accent');

  const rect = element.getBoundingClientRect();
  const rows = [
    ['tag', element.tagName.toLowerCase()],
    ['id', element.id || '(none)'],
    ['classes', element.classList.length ? Array.from(element.classList).join(' ') : '(none)'],
    ['size', `${Math.round(rect.width)} x ${Math.round(rect.height)} px`],
    ['position', `x ${Math.round(rect.left)}, y ${Math.round(rect.top)} (viewport)`],
    ['matches', `${matches} element${matches === 1 ? '' : 's'}${matches > 1 ? ' (showing the first)' : ''}`],
  ];

  const source = element.getAttribute('src');
  const href = element.getAttribute('href');
  if (source) rows.push(['src', source]);
  if (href) rows.push(['href', href]);

  const grid = make('div', 'term-kv');
  for (const [key, value] of rows) {
    grid.append(make('div', 'term-kv-key', key), make('div', 'term-kv-val', value));
  }
  printBlock(grid);
}

function commandReset() {
  clearScreen();
  resetScope();
  showWelcome();
}

function commandHistory() {
  if (history.length === 0) {
    print('No commands yet.', 'muted');
    return;
  }

  const list = make('div', 'term-history-list');
  history.forEach((command, index) => {
    const row = make('div', 'term-history-row');
    row.append(
      make('span', 'term-history-index', `${String(index + 1).padStart(3, ' ')}  `),
      make('span', 'term-history-text', command)
    );
    list.append(row);
  });
  printBlock(list);
}

function commandDate() {
  print(new Date().toString(), 'plain');
}

function commandVer() {
  print(`Playground Dev Console [Version ${VERSION}]`, 'plain');
}

function commandWhoami() {
  print('playground\\developer', 'plain');
}

function commandExit() {
  closeTerminal();
}

const commandMap = new Map([
  ['help', showHelp],
  ['?', showHelp],
  ['clear', clearScreen],
  ['cls', clearScreen],
  ['echo', commandEcho],
  ['js', commandJs],
  ['run', commandJs],
  ['matrix', commandMatrix],
  ['inspect', commandInspect],
  ['reset', commandReset],
  ['history', commandHistory],
  ['date', commandDate],
  ['ver', commandVer],
  ['whoami', commandWhoami],
  ['exit', commandExit],
]);

// ---------------------------------------------------------------------------
// Input, history, completion, caret
// ---------------------------------------------------------------------------

let history = [];
let historyPos = 0;
let draft = '';
let busy = false;

function setInputValue(value) {
  input.value = value;
  const end = value.length;
  input.setSelectionRange(end, end);
  updateCaret();
}

function pushHistory(command) {
  history.push(command);
  if (history.length > HISTORY_LIMIT) history.shift();
  historyPos = history.length;
  draft = '';
}

function navigateHistory(direction) {
  if (busy || history.length === 0) return;

  const nextPos = Math.max(0, Math.min(history.length, historyPos + direction));
  if (nextPos === historyPos) return;

  if (historyPos === history.length) draft = input.value;
  historyPos = nextPos;
  setInputValue(historyPos === history.length ? draft : history[historyPos]);
}

const COMPLETIONS = [
  'clear', 'cls', 'date', 'echo', 'exit', 'help', 'history',
  'inspect', 'js', 'matrix', 'reset', 'run', 'ver', 'whoami',
];

function longestCommonPrefix(values) {
  let prefix = values[0];
  for (let i = 1; i < values.length; i++) {
    while (!values[i].startsWith(prefix)) prefix = prefix.slice(0, -1);
  }
  return prefix;
}

function handleTab() {
  const value = input.value;
  if (/\s/.test(value)) return;

  const matches = COMPLETIONS.filter((command) => command.startsWith(value.toLowerCase()));
  if (matches.length === 0) return;

  if (matches.length === 1) {
    setInputValue(`${matches[0]} `);
    return;
  }

  const prefix = longestCommonPrefix(matches);
  if (prefix.length > value.length) {
    setInputValue(prefix);
    return;
  }

  const line = make('div', 'term-line term-suggestions');
  matches.forEach((match, index) => {
    if (index > 0) line.append('   ');
    line.append(make('span', 'term-suggestion', match));
  });
  (activeOutput || output).append(line);
  scrollToBottom();
}

function appendInterrupt() {
  const entry = make('div', 'term-entry');
  const line = make('div', 'term-line term-history');
  line.append(make('span', 'term-prompt', PROMPT), ' ');
  if (input.value) line.append(make('span', 'term-command', input.value));
  line.append(make('span', 'term-interrupt', '^C'));
  entry.append(line);
  output.append(entry);
  scrollToBottom();
}

function cancelCurrentLine() {
  appendInterrupt();
  historyPos = history.length;
  draft = '';
  setInputValue('');
}

const caretCanvas = document.createElement('canvas');
const caretContext = caretCanvas.getContext('2d');

function updateCaret() {
  if (!caretContext) return;

  const style = window.getComputedStyle(input);
  caretContext.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

  const position = input.selectionDirection === 'backward' ? input.selectionStart : input.selectionEnd;
  const textBeforeCaret = input.value.slice(0, position ?? input.value.length);
  const textWidth = caretContext.measureText(textBeforeCaret).width;
  const maxLeft = Math.max(0, field.clientWidth - 9);
  const left = Math.max(0, Math.min(textWidth - input.scrollLeft, maxLeft));
  cursor.style.left = `${left}px`;
}

input.addEventListener('input', () => {
  if (historyPos === history.length) draft = input.value;
  updateCaret();
  requestAnimationFrame(updateCaret);
});

input.addEventListener('focus', updateCaret);
input.addEventListener('blur', updateCaret);
input.addEventListener('scroll', updateCaret);

document.addEventListener('selectionchange', () => {
  if (document.activeElement === input) updateCaret();
});

input.addEventListener('keydown', (event) => {
  if (event.isComposing) return;

  if (event.key === 'ArrowUp') {
    event.preventDefault();
    navigateHistory(-1);
    return;
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    navigateHistory(1);
    return;
  }

  if (event.key === 'Tab') {
    event.preventDefault();
    if (!busy) handleTab();
    return;
  }

  if (event.key === 'Escape') {
    event.preventDefault();
    if (!busy) {
      historyPos = history.length;
      draft = '';
      setInputValue('');
    }
    return;
  }

  if (event.ctrlKey && !event.metaKey && !event.altKey) {
    const key = event.key.toLowerCase();

    if (key === 'l') {
      event.preventDefault();
      if (!busy) clearScreen();
      return;
    }

    if (key === 'c') {
      // Leave Ctrl+C alone when text is selected in the input so copy still works.
      if (input.selectionStart !== input.selectionEnd) return;
      event.preventDefault();
      if (!busy) cancelCurrentLine();
    }
  }
});

function setBusy(value) {
  busy = value;
  input.readOnly = value;
  runButton.disabled = value;
  form.classList.toggle('is-busy', value);
  terminal.setAttribute('aria-busy', String(value));
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;

  const trimmed = input.value.trim();
  input.value = '';
  updateCaret();

  if (!trimmed) {
    historyPos = history.length;
    draft = '';
    return;
  }

  pushHistory(trimmed);
  beginEntry(trimmed);
  setBusy(true);

  try {
    const match = /^(\S+)(?:\s+([\s\S]*))?$/.exec(trimmed);
    const name = match[1].toLowerCase();
    const args = match[2] || '';
    const handler = commandMap.get(name);

    if (handler) await handler(args);
    else await executeJavaScript(trimmed);
  } catch (error) {
    print(formatError(error), 'error');
  } finally {
    setBusy(false);
    activeOutput = null;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) focusInput();
    updateCaret();
  }
});

// ---------------------------------------------------------------------------
// Window controls, focus and shortcut
// ---------------------------------------------------------------------------

function focusInput() {
  if (terminal.hidden || terminal.classList.contains('is-minimized')) return;
  if (input.offsetParent === null) return; // console pane is hidden behind the mobile Code tab
  if (document.activeElement !== input) input.focus({ preventScroll: true });
}

function syncWindowControls() {
  const minimized = terminal.classList.contains('is-minimized');
  const maximized = terminal.classList.contains('is-maximized');

  minimizeButton.setAttribute('aria-label', minimized ? 'Restore playground' : 'Minimize playground');
  minimizeButton.title = minimized ? 'Restore' : 'Minimize';
  maximizeButton.setAttribute('aria-label', maximized ? 'Restore playground size' : 'Maximize playground');
  maximizeButton.title = maximized ? 'Restore down' : 'Maximize';
}

function setMinimized(minimized) {
  terminal.classList.toggle('is-minimized', minimized);
  syncWindowControls();
  if (!minimized) {
    focusInput();
    updateCaret();
    scrollToBottom();
  }
}

function setMaximized(maximized) {
  terminal.classList.remove('is-minimized');
  terminal.classList.toggle('is-maximized', maximized);
  syncWindowControls();
  updateCaret();
  scrollToBottom();
  syncEditorScroll();
  window.setTimeout(() => {
    if (!terminal.hidden) {
      updateCaret();
      scrollToBottom();
      syncEditorScroll();
    }
  }, 320);
}

function closeTerminal() {
  terminal.hidden = true;
  terminal.classList.remove('is-minimized', 'is-maximized');
  launcher.hidden = false;
  syncWindowControls();
  launcher.focus({ preventScroll: true });
}

function openTerminal() {
  if (terminal.hidden) {
    terminal.hidden = false;
    launcher.hidden = true;
  }
  if (terminal.classList.contains('is-minimized')) {
    terminal.classList.remove('is-minimized');
    syncWindowControls();
  }
  if (prefersFinePointer) focusInput();
  updateCaret();
  scrollToBottom();
  syncEditorScroll();
}

minimizeButton.addEventListener('click', (event) => {
  event.stopPropagation();
  setMinimized(!terminal.classList.contains('is-minimized'));
});

maximizeButton.addEventListener('click', (event) => {
  event.stopPropagation();
  setMaximized(!terminal.classList.contains('is-maximized'));
});

closeButton.addEventListener('click', (event) => {
  event.stopPropagation();
  closeTerminal();
});

titlebar.addEventListener('dblclick', (event) => {
  if (event.target.closest('button') || terminal.classList.contains('is-minimized')) return;
  setMaximized(!terminal.classList.contains('is-maximized'));
});

launcher.addEventListener('click', openTerminal);

terminal.addEventListener('click', (event) => {
  if (event.target.closest('button, input, textarea, select, label, a, .editor-pane')) return;

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed) return;

  if (terminal.classList.contains('is-minimized')) setMinimized(false);
  else focusInput();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== '`' || event.ctrlKey || event.metaKey || event.altKey) return;

  const target = event.target;
  const editable = target instanceof HTMLElement
    && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
  if (editable) return;

  event.preventDefault();
  openTerminal();
});

window.addEventListener('resize', updateCaret);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

resetScope();
showWelcome();
syncWindowControls();

syncEditorWrap();
const initialEditorCode = loadEditorCode();
editorInput.value = initialEditorCode;
renderEditor();
editorInput.setSelectionRange(initialEditorCode.length, initialEditorCode.length);
setEditorStatus('ready', 'Ready');

updateCaret();
scrollToBottom();

if (prefersFinePointer) {
  requestAnimationFrame(() => editorInput.focus({ preventScroll: true }));
}
