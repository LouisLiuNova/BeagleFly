import { describe, expect, it } from 'vitest'
import { DEFAULT_PHYSICS_PARAMS, FIXED_DT, XIAOHE_MAX_Y, XIAOHE_MIN_Y, ZHANG_MAX_Y, ZHANG_MIN_Y } from '@/engine/constants'
import { resolveEntityCollisions } from '@/engine/collision'
import { createInitialPlayerState, stepPlayerPhysics } from '@/engine/physics'
import type { Entity, InputSnapshot } from '@/engine/types'

function inputOf(overrides: Partial<InputSnapshot> = {}): InputSnapshot {
  return {
    isPressing: false,
    justPressed: false,
    justReleased: false,
    lastPressAtMs: -Infinity,
    ...overrides,
  }
}

function makeEntity(overrides: Partial<Entity>): Entity {
  return {
    id: 1,
    kind: 'coin',
    x: 0,
    y: 0,
    width: 48,
    height: 48,
    radius: 24,
    consumed: false,
    phase: 0,
    ...overrides,
  }
}

describe('宽容碰撞与心心容错', () => {
  it('收集骨头币与大金骨头正确累加货币', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    const entities: Entity[] = [
      makeEntity({ id: 1, kind: 'coin', x: 10, y: 0 }),
      makeEntity({ id: 2, kind: 'golden_coin', x: 20, y: 0, radius: 32 }),
    ]

    const outcome = resolveEntityCollisions(player, entities, params, FIXED_DT)
    expect(outcome.collectedCoins).toBe(1)
    expect(outcome.goldenCoins).toBe(5)
    expect(player.bones).toBe(6)
    expect(entities.every((e) => e.consumed)).toBe(true)
  })

  it('撞击障碍扣 1 心并触发 1.5s 无敌帧，无敌期间不重复扣心', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    const obs1 = makeEntity({ id: 1, kind: 'obstacle_surface', x: 0, y: 0, width: 80, height: 80 })
    const obs2 = makeEntity({ id: 2, kind: 'obstacle_surface', x: 0, y: 0, width: 80, height: 80 })

    const first = resolveEntityCollisions(player, [obs1], params, FIXED_DT)
    expect(first.damagedPlayer).toBe(true)
    expect(player.hearts).toBe(params.initialHearts - 1)
    expect(player.invincibleTimer).toBe(params.invincibleDuration)

    const second = resolveEntityCollisions(player, [obs2], params, FIXED_DT)
    expect(second.damagedPlayer).toBe(false)
    expect(player.hearts).toBe(params.initialHearts - 1)
  })

  it('合体期间撞击重障碍触发替身挡刀：不扣心心并提前退场', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.activePartner = 'xiuzhen'
    player.partnerTimer = 8.0

    const obs = makeEntity({ id: 1, kind: 'obstacle_surface', x: 0, y: 0, width: 90, height: 90 })
    const outcome = resolveEntityCollisions(player, [obs], params, FIXED_DT)

    expect(outcome.partnerShieldBroken).toBe('xiuzhen')
    expect(outcome.damagedPlayer).toBe(false)
    expect(player.hearts).toBe(params.initialHearts)
    expect(player.activePartner).toBeNull()
    expect(player.invincibleTimer).toBe(params.invincibleDuration)
  })
})

describe('三大伙伴空间分层合体', () => {
  it('小河：锁定高空层且自带 260px 吸金风场', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.activePartner = 'xiaohe'
    player.partnerTimer = 9
    player.y = -600

    const coin = makeEntity({ id: 1, kind: 'coin', x: 180, y: -600 })
    const startX = coin.x
    resolveEntityCollisions(player, [coin], params, FIXED_DT)
    expect(coin.x).toBeLessThan(startX)

    for (let i = 0; i < 60; i++) {
      stepPlayerPhysics(player, inputOf({ isPressing: true }), params, FIXED_DT, i * 16)
    }
    expect(player.y).toBeGreaterThanOrEqual(XIAOHE_MIN_Y)
    expect(player.y).toBeLessThanOrEqual(XIAOHE_MAX_Y)
  })

  it('张田中：锁定深水区无限憋气，撞碎普通障碍转化为 +3 骨头币', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.activePartner = 'zhangtianzhong'
    player.partnerTimer = 9
    player.y = 320
    player.oxygen = 0.2

    stepPlayerPhysics(player, inputOf({ isPressing: true }), params, FIXED_DT * 30, 500)
    expect(player.oxygen).toBe(params.oxygenMax)
    expect(player.y).toBeGreaterThanOrEqual(ZHANG_MIN_Y)
    expect(player.y).toBeLessThanOrEqual(ZHANG_MAX_Y)

    const waterObs = makeEntity({
      id: 1,
      kind: 'obstacle_water',
      x: player.x,
      y: player.y,
      width: 64,
      height: 64,
      breakable: true,
    })
    const outcome = resolveEntityCollisions(player, [waterObs], params, FIXED_DT)
    expect(outcome.smashedObstacles.length).toBe(1)
    expect(outcome.damagedPlayer).toBe(false)
    expect(player.bones).toBe(3)
    expect(waterObs.consumed).toBe(true)
  })

  it('秀珍：表面冲浪支持二段轻盈兔跳且不耗氧', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.activePartner = 'xiuzhen'
    player.partnerTimer = 9
    player.y = 0

    const jump1 = stepPlayerPhysics(player, inputOf({ justPressed: true }), params, FIXED_DT, 100)
    expect(jump1.some((e) => e.type === 'rabbit_jump')).toBe(true)
    expect(player.rabbitJumpsLeft).toBe(1)

    const jump2 = stepPlayerPhysics(player, inputOf({ justPressed: true }), params, FIXED_DT, 200)
    expect(jump2.some((e) => e.type === 'rabbit_jump')).toBe(true)
    expect(player.rabbitJumpsLeft).toBe(0)

    const jump3 = stepPlayerPhysics(player, inputOf({ justPressed: true }), params, FIXED_DT, 300)
    expect(jump3.some((e) => e.type === 'rabbit_jump')).toBe(false)
  })
})
