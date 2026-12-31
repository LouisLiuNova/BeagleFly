import type { PhysicsParams } from '@/engine/types'

/** 固定物理步长：60Hz */
export const FIXED_DT = 1 / 60

/** 单帧最大累计耗时（防切后台恢复雪崩） */
export const MAX_FRAME_DT = 0.1

/** 逻辑画幅（16:9） */
export const STAGE_WIDTH = 1600
export const STAGE_HEIGHT = 900

/** 角色水平锚定位置（视口左侧 23%） */
export const PLAYER_SCREEN_ANCHOR_X = 0.23

/** 纵向世界坐标系边界 */
export const WORLD_SKY_CEILING_Y = -1450
export const WATER_SURFACE_Y = 0
export const WORLD_BOTTOM_Y = 750

/** 伙伴合体层边界 */
export const XIAOHE_MIN_Y = -1250
export const XIAOHE_MAX_Y = -320
export const ZHANG_MIN_Y = 80
export const ZHANG_MAX_Y = 660
export const XIAOHE_MAGNET_RADIUS = 260

/** 碰撞默认半径 */
export const PLAYER_COLLISION_RADIUS = 32

/** HUD 节流推送间隔（约 15Hz） */
export const HUD_SYNC_INTERVAL_MS = 66

/** 默认物理手感参数基线（DEV 面板可实时覆盖并导出快照） */
export const DEFAULT_PHYSICS_PARAMS: PhysicsParams = {
  baseSpeedX: 440,
  pixelsPerMeter: 10,
  gravityAir: 1020,
  glideGravityScale: 0.25,
  glideMaxFallVy: 175,
  glideMaxDuration: 2.2,
  diveAccel: 2650,
  diveMaxVy: 980,
  waterDragY: 1.6,
  buoyancyReturnAccel: 2600,
  surfaceDamping: 8.5,
  launchVyMin: 480,
  launchVyMax: 1240,
  chargeRatePerSec: 0.78,
  chargeDepthBonus: 0.55,
  oxygenMax: 3.8,
  diveMomentumMinVy: 380,
  diveMomentumWindowMs: 120,
  diveMomentumChargeBoost: 0.28,
  diveMomentumVyKeep: 0.78,
  bottomBounceVy: -820,
  invincibleDuration: 1.5,
  initialHearts: 2,
  partnerDuration: 9.0,
  cameraMinZoom: 0.68,
  cameraMaxZoom: 1.0,
}

export function clonePhysicsParams(params: PhysicsParams): PhysicsParams {
  return { ...params }
}
