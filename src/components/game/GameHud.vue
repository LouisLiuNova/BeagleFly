<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Bone, Heart, Home, Pause, Play, RotateCcw, Sparkles, Wind, Waves } from 'lucide-vue-next'
import CrayonButton from '@/components/ui/CrayonButton.vue'
import type { HudSnapshot } from '@/engine/types'

const props = defineProps<{
  hud: HudSnapshot
}>()

const emit = defineEmits<{
  togglePause: []
  restart: []
  exitMenu: []
}>()

const showGuide = ref(true)
let maxGuideTimer: number | null = null
let dismissGuideTimer: number | null = null

function clearGuideTimers() {
  if (maxGuideTimer !== null) {
    window.clearTimeout(maxGuideTimer)
    maxGuideTimer = null
  }
  if (dismissGuideTimer !== null) {
    window.clearTimeout(dismissGuideTimer)
    dismissGuideTimer = null
  }
}

function startGuideWindow() {
  clearGuideTimers()
  showGuide.value = true
  maxGuideTimer = window.setTimeout(() => {
    showGuide.value = false
    maxGuideTimer = null
  }, 4500)
}

onMounted(() => {
  startGuideWindow()
})

onBeforeUnmount(() => {
  clearGuideTimers()
})

watch(
  () => props.hud.motionState,
  (state) => {
    if (!showGuide.value || dismissGuideTimer !== null) return
    if (state === 'diving_charge' || state === 'water_launch' || state === 'ear_glide') {
      dismissGuideTimer = window.setTimeout(() => {
        showGuide.value = false
        dismissGuideTimer = null
      }, 1200)
    }
  },
)

watch(
  () => props.hud.distanceMeters,
  (dist, prev) => {
    if (dist === 0 && (prev ?? 0) > 0) {
      startGuideWindow()
    }
  },
)

const guideText = computed(() =>
  props.hud.activePartner === 'xiaohe'
    ? '小河高空 · 按住爬升 / 松开巡航'
    : '按住深潜蓄力 → 松手破水高飞 → 下落按住大耳滑翔',
)

const showChargeBadge = computed(
  () =>
    (props.hud.motionState === 'diving_charge' || props.hud.motionState === 'dive_momentum') &&
    props.hud.chargeRatio > 0.05,
)

const partnerLabel = computed(() => {
  if (props.hud.activePartner === 'xiaohe') return '合体 · 小河高空'
  if (props.hud.activePartner === 'zhangtianzhong') return '合体 · 张田中深潜'
  if (props.hud.activePartner === 'xiuzhen') return '合体 · 秀珍冲浪'
  return ''
})

const motionLabel = computed(() => {
  switch (props.hud.motionState) {
    case 'diving_charge':
      return '深潜蓄力'
    case 'dive_momentum':
      return '借势连潜'
    case 'water_launch':
      return '破面高飞'
    case 'ear_glide':
      return '大耳滑翔'
    case 'air_arc':
      return '空中抛物'
    default:
      return '表面狗刨'
  }
})
</script>

