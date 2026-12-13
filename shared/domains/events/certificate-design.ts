import type { EventCertificate, EventCertificateEventType, EventCertificatePlacementTier } from './certificates'
import { certificateRoleDetails, formatEventCertificatePlacement, resolveEventCertificatePlacementTier } from './certificates'

const certificateMetals = {
  gold: { ink: '#512900', edge: '#fff5c3', metal: '#ffc348' },
  silver: { ink: '#1e2c47', edge: '#f5ffff', metal: '#adbfdf' },
  bronze: { ink: '#551c0a', edge: '#ffe6d2', metal: '#f5965f' }
} satisfies Record<EventCertificatePlacementTier, Record<string, string>>

// The same curves are engraved on the web card, social image and vector PDF.
// Each successive stroke follows the fold a little farther from its edge.
export const certificateFinishes = {
  build: {
    base: ['#323cf1', '#132bc3', '#15217b', '#3431ce', '#251877', '#3922a8', '#8054ff'],
    light: '#55ecff',
    flare: '#c19aff',
    fold: (i: number) => `M-20 ${432 - i * 5} L${205 - i * 3} ${310 - i * 4} L${76 + i * 3} ${194 - i * 2} L${552 - i * 5} -20`
  },
  hackathon: {
    base: ['#a228db', '#5315b9', '#511382', '#8c0eb2', '#611169', '#ad0c70', '#fc4175'],
    light: '#b899ff',
    flare: '#ffac79',
    fold: (i: number) => `M-20 ${460 - i * 6} C${448 - i * 9} ${125 + i * 5} ${-308 + i * 7} 258 ${590 - i * 6} -20`
  },
  meetup: {
    base: ['#0277ca', '#0053a1', '#043965', '#007791', '#014363', '#007576', '#02af9a'],
    light: '#79f2ff',
    flare: '#5dffcb',
    fold: (i: number) => `M-20 ${443 - i * 7} C${146 + i * 4} ${339 - i * 6} ${-22 + i * 3} ${60 + i * 6} ${580 - i * 9} -20`
  }
} satisfies Record<EventCertificateEventType, object>

export function certificateEngraving(type: EventCertificateEventType) {
  const { fold } = certificateFinishes[type]
  const strokes = Array.from({ length: 38 }, (_, index) => fold(index)).join(' ')
  return [
    { path: strokes, width: 1.15, opacity: 0.6 },
    { path: fold(0), width: 2, opacity: 1 },
    { path: fold(37), width: 1, opacity: 0.85 },
    {
      path: Array.from({ length: 18 }, (_, i) =>
        `M-20 ${116 + i * 13} C${240 - i * 12} ${376 + i * 7} ${80 + i * 18} ${472 - i * 3} 600 ${472 - i * 3}`
      ).join(' '),
      width: 1,
      opacity: 0.21
    }
  ]
}

export const certificateGlints = [
  [176, 17, 12], [914, 613, 10],
  [92, 254, 21], [122, 224, 6], [186, 356, 7], [241, 130, 10], [268, 104, 4], [228, 408, 5],
  [1108, 254, 14], [1051, 347, 6], [959, 130, 7], [915, 106, 4], [945, 395, 11], [997, 420, 4]
] as const

const trophyPath = 'M5 2 H19 V4 H23 V6 C23 11 20 13 17 13 C16 15 15 16 13 16 V19 H17 V22 H7 V19 H11 V16 C9 16 8 15 7 13 C4 13 1 11 1 6 V4 H5 Z M5 6 H3 Q3 10 6 11 Z M19 6 L18 11 Q21 10 21 6 Z'

const staffBadges = {
  staff: {
    ink: '#073857', edge: '#f4ffff', metal: '#67e5fe',
    path: 'M12 1 L22 5 V11 Q22 18 12 23 Q2 18 2 11 V5 Z M12 5 L10 10 L5 11 L10 13 L12 18 L14 13 L19 11 L14 10 Z'
  },
  mentor: {
    ink: '#522456', edge: '#fff8e0', metal: '#ffacd9',
    path: 'M12 0 L15 8 L23 12 L15 15 L12 24 L9 15 L1 12 L9 8 Z M3 1 L4 3 L6 4 L4 5 L3 7 L2 5 L0 4 L2 3 Z M20 15 L21 18 L24 19 L21 20 L20 23 L19 20 L16 19 L19 18 Z'
  }
}

export function certificateBadge({ role, placement }: Pick<EventCertificate, 'role' | 'placement'>) {
  if (role !== 'participant') {
    return { ...staffBadges[role], kind: role, label: certificateRoleDetails[role].label }
  }
  const tier = placement && resolveEventCertificatePlacementTier(placement)
  return tier
    ? { ...certificateMetals[tier], kind: tier, label: formatEventCertificatePlacement(placement), path: trophyPath }
    : null
}

