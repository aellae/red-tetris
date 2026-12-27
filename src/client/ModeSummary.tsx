import type { ReactNode } from 'react'
import type { GameMode } from '../shared/protocol.ts'
import cardStyles from './Card.module.css'
import { ModeBadge } from './ModeBadge.tsx'
import styles from './ModeSummary.module.css'
import { MODE_TEXTS } from './modes.ts'

type Props = Readonly<{ mode: GameMode; heading: ReactNode; children?: ReactNode }>

/** The mode being played, or about to be. */
export const ModeSummary = ({ mode, heading, children }: Props) => (
  <section className={cardStyles.card}>
    <div className={styles.mode}>
      <ModeBadge mode={mode} />
      {heading}
    </div>
    <p className={cardStyles.note}>{MODE_TEXTS[mode].description}</p>
    {children}
  </section>
)
