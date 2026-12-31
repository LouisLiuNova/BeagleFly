import { XIAOHE_MAGNET_RADIUS } from '@/engine/constants'
import type { Entity, PartnerType, PhysicsParams, PlayerState } from '@/engine/types'

export interface CollisionOutcome {
  collectedCoins: number
  goldenCoins: number
  partnerPicked: PartnerType | null
  smashedObstacles: Entity[]
  damagedPlayer: boolean
  partnerShieldBroken: PartnerType | null
  knockbackVy: number
}

/** 宽容圆形/矩形碰撞判定（略微缩小判定盒提升手感容错） */
export function isPlayerHittingEntity(
  player: PlayerState,
  entity: Entity,
  toleranceScale = 0.82,
): boolean {
  const pr = player.radius * toleranceScale
  if (entity.kind === 'coin' || entity.kind === 'golden_coin' || entity.kind === 'partner_bubble') {
    const dx = player.x - entity.x
    const dy = player.y - entity.y
    const rSum = pr + entity.radius * (entity.kind === 'partner_bubble' ? 1.08 : 1.0)
    return dx * dx + dy * dy <= rSum * rSum
  }

  // 障碍物使用带宽容缩进的 AABB-圆碰撞检测
  const halfW = (entity.width * 0.5) * toleranceScale
  const halfH = (entity.height * 0.5) * toleranceScale
  const closestX = Math.max(entity.x - halfW, Math.min(player.x, entity.x + halfW))
  const closestY = Math.max(entity.y - halfH, Math.min(player.y, entity.y + halfH))
  const dx = player.x - closestX
  const dy = player.y - closestY
  return dx * dx + dy * dy <= pr * pr
}

/**
 * 结算实体碰撞与三伙伴专属特权：
 * - 小河合体：半径 260px 自动吸金风场
 * - 张田中合体：撞碎普通障碍转化为 +3 骨头币
 * - 合体替身挡刀：撞上重障碍时不扣心心，伙伴受惊退场并给予 1.5s 无敌保护
 */
export function resolveEntityCollisions(
  player: PlayerState,
  entities: Entity[],
  params: PhysicsParams,
  dt: number,
  coinMultiplier = 1.0,
): CollisionOutcome {
  const outcome: CollisionOutcome = {
    collectedCoins: 0,
    goldenCoins: 0,
    partnerPicked: null,
    smashedObstacles: [],
    damagedPlayer: false,
    partnerShieldBroken: null,
    knockbackVy: 0,
  }

  const magnetRadius = player.activePartner === 'xiaohe' ? XIAOHE_MAGNET_RADIUS : 0

  for (const entity of entities) {
    if (entity.consumed) continue
    if (entity.kind === 'mechanic') continue

    // 吸金风场拉近骨头币
    if (
      magnetRadius > 0 &&
      (entity.kind === 'coin' || entity.kind === 'golden_coin')
    ) {
      const dx = player.x - entity.x
      const dy = player.y - entity.y
      const distSq = dx * dx + dy * dy
      if (distSq > 1 && distSq <= magnetRadius * magnetRadius) {
        const dist = Math.sqrt(distSq)
        const pullSpeed = 760
        entity.x += (dx / dist) * pullSpeed * dt
        entity.y += (dy / dist) * pullSpeed * dt
      }
    }

    if (!isPlayerHittingEntity(player, entity)) continue

    if (entity.kind === 'coin') {
      entity.consumed = true
      const gain = Math.max(1, Math.round(1 * coinMultiplier))
      player.bones += gain
      outcome.collectedCoins += gain
      continue
    }

    if (entity.kind === 'golden_coin') {
      entity.consumed = true
      const gain = Math.max(5, Math.round(5 * coinMultiplier))
      player.bones += gain
      outcome.goldenCoins += gain
      continue
    }

    if (entity.kind === 'partner_bubble' && entity.partnerType) {
      entity.consumed = true
      player.activePartner = entity.partnerType
      player.partnerTimer = params.partnerDuration
      player.oxygen = params.oxygenMax
      player.glideStamina = params.glideMaxDuration
      player.rabbitJumpsLeft = 2
      player.charge = 0
      player.scaleX = 1.24
      player.scaleY = 0.82
      outcome.partnerPicked = entity.partnerType
      continue
    }

    // 障碍物碰撞（空中 / 水下 / 表面）
    if (
      entity.kind === 'obstacle_air' ||
      entity.kind === 'obstacle_water' ||
      entity.kind === 'obstacle_surface'
    ) {
      // 张田中合体撞碎普通障碍转化骨头币
      if (
        player.activePartner === 'zhangtianzhong' &&
        (entity.breakable ?? true) &&
        entity.kind !== 'obstacle_surface'
      ) {
        entity.consumed = true
        const gain = Math.max(3, Math.round(3 * coinMultiplier))
        player.bones += gain
        outcome.smashedObstacles.push(entity)
        continue
      }

      // 冲刺加速带保护期间直接撞碎障碍
      if (player.speedBoostTimer > 0 && (entity.breakable ?? true)) {
        entity.consumed = true
        const gain = Math.max(2, Math.round(2 * coinMultiplier))
        player.bones += gain
        outcome.smashedObstacles.push(entity)
        continue
      }

      // 无敌帧或开发无敌模式忽略伤害
      if (player.invincibleTimer > 0 || player.devGodMode) {
        continue
      }

      // 合体期间撞击重障碍：替身挡刀不扣心心，提前退场
      if (player.activePartner !== null) {
        const lostPartner = player.activePartner
        player.activePartner = null
        player.partnerTimer = 0
        player.invincibleTimer = params.invincibleDuration
        player.hurtTimer = 0.55
        player.vy = player.y > 0 ? -420 : -360
        player.scaleX = 0.82
        player.scaleY = 1.22
        entity.consumed = true
        outcome.partnerShieldBroken = lostPartner
        outcome.knockbackVy = player.vy
        continue
      }

      // 常态扣 1 心 + 1.5s 无敌闪烁 + 轻微弹开
      entity.consumed = true
      player.hearts = Math.max(0, player.hearts - 1)
      player.invincibleTimer = params.invincibleDuration
      player.hurtTimer = 0.8
      player.diveCombo = 0
      player.charge = 0
      player.vy = player.y > 0 ? -460 : -380
      player.scaleX = 0.78
      player.scaleY = 1.26
      outcome.damagedPlayer = true
      outcome.knockbackVy = player.vy
    }
  }

  return outcome
}
