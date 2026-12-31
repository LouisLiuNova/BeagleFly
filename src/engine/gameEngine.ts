import {
  DEFAULT_PHYSICS_PARAMS,
  HUD_SYNC_INTERVAL_MS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  WATER_SURFACE_Y,
  clonePhysicsParams,
} from '@/engine/constants'
import { resolveEntityCollisions } from '@/engine/collision'
import { createCameraState, getInterpolatedCamera, triggerCameraShake, updateCamera } from '@/engine/camera'
import { CrayonRenderer, sampleWaveHeight } from '@/engine/crayonCanvas'
import { FixedStepLoop } from '@/engine/gameLoop'
import { InputController } from '@/engine/input'
import { createInitialPlayerState, stepPlayerPhysics } from '@/engine/physics'
import { SpriteAtlasManager } from '@/engine/spriteAtlas'
import type {
  EngineState,
  HudSnapshot,
  PhysicsParams,
  WorldConfig,
} from '@/engine/types'
import { publishHudSnapshot } from '@/stores/useGameBridge'

/** M1-2 默认海滩世界占位（M1-4 会切换至 src/data/worlds.ts 的完整配置） */
const DEFAULT_BEACH_WORLD: WorldConfig = {
  id: 'W01',
  name: '夏日撒欢海滩',
  subtitle: '奶油晴空 · 薄荷清凉海浪',
  tier: 'beagle',
  palette: {
    skyTop: '#EBF4F2',
    skyBottom: '#FBF4E4',
    waveBack: '#CBE6DE',
    waveFront: '#9FD4C7',
    waterDeep: '#4B8E89',
    ink: '#362820',
    accent: '#F0C65A',
    bubbleColor: '#FFFDF8',
  },
  primaryMechanic: 'bounce_pad',
  mechanicLabel: '泳圈弹性跳台',
  obstacleAirSprite: 'item-official-butterfly',
  obstacleWaterSprite: 'item-slipper-duodong',
  obstacleSurfaceSprite: 'item-warning-sign',
  coinMultiplier: 1.0,
  physicsScale: {
    gravity: 1,
    buoyancy: 1,
    speed: 1,
  },
}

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

  mount(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.resizeCanvas()
    this.input.attach(canvas)
    void this.atlas.loadManifest().then(() => {
      this.atlas.preload(PRELOAD_SPRITES)
    })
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

  protected onAfterReset() {
    // 子类/扩展点用于重置关卡与机关
  }

  protected stepWorldExtras(dt: number) {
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
        this.pushEventText(`丝滑入水 ×${combo}`, '#1E6B69', 1.2)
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
