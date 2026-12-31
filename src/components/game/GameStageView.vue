<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import GameHud from '@/components/game/GameHud.vue'
import { BeagleFlyEngine } from '@/engine/gameEngine'
import { useGameBridge } from '@/stores/useGameBridge'

const emit = defineEmits<{
  exitMenu: []
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const { hud } = useGameBridge()
let engine: BeagleFlyEngine | null = null

function handleKeyShortcut(ev: KeyboardEvent) {
  if (ev.code === 'Escape' || ev.code === 'KeyP') {
    ev.preventDefault()
    engine?.togglePause()
  } else if (ev.code === 'KeyR' && hud.value.phase === 'gameover') {
    ev.preventDefault()
    engine?.restart()
  }
}

function handleResize() {
  engine?.resizeCanvas()
}

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  engine = new BeagleFlyEngine()
  engine.mount(canvas)
  window.addEventListener('keydown', handleKeyShortcut)
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyShortcut)
  window.removeEventListener('resize', handleResize)
  engine?.destroy()
  engine = null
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
      @toggle-pause="engine?.togglePause()"
      @restart="engine?.restart()"
      @exit-menu="emit('exitMenu')"
    />
  </div>
</template>
