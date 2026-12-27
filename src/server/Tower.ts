import RAPIER from '@dimforge/rapier2d-compat'
import { BOARD_HEIGHT, BOARD_WIDTH } from '../shared/board.ts'
import { type PieceKind, type Rotation, boxSize, pieceCells, spawnPiece } from '../shared/pieces.ts'
import type { Input, TowerPiece, TowerState } from '../shared/protocol.ts'
import { HOLD_MS, PLATFORM } from '../shared/towers.ts'
import type { PieceSequence } from './PieceSequence.ts'

// The physics engine is WebAssembly, which has to be loaded once before use.
await RAPIER.init()

export const TOWER_TICK_MS = 50
const STEPS_PER_TICK = 3
const GRAVITY = 20
/** Squares a guided piece falls per tick. */
const FALL_PER_TICK = 0.2
/** Guided pieces move this little at a time, so they stop right where they touch. */
const PRECISION = 0.05
/** Slightly smaller than a square, so that neighbours do not catch on each other. */
const HALF_CELL = 0.49
const CELL = new RAPIER.Cuboid(HALF_CELL, HALF_CELL)

/** The piece the player steers. It ignores physics until it touches something. */
type Guided = { id: number; kind: PieceKind; x: number; y: number; turns: number }
type Loose = { id: number; kind: PieceKind; body: RAPIER.RigidBody; angle: number }

const round = (value: number, decimals: number) => Number(value.toFixed(decimals))

/** Centres of the four cells, measured from the centre of the piece's box. */
const cellOffsets = (kind: PieceKind, rotation: Rotation = 0) => {
  const toCentre = 0.5 - boxSize(kind) / 2
  return pieceCells({ kind, rotation, x: 0, y: 0 }).map(({ x, y }) => ({
    x: x + toCentre,
    y: y + toCentre,
  }))
}

/** One player's tower: a small physics world with a platform and the pieces dropped on it. */
export class Tower {
  readonly #sequence: PieceSequence
  readonly #world: RAPIER.World
  #loose: Loose[] = []
  #guided: Guided
  #holdMs = 0
  #state: TowerState

