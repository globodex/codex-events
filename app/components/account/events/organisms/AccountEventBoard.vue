<script setup lang="ts">
import { useResizeObserver, useTimeAgo } from '@vueuse/core'
import type { AccountEventBoardPage, BoardPost } from '#shared/domains/events/board'
import BoardAlerts from '~/components/account/events/molecules/BoardAlerts.vue'
import BoardComposer from '~/components/account/events/molecules/BoardComposer.vue'
import { normalizeApiError } from '~/lib/api'

const props = defineProps<{
  eventId: string
  slug: string
  page: AccountEventBoardPage
  pending: boolean
  openQuestions: boolean
}>()
const emit = defineEmits<{ posted: [slug: string], more: [], expand: [expanded: boolean] }>()
const apiFetch = useApiClient()
const latest = computed(() => props.page.announcements[0])
const latestTime = useTimeAgo(() => latest.value?.createdAt ?? Date.now())
const announcementText = useTemplateRef<HTMLElement>('announcementText')
const truncated = shallowRef(false)
const showFullPost = shallowRef(false)
watch(() => latest.value?.id, () => {
  showFullPost.value = false
})
useResizeObserver(announcementText, () => {
  const text = announcementText.value
  if (text && !showFullPost.value) truncated.value = text.scrollHeight > text.clientHeight
})

const hasHistory = computed(() => props.page.hasMoreAnnouncements || props.page.announcements.length > 1)
const showHistory = shallowRef(false)
const showQuestions = shallowRef(props.openQuestions)
const writing = shallowRef<'question' | 'announcement' | 'qa' | { questionId: string }>()
const canPublish = computed(() => props.page.isOpen && props.page.canPostAnnouncements)
const hasMoreQuestions = computed(() => props.page.questionCount > props.page.questions.length)
const expandedAnswers = reactive(new Map<string, boolean>())
const expanded = computed(() => showQuestions.value || showHistory.value || typeof writing.value === 'object')
watch(expanded, value => emit('expand', value))
onMounted(() => {
  if (expanded.value) emit('expand', true)
})

const saving = shallowRef(false)
const error = shallowRef('')
const filter = shallowRef<'all' | 'unanswered' | 'mine'>('all')
const questions = computed(() => {
  if (filter.value === 'mine') return props.page.questions.filter(item => item.mine)
  if (filter.value === 'unanswered') return props.page.questions.filter(item => !item.answer)
  return props.page.questions
})
const emptyQuestions = computed(() => {
  if (hasMoreQuestions.value && filter.value !== 'all') return 'No matching questions in these posts.'
  if (filter.value === 'mine') return 'You haven’t asked a question yet.'
  if (filter.value === 'unanswered') return 'No unanswered questions.'
  return 'No questions yet.'
})
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const toast = useToast()

watch(() => props.page, (page) => {
  const draft = writing.value
  if (!draft || saving.value) return
  if (!page.isOpen) return cancel()
  if (typeof draft === 'object' && !page.questions.some(q => q.id === draft.questionId && !q.answer)) {
    cancel()
    toast.add({ title: 'This question is no longer waiting for an answer.' })
  }
})

function cancel() {
  error.value = ''
  writing.value = undefined
}

