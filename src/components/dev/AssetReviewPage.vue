<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-vue-next'
import CrayonButton from '@/components/ui/CrayonButton.vue'
import {
  resolveSpriteVariantForBackdrop,
  type BackdropTone,
} from '@/utils/spriteVariant'

interface SpriteVariantInfo {
  path: string
  bytes: number
}

interface SpriteAssetEntry {
  id: string
  name: string
  category: string
  description: string
  isDemoFixture?: boolean
  mattingMode: string
  normalizedStyle?: boolean
  outlinePx: number
  frameCount: number
  fps: number
  frameWidth: number
  frameHeight: number
  cols: number
  rows: number
  sheetWidth: number
  sheetHeight: number
  anchor: { x: number; y: number }
  variants: {
    'white-outline': SpriteVariantInfo
    'raw-clean': SpriteVariantInfo
  }
  group: string
}

interface SpriteManifestFile {
  schemaVersion: number
  group: string
  containsDemoFixtures?: boolean
  note?: string
  assets: Array<Omit<SpriteAssetEntry, 'group'>>
}

type BackdropId = 'beach' | 'neon' | 'space' | 'checker'
type CompareMode = 'side-by-side' | 'auto' | 'white-outline' | 'raw-clean' | 'toggle'

function backdropTone(id: BackdropId): BackdropTone {
  return id === 'neon' || id === 'space' ? 'dark' : 'light'
}

const autoVariant = computed(() =>
  resolveSpriteVariantForBackdrop(backdropTone(backdrop.value)),
)

const backdrops: Array<{ id: BackdropId; label: string; desc: string; swatch: string }> = [
  { id: 'beach', label: '浅色海滩 (W01)', desc: '奶油晴空与薄荷浅浪', swatch: '#DCEEE8' },
  { id: 'neon', label: '深色霓虹 (W12)', desc: '恶魔狗夜市暗靛底', swatch: '#1F1B38' },
  { id: 'space', label: '太空星系 (W14)', desc: '深空星尘深蓝底', swatch: '#0D1321' },
  { id: 'checker', label: '透明棋盘格', desc: '精准检验边缘杂边', swatch: '#CBD5E1' },
]

const assets = ref<SpriteAssetEntry[]>([])
const loading = ref(true)
const errorMessage = ref('')
const manifestNote = ref('')
const hasDemoFixtures = ref(false)

const selectedCategory = ref('all')
const selectedId = ref('')
const backdrop = ref<BackdropId>('beach')
const compareMode = ref<CompareMode>('side-by-side')
const toggleVariant = ref<'white-outline' | 'raw-clean'>('white-outline')

const zoom = ref<1 | 2 | 3>(2)
const speed = ref<0.5 | 1 | 2>(1)
const currentFrame = ref(0)
const isPlaying = ref(true)

let timerId: number | null = null

const categories = computed(() => {
  const unique = Array.from(new Set(assets.value.map((a) => a.category)))
  return ['all', ...unique]
})

const filteredAssets = computed(() => {
  if (selectedCategory.value === 'all') {
    return assets.value
  }
  return assets.value.filter((a) => a.category === selectedCategory.value)
})

const selectedAsset = computed<SpriteAssetEntry | null>(() => {
  return assets.value.find((a) => a.id === selectedId.value) ?? filteredAssets.value[0] ?? null
})

