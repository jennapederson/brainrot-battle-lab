import 'server-only'
import {createClient, type SanityClient} from '@sanity/client'

export const apiVersion = '2026-11-25'
export const dataset = 'production'

export function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set (add it to apps/web/.env)`)
  return value
}

let client: SanityClient | undefined

/** Server-side client with the project token. Never import from client code. */
export function sanityClient(): SanityClient {
  client ??= createClient({
    projectId: requiredEnv('SANITY_PROJECT_ID'),
    dataset,
    apiVersion,
    token: requiredEnv('SANITY_API_WRITE_TOKEN'),
    // Fights must see fresh publishes, so never read through the CDN.
    useCdn: false,
  })
  return client
}

/** Published content only: drafts never reach the game. */
export function publishedClient(): SanityClient {
  return sanityClient().withConfig({perspective: 'published'})
}
