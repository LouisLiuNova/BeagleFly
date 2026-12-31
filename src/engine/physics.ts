import {
  PLAYER_COLLISION_RADIUS,
  WATER_SURFACE_Y,
  WORLD_BOTTOM_Y,
  WORLD_SKY_CEILING_Y,
  XIAOHE_MAX_Y,
  XIAOHE_MIN_Y,
  ZHANG_MAX_Y,
  ZHANG_MIN_Y,
} from '@/engine/constants'
import type {
  InputSnapshot,
  PhysicsParams,
  PhysicsStepEvent,
  PhysicsStepOptions,
  PlayerState,
} from '@/engine/types'

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1)
}

export function createInitialPlayerState(params: PhysicsParams): PlayerState {
  return {
    x: 0,
    y: WATER_SURFACE_Y,
    prevX: 0,
    prevY: WATER_SURFACE_Y,
    vx: params.baseSpeedX,
    vy: 0,
    radius: PLAYER_COLLISION_RADIUS,
    motionState: 'surface_swim',
    charge: 0,
    oxygen: params.oxygenMax,
    glideStamina: params.glideMaxDuration,
    diveCombo: 0,
    maxDiveCombo: 0,
    hearts: params.initialHearts,
    maxHearts: params.initialHearts,
    invincibleTimer: 0,
    hurtTimer: 0,
    activePartner: null,
    partnerTimer: 0,
    rabbitJumpsLeft: 2,
    speedBoostTimer: 0,
    speedBoostMultiplier: 1,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    bones: 0,
    distanceMeters: 0,
    maxAltitudeMeters: 0,
    isEmerging: false,
    devGodMode: false,
    inUpdraft: false,
    inBuoyancyZone: false,
  }
}

/** 扣心与强制反弹（受无敌帧与 devGodMode 保护） */
function applySelfHazardDamage(
  player: PlayerState,
  params: PhysicsParams,
  bounceVy: number,
): boolean {
  if (player.invincibleTimer > 0 || player.devGodMode) {
    player.vy = Math.min(player.vy, bounceVy)
    return false
  }
  player.hearts = Math.max(0, player.hearts - 1)
  player.invincibleTimer = params.invincibleDuration
  player.hurtTimer = 0.75
  player.diveCombo = 0
  player.charge = 0
  player.oxygen = params.oxygenMax
  player.vy = bounceVy
  player.isEmerging = true
  player.scaleX = 0.8
  player.scaleY = 1.24
  return true
}

/**
 * 纯函数固定步长物理引擎：
 * - 六态双介质状态机：表面狗刨、深潜蓄力、破面高飞、空中抛物线、大耳滑翔、借势扎水连潜
 * - 三大伙伴合体态（小河高空 / 张田中深水 / 秀珍表面冲浪二段兔跳）
 */
