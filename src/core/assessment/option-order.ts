export type OptionLetter = "A" | "B" | "C" | "D";

/**
 * Display position → authored letter. `order[0]` is the authored option shown as "A",
 * `order[1]` the one shown as "B", and so on. Keys and rationales are always authored
 * against the authored letters; only the server ever translates between the two.
 */
export type OptionOrder = readonly [OptionLetter, OptionLetter, OptionLetter, OptionLetter];

const LETTERS: readonly OptionLetter[] = ["A", "B", "C", "D"];

function hashSeed(seed: string): number {
  // FNV-1a 32-bit
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function mulberry32(initial: number): () => number {
  let state = initial >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(seed: string): OptionOrder {
  const random = mulberry32(hashSeed(seed));
  const letters = [...LETTERS];
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = letters[i] as OptionLetter;
    const b = letters[j] as OptionLetter;
    letters[i] = b;
    letters[j] = a;
  }
  return letters as unknown as OptionOrder;
}

/**
 * Deterministic seeded permutation of A–D. When `previous` is supplied (a retake of the
 * same item) the result is guaranteed to differ from it.
 */
export function createOptionOrder(seed: string, previous?: OptionOrder): OptionOrder {
  let candidate = shuffled(seed);
  let attempt = 0;
  while (previous && candidate.join("") === previous.join("")) {
    attempt += 1;
    candidate = shuffled(`${seed}#${attempt}`);
  }
  return candidate;
}

export function authoredLetterAt(order: OptionOrder, display: OptionLetter): OptionLetter {
  return order[LETTERS.indexOf(display)] as OptionLetter;
}

export function displayLetterOf(order: OptionOrder, authored: OptionLetter): OptionLetter {
  return LETTERS[order.indexOf(authored)] as OptionLetter;
}

export function isOptionLetter(value: unknown): value is OptionLetter {
  return value === "A" || value === "B" || value === "C" || value === "D";
}

export function isOptionOrder(value: unknown): value is OptionOrder {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every(isOptionLetter) &&
    new Set(value).size === 4
  );
}
