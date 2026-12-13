import fontkit from '@pdf-lib/fontkit'
import type { PDFFont, PDFPage } from 'pdf-lib'
import {
  PDFDocument, PDFName, PDFOperator, PDFOperatorNames,
  popGraphicsState, pushGraphicsState, rgb, scale, setGraphicsState, translate
} from 'pdf-lib'
import qrcode from 'qrcode-generator'

import { loadCertificateBadge } from '#server/domains/events/certificate-badge'
import { loadCertificateFonts } from '#server/domains/events/certificate-fonts'
import {
  certificateBadge, certificateEngraving, certificateFinishes, certificateGlints, glintPath
} from '#shared/domains/events/certificate-design'
import type {
  EventCertificate,
  EventCertificateEventType
} from '#shared/domains/events/certificates'
import {
  certificateHeading,
  certificateRoleDetails,
  eventCertificateTypeLabels,
  formatEventCertificatePlacement
} from '#shared/domains/events/certificates'

const pageWidth = 841.89
const pageHeight = 595.28
const pageMargin = 44
const whiteText = rgb(1, 1, 1)
const mutedText = rgb(0.92, 0.92, 0.98)

function channels(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255
  ]
}

function spacedLabel(value: string) {
  return value.toUpperCase().split('').join(' ')
}

function drawCenteredText(
  page: PDFPage,
  text: string,
  options: { y: number, font: PDFFont, size: number, color: ReturnType<typeof rgb> }
) {
  const size = Math.min(options.size, 552 / options.font.widthOfTextAtSize(text, 1))
  page.drawText(text, {
    ...options,
    x: (pageWidth - options.font.widthOfTextAtSize(text, size)) / 2,
    size
  })
}

function roundedRectPath(width: number, height: number, radius: number) {
  const r = Math.min(radius, height / 2, width / 2)

  return `M ${r} 0 H ${width - r} A ${r} ${r} 0 0 1 ${width} ${r} V ${height - r} A ${r} ${r} 0 0 1 ${width - r} ${height} H ${r} A ${r} ${r} 0 0 1 0 ${height - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`
}

// Native PDF gradients keep the engraved lines sharp at print resolution.
function drawFoil(page: PDFPage, type: EventCertificateEventType) {
  const { base, light, flare } = certificateFinishes[type]
  const { context } = page.doc
  const shadings = context.obj({})
  page.node.normalizedEntries().Resources.set(PDFName.of('Shading'), shadings)

  function gradient(name: string, coords: number[], colors: string[], blend: 'Normal' | 'Screen' | 'Multiply', opacity: number) {
    const stops = colors.map(channels)
    const segments = stops.slice(1).map((color, i) => ({
      FunctionType: 2, Domain: [0, 1], C0: stops[i], C1: color, N: 1
    }))
    const key = PDFName.of(name)
    shadings.set(key, context.obj({
      ShadingType: coords.length === 4 ? 2 : 3,
      ColorSpace: 'DeviceRGB',
      Coords: coords,
      Extend: [true, true],
      Function: {
        FunctionType: 3, Domain: [0, 1], Functions: segments,
        Bounds: segments.slice(1).map((_, i) => (i + 1) / segments.length),
        Encode: segments.flatMap(() => [0, 1])
      }
    }))
    const state = page.node.newExtGState(name, context.obj({ BM: blend, ca: opacity }))
    page.pushOperators(pushGraphicsState(), setGraphicsState(state), PDFOperator.of(PDFOperatorNames.ShadingFill, [key]), popGraphicsState())
  }

  gradient('Ink', [0, pageHeight, pageWidth, 370], base, 'Normal', 1)
  gradient('Silk', [0, 480, pageWidth, 110], [
    flare, '#000000', light, '#000000', '#9d9db3', '#000000', flare, '#000000', light
  ], 'Screen', 0.25)
  const engraving = certificateEngraving(type)
  const sx = pageWidth / 1200
  const sy = pageHeight / 630
  for (const side of [1, -1]) {
    const x = side === 1 ? 92 * sx : pageWidth - 92 * sx
    const y = pageHeight - 254 * sy
    gradient(`Light${side}`, [x, y, 0, x, y, 150], ['#ffffff', light, '#000000'], 'Screen', 0.54)
    page.pushOperators(pushGraphicsState(), translate(side === 1 ? 0 : pageWidth, pageHeight), scale(side * sx, sy))
    for (const { path, width, opacity } of engraving) {
      page.drawSvgPath(path, { borderWidth: width, borderColor: whiteText, borderOpacity: opacity * 0.8 })
    }
    page.pushOperators(popGraphicsState())
  }
  gradient('Shade', [0, pageHeight, 0, 0], ['#c5bfdb', '#ffffff', '#ffffff', '#aca7c8', '#382858'], 'Multiply', 1)
  for (const [inset, width, opacity] of [[16, 1, 0.8], [20, 0.5, 0.4]] as const) {
    page.drawSvgPath(roundedRectPath(pageWidth - inset * 2, pageHeight - inset * 2, 30 - inset), {
      x: inset, y: pageHeight - inset, borderColor: whiteText, borderOpacity: opacity, borderWidth: width
    })
  }
  for (const [x, y, size] of certificateGlints) {
    page.drawSvgPath(glintPath, { x: x * sx, y: pageHeight - y * sy, scale: size * sx, color: whiteText })
  }
}

