<script setup lang="ts">
import { computed } from 'vue'
import { Bone, Images, Monitor, Moon, Settings, Sun } from 'lucide-vue-next'
import { useThemeStore } from '@/stores/useThemeStore'
import OrientationGuideOverlay from '@/components/game/OrientationGuideOverlay.vue'

defineProps<{
  bones?: number
  showAssetReviewLink?: boolean
  inAssetReview?: boolean
  hideChrome?: boolean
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
      class="paper-grain crayon-stage-frame relative w-full flex flex-col overflow-hidden bg-[var(--bg)]"
      :class="
        inAssetReview
          ? 'max-w-[1440px] min-h-[min(92dvh,860px)]'
          : hideChrome
            ? 'max-w-[1440px] h-[calc(100dvh-24px)] sm:h-auto sm:aspect-video sm:max-w-[min(1440px,calc((100dvh-28px)*16/9))]'
            : 'max-w-[1440px] min-h-[min(calc(100dvh-24px),580px)] md:aspect-video md:min-h-0 md:max-w-[min(1440px,calc((100dvh-28px)*16/9))]'
      "
    >
      <!-- 手绘微抖内衬干刷轮廓线（shape-rendering="crispEdges" 轻二值锯齿感） -->
      <svg
        class="pointer-events-none absolute inset-0 z-30 w-full h-full"
        viewBox="0 0 1280 720"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M20 10 C220 7, 460 13, 720 9 C940 6, 1140 12, 1260 11 C1268 12, 1272 24, 1270 68 C1274 240, 1267 470, 1271 672 C1269 698, 1260 710, 1238 709 C980 713, 680 706, 400 711 C210 713, 72 707, 26 709 C12 707, 9 695, 11 654 C7 450, 13 210, 9 46 C10 22, 14 12, 20 10 Z"
          fill="none"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.34"
          stroke-width="2.5"
          stroke-dasharray="28 3 16 2 42 2.5"
          shape-rendering="crispEdges"
        />
      </svg>

      <!-- 顶部工具栏：主菜单态悬浮覆盖于天空之上不割裂画面，审阅页保持常规流式顶栏，游戏进行中由 GameHud 接管 -->
      <header
        v-if="!hideChrome"
        class="z-20 flex items-center justify-between gap-2 px-3.5 py-3 sm:px-5 sm:py-3.5 shrink-0"
        :class="inAssetReview ? 'relative' : 'absolute inset-x-0 top-0 pointer-events-none'"
      >
        <div class="flex items-center gap-2 min-w-0 pointer-events-auto">
          <div
            class="crayon-hud-shell crayon-chip-sketch inline-flex items-center gap-1.5 px-3.5 min-h-[44px] text-[var(--fg)]"
            aria-label="骨头币数量"
          >
            <Bone class="w-4 h-4 text-[var(--primary)] shrink-0" aria-hidden="true" />
            <span class="tabular-nums text-sm sm:text-base font-bold">{{ bones ?? 0 }}</span>
          </div>

          <button
            v-if="showAssetReviewLink && !inAssetReview"
            type="button"
            class="crayon-press inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-[18px_22px_19px_21px/21px_18px_22px_19px] text-xs font-semibold border-[1.5px] border-dashed border-[var(--border)] bg-[var(--surface)]/80 text-[var(--secondary)] hover:bg-[var(--surface)] cursor-pointer"
            @click="emit('navigateReview')"
          >
            <Images class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>DEV 审阅</span>
          </button>

          <button
            v-if="inAssetReview"
            type="button"
            class="crayon-hud-shell crayon-chip-sketch crayon-press inline-flex items-center gap-1.5 px-3.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
            @click="emit('navigateHome')"
          >
            返回主菜单
          </button>
        </div>

        <div class="flex items-center gap-2 shrink-0 pointer-events-auto">
          <button
            type="button"
            :aria-label="`切换外观模式（当前：${themeLabel}）`"
            :title="`外观：${themeLabel}（点击切换）`"
            class="crayon-hud-shell crayon-chip-sketch crayon-press touch-target w-11 h-11 inline-flex items-center justify-center text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
            @click="cycleThemeMode()"
          >
            <component :is="themeIcon" class="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="打开设置"
            title="设置"
            class="crayon-hud-shell crayon-chip-sketch crayon-press touch-target w-11 h-11 inline-flex items-center justify-center text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
            @click="emit('openSettings')"
          >
            <Settings class="w-[18px] h-[18px]" aria-hidden="true" />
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
