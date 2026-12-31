<script setup lang="ts">
import { reactive, ref } from 'vue'
import { Copy, RotateCcw, SlidersHorizontal, X } from 'lucide-vue-next'
import { DEMO_WORLDS } from '@/data/worlds'
import { DEFAULT_PHYSICS_PARAMS } from '@/engine/constants'
import type { BeagleFlyEngine } from '@/engine/gameEngine'
import type { GamePhase, MechanicType, PartnerType, PhysicsParams } from '@/engine/types'

const props = defineProps<{
  engine: BeagleFlyEngine | null
  currentWorldId: string
  devGodMode: boolean
  phase?: GamePhase
}>()

const open = ref(false)
const copied = ref(false)
const customMeters = ref(2000)
const autoPauseOnOpen = ref(true)
const pausedByPanel = ref(false)

const draft = reactive<PhysicsParams>({ ...DEFAULT_PHYSICS_PARAMS })

function syncFromEngine() {
  if (!props.engine) return
  Object.assign(draft, props.engine.getParams())
}

function closePanel() {
  open.value = false
  if (pausedByPanel.value && props.phase === 'paused') {
    props.engine?.resume()
  }
  pausedByPanel.value = false
}

function toggleOpen() {
  if (!open.value) {
    syncFromEngine()
    open.value = true
    if (autoPauseOnOpen.value && props.phase === 'playing') {
      props.engine?.pause()
      pausedByPanel.value = true
    }
  } else {
    closePanel()
  }
}

function applyParam<K extends keyof PhysicsParams>(key: K, value: number) {
  draft[key] = value
  props.engine?.applyPhysicsParams({ [key]: value })
}

function resetParams() {
  Object.assign(draft, DEFAULT_PHYSICS_PARAMS)
  props.engine?.applyPhysicsParams(DEFAULT_PHYSICS_PARAMS)
}

