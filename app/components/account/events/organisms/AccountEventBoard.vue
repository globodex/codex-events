<script setup lang="ts">
import type { AccountEventBoardPage, BoardPost } from '#shared/domains/events/board'
import BoardAlerts from '~/components/account/events/molecules/BoardAlerts.vue'
import BoardComposer from '~/components/account/events/molecules/BoardComposer.vue'
import { normalizeApiError } from '~/lib/api'

const props = defineProps<{
  eventId: string
  slug: string
  page: AccountEventBoardPage
  pending: boolean
}>()
const emit = defineEmits<{ posted: [slug: string], more: [] }>()
const apiFetch = useApiClient()
const writing = shallowRef<'question' | 'announcement' | { questionId: string }>()
const saving = shallowRef(false)
const error = shallowRef('')
const filter = shallowRef<'all' | 'unanswered' | 'mine'>('all')
const questions = computed(() => {
  if (filter.value === 'mine') return props.page.questions.filter(item => item.mine)
  if (filter.value === 'unanswered') return props.page.questions.filter(item => !item.answer)
  return props.page.questions
})
const emptyQuestions = computed(() => {
  if (props.page.hasMore && filter.value !== 'all') return 'No matching questions in these posts.'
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

async function publish(body: string) {
  const draft = writing.value
  if (!draft || saving.value) return
  const post: BoardPost = typeof draft === 'string' ? { kind: draft, body } : { kind: 'answer', ...draft, body }
  const slug = props.slug
  saving.value = true
  error.value = ''
  try {
    await apiFetch(`/api/account/events/${encodeURIComponent(slug)}/board`, { method: 'POST', body: post })
    if (post.kind === 'answer') filter.value = 'all'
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
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <h2 class="text-[22px] font-semibold tracking-tight text-highlighted">
          Message board
        </h2>
        <span
          v-if="page.isOpen"
          class="flex items-center gap-2 text-sm font-medium text-emerald-800 dark:text-emerald-300"
        >
          <span class="size-2 rounded-full bg-emerald-500 ring-4 ring-emerald-500/10 motion-safe:animate-pulse" />
          Live
        </span>
        <AppBadge
          v-else
          color="neutral"
        >
          Read only
        </AppBadge>
      </div>
      <BoardAlerts
        v-if="page.canAsk && page.isOpen"
        :event-id="eventId"
      />
    </div>

    <div class="grid items-start gap-5 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
      <AppCard
        class="relative isolate min-w-0 overflow-hidden rounded-2xl !border-emerald-900/10 !bg-[#f0faf6]/95 backdrop-blur-xl dark:!border-emerald-300/15 dark:!bg-[#10251f]/90"
        :ui="{ body: 'p-5 sm:p-6' }"
      >
        <div
          aria-hidden="true"
          class="board-waves pointer-events-none absolute right-0 top-0 -z-10 h-40 w-52 text-emerald-700/15 dark:text-emerald-300/15"
        />
        <div class="flex min-h-8 flex-wrap items-center justify-between gap-3">
          <h3 class="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-highlighted">
            <span class="grid size-9 place-items-center rounded-xl bg-emerald-900 text-emerald-50 dark:bg-emerald-300 dark:text-emerald-950">
              <AppIcon
                name="i-lucide-megaphone"
                class="size-5"
              />
            </span>
            Announcements
          </h3>
          <AppButton
            v-if="page.canPostAnnouncements && page.isOpen && writing !== 'announcement'"
            label="New post"
            aria-label="New announcement"
            size="sm"
            icon="i-lucide-plus"
            :disabled="!!writing"
            @click="writing = 'announcement'"
          />
        </div>
        <BoardComposer
          v-if="writing === 'announcement'"
          kind="announcement"
          :saving="saving"
          :error="error"
          @submit="publish"
          @cancel="cancel"
        />

        <ol
          v-if="page.announcements.length"
          class="mt-6"
          aria-live="polite"
        >
          <li
            v-for="(post, index) in page.announcements"
            :key="post.id"
            class="relative ml-[17px] border-l border-black/10 pb-7 pl-5 last:border-transparent last:pb-0 dark:border-white/15 dark:last:border-transparent"
          >
            <span
              class="absolute -left-[4.5px] top-1 size-2 rounded-full"
              :class="index === 0 ? 'bg-emerald-500 ring-4 ring-emerald-500/10' : 'bg-neutral-400'"
            />
            <time
              :datetime="post.createdAt"
              class="block text-xs font-medium tabular-nums"
              :class="index === 0 ? 'text-emerald-800 dark:text-emerald-300' : 'text-muted'"
            >{{ date.format(new Date(post.createdAt)) }}</time>
            <p
              class="mt-1.5 whitespace-pre-wrap [overflow-wrap:anywhere]"
              :class="index === 0 ? 'text-[17px] font-medium leading-7 text-highlighted' : 'text-[15px] leading-6 text-toned'"
            >
              {{ post.body }}
            </p>
          </li>
        </ol>
        <p
          v-else-if="writing !== 'announcement'"
          class="pb-6 pt-10 text-center text-sm text-muted"
        >
          No announcements yet.
        </p>
      </AppCard>

      <AppCard
        class="min-w-0 rounded-2xl !bg-white/90 backdrop-blur-xl dark:!bg-[#141414]/90"
        :ui="{ body: 'p-5 sm:p-6' }"
      >
        <div class="flex min-h-8 flex-wrap items-center justify-between gap-3">
          <h3 class="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-highlighted">
            <span class="grid size-9 place-items-center rounded-xl bg-black/[0.05] dark:bg-white/10">
              <AppIcon
                name="i-lucide-messages-square"
                class="size-5"
              />
            </span>
            Q&amp;A
          </h3>
          <AppButton
            v-if="page.canAsk && page.isOpen && writing !== 'question'"
            label="Ask a question"
            icon="i-lucide-plus"
            size="sm"
            :disabled="!!writing"
            @click="writing = 'question'"
          />
        </div>
        <BoardComposer
          v-if="writing === 'question'"
          kind="question"
          :saving="saving"
          :error="error"
          @submit="publish"
          @cancel="cancel"
        />
        <div
          v-if="page.questions.length"
          class="mt-5 flex flex-wrap gap-1.5"
        >
          <AppFilterButton
            :pressed="filter === 'all'"
            :disabled="!!writing"
            @click="filter = 'all'"
          >
            All
          </AppFilterButton>
          <AppFilterButton
            :pressed="filter === 'unanswered'"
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
            v-for="question in questions"
            :key="question.id"
            class="py-5 last:pb-0"
          >
            <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span class="font-medium">{{ question.mine ? 'You' : 'Participant' }}</span>
              <span aria-hidden="true">·</span>
              <time :datetime="question.createdAt">{{ date.format(new Date(question.createdAt)) }}</time>
              <AppButton
                v-if="page.isOpen && page.canPostAnnouncements && !question.answer"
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
            <p class="mt-1.5 whitespace-pre-wrap font-medium leading-6 text-highlighted [overflow-wrap:anywhere]">
              {{ question.body }}
            </p>
            <div
              v-if="question.answer && question.answeredAt"
              class="mt-4 border-l-2 border-emerald-500/60 pl-4"
            >
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span class="flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-300">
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
              <p class="mt-1.5 whitespace-pre-wrap text-[15px] leading-6 text-toned [overflow-wrap:anywhere]">
                {{ question.answer }}
              </p>
            </div>
            <BoardComposer
              v-else-if="typeof writing === 'object' && writing.questionId === question.id"
              kind="answer"
              :saving="saving"
              :error="error"
              @submit="publish"
              @cancel="cancel"
            />
          </article>
        </div>
        <p
          v-if="!questions.length && writing !== 'question'"
          class="pb-6 pt-10 text-center text-sm text-muted"
        >
          {{ emptyQuestions }}
        </p>
      </AppCard>
    </div>
    <div
      v-if="page.hasMore"
      class="flex justify-center"
    >
      <AppButton
        variant="outline"
        color="neutral"
        label="Load older posts"
        :disabled="pending || !!writing"
        @click="emit('more')"
      />
    </div>
  </div>
</template>

<style scoped>
.board-waves {
  background: repeating-radial-gradient(circle at 88% -12%, transparent 0 12px, currentColor 12px 13px);
  mask-image: radial-gradient(ellipse at right top, black, transparent 70%);
}
</style>
