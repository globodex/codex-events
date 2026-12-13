import { Resvg, initWasm as initResvgWasm } from '@resvg/resvg-wasm'
import qrcode from 'qrcode-generator'
import satori, { init as initSatori } from 'satori/standalone'

import { loadCertificateBadge } from '#server/domains/events/certificate-badge'
import { loadCertificateFonts } from '#server/domains/events/certificate-fonts'
import { resvgWasmModule, layoutWasmModule } from '#server/domains/events/certificate-wasm.mjs'
import { certificateBadge, certificateFoilDataUrl, glintPath } from '#shared/domains/events/certificate-design'
import type { EventCertificate } from '#shared/domains/events/certificates'
import { certificateHeading, eventCertificateTypeLabels } from '#shared/domains/events/certificates'

export const certificateImageWidth = 1200
export const certificateImageHeight = 630

interface CertificateImageNode {
  type: 'div' | 'img'
  key: null
  props: {
    style: Record<string, string | number>
    src?: string
    width?: number
    height?: number
    children?: CertificateImageNode[] | string
  }
}

function box(style: Record<string, string | number>, children?: CertificateImageNode[] | string): CertificateImageNode {
  return {
    type: 'div',
    key: null,
    props: {
      style: { display: 'flex', boxSizing: 'border-box', ...style },
      children
    }
  }
}

function toBase64(data: ArrayBuffer) {
  const bytes = new Uint8Array(data)
  let binary = ''

  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  }

  return btoa(binary)
}

function image(src: string, width: number, height: number, style: CertificateImageNode['props']['style'] = {}): CertificateImageNode {
  return { type: 'img', key: null, props: { src, width, height, style: { width, height, ...style } } }
}

function svgIcon(path: string, viewBox: string, color: string, size: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="${path}" fill="${color}"/></svg>`
  return image(`data:image/svg+xml;base64,${btoa(svg)}`, size, size)
}

function buildVerificationQrCodeDataUrl(verifyUrl: string) {
  const qr = qrcode(0, 'M')
  qr.addData(verifyUrl)
  qr.make()

  const moduleCount = qr.getModuleCount()
  let modulePath = ''

  for (let row = 0; row < moduleCount; row += 1) {
    for (let column = 0; column < moduleCount; column += 1) {
      if (qr.isDark(row, column)) {
        modulePath += `M${column} ${row}h1v1h-1z`
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${moduleCount}" height="${moduleCount}" viewBox="0 0 ${moduleCount} ${moduleCount}" shape-rendering="crispEdges"><path d="${modulePath}" fill="#0a0d14"/></svg>`

  return `data:image/svg+xml;base64,${btoa(svg)}`
}

let rendererReadyPromise: Promise<void> | null = null

function ensureCertificateRendererReady() {
  rendererReadyPromise ??= (async () => {
    await initSatori(layoutWasmModule)
    await initResvgWasm(resvgWasmModule)
  })()

  return rendererReadyPromise
}

function footerCell(label: string, value: string, maxWidth?: number) {
  return box({ flexDirection: 'column', gap: 8 }, [
    box({ fontSize: 13, fontWeight: 600, letterSpacing: 3, color: '#e5e3ff' }, label),
    box({ fontSize: 18, fontWeight: 600, lineClamp: 2, wordBreak: 'break-word', ...(maxWidth && { maxWidth }) }, value)
  ])
}

