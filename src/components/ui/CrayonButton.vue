<script setup lang="ts">
import { computed } from 'vue'
import { Loader2 } from 'lucide-vue-next'

export type CrayonButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger' | 'sticker'
export type CrayonButtonSize = 'sm' | 'md' | 'lg'

const props = withDefaults(
  defineProps<{
    variant?: CrayonButtonVariant
    size?: CrayonButtonSize
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    loading?: boolean
    active?: boolean
    block?: boolean
  }>(),
  {
    variant: 'primary',
    size: 'md',
    type: 'button',
    disabled: false,
    loading: false,
    active: false,
    block: false,
  },
)

const isInert = computed(() => props.disabled || props.loading)

const variantClasses = computed(() => {
  switch (props.variant) {
    case 'primary':
      return 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--crayon-ink)] shadow-[1px_3px_0_0_var(--crayon-shadow)] hover:bg-[var(--primary-hover)]'
    case 'secondary':
      return 'bg-[var(--secondary)] text-[var(--secondary-fg)] border-[var(--crayon-ink)] shadow-[1px_3px_0_0_var(--crayon-shadow)] hover:bg-[var(--secondary-hover)]'
    case 'accent':
      return 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--crayon-ink)] shadow-[1px_3px_0_0_var(--crayon-shadow)]'
    case 'danger':
      return 'bg-[var(--destructive)] text-[var(--destructive-fg)] border-[var(--crayon-ink)] shadow-[1px_3px_0_0_var(--crayon-shadow)]'
    case 'sticker':
      return 'bg-[var(--surface)] text-[var(--fg)] border-[var(--crayon-ink)] shadow-[1px_3px_0_0_var(--crayon-shadow)] hover:bg-[var(--surface-hover)]'
    case 'ghost':
      return 'bg-transparent text-[var(--fg)] border-transparent shadow-none hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
  }
})

const sizeClasses = computed(() => {
  switch (props.size) {
    case 'sm':
      return 'min-h-[44px] px-3.5 text-sm gap-1.5 rounded-[13px_16px_14px_17px/16px_13px_17px_14px]'
    case 'md':
      return 'min-h-[46px] px-5 text-base gap-2 rounded-[15px_19px_16px_20px/18px_15px_20px_16px]'
    case 'lg':
      return 'min-h-[54px] px-7 text-lg gap-2.5 rounded-[19px_24px_20px_25px/23px_19px_25px_20px]'
  }
})
</script>

<template>
  <button
    :type="type"
    :disabled="isInert"
    :aria-busy="loading || undefined"
    :aria-pressed="active || undefined"
    :data-state="loading ? 'loading' : active ? 'active' : disabled ? 'disabled' : 'idle'"
    class="crayon-press crayon-hover-lift inline-flex items-center justify-center font-semibold border-[2.5px] select-none cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
    :class="[
      variantClasses,
      sizeClasses,
      block ? 'w-full' : '',
      active ? 'ring-2 ring-[var(--ring)] ring-offset-1 ring-offset-[var(--bg)]' : '',
    ]"
  >
    <Loader2 v-if="loading" class="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
    <slot v-else name="icon" />
    <span class="truncate">
      <slot />
    </span>
    <slot name="trailing" />
  </button>
</template>
