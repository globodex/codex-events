<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'

import { certificateBadge, certificateFoilDataUrl } from '#shared/domains/events/certificate-design'
import type { EventCertificate } from '#shared/domains/events/certificates'
import {
  certificateHeading,
  certificateRoleDetails,
  eventCertificateTypeLabels
} from '#shared/domains/events/certificates'

import platformMarkWhite from '~/assets/images/platform-mark-white.png'

const props = defineProps<{
  certificate: EventCertificate
  celebrate?: boolean
  variant?: 'holo' | 'normal'
}>()

const isHolo = computed(() => props.variant !== 'normal')
const foil = computed(() => certificateFoilDataUrl(props.certificate.eventType))
const markGradientId = useId()
const stageElement = ref<HTMLElement | null>(null)
const isPointerActive = ref(false)
const tiltX = ref(0)
const tiltY = ref(0)
const glareX = ref(50)
const glareY = ref(30)
const reducedMotion = usePreferredReducedMotion()

const tiltTarget = { x: 0, y: 0, glareX: 50, glareY: 30 }
let tiltFrame = 0

function stopTiltLoop() {
  if (tiltFrame) {
    cancelAnimationFrame(tiltFrame)
    tiltFrame = 0
  }
}

function runTiltLoop() {
  tiltFrame = 0
  tiltX.value += (tiltTarget.x - tiltX.value) * 0.18
  tiltY.value += (tiltTarget.y - tiltY.value) * 0.18
  glareX.value += (tiltTarget.glareX - glareX.value) * 0.18
  glareY.value += (tiltTarget.glareY - glareY.value) * 0.18

  const settled = Math.abs(tiltTarget.x - tiltX.value) < 0.01 && Math.abs(tiltTarget.y - tiltY.value) < 0.01

  if (!settled && isPointerActive.value) {
    tiltFrame = requestAnimationFrame(runTiltLoop)
  }
}

function handlePointerMove(event: PointerEvent) {
  const element = stageElement.value

  if (!element || !isHolo.value || reducedMotion.value === 'reduce') {
    return
  }

  const rect = element.getBoundingClientRect()
  const pointerX = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  const pointerY = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))

  isPointerActive.value = true
  tiltTarget.x = (pointerX - 0.5) * 12
  tiltTarget.y = (0.5 - pointerY) * 10
  tiltTarget.glareX = pointerX * 100
  tiltTarget.glareY = pointerY * 100

  if (!tiltFrame) {
    tiltFrame = requestAnimationFrame(runTiltLoop)
  }
}

function resetTilt() {
  stopTiltLoop()
  isPointerActive.value = false
  tiltTarget.x = 0
  tiltTarget.y = 0
  tiltTarget.glareX = 50
  tiltTarget.glareY = 30
  tiltX.value = 0
  tiltY.value = 0
  glareX.value = 50
  glareY.value = 30
}

onBeforeUnmount(stopTiltLoop)

const cardStyle = computed(() => ({
  transform: `rotateX(${tiltY.value.toFixed(2)}deg) rotateY(${tiltX.value.toFixed(2)}deg)`,
  transition: isPointerActive.value ? 'none' : 'transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1)'
}))

const glareStyle = computed(() => ({
  transform: `translate(${glareX.value - 50}%, ${glareY.value - 50}%)`,
  opacity: isPointerActive.value ? 1 : 0
}))

const sheenStyle = computed(() => ({
  transform: `translateX(${tiltX.value * 7}%)`,
  opacity: isPointerActive.value ? 1 : 0
}))

const isCelebrating = ref(false)
let celebrationTimeout: ReturnType<typeof setTimeout> | undefined

watch(() => props.celebrate, (celebrate) => {
  if (!celebrate) {
    return
  }

  isCelebrating.value = true
  clearTimeout(celebrationTimeout)
  celebrationTimeout = setTimeout(() => {
    isCelebrating.value = false
  }, 2400)
})

onBeforeUnmount(() => clearTimeout(celebrationTimeout))

