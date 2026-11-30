import 'server-only'
import {timingSafeEqual} from 'node:crypto'
import {cookies} from 'next/headers'
import {requiredEnv} from './sanity'

/**
 * The host's phone gets a cookie once, from /join?key=…, so its
 * card taps control the stage. Anyone else who taps a card just sees the
 * character. Fine for a local demo; revisit before hosting.
 */
export const HOST_COOKIE = 'host'

export function isHostKey(value: string | undefined): boolean {
  if (!value) return false
  const expected = Buffer.from(requiredEnv('HOST_KEY'))
  const actual = Buffer.from(value)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export async function isHost(): Promise<boolean> {
  return isHostKey((await cookies()).get(HOST_COOKIE)?.value)
}
