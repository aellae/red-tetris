import { INPUTS } from '../shared/protocol.ts'
import { CONTROLS } from './controls.ts'
import cardStyles from './Card.module.css'
import styles from './KeyLegend.module.css'

/** Which key does what. CSS hides it on touch screens, which show buttons instead. */
export const KeyLegend = () => (
  <section className={`${cardStyles.card} ${styles.legend}`} aria-labelledby="keys">
    <h3 id="keys">Keys</h3>
    <dl className={styles.keys}>
      {INPUTS.map((input) => (
        <div key={input} className={styles.row}>
          <dt>
            <kbd className={styles.key}>{CONTROLS[input].key}</kbd>
          </dt>
          <dd>{CONTROLS[input].label}</dd>
        </div>
      ))}
    </dl>
  </section>
)