const celebrationSparkSeeds = [
  { left: '24%', top: '30%', dx: '-90px', dy: '-110px', delay: '0ms', tone: 'gold' },
  { left: '50%', top: '18%', dx: '10px', dy: '-130px', delay: '60ms', tone: 'plain' },
  { left: '74%', top: '28%', dx: '110px', dy: '-90px', delay: '120ms', tone: 'accent' },
  { left: '14%', top: '52%', dx: '-130px', dy: '-10px', delay: '90ms', tone: 'plain' },
  { left: '86%', top: '50%', dx: '130px', dy: '-20px', delay: '40ms', tone: 'gold' },
  { left: '30%', top: '74%', dx: '-100px', dy: '90px', delay: '150ms', tone: 'accent' },
  { left: '52%', top: '82%', dx: '0px', dy: '120px', delay: '110ms', tone: 'gold' },
  { left: '72%', top: '72%', dx: '110px', dy: '90px', delay: '30ms', tone: 'plain' },
  { left: '40%', top: '24%', dx: '-50px', dy: '-120px', delay: '180ms', tone: 'gold' },
  { left: '62%', top: '22%', dx: '60px', dy: '-115px', delay: '200ms', tone: 'plain' },
  { left: '20%', top: '40%', dx: '-120px', dy: '-60px', delay: '230ms', tone: 'plain' },
  { left: '80%', top: '38%', dx: '120px', dy: '-60px', delay: '170ms', tone: 'accent' }
] as const

const celebrationSparkTones = computed(() => isHolo.value
  ? { gold: '#ffe9a8', plain: '#ffffff', accent: '#c4b5ff' }
  : { gold: '#f59e0b', plain: '#6366f1', accent: '#a855f7' })
const celebrationSparks = computed(() => celebrationSparkSeeds.map(seed => ({
  ...seed,
  color: celebrationSparkTones.value[seed.tone]
})))

const typeLabel = computed(() => eventCertificateTypeLabels[props.certificate.eventType])

const badge = computed(() => certificateBadge(props.certificate))
const participantTrack = computed(() => props.certificate.role === 'participant' ? props.certificate.trackName : null)
const certificateTitle = computed(() => certificateRoleDetails[props.certificate.role].title)
const badgeStyle = computed(() => {
  if (!badge.value || (!isHolo.value && props.certificate.role === 'participant')) return
  const { ink, edge, metal } = badge.value
  return { 'color': ink, '--edge': edge, '--metal': metal }
})

const participantNameSize = computed(() => {
  const length = props.certificate.participantName.length
  return `${Math.min(7.6, Math.max(3.2, 94 / length))}cqw`
})
</script>

