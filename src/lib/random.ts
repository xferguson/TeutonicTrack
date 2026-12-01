/** Returns a number in [0, 1), like Math.random; injected so order is testable. */
export type Random = () => number;

/** A shuffled copy (Fisher-Yates); the input is never mutated. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