async function publish(body: string, answer: string) {
  const draft = writing.value
  if (!draft || saving.value) return
  const post: BoardPost = typeof draft === 'object'
    ? { kind: 'answer', ...draft, body }
    : draft === 'qa' ? { kind: draft, body, answer } : { kind: draft, body }
  const slug = props.slug
  saving.value = true
  error.value = ''
  try {
    await apiFetch(`/api/account/events/${encodeURIComponent(slug)}/board`, { method: 'POST', body: post })
    if (post.kind !== 'announcement') filter.value = 'all'
    cancel()
    emit('posted', slug)
  } catch (caught) {
    error.value = normalizeApiError(caught).message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section
    aria-label="Event updates"
    class="min-w-0 space-y-5"
  >
    <div
      class="relative isolate overflow-hidden rounded-[13px] border border-emerald-900/15 bg-[#effaf6] px-3.5 sm:px-4 dark:border-emerald-300/15 dark:bg-[#10261f]"
      :class="latest || writing === 'announcement' ? 'py-3.5' : 'py-2'"
    >
      <div
        aria-hidden="true"
        class="board-waves pointer-events-none absolute right-0 top-0 -z-10 h-40 w-64 text-emerald-700/15 dark:text-emerald-300/15"
      />
      <BoardComposer
        v-if="writing === 'announcement'"
        kind="announcement"
        class="pt-0"
        :saving="saving"
        :error="error"
        @submit="publish"
        @cancel="cancel"
      />
      <div
        v-else
        class="flex flex-wrap items-center gap-3"
      >
        <div
          v-if="latest"
          class="flex min-w-0 flex-1 basis-full items-start gap-3 md:basis-72"
        >
          <span class="mt-1 grid size-8 shrink-0 place-items-center rounded-[10px] bg-emerald-900 text-emerald-50 dark:bg-emerald-300 dark:text-emerald-950">
            <AppIcon
              name="i-lucide-megaphone"
              class="size-[18px]"
            />
          </span>
          <div class="min-w-0 flex-1 text-[15px] leading-6 [overflow-wrap:anywhere]">
            <button
              type="button"
              class="flex items-center gap-1 text-xs font-semibold leading-5 text-emerald-800 enabled:cursor-pointer enabled:hover:underline dark:text-emerald-300"
              :disabled="!hasHistory"
              :aria-expanded="hasHistory ? showHistory : undefined"
              @click="showHistory = !showHistory"
            >
              Announcement ·
              <time
                :datetime="latest.createdAt"
                :title="date.format(new Date(latest.createdAt))"
              >{{ latestTime }}</time>
              <AppIcon
                v-if="hasHistory"
                :name="showHistory ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
                class="size-3.5"
              />
            </button>
            <p
              :key="latest.id"
              ref="announcementText"
              class="whitespace-pre-wrap font-medium text-highlighted"
              :class="{ 'line-clamp-3': !showFullPost }"
              aria-live="polite"
            >
              {{ latest.body }}
            </p>
            <button
              v-if="truncated"
              type="button"
              class="cursor-pointer text-xs font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
              :aria-expanded="showFullPost"
              @click="showFullPost = !showFullPost"
            >
              {{ showFullPost ? 'Show less' : 'Show more' }}
            </button>
            <template v-if="showHistory">
              <div
                v-for="post in page.announcements.slice(1)"
                :key="post.id"
                class="mt-3 border-t border-emerald-900/10 pt-3 dark:border-emerald-100/15"
              >
                <time
                  :datetime="post.createdAt"
                  class="block text-xs font-medium text-muted"
                >{{ date.format(new Date(post.createdAt)) }}</time>
                <p class="mt-1 whitespace-pre-wrap text-toned">
                  {{ post.body }}
                </p>
              </div>
              <AppButton
                v-if="page.hasMoreAnnouncements"
                class="mt-3"
                variant="outline"
                color="neutral"
                size="sm"
                label="Older announcements"
                :disabled="pending || !!writing"
                @click="emit('more')"
              />
            </template>
          </div>
        </div>
        <div
          class="flex flex-wrap items-center gap-2"
          :class="latest ? 'ml-auto' : 'w-full'"
        >
          <AppBadge
            v-if="!page.isOpen"
            color="neutral"
          >
            Read only
          </AppBadge>
          <BoardAlerts
            v-if="page.canAsk && page.isOpen"
            :event-id="eventId"
          />
          <AppButton
            v-if="canPublish"
            label="New post"
            aria-label="New announcement"
            class="border-emerald-900/15 bg-white dark:border-emerald-200/20 dark:bg-[#181818]"
            size="sm"
            variant="outline"
            color="neutral"
            icon="i-lucide-plus"
            :disabled="!!writing"
            @click="writing = 'announcement'"
          />
          <AppButton
            class="border-emerald-900/15 bg-white dark:border-emerald-200/20 dark:bg-[#181818]"
            :class="{ 'order-first mr-auto': !latest }"
            :label="`Q&A · ${page.questionCount}`"
            :aria-expanded="showQuestions"
            :trailing-icon="showQuestions ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
            :icon="latest ? undefined : 'i-lucide-messages-square'"
            size="sm"
            variant="outline"
            color="neutral"
            @click="showQuestions = !showQuestions"
          />
        </div>
      </div>
    </div>

    <section
      v-show="showQuestions"
      aria-label="Questions and answers"
      class="border-b border-default pb-5 sm:px-1.5"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-highlighted">
          <span class="grid size-8 place-items-center rounded-[10px] bg-black/[0.05] dark:bg-white/10">
            <AppIcon
              name="i-lucide-messages-square"
              class="size-[18px]"
            />
          </span>
          {{ writing === 'qa' ? 'Add Q&A' : 'Q&A' }}
        </h2>
        <span
          v-if="writing === 'qa'"
          class="team"
        >
          <AppIcon
            name="i-lucide-badge-check"
            class="size-4"
          />
          Event team
        </span>
        <div
          v-else-if="page.isOpen && !writing"
          class="flex flex-wrap gap-2"
        >
          <AppButton
            v-if="page.canAsk"
            label="Ask a question"
            icon="i-lucide-plus"
            size="sm"
            :variant="canPublish ? 'outline' : 'solid'"
            @click="writing = 'question'"
          />
          <AppButton
            v-if="canPublish"
            label="Add Q&A"
            icon="i-lucide-plus"
            size="sm"
            @click="writing = 'qa'"
          />
        </div>
      </div>
      <BoardComposer
        v-if="writing === 'question' || writing === 'qa'"
        :kind="writing"
        :saving="saving"
        :error="error"
        @submit="publish"
        @cancel="cancel"
      />
      <template v-if="writing !== 'qa'">
        <div
          v-if="page.questionCount"
          class="mt-3 flex flex-wrap gap-1.5"
        >
          <AppFilterButton
            :pressed="filter === 'all'"
            :count="page.questionCount"
            :disabled="!!writing"
            @click="filter = 'all'"
          >
            All
          </AppFilterButton>
          <AppFilterButton
            :pressed="filter === 'unanswered'"
            :count="page.unansweredCount"
            :disabled="!!writing"
            @click="filter = 'unanswered'"
          >
            Unanswered
          </AppFilterButton>
          <AppFilterButton
            v-if="page.canAsk"
            :pressed="filter === 'mine'"
            :disabled="!!writing"
            @click="filter = 'mine'"
          >
            My questions
          </AppFilterButton>
        </div>
        <div
          class="divide-y divide-black/8 dark:divide-white/10"
          aria-live="polite"
        >
          <article
            v-for="(question, index) in questions"
            :key="question.id"
            class="py-4 last:pb-0"
          >
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span
                v-if="question.isTeamQuestion"
                class="team"
              >
                <AppIcon
                  name="i-lucide-badge-check"
                  class="size-4"
                />
                Event team
              </span>
              <span v-else>{{ question.mine ? 'You' : 'Participant' }}</span>
              <span aria-hidden="true">·</span>
              <time :datetime="question.createdAt">{{ date.format(new Date(question.createdAt)) }}</time>
              <AppButton
                v-if="canPublish && !question.answer"
                variant="ghost"
                size="xs"
                class="ml-auto"
                label="Answer"
                icon="i-lucide-reply"
                :disabled="!!writing"
                @click="writing = { questionId: question.id }"
              />
              <span
                v-else-if="!question.answer && page.isOpen"
                class="ml-auto"
              >Awaiting answer</span>
            </div>
            <details
              v-if="question.answer && question.answeredAt"
              class="group"
              :open="expandedAnswers.get(question.id) ?? (index === 0 || question.mine)"
              @toggle="expandedAnswers.set(question.id, ($event.target as HTMLDetailsElement).open)"
            >
              <summary class="mt-1.5 flex cursor-pointer list-none items-start justify-between gap-4 text-[15px] font-semibold leading-6 text-highlighted hover:text-emerald-700 dark:hover:text-emerald-300 [&::-webkit-details-marker]:hidden">
                <span class="whitespace-pre-wrap [overflow-wrap:anywhere]">{{ question.body }}</span>
                <AppIcon
                  name="i-lucide-chevron-down"
                  class="mt-1 size-4 shrink-0 text-muted group-open:rotate-180"
                />
              </summary>
              <div class="mt-3 border-l-2 border-emerald-500/60 pl-3">
                <div
                  v-if="!question.isTeamQuestion"
                  class="mb-1 flex flex-wrap items-center gap-2 text-xs"
                >
                  <span class="team">
                    <AppIcon
                      name="i-lucide-badge-check"
                      class="size-4"
                    />
                    Event team
                  </span>
                  <time
                    :datetime="question.answeredAt"
                    class="text-muted"
                  >{{ date.format(new Date(question.answeredAt)) }}</time>
                </div>
                <p class="whitespace-pre-wrap text-[15px] leading-6 text-toned [overflow-wrap:anywhere]">
                  {{ question.answer }}
                </p>
              </div>
            </details>
            <p
              v-else
              class="mt-1.5 whitespace-pre-wrap text-[15px] font-semibold leading-6 text-highlighted [overflow-wrap:anywhere]"
            >
              {{ question.body }}
            </p>
            <BoardComposer
              v-if="typeof writing === 'object' && writing.questionId === question.id"
              kind="answer"
              :saving="saving"
              :error="error"
              @submit="publish"
              @cancel="cancel"
            />
          </article>
        </div>
        <p
          v-if="!questions.length && !writing"
          class="pb-3 pt-7 text-center text-sm text-muted"
          role="status"
        >
          {{ pending && hasMoreQuestions ? 'Loading questions…' : emptyQuestions }}
        </p>
        <div
          v-if="hasMoreQuestions && page.questions.length"
          class="mt-5 flex justify-center"
        >
          <AppButton
            variant="outline"
            color="neutral"
            label="Older questions"
            :disabled="pending || !!writing"
            @click="emit('more')"
          />
        </div>
      </template>
    </section>
  </section>
</template>

<style scoped>
.board-waves {
  background: repeating-radial-gradient(circle at 88% -12%, transparent 0 12px, currentColor 12px 13px);
  mask-image: radial-gradient(ellipse at right top, black, transparent 70%);
}

.team {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #065f46;
  font-size: 12px;
  font-weight: 600;
}

.team:is(.dark *) {
  color: #6ee7b7;
}
</style>
