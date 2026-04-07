let stateCounter = 0;

export class State {
  constructor(isAccept = false) {
    this.id = stateCounter++;
    this.isAccept = isAccept;
    this.transitions = {}; // symbol -> State[]
    this.epsilonTransitions = [];
  }

  addTransition(symbol, target) {
    if (!this.transitions[symbol]) {
      this.transitions[symbol] = [];
    }
    this.transitions[symbol].push(target);
  }

  addEpsilon(target) {
    this.epsilonTransitions.push(target);
  }
}

export class NFA {
  constructor(start, accept) {
    this.start = start;
    this.accept = accept;
  }
}

function resetStateCounter() {
  stateCounter = 0;
}

function symbolNFA(symbol) {
  const start = new State();
  const accept = new State(true);
  start.addTransition(symbol, accept);
  return new NFA(start, accept);
}

function epsilonNFA() {
  const start = new State();
  const accept = new State(true);
  start.addEpsilon(accept);
  return new NFA(start, accept);
}

function concatNFA(left, right) {
  left.accept.isAccept = false;
  left.accept.addEpsilon(right.start);
  return new NFA(left.start, right.accept);
}

function unionNFA(left, right) {
  const start = new State();
  const accept = new State(true);
  start.addEpsilon(left.start);
  start.addEpsilon(right.start);
  left.accept.isAccept = false;
  right.accept.isAccept = false;
  left.accept.addEpsilon(accept);
  right.accept.addEpsilon(accept);
  return new NFA(start, accept);
}

function starNFA(nfa) {
  const start = new State();
  const accept = new State(true);
  start.addEpsilon(nfa.start);
  start.addEpsilon(accept);
  nfa.accept.isAccept = false;
  nfa.accept.addEpsilon(nfa.start);
  nfa.accept.addEpsilon(accept);
  return new NFA(start, accept);
}

export function buildNFA(postfix) {
  resetStateCounter();
  const stack = [];

  for (const token of postfix) {
    switch (token) {
      case '.': {
        if (stack.length < 2) throw new Error('Invalid regex');
        const right = stack.pop();
        const left = stack.pop();
        stack.push(concatNFA(left, right));
        break;
      }
      case '+': {
        if (stack.length < 2) throw new Error('Invalid regex');
        const right = stack.pop();
        const left = stack.pop();
        stack.push(unionNFA(left, right));
        break;
      }
      case '*': {
        if (stack.length < 1) throw new Error('Invalid regex');
        stack.push(starNFA(stack.pop()));
        break;
      }
      case 'ε': {
        stack.push(epsilonNFA());
        break;
      }
      default: {
        stack.push(symbolNFA(token));
      }
    }
  }

  if (stack.length !== 1) {
    throw new Error('Invalid regex');
  }

  return stack[0];
}

export function epsilonClosure(states) {
  const closure = new Set(states);
  const worklist = [...states];

  while (worklist.length) {
    const state = worklist.pop();
    for (const next of state.epsilonTransitions) {
      if (!closure.has(next)) {
        closure.add(next);
        worklist.push(next);
      }
    }
  }

  return closure;
}

export function match(nfa, input) {
  let current = epsilonClosure([nfa.start]);
  for (const ch of input) {
    const next = [];
    for (const state of current) {
      const targets = state.transitions[ch];
      if (targets) next.push(...targets);
    }
    if (!next.length) return false;
    current = epsilonClosure(next);
  }
  return [...current].some(state => state.isAccept);
}

export function generateStrings(nfa, maxLen = 4) {
  const accepted = new Set();
  const visited = new Set();
  const queue = [];

  const keyFor = (states, str) => {
    const ids = [...states].map(state => state.id).sort((a, b) => a - b).join(',');
    return `${ids}|${str}`;
  };

  const start = epsilonClosure([nfa.start]);
  queue.push({ states: start, str: '' });
  visited.add(keyFor(start, ''));

  while (queue.length) {
    const { states, str } = queue.shift();

    if ([...states].some(state => state.isAccept)) {
      accepted.add(str);
    }

    if (str.length >= maxLen) continue;

    const symbols = new Set();
    for (const state of states) {
      for (const sym of Object.keys(state.transitions)) {
        symbols.add(sym);
      }
    }

    for (const sym of symbols) {
      const nextStates = [];
      for (const state of states) {
        const targets = state.transitions[sym];
        if (targets) nextStates.push(...targets);
      }
      if (!nextStates.length) continue;

      const closure = epsilonClosure(nextStates);
      const nextStr = str + sym;
      const key = keyFor(closure, nextStr);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ states: closure, str: nextStr });
      }
    }
  }

  return [...accepted].sort((a, b) => a.localeCompare(b));
}
