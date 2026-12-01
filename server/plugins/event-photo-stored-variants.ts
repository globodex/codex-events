import { createNonHttpDatabase, resolveNonHttpD1Binding } from '#server/database/non-http'
import {
  isEventPhotoBucketLike,
  isImagesBindingLike,
  storeVariantsOfPhotosWithoutThem
} from '#server/domains/events/photo-stored-variants'

/** One run works for at most three minutes. The scheduled Worker starts a run every five minutes. */
const runMilliseconds = 3 * 60 * 1000

/**
 * Gives gallery photos from before stored variants their preview and full display picture.
 * A new photo gets them in its upload, so this has work only until the old photos are done.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ env }) => {
    const runtimeConfig = useRuntimeConfig()
    const cloudflareEnv = env as Record<string, unknown> | undefined
    const bucket = cloudflareEnv?.[runtimeConfig.eventImages?.binding?.trim() || 'EVENT_IMAGES']
    const images = cloudflareEnv?.IMAGES

    if (!isEventPhotoBucketLike(bucket) || !isImagesBindingLike(images)) {
      console.error('Gallery photos cannot get their stored variants because a binding is missing.', {
        hasBucket: isEventPhotoBucketLike(bucket),
        hasImages: isImagesBindingLike(images)
      })
      return
    }

    // An error here must not stop the other work of the scheduled Worker, so it is logged, not thrown.
    try {
      const database = createNonHttpDatabase(resolveNonHttpD1Binding(runtimeConfig.database?.binding ?? 'DB', cloudflareEnv))
      const run = await storeVariantsOfPhotosWithoutThem({
        database,
        bucket,
        images,
        stopAt: Date.now() + runMilliseconds
      })

      if (run.waiting > 0) {
        console.log('Gallery photos from before stored variants got their variants.', run)
      }
    } catch (error) {
      console.error('The run that gives gallery photos their stored variants failed.', {
        reason: error instanceof Error ? error.message : 'unknown'
      })
    }
  })
})
