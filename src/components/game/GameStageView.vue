<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import GameHud from '@/components/game/GameHud.vue'
import { BeagleFlyEngine } from '@/engine/gameEngine'
import { useGameBridge } from '@/stores/useGameBridge'

const emit = defineEmits<{
  exitMenu: []
}>()

const isDev = import.meta.env.DEV
const DevTuningPanel = isDev
  ? defineAsyncComponent(() => import('@/components/dev/DevTuningPanel.vue'))
  : null

const stageRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const { hud } = useGameBridge()
const engineRef = shallowRef<BeagleFlyEngine | null>(null)
let gameOverAtMs = 0

watch(
  () => hud.value.phase,
  (phase) => {
    if (phase === 'gameover') {
      gameOverAtMs = performance.now()
    }
  },
)

function handleKeyShortcut(ev: KeyboardEvent) {
  if (ev.code === 'Escape' || ev.code === 'KeyP') {
    ev.preventDefault()
    engineRef.value?.togglePause()
  } else if (
    hud.value.phase === 'gameover' &&
    performance.now() - gameOverAtMs >= 350 &&
    (ev.code === 'KeyR' || ev.code === 'Space' || ev.code === 'Enter')
  ) {
    ev.preventDefault()
    engineRef.value?.restart()
  }
}

function handleResize() {
  engineRef.value?.resizeCanvas()
}

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  const instance = new BeagleFlyEngine()
  engineRef.value = instance
  instance.mount(canvas, stageRef.value ?? canvas)
  window.addEventListener('keydown', handleKeyShortcut)
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyShortcut)
  window.removeEventListener('resize', handleResize)
  engineRef.value?.destroy()
  engineRef.value = null
})
</script>

<template>
  <div
    ref="stageRef"
    class="relative flex-1 w-full h-full min-h-0 overflow-hidden select-none touch-none flex flex-col justify-center sm:block cursor-pointer bg-gradient-to-b from-[var(--stage-sky-top)] via-[var(--stage-wave-back)] to-[var(--stage-wave-front)]"
  >
    <canvas
      ref="canvasRef"
      class="block w-full aspect-video sm:aspect-auto sm:h-full cursor-pointer touch-none shrink-0"
      aria-label="多栋快飞游戏舞台，按住屏幕任意区域或空格键深潜蓄力与滑翔"
    />
    <div
      class="sm:hidden flex-1 flex items-center justify-center px-6 pb-16 pointer-events-none select-none"
      aria-hidden="true"
    >
      <span class="px-3.5 py-1.5 rounded-full bg-[var(--surface)]/72 border border-[var(--crayon-ink)]/30 text-xs font-semibold text-[var(--fg)]/80">
        按住屏幕任意区域均可深潜 / 滑翔
      </span>
    </div>
    <GameHud
      :hud="hud"
      @toggle-pause="engineRef?.togglePause()"
      @restart="engineRef?.restart()"
      @exit-menu="emit('exitMenu')"
    />
    <component
      :is="DevTuningPanel"
      v-if="DevTuningPanel && engineRef"
      :engine="engineRef"
      :current-world-id="hud.worldId"
      :dev-god-mode="hud.devGodMode"
      :phase="hud.phase"
    />
  </div>
</template>
