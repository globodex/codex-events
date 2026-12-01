import { z } from 'zod'

import { eventPhotoListViewValues } from './photos'

const photoSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  fileName: z.string().nullable(),
  isPubliclyVisible: z.boolean(),
  isHighlighted: z.boolean().optional(),
  // True for a photo that a participant added. The gallery lists it under "Photos from participants".
  isParticipantUpload: z.boolean().optional(),
  // True while the event team hides a participant photo. Only the people who manage the gallery
  // receive a hidden photo.
  isHidden: z.boolean().optional(),
  contentType: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  createdAt: z.string(),
  uploadedByUserId: z.string().nullable(),
  uploadedBy: z.object({
    id: z.string(),
    displayName: z.string()
  }).nullable(),
  previewUrl: z.string().nullable(),
  originalUrl: z.string().nullable()
})

export const accountEventGalleryPageSchema = z.object({
  // The named list that this answer holds: the list the request asked for when the gallery offers
  // it to the caller, otherwise the list the gallery opens with (`offeredEventPhotoListViews` in
  // `shared/domains/events/photos.ts`). Null when the gallery offers the caller no list.
  view: z.enum(eventPhotoListViewValues).nullable(),
  // The oldest photos of that list. The request says how many it wants (`galleryRows`).
  photos: z.array(photoSchema),
  // How many photos every named list holds for the caller. `viewCounts[view]` is the size of the
  // whole list of this answer, so a shorter `photos` means that the list has more.
  viewCounts: z.object({
    'event-team': z.number().int().min(0),
    'highlighted': z.number().int().min(0),
    'not-highlighted': z.number().int().min(0),
    'public': z.number().int().min(0),
    'participants': z.number().int().min(0)
  }),
  // True when the caller adds photos as a participant (`canAddParticipantPhotos` in
  // `shared/domains/events/photos.ts`). False for the people who manage the gallery: they add
  // photos of the event team.
  canAddParticipantPhotos: z.boolean(),
  // True when the caller adds photos as a participant as soon as they finish the check-in flow.
  // The Gallery tab then points them to their next step.
  mustFinishCheckInFlowToAddPhotos: z.boolean()
})

export type AccountEventGalleryPhoto = z.infer<typeof photoSchema>
export type AccountEventGalleryPage = z.infer<typeof accountEventGalleryPageSchema>
