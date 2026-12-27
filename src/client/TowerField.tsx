import type { CSSProperties } from 'react'
import { HOLD_MS, PLATFORM, TARGET_HEIGHT } from '../shared/towers.ts'
import { AnimalPicture } from './AnimalPicture.tsx'
import fieldStyles from './Field.module.css'
import { Squares } from './Squares.tsx'
import { useAppSelector } from './store.ts'
import styles from './TowerField.module.css'
import { useControls } from './useControls.ts'
import { previewView } from './view.ts'

const PLACES = {
  '--platform-x': PLATFORM.x,
  '--platform-y': PLATFORM.y,
  '--platform-width': PLATFORM.width,
  '--line-y': PLATFORM.y - TARGET_HEIGHT,
} as CSSProperties

/** The player's own tower, next piece and height. */
export const TowerField = () => {
  const tower = useAppSelector((state) => state.tower.own)
  const isRunning = useAppSelector((state) => state.room.room?.isRunning ?? false)
  useControls(isRunning && tower !== null)

  return (
    <div className={fieldStyles.field}>
      <div className={fieldStyles.board}>
        <div className={styles.sky} role="img" aria-label="Your tower" style={PLACES}>
          <div className={styles.line} />
          <div className={styles.platform} />
          {tower?.pieces.map(({ id, ...place }) => (
            <AnimalPicture key={id} {...place} isSmooth />
          ))}
        </div>
      </div>
      <div className={fieldStyles.side}>
        <div className={fieldStyles.box}>
          <h3>Next</h3>
          <Squares label="Next piece" {...previewView(tower?.nextKind ?? null)} />
        </div>
        <div className={fieldStyles.box}>
          <h3 id="height">Height</h3>
          <p className={fieldStyles.score} aria-labelledby="height">
            {(tower?.height ?? 0).toFixed(1)} / {TARGET_HEIGHT}
          </p>
          {isRunning && tower !== null && tower.holdMs > 0 && (
            <p>Hold on! {(Math.max(0, HOLD_MS - tower.holdMs) / 1000).toFixed(1)} s</p>
          )}
        </div>
      </div>
    </div>
  )
}
