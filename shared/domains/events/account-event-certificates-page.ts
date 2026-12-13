import { z } from 'zod'

import { applicationCheckInSources } from '#shared/domains/applications/check-in'

const certificateRecipientSchema = z.object({
  id: z.string(),
  userId: z.string(),
  certificateHiddenAt: z.string().nullable(),
  certificateRevokedAt: z.string().nullable(),
  certificateEmailQueuedAt: z.string().nullable(),
  certificateEmailSentAt: z.string().nullable(),
  user: z.object({
    displayName: z.string(),
    email: z.string(),
    lumaEmail: z.string().nullable(),
    profileIconRevision: z.number().int()
  })
})

export const accountEventCertificatesPageSchema = z.object({
  applications: z.array(certificateRecipientSchema.extend({
    checkedInAt: z.string().nullable(),
    checkInSource: z.enum(applicationCheckInSources).nullable(),
    checkInOverrideStatus: z.enum(['joined', 'not_joined']).nullable()
  })),
  staff: z.array(certificateRecipientSchema.extend({
    role: z.enum(['staff', 'mentor']),
    trackName: z.string().nullable()
  }))
})

export type AccountEventCertificatesPage = z.infer<typeof accountEventCertificatesPageSchema>
export type AccountEventCertificateParticipant = AccountEventCertificatesPage['applications'][number]
export type CertificateRecipient = AccountEventCertificateParticipant | AccountEventCertificatesPage['staff'][number]
