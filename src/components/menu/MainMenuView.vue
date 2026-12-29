<script setup lang="ts">
import { ref } from 'vue'
import { Info, Lock, Play, Store, Trophy } from 'lucide-vue-next'
import CrayonButton from '@/components/ui/CrayonButton.vue'
import CrayonDialog from '@/components/ui/CrayonDialog.vue'
import AboutDialog from '@/components/menu/AboutDialog.vue'

const selectedMode = ref<'campaign' | 'endless'>('campaign')
const aboutOpen = ref(false)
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
      <!-- 右上柔和暖阳与云朵（保持等比不拉伸变形） -->
      <svg
        class="w-full h-full"
        viewBox="0 0 1280 720"
        preserveAspectRatio="xMidYMin slice"
        fill="none"
      >
        <circle cx="1068" cy="148" r="56" fill="var(--accent)" fill-opacity="0.34" />
        <path
          d="M150 156 C132 156 126 132 146 126 C152 104 182 98 196 114 C212 94 256 92 270 114 C290 104 316 120 310 138 C330 138 332 158 310 158 L150 158 Z"
          fill="var(--surface)"
          fill-opacity="0.72"
        />
        <path
          d="M846 210 C834 210 830 194 844 190 C848 176 868 172 878 184 C888 170 918 168 928 184 C944 178 960 188 956 200 C970 200 972 212 956 212 L846 212 Z"
          fill="var(--surface)"
          fill-opacity="0.52"
        />
      </svg>

      <!-- 后层缓浪 -->
      <svg
        class="anim-wave-drift-slow absolute bottom-0 left-[-6%] w-[114%] h-[39%]"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 44 Q120 14 240 42 T480 40 T720 46 T960 36 T1200 42 T1440 38 L1440 240 L0 240 Z"
          fill="var(--stage-wave-back)"
        />
      </svg>

      <!-- 前层手绘蜡笔波浪线 -->
      <svg
        class="anim-wave-drift absolute bottom-0 left-[-6%] w-[114%] h-[34%]"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 36 Q120 62 240 34 T480 38 T720 30 T960 42 T1200 34 T1440 38 L1440 240 L0 240 Z"
          fill="var(--stage-wave-front)"
        />
        <path
          d="M0 36 Q120 62 240 34 T480 38 T720 30 T960 42 T1200 34 T1440 38"
          stroke="var(--crayon-ink)"
          stroke-opacity="0.32"
          stroke-width="4"
          stroke-linecap="round"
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
        class="crayon-press crayon-hover-lift mt-6 sm:mt-7 inline-flex items-center justify-center gap-3 min-h-[58px] px-10 sm:px-12 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-fg)] text-lg sm:text-xl font-bold border-[3px] border-[var(--crayon-ink)] shadow-[0_5px_0_0_var(--crayon-shadow)] cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ring)]"
        @click="handleStart"
      >
        <Play class="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
        <span>开始起飞</span>
      </button>

      <!-- 第二级：紧随主按钮的轻量模式切换胶囊 -->
      <div
        role="group"
        aria-label="游戏模式"
        class="mt-3.5 inline-flex items-center gap-1 p-1 rounded-full bg-[var(--surface)]/88 border-2 border-[var(--crayon-ink)] shadow-[0_2px_0_0_var(--crayon-shadow)]"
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
      <div class="mt-7 flex flex-col items-center md:hidden pointer-events-none">
        <div
          class="anim-gentle-bob px-5 py-2.5 rounded-full border-2 border-dashed border-[var(--crayon-ink)]/65 bg-[var(--surface)]/62 text-center"
        >
          <span class="block text-xs font-bold text-[var(--fg)]">多栋贴纸位</span>
          <span class="block text-[11px] text-[var(--fg-muted)]">M0-5 接入官方精灵</span>
        </div>
        <div class="mt-1.5 w-20 h-2 rounded-full bg-[var(--crayon-ink)]/15" aria-hidden="true" />
      </div>
    </div>

    <!-- 桌面端：左侧 23% 浪面主角贴纸锚点（无外框卡片，直接漂浮于水面之上） -->
    <div
      class="hidden md:flex flex-col items-center pointer-events-none absolute z-10 left-[9%] lg:left-[12%] bottom-[21%]"
      aria-hidden="true"
    >
      <div
        class="anim-gentle-bob px-5 py-3.5 rounded-full border-2 border-dashed border-[var(--crayon-ink)]/65 bg-[var(--surface)]/58 text-center"
      >
        <span class="block font-display text-sm text-[var(--fg)] leading-tight">
          多栋贴纸位
        </span>
        <span class="mt-0.5 block text-[11px] font-medium text-[var(--fg-muted)]">
          M0-5 接入
        </span>
      </div>
      <div class="mt-2 w-24 h-2.5 rounded-full bg-[var(--crayon-ink)]/16" />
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
          class="crayon-press crayon-hover-lift flex flex-col items-center justify-center w-16 h-16 rounded-[18px] bg-[var(--surface)] text-[var(--fg)] border-2 border-[var(--crayon-ink)] shadow-[0_3px_0_0_var(--crayon-shadow)] hover:bg-[var(--surface-hover)] cursor-pointer"
          @click="handleShopPreview"
        >
          <Store class="w-5 h-5 text-[var(--secondary)] mb-0.5" aria-hidden="true" />
          <span class="text-xs font-bold leading-none">黑店</span>
        </button>

        <button
          type="button"
          aria-label="荣誉藏品柜"
          class="crayon-press crayon-hover-lift flex flex-col items-center justify-center w-16 h-16 rounded-[18px] bg-[var(--surface)] text-[var(--fg)] border-2 border-[var(--crayon-ink)] shadow-[0_3px_0_0_var(--crayon-shadow)] hover:bg-[var(--surface-hover)] cursor-pointer"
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
