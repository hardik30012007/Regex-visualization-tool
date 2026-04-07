function reachableStates({ start, transitions, alphabet }) {
  const visited = new Set([start]);
  const queue = [start];

  while (queue.length) {
    const state = queue.shift();
    const row = transitions.get(state);
    if (!row) continue;

    for (const sym of alphabet) {
      const next = row.get(sym);
      if (next !== undefined && !visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  return visited;
}

function buildStateToBlock(partition) {
  const map = new Map();
  partition.forEach((block, index) => {
    for (const state of block) map.set(state, index);
  });
  return map;
}

function signature(state, alphabet, transitions, stateToBlock) {
  const row = transitions.get(state);
  return alphabet.map(sym => {
    const next = row ? row.get(sym) : undefined;
    return `${sym}:${next !== undefined && stateToBlock.has(next) ? stateToBlock.get(next) : -1}`;
  }).join('|');
}

function splitBlock(block, alphabet, transitions, stateToBlock) {
  const groups = new Map();
  for (const state of block) {
    const sig = signature(state, alphabet, transitions, stateToBlock);
    if (!groups.has(sig)) groups.set(sig, new Set());
    groups.get(sig).add(state);
  }
  return [...groups.values()];
}

function buildMinimizedDFA(partition, origDFA) {
  const { alphabet, transitions, start, accept } = origDFA;
  const blockIds = partition.map(block => [...block].sort().join('|'));
  const stateToMin = new Map();

  partition.forEach((block, i) => {
    for (const state of block) stateToMin.set(state, blockIds[i]);
  });

  const newStart = stateToMin.get(start);
  const newAccept = new Set();
  partition.forEach((block, i) => {
    if ([...block].some(state => accept.has(state))) {
      newAccept.add(blockIds[i]);
    }
  });

  const newTransitions = new Map();
  partition.forEach((block, i) => {
    const representative = [...block][0];
    const row = transitions.get(representative);
    const newRow = new Map();

    for (const sym of alphabet) {
      const next = row ? row.get(sym) : undefined;
      if (next !== undefined && stateToMin.has(next)) {
        newRow.set(sym, stateToMin.get(next));
      }
    }

    newTransitions.set(blockIds[i], newRow);
  });

  return {
    states: new Set(blockIds),
    alphabet,
    transitions: newTransitions,
    start: newStart,
    accept: newAccept,
  };
}

export function minimizeDFA(dfa) {
  const reachable = reachableStates(dfa);
  const liveStates = [...dfa.states].filter(state => reachable.has(state));

  const accepting = liveStates.filter(state => dfa.accept.has(state));
  const nonAccepting = liveStates.filter(state => !dfa.accept.has(state));

  let partition = [];
  if (accepting.length) partition.push(new Set(accepting));
  if (nonAccepting.length) partition.push(new Set(nonAccepting));

  let changed = true;
  while (changed) {
    changed = false;
    const stateToBlock = buildStateToBlock(partition);
    const nextPartition = [];

    for (const block of partition) {
      const subBlocks = splitBlock(block, dfa.alphabet, dfa.transitions, stateToBlock);
      if (subBlocks.length > 1) changed = true;
      nextPartition.push(...subBlocks);
    }

    partition = nextPartition;
  }

  return buildMinimizedDFA(partition, dfa);
}
