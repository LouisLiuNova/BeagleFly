<script setup lang="ts">
import { computed } from 'vue'
import { Bone, Images, Monitor, Moon, Settings, Sun } from 'lucide-vue-next'
import { useThemeStore } from '@/stores/useThemeStore'
import OrientationGuideOverlay from '@/components/game/OrientationGuideOverlay.vue'

defineProps<{
  bones?: number
  showAssetReviewLink?: boolean
  inAssetReview?: boolean
}>()

const emit = defineEmits<{
  openSettings: []
  navigateReview: []
  navigateHome: []
}>()

const { mode, cycleThemeMode } = useThemeStore()

const themeLabel = computed(() => {
  if (mode.value === 'light') return '浅色'
  if (mode.value === 'dark') return '深色'
  return '跟随系统'
})

const themeIcon = computed(() => {
  if (mode.value === 'light') return Sun
  if (mode.value === 'dark') return Moon
  return Monitor
})
</script>

<template>
  <div class="safe-area-pad min-h-[100dvh] w-full flex flex-col items-center justify-center bg-[var(--stage-desk)]">
    <!-- 16:9 横屏自适应主舞台壳层 -->
    <div
      class="paper-grain relative w-full flex flex-col overflow-hidden rounded-[22px] sm:rounded-[28px] border-[3px] border-[var(--crayon-ink)] shadow-[0_8px_0_0_var(--crayon-shadow),0_20px_48px_-16px_rgba(0,0,0,0.22)] bg-[var(--bg)]"
      :class="inAssetReview ? 'max-w-[1440px] min-h-[min(92dvh,860px)]' : 'max-w-[1440px] min-h-[600px] sm:aspect-video sm:min-h-0 sm:max-w-[min(1440px,calc((100dvh-28px)*16/9))]'"
    >
      <!-- 顶部轻量工具壳层（仅授予壳层克制磨砂） -->
      <header
        class="relative z-20 flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3 shrink-0"
      >
        <div class="flex items-center gap-2 min-w-0">
          <div
            class="crayon-hud-shell inline-flex items-center gap-2 px-3.5 min-h-[44px] text-[var(--fg)]"
            aria-label="骨头币数量"
          >
            <Bone class="w-4 h-4 text-[var(--primary)] shrink-0" aria-hidden="true" />
            <span class="tabular-nums text-sm sm:text-base font-bold">{{ bones ?? 0 }}</span>
          </div>

          <button
            v-if="showAssetReviewLink && !inAssetReview"
            type="button"
            class="crayon-hud-shell crayon-press inline-flex items-center gap-1.5 px-3 min-h-[44px] text-xs sm:text-sm font-semibold text-[var(--secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
            @click="emit('navigateReview')"
          >
            <Images class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span class="hidden sm:inline">素材审阅</span>
          </button>

          <button
            v-if="inAssetReview"
            type="button"
            class="crayon-hud-shell crayon-press inline-flex items-center gap-1.5 px-3.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
            @click="emit('navigateHome')"
          >
            返回主菜单
          </button>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            :aria-label="`切换外观模式（当前：${themeLabel}）`"
            :title="`外观：${themeLabel}（点击切换）`"
            class="crayon-hud-shell crayon-press inline-flex items-center gap-1.5 px-3 min-h-[44px] text-xs sm:text-sm font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
            @click="cycleThemeMode()"
          >
            <component :is="themeIcon" class="w-4 h-4 shrink-0" aria-hidden="true" />
            <span class="hidden sm:inline">{{ themeLabel }}</span>
          </button>

          <button
            type="button"
            aria-label="打开设置"
            class="crayon-hud-shell crayon-press touch-target inline-flex items-center justify-center text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
            @click="emit('openSettings')"
          >
            <Settings class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <!-- 主舞台内容区 -->
      <main class="relative z-10 flex-1 flex flex-col min-h-0">
        <slot />
      </main>
    </div>

    <OrientationGuideOverlay v-if="!inAssetReview" />
  </div>
</template>
