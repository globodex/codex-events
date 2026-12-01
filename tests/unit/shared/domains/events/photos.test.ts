import { describe, expect, test } from 'vitest'

import { offeredEventPhotoListViews } from '../../../../../shared/domains/events/photos'

const noPhotos = { 'event-team': 0, 'highlighted': 0, 'not-highlighted': 0, 'public': 0, 'participants': 0 }
const participant = { managesGallery: false, canAddParticipantPhotos: false }
const eventTeam = { managesGallery: true, canAddParticipantPhotos: false }

describe('the photo lists that the gallery offers a viewer', () => {
  test('a participant gets the highlights first, then all photos of the event team, then the photos from participants', () => {
    expect(offeredEventPhotoListViews(
      { ...noPhotos, 'event-team': 5, 'highlighted': 2, 'not-highlighted': 3, 'public': 1, 'participants': 4 },
      participant
    )).toEqual(['highlighted', 'event-team', 'participants'])
  })

  test('a participant gets no list that is empty', () => {
    expect(offeredEventPhotoListViews({ ...noPhotos, 'event-team': 5, 'not-highlighted': 5 }, participant))
      .toEqual(['event-team'])
    expect(offeredEventPhotoListViews(noPhotos, participant)).toEqual([])
  })

  test('a participant who can add photos gets the list from participants also while it is empty', () => {
    expect(offeredEventPhotoListViews(noPhotos, { managesGallery: false, canAddParticipantPhotos: true }))
      .toEqual(['participants'])
  })

  test('the people who manage the gallery get every list of the event team as soon as it has a photo', () => {
    expect(offeredEventPhotoListViews({ ...noPhotos, 'event-team': 1, 'not-highlighted': 1 }, eventTeam))
      .toEqual(['event-team', 'highlighted', 'not-highlighted', 'public'])
    expect(offeredEventPhotoListViews({ ...noPhotos, participants: 2 }, eventTeam)).toEqual(['participants'])
    expect(offeredEventPhotoListViews(noPhotos, eventTeam)).toEqual([])
  })
})
