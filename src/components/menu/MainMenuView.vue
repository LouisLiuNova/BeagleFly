<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Info, Lock, Play, Store, Trophy } from 'lucide-vue-next'
import CrayonButton from '@/components/ui/CrayonButton.vue'
import CrayonDialog from '@/components/ui/CrayonDialog.vue'
import AboutDialog from '@/components/menu/AboutDialog.vue'
import { useThemeStore } from '@/stores/useThemeStore'
import { resolveSpriteVariantForBackdrop } from '@/utils/spriteVariant'

interface HeroSpriteMeta {
  id: string
  name: string
  category: string
  isDemoFixture?: boolean
  frameCount: number
  fps: number
  frameWidth: number
  frameHeight: number
  cols: number
  sheetWidth: number
  sheetHeight: number
  variants: {
    'white-outline'?: { path: string }
    'raw-clean'?: { path: string }
  }
}

const selectedMode = ref<'campaign' | 'endless'>('campaign')
const aboutOpen = ref(false)
const previewDialogOpen = ref(false)
const previewTitle = ref('')
const previewDescription = ref('')
const previewMilestone = ref('')
const previewNotes = ref<string[]>([])

const { resolvedTheme } = useThemeStore()
const activeSpriteVariant = computed(() => resolveSpriteVariantForBackdrop(resolvedTheme.value))

const heroSprite = ref<HeroSpriteMeta | null>(null)
const heroFrame = ref(0)
let heroTimerId: number | null = null

function clearHeroTimer() {
  if (heroTimerId !== null) {
    window.clearInterval(heroTimerId)
    heroTimerId = null
  }
}

