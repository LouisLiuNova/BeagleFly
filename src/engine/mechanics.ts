import type {
  Entity,
  MechanicType,
  PhysicsParams,
  PlayerState,
  ShockwaveVisual,
} from '@/engine/types'

export interface MechanicStepOutcome {
  inUpdraft: boolean
  inBuoyancyZone: boolean
  triggered: MechanicType[]
  smashedObstacles: Entity[]
  bonusCoins: number
  newShockwaves: ShockwaveVisual[]
}

function isPlayerInsideRect(player: PlayerState, entity: Entity, pad = 16): boolean {
  const halfW = entity.width * 0.5 + pad
  const halfH = entity.height * 0.5 + pad
  return (
    player.x >= entity.x - halfW &&
    player.x <= entity.x + halfW &&
    player.y >= entity.y - halfH &&
    player.y <= entity.y + halfH
  )
}

/**
 * 统一执行 6 大机关物理原语：
 * 1. bounce_pad      — 弹性蹦床/跳台
 * 2. speed_boost     — 定向加速带/弹射器（限时速度倍率 + 冲撞保护）
 * 3. updraft_column  — 垂直上升气流/蒸汽柱
 * 4. aerial_ring     — 空中穿环接力（推进 + 回满滑翔耐力 + 奖励骨头币）
 * 5. shockwave_ring  — 扩音声波/清障交互（震碎半径内障碍转化为骨头币）
 * 6. buoyancy_zone   — 高浮力浪/弹力介质区
 */
export function resolveMechanicInteractions(
  player: PlayerState,
  entities: Entity[],
  params: PhysicsParams,
  dt: number,
  coinMultiplier = 1.0,
): MechanicStepOutcome {
  const outcome: MechanicStepOutcome = {
    inUpdraft: false,
    inBuoyancyZone: false,
    triggered: [],
    smashedObstacles: [],
    bonusCoins: 0,
    newShockwaves: [],
  }

  for (const entity of entities) {
    if (entity.consumed || entity.kind !== 'mechanic' || !entity.mechanicType) continue

    if (entity.cooldown && entity.cooldown > 0) {
      entity.cooldown = Math.max(0, entity.cooldown - dt)
    }

    switch (entity.mechanicType) {
      case 'updraft_column': {
        if (isPlayerInsideRect(player, entity, 10)) {
          outcome.inUpdraft = true
          player.glideStamina = Math.min(params.glideMaxDuration, player.glideStamina + dt * 0.9)
        }
        break
      }

      case 'buoyancy_zone': {
        if (isPlayerInsideRect(player, entity, 12)) {
          outcome.inBuoyancyZone = true
        }
        break
      }

      case 'bounce_pad': {
        if ((entity.cooldown ?? 0) <= 0 && isPlayerInsideRect(player, entity, 18)) {
          const impulse = entity.impulse ?? 980
          player.vy = -impulse
          player.charge = 0
          player.isEmerging = true
          player.oxygen = params.oxygenMax
          player.glideStamina = params.glideMaxDuration
          player.scaleX = 0.78
          player.scaleY = 1.28
          entity.cooldown = 0.45
          outcome.triggered.push('bounce_pad')
        }
        break
      }

      case 'speed_boost': {
        if ((entity.cooldown ?? 0) <= 0 && isPlayerInsideRect(player, entity, 18)) {
          player.speedBoostMultiplier = entity.multiplier ?? 1.55
          player.speedBoostTimer = Math.max(player.speedBoostTimer, entity.duration ?? 2.2)
          entity.cooldown = 0.6
          outcome.triggered.push('speed_boost')
        }
        break
      }

      case 'aerial_ring': {
        if ((entity.cooldown ?? 0) <= 0 && isPlayerInsideRect(player, entity, 24)) {
          player.glideStamina = params.glideMaxDuration
          player.oxygen = params.oxygenMax
          player.charge = 0
          player.speedBoostMultiplier = Math.max(player.speedBoostMultiplier, entity.multiplier ?? 1.38)
          player.speedBoostTimer = Math.max(player.speedBoostTimer, entity.duration ?? 1.5)
          player.vy = Math.min(player.vy, -240)
          const reward = Math.max(5, Math.round(5 * coinMultiplier))
          player.bones += reward
          outcome.bonusCoins += reward
          entity.cooldown = 1.2
          entity.consumed = true
          outcome.triggered.push('aerial_ring')
        }
        break
      }

      case 'shockwave_ring': {
        if ((entity.cooldown ?? 0) <= 0 && isPlayerInsideRect(player, entity, 36)) {
          const blastRadius = entity.impulse ?? 720
          entity.consumed = true
          outcome.triggered.push('shockwave_ring')
          // 双层扩散声波环
          outcome.newShockwaves.push(
            {
              x: entity.x,
              y: entity.y,
              radius: 26,
              maxRadius: blastRadius,
              color: '#F08A4B',
              life: 0.7,
              maxLife: 0.7,
            },
            {
              x: entity.x,
              y: entity.y,
              radius: 10,
              maxRadius: blastRadius * 0.72,
              color: '#F5D47A',
              life: 0.55,
              maxLife: 0.55,
            },
          )

          // 保底奖励 + 短时加速与无敌冲刺保护
          const baseReward = Math.max(3, Math.round(3 * coinMultiplier))
          player.bones += baseReward
          outcome.bonusCoins += baseReward
          player.speedBoostMultiplier = Math.max(player.speedBoostMultiplier, 1.28)
          player.speedBoostTimer = Math.max(player.speedBoostTimer, 1.0)
          player.invincibleTimer = Math.max(player.invincibleTimer, 0.9)

          // 震碎半径内全部障碍物（含空中/水下/表面）并转化为骨头币；顺带吸附范围内骨头币
          for (const target of entities) {
            if (target.consumed) continue
            const dx = target.x - entity.x
            const dy = target.y - entity.y
            const distSq = dx * dx + dy * dy
            if (distSq > blastRadius * blastRadius) continue

            if (target.kind === 'coin' || target.kind === 'golden_coin') {
              const dist = Math.max(1, Math.sqrt(distSq))
              target.x -= (dx / dist) * Math.min(dist * 0.65, 280)
              target.y -= (dy / dist) * Math.min(dist * 0.65, 280)
              continue
            }

            if (
              target.kind !== 'obstacle_air' &&
              target.kind !== 'obstacle_water' &&
              target.kind !== 'obstacle_surface'
            ) {
              continue
            }
            target.consumed = true
            const gain = Math.max(3, Math.round(3 * coinMultiplier))
            player.bones += gain
            outcome.bonusCoins += gain
            outcome.smashedObstacles.push(target)
          }
        }
        break
      }
    }
  }

  return outcome
}
