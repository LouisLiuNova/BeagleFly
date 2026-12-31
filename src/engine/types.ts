export type PlayerMotionState =
  | 'surface_swim'
  | 'diving_charge'
  | 'water_launch'
  | 'air_arc'
  | 'ear_glide'
  | 'dive_momentum'

export type PartnerType = 'xiaohe' | 'zhangtianzhong' | 'xiuzhen'

export type MechanicType =
  | 'bounce_pad'
  | 'speed_boost'
  | 'updraft_column'
  | 'aerial_ring'
  | 'shockwave_ring'
  | 'buoyancy_zone'

export type GamePhase = 'playing' | 'paused' | 'gameover'

export interface PhysicsParams {
  baseSpeedX: number
  pixelsPerMeter: number
  gravityAir: number
  glideGravityScale: number
  glideMaxFallVy: number
  glideMaxDuration: number
  diveAccel: number
  diveMaxVy: number
  waterDragY: number
  buoyancyReturnAccel: number
  surfaceDamping: number
  launchVyMin: number
  launchVyMax: number
  chargeRatePerSec: number
  chargeDepthBonus: number
  oxygenMax: number
  diveMomentumMinVy: number
  diveMomentumWindowMs: number
  diveMomentumChargeBoost: number
  diveMomentumVyKeep: number
  bottomBounceVy: number
  invincibleDuration: number
  initialHearts: number
  partnerDuration: number
  cameraMinZoom: number
  cameraMaxZoom: number
}

export interface InputSnapshot {
  isPressing: boolean
  justPressed: boolean
  justReleased: boolean
  lastPressAtMs: number
}

export interface PlayerState {
  x: number
  y: number
  prevX: number
  prevY: number
  vx: number
  vy: number
  radius: number
  motionState: PlayerMotionState
  /** 蓄力值 [0, 1]，潜得越深、时间越长蓄力越高 */
  charge: number
  /** 当前剩余氧气（秒） */
  oxygen: number
  /** 当前剩余大耳滑翔耐力（秒） */
  glideStamina: number
  /** 连续借势扎水连击次数 */
  diveCombo: number
  /** 当前最高连击 */
  maxDiveCombo: number
  /** 当前生命值（心心） */
  hearts: number
  /** 生命值上限 */
  maxHearts: number
  /** 受伤无敌闪烁剩余时间（秒） */
  invincibleTimer: number
  /** 受伤破防表情剩余时间（秒） */
  hurtTimer: number
  /** 当前合体伙伴 */
  activePartner: PartnerType | null
  /** 合体剩余时长（秒） */
  partnerTimer: number
  /** 秀珍合体二段兔跳剩余次数 */
  rabbitJumpsLeft: number
  /** 加速带/冲刺剩余时间（秒） */
  speedBoostTimer: number
  /** 当前速度倍率 */
  speedBoostMultiplier: number
  /** 轻度俯仰旋转角（弧度） */
  rotation: number
  /** 挤压拉伸 X */
  scaleX: number
  /** 挤压拉伸 Y */
  scaleY: number
  /** 本局收集骨头币 */
  bones: number
  /** 累计行进距离（米） */
  distanceMeters: number
  /** 最高飞行高度（负值越小越高，以米计） */
  maxAltitudeMeters: number
  /** 是否刚离开水面上升阶段 */
  isEmerging: boolean
  /** 开发者无敌模式 */
  devGodMode: boolean
  /** 处于上升气流中（渲染提示用） */
  inUpdraft: boolean
  /** 处于高浮力区中（渲染提示用） */
  inBuoyancyZone: boolean
}

export interface PhysicsStepEvent {
  type:
    | 'water_launch'
    | 'dive_momentum'
    | 'water_splash'
    | 'oxygen_depleted'
    | 'bottom_hit'
    | 'rabbit_jump'
    | 'partner_expired'
  intensity?: number
  combo?: number
}

export interface PhysicsStepOptions {
  /** 环境物理异变缩放，默认 1.0 */
  gravityScale?: number
  buoyancyScale?: number
  speedScale?: number
  /** 是否处于高浮力区 */
  inBuoyancyZone?: boolean
  /** 是否处于上升气流区 */
  inUpdraft?: boolean
  /** 上升气流升力 */
  updraftLift?: number
  /** 高浮力区额外倍率 */
  buoyancyZoneMultiplier?: number
  /** 表面浪高偏移（视觉与贴合一致） */
  waveSurfaceY?: number
}

