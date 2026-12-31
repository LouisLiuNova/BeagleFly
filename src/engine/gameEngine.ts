import {
  DEFAULT_PHYSICS_PARAMS,
  HUD_SYNC_INTERVAL_MS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  WATER_SURFACE_Y,
  clonePhysicsParams,
} from '@/engine/constants'
import { DEMO_WORLDS, getDemoWorldById } from '@/data/worlds'
import { createCameraState, getInterpolatedCamera, triggerCameraShake, updateCamera } from '@/engine/camera'
import { resolveEntityCollisions } from '@/engine/collision'
import { CrayonRenderer, sampleWaveHeight } from '@/engine/crayonCanvas'
import { FixedStepLoop } from '@/engine/gameLoop'
import { InputController } from '@/engine/input'
import { createMechanicEntity, ensureChunksAhead } from '@/engine/levelGenerator'
import { resolveMechanicInteractions } from '@/engine/mechanics'
import { createInitialPlayerState, stepPlayerPhysics } from '@/engine/physics'
import { SpriteAtlasManager } from '@/engine/spriteAtlas'
import type {
  EngineState,
  HudSnapshot,
  MechanicType,
  PartnerType,
  PhysicsParams,
  WorldConfig,
} from '@/engine/types'
import { publishHudSnapshot } from '@/stores/useGameBridge'

const DEFAULT_BEACH_WORLD: WorldConfig = DEMO_WORLDS[0]!

const PRELOAD_SPRITES = [
  'duodong-swim',
  'duodong-goggles-swim',
  'duodong-launch',
  'duodong-glide',
  'duodong-hurt',
  'partner-xiaohe',
  'partner-zhangtianzhong',
  'partner-xiuzhen',
  'duo-xiuzhen-duodong',
  'item-official-sun',
  'item-official-unicorn-float',
  'item-bone-biscuit',
  'item-golden-bone',
  'item-werwer-megaphone',
  'item-slipper-duodong',
  'item-warning-sign',
  'item-official-butterfly',
  'item-official-coffee-cup',
  'item-official-blue-bowl',
  'item-bath-loofah',
  'item-elizabeth-cone',
  'item-cup-duodong',
  'partner-xiaohe-ducks',
  'partner-xiuzhen-watermelon',
  'partner-zhangtianzhong-float',
  'npc-lipu-sleep',
  'npc-lipu-shower',
  'ee-luxury-chandelier',
  'ee-luxury-sofa',
]

export class BeagleFlyEngine {
  protected state: EngineState
  protected params: PhysicsParams
  protected readonly input = new InputController()
  protected readonly atlas = new SpriteAtlasManager()
  protected readonly renderer: CrayonRenderer
  private readonly loop: FixedStepLoop
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null
  private lastHudSyncMs = 0
  private hitstopTimer = 0
  private reducedMotion = false
  private motionMediaQuery: MediaQueryList | null = null

  private handleMotionChange = (ev: MediaQueryListEvent) => {
    this.reducedMotion = ev.matches
  }

