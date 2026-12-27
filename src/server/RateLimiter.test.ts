import { expect, it } from 'vitest'
import { RateLimiter } from './RateLimiter.ts'

it('allows a burst, then only as many as time gives back', () => {
  let now = 0
  const limiter = new RateLimiter(10, () => now)
  const allowed = (tries: number) =>
    Array.from({ length: tries }, () => limiter.allows()).filter(Boolean).length

  expect(allowed(50)).toBe(10)
  now += 500
  expect(allowed(50)).toBe(5)
  // A long pause does not add up to a bigger burst.
  now += 60_000
  expect(allowed(50)).toBe(10)
})
