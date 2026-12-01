import { createHash } from 'node:crypto'

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { eq } from 'drizzle-orm'

import { createNonHttpDatabase } from '../../../../../server/database/non-http'
import { eventPhotos } from '../../../../../server/database/schema'
import { storeVariantsOfPhotosWithoutThem } from '../../../../../server/domains/events/photo-stored-variants'
import { createTestD1Database, type TestD1Database } from '../../../../support/backend/fake-d1'

const originalBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** Keeps files in memory, in place of the R2 bucket for event images. */
class InMemoryBucket {
  private readonly files = new Map<string, ArrayBuffer | Uint8Array>()

  async put(key: string, value: ArrayBuffer | Uint8Array) {
    this.files.set(key, value)
  }

  async get(key: string) {
    const file = this.files.get(key)

    return file ? { body: new Response(file).body! } : null
  }

  async delete(key: string) {
    this.files.delete(key)
  }

  keys() {
    return [...this.files.keys()].sort()
  }
}

/** Stands in for the Cloudflare Images binding. `whileMaking` runs while a variant is made. */
function createImagesBinding(whileMaking?: () => Promise<unknown>) {
  return {
    info: async () => ({ width: 1600, height: 900 }),
    input: () => ({
      transform: () => ({
        output: async () => {
          await whileMaking?.()

          return {
            response: () => new Response(new Uint8Array([1, 2, 3])),
            contentType: () => 'image/webp'
          }
        }
      })
    })
  }
}

describe('stored variants for photos from before stored variants', () => {
  let d1Database: TestD1Database
  let database: ReturnType<typeof createNonHttpDatabase>
  let bucket: InMemoryBucket

  beforeEach(async () => {
    // The event table wants these four moments in this order.
    const [now, registrationClosesAt, submissionOpensAt, submissionClosesAt] = [0, 60_000, 120_000, 180_000]
      .map(later => new Date(Date.now() + later).toISOString())
    d1Database = createTestD1Database()
    database = createNonHttpDatabase(d1Database as never)
    bucket = new InMemoryBucket()

    await d1Database.prepare(`
      insert into users (id, auth0_subject, email, display_name) values (?, ?, ?, ?)
    `).run('photographer', 'auth0|photographer', 'photographer@example.com', 'Photographer')
    await d1Database.prepare(`
      insert into events (
        id, event_type, name, slug, description, city, country, address,
        registration_opens_at, registration_closes_at, submission_opens_at, submission_closes_at,
        state, max_team_members, created_by_user_id, created_at, updated_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'event_1', 'hackathon', 'Gallery Event', 'gallery-event', 'Gallery event', 'Vienna', 'Austria', 'Address',
      now, registrationClosesAt, submissionOpensAt, submissionClosesAt, 'draft', 5, 'photographer', now, now
    )
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await d1Database.close()
  })

  /** Adds a photo as it was stored before stored variants: a row and, unless told otherwise, its original. */
  async function addOldPhoto(id: string, options: { withOriginal: boolean } = { withOriginal: true }) {
    const objectKey = `events/event_1/photos/${id}/original`

    if (options.withOriginal) {
      await bucket.put(objectKey, originalBytes)
    }

    await database.insert(eventPhotos).values({
      id,
      eventId: 'event_1',
      uploadedByUserId: 'photographer',
      objectKey,
      imageRevision: 1,
      contentType: 'image/png',
      width: 1600,
      height: 900,
      createdAt: '2026-11-28T10:00:00.000Z'
    })

    return objectKey
  }

  function readPhoto(id: string) {
    return database.query.eventPhotos.findFirst({ where: eq(eventPhotos.id, id) })
  }

  function runFor(images = createImagesBinding(), stopAt = Date.now() + 60_000) {
    return storeVariantsOfPhotosWithoutThem({ database, bucket, images, stopAt })
  }

  test('stores both variants next to the original and records the fingerprint of the file', async () => {
    const objectKey = await addOldPhoto('old_photo')

    expect(await runFor()).toEqual({ waiting: 1, stored: 1, failed: 0 })

    expect(bucket.keys()).toEqual([objectKey, `${objectKey}.full-display.webp`, `${objectKey}.preview.webp`])
    expect(await readPhoto('old_photo')).toMatchObject({
      variantsStoredAt: expect.any(String),
      contentSha256: createHash('sha256').update(originalBytes).digest('hex')
    })
    // A photo that has its variants is not taken again.
    expect(await runFor()).toEqual({ waiting: 0, stored: 0, failed: 0 })
  })

  test('leaves a photo waiting when it fails and takes it again in the next run', async () => {
    const objectKey = await addOldPhoto('photo_without_file', { withOriginal: false })
    await addOldPhoto('photo_with_file')
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(await runFor()).toEqual({ waiting: 2, stored: 1, failed: 1 })
    expect((await readPhoto('photo_without_file'))!.variantsStoredAt).toBeNull()

    await bucket.put(objectKey, originalBytes)

    expect(await runFor()).toEqual({ waiting: 1, stored: 1, failed: 0 })
    expect((await readPhoto('photo_without_file'))!.variantsStoredAt).toEqual(expect.any(String))
  })

  test('starts no photo after the time of the run is over', async () => {
    await addOldPhoto('old_photo')

    expect(await runFor(createImagesBinding(), Date.now() - 1)).toEqual({ waiting: 1, stored: 0, failed: 0 })
    expect((await readPhoto('old_photo'))!.variantsStoredAt).toBeNull()
  })

  test('keeps no variants of a photo that is removed while they are made', async () => {
    const objectKey = await addOldPhoto('removed_photo')
    const removePhoto = () => database.delete(eventPhotos).where(eq(eventPhotos.id, 'removed_photo'))

    expect(await runFor(createImagesBinding(removePhoto))).toEqual({ waiting: 1, stored: 0, failed: 0 })

    expect(bucket.keys()).toEqual([objectKey])
  })
})
