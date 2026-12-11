<script setup lang="ts">
import { isHttpsCouponUrl, type ClaimedGiveaway } from '#shared/domains/credits/simplified-giveaways'

defineProps<{ giveaways: ClaimedGiveaway[] }>()
</script>

<template>
  <div class="grid min-w-0 gap-4">
    <h2 class="flex items-center gap-2 text-lg font-semibold text-highlighted">
      <AppIcon
        name="i-lucide-circle-check"
        class="size-5 text-success"
      />
      Your credits are ready
    </h2>
    <div
      v-for="(giveaway, index) in giveaways"
      :key="index"
      class="grid min-w-0 gap-3 border-t border-primary/15 pt-4"
    >
      <AppButton
        v-if="isHttpsCouponUrl(giveaway.value)"
        :to="giveaway.value"
        external
        no-prefetch
        target="_blank"
        rel="noopener noreferrer"
        trailing-icon="i-lucide-external-link"
        size="lg"
        class="h-auto min-h-11 whitespace-normal break-words py-3"
      >
        Redeem {{ giveaway.name }}
      </AppButton>
      <template v-else>
        <h3 class="font-semibold">
          {{ giveaway.name }}
        </h3>
        <code class="select-all break-all rounded-lg bg-muted p-3">{{ giveaway.value }}</code>
      </template>
      <AppMarkdownRenderer
        v-if="giveaway.description"
        :source="giveaway.description"
        class="text-sm text-toned"
      />
    </div>
  </div>
</template>