function drawAward(page: PDFPage, font: PDFFont, certificate: EventCertificate, y: number) {
  const badge = certificateBadge(certificate)
  const center = pageWidth / 2
  if (!badge) {
    page.drawSvgPath(glintPath, { x: center, y, scale: 12, color: whiteText })
    for (const side of [-1, 1]) {
      page.drawLine({
        start: { x: center + side * 16, y }, end: { x: center + side * 62, y },
        thickness: 0.7, color: whiteText, opacity: 0.7
      })
    }
    return whiteText
  }

  const edge = rgb(...channels(badge.edge))
  const ink = rgb(...channels(badge.ink))
  const label = spacedLabel(badge.label)
  const width = font.widthOfTextAtSize(label, 11) + 52
  const left = center - width / 2
  page.drawSvgPath(roundedRectPath(width, 28, 14), {
    x: left, y: y + 14, color: rgb(...channels(badge.metal)), borderColor: edge, borderWidth: 1.2
  })
  page.drawSvgPath(badge.path, { x: left + 14, y: y + 7, scale: 0.58, color: ink })
  page.drawText(label, { x: left + 36, y: y - 4, color: ink, size: 11, font })
  return edge
}

function drawVerificationQrCode(page: PDFPage, verifyUrl: string, options: { x: number, y: number, size: number }) {
  const qr = qrcode(0, 'M')
  qr.addData(verifyUrl)
  qr.make()

  const moduleCount = qr.getModuleCount()
  const quietZone = 7
  const cellSize = (options.size - quietZone * 2) / moduleCount

  page.drawSvgPath(roundedRectPath(options.size, options.size, 8), {
    x: options.x,
    y: options.y + options.size,
    color: rgb(1, 1, 1)
  })

  for (let row = 0; row < moduleCount; row += 1) {
    for (let column = 0; column < moduleCount; column += 1) {
      if (!qr.isDark(row, column)) {
        continue
      }

      page.drawRectangle({
        x: options.x + quietZone + column * cellSize,
        y: options.y + options.size - quietZone - (row + 1) * cellSize,
        width: cellSize,
        height: cellSize,
        color: rgb(0.04, 0.05, 0.08)
      })
    }
  }
}

function drawFooterCells(
  page: PDFPage,
  certificate: EventCertificate,
  font: PDFFont,
  availableWidth: number
) {
  const locationLine = [certificate.city, certificate.country].filter(part => part.trim().length > 0).join(', ')
  const cells = [
    { label: 'EVENT TYPE', value: eventCertificateTypeLabels[certificate.eventType] },
    { label: 'EVENT DATE', value: certificate.eventDateLabel },
    ...(locationLine ? [{ label: 'LOCATION', value: locationLine }] : []),
    ...(certificate.role === 'participant' && certificate.trackName ? [{ label: 'TRACK', value: certificate.trackName }] : []),
    { label: 'CERTIFICATE ID', value: certificate.certificateId }
  ]

  const labelSize = 7.5
  const valueSize = 10.5
  const widths = cells.map(cell => Math.max(
    font.widthOfTextAtSize(spacedLabel(cell.label), labelSize),
    font.widthOfTextAtSize(cell.value, valueSize)
  ))
  const totalWidth = widths.reduce((sum, width) => sum + width, 0)
  const gap = Math.max(14, (availableWidth - totalWidth) / (cells.length - 1))
  const fit = Math.min(1, (availableWidth - gap * (cells.length - 1)) / totalWidth)

  let cursor = pageMargin

  cells.forEach((cell, index) => {
    page.drawText(spacedLabel(cell.label), {
      x: cursor,
      y: 112,
      font,
      size: labelSize * fit,
      color: mutedText,
      opacity: 0.75
    })
    page.drawText(cell.value, {
      x: cursor,
      y: 95,
      font,
      size: valueSize * fit,
      color: whiteText
    })

    cursor += (widths[index] ?? 0) * fit

    if (index < cells.length - 1) {
      page.drawLine({
        start: { x: cursor + gap / 2, y: 92 },
        end: { x: cursor + gap / 2, y: 122 },
        thickness: 1,
        color: rgb(1, 1, 1),
        opacity: 0.22
      })
      cursor += gap
    }
  })
}

