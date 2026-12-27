import { PIECE_KINDS, type PieceKind } from '../shared/pieces.ts'
import crocodile from './animals/I.png'
import elephant from './animals/J.png'
import giraffe from './animals/L.png'
import rabbit from './animals/O.png'
import duck from './animals/S.png'
import fox from './animals/T.png'
import dinosaur from './animals/Z.png'

/** Drawn as the piece spawns. CSS turns them for the other rotations. */
export const ANIMALS: Readonly<Record<PieceKind, string>> = {
  I: crocodile,
  J: elephant,
  L: giraffe,
  O: rabbit,
  S: duck,
  T: fox,
  Z: dinosaur,
}

/** Each player's animal. It only depends on their place in the list, so everybody sees the same. */
export const animalOf = (players: readonly { name: string }[], name: string): PieceKind => {
  // Not found for a moment, when a player leaves and the room is updated before their field.
  const index = Math.max(0, players.findIndex((player) => player.name === name))
  return PIECE_KINDS[index % PIECE_KINDS.length]!
}
