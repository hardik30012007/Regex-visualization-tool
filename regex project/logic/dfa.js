import { epsilonClosure } from './nfa.js';

const DEAD = '__DEAD__';

function setKey(set) {
  if (!set.size) return DEAD;
  return [...set].map(state => state.id).sort((a, b) => a - b).join(',');
}

function move(states, symbol) {
  const result = new Set();
  for (const state of states) {
    const targets = state.transitions[symbol];
    if (targets) {
      for (const target of targets) result.add(target);
    }
  }
  return result;
}

function collectAlphabet(nfa) {
  const alphabet = new Set();
  const seen = new Set();
  const queue = [nfa.start];

  while (queue.length) {
    const state = queue.shift();
    if (seen.has(state)) continue;
    seen.add(state);

    for (const sym of Object.keys(state.transitions)) {
      alphabet.add(sym);
      for (const target of state.transitions[sym]) queue.push(target);
    }

    for (const target of state.epsilonTransitions) queue.push(target);
  }

  return [...alphabet].sort((a, b) => a.localeCompare(b));
}

export function nfaToDFA(nfa) {
  const alphabet = collectAlphabet(nfa);
  const startClosure = epsilonClosure([nfa.start]);
  const start = setKey(startClosure);

  const stateMap = new Map([[start, startClosure]]);
  const transitions = new Map();
  const accept = new Set();
  const visited = new Set();
  const worklist = [start];
  let deadUsed = false;

  while (worklist.length) {
    const current = worklist.shift();
    if (visited.has(current)) continue;
    visited.add(current);

    const nfaStates = stateMap.get(current) ?? new Set();
    if ([...nfaStates].some(state => state.isAccept)) {
      accept.add(current);
    }

    const row = new Map();
    transitions.set(current, row);

    for (const sym of alphabet) {
      const nextClosure = epsilonClosure(move(nfaStates, sym));
      const next = setKey(nextClosure);
      row.set(sym, next);

      if (next === DEAD) {
        deadUsed = true;
        continue;
      }

      if (!stateMap.has(next)) {
        stateMap.set(next, nextClosure);
        worklist.push(next);
      } else if (!visited.has(next) && !worklist.includes(next)) {
        worklist.push(next);
      }
    }
  }

  if (deadUsed) {
    const deadRow = new Map();
    for (const sym of alphabet) deadRow.set(sym, DEAD);
    transitions.set(DEAD, deadRow);
    visited.add(DEAD);
  }

  return {
    states: new Set(visited),
    alphabet,
    transitions,
    start,
    accept,
  };
}

export { DEAD, setKey, move, collectAlphabet };
