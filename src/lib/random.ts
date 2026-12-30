function randomUint32(): number | null {
  if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') {
    return null;
  }
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] ?? 0;
}

/** Uniform integer in [0, length) using rejection sampling (no modulo bias). */
export function randomIndex(length: number): number {
  if (!Number.isInteger(length) || length <= 0) {
    throw new Error('Cannot pick an index from an empty list');
  }
  if (length === 1) return 0;
  const range = 0x100000000;
  const limit = Math.floor(range / length) * length;
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const value = randomUint32();
    if (value === null) return Math.floor(Math.random() * length);
    if (value < limit) return value % length;
  }
  return Math.floor(Math.random() * length);
}

/** Fisher–Yates shuffle. Returns a new array; never mutates the input. */
export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffled [0, 1, …, length - 1] that is guaranteed not to stay in the original
 * order when there is more than one player.
 */
export function shuffledIndices(length: number): number[] {
  const identity = Array.from({ length }, (_, index) => index);
  if (length <= 1) return identity;
  for (let attempt = 0; attempt < 16; attempt++) {
    const order = shuffled(identity);
    if (order.some((value, position) => value !== position)) return order;
  }
  return [...identity.slice(1), ...identity.slice(0, 1)];
}

export function pickRandom<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error('Cannot pick from an empty list');
  return items[randomIndex(items.length)] as T;
}
