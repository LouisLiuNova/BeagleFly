<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import StageShell from '@/components/game/StageShell.vue'
import MainMenuView from '@/components/menu/MainMenuView.vue'
import SettingsDialog from '@/components/menu/SettingsDialog.vue'
import CrayonButton from '@/components/ui/CrayonButton.vue'

const isDev = import.meta.env.DEV
const settingsOpen = ref(false)
const currentPath = ref(typeof window !== 'undefined' ? window.location.pathname : '/')

const inAssetReview = computed(() => currentPath.value === '/asset-review')

function syncPath() {
  currentPath.value = window.location.pathname
}

function navigateTo(nextPath: string) {
  if (window.location.pathname !== nextPath) {
    window.history.pushState({}, '', nextPath)
  }
  currentPath.value = nextPath
}

onMounted(() => {
  window.addEventListener('popstate', syncPath)
})

onBeforeUnmount(() => {
  window.removeEventListener('popstate', syncPath)
})
</script>

<template>
  <StageShell
    :bones="0"
    :show-asset-review-link="isDev"
    :in-asset-review="inAssetReview"
    @open-settings="settingsOpen = true"
    @navigate-review="navigateTo('/asset-review')"
    @navigate-home="navigateTo('/')"
  >
    <div
      v-if="inAssetReview"
      class="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4"
    >
      <div class="crayon-card p-6 max-w-[460px]">
        <h2 class="font-display text-2xl text-[var(--fg)]">
          官方素材双版本同屏审阅页
        </h2>
        <p class="mt-2 text-sm text-[var(--fg-muted)] leading-relaxed">
          {{ isDev ? '开发期 /asset-review 审阅组件将在下一步（M0-4）挂载。' : '开发期素材审阅页未打包至生产环境，请返回主菜单继续浏览。' }}
        </p>
        <div class="mt-4">
          <CrayonButton variant="primary" size="sm" @click="navigateTo('/')">
            返回主菜单
          </CrayonButton>
        </div>
      </div>
    </div>

    <MainMenuView
      v-else
      @open-settings="settingsOpen = true"
      @navigate-review="navigateTo('/asset-review')"
    />
  </StageShell>

  <SettingsDialog v-model:open="settingsOpen" />
</template>