function buildCertificateImageTree(certificate: EventCertificate, verifyUrl: string, badgeDataUrl: string) {
  const badge = certificateBadge(certificate)
  const participantName = certificate.participantName.toUpperCase()
  const track = certificate.role === 'participant' ? certificate.trackName : null
  const mentorTrack = certificate.role === 'mentor' ? certificate.trackName : null
  const assignment = mentorTrack && badge
    ? box({
        maxWidth: 775,
        fontSize: mentorTrack.length > 58 ? 19 : 23,
        fontWeight: 600,
        lineClamp: 3,
        wordBreak: 'break-word',
        textWrap: 'balance',
        textAlign: 'center',
        color: badge.edge
      }, mentorTrack)
    : null
  const rule = box({ width: 68, height: 1, backgroundColor: '#ffffffaa' })

  return box({
    width: certificateImageWidth,
    height: certificateImageHeight,
    padding: '42px 62px',
    flexDirection: 'column',
    fontFamily: 'Inter',
    color: '#ffffff'
  }, [
    image(certificateFoilDataUrl(certificate.eventType), certificateImageWidth, certificateImageHeight, {
      position: 'absolute', top: 0, left: 0
    }),
    image(badgeDataUrl, 104, 104, { position: 'absolute', top: 35, right: 42 }),
    box({ position: 'absolute', left: 55, top: 47, flexDirection: 'column', gap: 5, fontSize: 20, fontWeight: 600, letterSpacing: 6 }, [
      box({}, 'CODEX'),
      box({}, 'EVENTS')
    ]),
    // Satori paints positioned artwork above static siblings. Keep both text groups in front.
    box({
      position: 'relative',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      flex: 1,
      gap: mentorTrack ? 13 : 18
    }, [
      badge
        ? box({
            alignItems: 'center',
            gap: 10,
            borderRadius: 30,
            padding: '9px 22px',
            border: `1px solid ${badge.edge}`,
            backgroundImage: `linear-gradient(115deg, ${badge.metal}, ${badge.edge} 27%, ${badge.metal} 55%, ${badge.edge} 95%)`,
            color: badge.ink,
            fontSize: 16,
            fontWeight: 600,
            letterSpacing: 4
          }, [
            svgIcon(badge.path, '0 0 24 24', badge.ink, 18),
            box({}, badge.label.toUpperCase())
          ])
        : box({ alignItems: 'center', gap: 8 }, [rule, svgIcon(glintPath, '-1 -1 2 2', '#ffffff', 32), rule]),
      box({ fontSize: 18, fontWeight: 600, letterSpacing: 6 }, certificateHeading(certificate.role).toUpperCase()),
      box({
        maxWidth: 840,
        fontSize: Math.min(92, Math.max(30, Math.floor(1100 / participantName.length))),
        fontWeight: 600,
        lineHeight: 1.1,
        lineClamp: 3,
        textAlign: 'center',
        textWrap: 'balance',
        wordBreak: 'break-word',
        backgroundImage: 'linear-gradient(176deg, #97e5ff, #ffffff 29%, #ffffff 44%, #dbdfff 59%, #ffffff 79%, #c8efff)',
        backgroundClip: 'text',
        color: 'transparent'
      }, participantName),
      box({
        maxWidth: 760,
        fontSize: certificate.eventName.length > 44 ? 22 : 29,
        fontWeight: 600,
        lineClamp: 2,
        wordBreak: 'break-word',
        textWrap: 'balance',
        textAlign: 'center'
      }, certificate.eventName),
      ...(assignment ? [assignment] : [])
    ]),
    box({
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 16
    }, [
      footerCell('EVENT TYPE', eventCertificateTypeLabels[certificate.eventType]),
      footerCell('EVENT DATE', certificate.eventDateLabel),
      ...(track ? [footerCell('TRACK', track, 224)] : []),
      footerCell('CERTIFICATE ID', certificate.certificateId),
      box({ padding: 10, backgroundColor: '#ffffff', borderRadius: 12 }, [
        image(buildVerificationQrCodeDataUrl(verifyUrl), 96, 96)
      ])
    ])
  ])
}

export async function renderEventCertificatePng(certificate: EventCertificate, verifyUrl: string) {
  await ensureCertificateRendererReady()
  const [fonts, badgeBytes] = await Promise.all([loadCertificateFonts(), loadCertificateBadge()])
  const badgeDataUrl = `data:image/png;base64,${toBase64(badgeBytes)}`

  const svg = await satori(buildCertificateImageTree(certificate, verifyUrl, badgeDataUrl), {
    width: certificateImageWidth,
    height: certificateImageHeight,
    fonts: [
      { name: 'Inter', data: fonts.regular, weight: 400, style: 'normal' },
      { name: 'Inter', data: fonts.semiBold, weight: 600, style: 'normal' }
    ]
  })

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'original' }
  })

  return resvg.render().asPng()
}
