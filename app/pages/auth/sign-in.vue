<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { buildAuthLoginHref } from '#shared/domains/accounts/auth-navigation'

definePageMeta({ layout: false })
useSeoMeta({ title: 'Sign in | Codex Events', robots: 'noindex, nofollow' })

const route = useRoute()
const login = computed(() => buildAuthLoginHref(typeof route.query.returnTo === 'string' ? route.query.returnTo : null))
const { googleSignIn, githubSignIn } = useRuntimeConfig().public
const alternatives = [
  ...(googleSignIn ? [{ value: 'google', label: 'Continue with Google' }] : []),
  ...(githubSignIn ? [{ value: 'github', label: 'Continue with GitHub' }] : []),
  { value: 'password', label: 'Use a password' }
]
const email = ref('')
const pending = ref(false)
useEventListener('pageshow', () => {
  pending.value = false
})
</script>

<template>
  <main class="grid min-h-dvh place-items-center bg-elevated/60 px-4 py-10">
    <AppCard
      class="w-full max-w-[420px] !rounded-3xl !bg-default"
      :ui="{ body: 'p-6 sm:p-9' }"
    >
      <header class="mb-7 text-center">
        <img
          src="/android-chrome-192x192.png"
          alt=""
          class="mx-auto mb-5 size-12 rounded-xl"
        >
        <h1 class="text-2xl font-semibold tracking-tight text-highlighted">
          Sign in to Codex Events
        </h1>
      </header>
      <form
        :action="login"
        method="post"
        class="grid gap-3"
        :inert="pending"
        @submit="pending = true"
      >
        <AppFormField
          name="email"
          label="Email address"
        >
          <AppInput
            id="email"
            v-model="email"
            type="email"
            name="email"
            autocomplete="email"
            maxlength="254"
            required
            class="!text-base"
          />
        </AppFormField>
        <AppButton
          type="submit"
          name="method"
          value="email"
          size="xl"
          icon="i-lucide-mail"
        >
          Email me a code
        </AppButton>
        <div class="my-1 flex items-center gap-3 text-xs text-muted">
          <span class="flex-1 border-t border-black/10 dark:border-white/15" />
          or
          <span class="flex-1 border-t border-black/10 dark:border-white/15" />
        </div>
        <AppButton
          v-for="method in alternatives"
          :key="method.value"
          type="submit"
          name="method"
          :value="method.value"
          formnovalidate
          size="lg"
          color="neutral"
          variant="outline"
          class="border-black/15 dark:border-white/20"
          :label="method.label"
        />
      </form>
    </AppCard>
  </main>
</template>
