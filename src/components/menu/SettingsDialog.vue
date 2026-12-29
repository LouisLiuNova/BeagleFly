<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Download, FlaskConical, Monitor, Moon, Sun, Upload, Volume2, Vibrate } from 'lucide-vue-next'
import CrayonDialog from '@/components/ui/CrayonDialog.vue'
import CrayonTabs, { type CrayonTabItem } from '@/components/ui/CrayonTabs.vue'
import CrayonSwitch from '@/components/ui/CrayonSwitch.vue'
import CrayonSlider from '@/components/ui/CrayonSlider.vue'
import CrayonButton from '@/components/ui/CrayonButton.vue'
import { useThemeStore, type ThemeMode } from '@/stores/useThemeStore'
import { useUiPrefsStore } from '@/stores/useUiPrefsStore'
import { DARK_TOKENS, LIGHT_TOKENS } from '@/styles/themeTokens'

const open = defineModel<boolean>('open', { default: false })

const activeTab = ref('appearance')
const tabs: CrayonTabItem[] = [
  { value: 'appearance', label: '外观与显示' },
  { value: 'audio', label: '音频与触感' },
  { value: 'gameplay', label: '玩法与存档' },
]

const { mode, resolvedTheme, setThemeMode } = useThemeStore()
const prefs = useUiPrefsStore()

const themeOptions = computed<
  Array<{
    id: ThemeMode
    label: string
    hint: string
    icon: typeof Sun
    swatches: [string, string, string]
  }>
>(() => [
  {
    id: 'light',
    label: '浅色',
    hint: '奶油手账纸底',
    icon: Sun,
    swatches: [LIGHT_TOKENS.bg, LIGHT_TOKENS.primary, LIGHT_TOKENS['crayon-ink']],
  },
  {
    id: 'dark',
    label: '深色',
    hint: '绘本星夜低眩光',
    icon: Moon,
    swatches: [DARK_TOKENS.bg, DARK_TOKENS.primary, DARK_TOKENS['crayon-ink']],
  },
  {
    id: 'system',
    label: '跟随系统',
    hint: `当前匹配${resolvedTheme.value === 'dark' ? '深色' : '浅色'}`,
    icon: Monitor,
    swatches: [LIGHT_TOKENS.bg, DARK_TOKENS.bg, LIGHT_TOKENS.secondary],
  },
])
</script>

