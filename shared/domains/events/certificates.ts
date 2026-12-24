export const eventCertificateEventTypes = ['hackathon', 'meetup', 'build'] as const

export const eventCertificatePreviewUserId = 'preview'

export type EventCertificateEventType = typeof eventCertificateEventTypes[number]

export const eventCertificateRoles = ['participant', 'staff', 'mentor'] as const
export type EventCertificateRole = typeof eventCertificateRoles[number]

export const certificateRoleDetails = {
  participant: { label: 'Participation', title: 'Certificate of Participation', contribution: 'has participated in' },
  staff: { label: 'Event Staff', title: 'Event Staff Certificate', contribution: 'served on the event team at' },
  mentor: { label: 'Track Mentor', title: 'Track Mentor Certificate', contribution: 'served as a track mentor at' }
} as const

export function certificateHeading(role: EventCertificateRole) {
  return role === 'participant' ? 'Certificate of Participation' : 'Certificate of Appreciation'
}

export interface EventCertificate {
  role: EventCertificateRole
  participantName: string
  eventName: string
  eventSlug: string
  eventType: EventCertificateEventType
  eventDateIso: string
  eventDateLabel: string
  city: string
  country: string
  trackName: string | null
  teamName: string | null
  projectName: string | null
  placement: number | null
  prizes: string[]
  certificateId: string
  backgroundImageUrl: string | null
}

export type EventCertificatePlacementTier = 'gold' | 'silver' | 'bronze'

export const eventCertificateTypeLabels: Record<EventCertificateEventType, string> = {
  hackathon: 'Hackathon',
  meetup: 'Meetup',
  build: 'Build'
}

const eventCertificateTypeCodes: Record<EventCertificateEventType, string> = {
  hackathon: 'HCK',
  meetup: 'MTP',
  build: 'BLD'
}

const certificateDateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC'
})

function toCertificateIdSegment(value: string, maxLength: number) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, maxLength)
}

export function resolveEventCertificateDateIso(
  agendaItems: { startsAt: string }[],
  submissionOpensAt: string
) {
  let earliestStartAt: string | null = null
  let earliestTimestamp = Number.POSITIVE_INFINITY

  for (const item of agendaItems) {
    const startsAtTimestamp = Date.parse(item.startsAt)

    if (Number.isNaN(startsAtTimestamp) || startsAtTimestamp >= earliestTimestamp) {
      continue
    }

    earliestTimestamp = startsAtTimestamp
    earliestStartAt = item.startsAt
  }

  return earliestStartAt ?? submissionOpensAt
}

export function formatEventCertificateDate(iso: string) {
  return certificateDateFormatter.format(new Date(iso))
}

export function buildEventCertificateId(input: {
  eventType: EventCertificateEventType
  city: string
  eventDateIso: string
  participantName: string
  recordId: string
}) {
  const citySegment = toCertificateIdSegment(input.city, 3) || 'EVT'
  const eventDate = new Date(input.eventDateIso)
  const year = String(eventDate.getUTCFullYear())
  const monthDay = `${String(eventDate.getUTCMonth() + 1).padStart(2, '0')}${String(eventDate.getUTCDate()).padStart(2, '0')}`

  const nameWords = input.participantName.trim().split(/\s+/)
  const lastWord = nameWords[nameWords.length - 1] ?? ''
  const initials = nameWords.length > 1 ? toCertificateIdSegment(nameWords[0] ?? '', 1) : ''
  const nameSegment = toCertificateIdSegment(`${initials}${toCertificateIdSegment(lastWord, 11)}`, 12)
    || toCertificateIdSegment(input.recordId.replace(/-/g, ''), 6)

  return `${eventCertificateTypeCodes[input.eventType]}-${citySegment}-${year}-${monthDay}-${nameSegment}`
}

export function formatEventCertificatePlacement(placement: number) {
  const remainderTen = placement % 10
  const remainderHundred = placement % 100
  const suffix = remainderTen === 1 && remainderHundred !== 11
    ? 'st'
    : remainderTen === 2 && remainderHundred !== 12
      ? 'nd'
      : remainderTen === 3 && remainderHundred !== 13
        ? 'rd'
        : 'th'

  return `${placement}${suffix} Place`
}

export function resolveEventCertificatePlacementTier(placement: number): EventCertificatePlacementTier | null {
  switch (placement) {
    case 1:
      return 'gold'
    case 2:
      return 'silver'
    case 3:
      return 'bronze'
    default:
      return null
  }
}

export function buildEventCertificatePath(eventSlug: string, userId: string) {
  return `/events/${eventSlug}/${userId}`
}

export function buildEventCertificateLinkedInAddToProfileUrl(
  certificate: Pick<EventCertificate, 'role' | 'eventName' | 'eventDateIso' | 'certificateId'>,
  certificateUrl: string
) {
  const eventDate = new Date(certificate.eventDateIso)
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `${certificateRoleDetails[certificate.role].title} - ${certificate.eventName}`,
    organizationName: 'Codex Community Events',
    issueYear: String(eventDate.getUTCFullYear()),
    issueMonth: String(eventDate.getUTCMonth() + 1),
    certId: certificate.certificateId,
    certUrl: certificateUrl
  })

  return `https://www.linkedin.com/profile/add?${params.toString()}`
}

/** LinkedIn takes the picture and the title of the post from the preview tags of the certificate page. */
export function buildEventCertificateLinkedInSharePostUrl(certificateUrl: string) {
  return `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url: certificateUrl })}`
}

export function buildEventCertificateVerificationText(certificateId: string) {
  return `This certificate is issued by the Codex Community Events Platform and can be verified here as certificate ${certificateId}.`
}

export function buildEventCertificateSummary(certificate: Pick<EventCertificate, 'role' | 'participantName' | 'eventName' | 'eventDateLabel' | 'trackName' | 'placement' | 'prizes'>) {
  if (certificate.role === 'mentor' && certificate.trackName) {
    return `${certificate.participantName} served as a track mentor for ${certificate.trackName} at ${certificate.eventName} on ${certificate.eventDateLabel}.`
  }
  const { contribution } = certificateRoleDetails[certificate.role]
  const parts = [`${certificate.participantName} ${contribution} ${certificate.eventName} on ${certificate.eventDateLabel}.`]

  if (certificate.placement) {
    parts.push(`Finished ${formatEventCertificatePlacement(certificate.placement)}${certificate.prizes.length > 0 ? ` and won ${certificate.prizes.join(', ')}` : ''}.`)
  }

  if (certificate.trackName) {
    parts.push(`Track: ${certificate.trackName}.`)
  }

  return parts.join(' ')
}