<template>
  <div
    class="certificate-card-stage relative w-full"
    :class="[`certificate-card-stage--${certificate.eventType}`, { 'certificate-card-stage--normal': !isHolo }]"
    data-testid="event-certificate-card"
    :data-variant="isHolo ? 'holo' : 'normal'"
  >
    <div
      ref="stageElement"
      class="certificate-card-perspective"
      @pointermove="handlePointerMove"
      @pointerleave="resetTilt"
      @pointercancel="resetTilt"
    >
      <div
        class="certificate-card text-left"
        :class="{ 'certificate-card--celebrating': isCelebrating }"
        :style="cardStyle"
        role="img"
        :aria-label="`${certificate.participantName} — ${certificateTitle}, ${certificate.eventName}`"
      >
        <template v-if="isHolo">
          <img
            :src="foil"
            alt=""
            class="pointer-events-none absolute inset-0 size-full"
          >
          <div
            class="certificate-card__sheen"
            :class="{ 'certificate-card__sheen--celebrating': isCelebrating }"
            :style="sheenStyle"
            aria-hidden="true"
          />
          <div
            class="certificate-card__glare"
            :style="glareStyle"
            aria-hidden="true"
          />
        </template>

        <img
          v-if="isHolo"
          :src="platformMarkWhite"
          alt=""
          aria-hidden="true"
          class="certificate-card__mark absolute right-[3.6cqw] top-[6%] z-0 w-[9cqw]"
        >
        <svg
          v-else
          class="certificate-card__mark certificate-card__mark--normal absolute right-[4.5cqw] top-[9%] z-0 w-[max(44px,13cqw)]"
          viewBox="0 0 120 120"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              :id="`certificate-mark-gradient-${markGradientId}`"
              x1="38"
              y1="6"
              x2="74"
              y2="116"
              gradientUnits="userSpaceOnUse"
            >
              <stop
                offset="0"
                stop-color="var(--certificate-mark-from)"
              />
              <stop
                offset="0.55"
                stop-color="var(--certificate-mark-via)"
              />
              <stop
                offset="1"
                stop-color="var(--certificate-mark-to)"
              />
            </linearGradient>
          </defs>
          <g :fill="`url(#certificate-mark-gradient-${markGradientId})`">
            <circle
              cx="44"
              cy="36"
              r="25"
            />
            <circle
              cx="78"
              cy="32"
              r="21"
            />
            <circle
              cx="97"
              cy="56"
              r="19"
            />
            <circle
              cx="90"
              cy="82"
              r="20"
            />
            <circle
              cx="62"
              cy="92"
              r="21"
            />
            <circle
              cx="34"
              cy="84"
              r="20"
            />
            <circle
              cx="22"
              cy="56"
              r="19"
            />
            <circle
              cx="60"
              cy="60"
              r="32"
            />
          </g>
          <path
            d="M 45 44 L 60 59 L 45 74"
            fill="none"
            stroke="#ffffff"
            stroke-width="9"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <line
            x1="68"
            y1="78"
            x2="88"
            y2="78"
            stroke="#ffffff"
            stroke-width="9"
            stroke-linecap="round"
          />
        </svg>

        <div
          class="relative z-10 flex min-h-[inherit] flex-col px-[5cqw] py-[3.8cqw]"
          aria-hidden="true"
        >
          <p class="absolute left-[4.5cqw] top-[3.8cqw] text-[length:var(--certificate-wordmark-size)] font-bold leading-[1.45] tracking-[var(--certificate-wordmark-tracking)] text-[var(--certificate-ink-strong)]">
            CODEX<br>EVENTS
          </p>

          <div class="certificate-card__body flex flex-1 flex-col items-center justify-center text-center">
            <p
              v-if="badge"
              class="certificate-card__placement mb-[max(5px,1.3cqw)]"
              :class="`certificate-card__placement--${badge.kind}`"
              :style="badgeStyle"
              :data-testid="certificate.role === 'participant' ? 'certificate-card-placement' : 'certificate-card-role'"
            >
              <svg
                class="size-[max(9px,1.5cqw)]"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path :d="badge.path" />
              </svg>
              {{ badge.label.toUpperCase() }}
            </p>
            <div
              v-else-if="isHolo"
              class="certificate-card__ornament"
            />
            <p class="text-[max(8px,1.4cqw)] font-semibold tracking-[var(--certificate-title-tracking)] text-[var(--certificate-ink)]">
              {{ certificateHeading(certificate.role).toUpperCase() }}
            </p>
            <p
              class="certificate-card__name mt-[max(6px,1.2cqw)] max-w-[68cqw] font-bold uppercase leading-[1.12] tracking-[0.015em]"
              :style="{ fontSize: participantNameSize }"
            >
              {{ certificate.participantName }}
            </p>
            <p class="certificate-card__event">
              {{ certificate.eventName }}
            </p>
            <p
              v-if="certificate.role === 'mentor'"
              class="mt-[max(3px,0.65cqw)] max-w-[65cqw] text-[max(10px,1.8cqw)] font-semibold leading-tight text-balance wrap-anywhere"
              :style="{ color: isHolo ? badge?.edge : 'var(--certificate-normal-accent-deep)' }"
            >
              {{ certificate.trackName }}
            </p>
          </div>

          <div
            class="certificate-card__footer"
            :class="{ 'certificate-card__footer--track': participantTrack }"
          >
            <div class="flex items-center gap-[max(7px,1.1cqw)]">
              <span class="certificate-card__icon-tile">
                <AppIcon
                  name="i-lucide-box"
                  class="size-[max(11px,1.7cqw)]"
                />
              </span>
              <span class="flex flex-col gap-[max(2px,0.4cqw)]">
                <span class="text-[max(7px,1cqw)] font-semibold tracking-[0.28em] text-[var(--certificate-ink-soft)]">EVENT TYPE</span>
                <span class="whitespace-nowrap text-[max(9px,1.5cqw)] font-semibold text-[var(--certificate-ink-strong)]">{{ typeLabel }}</span>
              </span>
            </div>

            <div class="certificate-card__divider" />
            <div class="flex items-center gap-[max(7px,1.1cqw)]">
              <span class="certificate-card__icon-tile">
                <AppIcon
                  name="i-lucide-calendar-days"
                  class="size-[max(11px,1.7cqw)]"
                />
              </span>
              <span class="flex flex-col gap-[max(2px,0.4cqw)]">
                <span class="text-[max(7px,1cqw)] font-semibold tracking-[0.28em] text-[var(--certificate-ink-soft)]">EVENT DATE</span>
                <span class="whitespace-nowrap text-[max(9px,1.5cqw)] font-semibold text-[var(--certificate-ink-strong)]">{{ certificate.eventDateLabel }}</span>
              </span>
            </div>

            <template v-if="participantTrack">
              <div class="certificate-card__divider" />
              <div class="flex min-w-0 items-center gap-[max(7px,1.1cqw)]">
                <span class="certificate-card__icon-tile">
                  <AppIcon
                    name="i-lucide-wrench"
                    class="size-[max(11px,1.7cqw)]"
                  />
                </span>
                <span class="flex min-w-0 flex-col gap-[max(2px,0.4cqw)]">
                  <span class="text-[max(7px,1cqw)] font-semibold tracking-[0.28em] text-[var(--certificate-ink-soft)]">TRACK</span>
                  <span class="line-clamp-2 whitespace-normal text-[max(9px,1.5cqw)] font-semibold leading-tight wrap-anywhere text-[var(--certificate-ink-strong)]">{{ participantTrack }}</span>
                </span>
              </div>
            </template>

            <div class="certificate-card__divider" />
            <div class="flex items-center gap-[max(7px,1.1cqw)]">
              <span class="certificate-card__icon-tile">
                <AppIcon
                  name="i-lucide-shield-check"
                  class="size-[max(11px,1.7cqw)]"
                />
              </span>
              <span class="flex flex-col gap-[max(2px,0.4cqw)]">
                <span class="text-[max(7px,1cqw)] font-semibold tracking-[0.28em] text-[var(--certificate-ink-soft)]">CERTIFICATE ID</span>
                <span class="whitespace-nowrap text-[max(9px,1.5cqw)] font-semibold text-[var(--certificate-ink-strong)]">{{ certificate.certificateId }}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div
      v-if="isCelebrating"
      class="pointer-events-none absolute inset-0 z-20"
      aria-hidden="true"
    >
      <span
        v-for="(spark, index) in celebrationSparks"
        :key="index"
        class="certificate-card__celebration-spark"
        :style="{ 'left': spark.left, 'top': spark.top, 'color': spark.color, 'animationDelay': spark.delay, '--spark-dx': spark.dx, '--spark-dy': spark.dy }"
      />
    </div>

    <div
      class="certificate-card__reflection"
      aria-hidden="true"
    />
  </div>
