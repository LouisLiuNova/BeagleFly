import { reactive, watch } from 'vue'

export interface UiPrefsState {
  bgmEnabled: boolean
  bgmVolume: number
  sfxEnabled: boolean
  sfxVolume: number
  hapticsEnabled: boolean
  physicsAnomalyMode: boolean
}

const PREFS_STORAGE_KEY = 'beaglefly.ui-prefs.v1'

const DEFAULT_PREFS: UiPrefsState = {
  bgmEnabled: true,
  bgmVolume: 70,
  sfxEnabled: true,
  sfxVolume: 85,
  hapticsEnabled: true,
  physicsAnomalyMode: false,
}

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback
  }
  return Math.max(0, Math.min(100, Math.round(value)))
}

function readPrefs(): UiPrefsState {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_PREFS }
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY)
    if (!raw) {
      return { ...DEFAULT_PREFS }
    }
    const parsed = JSON.parse(raw) as Partial<UiPrefsState>
    return {
      bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : DEFAULT_PREFS.bgmEnabled,
      bgmVolume: clampVolume(parsed.bgmVolume, DEFAULT_PREFS.bgmVolume),
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_PREFS.sfxEnabled,
      sfxVolume: clampVolume(parsed.sfxVolume, DEFAULT_PREFS.sfxVolume),
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : DEFAULT_PREFS.hapticsEnabled,
      physicsAnomalyMode: false, // M3 实装前保持关闭，维持 1.0x 肌肉记忆基线
    }
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

const state = reactive<UiPrefsState>(readPrefs())

if (typeof window !== 'undefined') {
  watch(
    state,
    (next) => {
      try {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // 忽略隐私模式下写入限制
      }
    },
    { deep: true },
  )
}

export function useUiPrefsStore() {
  return state
}
