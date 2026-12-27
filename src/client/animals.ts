import type { PieceKind } from '../shared/pieces.ts'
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
