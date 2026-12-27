import type { ReactNode } from 'react'
import styles from './RadioOption.module.css'

type Props = Readonly<{
  /** Only one option of a group can be picked. */
  group: string
  name: string
  description: string
  /** Shown after the text. */
  picture?: ReactNode
  isChecked: boolean
  onPick: () => void
}>

export const RadioOption = ({
  group,
  name,
  description,
  picture,
  isChecked,
  onPick,
}: Props) => (
  <label className={styles.option}>
    <input type="radio" name={group} checked={isChecked} onChange={onPick} />
    <span>
      <strong>{name}</strong>
      <br />
      {description}
    </span>
    {picture}
  </label>
)