function getHeroSpriteStyle(scale: number) {
  const sprite = heroSprite.value
  if (!sprite) return {}
  const preferred = activeSpriteVariant.value
  const fallback = preferred === 'white-outline' ? 'raw-clean' : 'white-outline'
  const path = sprite.variants[preferred]?.path ?? sprite.variants[fallback]?.path
  if (!path) return {}
  const safeFrame = Math.min(heroFrame.value, Math.max(0, sprite.frameCount - 1))
  const col = safeFrame % sprite.cols
  const row = Math.floor(safeFrame / sprite.cols)
  return {
    width: `${Math.round(sprite.frameWidth * scale)}px`,
    height: `${Math.round(sprite.frameHeight * scale)}px`,
    backgroundImage: `url("${path}")`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${Math.round(sprite.sheetWidth * scale)}px ${Math.round(sprite.sheetHeight * scale)}px`,
    backgroundPosition: `${-Math.round(col * sprite.frameWidth * scale)}px ${-Math.round(row * sprite.frameHeight * scale)}px`,
  }
}

async function loadHeroSprite() {
  try {
    const resp = await fetch('/sprites/official/manifest.json', { cache: 'no-cache' })
    if (!resp.ok) return
    const data = (await resp.json()) as {
      containsDemoFixtures?: boolean
      assets?: HeroSpriteMeta[]
    }
    const list = data.assets ?? []
    const picked =
      list.find((a) => a.id === 'duodong-swim' && !a.isDemoFixture) ??
      list.find((a) => a.category === 'character' && !a.isDemoFixture) ??
      null
    if (!picked) return
    heroSprite.value = picked
    heroFrame.value = 0

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!reducedMotion && picked.frameCount > 1 && picked.fps > 0) {
      clearHeroTimer()
      const intervalMs = Math.max(70, Math.round(1000 / picked.fps))
      heroTimerId = window.setInterval(() => {
        const active = heroSprite.value
        if (!active) return
        heroFrame.value = (heroFrame.value + 1) % active.frameCount
      }, intervalMs)
    }
  } catch {
    // 离线或清单未就绪时静默保留占位文案
  }
}

onMounted(() => {
  void loadHeroSprite()
})

onBeforeUnmount(() => {
  clearHeroTimer()
})

function showPreview(
  title: string,
  milestone: string,
  description: string,
  notes: string[],
) {
  previewTitle.value = title
  previewMilestone.value = milestone
  previewDescription.value = description
  previewNotes.value = notes
  previewDialogOpen.value = true
}

function handleStart() {
  showPreview(
    '闯关远征模式 · 10,000m',
    'M1 开放可玩垂直切片',
    '当前为 M0 局外视觉与交互原型，固定步长水空双态物理引擎与动态镜头将于 M1 正式接入。',
    [
      '单指按压：深潜蓄力 → 松手破水高飞 → 空中大耳缓降滑翔',
      '借势连潜：高空落水 120ms 预输入窗口保留下坠动量继续扎深',
      '首通 10,000m 必得【比格大魔王皇冠】并解锁高随机无尽模式',
    ],
  )
}

function handleEndlessLocked() {
  showPreview(
    '高随机无尽模式（已锁定）',
    'M2-4 随首通皇冠解锁',
    '需在闯关远征模式首次抵达 10,000m 终点台，获得【比格大魔王皇冠】后正式开启。',
    [
      '0–6,000m 仅洗牌 15 个常规比格主题世界',
      '突破 6,000m+ 并入 E16–E20 跨界彩蛋世界，骨头币收益 +25%',
      '全程防连重洗牌器保障节奏新鲜感',
    ],
  )
}

function handleShopPreview() {
  showPreview(
    '厘普改装黑店',
    'M2-4 正式营业',
    '黑脸暹罗猫店长厘普正在清点货架。正式营业后可消耗骨头币进行四维持久升级，并听它用“平静的疯感”随机吐槽。',
    [
      '深潜与肺活量（Lv.1–6）：憋气时长与破水弹射转化率提升',
      '大耳朵空气动力（Lv.1–6）：延长空中滑翔耐力槽',
      '体魄与疯狗冲刺（Lv.1–5）：生命上限 2→4 心 + 开局冲刺',
      '家族伙伴羁绊（Lv.1–5）：合体时长 8s→13s + 结算倍率',
    ],
  )
}

function handleMuseumPreview() {
  showPreview(
    '荣誉藏品柜',
    'M2-4 骨架上线 / M3-4 全量图鉴',
    '收录四荤一素家族代表名物与实采全部比格多栋官方原图物件，每件配专属“平静的疯感”鉴定词。',
    [
      '首通必得大奖：【比格大魔王皇冠】（支持直接穿戴出战）',
      '复刷 10,000m 渐进解锁且不重复掉落',
      '头饰与挂件类藏品同步渲染至角色头顶与战绩表情包海报',
    ],
  )
}
</script>

<template>
  <div class="relative flex-1 flex flex-col justify-between min-h-0 overflow-hidden">
    <!-- 水天一体手账场景背景（严格响应 prefers-reduced-motion） -->
    <div
      class="pointer-events-none absolute inset-0 z-0"
      aria-hidden="true"
      style="background: linear-gradient(180deg, var(--stage-sky-top) 0%, var(--stage-sky-bottom) 72%, var(--stage-wave-front) 100%);"
    >
      <!-- 右上手绘暖阳与轻抖纸云（等比缩放不拉伸，crispEdges 轻二值锯齿笔触） -->
      <svg
        class="w-full h-full"
        viewBox="0 0 1280 720"
        preserveAspectRatio="xMidYMin slice"
        fill="none"
        shape-rendering="crispEdges"
      >
        <!-- 手绘微不规则暖阳（双笔轻描） -->
        <path
          d="M1070 90 C1106 86, 1132 114, 1128 148 C1126 184, 1096 206, 1064 202 C1032 200, 1010 172, 1016 138 C1020 108, 1042 94, 1070 90 Z"
          fill="var(--accent)"
          fill-opacity="0.38"
        />
        <path
          d="M1068 88 C1104 84, 1134 112, 1130 150 C1126 184, 1096 204, 1060 200"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.24"
          stroke-width="3"
          stroke-dasharray="18 6 28 4"
        />
        <!-- 手绘轻抖纸云 -->
        <path
          d="M142 158 L342 160 C364 158, 366 132, 338 130 C340 106, 308 94, 288 106 C268 78, 224 80, 210 108 C184 94, 150 106, 150 128 C122 132, 120 156, 142 158 Z"
          fill="var(--surface)"
          fill-opacity="0.78"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.22"
          stroke-width="3"
          stroke-dasharray="32 4 20 4"
        />
        <path
          d="M832 214 L978 212 C994 210, 992 192, 972 190 C968 172, 944 168, 932 182 C916 162, 884 164, 874 182 C854 176, 832 186, 834 198 C818 200, 816 212, 832 214 Z"
          fill="var(--surface)"
          fill-opacity="0.62"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.18"
          stroke-width="2.5"
        />
      </svg>

      <!-- 后层手绘缓浪 -->
      <svg
        class="anim-wave-drift-slow absolute bottom-0 left-[-6%] w-[114%] h-[39%]"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        fill="none"
        shape-rendering="crispEdges"
      >
        <path
          d="M0 48 C84 26, 148 18, 236 34 C324 50, 400 62, 500 38 C596 16, 684 22, 776 42 C864 60, 956 34, 1052 26 C1152 18, 1232 52, 1332 42 C1380 36, 1412 32, 1440 38 L1440 240 L0 240 Z"
          fill="var(--stage-wave-back)"
        />
        <path
          d="M0 48 C84 26, 148 18, 236 34 C324 50, 400 62, 500 38 C596 16, 684 22, 776 42 C864 60, 956 34, 1052 26 C1152 18, 1232 52, 1332 42 C1380 36, 1412 32, 1440 38"
          fill="none"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.16"
          stroke-width="3"
          stroke-dasharray="32 8 20 6"
        />
      </svg>

      <!-- 前层手绘微抖蜡笔波浪线 + 手点水花短撇 + 干刷涟漪 -->
      <svg
        class="anim-wave-drift absolute bottom-0 left-[-6%] w-[114%] h-[34%]"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        fill="none"
        shape-rendering="crispEdges"
      >
        <path
          d="M0 36 C90 58, 184 68, 292 42 C384 20, 464 16, 556 40 C652 66, 744 56, 844 32 C948 8, 1028 44, 1132 42 C1232 40, 1324 12, 1440 36 L1440 240 L0 240 Z"
          fill="var(--stage-wave-front)"
        />
        <path
          d="M0 36 C90 58, 184 68, 292 42 C384 20, 464 16, 556 40 C652 66, 744 56, 844 32 C948 8, 1028 44, 1132 42 C1232 40, 1324 12, 1440 36"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.48"
          stroke-width="4.5"
          stroke-linecap="round"
          stroke-dasharray="48 3 26 2 60 3.5"
        />
        <!-- 随性手点浪花短撇 -->
        <path
          d="M428 16 l8 -9 M450 18 l4 -7 M914 14 l10 -8 M942 20 l6 -6 M1278 15 l7 -7"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.38"
          stroke-width="3"
          stroke-linecap="round"
        />
        <!-- 柔和干刷水面涟漪 -->
        <path
          d="M136 86 Q184 78, 228 88 M592 98 Q652 90, 708 100 M1088 84 Q1148 76, 1196 88 M784 148 Q836 140, 888 150 M332 162 Q382 154, 426 164"
          fill="none"
          stroke="var(--surface)"
          stroke-opacity="0.52"
          stroke-width="3.2"
          stroke-linecap="round"
          stroke-dasharray="18 6 12 4"
        />
      </svg>
    </div>

    <!-- 中心第一、二级视觉焦点：标题 + 唯一主行动按钮 + 轻量模式切换胶囊 -->
    <div
      class="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-5 pt-20 pb-4 md:pt-14 md:pb-12"
    >
      <h1
        class="font-display text-5xl sm:text-6xl lg:text-[4.5rem] leading-[1.05] text-[var(--fg)] tracking-wider"
        style="text-shadow: 0 4px 0 var(--surface), 0 7px 0 color-mix(in srgb, var(--crayon-ink) 12%, transparent);"
      >
        多栋快飞！
      </h1>

      <p class="mt-2.5 text-sm sm:text-base font-medium text-[var(--fg-muted)] tracking-wide">
        深潜蓄力 · 破水高飞 · 大耳滑翔
      </p>

      <!-- 全屏唯一高饱和主行动按钮 -->
      <button
        type="button"
        class="crayon-press crayon-hover-lift crayon-cta-sketch mt-6 sm:mt-7 inline-flex items-center justify-center gap-3 min-h-[58px] px-10 sm:px-12 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-fg)] text-lg sm:text-xl font-bold cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ring)]"
        @click="handleStart"
      >
        <Play class="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
        <span>开始起飞</span>
      </button>

      <!-- 第二级：紧随主按钮的轻量模式切换胶囊 -->
      <div
        role="group"
        aria-label="游戏模式"
        class="crayon-chip-sketch mt-3.5 inline-flex items-center gap-1 p-1 bg-[var(--surface)]/90"
      >
        <button
          type="button"
          :aria-pressed="selectedMode === 'campaign'"
          class="crayon-press inline-flex items-center justify-center min-h-[36px] px-4 rounded-full text-xs sm:text-sm font-bold tabular-nums cursor-pointer"
          :class="
            selectedMode === 'campaign'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
              : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
          "
          @click="selectedMode = 'campaign'"
        >
          闯关 10,000m
        </button>

        <button
          type="button"
          class="crayon-press inline-flex items-center justify-center gap-1 min-h-[36px] px-3.5 rounded-full text-xs sm:text-sm font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
          aria-label="高随机无尽模式（已锁定，点击查看解锁条件）"
          @click="handleEndlessLocked"
        >
          <Lock class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>无尽</span>
        </button>
      </div>

      <!-- 移动端窄屏：主角浪面贴纸位流式置于模式胶囊下方，避免与按钮重叠 -->
      <div class="mt-5 flex flex-col items-center md:hidden pointer-events-none">
        <div
          v-if="heroSprite"
          class="anim-gentle-bob shrink-0"
          :style="getHeroSpriteStyle(0.56)"
          role="img"
          :aria-label="heroSprite.name"
        />
        <div
          v-else
          class="anim-gentle-bob px-5 py-2.5 rounded-full border-2 border-dashed border-[var(--crayon-ink)]/65 bg-[var(--surface)]/62 text-center"
        >
          <span class="block text-xs font-bold text-[var(--fg)]">多栋贴纸位</span>
          <span class="block text-[11px] text-[var(--fg-muted)]">M0-5 接入官方精灵</span>
        </div>
        <div class="mt-1 w-20 h-2 rounded-full bg-[var(--crayon-ink)]/15" aria-hidden="true" />
      </div>
    </div>

    <!-- 桌面端：左侧 23% 浪面主角贴纸锚点（无外框卡片，直接漂浮于水面之上） -->
    <div
      class="hidden md:flex flex-col items-center pointer-events-none absolute z-10 left-[8.5%] lg:left-[11.5%] bottom-[19.5%]"
      aria-hidden="true"
    >
      <div
        v-if="heroSprite"
        class="anim-gentle-bob shrink-0"
        :style="getHeroSpriteStyle(0.84)"
      />
      <div
        v-else
        class="anim-gentle-bob px-5 py-3.5 rounded-full border-2 border-dashed border-[var(--crayon-ink)]/65 bg-[var(--surface)]/58 text-center"
      >
        <span class="block font-display text-sm text-[var(--fg)] leading-tight">
          多栋贴纸位
        </span>
        <span class="mt-0.5 block text-[11px] font-medium text-[var(--fg-muted)]">
          M0-5 接入
        </span>
      </div>
      <div class="mt-1 w-28 h-2.5 rounded-full bg-[var(--crayon-ink)]/18" />
    </div>

    <!-- 底部边角停靠栏：左下极简纪录与「关于」入口，右下紧凑双图标贴纸按钮 -->
    <footer
      class="relative z-20 flex items-end justify-between gap-3 px-4 pb-3.5 pt-2 sm:px-5 sm:pb-4 shrink-0"
    >
      <!-- 左下：极简进度胶囊 + 关于与版权声明弹窗入口 -->
      <div class="flex flex-col items-start gap-1.5 min-w-0">
        <div
          class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tabular-nums bg-[var(--surface)]/80 border-[1.5px] border-[var(--border)] text-[var(--fg)]"
        >
          <span>最佳 0 m</span>
          <span class="opacity-50">·</span>
          <span>世界 0/20</span>
        </div>

        <button
          type="button"
          class="crayon-press inline-flex items-center gap-1.5 min-h-[44px] px-2.5 -ml-2.5 rounded-full text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface)]/45 cursor-pointer"
          @click="aboutOpen = true"
        >
          <Info class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>关于 · 非商用同人</span>
        </button>
      </div>

      <!-- 右下：紧凑低权重系统贴纸入口（面积显著小于主 CTA） -->
      <div class="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          aria-label="厘普改装黑店"
          class="crayon-press crayon-hover-lift crayon-tile-sketch flex flex-col items-center justify-center w-16 h-16 bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
          @click="handleShopPreview"
        >
          <Store class="w-5 h-5 text-[var(--secondary)] mb-0.5" aria-hidden="true" />
          <span class="text-xs font-bold leading-none">黑店</span>
        </button>

        <button
          type="button"
          aria-label="荣誉藏品柜"
          class="crayon-press crayon-hover-lift crayon-tile-sketch flex flex-col items-center justify-center w-16 h-16 bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
          @click="handleMuseumPreview"
        >
          <Trophy class="w-5 h-5 text-[var(--primary)] mb-0.5" aria-hidden="true" />
          <span class="text-xs font-bold leading-none">藏品</span>
        </button>
      </div>
    </footer>

    <!-- 关于与非商用版权声明弹窗 -->
    <AboutDialog v-model:open="aboutOpen" />

    <!-- M0 入口预览说明弹窗 -->
    <CrayonDialog
      v-model:open="previewDialogOpen"
      :title="previewTitle"
      :description="previewMilestone"
      size="sm"
    >
      <p class="text-sm leading-relaxed text-[var(--fg)]">
        {{ previewDescription }}
      </p>
      <ul class="mt-3 space-y-2">
        <li
          v-for="(item, idx) in previewNotes"
          :key="idx"
          class="crayon-card-soft px-3.5 py-2 text-xs sm:text-sm text-[var(--fg-muted)]"
        >
          {{ item }}
        </li>
      </ul>
      <template #footer>
        <CrayonButton variant="primary" size="sm" @click="previewDialogOpen = false">
          知道了
        </CrayonButton>
      </template>
    </CrayonDialog>
  </div>
</template>
