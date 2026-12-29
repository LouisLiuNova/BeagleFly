<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { RotateCw } from 'lucide-vue-next'
import CrayonButton from '@/components/ui/CrayonButton.vue'

const isPortraitMobile = ref(false)
const dismissed = ref(false)

function checkOrientation() {
  if (typeof window === 'undefined') {
    return
  }
  const width = window.innerWidth
  const height = window.innerHeight
  isPortraitMobile.value = width < 768 && height > width * 1.1
}

onMounted(() => {
  checkOrientation()
  window.addEventListener('resize', checkOrientation, { passive: true })
  window.addEventListener('orientationchange', checkOrientation, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', checkOrientation)
  window.removeEventListener('orientationchange', checkOrientation)
})
</script>

<template>
  <div
    v-if="isPortraitMobile && !dismissed"
    role="dialog"
    aria-modal="false"
    aria-labelledby="orientation-guide-title"
    class="anim-overlay-in fixed inset-0 z-40 flex items-center justify-center p-5 bg-[var(--overlay-scrim)] backdrop-blur-[6px]"
  >
    <div class="crayon-sheet anim-dialog-in w-full max-w-[360px] p-6 text-center">
      <div
        class="mx-auto mb-4 w-16 h-16 rounded-full bg-[var(--accent-soft)] border-[2.5px] border-[var(--crayon-ink)] flex items-center justify-center"
      >
        <RotateCw class="w-8 h-8 text-[var(--fg)]" aria-hidden="true" />
      </div>
      <h2 id="orientation-guide-title" class="font-display text-2xl text-[var(--fg)]">
        横握手机体验更佳
      </h2>
      <p class="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
        《多栋快飞！》采用 16:9 宽屏横版舞台，左侧锚定角色、右侧留出 75% 前方预判空间。旋转设备即可获得完整视野。
      </p>
      <div class="mt-5">
        <CrayonButton variant="sticker" block @click="dismissed = true">
          继续竖屏浏览
        </CrayonButton>
      </div>
    </div>
  </div>
</template>