</template>

<style scoped>
.certificate-card-stage {
  container-type: inline-size;
  --certificate-ink-strong: #ffffff;
  --certificate-ink: rgba(255, 255, 255, 0.9);
  --certificate-ink-soft: rgba(255, 255, 255, 0.85);
  --certificate-wordmark-size: 1.65cqw;
  --certificate-wordmark-tracking: 0.32em;
  --certificate-title-tracking: 0.35em;
}

.certificate-card-perspective {
  perspective: 1400px;
  touch-action: pan-y;
}

.certificate-card {
  position: relative;
  min-height: 47cqw;
  border-radius: 2.9cqw;
  border: 1px solid rgb(255 255 255 / 65%);
  overflow: hidden;
  isolation: isolate;
  box-shadow:
    0 0 36px -9px var(--certificate-edge-glow),
    0 24px 60px -28px var(--certificate-edge-glow);
}

.certificate-card-stage--build {
  --certificate-edge-glow: rgba(91, 105, 255, 0.55);
}

.certificate-card-stage--hackathon {
  --certificate-edge-glow: rgba(232, 86, 180, 0.5);
}

.certificate-card-stage--meetup {
  --certificate-edge-glow: rgba(45, 205, 220, 0.5);
}

.certificate-card-stage--normal {
  --certificate-ink-strong: #131c3f;
  --certificate-ink: #313b5e;
  --certificate-ink-soft: #5b647c;
}

.certificate-card-stage--normal.certificate-card-stage--build {
  --certificate-normal-accent: #4753f0;
  --certificate-normal-accent-deep: #2733c8;
  --certificate-normal-tint: #eef0fe;
  --certificate-normal-tint-strong: rgba(79, 93, 240, 0.10);
  --certificate-normal-glow: rgba(79, 93, 240, 0.28);
  --certificate-mark-from: #a78bfa;
  --certificate-mark-via: #5560f5;
  --certificate-mark-to: #2c3bee;
}

.certificate-card-stage--normal.certificate-card-stage--hackathon {
  --certificate-normal-accent: #b423a8;
  --certificate-normal-accent-deep: #87187d;
  --certificate-normal-tint: #fdeef8;
  --certificate-normal-tint-strong: rgba(200, 38, 150, 0.10);
  --certificate-normal-glow: rgba(200, 38, 150, 0.24);
  --certificate-mark-from: #d18bf5;
  --certificate-mark-via: #c43bd8;
  --certificate-mark-to: #e8447f;
}

