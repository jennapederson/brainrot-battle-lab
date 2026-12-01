import 'server-only'
import {createImageUrlBuilder, type SanityImageSource} from '@sanity/image-url'
import {requiredEnv} from './sanity'

/** A character's card art, ready for an <img>: URLs are built on the server. */
export interface CardArt {
  src: string
  srcSet: string
  alt: string
}

let builder: ReturnType<typeof createImageUrlBuilder> | undefined

function urlBuilder() {
  builder ??= createImageUrlBuilder({
    projectId: requiredEnv('SANITY_PROJECT_ID'),
    dataset: requiredEnv('SANITY_DATASET'),
  })
  return builder
}

function hasAsset(image: unknown): image is SanityImageSource & {alt?: string} {
  return Boolean(image && typeof image === 'object' && 'asset' in image && image.asset)
}

/**
 * Card art cropped to an aspect ratio (width / height) on Sanity's image CDN,
 * centered on the image's hotspot when an editor has set one. Returns 1x and
 * 2x sizes for `width` CSS pixels, or null when the character has no image.
 */
export function cardArt(image: unknown, fallbackAlt: string, width: number, aspect: number): CardArt | null {
  if (!hasAsset(image)) return null
  const url = (w: number) =>
    urlBuilder()
      .image(image)
      .width(w)
      .height(Math.round(w / aspect))
      .fit('crop')
      .auto('format')
      .url()
  return {
    src: url(width),
    srcSet: `${url(width)} 1x, ${url(width * 2)} 2x`,
    alt: image.alt || fallbackAlt,
  }
}
