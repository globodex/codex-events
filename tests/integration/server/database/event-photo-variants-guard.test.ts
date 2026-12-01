import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { eq } from 'drizzle-orm'

import { createNonHttpDatabase } from '../../../../server/database/non-http'
import { eventPhotos } from '../../../../server/database/schema'
import { createTestD1Database, type TestD1Database } from '../../../support/backend/fake-d1'
import { applySqlStatements } from '../../../support/backend/migrations'

// Migration 0099 stops a release while a photo from before stored variants still waits for its
// variants. The image routes send only stored variants, so such a photo would not load.
const guardMigration = readFileSync(join(process.cwd(), 'drizzle/0099_event_photo_variants_required.sql'), 'utf8')
  .replaceAll('--> statement-breakpoint', '\n')

describe('release guard for the stored variants of gallery photos', () => {
  let d1Database: TestD1Database
  let database: ReturnType<typeof createNonHttpDatabase>

  beforeEach(async () => {
    // The event table wants these four moments in this order.
    const [now, registrationClosesAt, submissionOpensAt, submissionClosesAt] = [0, 60_000, 120_000, 180_000]
      .map(later => new Date(Date.now() + later).toISOString())
    d1Database = createTestD1Database()
    database = createNonHttpDatabase(d1Database as never)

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
    await d1Database.close()
  })

  function addPhoto(id: string, photo: { objectKey: string | null, variantsStoredAt: string | null }) {
    return database.insert(eventPhotos).values({
      id,
      eventId: 'event_1',
      uploadedByUserId: 'photographer',
      imageRevision: 1,
      contentType: 'image/png',
      width: 1600,
      height: 900,
      createdAt: '2026-11-28T10:00:00.000Z',
      ...photo
    })
  }

  test('stops while a photo waits for its variants, and passes after the photo got them', async () => {
    await addPhoto('photo_with_variants', { objectKey: 'events/event_1/photos/a/original', variantsStoredAt: '2026-12-01T18:00:00.000Z' })
    // A row without a file has nothing to show, so it does not stop the release.
    await addPhoto('photo_without_file', { objectKey: null, variantsStoredAt: null })
    await addPhoto('waiting_photo', { objectKey: 'events/event_1/photos/b/original', variantsStoredAt: null })

    await expect(applySqlStatements(d1Database, guardMigration)).rejects.toThrow(/CHECK constraint failed/)

    await database
      .update(eventPhotos)
      .set({ variantsStoredAt: '2026-12-01T19:00:00.000Z' })
      .where(eq(eventPhotos.id, 'waiting_photo'))

    // The migration runs again after it has stopped once.
    await applySqlStatements(d1Database, guardMigration)
  })
})
