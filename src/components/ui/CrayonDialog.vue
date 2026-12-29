<script setup lang="ts">
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'
import { X } from 'lucide-vue-next'

const open = defineModel<boolean>('open', { default: false })

withDefaults(
  defineProps<{
    title: string
    description?: string
    size?: 'sm' | 'md' | 'lg'
  }>(),
  {
    description: '',
    size: 'md',
  },
)

const widthClass: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'max-w-[440px]',
  md: 'max-w-[600px]',
  lg: 'max-w-[760px]',
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay
        class="anim-overlay-in fixed inset-0 z-50 bg-[var(--overlay-scrim)] backdrop-blur-[4px]"
      />
      <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-5 pointer-events-none">
        <DialogContent
          class="crayon-sheet anim-dialog-in pointer-events-auto relative w-full max-h-[90dvh] flex flex-col overflow-hidden text-[var(--fg)] focus:outline-none"
          :class="widthClass[size]"
        >
          <header
            class="flex items-start justify-between gap-3 px-5 pt-5 pb-3.5 border-b-2 border-dashed border-[var(--border-subtle)] shrink-0"
          >
            <div class="min-w-0">
              <DialogTitle class="font-display text-xl sm:text-2xl leading-tight text-[var(--fg)]">
                {{ title }}
              </DialogTitle>
              <DialogDescription
                v-if="description"
                class="mt-1 text-sm text-[var(--fg-muted)]"
              >
                {{ description }}
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="关闭弹窗"
              class="crayon-press touch-target inline-flex items-center justify-center shrink-0 rounded-full border-2 border-[var(--crayon-ink)] bg-[var(--surface-muted)] text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </DialogClose>
          </header>

          <div class="flex-1 overflow-y-auto px-5 py-4">
            <slot />
          </div>

          <footer
            v-if="$slots.footer"
            class="px-5 py-3.5 border-t-2 border-dashed border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 flex items-center justify-end gap-2.5 shrink-0"
          >
            <slot name="footer" />
          </footer>
        </DialogContent>
      </div>
    </DialogPortal>
  </DialogRoot>
</template>