<template>
  <CrayonDialog
    v-model:open="open"
    title="游戏设置"
    description="外观、声音、触觉反馈与后续里程碑存档入口。"
    size="md"
  >
    <CrayonTabs v-model="activeTab" :items="tabs" aria-label="设置分组">
      <template #appearance>
        <section class="space-y-4">
          <div>
            <h3 class="text-sm font-semibold text-[var(--fg-muted)] mb-2.5">
              手账主题模式
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="手账主题模式">
              <button
                v-for="opt in themeOptions"
                :key="opt.id"
                type="button"
                role="radio"
                :aria-checked="mode === opt.id"
                class="crayon-press relative flex flex-col items-start gap-2.5 p-3.5 rounded-[16px] border-[2.5px] text-left cursor-pointer min-h-[44px]"
                :class="
                  mode === opt.id
                    ? 'bg-[var(--primary-soft)] border-[var(--crayon-ink)] ring-2 ring-[var(--ring)] shadow-[0_3px_0_0_var(--crayon-shadow)]'
                    : 'bg-[var(--surface-muted)] border-[var(--border)] hover:bg-[var(--surface-hover)]'
                "
                @click="setThemeMode(opt.id)"
              >
                <div class="flex items-center justify-between w-full">
                  <div class="flex items-center gap-1.5">
                    <component :is="opt.icon" class="w-4 h-4 text-[var(--fg)]" aria-hidden="true" />
                    <span class="text-sm font-bold text-[var(--fg)]">{{ opt.label }}</span>
                  </div>
                  <span
                    v-if="mode === opt.id"
                    class="w-5 h-5 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] inline-flex items-center justify-center"
                    aria-hidden="true"
                  >
                    <Check class="w-3.5 h-3.5" />
                  </span>
                </div>

                <!-- 真实 Token 预览色标 -->
                <div class="flex items-center gap-1.5" aria-hidden="true">
                  <span
                    v-for="(hex, idx) in opt.swatches"
                    :key="idx"
                    class="w-6 h-6 rounded-full border-2 border-[var(--crayon-ink)]"
                    :style="{ backgroundColor: hex }"
                  />
                </div>

                <span class="text-xs text-[var(--fg-muted)]">{{ opt.hint }}</span>
              </button>
            </div>
          </div>

          <div class="crayon-card-soft p-3.5 text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
            主题切换使用零残影淡入过渡，并同步更新浏览器标签页 SVG 图标与 PWA 状态栏色彩；系统开启“减弱动效”时自动直达终态。
          </div>
        </section>
      </template>

      <template #audio>
        <section class="space-y-3">
          <div class="crayon-card-soft px-4 py-2 divide-y divide-dashed divide-[var(--border-subtle)]">
            <div>
              <CrayonSwitch
                id="pref-bgm"
                v-model="prefs.bgmEnabled"
                label="背景音乐（BGM）"
                description="M4-1 实装 Web Audio 轻快音序器与水下 420Hz 低通滤波"
              />
              <CrayonSlider
                id="pref-bgm-vol"
                v-model="prefs.bgmVolume"
                label="音乐音量"
                :disabled="!prefs.bgmEnabled"
              />
            </div>

            <div class="pt-1">
              <CrayonSwitch
                id="pref-sfx"
                v-model="prefs.sfxEnabled"
                label="街机音效（SFX）"
                description="包含入水水花、蓄力升调、吃骨头音与微采样覆盖接口"
              />
              <CrayonSlider
                id="pref-sfx-vol"
                v-model="prefs.sfxVolume"
                label="音效音量"
                :disabled="!prefs.sfxEnabled"
              />
            </div>

            <div class="pt-1">
              <CrayonSwitch
                id="pref-haptics"
                v-model="prefs.hapticsEnabled"
                label="触觉震动反馈"
                description="移动端破水高飞与受伤破防时调用 Vibration API"
              />
            </div>
          </div>

          <p class="flex items-center gap-2 text-xs text-[var(--fg-muted)] px-1">
            <Volume2 class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <Vibrate class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            当前设置偏好已即时本地记忆，将于 M2 无缝迁入双备份存档。
          </p>
        </section>
      </template>

      <template #gameplay>
        <section class="space-y-4">
          <div class="crayon-card-soft px-4 py-3">
            <div class="flex items-center gap-2 mb-1">
              <FlaskConical class="w-4 h-4 text-[var(--secondary)]" aria-hidden="true" />
              <span class="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--secondary-soft)] text-[var(--secondary)] border border-[var(--border)]">
                M3 实装占位
              </span>
            </div>
            <CrayonSwitch
              id="pref-anomaly"
              v-model="prefs.physicsAnomalyMode"
              label="环境物理异变模式"
              description="默认关闭以保持 1.0x 肌肉记忆；M3 开启后体验太空轻重力、海洋球高浮力等 20 世界差异化参数。"
              :disabled="true"
            />
          </div>

          <div class="crayon-card-soft p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm sm:text-base font-bold text-[var(--fg)]">
                BF1 校验和短存档码
              </h3>
              <span class="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--fg)] border border-[var(--border)]">
                M2 实装占位
              </span>
            </div>
            <p class="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
              M2-3 将上线 localStorage + IndexedDB 双备份自愈，以及原生 deflate-raw 压缩的 BF1-xxx-checksum 跨设备导入/导出存档码。
            </p>
            <div class="flex flex-wrap gap-2.5">
              <CrayonButton variant="sticker" size="sm" :disabled="true">
                <template #icon><Download class="w-4 h-4" aria-hidden="true" /></template>
                导出存档码
              </CrayonButton>
              <CrayonButton variant="sticker" size="sm" :disabled="true">
                <template #icon><Upload class="w-4 h-4" aria-hidden="true" /></template>
                导入存档码
              </CrayonButton>
            </div>
          </div>
        </section>
      </template>
    </CrayonTabs>

    <template #footer>
      <CrayonButton variant="primary" size="sm" @click="open = false">
        完成
      </CrayonButton>
    </template>
  </CrayonDialog>
</template>
