<script setup lang="ts">
import {
  appShellSidebarCollapsedStateKey,
  getAppShellFooterOffsetClass
} from '~/utils/shell-sidebar'

const props = withDefaults(defineProps<{
  withSidebar?: boolean
}>(), {
  withSidebar: false
})

const isSidebarCollapsed = useState<boolean>(appShellSidebarCollapsedStateKey, () => false)
const footerOffsetClass = computed(() =>
  props.withSidebar ? getAppShellFooterOffsetClass(isSidebarCollapsed.value) : null
)
</script>

<template>
  <footer
    class="relative z-20 border-t border-black/10 bg-white/70 backdrop-blur-md dark:border-white/[0.08] dark:bg-black/70"
    :class="footerOffsetClass"
  >
    <AppContainer class="flex flex-col items-center gap-3 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center text-sm text-neutral-900 dark:text-[#E5E5E5] sm:flex-row sm:items-center sm:justify-between sm:py-6 sm:text-left">
      <p class="text-xs text-neutral-600 dark:text-[#A3A3A3]">
        We use cookies and browser storage for sign-in, security and preferences. Optional photo search saves your face pattern on this device.
      </p>

      <div class="flex flex-wrap items-center justify-center gap-5">
        <NuxtLink
          to="/imprint"
          class="font-medium transition-colors hover:text-highlighted dark:text-[#E1E1E1] dark:hover:text-white"
        >
          Imprint
        </NuxtLink>
        <NuxtLink
          to="/terms-and-conditions"
          class="font-medium transition-colors hover:text-highlighted dark:text-[#E1E1E1] dark:hover:text-white"
        >
          Terms and Conditions
        </NuxtLink>
        <NuxtLink
          to="/privacy-policy"
          class="font-medium transition-colors hover:text-highlighted dark:text-[#E1E1E1] dark:hover:text-white"
        >
          Privacy Policy
        </NuxtLink>
      </div>
    </AppContainer>
  </footer>
</template>