export async function renderEventCertificatePdf(certificate: EventCertificate, verifyUrl: string) {
  const [fonts, badgeBytes] = await Promise.all([loadCertificateFonts(), loadCertificateBadge()])

  const document = await PDFDocument.create()
  document.registerFontkit(fontkit)
  const { title, contribution } = certificateRoleDetails[certificate.role]
  document.setTitle(`${title} - ${certificate.eventName}`)
  document.setSubject(`${certificate.participantName} ${contribution} ${certificate.eventName}`)
  document.setAuthor('Codex Events')

  const regular = await document.embedFont(fonts.regular, { subset: true })
  const semiBold = await document.embedFont(fonts.semiBold, { subset: true })
  const badge = await document.embedPng(badgeBytes)
  const page = document.addPage([pageWidth, pageHeight])

  drawFoil(page, certificate.eventType)
  page.drawText(spacedLabel('Codex'), { x: pageMargin, y: 539, font: semiBold, size: 15, color: whiteText })
  page.drawText(spacedLabel('Events'), { x: pageMargin, y: 517, font: semiBold, size: 15, color: whiteText })
  page.drawImage(badge, { x: pageWidth - 110, y: 490, width: 78, height: 78 })

  const teamLine = [
    certificate.projectName,
    certificate.teamName ? `Team ${certificate.teamName}` : ''
  ].filter(Boolean).join(' · ')
  const offset = certificate.role === 'mentor' || certificate.placement || teamLine ? 0 : 32
  const awardColor = drawAward(page, semiBold, certificate, 482 - offset)
  drawCenteredText(page, spacedLabel(certificateHeading(certificate.role)), {
    y: 437 - offset, font: semiBold, size: 12, color: mutedText
  })
  drawCenteredText(page, certificate.participantName.toUpperCase(), {
    y: 365 - offset, font: semiBold, size: 56, color: whiteText
  })
  drawCenteredText(page, contribution, {
    y: 331 - offset, font: regular, size: 13, color: mutedText
  })
  drawCenteredText(page, certificate.eventName, {
    y: 294 - offset, font: semiBold, size: 23, color: whiteText
  })

  if (certificate.role === 'mentor' && certificate.trackName) {
    drawCenteredText(page, certificate.trackName, {
      y: 256, font: semiBold, size: 18, color: awardColor
    })
  }
  if (certificate.placement) {
    drawCenteredText(page, [formatEventCertificatePlacement(certificate.placement), ...certificate.prizes].join(' · '), {
      y: 242, font: semiBold, size: 14, color: awardColor
    })
  }

  if (teamLine) {
    drawCenteredText(page, teamLine, {
      y: certificate.placement ? 219 : 242, font: regular, size: 12, color: mutedText
    })
  }

  page.drawLine({
    start: { x: pageMargin, y: 146 },
    end: { x: pageWidth - pageMargin, y: 146 },
    thickness: 1,
    color: rgb(1, 1, 1),
    opacity: 0.18
  })

  const qrSize = 88
  const footerWidth = pageWidth - pageMargin * 2 - qrSize - 24
  drawFooterCells(page, certificate, semiBold, footerWidth)
  drawVerificationQrCode(page, verifyUrl, {
    x: pageWidth - pageMargin - qrSize,
    y: 42,
    size: qrSize
  })

  page.drawText(`Verify at ${verifyUrl}`, {
    x: pageMargin,
    y: 66,
    font: regular,
    size: 9,
    maxWidth: footerWidth,
    wordBreaks: [''],
    lineHeight: 11,
    color: mutedText,
    opacity: 0.8
  })

  return document.save()
}