export interface CameraState {
  x: number
  y: number
  prevX: number
  prevY: number
  zoom: number
  prevZoom: number
  shakeTimer: number
  shakeIntensity: number
}

export type EntityKind =
  | 'coin'
  | 'golden_coin'
  | 'obstacle_air'
  | 'obstacle_water'
  | 'obstacle_surface'
  | 'partner_bubble'
  | 'mechanic'

export interface Entity {
  id: number
  kind: EntityKind
  x: number
  y: number
  width: number
  height: number
  radius: number
  /** 若为碰撞体，是否可被张田中撞碎/声波震碎 */
  breakable?: boolean
  /** 精灵资源 ID */
  spriteId?: string
  /** 若为伙伴气泡 */
  partnerType?: PartnerType
  /** 若为互动机关 */
  mechanicType?: MechanicType
  /** 机关参数 */
  impulse?: number
  duration?: number
  multiplier?: number
  /** 是否已收集/触发/破坏 */
  consumed: boolean
  /** 轻微悬浮相位 */
  phase: number
  /** 视觉缩放 */
  visualScale?: number
  /** 机关冷却时间（秒） */
  cooldown?: number
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  alpha: number
  kind: 'splash' | 'bubble' | 'spark' | 'dust' | 'ring'
  gravity: number
}

export interface FloatingText {
  x: number
  y: number
  vy: number
  text: string
  color: string
  life: number
  maxLife: number
  scale: number
}

export interface ShockwaveVisual {
  x: number
  y: number
  radius: number
  maxRadius: number
  color: string
  life: number
  maxLife: number
}

export interface WorldPalette {
  skyTop: string
  skyBottom: string
  waveBack: string
  waveFront: string
  waterDeep: string
  ink: string
  accent: string
  bubbleColor: string
}

export type WorldThemeKind = 'beach' | 'living_room' | 'bathroom'

export type BackdropPropMotion = 'sway' | 'flutter' | 'bob' | 'spin' | 'pulse'

export interface BackdropPropConfig {
  spriteId: string
  layer: 'sky' | 'horizon' | 'water'
  motion: BackdropPropMotion
  size: number
  spacing: number
  parallax: number
  yOffset: number
  alpha: number
  phase?: number
  speed?: number
}

export interface WorldConfig {
  id: string
  name: string
  subtitle: string
  tier: 'beagle' | 'easter'
  themeKind: WorldThemeKind
  palette: WorldPalette
  backdropProps: BackdropPropConfig[]
  primaryMechanic: MechanicType
  mechanicLabel: string
  obstacleAirSprite: string
  obstacleWaterSprite: string
  obstacleSurfaceSprite: string
  coinMultiplier: number
  physicsScale: {
    gravity: number
    buoyancy: number
    speed: number
  }
}

export interface HudSnapshot {
  phase: GamePhase
  worldId: string
  worldName: string
  mechanicLabel: string
  distanceMeters: number
  bones: number
  hearts: number
  maxHearts: number
  oxygenRatio: number
  glideRatio: number
  chargeRatio: number
  motionState: PlayerMotionState
  diveCombo: number
  maxDiveCombo: number
  maxAltitudeMeters: number
  activePartner: PartnerType | null
  partnerTimer: number
  partnerMaxDuration: number
  speedBoostActive: boolean
  devGodMode: boolean
  fps: number
  isUnderwater: boolean
  altitudeMeters: number
  lastEventText: string
  lastEventSeq: number
}

export interface EngineState {
  phase: GamePhase
  world: WorldConfig
  elapsedSec: number
  player: PlayerState
  camera: CameraState
  entities: Entity[]
  particles: Particle[]
  floatingTexts: FloatingText[]
  shockwaves: ShockwaveVisual[]
  nextEntityId: number
  nextChunkX: number
  lastSafeLandingX: number
  lastPartnerSpawnX: number
  chunkCount: number
  fps: number
  lastEventText: string
  lastEventSeq: number
}
