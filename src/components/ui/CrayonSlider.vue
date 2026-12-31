<script setup lang="ts">
import { computed } from 'vue'
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from 'reka-ui'

const value = defineModel<number>({ required: true })

withDefaults(
  defineProps<{
    id: string
    label: string
    min?: number
    max?: number
    step?: number
    unit?: string
    disabled?: boolean
  }>(),
  {
    min: 0,
    max: 100,
    step: 5,
    unit: '%',
    disabled: false,
  },
)

const sliderArray = computed<number[]>({
  get: () => [value.value],
  set: (next) => {
    const first = next[0]
    if (typeof first === 'number') {
      value.value = first
    }
  },
})
</script>

<template>
  <div class="py-1.5" :class="disabled ? 'opacity-55' : ''">
    <div class="flex items-center justify-between gap-2 mb-1.5">
      <label :for="id" class="text-sm font-medium text-[var(--fg-muted)]">
        {{ label }}
      </label>
      <span class="tabular-nums text-sm font-semibold text-[var(--fg)]">
        {{ value }}{{ unit }}
      </span>
    </div>

    <SliderRoot
      :id="id"
      v-model="sliderArray"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      class="relative flex items-center select-none touch-none w-full min-h-[44px] cursor-pointer disabled:cursor-not-allowed"
    >
      <SliderTrack
        class="relative grow h-3 rounded-full bg-[var(--surface-muted)] border-2 border-[var(--crayon-ink)] overflow-hidden"
      >
        <SliderRange class="absolute h-full bg-[var(--secondary)]" />
      </SliderTrack>
      <SliderThumb
        :aria-label="label"
        class="block w-6 h-6 rounded-full bg-[var(--surface-elevated)] border-[2.5px] border-[var(--crayon-ink)] shadow-[0_2px_0_0_var(--crayon-shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
      />
    </SliderRoot>
  </div>
</template>
