/** Random numbers with the helpers the games use. */
export function createDice(random = Math.random) {
  return {
    random,
    rand: (min, max) => min + random() * (max - min),
    pick: (list) => list[Math.floor(random() * list.length)],
  }
}

/** Repeatable numbers in [0, 1): the same text always gives the same ones. */
function seeded(text) {
  let state = 2166136261
  for (const letter of text) state = Math.imul(state ^ letter.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const looseDice = createDice()

/**
 * Hands out dice by name. With a seed, each name always rolls the same
 * numbers, whatever the other names do. Without one, everything is random.
 */
export function diceFor(seed) {
  return seed == null ? () => looseDice : (name) => createDice(seeded(`${seed}/${name}`))
}