<template>
  <div class="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
    <!-- 顶部 HUD（窄屏紧凑单行不换行，保留世界徽章） -->
    <div class="flex items-start justify-between gap-1.5 sm:gap-2">
      <!-- 左上：生命心心、骨头币与世界标识 -->
      <div class="flex flex-col items-start gap-1 min-w-0 pointer-events-auto">
        <div class="flex flex-nowrap items-center gap-1.5 sm:gap-2">
          <div
            class="crayon-hud-shell crayon-chip-sketch inline-flex items-center gap-0.5 sm:gap-1 px-2 sm:px-3 min-h-[38px] sm:min-h-[44px]"
            :aria-label="`生命值 ${hud.hearts}/${hud.maxHearts}`"
          >
            <Heart
              v-for="n in hud.maxHearts"
              :key="n"
              class="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform"
              :class="
                n <= hud.hearts
                  ? 'fill-[var(--destructive)] text-[var(--destructive)]'
                  : 'text-[var(--fg-subtle)] opacity-35'
              "
              aria-hidden="true"
            />
            <span v-if="hud.devGodMode" class="ml-0.5 sm:ml-1 text-[10px] sm:text-[11px] font-bold text-[var(--secondary)]">
              无敌
            </span>
          </div>

          <div
            class="crayon-hud-shell crayon-chip-sketch inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 min-h-[38px] sm:min-h-[44px] text-[var(--fg)]"
            aria-label="本局骨头币"
          >
            <Bone class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--primary)] shrink-0" aria-hidden="true" />
            <span class="tabular-nums text-xs sm:text-sm font-bold leading-none">{{ hud.bones }}</span>
          </div>

          <div
            class="hidden sm:inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-full bg-[var(--surface)]/82 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--fg)]"
          >
            <span class="text-[var(--secondary)]">{{ hud.worldId }}</span>
            <span>{{ hud.worldName }}</span>
          </div>
        </div>

        <div
          class="inline-flex sm:hidden items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface)]/85 border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--fg)] leading-tight"
        >
          <span class="text-[var(--secondary)] font-bold">{{ hud.worldId }}</span>
          <span>{{ hud.worldName }}</span>
        </div>
      </div>

      <!-- 中上：距离里程碑 -->
      <div class="flex flex-col items-center shrink-0">
        <div
          class="crayon-hud-shell crayon-chip-sketch inline-flex items-center justify-center px-3 sm:px-4 min-h-[38px] sm:min-h-[44px] text-[var(--fg)]"
        >
          <span class="inline-flex items-baseline gap-1 leading-none">
            <span class="font-display text-lg sm:text-2xl tabular-nums leading-none">
              {{ hud.distanceMeters.toLocaleString() }}
            </span>
            <span class="text-[11px] sm:text-xs font-bold text-[var(--fg-muted)] leading-none">m</span>
          </span>
        </div>

        <div
          v-if="hud.activePartner"
          class="mt-1 sm:mt-1.5 inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] border border-[var(--crayon-ink)] text-[11px] sm:text-xs font-bold tabular-nums whitespace-nowrap"
        >
          <Sparkles class="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
          <span>{{ partnerLabel }}</span>
          <span>{{ hud.partnerTimer.toFixed(1) }}s</span>
        </div>
        <div
          v-else-if="hud.diveCombo > 0"
          class="mt-1 sm:mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--secondary-fg)] text-[11px] sm:text-xs font-bold tabular-nums whitespace-nowrap"
        >
          <span>连潜 ×{{ hud.diveCombo }}</span>
        </div>
      </div>

      <!-- 右上：暂停 / 重开 / 主菜单 -->
      <div class="flex items-center gap-1 sm:gap-1.5 shrink-0 pointer-events-auto">
        <button
          type="button"
          :aria-label="hud.phase === 'paused' ? '继续游戏' : '暂停游戏'"
          class="crayon-hud-shell crayon-chip-sketch crayon-press touch-target w-11 h-11 inline-flex items-center justify-center text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
          @click="emit('togglePause')"
        >
          <Play v-if="hud.phase === 'paused'" class="w-4 h-4 fill-current" aria-hidden="true" />
          <Pause v-else class="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-label="重新开始"
          class="crayon-hud-shell crayon-chip-sketch crayon-press touch-target w-11 h-11 inline-flex items-center justify-center text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
          @click="emit('restart')"
        >
          <RotateCcw class="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-label="返回主菜单"
          class="crayon-hud-shell crayon-chip-sketch crayon-press touch-target w-11 h-11 inline-flex items-center justify-center text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
          @click="emit('exitMenu')"
        >
          <Home class="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- 首局轻量操作指引（全端可见，操作后自动淡出） -->
    <Transition name="hud-guide-fade">
      <div
        v-if="showGuide && hud.phase === 'playing'"
        class="pointer-events-none absolute top-[18%] sm:top-[20%] left-1/2 -translate-x-1/2 max-w-[92%] px-3.5 py-1.5 rounded-full bg-[var(--surface)]/88 border-[1.5px] border-[var(--crayon-ink)]/65 shadow-sm text-[11px] sm:text-xs font-bold text-[var(--fg)] text-center whitespace-normal sm:whitespace-nowrap"
        role="status"
        aria-live="polite"
      >
        {{ guideText }}
      </div>
    </Transition>

    <!-- 底部轻量化资源条：氧气 / 滑翔 / 蓄力 -->
    <div class="flex items-end justify-between gap-2 sm:gap-3">
      <div class="flex flex-col gap-1.5 min-w-[176px] sm:min-w-[244px]">
        <!-- 憋气条 -->
        <div class="flex items-center gap-1.5 sm:gap-2">
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface)]/85 text-[10px] sm:text-[11px] font-bold text-[var(--fg)] shrink-0">
            <Waves class="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--secondary)] shrink-0" aria-hidden="true" />
            <span>憋气</span>
          </span>
          <div
            role="progressbar"
            aria-label="憋气氧气"
            :aria-valuenow="Math.round(hud.oxygenRatio * 100)"
            aria-valuemin="0"
            aria-valuemax="100"
            class="flex-1 h-2.5 rounded-full bg-[var(--surface)]/85 border border-[var(--crayon-ink)]/50 overflow-hidden"
          >
            <div
              class="h-full transition-[width] duration-75"
              :class="hud.oxygenRatio < 0.28 ? 'bg-[var(--destructive)]' : 'bg-[var(--secondary)]'"
              :style="{ width: `${Math.round(hud.oxygenRatio * 100)}%` }"
            />
          </div>
        </div>
        <!-- 大耳滑翔耐力槽 -->
        <div class="flex items-center gap-1.5 sm:gap-2">
          <span
            class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-bold shrink-0 transition-colors"
            :class="
              hud.motionState === 'ear_glide'
                ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                : 'bg-[var(--surface)]/85 text-[var(--fg)]'
            "
          >
            <Wind
              class="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0"
              :class="hud.motionState === 'ear_glide' ? 'text-[var(--primary-fg)]' : 'text-[var(--primary)]'"
              aria-hidden="true"
            />
            <span>滑翔</span>
          </span>
          <div
            role="progressbar"
            aria-label="大耳滑翔耐力"
            :aria-valuenow="Math.round(hud.glideRatio * 100)"
            aria-valuemin="0"
            aria-valuemax="100"
            class="flex-1 h-2.5 rounded-full bg-[var(--surface)]/85 border overflow-hidden transition-shadow"
            :class="
              hud.motionState === 'ear_glide'
                ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/70'
                : 'border-[var(--crayon-ink)]/50'
            "
          >
            <div
              class="h-full bg-[var(--accent)] transition-[width] duration-75"
              :style="{ width: `${Math.round(hud.glideRatio * 100)}%` }"
            />
          </div>
        </div>
      </div>

      <!-- 中下：轻操作提示 -->
      <div class="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface)]/72 border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--fg-muted)]">
        <span>按住深潜蓄力 · 松手破水高飞 · 下落按住大耳滑翔</span>
        <span class="opacity-45">|</span>
        <span class="font-bold text-[var(--fg)]">{{ motionLabel }}</span>
        <span v-if="hud.fps > 0" class="tabular-nums opacity-70">{{ hud.fps }} FPS</span>
      </div>

      <!-- 右下：蓄力强度（仅水下/深潜态显示） -->
      <div class="flex items-center gap-2">
        <span
          v-if="showChargeBadge"
          class="px-2.5 py-1 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] text-xs font-bold tabular-nums whitespace-nowrap"
        >
          蓄力 {{ Math.round(hud.chargeRatio * 100) }}%
        </span>
      </div>
    </div>
  </div>

  <!-- 暂停遮罩（独立根层级 z-40，严格覆盖 DEV 调参面板 z-25） -->
  <div
    v-if="hud.phase === 'paused'"
    class="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[var(--overlay-scrim)]"
  >
    <div class="crayon-card p-6 text-center max-w-[340px] w-full mx-4">
      <h2 class="font-display text-3xl text-[var(--fg)]">暂停一下</h2>
      <p class="mt-2 text-sm text-[var(--fg-muted)]">
        精神状态暂停地球三秒，歇口气再飞。
      </p>
      <div class="mt-5 flex flex-col gap-2.5">
        <CrayonButton variant="primary" @click="emit('togglePause')">
          继续起飞
        </CrayonButton>
        <CrayonButton variant="sticker" @click="emit('restart')">
          重新开局
        </CrayonButton>
        <CrayonButton variant="ghost" @click="emit('exitMenu')">
          返回主菜单
        </CrayonButton>
      </div>
    </div>
  </div>

  <!-- 结算遮罩（独立根层级 z-40，严格覆盖 DEV 调参面板 z-25） -->
  <div
    v-if="hud.phase === 'gameover'"
    class="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[var(--overlay-scrim)]"
  >
    <div class="crayon-card p-6 text-center max-w-[380px] w-full mx-4">
      <h2 class="font-display text-3xl text-[var(--fg)]">多栋累趴啦</h2>
      <p class="mt-1.5 text-sm text-[var(--fg-muted)]">
        优雅摆烂，今日运动量已严重超标。
      </p>
      <div class="mt-4 grid grid-cols-2 gap-2.5 text-left">
        <div class="crayon-card-soft px-3.5 py-2.5">
          <span class="block text-xs text-[var(--fg-muted)]">本次距离</span>
          <span class="font-display text-xl tabular-nums text-[var(--fg)]">
            {{ hud.distanceMeters.toLocaleString() }} m
          </span>
        </div>
        <div class="crayon-card-soft px-3.5 py-2.5">
          <span class="block text-xs text-[var(--fg-muted)]">收获骨头币</span>
          <span class="font-display text-xl tabular-nums text-[var(--primary)]">
            {{ hud.bones }}
          </span>
        </div>
        <div class="crayon-card-soft px-3.5 py-2.5">
          <span class="block text-xs text-[var(--fg-muted)]">最高连潜</span>
          <span class="font-display text-lg tabular-nums text-[var(--secondary)]">
            ×{{ hud.maxDiveCombo }}
          </span>
        </div>
        <div class="crayon-card-soft px-3.5 py-2.5">
          <span class="block text-xs text-[var(--fg-muted)]">最高飞跃</span>
          <span class="font-display text-lg tabular-nums text-[var(--fg)]">
            {{ hud.maxAltitudeMeters }} m
          </span>
        </div>
      </div>
      <div class="mt-5 flex items-center justify-center gap-2.5">
        <CrayonButton variant="sticker" @click="emit('exitMenu')">
          主菜单
        </CrayonButton>
        <CrayonButton variant="primary" @click="emit('restart')">
          再来一局
        </CrayonButton>
      </div>
      <p class="mt-2.5 text-[11px] text-[var(--fg-muted)]">
        按空格 / 回车键快捷重开
      </p>
    </div>
  </div>
</template>

<style scoped>
.hud-guide-fade-enter-active,
.hud-guide-fade-leave-active {
  transition: opacity 280ms ease;
}
.hud-guide-fade-enter-from,
.hud-guide-fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .hud-guide-fade-enter-active,
  .hud-guide-fade-leave-active {
    transition: none;
  }
}
</style>
