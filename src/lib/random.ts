/** Fisher–Yates shuffle. Returns a new array; never mutates the input. */
export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffled [0, 1, …, length - 1] that is guaranteed not to stay in the original
 * order when there is more than one player. Used for both the role reveal order
 * and the "who describes first" order, so neither can be mistaken for the order
 * players were added in the setup list.
 */
export function shuffledIndices(length: number): number[] {
  const identity = Array.from({ length }, (_, index) => index);
  if (length <= 1) return identity;
  for (let attempt = 0; attempt < 16; attempt++) {
    const order = shuffled(identity);
    if (order.some((value, position) => value !== position)) return order;
  }
  // Unreachable in practice; rotating is always a different order when length > 1.
  return [...identity.slice(1), ...identity.slice(0, 1)];
}

export function pickRandom<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list');
  return items[Math.floor(Math.random() * items.length)];
}

export function randomIndex(length: number): number {
  if (length <= 0) throw new Error('Cannot pick an index from an empty list');
  return Math.floor(Math.random() * length);
}