export const glintPath = 'M0 -1 C0.08 -0.12 0.12 -0.08 1 0 C0.12 0.08 0.08 0.12 0 1 C-0.08 0.12 -0.12 0.08 -1 0 C-0.12 -0.08 -0.08 -0.12 0 -1Z'

export function certificateFoilDataUrl(type: EventCertificateEventType) {
  const { base, light, flare } = certificateFinishes[type]
  const paths = certificateEngraving(type).map(({ path, width, opacity }) =>
    `<path d="${path}" stroke-width="${width}" opacity="${opacity}"/>`
  ).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630" preserveAspectRatio="none">
    <defs>
      <linearGradient id="ink" x1="0" y1="0" x2="1" y2="0.22">
        ${base.map((color, i) => `<stop offset="${i / (base.length - 1)}" stop-color="${color}"/>`).join('')}
      </linearGradient>
      <linearGradient id="foil" x2="0" y2="1">
        <stop stop-color="#fff"/><stop offset=".23" stop-color="${light}"/>
        <stop offset=".46" stop-color="#fff"/><stop offset=".65" stop-color="${flare}"/>
        <stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="${light}"/>
      </linearGradient>
      <radialGradient id="bloom">
        <stop stop-color="#fff" stop-opacity=".85"/><stop offset=".12" stop-color="${light}" stop-opacity=".52"/>
        <stop offset="1" stop-color="${light}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="shade" x2="0" y2="1">
        <stop stop-color="#100831" stop-opacity=".25"/><stop offset=".4" stop-color="#100831" stop-opacity="0"/>
        <stop offset=".71" stop-color="#100831" stop-opacity=".25"/><stop offset="1" stop-color="#050322" stop-opacity=".8"/>
      </linearGradient>
      <linearGradient id="rim" x2="1" y2=".35">
        <stop stop-color="#fff"/><stop offset=".14" stop-color="${light}"/><stop offset=".28" stop-color="#fff" stop-opacity=".24"/>
        <stop offset=".46" stop-color="#fff"/><stop offset=".56" stop-color="${flare}"/>
        <stop offset=".71" stop-color="#fff" stop-opacity=".24"/><stop offset=".91" stop-color="${light}"/><stop offset="1" stop-color="#fff"/>
      </linearGradient>
      <linearGradient id="silk" x2="1" y2=".47">
        <stop stop-color="${flare}" stop-opacity="0"/><stop offset=".14" stop-color="${flare}" stop-opacity=".22"/>
        <stop offset=".2" stop-color="#fff" stop-opacity=".07"/><stop offset=".29" stop-color="${light}" stop-opacity=".26"/>
        <stop offset=".35" stop-color="${light}" stop-opacity="0"/>
        <stop offset=".44" stop-color="#98f1ff" stop-opacity=".09"/><stop offset=".466" stop-color="#fff" stop-opacity=".17"/>
        <stop offset=".49" stop-color="#ffc89e" stop-opacity=".07"/><stop offset=".56" stop-color="${flare}" stop-opacity="0"/>
        <stop offset=".8" stop-color="${flare}" stop-opacity=".28"/><stop offset=".88" stop-color="#fff" stop-opacity=".06"/>
        <stop offset="1" stop-color="${light}" stop-opacity=".5"/>
      </linearGradient>
      <g id="wing">
        <ellipse cx="92" cy="254" rx="188" ry="193" fill="url(#bloom)"/>
        <g fill="none" stroke="url(#foil)">${paths}</g>
      </g>
    </defs>
    <rect width="1200" height="630" fill="url(#ink)"/>
    <rect width="1200" height="630" fill="url(#silk)"/>
    <use xlink:href="#wing"/><use xlink:href="#wing" transform="translate(1200 0) scale(-1 1)"/>
    <rect width="1200" height="630" fill="url(#shade)"/>
    <rect x="17" y="17" width="1166" height="596" rx="21" fill="none" stroke="url(#rim)" stroke-width="1.7"/>
    <rect x="22" y="22" width="1156" height="586" rx="17" fill="none" stroke="url(#rim)" stroke-opacity=".42"/>
    <ellipse cx="176" cy="17" rx="146" ry="3" fill="url(#bloom)"/>
    <ellipse cx="914" cy="613" rx="128" ry="3" fill="url(#bloom)"/>
    ${certificateGlints.map(([x, y, size]) => `<g transform="translate(${x} ${y}) scale(${size})">
      <circle r="2" fill="url(#bloom)" opacity=".55"/><path d="${glintPath}" fill="white"/></g>`).join('')}
  </svg>`
  return `data:image/svg+xml;base64,${btoa(svg)}`
}
