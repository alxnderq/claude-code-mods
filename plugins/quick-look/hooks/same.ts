/**
 * Whether what a poll found is what is held already: an equal write would redraw for nothing.
 * Give it the value read from `$.state`, never a copy of the last write: `/clear` empties every value
 * while the module goes on, and a copy would say nothing changed.
 */
export const isSame = (held: unknown, next: unknown): boolean => JSON.stringify(held) === JSON.stringify(next)