function spriteFrameStyle(asset: SpriteAssetEntry, variant: 'white-outline' | 'raw-clean') {
  const safeFrame = Math.min(currentFrame.value, Math.max(0, asset.frameCount - 1))
  const col = safeFrame % asset.cols
  const row = Math.floor(safeFrame / asset.cols)
  const scale = zoom.value
  return {
    width: `${asset.frameWidth * scale}px`,
    height: `${asset.frameHeight * scale}px`,
    backgroundImage: `url("${asset.variants[variant].path}")`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${asset.sheetWidth * scale}px ${asset.sheetHeight * scale}px`,
    backgroundPosition: `${-col * asset.frameWidth * scale}px ${-row * asset.frameHeight * scale}px`,
    imageRendering: 'auto' as const,
  }
}

function backdropClass(id: BackdropId): string {
  switch (id) {
    case 'beach':
      return 'review-bg-beach text-[#2B211A]'
    case 'neon':
      return 'review-bg-neon text-[#F5F2FF]'
    case 'space':
      return 'review-bg-space text-[#EAF0FF]'
    case 'checker':
      return 'review-bg-checker text-[#2B211A]'
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

function clearTimer() {
  if (timerId !== null) {
    window.clearInterval(timerId)
    timerId = null
  }
}

function restartTimer() {
  clearTimer()
  const asset = selectedAsset.value
  if (!asset || !isPlaying.value || asset.frameCount <= 1) {
    return
  }
  const intervalMs = Math.max(40, Math.round(1000 / (asset.fps * speed.value)))
  timerId = window.setInterval(() => {
    const active = selectedAsset.value
    if (!active) return
    currentFrame.value = (currentFrame.value + 1) % active.frameCount
  }, intervalMs)
}

function stepFrame(delta: number) {
  const asset = selectedAsset.value
  if (!asset || asset.frameCount <= 1) return
  isPlaying.value = false
  currentFrame.value = (currentFrame.value + delta + asset.frameCount) % asset.frameCount
}

async function loadManifests() {
  loading.value = true
  errorMessage.value = ''
  const loaded: SpriteAssetEntry[] = []
  let note = ''
  let demoFound = false

  for (const url of ['/sprites/official/manifest.json', '/sprites/easter-eggs/manifest.json']) {
    try {
      const resp = await fetch(url, { cache: 'no-store' })
      if (!resp.ok) {
        continue
      }
      const data = (await resp.json()) as SpriteManifestFile
      if (data.note && !note) note = data.note
      if (data.containsDemoFixtures) demoFound = true
      for (const item of data.assets) {
        loaded.push({ ...item, group: data.group })
      }
    } catch {
      // 可选 easter-eggs 清单不存在时静默忽略
    }
  }

  if (loaded.length === 0) {
    errorMessage.value =
      '未读取到任何图集清单。请先运行 uv run --project scripts scripts/process_assets.py --generate-samples 或基于 raw-assets/manifest.json 生成图集。'
  } else {
    assets.value = loaded
    manifestNote.value = note
    hasDemoFixtures.value = demoFound || loaded.some((a) => a.isDemoFixture)
    if (!loaded.some((a) => a.id === selectedId.value)) {
      selectedId.value = loaded[0]?.id ?? ''
    }
  }
  loading.value = false
}

watch([selectedAsset, isPlaying, speed], () => {
  if (selectedAsset.value && currentFrame.value >= selectedAsset.value.frameCount) {
    currentFrame.value = 0
  }
  restartTimer()
})

watch(selectedId, () => {
  currentFrame.value = 0
})

onMounted(() => {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    isPlaying.value = false
  }
  void loadManifests()
})

onBeforeUnmount(() => {
  clearTimer()
})
</script>

<template>
  <div class="flex-1 flex flex-col gap-4 px-4 sm:px-6 pb-5 overflow-y-auto min-h-0">
    <!-- 顶部说明条 -->
    <section class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl sm:text-3xl text-[var(--fg)] leading-tight">
          官方素材双版本同屏审阅页
        </h1>
        <p class="mt-0.5 text-xs sm:text-sm text-[var(--fg-muted)]">
          像素级对齐对比版本 A（微白边贴纸版）与版本 B（紧贴蜡笔黑线纯透明版）。
        </p>
      </div>

      <CrayonButton variant="sticker" size="sm" @click="loadManifests">
        <template #icon><RefreshCw class="w-4 h-4" aria-hidden="true" /></template>
        重新加载清单
      </CrayonButton>
    </section>

    <!-- 管线标定样板提示条 -->
    <div
      v-if="hasDemoFixtures"
      class="flex items-start gap-2.5 px-4 py-2.5 rounded-[14px] border-2 border-[var(--warning)] bg-[var(--accent-soft)] text-[var(--fg)] text-xs sm:text-sm"
    >
      <AlertTriangle class="w-4 h-4 mt-0.5 text-[var(--warning)] shrink-0" aria-hidden="true" />
      <span>
        {{ manifestNote || '当前为 M0-4 管线标定样板，待 M0-5 官方素材接入后覆盖审阅。' }}
      </span>
    </div>

    <div v-if="loading" class="crayon-card p-8 text-center text-sm text-[var(--fg-muted)]">
      正在加载精灵图集清单...
    </div>

    <div v-else-if="errorMessage" class="crayon-card p-6 text-center space-y-3">
      <p class="text-sm text-[var(--destructive)] font-semibold">{{ errorMessage }}</p>
      <CrayonButton variant="primary" size="sm" @click="loadManifests">重试</CrayonButton>
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-4 flex-1 min-h-0">
      <!-- 左侧素材列表与分类筛选 -->
      <aside class="crayon-card p-3.5 flex flex-col gap-3 max-h-[560px] lg:max-h-none overflow-y-auto">
        <div>
          <span class="block text-xs font-bold text-[var(--fg-muted)] mb-2">分类筛选</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="cat in categories"
              :key="cat"
              type="button"
              class="crayon-press px-2.5 min-h-[36px] rounded-full text-xs font-semibold border-2 cursor-pointer"
              :class="
                selectedCategory === cat
                  ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--crayon-ink)]'
                  : 'bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
              "
              @click="selectedCategory = cat"
            >
              {{ cat === 'all' ? '全部' : cat }}
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <button
            v-for="item in filteredAssets"
            :key="item.id"
            type="button"
            class="crayon-press w-full text-left p-3 rounded-[14px] border-2 cursor-pointer"
            :class="
              selectedAsset?.id === item.id
                ? 'bg-[var(--primary-soft)] border-[var(--crayon-ink)] ring-2 ring-[var(--ring)]'
                : 'bg-[var(--surface-muted)] border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
            "
            @click="selectedId = item.id"
          >
            <div class="flex items-start justify-between gap-2">
              <span class="text-sm font-bold text-[var(--fg)] leading-snug">{{ item.name }}</span>
              <span
                v-if="item.isDemoFixture"
                class="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] border border-[var(--crayon-ink)]"
              >
                标定样板
              </span>
            </div>
            <div class="mt-1 flex items-center gap-2 text-[11px] text-[var(--fg-muted)] tabular-nums">
              <span>{{ item.frameCount }} 帧</span>
              <span>·</span>
              <span>{{ item.frameWidth }}×{{ item.frameHeight }}</span>
              <span>·</span>
              <span>{{ item.mattingMode }}</span>
            </div>
          </button>
        </div>
      </aside>

      <!-- 右侧同屏对比舞台与播放控制 -->
      <section v-if="selectedAsset" class="flex flex-col gap-3 min-w-0">
        <!-- 工具栏：背景切换 + 对比模式 -->
        <div class="crayon-card p-3 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs font-bold text-[var(--fg-muted)] mr-1">背景：</span>
            <button
              v-for="bg in backdrops"
              :key="bg.id"
              type="button"
              class="crayon-press inline-flex items-center gap-1.5 px-2.5 min-h-[40px] rounded-[12px] text-xs font-semibold border-2 cursor-pointer"
              :class="
                backdrop === bg.id
                  ? 'bg-[var(--secondary-soft)] text-[var(--fg)] border-[var(--crayon-ink)] ring-2 ring-[var(--ring)]'
                  : 'bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)]'
              "
              @click="backdrop = bg.id"
            >
              <span
                class="w-3.5 h-3.5 rounded-full border border-[var(--crayon-ink)]"
                :style="{ backgroundColor: bg.swatch }"
                aria-hidden="true"
              />
              <span>{{ bg.label }}</span>
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs font-bold text-[var(--fg-muted)] mr-1">对比：</span>
            <button
              v-for="opt in [
                { id: 'side-by-side', label: '并排 A vs B' },
                { id: 'auto', label: '自动适配 (亮B/暗A)' },
                { id: 'white-outline', label: '单看 A 白边' },
                { id: 'raw-clean', label: '单看 B 纯透明' },
                { id: 'toggle', label: '原地切换校准' },
              ]"
              :key="opt.id"
              type="button"
              class="crayon-press px-2.5 min-h-[40px] rounded-[12px] text-xs font-semibold border-2 cursor-pointer"
              :class="
                compareMode === opt.id
                  ? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--crayon-ink)]'
                  : 'bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)]'
              "
              @click="compareMode = opt.id as CompareMode"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <!-- 预览舞台 -->
        <div
          class="relative rounded-[20px] border-[2.5px] border-[var(--crayon-ink)] overflow-hidden p-5 sm:p-7 min-h-[280px] flex flex-col items-center justify-center gap-5"
          :class="backdropClass(backdrop)"
        >
          <div
            v-if="compareMode === 'side-by-side'"
            class="w-full grid grid-cols-1 sm:grid-cols-2 gap-6 items-center justify-items-center"
          >
            <div class="flex flex-col items-center gap-3">
              <span class="px-3 py-1 rounded-full text-xs font-bold bg-black/55 text-white border border-white/25">
                版本 A · 微白边贴纸 ({{ formatBytes(selectedAsset.variants['white-outline'].bytes) }})
              </span>
              <div
                class="shrink-0"
                :style="spriteFrameStyle(selectedAsset, 'white-outline')"
                role="img"
                :aria-label="`${selectedAsset.name} 微白边贴纸版`"
              />
            </div>

            <div class="flex flex-col items-center gap-3">
              <span class="px-3 py-1 rounded-full text-xs font-bold bg-black/55 text-white border border-white/25">
                版本 B · 纯透明黑线 ({{ formatBytes(selectedAsset.variants['raw-clean'].bytes) }})
              </span>
              <div
                class="shrink-0"
                :style="spriteFrameStyle(selectedAsset, 'raw-clean')"
                role="img"
                :aria-label="`${selectedAsset.name} 纯透明无白边版`"
              />
            </div>
          </div>

          <div
            v-else-if="compareMode === 'toggle'"
            class="flex flex-col items-center gap-4"
          >
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-black/55 text-white border border-white/25">
              当前显示：{{ toggleVariant === 'white-outline' ? '版本 A · 微白边贴纸' : '版本 B · 纯透明黑线' }}
            </span>
            <div
              class="shrink-0"
              :style="spriteFrameStyle(selectedAsset, toggleVariant)"
              role="img"
              :aria-label="`${selectedAsset.name} 原地切换校准视图`"
            />
            <CrayonButton
              variant="accent"
              size="sm"
              @click="toggleVariant = toggleVariant === 'white-outline' ? 'raw-clean' : 'white-outline'"
            >
              <template #icon><ArrowLeftRight class="w-4 h-4" aria-hidden="true" /></template>
              一键切换 A / B（检验零抖动）
            </CrayonButton>
          </div>

          <div v-else-if="compareMode === 'auto'" class="flex flex-col items-center gap-3">
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-black/55 text-white border border-white/25">
              {{
                autoVariant === 'white-outline'
                  ? `自动适配：当前暗底 → 版本 A 微白边贴纸 (${formatBytes(selectedAsset.variants['white-outline'].bytes)})`
                  : `自动适配：当前亮底 → 版本 B 纯透明黑线 (${formatBytes(selectedAsset.variants['raw-clean'].bytes)})`
              }}
            </span>
            <div
              class="shrink-0"
              :style="spriteFrameStyle(selectedAsset, autoVariant)"
              role="img"
              :aria-label="`${selectedAsset.name} 自动适配版本视图`"
            />
          </div>

          <div v-else class="flex flex-col items-center gap-3">
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-black/55 text-white border border-white/25">
              {{
                compareMode === 'white-outline'
                  ? `版本 A · 微白边贴纸 (${formatBytes(selectedAsset.variants['white-outline'].bytes)})`
                  : `版本 B · 纯透明黑线 (${formatBytes(selectedAsset.variants['raw-clean'].bytes)})`
              }}
            </span>
            <div
              class="shrink-0"
              :style="spriteFrameStyle(selectedAsset, compareMode)"
              role="img"
              :aria-label="selectedAsset.name"
            />
          </div>
        </div>

        <!-- 拆帧播放器与缩放 -->
        <div class="crayon-card p-3 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <CrayonButton
              variant="sticker"
              size="sm"
              aria-label="上一帧"
              @click="stepFrame(-1)"
            >
              <template #icon><ChevronLeft class="w-4 h-4" aria-hidden="true" /></template>
              上一帧
            </CrayonButton>

            <CrayonButton
              variant="primary"
              size="sm"
              :aria-label="isPlaying ? '暂停播放' : '播放动画'"
              @click="isPlaying = !isPlaying"
            >
              <template #icon>
                <Pause v-if="isPlaying" class="w-4 h-4" aria-hidden="true" />
                <Play v-else class="w-4 h-4" aria-hidden="true" />
              </template>
              {{ isPlaying ? '暂停' : '播放' }}
            </CrayonButton>

            <CrayonButton
              variant="sticker"
              size="sm"
              aria-label="下一帧"
              @click="stepFrame(1)"
            >
              下一帧
              <template #trailing><ChevronRight class="w-4 h-4" aria-hidden="true" /></template>
            </CrayonButton>

            <span class="tabular-nums text-xs sm:text-sm font-bold text-[var(--fg)] px-2">
              帧 {{ currentFrame + 1 }} / {{ selectedAsset.frameCount }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-3 text-xs">
            <div class="flex items-center gap-1">
              <span class="text-[var(--fg-muted)] font-semibold">倍速：</span>
              <button
                v-for="s in ([0.5, 1, 2] as const)"
                :key="s"
                type="button"
                class="tabular-nums px-2 min-h-[36px] rounded-[10px] border-2 font-semibold cursor-pointer"
                :class="
                  speed === s
                    ? 'bg-[var(--secondary)] text-[var(--secondary-fg)] border-[var(--crayon-ink)]'
                    : 'bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)]'
                "
                @click="speed = s"
              >
                {{ s }}x
              </button>
            </div>

            <div class="flex items-center gap-1">
              <span class="text-[var(--fg-muted)] font-semibold">缩放：</span>
              <button
                v-for="z in ([1, 2, 3] as const)"
                :key="z"
                type="button"
                class="tabular-nums px-2 min-h-[36px] rounded-[10px] border-2 font-semibold cursor-pointer"
                :class="
                  zoom === z
                    ? 'bg-[var(--secondary)] text-[var(--secondary-fg)] border-[var(--crayon-ink)]'
                    : 'bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)]'
                "
                @click="zoom = z"
              >
                {{ z }}x
              </button>
            </div>
          </div>
        </div>

        <!-- 元信息卡片 -->
        <div class="crayon-card-soft px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span class="block text-[var(--fg-muted)]">抠图模式</span>
            <span class="font-bold text-[var(--fg)]">{{ selectedAsset.mattingMode }}</span>
          </div>
          <div>
            <span class="block text-[var(--fg-muted)]">白边半径 / 帧率</span>
            <span class="tabular-nums font-bold text-[var(--fg)]">
              {{ selectedAsset.outlinePx }}px / {{ selectedAsset.fps }} fps
            </span>
          </div>
          <div>
            <span class="block text-[var(--fg-muted)]">图集尺寸 (A = B)</span>
            <span class="tabular-nums font-bold text-[var(--fg)]">
              {{ selectedAsset.sheetWidth }}×{{ selectedAsset.sheetHeight }}
            </span>
          </div>
          <div>
            <span class="block text-[var(--fg-muted)]">锚点 / 风格归一化</span>
            <span class="tabular-nums font-bold text-[var(--fg)]">
              ({{ selectedAsset.anchor.x }}, {{ selectedAsset.anchor.y }}) / {{ selectedAsset.normalizedStyle ? '是' : '否' }}
            </span>
          </div>
          <p v-if="selectedAsset.description" class="col-span-2 sm:col-span-4 text-[var(--fg-muted)] leading-relaxed border-t border-dashed border-[var(--border-subtle)] pt-2">
            {{ selectedAsset.description }}
          </p>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.review-bg-beach {
  background: linear-gradient(180deg, #e7f4f1 0%, #fcf4e3 60%, #9cd3c5 60%, #7ec2b5 100%);
}

.review-bg-neon {
  background:
    radial-gradient(circle at 20% 25%, rgba(255, 86, 178, 0.25), transparent 45%),
    radial-gradient(circle at 80% 70%, rgba(72, 219, 251, 0.22), transparent 45%),
    linear-gradient(180deg, #1b1736 0%, #2a1d4f 62%, #132c3d 100%);
}

.review-bg-space {
  background:
    radial-gradient(circle at 18% 22%, rgba(255, 255, 255, 0.7) 0 1px, transparent 2px),
    radial-gradient(circle at 72% 18%, rgba(255, 255, 255, 0.65) 0 1.2px, transparent 2px),
    radial-gradient(circle at 46% 64%, rgba(255, 255, 255, 0.55) 0 1px, transparent 2px),
    radial-gradient(circle at 85% 58%, rgba(255, 255, 255, 0.65) 0 1.4px, transparent 2.5px),
    linear-gradient(180deg, #0b1020 0%, #16223d 65%, #11182c 100%);
}

.review-bg-checker {
  background-color: #f1f5f9;
  background-image:
    linear-gradient(45deg, #cbd5e1 25%, transparent 25%),
    linear-gradient(-45deg, #cbd5e1 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #cbd5e1 75%),
    linear-gradient(-45deg, transparent 75%, #cbd5e1 75%);
  background-size: 24px 24px;
  background-position: 0 0, 0 12px, 12px -12px, -12px 0;
}
</style>
