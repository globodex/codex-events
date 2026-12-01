// The stored variants of a gallery photo.
//
// The gallery shows two pictures of every photo: a small preview in the list and a large picture in
// the photo viewer. Cloudflare Images makes both from the uploaded original. This happens once, when
// the photo is added, and the two pictures are stored in R2 next to the original.
//
// The image routes of the gallery send these stored pictures. Nothing is resized when a photo is viewed.
//
// This module owns what the two variants are, where they are stored, and how they are made.
import type { EventPhotoImageVariant } from '#shared/domains/events/photos'

import { eventPhotoImageVariantValues } from '#shared/domains/events/photos'

/** Every stored variant is a WebP picture. */
export const eventPhotoVariantContentType = 'image/webp'

/**
 * The two variants, by the variant name of the image address (`variant=preview` or `variant=original`).
 * The variant `original` is the full display picture, not the uploaded file.
 */
export const eventPhotoVariants = {
  preview: {
    name: 'preview',
    width: 720,
    height: 720,
    fit: 'scale-down' as const,
    quality: 82
  },
  original: {
    name: 'full-display',
    width: 2400,
    height: 2400,
    fit: 'scale-down' as const,
    quality: 88
  }
} as const

/** The part of the Cloudflare Images binding that the gallery uses. */
export interface ImagesBindingLike {
  info: (
    stream: ReadableStream<Uint8Array>,
    options?: { encoding?: 'base64' }
  ) => Promise<{
    width: number
    height: number
  }>
  input: (
    stream: ReadableStream<Uint8Array>,
    options?: { encoding?: 'base64' }
  ) => {
    transform: (options: {
      width?: number
      height?: number
      fit?: 'scale-down' | 'contain' | 'pad' | 'squeeze' | 'cover' | 'crop'
    }) => {
      output: (options: {
        format: 'image/webp' | 'image/jpeg' | 'image/png'
        quality?: number
      }) => Promise<{
        response: () => Response
        contentType: () => string
      }>
    }
  }
}

/** The part of the event images bucket (R2) that this module uses. */
export interface EventPhotoBucketLike {
  put: (
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream<Uint8Array>,
    options?: { httpMetadata?: { contentType?: string } }
  ) => Promise<unknown>
}

export function isImagesBindingLike(value: unknown): value is ImagesBindingLike {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<ImagesBindingLike>
  return typeof candidate.info === 'function' && typeof candidate.input === 'function'
}

/** Cloudflare Images reads a picture from a stream. This wraps the bytes of a file into one. */
export function createImageStream(data: Uint8Array) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(data)
      controller.close()
    }
  })
}

/**
 * The R2 key of one stored variant: the key of the original plus the name of the variant.
 * For example `events/e1/photos/p1/8f3c….preview.webp`.
 */
export function eventPhotoStoredVariantObjectKey(objectKey: string, variant: EventPhotoImageVariant) {
  return `${objectKey}.${eventPhotoVariants[variant].name}.webp`
}

/** The R2 keys of every stored variant of one photo. They go when the photo goes. */
export function eventPhotoStoredVariantObjectKeys(objectKey: string) {
  return eventPhotoImageVariantValues.map(variant => eventPhotoStoredVariantObjectKey(objectKey, variant))
}

/** Makes the two variants from the bytes of the original and stores them next to it. */
export async function storeEventPhotoVariants(options: {
  images: ImagesBindingLike
  bucket: EventPhotoBucketLike
  /** The R2 key of the original. */
  objectKey: string
  /** The bytes of the original. */
  data: Uint8Array
}) {
  await Promise.all(eventPhotoImageVariantValues.map(async (variant) => {
    const { width, height, fit, quality } = eventPhotoVariants[variant]
    const picture = await options.images
      .input(createImageStream(options.data))
      .transform({ width, height, fit })
      .output({ format: eventPhotoVariantContentType, quality })

    await options.bucket.put(
      eventPhotoStoredVariantObjectKey(options.objectKey, variant),
      await picture.response().arrayBuffer(),
      { httpMetadata: { contentType: eventPhotoVariantContentType } }
    )
  }))
}

/** The SHA-256 fingerprint of a file, as 64 hex characters. Two files with the same bytes have the same one. */
export async function eventPhotoContentSha256(data: Uint8Array) {
  // The cast tells TypeScript that the bytes are not in memory shared between threads. They never are here.
  const digest = await crypto.subtle.digest('SHA-256', data as BufferSource)

  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}