export function stepPlayerPhysics(
  player: PlayerState,
  input: InputSnapshot,
  params: PhysicsParams,
  dt: number,
  nowMs: number,
  options: PhysicsStepOptions = {},
): PhysicsStepEvent[] {
  const events: PhysicsStepEvent[] = []
  const gravityScale = options.gravityScale ?? 1
  const buoyancyScale = options.buoyancyScale ?? 1
  const speedScale = options.speedScale ?? 1
  const waveY = options.waveSurfaceY ?? WATER_SURFACE_Y
  const inBuoyancyZone = options.inBuoyancyZone ?? false
  const inUpdraft = options.inUpdraft ?? false
  const updraftLift = options.updraftLift ?? 2100
  const buoyancyZoneMultiplier = options.buoyancyZoneMultiplier ?? 1.65

  player.inBuoyancyZone = inBuoyancyZone
  player.inUpdraft = inUpdraft

  // 记录上一帧坐标供渲染插值
  player.prevX = player.x
  player.prevY = player.y

  // 冷却计时更新
  if (player.invincibleTimer > 0) {
    player.invincibleTimer = Math.max(0, player.invincibleTimer - dt)
  }
  if (player.hurtTimer > 0) {
    player.hurtTimer = Math.max(0, player.hurtTimer - dt)
  }
  if (player.speedBoostTimer > 0) {
    player.speedBoostTimer = Math.max(0, player.speedBoostTimer - dt)
    if (player.speedBoostTimer === 0) {
      player.speedBoostMultiplier = 1
    }
  }

  // 合体倒计时
  if (player.activePartner !== null) {
    player.partnerTimer = Math.max(0, player.partnerTimer - dt)
    if (player.partnerTimer <= 0) {
      player.activePartner = null
      player.partnerTimer = 0
      player.oxygen = params.oxygenMax
      player.glideStamina = params.glideMaxDuration
      events.push({ type: 'partner_expired' })
    }
  }

  // 水平速度与距离推进
  let targetVx = params.baseSpeedX * speedScale * player.speedBoostMultiplier
  if (player.activePartner === 'xiuzhen') {
    targetVx *= 1.22
  } else if (player.activePartner === 'xiaohe') {
    targetVx *= 1.15
  } else if (player.activePartner === 'zhangtianzhong') {
    targetVx *= 1.1
  }
  player.vx = lerp(player.vx, targetVx, Math.min(1, dt * 6))
  player.x += player.vx * dt
  player.distanceMeters = Math.max(player.distanceMeters, player.x / params.pixelsPerMeter)

  // 回弹挤压拉伸
  player.scaleX = lerp(player.scaleX, 1, Math.min(1, dt * 10))
  player.scaleY = lerp(player.scaleY, 1, Math.min(1, dt * 10))

  // ===== 伙伴合体态专属操控 =====
  if (player.activePartner === 'xiaohe') {
    // 小河：锁定高空层，按住爬升、松开自然滑行，无憋气与蓄力消耗
    player.charge = 0
    player.oxygen = params.oxygenMax
    player.glideStamina = params.glideMaxDuration
    const accelY = input.isPressing ? -1150 : 620
    player.vy = clamp(player.vy + accelY * dt, -520, 420)
    player.y += player.vy * dt
    if (player.y < XIAOHE_MIN_Y) {
      player.y = XIAOHE_MIN_Y
      player.vy = Math.max(0, player.vy)
    } else if (player.y > XIAOHE_MAX_Y) {
      player.y = XIAOHE_MAX_Y
      player.vy = Math.min(0, player.vy)
    }
    player.motionState = input.isPressing ? 'water_launch' : 'air_arc'
    player.rotation = lerp(player.rotation, clamp(player.vy / 1100, -0.35, 0.35), Math.min(1, dt * 10))
    const alt = Math.max(0, (waveY - player.y) / params.pixelsPerMeter)
    if (alt > player.maxAltitudeMeters) player.maxAltitudeMeters = alt
    return events
  }

  if (player.activePartner === 'zhangtianzhong') {
    // 张田中：锁定深水区，无限憋气，按住深潜、松开上浮
    player.charge = 0
    player.oxygen = params.oxygenMax
    player.glideStamina = params.glideMaxDuration
    const accelY = input.isPressing ? 1280 : -920
    player.vy = clamp(player.vy + accelY * dt, -480, 560)
    player.y += player.vy * dt
    if (player.y < ZHANG_MIN_Y) {
      player.y = ZHANG_MIN_Y
      player.vy = Math.max(0, player.vy)
    } else if (player.y > ZHANG_MAX_Y) {
      player.y = ZHANG_MAX_Y
      player.vy = Math.min(0, player.vy)
    }
    player.motionState = input.isPressing ? 'diving_charge' : 'surface_swim'
    player.rotation = lerp(player.rotation, clamp(player.vy / 950, -0.45, 0.45), Math.min(1, dt * 10))
    return events
  }

  if (player.activePartner === 'xiuzhen') {
    // 秀珍：表面高速冲浪，不耗氧，点按二段轻盈兔跳
    player.charge = 0
    player.oxygen = params.oxygenMax
    player.glideStamina = params.glideMaxDuration
    if (input.justPressed && player.rabbitJumpsLeft > 0) {
      player.vy = player.rabbitJumpsLeft === 2 ? -640 : -560
      player.rabbitJumpsLeft -= 1
      player.scaleX = 0.88
      player.scaleY = 1.18
      events.push({ type: 'rabbit_jump' })
    }
    if (player.y < waveY || player.vy < 0) {
      player.vy += params.gravityAir * gravityScale * dt
      player.y += player.vy * dt
      if (player.y >= waveY) {
        player.y = waveY
        player.vy = 0
        player.rabbitJumpsLeft = 2
        player.scaleX = 1.16
        player.scaleY = 0.86
      }
      player.motionState = 'air_arc'
    } else {
      player.y = lerp(player.y, waveY, Math.min(1, dt * 14))
      player.vy = 0
      player.rabbitJumpsLeft = 2
      player.motionState = 'surface_swim'
    }
    player.rotation = lerp(player.rotation, clamp(player.vy / 1200, -0.28, 0.25), Math.min(1, dt * 12))
    return events
  }

  // ===== 常态：多栋六态双介质物理状态机 =====
  const prevY = player.prevY
  const wasAboveWater = prevY < waveY
  const isNearSurface = Math.abs(player.y - waveY) <= 18
  const isUnderwater = player.y > waveY + 2
  const isRisingOutOfWater = player.isEmerging && player.vy < -60
  const inDiveMomentumWindow =
    input.isPressing || nowMs - input.lastPressAtMs <= params.diveMomentumWindowMs

  if (!isUnderwater && (isRisingOutOfWater || !(isNearSurface && input.isPressing))) {
    // 位于空中或表面附近且未按压（破水高速上升瞬间忽略近水面二次按压误判）
    if (player.y < waveY - 4 || (player.y < waveY && player.vy > 80) || player.vy < -25) {
      // 空中阶段兜底清零蓄力，避免离水残留角标
      player.charge = 0
      const canGlide = player.vy >= -30
      let gravity = params.gravityAir * gravityScale

      if (inUpdraft) {
        player.vy -= updraftLift * dt
        gravity *= 0.45
      }

      if (canGlide && input.isPressing && player.glideStamina > 0) {
        // 大耳滑翔：接近顶点或下落按住即可展开大耳顺滑托举
        gravity *= params.glideGravityScale
        player.vy = Math.max(player.vy, 0) + gravity * dt
        player.vy = Math.min(player.vy, params.glideMaxFallVy)
        player.glideStamina = Math.max(0, player.glideStamina - dt)
        player.motionState = 'ear_glide'
        player.scaleX = lerp(player.scaleX, 1.12, Math.min(1, dt * 10))
        player.scaleY = lerp(player.scaleY, 0.92, Math.min(1, dt * 10))
      } else {
        player.vy += gravity * dt
        if (player.vy < 0 && player.isEmerging) {
          player.motionState = 'water_launch'
        } else {
          player.motionState = 'air_arc'
        }
      }

      player.y += player.vy * dt

      // 云顶柔性限高
      if (player.y < WORLD_SKY_CEILING_Y) {
        player.y = WORLD_SKY_CEILING_Y
        player.vy = Math.max(0, player.vy * 0.15)
      }

      // 更新最高飞跃高度
      const altitude = Math.max(0, (waveY - player.y) / params.pixelsPerMeter)
      if (altitude > player.maxAltitudeMeters) {
        player.maxAltitudeMeters = altitude
      }

      // 检测从空中落入分界线
      if (player.y >= waveY) {
        const entryVy = player.vy
        if (entryVy >= params.diveMomentumMinVy && inDiveMomentumWindow) {
          // 借势扎水连潜：保留下坠动量并直接转入深潜蓄力
          player.vy = Math.max(entryVy * params.diveMomentumVyKeep, 260)
          player.charge = clamp(player.charge + params.diveMomentumChargeBoost, 0, 1)
          player.diveCombo += 1
          if (player.diveCombo > player.maxDiveCombo) {
            player.maxDiveCombo = player.diveCombo
          }
          player.motionState = 'dive_momentum'
          player.oxygen = params.oxygenMax
          player.glideStamina = params.glideMaxDuration
          player.isEmerging = false
          player.scaleX = 0.78
          player.scaleY = 1.28
          events.push({
            type: 'dive_momentum',
            intensity: clamp(entryVy / 1000, 0.4, 1),
            combo: player.diveCombo,
          })
          events.push({ type: 'water_splash', intensity: clamp(entryVy / 900, 0.4, 1) })
        } else if (entryVy > 160 && !input.isPressing) {
          // 常规落水回弹至表面狗刨
          player.y = waveY
          player.vy = 0
          player.oxygen = params.oxygenMax
          player.glideStamina = params.glideMaxDuration
          player.charge = 0
          player.diveCombo = 0
          player.isEmerging = false
          player.motionState = 'surface_swim'
          player.scaleX = 1.24
          player.scaleY = 0.78
          events.push({ type: 'water_splash', intensity: clamp(entryVy / 900, 0.25, 0.9) })
        } else {
          // 按压落水（未达借势阈值）直接下潜
          player.y = waveY + 6
          player.charge = 0
          player.oxygen = params.oxygenMax
          player.glideStamina = params.glideMaxDuration
          player.isEmerging = false
          player.motionState = 'diving_charge'
          events.push({ type: 'water_splash', intensity: 0.3 })
        }
      }
    } else {
      // 表面狗刨巡航：阻尼吸附水面，瞬间回满氧气与滑翔耐力
      player.y = lerp(player.y, waveY, Math.min(1, dt * params.surfaceDamping))
      player.vy = lerp(player.vy, 0, Math.min(1, dt * params.surfaceDamping))
      player.oxygen = params.oxygenMax
      player.glideStamina = params.glideMaxDuration
      player.charge = lerp(player.charge, 0, Math.min(1, dt * 8))
      player.isEmerging = false
      player.motionState = 'surface_swim'
    }
  } else {
    // 处于下层介质（或在表面按下开始深潜）
    const depthRatio = clamp((player.y - waveY) / WORLD_BOTTOM_Y, 0, 1)

    if (wasAboveWater && player.vy >= params.diveMomentumMinVy && inDiveMomentumWindow) {
      player.vy = Math.max(player.vy * params.diveMomentumVyKeep, 260)
      player.charge = clamp(player.charge + params.diveMomentumChargeBoost, 0, 1)
      player.diveCombo += 1
      if (player.diveCombo > player.maxDiveCombo) {
        player.maxDiveCombo = player.diveCombo
      }
      player.motionState = 'dive_momentum'
      events.push({
        type: 'dive_momentum',
        intensity: clamp(player.vy / 1000, 0.4, 1),
        combo: player.diveCombo,
      })
    }

    if (input.isPressing) {
      // 深潜蓄力
      player.isEmerging = false
      player.vy += params.diveAccel * dt
      player.vy *= Math.max(0, 1 - params.waterDragY * dt)
      player.vy = Math.min(player.vy, params.diveMaxVy)
      player.y += player.vy * dt

      const zoneChargeBoost = inBuoyancyZone ? 1.25 : 1.0
      const chargeRate =
        params.chargeRatePerSec * (1 + depthRatio * params.chargeDepthBonus) * zoneChargeBoost
      player.charge = clamp(player.charge + chargeRate * dt, 0, 1)

      if (!player.devGodMode) {
        player.oxygen = Math.max(0, player.oxygen - dt)
      }

      if (player.motionState !== 'dive_momentum') {
        player.motionState = 'diving_charge'
      }

      // 憋气归零：扣 1 心并强制弹射回表面
      if (player.oxygen <= 0) {
        applySelfHazardDamage(player, params, params.bottomBounceVy)
        events.push({ type: 'oxygen_depleted' })
      }

      // 触底硬边界：扣 1 心并强制弹射回表面
      if (player.y >= WORLD_BOTTOM_Y) {
        player.y = WORLD_BOTTOM_Y
        applySelfHazardDamage(player, params, params.bottomBounceVy)
        events.push({ type: 'bottom_hit' })
      }
    } else {
      // 松手浮力上冲准备破水
      const zoneBuoyancy = inBuoyancyZone ? buoyancyZoneMultiplier : 1.0
      const returnAccel =
        params.buoyancyReturnAccel * buoyancyScale * zoneBuoyancy * (0.75 + player.charge * 0.5)
      player.vy -= returnAccel * dt
      player.vy = Math.max(player.vy, -params.launchVyMax)
      player.y += player.vy * dt
      player.motionState = 'water_launch'
      player.isEmerging = true

      // 冲破分界线瞬间赋予起飞初速度
      if (player.y <= waveY) {
        player.y = waveY - 2
        player.oxygen = params.oxygenMax
        player.glideStamina = params.glideMaxDuration

        if (player.charge > 0.1) {
          const launchVy =
            params.launchVyMin + player.charge * (params.launchVyMax - params.launchVyMin)
          player.vy = -launchVy * Math.sqrt(buoyancyScale)
          player.scaleX = 0.78
          player.scaleY = 1.28
          events.push({ type: 'water_launch', intensity: player.charge })
          events.push({ type: 'water_splash', intensity: clamp(0.4 + player.charge * 0.6, 0.4, 1) })
          player.charge = 0
        } else {
          // 蓄力极低：平滑回到狗刨
          player.vy = Math.min(player.vy, 0)
          player.charge = 0
          player.isEmerging = false
          player.motionState = 'surface_swim'
        }
      }
    }
  }

  // 根据速度平滑旋转角色姿态
  const targetRotation = clamp(player.vy / 1200, -0.52, 0.52)
  player.rotation = lerp(player.rotation, targetRotation, Math.min(1, dt * 11))

  return events
}
