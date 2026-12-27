import { useState } from 'react'
import { useParams } from 'react-router'
import buttonStyles from './Button.module.css'
import cardStyles from './Card.module.css'
import styles from './Invite.module.css'

/** A link to this room. It opens the join form, because everyone needs a name of their own. */
export const Invite = ({ isPublic }: { isPublic: boolean }) => {
  const { room = '' } = useParams()
  const [isCopied, setIsCopied] = useState(false)
  const link = `${window.location.origin}/?room=${encodeURIComponent(room)}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setIsCopied(true)
    } catch {
      // The browser can refuse. The link is still there to copy by hand.
      setIsCopied(false)
    }
  }

  return (
    <section className={cardStyles.card} aria-labelledby="invite">
      <h3 id="invite">Invite friends</h3>
      <p className={cardStyles.note}>
        {isPublic
          ? 'Public room: anyone can find it on the home page.'
          : 'Private room: only people with the link or the room name can join.'}
      </p>
      {/* A field and not a link, because following it would leave the room. */}
      <input
        className={styles.link}
        aria-label="Link to this room"
        readOnly
        value={link}
        onFocus={(event) => event.currentTarget.select()}
      />
      {/* Browsers only offer the clipboard over HTTPS and on localhost. */}
      {'clipboard' in navigator && (
        <button type="button" className={buttonStyles.quiet} onClick={() => void copy()}>
          {isCopied ? 'Copied!' : 'Copy link'}
        </button>
      )}
    </section>
  )
}
