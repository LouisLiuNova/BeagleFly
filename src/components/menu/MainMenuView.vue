<script setup lang="ts">
import { ref } from 'vue'
import {
  Compass,
  ImagePlus,
  Infinity as InfinityIcon,
  Lock,
  Play,
  Settings,
  Store,
  Trophy,
  Waves,
} from 'lucide-vue-next'
import CrayonButton from '@/components/ui/CrayonButton.vue'
import CrayonDialog from '@/components/ui/CrayonDialog.vue'

const emit = defineEmits<{
  openSettings: []
  navigateReview: []
}>()

const previewDialogOpen = ref(false)
const previewTitle = ref('')
const previewDescription = ref('')
const previewMilestone = ref('')
const previewNotes = ref<string[]>([])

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

function handleStartCampaign() {
  showPreview(
    '闯关远征模式 · 10,000m',
    'M1 开放可玩垂直切片',
    '当前为 M0-3 局外视觉与交互原型，固定步长水空双态物理引擎与动态镜头将于 M1 正式接入。',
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

const isDev = import.meta.env.DEV
</script>

<template>
  <div class="relative flex-1 flex flex-col justify-between min-h-0 overflow-hidden">
    <!-- 背景手账晴空与双层蜡笔波浪装饰层（严格响应 prefers-reduced-motion） -->
    <div
      class="pointer-events-none absolute inset-0 z-0"
      aria-hidden="true"
      style="background: linear-gradient(180deg, var(--stage-sky-top) 0%, var(--stage-sky-bottom) 62%, var(--stage-wave-back) 62%, var(--stage-wave-front) 100%);"
    >
      <!-- 柔和纸云 -->
      <svg
        class="absolute top-[10%] left-[8%] w-40 h-20 opacity-75"
        viewBox="0 0 180 80"
        fill="none"
      >
        <path
          d="M22 60 C10 60 6 42 20 38 C24 22 48 18 58 30 C68 14 102 12 114 30 C130 22 152 34 148 48 C164 48 166 64 148 64 L22 64 Z"
          fill="var(--surface)"
          stroke="var(--border-subtle)"
          stroke-width="3"
        />
      </svg>

      <!-- 后层波浪分界 -->
      <svg
        class="anim-wave-drift-slow absolute bottom-[18%] left-[-6%] w-[114%] h-24"
        viewBox="0 0 1440 100"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 48 Q120 12 240 46 T480 44 T720 48 T960 40 T1200 46 T1440 42 L1440 100 L0 100 Z"
          fill="var(--stage-wave-back)"
        />
      </svg>

      <!-- 前层手绘波浪线 -->
      <svg
        class="anim-wave-drift absolute bottom-[12%] left-[-6%] w-[114%] h-24"
        viewBox="0 0 1440 100"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 44 Q120 76 240 42 T480 44 T720 40 T960 48 T1200 42 T1440 44 L1440 100 L0 100 Z"
          fill="var(--stage-wave-front)"
        />
        <path
          d="M0 44 Q120 76 240 42 T480 44 T720 40 T960 48 T1200 42 T1440 44"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.32"
          stroke-width="4"
          stroke-linecap="round"
        />
      </svg>
    </div>

    <!-- 主内容网格：左侧角色贴纸预留位（23% 视觉锚点），右侧标题与操作 -->
    <div
      class="relative z-10 flex-1 grid grid-cols-1 md:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] gap-5 lg:gap-8 items-center px-5 sm:px-8 lg:px-12 py-3 sm:py-5"
    >
      <!-- 左侧官方角色贴纸展示位（M0-5 接入真实官方多栋精灵图，严禁伪造角色插画） -->
      <div class="flex flex-col items-center justify-center order-2 md:order-1">
        <div
          class="anim-gentle-bob crayon-card relative w-full max-w-[290px] aspect-[5/4] p-5 flex flex-col items-center justify-center text-center border-dashed"
        >
          <span
            class="absolute -top-3 left-4 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--accent)] text-[var(--accent-fg)] border-2 border-[var(--crayon-ink)]"
          >
            角色锚点 23%
          </span>

          <div
            class="w-16 h-16 rounded-2xl bg-[var(--primary-soft)] border-2 border-[var(--border)] flex items-center justify-center mb-3"
          >
            <ImagePlus class="w-8 h-8 text-[var(--primary)]" aria-hidden="true" />
          </div>

          <p class="font-display text-lg text-[var(--fg)]">
            官方贴纸展示位
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-[var(--fg-muted)]">
            待 M0-5 接入《暹罗厘普》官方原图拆帧精灵（绝不伪造角色插画）
          </p>

          <button
            v-if="isDev"
            type="button"
            class="mt-3 text-xs font-semibold text-[var(--secondary)] underline underline-offset-4 hover:opacity-80 cursor-pointer min-h-[32px]"
            @click="emit('navigateReview')"
          >
            前往 /asset-review 审阅双版本抠图
          </button>
        </div>
      </div>

      <!-- 右侧标题、进度摘要与入口按钮 -->
      <div class="flex flex-col items-center md:items-start text-center md:text-left order-1 md:order-2">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface)] border-2 border-[var(--crayon-ink)] text-xs font-bold text-[var(--fg)] mb-3">
          <Waves class="w-3.5 h-3.5 text-[var(--secondary)]" aria-hidden="true" />
          <span>单指按压 · 深潜蓄力 · 大耳滑翔</span>
        </div>

        <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl leading-none text-[var(--fg)] tracking-wide">
          多栋快飞！
        </h1>
        <p class="mt-2.5 text-sm sm:text-base text-[var(--fg-muted)] max-w-[44ch] leading-relaxed">
          潜入下层蓄满浮力，破水冲上云端扇动大垂耳，借势连潜冲向 10,000 米终点台。
        </p>

        <!-- 单局进度摘要胶囊（全量 tabular-nums） -->
        <div class="mt-4 flex flex-wrap justify-center md:justify-start gap-2.5">
          <div class="crayon-pill bg-[var(--surface)] px-3.5 py-1.5 flex items-center gap-2 text-xs sm:text-sm">
            <Compass class="w-4 h-4 text-[var(--primary)] shrink-0" aria-hidden="true" />
            <span class="text-[var(--fg-muted)]">远征</span>
            <span class="tabular-nums font-bold text-[var(--fg)]">0 / 10,000 m</span>
          </div>
          <div class="crayon-pill bg-[var(--surface)] px-3.5 py-1.5 flex items-center gap-2 text-xs sm:text-sm">
            <Trophy class="w-4 h-4 text-[var(--warning)] shrink-0" aria-hidden="true" />
            <span class="text-[var(--fg-muted)]">世界</span>
            <span class="tabular-nums font-bold text-[var(--fg)]">0 / 20</span>
          </div>
        </div>

        <!-- 主操作与次级入口 -->
        <div class="mt-5 w-full max-w-[540px] space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-[1.15fr_0.95fr] gap-3">
            <CrayonButton variant="primary" size="lg" block class="!px-4" @click="handleStartCampaign">
              <template #icon><Play class="w-5 h-5 fill-current shrink-0" aria-hidden="true" /></template>
              闯关远征 · 10,000m
            </CrayonButton>

            <button
              type="button"
              class="crayon-press flex items-center justify-center gap-2 min-h-[54px] px-4 rounded-[20px] border-[2.5px] border-dashed border-[var(--border)] bg-[var(--surface-muted)]/92 text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] cursor-pointer text-left"
              @click="handleEndlessLocked"
            >
              <Lock class="w-4 h-4 shrink-0" aria-hidden="true" />
              <span class="flex flex-col leading-tight min-w-0">
                <span class="inline-flex items-center gap-1 text-sm font-bold text-[var(--fg)]">
                  <InfinityIcon class="w-4 h-4 shrink-0" aria-hidden="true" />
                  高随机无尽模式
                </span>
                <span class="text-[11px] text-[var(--fg-muted)] truncate">
                  首通 10,000m 解锁
                </span>
              </span>
            </button>
          </div>

          <div class="grid grid-cols-3 gap-2.5">
            <CrayonButton variant="sticker" size="sm" block @click="handleShopPreview">
              <template #icon><Store class="w-4 h-4 shrink-0" aria-hidden="true" /></template>
              厘普黑店
            </CrayonButton>

            <CrayonButton variant="sticker" size="sm" block @click="handleMuseumPreview">
              <template #icon><Trophy class="w-4 h-4 shrink-0" aria-hidden="true" /></template>
              藏品柜
            </CrayonButton>

            <CrayonButton variant="sticker" size="sm" block @click="emit('openSettings')">
              <template #icon><Settings class="w-4 h-4 shrink-0" aria-hidden="true" /></template>
              设置
            </CrayonButton>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部常驻非商用同人版权声明栏 -->
    <footer
      class="relative z-10 px-4 py-2.5 bg-[var(--surface)]/92 border-t-2 border-[var(--crayon-ink)] text-center text-[11px] sm:text-xs text-[var(--fg-muted)] leading-snug shrink-0"
    >
      非商业开源同人作品 · 原创源代码采用 MIT 协议 · 《暹罗厘普》（LIPU FRIENDS）角色形象及官方原图版权归原版权方所有，仅限非商用交流，严禁商用。
    </footer>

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
