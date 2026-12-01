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

/**
 * Splits the photos of a list into the columns of a mosaic.
 *
 * Every photo goes into the column that is the shortest when its turn comes, and into the first
 * of them when several are equally short. So the columns end near each other, a column keeps the
 * order of the list from top to bottom, and a photo keeps its column when more photos are added
 * after it.
 */
export function splitPhotosIntoMosaicColumns<Photo extends { width: number, height: number }>(
  photos: readonly Photo[],
  mosaic: {
    columnCount: number
    /** The width of one column in px. A picture is as wide as its column. */
    columnWidth: number
    /** What a card adds to the height of its picture in px: its controls and the space to the next card. */
    cardHeightBesidePicture: number
  }
) {
  const columns = Array.from({ length: mosaic.columnCount }, () => ({ height: 0, photos: [] as Photo[] }))

  for (const photo of photos) {
    const shortestColumn = columns.reduce((shortest, column) => column.height < shortest.height ? column : shortest)

    shortestColumn.photos.push(photo)
    shortestColumn.height += mosaic.columnWidth * photo.height / photo.width + mosaic.cardHeightBesidePicture
  }

  return columns.map(column => column.photos)
}
