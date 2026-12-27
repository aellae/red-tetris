const KEY = 'player-name'

/** The name last used in the join form on this browser, or nothing. */
export const loadName = (): string => {
  try {
    return window.localStorage.getItem(KEY) ?? ''
  } catch {
    // The browser can block storage. The player then types the name again.
    return ''
  }
}

export const saveName = (name: string) => {
  try {
    window.localStorage.setItem(KEY, name)
  } catch {
    // As above: joining matters more than remembering the name.
  }
}
