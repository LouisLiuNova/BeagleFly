<script setup lang="ts">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'

export interface CrayonTabItem {
  value: string
  label: string
}

const model = defineModel<string>({ required: true })

defineProps<{
  items: CrayonTabItem[]
  ariaLabel?: string
}>()
</script>

<template>
  <TabsRoot v-model="model" class="w-full">
    <TabsList
      :aria-label="ariaLabel ?? '分类切换'"
      class="flex flex-wrap gap-2 p-1.5 rounded-[16px] bg-[var(--surface-muted)] border-2 border-[var(--border)] mb-4"
    >
      <TabsTrigger
        v-for="item in items"
        :key="item.value"
        :value="item.value"
        class="crayon-press flex-1 min-w-[96px] min-h-[44px] px-3 rounded-[12px] text-sm font-semibold border-2 border-transparent text-[var(--fg-muted)] cursor-pointer transition-colors data-[state=active]:bg-[var(--surface)] data-[state=active]:text-[var(--fg)] data-[state=active]:border-[var(--crayon-ink)] data-[state=active]:shadow-[0_2px_0_0_var(--crayon-shadow)] hover:text-[var(--fg)]"
      >
        {{ item.label }}
      </TabsTrigger>
    </TabsList>

    <TabsContent
      v-for="item in items"
      :key="item.value"
      :value="item.value"
      class="focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded-[12px]"
    >
      <slot :name="item.value" />
    </TabsContent>
  </TabsRoot>
</template>
