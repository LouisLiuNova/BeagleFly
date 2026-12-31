<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import GameStageView from '@/components/game/GameStageView.vue'
import StageShell from '@/components/game/StageShell.vue'
import MainMenuView from '@/components/menu/MainMenuView.vue'
import SettingsDialog from '@/components/menu/SettingsDialog.vue'
import CrayonButton from '@/components/ui/CrayonButton.vue'

const isDev = import.meta.env.DEV
const AssetReviewPage = isDev
  ? defineAsyncComponent(() => import('@/components/dev/AssetReviewPage.vue'))
  : null

const settingsOpen = ref(false)
const playing = ref(false)
const currentPath = ref(typeof window !== 'undefined' ? window.location.pathname : '/')

const inAssetReview = computed(() => currentPath.value === '/asset-review')

function syncPath() {
  currentPath.value = window.location.pathname
  if (currentPath.value === '/asset-review') {
    playing.value = false
  }
}

function navigateTo(nextPath: string) {
  if (window.location.pathname !== nextPath) {
    window.history.pushState({}, '', nextPath)
  }
  currentPath.value = nextPath
  if (nextPath === '/asset-review') {
    playing.value = false
  }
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
    :hide-chrome="playing && !inAssetReview"
    @open-settings="settingsOpen = true"
    @navigate-review="navigateTo('/asset-review')"
    @navigate-home="navigateTo('/')"
  >
    <template v-if="inAssetReview">
      <component :is="AssetReviewPage" v-if="AssetReviewPage" />
      <div
        v-else
        class="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4"
      >
        <div class="crayon-card p-6 max-w-[460px]">
          <h2 class="font-display text-2xl text-[var(--fg)]">
            官方素材双版本同屏审阅页
          </h2>
          <p class="mt-2 text-sm text-[var(--fg-muted)] leading-relaxed">
            开发期素材审阅页未打包至生产环境，请返回主菜单继续浏览。
          </p>
          <div class="mt-4">
            <CrayonButton variant="primary" size="sm" @click="navigateTo('/')">
              返回主菜单
            </CrayonButton>
          </div>
        </div>
      </div>
    </template>

    <GameStageView v-else-if="playing" @exit-menu="playing = false" />
    <MainMenuView v-else @start-game="playing = true" />
  </StageShell>

  <SettingsDialog v-model:open="settingsOpen" />
</template>
