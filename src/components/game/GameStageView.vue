<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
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

const canvasRef = ref<HTMLCanvasElement | null>(null)
const { hud } = useGameBridge()
const engineRef = shallowRef<BeagleFlyEngine | null>(null)

function handleKeyShortcut(ev: KeyboardEvent) {
  if (ev.code === 'Escape' || ev.code === 'KeyP') {
    ev.preventDefault()
    engineRef.value?.togglePause()
  } else if (ev.code === 'KeyR' && hud.value.phase === 'gameover') {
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
  instance.mount(canvas)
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
  <div class="relative flex-1 w-full h-full min-h-0 overflow-hidden select-none touch-none">
    <canvas
      ref="canvasRef"
      class="block w-full h-full cursor-pointer touch-none"
      aria-label="多栋快飞游戏舞台，按住鼠标左键、触屏或空格键深潜蓄力与滑翔"
    />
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
    />
  </div>
</template>
