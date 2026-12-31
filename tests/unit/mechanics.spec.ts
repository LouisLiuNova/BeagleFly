import { describe, expect, it } from 'vitest'
import { DEMO_WORLDS } from '@/data/worlds'
import { createCameraState } from '@/engine/camera'
import { DEFAULT_PHYSICS_PARAMS, FIXED_DT } from '@/engine/constants'
import { createMechanicEntity, generateLevelChunk } from '@/engine/levelGenerator'
import { resolveMechanicInteractions } from '@/engine/mechanics'
import { createInitialPlayerState } from '@/engine/physics'
import type { EngineState, Entity } from '@/engine/types'

function createTestState(): EngineState {
  const params = { ...DEFAULT_PHYSICS_PARAMS }
  const player = createInitialPlayerState(params)
  return {
    phase: 'playing',
    world: DEMO_WORLDS[0]!,
    elapsedSec: 0,
    player,
    camera: createCameraState(),
    entities: [],
    particles: [],
    floatingTexts: [],
    shockwaves: [],
    nextEntityId: 1,
    nextChunkX: 400,
    lastSafeLandingX: 0,
    lastPartnerSpawnX: 0,
    chunkCount: 0,
    fps: 60,
    lastEventText: '',
    lastEventSeq: 0,
  }
}

describe('6 大机关物理原语', () => {
  it('bounce_pad 赋予强力向上弹射、清零蓄力并回满氧气与滑翔耐力', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.oxygen = 0.5
    player.glideStamina = 0.2
    player.charge = 0.85
    const pad = createMechanicEntity(1, 'bounce_pad', 0, DEMO_WORLDS[0]!)
    pad.y = 0

    const res = resolveMechanicInteractions(player, [pad], params, FIXED_DT)
    expect(res.triggered).toContain('bounce_pad')
    expect(player.vy).toBe(-(pad.impulse ?? 980))
    expect(player.charge).toBe(0)
    expect(player.oxygen).toBe(params.oxygenMax)
    expect(player.glideStamina).toBe(params.glideMaxDuration)
  })

  it('speed_boost 激活限时水平加速倍率', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    const boost = createMechanicEntity(1, 'speed_boost', 0, DEMO_WORLDS[2]!)
    boost.y = 0

    const res = resolveMechanicInteractions(player, [boost], params, FIXED_DT)
    expect(res.triggered).toContain('speed_boost')
    expect(player.speedBoostMultiplier).toBeGreaterThan(1.3)
    expect(player.speedBoostTimer).toBeGreaterThan(0)
  })

  it('updraft_column 标记上升气流并缓慢回复滑翔耐力', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.y = -240
    player.glideStamina = 0.5
    const updraft = createMechanicEntity(1, 'updraft_column', 0, DEMO_WORLDS[0]!)

    const res = resolveMechanicInteractions(player, [updraft], params, FIXED_DT)
    expect(res.inUpdraft).toBe(true)
    expect(player.glideStamina).toBeGreaterThan(0.5)
  })

  it('aerial_ring 回满滑翔耐力、清零蓄力并奖励 +5 骨头币', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.y = -360
    player.glideStamina = 0.1
    player.charge = 0.65
    const ring = createMechanicEntity(1, 'aerial_ring', 0, DEMO_WORLDS[0]!)

    const res = resolveMechanicInteractions(player, [ring], params, FIXED_DT)
    expect(res.triggered).toContain('aerial_ring')
    expect(player.charge).toBe(0)
    expect(player.glideStamina).toBe(params.glideMaxDuration)
    expect(player.bones).toBe(5)
    expect(ring.consumed).toBe(true)
  })

  it('shockwave_ring 震碎半径内全部障碍（含表面障碍）并给予保底奖励、加速与无敌保护', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.y = -75
    const wave = createMechanicEntity(1, 'shockwave_ring', 0, DEMO_WORLDS[0]!)
    const nearObs: Entity = {
      id: 2,
      kind: 'obstacle_air',
      x: 180,
      y: -75,
      width: 64,
      height: 64,
      radius: 32,
      breakable: true,
      consumed: false,
      phase: 0,
    }
    const surfaceObs: Entity = {
      id: 3,
      kind: 'obstacle_surface',
      x: 340,
      y: -10,
      width: 96,
      height: 96,
      radius: 44,
      breakable: false,
      consumed: false,
      phase: 0,
    }

    const res = resolveMechanicInteractions(player, [wave, nearObs, surfaceObs], params, FIXED_DT)
    expect(res.triggered).toContain('shockwave_ring')
    expect(res.newShockwaves.length).toBe(2)
    expect(res.smashedObstacles.length).toBe(2)
    expect(nearObs.consumed).toBe(true)
    expect(surfaceObs.consumed).toBe(true)
    expect(player.bones).toBe(9) // 3 保底 + 2×3 震碎障碍
    expect(player.speedBoostTimer).toBeGreaterThan(0)
    expect(player.invincibleTimer).toBeGreaterThan(0)
  })

  it('buoyancy_zone 标记处于高浮力介质区', () => {
    const params = { ...DEFAULT_PHYSICS_PARAMS }
    const player = createInitialPlayerState(params)
    player.y = 260
    const zone = createMechanicEntity(1, 'buoyancy_zone', 0, DEMO_WORLDS[0]!)

    const res = resolveMechanicInteractions(player, [zone], params, FIXED_DT)
    expect(res.inBuoyancyZone).toBe(true)
  })
})

describe('去柱墙化模组生成器', () => {
  it('连续生成 12 个模组涵盖全部三类且无同 x 上下封死柱墙', () => {
    const state = createTestState()
    const seenTypes = new Set<string>()
    for (let i = 0; i < 12; i++) {
      seenTypes.add(generateLevelChunk(state))
    }

    expect(seenTypes.has('scatter_arc')).toBe(true)
    expect(seenTypes.has('surface_choice')).toBe(true)
    expect(seenTypes.has('mechanic_showcase')).toBe(true)

    const airObs = state.entities.filter((e) => e.kind === 'obstacle_air')
    const waterObs = state.entities.filter((e) => e.kind === 'obstacle_water')
    for (const a of airObs) {
      for (const w of waterObs) {
        expect(Math.abs(a.x - w.x)).toBeGreaterThan(120)
      }
    }
  })
})
