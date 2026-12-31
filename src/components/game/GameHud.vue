<script setup lang="ts">
import { computed } from 'vue'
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
  <div class="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
    <!-- 顶部 HUD -->
    <div class="flex items-start justify-between gap-2">
      <!-- 左上：生命心心、骨头币与世界标识 -->
      <div class="flex flex-wrap items-center gap-2 pointer-events-auto">
        <div
          class="crayon-hud-shell crayon-chip-sketch inline-flex items-center gap-1 px-3 min-h-[44px]"
          :aria-label="`生命值 ${hud.hearts}/${hud.maxHearts}`"
        >
          <Heart
            v-for="n in hud.maxHearts"
            :key="n"
            class="w-4 h-4 shrink-0 transition-transform"
            :class="
              n <= hud.hearts
                ? 'fill-[var(--destructive)] text-[var(--destructive)]'
                : 'text-[var(--fg-subtle)] opacity-35'
            "
            aria-hidden="true"
          />
          <span v-if="hud.devGodMode" class="ml-1 text-[11px] font-bold text-[var(--secondary)]">
            无敌
          </span>
        </div>

        <div
          class="crayon-hud-shell crayon-chip-sketch inline-flex items-center gap-1.5 px-3 min-h-[44px] text-[var(--fg)]"
          aria-label="本局骨头币"
        >
          <Bone class="w-4 h-4 text-[var(--primary)] shrink-0" aria-hidden="true" />
          <span class="tabular-nums text-sm font-bold">{{ hud.bones }}</span>
        </div>

        <div
          class="hidden sm:inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-full bg-[var(--surface)]/82 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--fg)]"
        >
          <span class="text-[var(--secondary)]">{{ hud.worldId }}</span>
          <span>{{ hud.worldName }}</span>
        </div>
      </div>

      <!-- 中上：距离里程碑 -->
      <div class="flex flex-col items-center">
        <div
          class="crayon-hud-shell crayon-chip-sketch inline-flex items-baseline gap-1 px-4 min-h-[44px] text-[var(--fg)]"
        >
          <span class="font-display text-xl sm:text-2xl tabular-nums leading-none">
            {{ hud.distanceMeters.toLocaleString() }}
          </span>
          <span class="text-xs font-bold text-[var(--fg-muted)]">m</span>
        </div>

        <div
          v-if="hud.activePartner"
          class="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] border border-[var(--crayon-ink)] text-xs font-bold tabular-nums"
        >
          <Sparkles class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{{ partnerLabel }}</span>
          <span>{{ hud.partnerTimer.toFixed(1) }}s</span>
        </div>
        <div
          v-else-if="hud.diveCombo > 0"
          class="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--secondary-fg)] text-xs font-bold tabular-nums"
        >
          <span>连潜 ×{{ hud.diveCombo }}</span>
        </div>
      </div>

      <!-- 右上：暂停 / 重开 / 主菜单 -->
      <div class="flex items-center gap-1.5 pointer-events-auto">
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

    <!-- 底部轻量化资源条：氧气 / 滑翔 / 蓄力 -->
    <div class="flex items-end justify-between gap-3">
      <div class="flex flex-col gap-1.5 min-w-[168px] sm:min-w-[220px]">
        <!-- 憋气条 -->
        <div class="flex items-center gap-2">
          <Waves class="w-3.5 h-3.5 text-[var(--secondary)] shrink-0" aria-hidden="true" />
          <div class="flex-1 h-2.5 rounded-full bg-[var(--surface)]/80 border border-[var(--crayon-ink)]/45 overflow-hidden">
            <div
              class="h-full transition-[width] duration-75"
              :class="hud.oxygenRatio < 0.28 ? 'bg-[var(--destructive)]' : 'bg-[var(--secondary)]'"
              :style="{ width: `${Math.round(hud.oxygenRatio * 100)}%` }"
            />
          </div>
        </div>
        <!-- 大耳滑翔耐力槽 -->
        <div class="flex items-center gap-2">
          <Wind class="w-3.5 h-3.5 text-[var(--primary)] shrink-0" aria-hidden="true" />
          <div class="flex-1 h-2.5 rounded-full bg-[var(--surface)]/80 border border-[var(--crayon-ink)]/45 overflow-hidden">
            <div
              class="h-full bg-[var(--accent)] transition-[width] duration-75"
              :style="{ width: `${Math.round(hud.glideRatio * 100)}%` }"
            />
          </div>
        </div>
      </div>

      <!-- 中下：轻操作提示 -->
      <div class="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface)]/72 border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--fg-muted)]">
        <span>按住深潜蓄力 · 松手破水高飞 · 空中按住大耳滑翔</span>
        <span class="opacity-45">|</span>
        <span class="font-bold text-[var(--fg)]">{{ motionLabel }}</span>
        <span v-if="hud.fps > 0" class="tabular-nums opacity-70">{{ hud.fps }} FPS</span>
      </div>

      <!-- 右下：蓄力强度 -->
      <div class="flex items-center gap-2">
        <span
          v-if="hud.chargeRatio > 0.05"
          class="px-2.5 py-1 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] text-xs font-bold tabular-nums"
        >
          蓄力 {{ Math.round(hud.chargeRatio * 100) }}%
        </span>
      </div>
    </div>

    <!-- 暂停遮罩 -->
    <div
      v-if="hud.phase === 'paused'"
      class="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[var(--overlay-scrim)]"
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

    <!-- 结算遮罩 -->
    <div
      v-if="hud.phase === 'gameover'"
      class="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[var(--overlay-scrim)]"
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
      </div>
    </div>
  </div>
</template>
