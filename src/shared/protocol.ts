export const INPUTS = ['left', 'right', 'rotate', 'softDrop', 'hardDrop'] as const
export type Input = (typeof INPUTS)[number]