  constructor(initialWorld: WorldConfig = DEFAULT_BEACH_WORLD, initialParams?: Partial<PhysicsParams>) {
    this.params = {
      ...clonePhysicsParams(DEFAULT_PHYSICS_PARAMS),
      ...initialParams,
    }
    this.state = this.createFreshState(initialWorld)
    this.renderer = new CrayonRenderer(this.atlas)
    this.loop = new FixedStepLoop(
      (dt, nowMs) => this.step(dt, nowMs),
      (alpha, fps) => this.render(alpha, fps),
    )

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
      this.reducedMotion = this.motionMediaQuery.matches
      this.motionMediaQuery.addEventListener('change', this.handleMotionChange)
    }
  }

  protected createFreshState(world: WorldConfig): EngineState {
    const player = createInitialPlayerState(this.params)
    return {
      phase: 'playing',
      world,
      elapsedSec: 0,
      player,
      camera: createCameraState(player.x, player.y),
      entities: [],
      particles: [],
      floatingTexts: [],
      shockwaves: [],
      nextEntityId: 1,
      nextChunkX: 560,
      lastSafeLandingX: 0,
      lastPartnerSpawnX: 0,
      chunkCount: 0,
      fps: 60,
      lastEventText: '',
      lastEventSeq: 0,
    }
  }

  mount(canvas: HTMLCanvasElement, inputTarget: HTMLElement = canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.resizeCanvas()
    this.input.attach(inputTarget)
    void this.atlas.loadManifest().then(() => {
      this.atlas.preload(PRELOAD_SPRITES)
    })
    ensureChunksAhead(this.state)
    this.emitHud(true)
    this.loop.start()
  }

  resizeCanvas() {
    if (!this.canvas || !this.ctx) return
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2)
    this.canvas.width = Math.round(STAGE_WIDTH * dpr)
    this.canvas.height = Math.round(STAGE_HEIGHT * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  destroy() {
    this.loop.stop()
    this.input.detach()
    if (this.motionMediaQuery) {
      this.motionMediaQuery.removeEventListener('change', this.handleMotionChange)
      this.motionMediaQuery = null
    }
    this.canvas = null
    this.ctx = null
  }

  pause() {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused'
      this.emitHud(true)
    }
  }

  resume() {
    if (this.state.phase === 'paused') {
      this.state.phase = 'playing'
      this.emitHud(true)
    }
  }

  togglePause() {
    if (this.state.phase === 'playing') this.pause()
    else if (this.state.phase === 'paused') this.resume()
  }

  restart(world?: WorldConfig) {
    const nextWorld = world ?? this.state.world
    this.state = this.createFreshState(nextWorld)
    this.hitstopTimer = 0
    this.input.reset()
    this.onAfterReset()
    this.emitHud(true)
  }

  getParams(): PhysicsParams {
    return clonePhysicsParams(this.params)
  }

  applyPhysicsParams(partial: Partial<PhysicsParams>) {
    this.params = {
      ...this.params,
      ...partial,
    }
    this.state.player.maxHearts = Math.max(this.state.player.maxHearts, this.params.initialHearts)
    this.emitHud(true)
  }

  /** DEV：一键切换示范世界 */
  switchWorld(worldId: string) {
    this.state.world = getDemoWorldById(worldId)
    this.pushEventText(`切换：${this.state.world.name}`, '#1E6B69', 1.15)
    this.emitHud(true)
  }

  /** DEV：一键召唤或取消三大伙伴合体 */
  summonPartner(partner: PartnerType | null) {
    if (partner === null) {
      this.state.player.activePartner = null
      this.state.player.partnerTimer = 0
      this.emitHud(true)
      return
    }
    this.state.player.activePartner = partner
    this.state.player.partnerTimer = this.params.partnerDuration
    this.state.player.oxygen = this.params.oxygenMax
    this.state.player.glideStamina = this.params.glideMaxDuration
    this.state.player.rabbitJumpsLeft = 2
    if (partner === 'xiaohe') this.state.player.y = Math.min(this.state.player.y, -480)
    if (partner === 'zhangtianzhong') this.state.player.y = Math.max(this.state.player.y, 260)
    if (partner === 'xiuzhen') this.state.player.y = WATER_SURFACE_Y
    this.pushEventText(
      partner === 'xiaohe'
        ? 'DEV 召唤：小河'
        : partner === 'zhangtianzhong'
          ? 'DEV 召唤：张田中'
          : 'DEV 召唤：秀珍',
      '#1E6B69',
      1.15,
    )
    this.emitHud(true)
  }

  /** DEV：在前方视野投放任意 6 大机关原语 */
  spawnMechanicAhead(mechanicType: MechanicType) {
    const id = this.state.nextEntityId
    this.state.nextEntityId += 1
    const mechX = this.state.player.x + 260
    const entity = createMechanicEntity(id, mechanicType, mechX, this.state.world)
    this.state.entities.push(entity)
    if (mechanicType === 'shockwave_ring') {
      const obs1Id = this.state.nextEntityId++
      const obs2Id = this.state.nextEntityId++
      this.state.entities.push(
        {
          id: obs1Id,
          kind: 'obstacle_air',
          x: mechX + 210,
          y: -110,
          width: 78,
          height: 78,
          radius: 36,
          breakable: true,
          spriteId: this.state.world.obstacleAirSprite,
          consumed: false,
          phase: 0.3,
        },
        {
          id: obs2Id,
          kind: 'obstacle_surface',
          x: mechX + 360,
          y: WATER_SURFACE_Y - 12,
          width: 96,
          height: 94,
          radius: 44,
          breakable: true,
          spriteId: this.state.world.obstacleSurfaceSprite,
          consumed: false,
          phase: 0.7,
        },
      )
      this.pushEventText('投放：大喇叭清障 + 2 目标', '#B8481F', 1.0)
      return
    }
    this.pushEventText(`投放机关：${mechanicType}`, '#B8481F', 1.0)
  }

  /** DEV：无敌开关 */
  setDevGodMode(enabled: boolean) {
    this.state.player.devGodMode = enabled
    if (enabled) {
      this.state.player.oxygen = this.params.oxygenMax
      this.state.player.hearts = this.state.player.maxHearts
    }
    this.emitHud(true)
  }

  /** DEV：直接设置米数（同步推进 x 与生成器） */
  setDistanceMeters(meters: number) {
    const clamped = Math.max(0, meters)
    const targetX = clamped * this.params.pixelsPerMeter
    this.state.player.x = targetX
    this.state.player.prevX = targetX
    this.state.player.distanceMeters = clamped
    this.state.camera.x = targetX
    this.state.camera.prevX = targetX
    this.state.nextChunkX = targetX + 420
    this.state.lastSafeLandingX = targetX
    this.state.entities = []
    ensureChunksAhead(this.state)
    this.emitHud(true)
  }

  /** DEV：加满心心 */
  refillHearts() {
    this.state.player.hearts = this.state.player.maxHearts
    this.state.player.oxygen = this.params.oxygenMax
    this.state.player.glideStamina = this.params.glideMaxDuration
    this.emitHud(true)
  }

  protected onAfterReset() {
    ensureChunksAhead(this.state)
  }

  protected stepWorldExtras(dt: number) {
    // 动态补齐前方模组
    ensureChunksAhead(this.state)

    // 6 大机关物理原语交互
    const mech = resolveMechanicInteractions(
      this.state.player,
      this.state.entities,
      this.params,
      dt,
      this.state.world.coinMultiplier,
    )
    this.state.player.inUpdraft = mech.inUpdraft
    this.state.player.inBuoyancyZone = mech.inBuoyancyZone

    for (const trig of mech.triggered) {
      if (trig === 'bounce_pad') {
        this.pushEventText('弹射起飞！', '#B8481F', 1.15)
        this.spawnBurst(this.state.player.x, this.state.player.y + 18, '#F5D47A', 10)
        triggerCameraShake(this.state.camera, 6, 0.16)
      } else if (trig === 'speed_boost') {
        this.pushEventText('超级滑溜加速！', '#1E6B69', 1.15)
        this.spawnBurst(this.state.player.x, this.state.player.y, '#6ECAC2', 10)
      } else if (trig === 'aerial_ring') {
        this.pushEventText('穿环接力 +5', '#B8481F', 1.2)
        this.spawnBurst(this.state.player.x, this.state.player.y, '#F5D47A', 12)
      } else if (trig === 'shockwave_ring') {
        const smashedCount = mech.smashedObstacles.length
        this.pushEventText(
          smashedCount > 0 ? `WERWER! 震碎 ${smashedCount} 障碍 +${mech.bonusCoins}` : 'WERWER! 扩音声波 +3',
          '#B8481F',
          1.3,
        )
        this.spawnBurst(this.state.player.x, this.state.player.y, '#F08A4B', 16)
        this.spawnBurst(this.state.player.x, this.state.player.y, '#F5D47A', 12)
        triggerCameraShake(this.state.camera, 10, 0.24)
      }
    }
    for (const sw of mech.newShockwaves) {
      this.state.shockwaves.push(sw)
    }
    for (const smashed of mech.smashedObstacles) {
      this.spawnBurst(smashed.x, smashed.y, '#F08A4B', 8)
    }

    const col = resolveEntityCollisions(
      this.state.player,
      this.state.entities,
      this.params,
      dt,
      this.state.world.coinMultiplier,
    )

    if (col.partnerPicked) {
      const label =
        col.partnerPicked === 'xiaohe'
          ? '小河带你飞！'
          : col.partnerPicked === 'zhangtianzhong'
            ? '张田中深潜护体！'
            : '秀珍冲浪出发！'
      this.pushEventText(label, '#1E6B69', 1.25)
      this.spawnBurst(this.state.player.x, this.state.player.y, '#F5D47A', 14)
      triggerCameraShake(this.state.camera, 6, 0.16)
    }

    for (const smashed of col.smashedObstacles) {
      this.spawnBurst(smashed.x, smashed.y, '#F08A4B', 10)
      this.state.floatingTexts.push({
        x: smashed.x,
        y: smashed.y - 24,
        vy: -75,
        text: '+3 碎障碍',
        color: '#B8481F',
        life: 0.75,
        maxLife: 0.75,
        scale: 0.9,
      })
    }

    if (col.partnerShieldBroken) {
      this.pushEventText('伙伴替你挡刀啦！', '#B8481F', 1.2)
      this.spawnBurst(this.state.player.x, this.state.player.y, '#E57A9E', 14)
      triggerCameraShake(this.state.camera, 9, 0.22)
    } else if (col.damagedPlayer) {
      this.pushEventText('破防扣心！', '#A82727', 1.2)
      this.spawnBurst(this.state.player.x, this.state.player.y, '#FF8F8F', 12)
      triggerCameraShake(this.state.camera, 11, 0.26)
    }

    // 清理屏幕左侧过远实体
    const pruneX = this.state.player.x - 1000
    if (this.state.entities.length > 0) {
      this.state.entities = this.state.entities.filter(
        (entity) => !entity.consumed && entity.x > pruneX,
      )
    }
  }

  protected pushEventText(text: string, color = '#B8481F', scale = 1.0) {
    this.state.lastEventText = text
    this.state.lastEventSeq += 1
    this.state.floatingTexts.push({
      x: this.state.player.x,
      y: this.state.player.y - 64,
      vy: -90,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    })
  }

  protected spawnSplash(x: number, y: number, intensity = 0.6) {
    if (this.reducedMotion) return
    const count = Math.round(7 + intensity * 12)
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76
      const speed = (160 + Math.random() * 280) * (0.65 + intensity * 0.7)
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed + this.state.player.vx * 0.25,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 6 + Math.random() * 7,
        color: i % 3 === 0 ? '#FFFDF8' : this.state.world.palette.waveFront,
        alpha: 0.92,
        kind: 'splash',
        gravity: 780,
      })
    }
  }

  protected spawnBurst(x: number, y: number, color: string, count = 10) {
    if (this.reducedMotion) return
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3
      const speed = 120 + Math.random() * 220
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.38 + Math.random() * 0.25,
        maxLife: 0.63,
        size: 6 + Math.random() * 5,
        color,
        alpha: 0.95,
        kind: 'spark',
        gravity: 220,
      })
    }
  }

  private step(dt: number, nowMs: number) {
    if (this.state.phase !== 'playing') return

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt)
      return
    }

    this.state.elapsedSec += dt
    const inputSnap = this.input.consumeStepSnapshot()
    const waveY =
      WATER_SURFACE_Y +
      sampleWaveHeight(this.state.player.x, this.state.elapsedSec, this.reducedMotion ? 0.3 : 0.6)

    const events = stepPlayerPhysics(
      this.state.player,
      inputSnap,
      this.params,
      dt,
      nowMs,
      {
        waveSurfaceY: waveY,
        inBuoyancyZone: this.state.player.inBuoyancyZone,
        inUpdraft: this.state.player.inUpdraft,
      },
    )

    for (const ev of events) {
      if (ev.type === 'water_splash') {
        this.spawnSplash(this.state.player.x, waveY, ev.intensity ?? 0.6)
      } else if (ev.type === 'water_launch') {
        if ((ev.intensity ?? 0) > 0.65) {
          this.pushEventText('破水起飞！', '#B8481F', 1.15)
        }
        triggerCameraShake(this.state.camera, 5 * (ev.intensity ?? 0.5), 0.14)
      } else if (ev.type === 'dive_momentum') {
        const combo = ev.combo ?? 1
        this.pushEventText(`借势连潜 ×${combo}！`, '#1E6B69', 1.25)
        this.state.shockwaves.push({
          x: this.state.player.x,
          y: waveY,
          radius: 18,
          maxRadius: 190,
          color: '#6ECAC2',
          life: 0.38,
          maxLife: 0.38,
        })
        this.spawnBurst(this.state.player.x, waveY, '#F5D47A', 12)
        if (!this.reducedMotion) {
          this.hitstopTimer = 0.045
        }
        triggerCameraShake(this.state.camera, 7, 0.18)
      } else if (ev.type === 'oxygen_depleted') {
        this.pushEventText('憋不住啦！', '#A82727', 1.15)
        triggerCameraShake(this.state.camera, 10, 0.24)
      } else if (ev.type === 'bottom_hit') {
        this.pushEventText('触底反弹！', '#A82727', 1.1)
        triggerCameraShake(this.state.camera, 10, 0.24)
      } else if (ev.type === 'rabbit_jump') {
        this.spawnBurst(this.state.player.x, this.state.player.y + 24, '#F5D47A', 6)
      } else if (ev.type === 'partner_expired') {
        this.pushEventText('伙伴回窝啦~', '#57483D', 1.0)
      }
    }

    // 大耳滑翔风流粒子
    if (!this.reducedMotion && this.state.player.motionState === 'ear_glide' && Math.random() < 0.4) {
      this.state.particles.push({
        x: this.state.player.x - 18 + (Math.random() - 0.5) * 32,
        y: this.state.player.y + 8 + (Math.random() - 0.5) * 20,
        vx: -this.state.player.vx * 0.28 - 40,
        vy: 18 + Math.random() * 24,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
        size: 3 + Math.random() * 4,
        color: Math.random() < 0.65 ? '#FFFDF8' : '#6ECAC2',
        alpha: 0.6,
        kind: 'dust',
        gravity: -20,
      })
    }

    // 深潜气泡装饰
    if (!this.reducedMotion && this.state.player.y > WATER_SURFACE_Y + 24 && Math.random() < 0.35) {
      this.state.particles.push({
        x: this.state.player.x - 16 + (Math.random() - 0.5) * 26,
        y: this.state.player.y + (Math.random() - 0.5) * 20,
        vx: -this.state.player.vx * 0.18,
        vy: -70 - Math.random() * 80,
        life: 0.7 + Math.random() * 0.5,
        maxLife: 1.2,
        size: 4 + Math.random() * 5,
        color: this.state.world.palette.bubbleColor,
        alpha: 0.65,
        kind: 'bubble',
        gravity: -40,
      })
    }

    this.stepWorldExtras(dt)

    // 生命值归零结算
    if (this.state.player.hearts <= 0) {
      this.state.phase = 'gameover'
      this.emitHud(true)
      return
    }

    // 更新粒子
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const pt = this.state.particles[i]!
      pt.life -= dt
      if (pt.life <= 0) {
        this.state.particles.splice(i, 1)
        continue
      }
      pt.vy += pt.gravity * dt
      pt.x += pt.vx * dt
      pt.y += pt.vy * dt
    }

    // 更新飘字
    for (let i = this.state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.state.floatingTexts[i]!
      ft.life -= dt
      if (ft.life <= 0) {
        this.state.floatingTexts.splice(i, 1)
        continue
      }
      ft.y += ft.vy * dt
      ft.vy *= 0.94
    }

    // 更新声波圈
    for (let i = this.state.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.state.shockwaves[i]!
      sw.life -= dt
      if (sw.life <= 0) {
        this.state.shockwaves.splice(i, 1)
        continue
      }
      const progress = 1 - sw.life / sw.maxLife
      sw.radius = sw.maxRadius * progress
    }

    // 镜头跟随
    updateCamera(this.state.camera, this.state.player.x, this.state.player.y, this.params, dt)

    // 节流同步 HUD
    if (nowMs - this.lastHudSyncMs >= HUD_SYNC_INTERVAL_MS) {
      this.emitHud(false, nowMs)
    }
  }

  private render(alpha: number, fps: number) {
    this.state.fps = fps
    if (!this.ctx) return
    const cam = getInterpolatedCamera(this.state.camera, alpha, this.reducedMotion)
    this.renderer.render(this.ctx, this.state, cam, alpha, this.reducedMotion)
  }

  protected emitHud(force: boolean, nowMs = performance.now()) {
    if (!force && nowMs - this.lastHudSyncMs < HUD_SYNC_INTERVAL_MS) return
    this.lastHudSyncMs = nowMs
    const p = this.state.player
    const snap: HudSnapshot = {
      phase: this.state.phase,
      worldId: this.state.world.id,
      worldName: this.state.world.name,
      mechanicLabel: this.state.world.mechanicLabel,
      distanceMeters: Math.floor(p.distanceMeters),
      bones: p.bones,
      hearts: p.hearts,
      maxHearts: p.maxHearts,
      oxygenRatio: Math.max(0, Math.min(1, p.oxygen / this.params.oxygenMax)),
      glideRatio: Math.max(0, Math.min(1, p.glideStamina / this.params.glideMaxDuration)),
      chargeRatio: p.charge,
      motionState: p.motionState,
      diveCombo: p.diveCombo,
      maxDiveCombo: p.maxDiveCombo,
      maxAltitudeMeters: Math.round(p.maxAltitudeMeters),
      activePartner: p.activePartner,
      partnerTimer: Math.max(0, Number(p.partnerTimer.toFixed(1))),
      partnerMaxDuration: this.params.partnerDuration,
      speedBoostActive: p.speedBoostTimer > 0,
      devGodMode: p.devGodMode,
      fps: this.state.fps,
      isUnderwater: p.y > WATER_SURFACE_Y + 4,
      altitudeMeters: Math.max(0, Math.round(-p.y / this.params.pixelsPerMeter)),
      lastEventText: this.state.lastEventText,
      lastEventSeq: this.state.lastEventSeq,
    }
    publishHudSnapshot(snap)
  }
}
