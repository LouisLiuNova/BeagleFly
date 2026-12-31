import { WATER_SURFACE_Y } from '@/engine/constants'
import type { EngineState, Entity, MechanicType, PartnerType, WorldConfig } from '@/engine/types'

export type ModuleType = 'scatter_arc' | 'surface_choice' | 'mechanic_showcase'

const PARTNER_CYCLE: PartnerType[] = ['xiaohe', 'zhangtianzhong', 'xiuzhen']
const MECHANIC_ROTATION: MechanicType[] = [
  'bounce_pad',
  'speed_boost',
  'updraft_column',
  'aerial_ring',
  'shockwave_ring',
  'buoyancy_zone',
]

function allocId(state: EngineState): number {
  const id = state.nextEntityId
  state.nextEntityId += 1
  return id
}

function makeCoin(state: EngineState, x: number, y: number, golden = false): Entity {
  return {
    id: allocId(state),
    kind: golden ? 'golden_coin' : 'coin',
    x,
    y,
    width: golden ? 56 : 42,
    height: golden ? 56 : 42,
    radius: golden ? 28 : 21,
    consumed: false,
    phase: (x * 0.01) % (Math.PI * 2),
  }
}

export function createMechanicEntity(
  id: number,
  mechanicType: MechanicType,
  x: number,
  world: WorldConfig,
): Entity {
  switch (mechanicType) {
    case 'bounce_pad':
      return {
        id,
        kind: 'mechanic',
        mechanicType,
        x,
        y: WATER_SURFACE_Y + 6,
        width: 128,
        height: 46,
        radius: 56,
        impulse: 1020,
        spriteId: 'item-official-unicorn-float',
        consumed: false,
        phase: 0,
      }
    case 'speed_boost':
      return {
        id,
        kind: 'mechanic',
        mechanicType,
        x,
        y: WATER_SURFACE_Y + 8,
        width: 156,
        height: 44,
        radius: 60,
        duration: 2.3,
        multiplier: 1.55,
        consumed: false,
        phase: 0,
      }
    case 'updraft_column':
      return {
        id,
        kind: 'mechanic',
        mechanicType,
        x,
        y: -260,
        width: 140,
        height: 520,
        radius: 70,
        consumed: false,
        phase: 0,
      }
    case 'aerial_ring':
      return {
        id,
        kind: 'mechanic',
        mechanicType,
        x,
        y: -360,
        width: 120,
        height: 180,
        radius: 72,
        duration: 1.6,
        multiplier: 1.4,
        consumed: false,
        phase: 0,
      }
    case 'shockwave_ring':
      return {
        id,
        kind: 'mechanic',
        mechanicType,
        x,
        y: -75,
        width: 108,
        height: 108,
        radius: 54,
        impulse: 720,
        consumed: false,
        phase: 0,
      }
    case 'buoyancy_zone':
      return {
        id,
        kind: 'mechanic',
        mechanicType,
        x,
        y: 260,
        width: 340,
        height: 360,
        radius: 170,
        consumed: false,
        phase: 0,
      }
    default:
      return {
        id,
        kind: 'mechanic',
        mechanicType: world.primaryMechanic,
        x,
        y: WATER_SURFACE_Y + 6,
        width: 128,
        height: 46,
        radius: 56,
        impulse: 980,
        consumed: false,
        phase: 0,
      }
  }
}

export function createPartnerBubble(state: EngineState, partnerType: PartnerType, x: number): Entity {
  const y =
    partnerType === 'xiaohe' ? -560 : partnerType === 'zhangtianzhong' ? 340 : WATER_SURFACE_Y - 10
  return {
    id: allocId(state),
    kind: 'partner_bubble',
    partnerType,
    x,
    y,
    width: 84,
    height: 84,
    radius: 42,
    consumed: false,
    phase: x * 0.02,
  }
}

/**
 * 生成一段去柱墙化的关卡模组（绝不生成上下封死整屏的柱墙管道）
 */
