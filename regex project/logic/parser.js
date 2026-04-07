const BINARY_PRECEDENCE = {
  '+': 1,
  '.': 2,
};

const BINARY_OPERATORS = new Set(['+', '.']);
const UNARY_OPERATORS = new Set(['*']);

function isLiteral(token) {
  return /^[a-zA-Z0-9]$/.test(token);
}

function tokenize(regex) {
  if (typeof regex !== 'string' || regex.trim() === '') {
    throw new Error('Regex is empty');
  }

  const tokens = [];
  for (const ch of regex.replace(/\s+/g, '')) {
    if (ch === 'ε' || ch === '(' || ch === ')' || ch === '+' || ch === '*' || isLiteral(ch)) {
      tokens.push(ch);
    } else {
      throw new Error(`Unsupported character: ${ch}`);
    }
  }
  return tokens;
}

function needsConcat(left, right) {
  const leftCanConcat = isLiteral(left) || left === 'ε' || left === ')' || left === '*';
  const rightCanConcat = isLiteral(right) || right === 'ε' || right === '(';
  return leftCanConcat && rightCanConcat;
}

function insertConcatenation(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const current = tokens[i];
    out.push(current);
    const next = tokens[i + 1];
    if (next !== undefined && needsConcat(current, next)) {
      out.push('.');
    }
  }
  return out;
}

export function toPostfix(regex) {
  const tokens = insertConcatenation(tokenize(regex));
  const output = [];
  const ops = [];
  let expectOperand = true;

  for (const token of tokens) {
    if (isLiteral(token) || token === 'ε') {
      if (!expectOperand) {
        throw new Error('Missing operator between expressions');
      }
      output.push(token);
      expectOperand = false;
      continue;
    }

    if (token === '(') {
      if (!expectOperand) {
        throw new Error('Missing operator before "("');
      }
      ops.push(token);
      expectOperand = true;
      continue;
    }

    if (token === ')') {
      if (expectOperand) {
        throw new Error('Missing operand before ")"');
      }
      while (ops.length && ops[ops.length - 1] !== '(') {
        output.push(ops.pop());
      }
      if (!ops.length) {
        throw new Error('Unbalanced parentheses');
      }
      ops.pop();
      expectOperand = false;
      continue;
    }

    if (token === '*') {
      if (expectOperand) {
        throw new Error('"*" must follow an expression');
      }
      output.push(token);
      expectOperand = false;
      continue;
    }

    if (BINARY_OPERATORS.has(token)) {
      if (expectOperand) {
        throw new Error(`Operator "${token}" is missing a left operand`);
      }
      while (
        ops.length &&
        ops[ops.length - 1] !== '(' &&
        BINARY_PRECEDENCE[ops[ops.length - 1]] >= BINARY_PRECEDENCE[token]
      ) {
        output.push(ops.pop());
      }
      ops.push(token);
      expectOperand = true;
      continue;
    }

    throw new Error(`Unsupported token: ${token}`);
  }

  if (expectOperand) {
    throw new Error('Expression cannot end with an operator');
  }

  while (ops.length) {
    const op = ops.pop();
    if (op === '(') {
      throw new Error('Unbalanced parentheses');
    }
    output.push(op);
  }

  return output.join('');
}
