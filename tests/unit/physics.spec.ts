import { describe, expect, it } from 'vitest'
import { DEFAULT_PHYSICS_PARAMS, FIXED_DT, WORLD_BOTTOM_Y } from '@/engine/constants'
import { FixedStepLoop } from '@/engine/gameLoop'
import { createInitialPlayerState, stepPlayerPhysics } from '@/engine/physics'
import type { InputSnapshot } from '@/engine/types'

function inputOf(overrides: Partial<InputSnapshot> = {}): InputSnapshot {
  return {
    isPressing: false,
    justPressed: false,
    justReleased: false,
    lastPressAtMs: -Infinity,
    ...overrides,
  }
}

describe('六态双介质物理引擎', () => {
  it('表面狗刨巡航时阻尼吸附水面并回满氧气与滑翔耐力', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.oxygen = 0.5
    player.glideStamina = 0.2
    player.y = -2

    stepPlayerPhysics(player, inputOf(), params, FIXED_DT, 100)

    expect(player.motionState).toBe('surface_swim')
    expect(player.oxygen).toBe(params.oxygenMax)
    expect(player.glideStamina).toBe(params.glideMaxDuration)
    expect(player.x).toBeGreaterThan(0)
  })

  it('水下按压持续深潜蓄力并消耗憋气条，且潜得越深蓄力越快', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const shallow = createInitialPlayerState(params)
    shallow.y = 40
    stepPlayerPhysics(shallow, inputOf({ isPressing: true }), params, FIXED_DT * 20, 200)

    const deep = createInitialPlayerState(params)
    deep.y = 460
    stepPlayerPhysics(deep, inputOf({ isPressing: true }), params, FIXED_DT * 20, 200)

    expect(shallow.motionState).toBe('diving_charge')
    expect(shallow.charge).toBeGreaterThan(0)
    expect(shallow.oxygen).toBeLessThan(params.oxygenMax)
    expect(deep.charge).toBeGreaterThan(shallow.charge)
  })

  it('水下松手破面高飞：蓄力越高破水初速度越大', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }

    const low = createInitialPlayerState(params)
    low.y = 8
    low.charge = 0.25
    low.vy = -500

    const high = createInitialPlayerState(params)
    high.y = 8
    high.charge = 0.95
    high.vy = -500

    const lowEvents = stepPlayerPhysics(low, inputOf(), params, FIXED_DT, 500)
    const highEvents = stepPlayerPhysics(high, inputOf(), params, FIXED_DT, 500)

    expect(lowEvents.some((e) => e.type === 'water_launch')).toBe(true)
    expect(highEvents.some((e) => e.type === 'water_launch')).toBe(true)
    expect(Math.abs(high.vy)).toBeGreaterThan(Math.abs(low.vy))
    expect(high.vy).toBeLessThan(-params.launchVyMin)
  })

  it('空中下落时按住触发大耳滑翔，显著减缓下坠并消耗滑翔耐力', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }

    const freeFall = createInitialPlayerState(params)
    freeFall.y = -400
    freeFall.vy = 200

    const gliding = createInitialPlayerState(params)
    gliding.y = -400
    gliding.vy = 200

    for (let i = 0; i < 30; i++) {
      stepPlayerPhysics(freeFall, inputOf(), params, FIXED_DT, i * 16)
      stepPlayerPhysics(gliding, inputOf({ isPressing: true }), params, FIXED_DT, i * 16)
    }

    expect(gliding.motionState).toBe('ear_glide')
    expect(gliding.vy).toBeLessThanOrEqual(params.glideMaxFallVy)
    expect(gliding.vy).toBeLessThan(freeFall.vy)
    expect(gliding.glideStamina).toBeLessThan(params.glideMaxDuration)
  })

  it('240ms 预输入窗口内高速落水触发借势连潜并保留下坠动量', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.y = -4
    player.vy = 780

    const events = stepPlayerPhysics(
      player,
      inputOf({ isPressing: false, lastPressAtMs: 800 }),
      params,
      FIXED_DT,
      1000,
    )

    expect(events.some((e) => e.type === 'dive_momentum')).toBe(true)
    expect(player.motionState).toBe('dive_momentum')
    expect(player.diveCombo).toBe(1)
    expect(player.charge).toBeGreaterThanOrEqual(params.diveMomentumChargeBoost)
    expect(player.vy).toBeGreaterThan(250)
  })

  it('超过 240ms 窗口且未按压时不触发借势连潜', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.y = -4
    player.vy = 780

    const events = stepPlayerPhysics(
      player,
      inputOf({ isPressing: false, lastPressAtMs: 700 }),
      params,
      FIXED_DT,
      1000,
    )

    expect(events.some((e) => e.type === 'dive_momentum')).toBe(false)
    expect(player.diveCombo).toBe(0)
    expect(player.motionState).toBe('surface_swim')
  })

  it('可连续两次触发借势连潜累计 diveCombo ×2', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)

    // 第一次借势入水
    player.y = -4
    player.vy = 520
    stepPlayerPhysics(player, inputOf({ isPressing: false, lastPressAtMs: 900 }), params, FIXED_DT, 1000)
    expect(player.diveCombo).toBe(1)

    // 模拟再次飞高后二次借势入水
    player.y = -4
    player.prevY = -18
    player.vy = 480
    stepPlayerPhysics(player, inputOf({ isPressing: false, lastPressAtMs: 2860 }), params, FIXED_DT, 3000)
    expect(player.diveCombo).toBe(2)
    expect(player.maxDiveCombo).toBe(2)
  })

  it('离水空中阶段与伙伴合体态兜底清零蓄力值', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }

    const airPlayer = createInitialPlayerState(params)
    airPlayer.y = -220
    airPlayer.vy = -120
    airPlayer.charge = 0.85
    stepPlayerPhysics(airPlayer, inputOf(), params, FIXED_DT, 100)
    expect(airPlayer.charge).toBe(0)

    const xiaohePlayer = createInitialPlayerState(params)
    xiaohePlayer.activePartner = 'xiaohe'
    xiaohePlayer.partnerTimer = 5
    xiaohePlayer.y = -500
    xiaohePlayer.charge = 0.7
    stepPlayerPhysics(xiaohePlayer, inputOf({ isPressing: false }), params, FIXED_DT, 100)
    expect(xiaohePlayer.charge).toBe(0)
    expect(xiaohePlayer.motionState).toBe('air_arc')
  })

  it('破水高速上升瞬间短间隔二次按压不会被误拉回深潜蓄力', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.y = -2
    player.prevY = 6
    player.vy = -500
    player.isEmerging = true
    player.charge = 0

    stepPlayerPhysics(player, inputOf({ isPressing: true, lastPressAtMs: 1000 }), params, FIXED_DT, 1000)

    expect(player.motionState).toBe('water_launch')
    expect(player.charge).toBe(0)
    expect(player.vy).toBeLessThan(-300)
  })

  it('憋气归零或触底扣 1 心并强制弹射，无敌帧内不重复扣心', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }

    const o2Player = createInitialPlayerState(params)
    o2Player.y = 220
    o2Player.oxygen = 0.01
    const o2Events = stepPlayerPhysics(
      o2Player,
      inputOf({ isPressing: true }),
      params,
      FIXED_DT,
      100,
    )
    expect(o2Events.some((e) => e.type === 'oxygen_depleted')).toBe(true)
    expect(o2Player.hearts).toBe(params.initialHearts - 1)
    expect(o2Player.vy).toBe(params.bottomBounceVy)
    expect(o2Player.invincibleTimer).toBe(params.invincibleDuration)

    // 紧接着触底但仍在无敌帧内，不应再次扣心
    o2Player.y = WORLD_BOTTOM_Y
    stepPlayerPhysics(o2Player, inputOf({ isPressing: true }), params, FIXED_DT, 116)
    expect(o2Player.hearts).toBe(params.initialHearts - 1)
  })
})

describe('FixedStepLoop 固定步长主循环', () => {
  it('将超大单帧耗时截断至 0.1s 并输出合法插值 alpha', () => {
    let steps = 0
    let lastAlpha = -1
    const loop = new FixedStepLoop(
      () => {
        steps += 1
      },
      (alpha) => {
        lastAlpha = alpha
      },
      FIXED_DT,
      0.1,
    )

    const ran = loop.advanceFrame(5.0, 1000)
    expect(ran).toBe(steps)
    expect(ran).toBe(6) // floor(0.1 / (1/60)) = 6
    expect(lastAlpha).toBeGreaterThanOrEqual(0)
    expect(lastAlpha).toBeLessThan(1)
  })
})