  constructor(sequence: PieceSequence) {
    this.#sequence = sequence
    this.#world = new RAPIER.World({ x: 0, y: GRAVITY })
    this.#world.timestep = TOWER_TICK_MS / 1000 / STEPS_PER_TICK
    this.#world.createCollider(
      RAPIER.ColliderDesc.cuboid(PLATFORM.width / 2, 0.5)
        .setTranslation(PLATFORM.x + PLATFORM.width / 2, PLATFORM.y + 0.5)
        .setFriction(1),
    )
    this.#world.step()
    this.#guided = this.#spawn(0)
    this.#state = this.#describe()
  }

  /** What the player sees. Still available after `free`. */
  get state(): TowerState {
    return this.#state
  }

  get hasHeld(): boolean {
    return this.#holdMs >= HOLD_MS
  }

  tick(targetHeight: number): void {
    for (let i = 0; i < STEPS_PER_TICK; i++) this.#world.step()
    this.#dropLost()
    if (this.#overlaps(this.#guided)) this.#yieldToTower()
    else this.#advance(FALL_PER_TICK)
    this.#holdMs = this.#height() >= targetHeight ? this.#holdMs + TOWER_TICK_MS : 0
    this.#state = this.#describe()
  }

  apply(input: Input): void {
    const { x, turns } = this.#guided
    switch (input) {
      case 'left':
        this.#moveIfFree({ ...this.#guided, x: x - 0.5 })
        break
      case 'right':
        this.#moveIfFree({ ...this.#guided, x: x + 0.5 })
        break
      case 'rotate':
        this.#moveIfFree({ ...this.#guided, turns: turns + 1 })
        break
      case 'softDrop':
        this.#advance(1)
        break
      case 'hardDrop':
        this.#advance(Infinity)
        break
    }
    this.#state = this.#describe()
  }

  /** WebAssembly memory is not garbage collected. */
  free(): void {
    this.#world.free()
  }

  /**
   * Pieces enter just above the field, from the left and the right in turn. They would miss the
   * platform by themselves: from the middle, a tower could be built without touching a key.
   */
  #spawn(id: number): Guided {
    const kind = this.#sequence.at(id)
    const x = id % 2 === 0 ? 0 : BOARD_WIDTH - boxSize(kind)
    return { id, kind, x, y: spawnPiece(kind, BOARD_WIDTH).y - 2, turns: 0 }
  }

  #cells({ kind, x, y, turns }: Guided) {
    const half = boxSize(kind) / 2
    return cellOffsets(kind, (turns % 4) as Rotation).map((cell) => ({
      x: cell.x + x + half,
      y: cell.y + y + half,
    }))
  }

  #overlaps(piece: Guided): boolean {
    return this.#cells(piece).some(
      (centre) => this.#world.intersectionWithShape(centre, 0, CELL) !== null,
    )
  }

  #moveIfFree(moved: Guided): void {
    const isInside = this.#cells(moved).every(({ x }) => x >= 0.5 && x <= BOARD_WIDTH - 0.5)
    if (isInside && !this.#overlaps(moved)) this.#guided = moved
  }

  /** Moves the guided piece down until it touches something or falls past the platform. */
  #advance(distance: number): void {
    if (this.#overlaps(this.#guided)) return
    for (let moved = 0; moved < distance; moved += PRECISION) {
      const lower = { ...this.#guided, y: this.#guided.y + PRECISION }
      if (this.#overlaps(lower)) return this.#release()
      this.#guided = lower
      if (lower.y > BOARD_HEIGHT) {
        this.#guided = this.#spawn(lower.id + 1)
        return
      }
    }
  }

  /**
   * The tower moved into the guided piece. Releasing it while they overlap makes the physics
   * engine push them apart violently, so it is first raised clear if a small lift is enough.
   */
  #yieldToTower(): void {
    // Still entering: wait for whatever is flying past.
    if (this.#guided.y < 0) return
    const { y } = this.#guided
    for (let lift = PRECISION; lift <= 1; lift += PRECISION) {
      const raised = { ...this.#guided, y: y - lift }
      if (!this.#overlaps(raised)) {
        this.#guided = raised
        break
      }
    }
    this.#release()
  }

  /** Hands the guided piece over to physics, and brings in the next one. */
  #release(): void {
    const { id, kind, x, y, turns } = this.#guided
    const half = boxSize(kind) / 2
    const angle = (turns * Math.PI) / 2
    const body = this.#world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x + half, y + half)
        .setRotation(angle)
        .setAngularDamping(0.5),
    )
    cellOffsets(kind).forEach((cell) => {
      const collider = RAPIER.ColliderDesc.cuboid(HALF_CELL, HALF_CELL)
      this.#world.createCollider(collider.setTranslation(cell.x, cell.y).setFriction(1), body)
    })
    // Without a step, the next piece could not feel this one yet.
    this.#world.step()
    this.#loose.push({ id, kind, body, angle })
    this.#guided = this.#spawn(id + 1)
  }

  /** A removed body must never be touched again, so it leaves the list first. */
  #dropLost(): void {
    const isLost = ({ body }: Loose) => body.translation().y > BOARD_HEIGHT + 3
    const lost = this.#loose.filter(isLost)
    this.#loose = this.#loose.filter((piece) => !lost.includes(piece))
    lost.forEach(({ body }) => this.#world.removeRigidBody(body))
  }

  /** From the platform to the highest corner of any loose piece. */
  #height(): number {
    const tops = this.#loose.flatMap(({ kind, body }) => {
      const { y } = body.translation()
      const sin = Math.sin(body.rotation())
      const cos = Math.cos(body.rotation())
      const reach = HALF_CELL * (Math.abs(sin) + Math.abs(cos))
      return cellOffsets(kind).map((cell) => y + cell.x * sin + cell.y * cos - reach)
    })
    return Math.max(0, PLATFORM.y - Math.min(PLATFORM.y, ...tops))
  }

  #describe(): TowerState {
    const { id, kind, x, y, turns } = this.#guided
    return {
      pieces: [...this.#loose.map((piece) => this.#place(piece)), {
        id,
        kind,
        x,
        y: round(y, 2),
        rotation: turns,
      }],
      nextKind: this.#sequence.at(id + 1),
      height: round(this.#height(), 1),
      holdMs: this.#holdMs,
    }
  }

  #place(piece: Loose): TowerPiece {
    const { id, kind, body } = piece
    // Physics gives angles between -180 and 180 degrees. Adding up the changes instead avoids a
    // jump from one end to the other, which would look like a full spin.
    const change = body.rotation() - piece.angle
    piece.angle += Math.atan2(Math.sin(change), Math.cos(change))
    const centre = body.translation()
    const half = boxSize(kind) / 2
    return {
      id,
      kind,
      x: round(centre.x - half, 3),
      y: round(centre.y - half, 3),
      rotation: round(piece.angle / (Math.PI / 2), 3),
    }
  }
}
