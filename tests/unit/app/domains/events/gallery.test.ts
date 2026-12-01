import { describe, expect, test } from 'vitest'

import {
  createEventGalleryUploadBatches,
  describeEventGalleryUpload,
  eventGalleryUploadMaxBytesPerRequest,
  eventGalleryUploadMaxFilesPerRequest
} from '../../../../../app/domains/events/gallery'

describe('event gallery utils', () => {
  test('splits selected files into bounded upload request batches', () => {
    expect(eventGalleryUploadMaxFilesPerRequest).toBe(5)

    const files = Array.from({ length: eventGalleryUploadMaxFilesPerRequest + 1 }, (_, index) => ({
      name: `photo-${index + 1}.png`,
      size: 1
    })) as Array<Pick<File, 'name' | 'size'>>

    const batches = createEventGalleryUploadBatches(files)

    expect(batches.map(batch => batch.length)).toEqual([
      eventGalleryUploadMaxFilesPerRequest,
      1
    ])
  })

  test('tells how many photos an upload added and how many the gallery already held', () => {
    expect(describeEventGalleryUpload(1, 0)).toEqual({
      title: 'Photo added',
      description: 'The gallery now includes the new photo.'
    })
    expect(describeEventGalleryUpload(12, 1)).toEqual({
      title: 'Photos added',
      description: 'The gallery now includes 12 new photos. 1 photo was already in the gallery.'
    })
    expect(describeEventGalleryUpload(1, 3)).toEqual({
      title: 'Photo added',
      description: 'The gallery now includes the new photo. 3 photos were already in the gallery.'
    })
    expect(describeEventGalleryUpload(0, 1)).toEqual({
      title: 'No new photos',
      description: 'This photo is already in the gallery.'
    })
    expect(describeEventGalleryUpload(0, 5)).toEqual({
      title: 'No new photos',
      description: 'These photos are already in the gallery.'
    })
  })

  test('starts a new upload batch before the request byte budget is exceeded', () => {
    const batches = createEventGalleryUploadBatches([
      { name: 'opening.png', size: eventGalleryUploadMaxBytesPerRequest - 1 } as Pick<File, 'name' | 'size'>,
      { name: 'team.png', size: 2 } as Pick<File, 'name' | 'size'>
    ])

    expect(batches.map(batch => batch.map(file => file.name))).toEqual([
      ['opening.png'],
      ['team.png']
    ])
  })
})
