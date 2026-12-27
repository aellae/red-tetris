import type { CSSProperties } from 'react'
import { PIECE_KINDS } from '../shared/pieces.ts'
import styles from './Title.module.css'

const WORDS = ['Red', 'Tetris']

/** The name of the game, one block per letter. Screen readers get it as plain words. */
export const Title = ({ isLarge = false }: { isLarge?: boolean }) => (
  <h1
    className={isLarge ? `${styles.title} ${styles.large}` : styles.title}
    aria-label={WORDS.join(' ')}
  >
    {WORDS.map((word, start) => (
      <span key={word} className={styles.word} aria-hidden="true">
        {[...word].map((letter, i) => {
          const kind = PIECE_KINDS[(start * 3 + i) % PIECE_KINDS.length]
          return (
            <span
              key={i}
              className={styles.letter}
              style={{ '--fill': `var(--fill-${kind})` } as CSSProperties}
            >
              {letter.toUpperCase()}
            </span>
          )
        })}
      </span>
    ))}
  </h1>
)
