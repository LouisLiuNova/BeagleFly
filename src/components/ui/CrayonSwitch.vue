<script setup lang="ts">
import { SwitchRoot, SwitchThumb } from 'reka-ui'

const checked = defineModel<boolean>({ required: true })

defineProps<{
  id: string
  label: string
  description?: string
  disabled?: boolean
}>()
</script>

<template>
  <div class="flex items-center justify-between gap-4 py-2">
    <label
      :for="id"
      class="min-w-0 flex-1 select-none"
      :class="disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'"
    >
      <span class="block text-sm sm:text-base font-semibold text-[var(--fg)]">
        {{ label }}
      </span>
      <span v-if="description" class="block mt-0.5 text-xs sm:text-sm text-[var(--fg-muted)]">
        {{ description }}
      </span>
    </label>

    <SwitchRoot
      :id="id"
      v-model="checked"
      :disabled="disabled"
      class="touch-target inline-flex items-center justify-center shrink-0 rounded-full cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
    >
      <span
        class="relative inline-flex items-center w-13 h-7 rounded-full border-2 border-[var(--crayon-ink)] transition-colors"
        :class="checked ? 'bg-[var(--primary)]' : 'bg-[var(--surface-muted)]'"
      >
        <SwitchThumb
          class="block w-5 h-5 rounded-full border-2 border-[var(--crayon-ink)] bg-[var(--surface-elevated)] shadow-xs transition-transform duration-150 translate-x-0.5 data-[state=checked]:translate-x-[26px]"
        />
      </span>
    </SwitchRoot>
  </div>
</template>
