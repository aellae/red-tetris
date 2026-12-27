import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout, so it can't scroll. Like new browsers, this returns a promise.
vi.stubGlobal('scrollTo', () => Promise.resolve())

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})