export function generateLevelChunk(
  state: EngineState,
  forcedModule?: ModuleType,
  rng: () => number = Math.random,
): ModuleType {
  const world = state.world
  const startX = state.nextChunkX
  const chunkIndex = state.chunkCount
  const moduleType: ModuleType =
    forcedModule ??
    (chunkIndex % 3 === 0
      ? 'scatter_arc'
      : chunkIndex % 3 === 1
        ? 'mechanic_showcase'
        : 'surface_choice')

  if (moduleType === 'scatter_arc') {
    // 1. 开放错落散点 + 理想抛物线骨头币引导弧
    const arcCount = 6
    for (let i = 0; i < arcCount; i++) {
      const t = i / (arcCount - 1)
      const cx = startX + 80 + t * 560
      const cy = -Math.sin(t * Math.PI) * 340 - 40
      state.entities.push(makeCoin(state, cx, cy, i === Math.floor(arcCount / 2)))
    }
    // 单个空中散点 + 单个水下错位散点（受控随机变体，绝不上下对齐封死）
    const airOffsetX = Math.round((rng() - 0.5) * 120)
    const airY = Math.round(-560 + rng() * 140)
    const waterOffsetX = Math.round((rng() - 0.5) * 120)
    const waterY = Math.round(220 + rng() * 140)
    state.entities.push({
      id: allocId(state),
      kind: 'obstacle_air',
      x: startX + 260 + airOffsetX,
      y: airY,
      width: 78,
      height: 78,
      radius: 36,
      breakable: true,
      spriteId: world.obstacleAirSprite,
      consumed: false,
      phase: chunkIndex * 0.7,
    })
    state.entities.push({
      id: allocId(state),
      kind: 'obstacle_water',
      x: startX + 560 + waterOffsetX,
      y: waterY,
      width: 82,
      height: 76,
      radius: 36,
      breakable: true,
      spriteId: world.obstacleWaterSprite,
      consumed: false,
      phase: chunkIndex * 1.1,
    })
    state.nextChunkX = startX + (chunkIndex < 2 ? 940 : 860)
  } else if (moduleType === 'surface_choice') {
    // 2. 表面封锁“水空二选一”巨障：高空与深水均保持开阔安全通行，引入水平微变体
    const jitterX = Math.round(40 + rng() * 100)
    const safeX = Math.max(startX + 220 + jitterX, state.lastSafeLandingX + 300)
    state.entities.push({
      id: allocId(state),
      kind: 'obstacle_surface',
      x: safeX,
      y: WATER_SURFACE_Y - 12,
      width: 112,
      height: 110,
      radius: 48,
      breakable: false,
      spriteId: world.obstacleSurfaceSprite,
      consumed: false,
      phase: 0,
    })
    // 下层高回报金骨头
    state.entities.push(makeCoin(state, safeX - 90, 260, false))
    state.entities.push(makeCoin(state, safeX, 340, true))
    state.entities.push(makeCoin(state, safeX + 90, 260, false))
    // 上层安全路线骨头币
    state.entities.push(makeCoin(state, safeX - 100, -280, false))
    state.entities.push(makeCoin(state, safeX, -360, false))
    state.entities.push(makeCoin(state, safeX + 100, -280, false))

    state.lastSafeLandingX = safeX + 240
    state.nextChunkX = safeX + 680
  } else {
    // 3. 世界专属互动机关模组（周期轮换覆盖全部 6 大原语）
    const mechanicType: MechanicType =
      chunkIndex % 6 === 1
        ? world.primaryMechanic
        : MECHANIC_ROTATION[chunkIndex % MECHANIC_ROTATION.length]!
    const mechX = startX + 240
    state.entities.push(createMechanicEntity(allocId(state), mechanicType, mechX, world))
    if (mechanicType === 'shockwave_ring') {
      // 大喇叭前方布置 2 个可震碎障碍，确保一触即爆清障爽感
      state.entities.push({
        id: allocId(state),
        kind: 'obstacle_air',
        x: mechX + 240,
        y: -110,
        width: 78,
        height: 78,
        radius: 36,
        breakable: true,
        spriteId: world.obstacleAirSprite,
        consumed: false,
        phase: 0.4,
      })
      state.entities.push({
        id: allocId(state),
        kind: 'obstacle_surface',
        x: mechX + 400,
        y: WATER_SURFACE_Y - 12,
        width: 96,
        height: 94,
        radius: 44,
        breakable: true,
        spriteId: world.obstacleSurfaceSprite,
        consumed: false,
        phase: 0.8,
      })
    }
    // 机关前方放置奖励骨头弧
    for (let i = 0; i < 4; i++) {
      state.entities.push(makeCoin(state, mechX + 220 + i * 95, -180 - i * 45, i === 3))
    }
    state.nextChunkX = startX + 920
  }

  // 每 3 个模组按空间分层投放一次伙伴呼叫气泡
  if (chunkIndex > 0 && chunkIndex % 3 === 2 && startX - state.lastPartnerSpawnX > 1800) {
    const partnerType = PARTNER_CYCLE[Math.floor(chunkIndex / 3) % PARTNER_CYCLE.length]!
    state.entities.push(createPartnerBubble(state, partnerType, state.nextChunkX - 240))
    state.lastPartnerSpawnX = state.nextChunkX - 240
  }

  state.chunkCount += 1
  return moduleType
}

/** 保证玩家前方始终有至少 2800px 的已生成内容 */
export function ensureChunksAhead(state: EngineState, lookaheadPx = 2800) {
  while (state.nextChunkX < state.player.x + lookaheadPx) {
    generateLevelChunk(state)
  }
}
