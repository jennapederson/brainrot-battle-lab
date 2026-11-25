import 'server-only'
import {timingSafeEqual} from 'node:crypto'
import {cookies} from 'next/headers'
import {requiredEnv} from './sanity'

/**
 * The presenter's phone gets a cookie once, from /stage/join?key=…, so its
 * card taps control the stage. Anyone else who taps a card just sees the
 * character. Fine for a local demo; revisit before hosting.
 */
export const PRESENTER_COOKIE = 'presenter'

export function isPresenterKey(value: string | undefined): boolean {
  if (!value) return false
  const expected = Buffer.from(requiredEnv('PRESENTER_KEY'))
  const actual = Buffer.from(value)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export async function isPresenter(): Promise<boolean> {
  return isPresenterKey((await cookies()).get(PRESENTER_COOKIE)?.value)
}
