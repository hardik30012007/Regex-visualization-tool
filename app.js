import { toPostfix } from './logic/parser.js';
import { buildNFA, generateStrings } from './logic/nfa.js';
import { areEquivalent } from './logic/compare.js';

const paletteButtons = [
  'a', 'b', 'c', 'd', 'ε', '+', '*', '(', ')'
];

function $(id) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element: ${id}`);
  return node;
}

function insertAtCursor(input, text) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = input.value.slice(0, start) + text + input.value.slice(end);
  const caret = start + text.length;
  input.setSelectionRange(caret, caret);
  input.focus();
}

function backspaceAtCursor(input) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;

  if (start !== end) {
    input.value = input.value.slice(0, start) + input.value.slice(end);
    input.setSelectionRange(start, start);
    input.focus();
    return;
  }

  if (start === 0) return;
  input.value = input.value.slice(0, start - 1) + input.value.slice(end);
  input.setSelectionRange(start - 1, start - 1);
  input.focus();
}

function clearInput(input) {
  input.value = '';
  input.focus();
}

function formatString(value) {
  return value === '' ? 'ε' : value;
}

function renderGenerateOutput(regex, strings, maxLen) {
  const groups = new Map();
  for (const str of strings) {
    const len = str.length;
    if (!groups.has(len)) groups.set(len, []);
    groups.get(len).push(str);
  }

  const parts = [];
  parts.push(`<div class="result-summary">`);
  parts.push(`<span class="pill status-good">${strings.length} string${strings.length === 1 ? '' : 's'} generated</span>`);
  parts.push(`<span class="pill">Max length: ${maxLen}</span>`);
  parts.push(`<span class="pill">Regex: ${escapeHtml(regex)}</span>`);
  parts.push(`</div>`);

  if (!strings.length) {
    parts.push(`<div class="small-note">No strings were generated within the selected limit.</div>`);
    return parts.join('');
  }

  const lengths = [...groups.keys()].sort((a, b) => a - b);
  for (const len of lengths) {
    const values = [...groups.get(len)].sort((a, b) => a.localeCompare(b));
    parts.push(`
      <div class="group">
        <h3>Length ${len} ${len === 0 ? '(ε)' : ''}</h3>
        <div class="chips">
          ${values.map(value => `<span class="chip">${escapeHtml(formatString(value))}</span>`).join('')}
        </div>
      </div>
    `);
  }

  return parts.join('');
}

function renderEquivalenceOutput(regex1, regex2, result) {
  const statusClass = result.equivalent ? 'status-good' : 'status-bad';
  const statusText = result.equivalent ? 'Equivalent' : 'Not equivalent';
  const witness = result.equivalent ? '' : `<div class="group"><h3>Witness string</h3><div class="chips"><span class="chip">${escapeHtml(formatString(result.witness))}</span></div></div>`;

  return `
    <div class="result-summary">
      <span class="pill ${statusClass}">${statusText}</span>
      <span class="pill">Regex 1: ${escapeHtml(regex1)}</span>
      <span class="pill">Regex 2: ${escapeHtml(regex2)}</span>
    </div>
    <div class="small-note">${result.equivalent ? 'Both expressions accept the same language.' : 'The strings accepted by the two expressions are not the same.'}</div>
    ${witness}
  `;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bindPaletteToolbar(toolbar) {
  const targetId = toolbar.dataset.target;
  const input = $(targetId);

  toolbar.querySelectorAll('[data-insert]').forEach(button => {
    button.addEventListener('click', () => insertAtCursor(input, button.dataset.insert ?? ''));
  });

  toolbar.querySelectorAll('[data-action]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.action;
      if (action === 'backspace') backspaceAtCursor(input);
      if (action === 'clear') clearInput(input);
    });
  });
}

function generateStringsFromRegex() {
  const regex = $('generateRegex').value.trim();
  const maxLen = Number($('maxLen').value || 4);

  if (!regex) {
    $('generateOutput').innerHTML = '<div class="pill status-bad">Please enter a regular expression.</div>';
    return;
  }

  try {
    const postfix = toPostfix(regex);
    const nfa = buildNFA(postfix);
    const strings = generateStrings(nfa, maxLen);
    $('generateOutput').innerHTML = renderGenerateOutput(regex, strings, maxLen);
  } catch (error) {
    $('generateOutput').innerHTML = `<div class="pill status-bad">Error: ${escapeHtml(error.message)}</div>`;
  }
}

function checkEquivalence() {
  const regex1 = $('equivRegex1').value.trim();
  const regex2 = $('equivRegex2').value.trim();

  if (!regex1 || !regex2) {
    $('equivOutput').innerHTML = '<div class="pill status-bad">Please enter both regular expressions.</div>';
    return;
  }

  try {
    const result = areEquivalent(regex1, regex2);
    $('equivOutput').innerHTML = renderEquivalenceOutput(regex1, regex2, result);
  } catch (error) {
    $('equivOutput').innerHTML = `<div class="pill status-bad">Error: ${escapeHtml(error.message)}</div>`;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.inline-palette').forEach(bindPaletteToolbar);
  document.querySelectorAll('[data-palette-token]').forEach(button => {
    button.addEventListener('click', () => {
      const token = button.dataset.paletteToken ?? '';
      const active = document.activeElement;
      if (active instanceof HTMLInputElement && active.type === 'text') {
        insertAtCursor(active, token);
      }
    });
  });

  $('generateBtn').addEventListener('click', generateStringsFromRegex);
  $('equivBtn').addEventListener('click', checkEquivalence);

  $('generateRegex').addEventListener('keydown', event => {
    if (event.key === 'Enter') generateStringsFromRegex();
  });
  $('equivRegex1').addEventListener('keydown', event => {
    if (event.key === 'Enter') checkEquivalence();
  });
  $('equivRegex2').addEventListener('keydown', event => {
    if (event.key === 'Enter') checkEquivalence();
  });

  // Generate module reset
  document.getElementById('generateResetBtn').addEventListener('click', () => {
    document.getElementById('generateRegex').value = '';
    document.getElementById('maxLen').value = '4';
    document.getElementById('generateOutput').textContent = 'Your generated strings will appear here.';
    document.getElementById('generateOutput').className = 'output-panel muted-box';
    document.getElementById('generateResetBtn').style.display = 'none';
  });

  // Equivalence module reset
  document.getElementById('equivResetBtn').addEventListener('click', () => {
    document.getElementById('equivRegex1').value = '';
    document.getElementById('equivRegex2').value = '';
    document.getElementById('equivOutput').textContent = 'Equivalence result will appear here.';
    document.getElementById('equivOutput').className = 'output-panel muted-box';
    document.getElementById('equivResetBtn').style.display = 'none';
  });

  // Show generate reset button when Generate btn is clicked
  document.getElementById('generateBtn').addEventListener('click', () => {
    document.getElementById('generateResetBtn').style.display = 'inline-block';
  });

  // Show equiv reset button when Check equivalence btn is clicked
  document.getElementById('equivBtn').addEventListener('click', () => {
    document.getElementById('equivResetBtn').style.display = 'inline-block';
  });
});