async function copyJsonSnapshot() {
  const json = JSON.stringify(draft, null, 2)
  try {
    await navigator.clipboard.writeText(json)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}

const MECHANICS: Array<{ id: MechanicType; label: string }> = [
  { id: 'bounce_pad', label: '弹射蹦床' },
  { id: 'speed_boost', label: '加速带' },
  { id: 'updraft_column', label: '上升气流' },
  { id: 'aerial_ring', label: '空中穿环' },
  { id: 'shockwave_ring', label: '声波清障' },
  { id: 'buoyancy_zone', label: '高浮力区' },
]

const PARTNERS: Array<{ id: PartnerType | null; label: string }> = [
  { id: 'xiaohe', label: '小河' },
  { id: 'zhangtianzhong', label: '张田中' },
  { id: 'xiuzhen', label: '秀珍' },
  { id: null, label: '解除' },
]
</script>

<template>
  <div class="pointer-events-auto absolute right-3 top-16 bottom-14 z-25 flex flex-col items-end justify-end gap-2">
    <button
      type="button"
      class="crayon-press shrink-0 inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-full border-[1.5px] border-dashed border-[var(--border)] bg-[var(--surface)]/92 text-xs font-bold text-[var(--secondary)] hover:bg-[var(--surface)] cursor-pointer shadow-sm"
      @click="toggleOpen"
    >
      <SlidersHorizontal class="w-3.5 h-3.5" aria-hidden="true" />
      <span>{{ open ? '收起 DEV' : 'DEV 调参' }}</span>
    </button>

    <aside
      v-if="open"
      class="crayon-card w-[300px] sm:w-[330px] max-h-full overflow-y-auto p-3.5 text-left text-xs text-[var(--fg)]"
      aria-label="DEV 物理调参与调试面板"
    >
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
        <span class="font-bold text-sm">DEV 调参与调试</span>
        <div class="flex items-center gap-1">
          <button
            type="button"
            class="px-2 py-1 rounded border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] cursor-pointer inline-flex items-center gap-1"
            @click="copyJsonSnapshot"
          >
            <Copy class="w-3 h-3" aria-hidden="true" />
            <span>{{ copied ? '已复制' : '导出JSON' }}</span>
          </button>
          <button
            type="button"
            class="p-1 rounded border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] cursor-pointer"
            title="恢复默认"
            @click="resetParams"
          >
            <RotateCcw class="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="p-1 rounded border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] cursor-pointer"
            title="关闭"
            @click="closePanel"
          >
            <X class="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <!-- 展开自动暂停开关 -->
      <div class="mt-2 flex items-center justify-between gap-2">
        <span class="text-[11px] text-[var(--fg-muted)]">展开时自动暂停</span>
        <button
          type="button"
          class="px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer"
          :class="
            autoPauseOnOpen
              ? 'bg-[var(--secondary)] text-[var(--secondary-fg)] border-[var(--crayon-ink)]'
              : 'bg-[var(--surface-muted)] border-[var(--border-subtle)]'
          "
          @click="autoPauseOnOpen = !autoPauseOnOpen"
        >
          {{ autoPauseOnOpen ? '开' : '关' }}
        </button>
      </div>

      <!-- 世界快速切换 -->
      <div class="mt-2.5">
        <div class="font-semibold text-[var(--fg-muted)] mb-1">切换示范世界</div>
        <div class="grid grid-cols-3 gap-1">
          <button
            v-for="w in DEMO_WORLDS"
            :key="w.id"
            type="button"
            class="px-2 py-1.5 rounded border text-[11px] font-bold cursor-pointer"
            :class="
              currentWorldId === w.id
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--crayon-ink)]'
                : 'bg-[var(--surface-muted)] border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
            "
            @click="engine?.switchWorld(w.id)"
          >
            {{ w.id }} {{ w.name.slice(0, 2) }}
          </button>
        </div>
      </div>

      <!-- 伙伴合体召唤 -->
      <div class="mt-2.5">
        <div class="font-semibold text-[var(--fg-muted)] mb-1">召唤伙伴合体</div>
        <div class="grid grid-cols-4 gap-1">
          <button
            v-for="p in PARTNERS"
            :key="String(p.id)"
            type="button"
            class="px-1.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] text-[11px] font-semibold cursor-pointer"
            @click="engine?.summonPartner(p.id)"
          >
            {{ p.label }}
          </button>
        </div>
      </div>

      <!-- 投放机关原语 -->
      <div class="mt-2.5">
        <div class="font-semibold text-[var(--fg-muted)] mb-1">前方投放 6 大机关</div>
        <div class="grid grid-cols-3 gap-1">
          <button
            v-for="m in MECHANICS"
            :key="m.id"
            type="button"
            class="px-1.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] text-[11px] font-medium cursor-pointer"
            @click="engine?.spawnMechanicAhead(m.id)"
          >
            {{ m.label }}
          </button>
        </div>
      </div>

      <!-- 快捷调试 -->
      <div class="mt-2.5 flex items-center gap-1.5">
        <button
          type="button"
          class="px-2.5 py-1 rounded border text-[11px] font-bold cursor-pointer"
          :class="
            devGodMode
              ? 'bg-[var(--secondary)] text-[var(--secondary-fg)] border-[var(--crayon-ink)]'
              : 'bg-[var(--surface-muted)] border-[var(--border-subtle)]'
          "
          @click="engine?.setDevGodMode(!devGodMode)"
        >
          无敌: {{ devGodMode ? '开' : '关' }}
        </button>
        <button
          type="button"
          class="px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[11px] font-semibold cursor-pointer"
          @click="engine?.refillHearts()"
        >
          回满心心
        </button>
        <input
          v-model.number="customMeters"
          type="number"
          min="0"
          step="500"
          class="w-16 px-1.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--surface)] text-[11px] tabular-nums"
        />
        <button
          type="button"
          class="px-2 py-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[11px] font-semibold cursor-pointer"
          @click="engine?.setDistanceMeters(customMeters)"
        >
          跳米
        </button>
      </div>

      <!-- 核心物理参数滑块 -->
      <div class="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-2.5 tabular-nums">
        <label class="block">
          <div class="flex justify-between"><span>基础速度 baseSpeedX</span><span>{{ draft.baseSpeedX }}</span></div>
          <input
            type="range"
            min="280"
            max="720"
            step="10"
            :value="draft.baseSpeedX"
            class="w-full accent-[var(--primary)]"
            @input="applyParam('baseSpeedX', Number(($event.target as HTMLInputElement).value))"
          />
        </label>

        <label class="block">
          <div class="flex justify-between"><span>空中重力 gravityAir</span><span>{{ draft.gravityAir }}</span></div>
          <input
            type="range"
            min="500"
            max="2200"
            step="20"
            :value="draft.gravityAir"
            class="w-full accent-[var(--primary)]"
            @input="applyParam('gravityAir', Number(($event.target as HTMLInputElement).value))"
          />
        </label>

        <label class="block">
          <div class="flex justify-between"><span>深潜加速 diveAccel</span><span>{{ draft.diveAccel }}</span></div>
          <input
            type="range"
            min="1200"
            max="4000"
            step="50"
            :value="draft.diveAccel"
            class="w-full accent-[var(--primary)]"
            @input="applyParam('diveAccel', Number(($event.target as HTMLInputElement).value))"
          />
        </label>

        <label class="block">
          <div class="flex justify-between"><span>深潜最高速 diveMaxVy</span><span>{{ draft.diveMaxVy }}</span></div>
          <input
            type="range"
            min="500"
            max="1400"
            step="20"
            :value="draft.diveMaxVy"
            class="w-full accent-[var(--primary)]"
            @input="applyParam('diveMaxVy', Number(($event.target as HTMLInputElement).value))"
          />
        </label>

        <label class="block">
          <div class="flex justify-between"><span>蓄力速率 chargeRatePerSec</span><span>{{ draft.chargeRatePerSec.toFixed(2) }}</span></div>
          <input
            type="range"
            min="0.25"
            max="1.6"
            step="0.05"
            :value="draft.chargeRatePerSec"
            class="w-full accent-[var(--primary)]"
            @input="applyParam('chargeRatePerSec', Number(($event.target as HTMLInputElement).value))"
          />
        </label>

        <label class="block">
          <div class="flex justify-between"><span>破水最高初速 launchVyMax</span><span>{{ draft.launchVyMax }}</span></div>
          <input
            type="range"
            min="900"
            max="1900"
            step="20"
            :value="draft.launchVyMax"
            class="w-full accent-[var(--primary)]"
            @input="applyParam('launchVyMax', Number(($event.target as HTMLInputElement).value))"
          />
        </label>

        <label class="block">
          <div class="flex justify-between"><span>滑翔重力比 glideGravityScale</span><span>{{ draft.glideGravityScale.toFixed(2) }}</span></div>
          <input
            type="range"
            min="0.1"
            max="0.7"
            step="0.02"
            :value="draft.glideGravityScale"
            class="w-full accent-[var(--primary)]"
            @input="applyParam('glideGravityScale', Number(($event.target as HTMLInputElement).value))"
          />
        </label>

        <label class="block">
          <div class="flex justify-between"><span>最小缩放 cameraMinZoom</span><span>{{ draft.cameraMinZoom.toFixed(2) }}</span></div>
          <input
            type="range"
            min="0.5"
            max="0.95"
            step="0.02"
            :value="draft.cameraMinZoom"
            class="w-full accent-[var(--primary)]"
            @input="applyParam('cameraMinZoom', Number(($event.target as HTMLInputElement).value))"
          />
        </label>
      </div>
    </aside>
  </div>
</template>
