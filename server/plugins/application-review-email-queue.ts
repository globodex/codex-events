import { createNonHttpDatabase, resolveNonHttpD1Binding } from '#server/database/non-http'
import { deliverClaimInvitations, recoverClaimInvitations } from '#server/domains/credits/claim-invitations'
import {
  defaultApplicationReviewEmailQueueName,
  defaultApplicationReviewEmailRetryDelaySeconds,
  processApplicationReviewEmailQueueBatch
} from '#server/domains/applications/review-email-queue'
import { defaultApplicationLumaSyncQueueName } from '#server/domains/applications/luma-sync-queue'
import { defaultEventOutcomeEmailQueueName } from '#server/domains/outcomes/email-queue'
import { defaultTalkProposalDecisionEmailQueueName } from '#server/domains/talk-proposals/email-queue'
import { defaultManagedMediaCleanupQueueName } from '#server/domains/media/cleanup-queue'
import { classifyCloudflareQueueBatch, retryCloudflareQueueBatch } from '#server/utils/cloudflare-queue-routing'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled', async ({ env }) => {
    const runtimeConfig = useRuntimeConfig()
    const cloudflareEnv = env as Record<string, unknown> | undefined
    const database = createNonHttpDatabase(resolveNonHttpD1Binding(runtimeConfig.database?.binding ?? 'DB', cloudflareEnv))
    await recoverClaimInvitations({ database, runtimeConfig, cloudflareEnv })
  })

  nitroApp.hooks.hook('cloudflare:queue', async ({ batch, env }) => {
    const runtimeConfig = useRuntimeConfig()
    const expectedQueueName = runtimeConfig.applicationReviewEmails?.queueName?.trim() || defaultApplicationReviewEmailQueueName
    const lumaQueueName = runtimeConfig.luma?.queueName?.trim() || defaultApplicationLumaSyncQueueName
    const outcomeQueueName = runtimeConfig.eventOutcomeEmails?.queueName?.trim() || defaultEventOutcomeEmailQueueName
    const talkProposalQueueName = runtimeConfig.talkProposalDecisionEmails?.queueName?.trim() || defaultTalkProposalDecisionEmailQueueName
    const mediaCleanupQueueName = runtimeConfig.mediaCleanup?.queueName?.trim() || defaultManagedMediaCleanupQueueName
    const batchRoute = classifyCloudflareQueueBatch(batch.queue, expectedQueueName, [lumaQueueName, outcomeQueueName, talkProposalQueueName, mediaCleanupQueueName])

    if (batchRoute === 'ignore') {
      return
    }

    if (batchRoute === 'retry') {
      console.error('Unexpected Cloudflare queue batch reached the review email consumer.', {
        batchQueue: batch.queue,
        expectedQueue: expectedQueueName,
        ignoredQueues: [lumaQueueName, outcomeQueueName, talkProposalQueueName, mediaCleanupQueueName]
      })
      retryCloudflareQueueBatch(batch, {
        delaySeconds: runtimeConfig.applicationReviewEmails?.retryDelaySeconds ?? defaultApplicationReviewEmailRetryDelaySeconds
      })
      return
    }

    const cloudflareEnv = env as Record<string, unknown> | undefined
    await processApplicationReviewEmailQueueBatch(batch, {
      runtimeConfig,
      cloudflareEnv,
      deliverInvitations: (eventId) => {
        const database = createNonHttpDatabase(resolveNonHttpD1Binding(runtimeConfig.database?.binding ?? 'DB', cloudflareEnv))
        return deliverClaimInvitations({ database, runtimeConfig, cloudflareEnv }, eventId)
      }
    })
  })
})