.certificate-card-stage--normal.certificate-card-stage--meetup {
  --certificate-normal-accent: #0a9b95;
  --certificate-normal-accent-deep: #077772;
  --certificate-normal-tint: #e9faf7;
  --certificate-normal-tint-strong: rgba(13, 148, 136, 0.10);
  --certificate-normal-glow: rgba(13, 148, 136, 0.24);
  --certificate-mark-from: #5ad7e8;
  --certificate-mark-via: #18a7c4;
  --certificate-mark-to: #0c8f86;
}

.certificate-card-stage--normal .certificate-card {
  border: 1px solid rgba(19, 28, 63, 0.14);
  background:
    radial-gradient(70% 110% at 100% 0%, var(--certificate-normal-tint-strong) 0%, rgba(255, 255, 255, 0) 55%),
    linear-gradient(180deg, #ffffff 0%, #fbfbfe 55%, var(--certificate-normal-tint) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.9),
    0 1px 2px rgba(19, 28, 63, 0.06),
    0 18px 60px -30px var(--certificate-normal-glow),
    0 28px 56px -28px rgba(19, 28, 63, 0.28);
}

.certificate-card-stage--normal .certificate-card__name {
  background-image: linear-gradient(180deg, #1d2750 30%, var(--certificate-normal-accent-deep) 125%);
  filter: none;
}

.certificate-card-stage--normal .certificate-card__mark--normal {
  filter: drop-shadow(0 0.5cqw 1.4cqw var(--certificate-normal-glow));
  opacity: 1;
}

.certificate-card-stage--normal .certificate-card__icon-tile {
  border-color: color-mix(in srgb, var(--certificate-normal-accent) 28%, transparent);
  background: color-mix(in srgb, var(--certificate-normal-accent) 8%, transparent);
  color: var(--certificate-normal-accent-deep);
}

.certificate-card-stage--normal .certificate-card__divider {
  background: rgba(19, 28, 63, 0.14);
}

.certificate-card-stage--normal .certificate-card__placement--gold {
  color: #92400e;
  border-color: rgba(217, 119, 6, 0.45);
  background: rgba(251, 191, 36, 0.16);
  box-shadow: none;
}

.certificate-card-stage--normal .certificate-card__placement--silver {
  color: #475569;
  border-color: rgba(100, 116, 139, 0.42);
  background: rgba(148, 163, 184, 0.16);
  box-shadow: none;
}

.certificate-card-stage--normal .certificate-card__placement--bronze {
  color: #9a3412;
  border-color: rgba(194, 93, 32, 0.45);
  background: rgba(234, 138, 66, 0.16);
  box-shadow: none;
}

.certificate-card-stage--normal .certificate-card__reflection {
  background: radial-gradient(50% 100% at 50% 0%, rgba(19, 28, 63, 0.22) 0%, rgba(0, 0, 0, 0) 75%);
  opacity: 0.55;
}

.certificate-card__ornament {
  position: relative;
  width: 15cqw;
  height: 2.8cqw;
  margin-bottom: 1.6cqw;
  background: linear-gradient(90deg, transparent, white 38%, transparent 38% 62%, white 62%, transparent) center / 100% 1px no-repeat;
}

.certificate-card__ornament::before {
  content: '';
  position: absolute;
  inset: 0;
  margin: auto;
  width: 2.8cqw;
  background: white;
  clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%);
}

.certificate-card__placement {
  display: inline-flex;
  align-items: center;
  gap: max(4px, 0.7cqw);
  border-radius: 9999px;
  border: 1px solid;
  padding: max(3px, 0.55cqw) max(10px, 1.8cqw);
  font-size: max(8px, 1.25cqw);
  font-weight: 700;
  letter-spacing: 0.24em;
  border-color: var(--edge);
  background: linear-gradient(115deg, var(--metal), var(--edge) 27%, var(--metal) 55%, var(--edge) 95%);
  box-shadow: inset 0 1px 0 white, 0 0 2cqw color-mix(in srgb, var(--metal) 38%, transparent);
}

.certificate-card__sheen,
.certificate-card__glare {
  position: absolute;
  inset: 0;
  mix-blend-mode: screen;
  pointer-events: none;
  transition: opacity 450ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.certificate-card__sheen {
  background: linear-gradient(112deg,
    transparent 25%, #f9a2ff24 32%, #60d4ff3d 39%, #e5ffff55 43%, #fff4bb21 46%,
    transparent 52%, #ff98e022 57%, #bc9cff38 59%, transparent 68%);
}

.certificate-card__glare {
  background: radial-gradient(closest-side, #ffffff54, #affdff21 42%, transparent);
}

.certificate-card__mark {
  filter: brightness(1.3) drop-shadow(0 0 1.4cqw #fff6);
}

.certificate-card__name {
  overflow-wrap: anywhere;
  text-wrap: balance;
  background-image: linear-gradient(176deg, #97e5ff, #fff 29%, #fff 44%, #dbdfff 59%, #fff 79%, #c8efff);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0.2cqw 0.12cqw #11094266) drop-shadow(0 0.6cqw 1.5cqw #11094266);
}

.certificate-card__event {
  margin-top: max(6px, 1.6cqw);
  max-width: 62cqw;
  color: var(--certificate-ink-strong);
  font-size: max(11px, 2.25cqw);
  font-weight: 500;
  letter-spacing: 0.035em;
  line-height: 1.25;
  text-wrap: balance;
  overflow-wrap: anywhere;
}

.certificate-card__icon-tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: max(22px, 3.4cqw);
  height: max(22px, 3.4cqw);
  border-radius: max(6px, 0.8cqw);
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: rgba(255, 255, 255, 0.10);
  color: #ffffff;
  flex: none;
}

.certificate-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  gap: 1cqw;
  white-space: nowrap;
  padding-top: 2.1cqw;
  border-top: 1px solid color-mix(in srgb, var(--certificate-ink) 32%, transparent);
}

.certificate-card__divider {
  width: 1px;
  height: max(20px, 3.6cqw);
  background: rgba(255, 255, 255, 0.28);
  flex: none;
}

@container (max-width: 720px) {
  .certificate-card__icon-tile {
    display: none;
  }
}

@container (max-width: 530px) {
  .certificate-card {
    min-height: 68cqw;
    --certificate-wordmark-size: 2.25cqw;
    --certificate-wordmark-tracking: 0.22em;
    --certificate-title-tracking: 0.18em;
  }

  .certificate-card__body {
    padding-block: 5cqw;
  }

  .certificate-card__footer {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: center;
    gap: 1.6cqw 4cqw;
    border-top: 0;
    padding-top: 3cqw;
    text-align: center;
  }

  .certificate-card__footer--track {
    grid-template-columns: auto auto minmax(0, auto);
  }

  .certificate-card__divider {
    display: none;
  }

  .certificate-card__footer > :last-child {
    grid-column: 1 / -1;
    grid-row: 2;
    justify-content: center;
  }
}

.certificate-card--celebrating {
  animation: certificate-card-pop 900ms ease-out;
}

@keyframes certificate-card-pop {
  0% {
    scale: 1;
  }

  35% {
    scale: 1.02;
  }

  100% {
    scale: 1;
  }
}

.certificate-card__sheen--celebrating {
  animation: certificate-sheen-sweep 1.7s cubic-bezier(0.3, 0, 0.2, 1);
}

@keyframes certificate-sheen-sweep {
  from {
    transform: translateX(-75%);
    opacity: 1;
  }

  to {
    transform: translateX(75%);
    opacity: 1;
  }
}

.certificate-card__celebration-spark {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: currentColor;
  box-shadow: 0 0 12px currentColor;
  opacity: 0;
  animation: certificate-spark-burst 1.5s ease-out forwards;
}

@keyframes certificate-spark-burst {
  0% {
    opacity: 0;
    transform: translate(0, 0) scale(0.4);
  }

  18% {
    opacity: 1;
  }

  100% {
    opacity: 0;
    transform: translate(var(--spark-dx), var(--spark-dy)) scale(1);
  }
}

.certificate-card__reflection {
  width: 72%;
  height: clamp(20px, 6cqw, 64px);
  margin: clamp(-14px, -2.4cqw, -28px) auto 0;
  border-radius: 9999px;
  background: radial-gradient(50% 100% at 50% 0%, var(--certificate-edge-glow, rgba(124, 92, 255, 0.5)) 0%, rgba(0, 0, 0, 0) 75%);
  filter: blur(14px);
  opacity: 0.8;
}
@media (prefers-reduced-motion: reduce) {
  .certificate-card--celebrating,
  .certificate-card__sheen--celebrating,
  .certificate-card__celebration-spark {
    animation: none;
  }
}
</style>
