export interface PendingGalleryPhotoChange {
  photoId: string
  action: 'delete' | 'public-visibility' | 'highlight' | 'hidden'
}

export interface EventGalleryUploadItem {
  id: string
  name: string
}

/**
 * What the page tells a person after an upload: how many photos were added, and how many files
 * were left out because the gallery already holds a photo with the same content.
 */
export function describeEventGalleryUpload(addedCount: number, skippedCount: number) {
  if (addedCount === 0) {
    return {
      title: 'No new photos',
      description: skippedCount === 1
        ? 'This photo is already in the gallery.'
        : 'These photos are already in the gallery.'
    }
  }

  const added = addedCount === 1
    ? 'The gallery now includes the new photo.'
    : `The gallery now includes ${addedCount} new photos.`
  const alreadyThere = skippedCount === 1
    ? ' 1 photo was already in the gallery.'
    : ` ${skippedCount} photos were already in the gallery.`

  return {
    title: addedCount === 1 ? 'Photo added' : 'Photos added',
    description: skippedCount === 0 ? added : added + alreadyThere
  }
}

export const eventGalleryUploadMaxFilesPerRequest = 5
export const eventGalleryUploadMaxBytesPerRequest = 50 * 1024 * 1024

export function createEventGalleryUploadItems(files: Array<Pick<File, 'name'>>): EventGalleryUploadItem[] {
  return files.map((file, index) => {
    const normalizedName = file.name.trim() || `Photo ${index + 1}`

    return {
      id: `event-gallery-upload-${index}`,
      name: normalizedName
    }
  })
}

export function createEventGalleryUploadBatches<T extends Pick<File, 'size'>>(files: T[]) {
  const batches: T[][] = []
  let currentBatch: T[] = []
  let currentBatchBytes = 0

  for (const file of files) {
    const wouldExceedFileCount = currentBatch.length >= eventGalleryUploadMaxFilesPerRequest
    const wouldExceedByteLimit = currentBatch.length > 0
      && currentBatchBytes + file.size > eventGalleryUploadMaxBytesPerRequest

    if (wouldExceedFileCount || wouldExceedByteLimit) {
      batches.push(currentBatch)
      currentBatch = []
      currentBatchBytes = 0
    }

    currentBatch.push(file)
    currentBatchBytes += file.size
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch)
  }

  return batches
}
