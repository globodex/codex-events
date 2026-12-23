import type { Meta, StoryObj } from '@storybook-vue/nuxt'

import EventGalleryPanel from '~/components/events/EventGalleryPanel.vue'
import { publicGalleryPhotos } from './fixtures/build-day'

const meta = {
  title: 'Public/Event/Gallery',
  component: EventGalleryPanel,
  args: {
    description: 'Photos from the build day.',
    photos: publicGalleryPhotos
  }
} satisfies Meta<typeof EventGalleryPanel>

export default meta

type Story = StoryObj<typeof meta>

export const Published: Story = {}

export const Empty: Story = { args: { photos: [] } }

export const Loading: Story = { args: { photos: [], isLoading: true } }

export const Uploading: Story = {
  args: { canManage: true, canAddPhotos: true, isUploading: true, uploadProgress: { uploadedCount: 35, totalCount: 225 } }
}

export const UploadingFirstPhotos: Story = {
  args: { ...Uploading.args, photos: [] }
}

export const UploadingFewPhotos: Story = {
  args: { ...Uploading.args, photos: [], uploadProgress: { uploadedCount: 0, totalCount: 3 } }
}

export const Unavailable: Story = {
  args: { photos: [], loadErrorMessage: 'Gallery photos are unavailable. Try again later.' }
}
