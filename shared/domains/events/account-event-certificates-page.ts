import { z } from 'zod'

import { applicationCheckInSources } from '#shared/domains/applications/check-in'

/** One confirmed participant of the event, with only what the Certificates tab shows. */
const certificateParticipantSchema = z.object({
  // The registration of the participant.
  id: z.string(),
  userId: z.string(),
  checkedInAt: z.string().nullable(),
  checkInSource: z.enum(applicationCheckInSources).nullable(),
  checkInOverrideStatus: z.enum(['joined', 'not_joined']).nullable(),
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
  // Every confirmed participant of the event, newest registration first. People with staff
  // designation for the event are left out: they get no certificate.
  applications: z.array(certificateParticipantSchema)
})

export type AccountEventCertificatesPage = z.infer<typeof accountEventCertificatesPageSchema>
export type AccountEventCertificateParticipant = AccountEventCertificatesPage['applications'][number]
