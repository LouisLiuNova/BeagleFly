import { shallowRef } from 'vue'
import { DEFAULT_PHYSICS_PARAMS } from '@/engine/constants'
import type { HudSnapshot } from '@/engine/types'

const INITIAL_HUD: HudSnapshot = {
  phase: 'playing',
  worldId: 'W01',
  worldName: '夏日撒欢海滩',
  mechanicLabel: '泳圈弹性跳台',
  distanceMeters: 0,
  bones: 0,
  hearts: DEFAULT_PHYSICS_PARAMS.initialHearts,
  maxHearts: DEFAULT_PHYSICS_PARAMS.initialHearts,
  oxygenRatio: 1,
  glideRatio: 1,
  chargeRatio: 0,
  motionState: 'surface_swim',
  diveCombo: 0,
  maxDiveCombo: 0,
  maxAltitudeMeters: 0,
  activePartner: null,
  partnerTimer: 0,
  partnerMaxDuration: DEFAULT_PHYSICS_PARAMS.partnerDuration,
  speedBoostActive: false,
  devGodMode: false,
  fps: 60,
  isUnderwater: false,
  altitudeMeters: 0,
  lastEventText: '',
  lastEventSeq: 0,
}

const hudSnapshot = shallowRef<HudSnapshot>({ ...INITIAL_HUD })

export function publishHudSnapshot(next: HudSnapshot) {
  hudSnapshot.value = next
}

export function resetHudSnapshot() {
  hudSnapshot.value = { ...INITIAL_HUD }
}

export function useGameBridge() {
  return {
    hud: hudSnapshot,
  }
}
