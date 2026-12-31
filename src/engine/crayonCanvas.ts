import {
  STAGE_HEIGHT,
  STAGE_WIDTH,
  WATER_SURFACE_Y,
  WORLD_BOTTOM_Y,
  XIAOHE_MAGNET_RADIUS,
} from '@/engine/constants'
import { getCameraWorldBounds, worldToScreen, type InterpolatedCamera } from '@/engine/camera'
import type { SpriteAtlasManager } from '@/engine/spriteAtlas'
import type {
  EngineState,
  Entity,
  PlayerState,
  WorldConfig,
} from '@/engine/types'

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t))
}

/** 计算给定世界 x 与时间的动态波浪面高度 */
export function sampleWaveHeight(worldX: number, elapsedSec: number, ampScale = 1): number {
  return (
    Math.sin(worldX * 0.0042 + elapsedSec * 2.1) * 14 * ampScale +
    Math.sin(worldX * 0.011 - elapsedSec * 1.4) * 5 * ampScale
  )
}

/**
 * 原生 Canvas 2D 蜡笔手账渲染器：
 * - 离屏预烘焙干刷纸纹 pattern，主循环零实时 filter
 * - 支持亮/暗背景双版本官方精灵自动切换
 * - 支持极高空水面方位蜡笔标尺与 reducedMotion 降级
 */
export class CrayonRenderer {
  private grainPattern: CanvasPattern | null = null
  private grainReady = false

  constructor(private readonly atlas: SpriteAtlasManager) {}

  private ensureGrainPattern(ctx: CanvasRenderingContext2D) {
    if (this.grainReady) return
    this.grainReady = true
    try {
      const size = 96
      const offscreen =
        typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(size, size)
          : document.createElement('canvas')
      offscreen.width = size
      offscreen.height = size
      const octx = offscreen.getContext('2d') as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null
      if (!octx) return

      for (let i = 0; i < 650; i++) {
        const x = (i * 73) % size
        const y = (i * 37 + Math.floor(i / 7) * 19) % size
        const alpha = (i % 5 === 0 ? 0.055 : 0.025)
        octx.fillStyle = i % 2 === 0 ? `rgba(54, 40, 32, ${alpha})` : `rgba(255, 253, 248, ${alpha})`
        octx.fillRect(x, y, i % 3 === 0 ? 2 : 1, 1)
      }
      this.grainPattern = ctx.createPattern(offscreen as CanvasImageSource, 'repeat')
    } catch {
      this.grainPattern = null
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    state: EngineState,
    cam: InterpolatedCamera,
    alpha: number,
    reducedMotion: boolean,
  ) {
    this.ensureGrainPattern(ctx)
    const { world, player, elapsedSec } = state
    const palette = world.palette
    const bounds = getCameraWorldBounds(cam)

    ctx.save()
    // 1. 逻辑视口天空渐变底色
    const skyGrad = ctx.createLinearGradient(0, 0, 0, STAGE_HEIGHT)
    skyGrad.addColorStop(0, palette.skyTop)
    skyGrad.addColorStop(0.68, palette.skyBottom)
    skyGrad.addColorStop(1, palette.waveBack)
    ctx.fillStyle = skyGrad
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT)

    // 2. 视差太阳与手绘纸云
    this.drawSkyBackdrop(ctx, world, cam, elapsedSec)

    // 3. 介质层（后浪、主介质填充、前浪手绘蜡笔波浪线）
    this.drawWaterLayers(ctx, world, cam, bounds, elapsedSec, reducedMotion)

    // 4. 实体渲染（机关、骨头币、障碍、伙伴气泡）
    for (const entity of state.entities) {
      if (entity.consumed) continue
      if (entity.x + entity.width < bounds.left - 120 || entity.x - entity.width > bounds.right + 120) {
        continue
      }
      this.drawEntity(ctx, entity, world, cam, elapsedSec, reducedMotion)
    }

    // 5. 扩音声波特效
    for (const wave of state.shockwaves) {
      const p = worldToScreen(cam, wave.x, wave.y)
      const ratio = 1 - wave.life / wave.maxLife
      ctx.save()
      ctx.strokeStyle = wave.color
      ctx.globalAlpha = Math.max(0, (1 - ratio) * 0.85)
      ctx.lineWidth = 8 * cam.zoom
      ctx.setLineDash([22, 10])
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, wave.radius * cam.zoom, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // 6. 玩家角色（含三伙伴官方原图图层拼贴）
    const px = lerp(player.prevX, player.x, alpha)
    const py = lerp(player.prevY, player.y, alpha)
    this.drawPlayer(ctx, player, px, py, world, cam, elapsedSec, reducedMotion)

    // 7. 粒子池
    this.drawParticles(ctx, state, cam)

    // 8. 连击与事件飘字
    this.drawFloatingTexts(ctx, state, cam)

    // 9. 干刷纸纹轻覆层
    if (this.grainPattern) {
      ctx.save()
      ctx.globalAlpha = 0.55
      ctx.fillStyle = this.grainPattern
      ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT)
      ctx.restore()
    }

    // 10. 极高空时底缘水面方位蜡笔标尺
    const waterScreen = worldToScreen(cam, cam.x, WATER_SURFACE_Y)
    if (waterScreen.sy > STAGE_HEIGHT - 16) {
      this.drawWaterIndicator(ctx, py, world, player.vy)
    }

    ctx.restore()
  }

  private drawSkyBackdrop(
    ctx: CanvasRenderingContext2D,
    world: WorldConfig,
    cam: InterpolatedCamera,
    elapsedSec: number,
  ) {
    // 右上暖阳（官方太阳贴纸或蜡笔圆盘降级）
    const sunX = STAGE_WIDTH * 0.82 - ((cam.x * 0.015) % 240)
    const sunY = STAGE_HEIGHT * 0.17
    const drewSun = this.atlas.drawSprite(
      ctx,
      'item-official-sun',
      elapsedSec,
      sunX,
      sunY,
      118,
      world.palette.skyTop,
      { alpha: 0.9 },
    )
    if (!drewSun) {
      ctx.save()
      ctx.fillStyle = world.palette.accent
      ctx.globalAlpha = 0.45
      ctx.beginPath()
      ctx.arc(sunX, sunY, 54, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 视差纸云
    ctx.save()
    ctx.fillStyle = 'rgba(255, 253, 248, 0.72)'
    ctx.strokeStyle = world.palette.ink
    ctx.lineWidth = 3
    for (let i = 0; i < 6; i++) {
      const span = STAGE_WIDTH + 460
      const baseX = ((i * 340 - cam.x * 0.08) % span + span) % span - 230
      const baseY = 95 + (i % 3) * 85 - Math.max(-140, Math.min(80, cam.y * 0.08))
      ctx.globalAlpha = 0.65
      ctx.beginPath()
      ctx.ellipse(baseX, baseY, 74, 28, 0, 0, Math.PI * 2)
      ctx.ellipse(baseX - 36, baseY + 6, 40, 22, 0, 0, Math.PI * 2)
      ctx.ellipse(baseX + 38, baseY + 8, 42, 20, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 0.16
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawWaterLayers(
    ctx: CanvasRenderingContext2D,
    world: WorldConfig,
    cam: InterpolatedCamera,
    bounds: { left: number; right: number; top: number; bottom: number },
    elapsedSec: number,
    reducedMotion: boolean,
  ) {
    const waveAmp = reducedMotion ? 0.35 : 1
    const step = 48
    const startX = Math.floor(bounds.left / step) * step - step
    const endX = bounds.right + step * 2

    // 后层波浪
    ctx.save()
    ctx.beginPath()
    const firstBack = worldToScreen(
      cam,
      startX,
      WATER_SURFACE_Y - 12 + sampleWaveHeight(startX + 160, elapsedSec * 0.7, waveAmp * 0.8),
    )
    ctx.moveTo(firstBack.sx, STAGE_HEIGHT + 40)
    ctx.lineTo(firstBack.sx, firstBack.sy)
    for (let wx = startX; wx <= endX; wx += step) {
      const wy = WATER_SURFACE_Y - 12 + sampleWaveHeight(wx + 160, elapsedSec * 0.7, waveAmp * 0.8)
      const pt = worldToScreen(cam, wx, wy)
      ctx.lineTo(pt.sx, pt.sy)
    }
    ctx.lineTo(STAGE_WIDTH + 60, STAGE_HEIGHT + 40)
    ctx.closePath()
    ctx.fillStyle = world.palette.waveBack
    ctx.fill()
    ctx.restore()

    // 主介质渐变填充（前浪）
    const waterTopScreen = worldToScreen(cam, cam.x, WATER_SURFACE_Y)
    const waterGrad = ctx.createLinearGradient(0, Math.max(0, waterTopScreen.sy - 20), 0, STAGE_HEIGHT)
    waterGrad.addColorStop(0, world.palette.waveFront)
    waterGrad.addColorStop(1, world.palette.waterDeep)

    ctx.save()
    ctx.beginPath()
    const firstFront = worldToScreen(
      cam,
      startX,
      WATER_SURFACE_Y + sampleWaveHeight(startX, elapsedSec, waveAmp),
    )
    ctx.moveTo(firstFront.sx, STAGE_HEIGHT + 60)
    ctx.lineTo(firstFront.sx, firstFront.sy)
    for (let wx = startX; wx <= endX; wx += step) {
      const wy = WATER_SURFACE_Y + sampleWaveHeight(wx, elapsedSec, waveAmp)
      const pt = worldToScreen(cam, wx, wy)
      ctx.lineTo(pt.sx, pt.sy)
    }
    ctx.lineTo(STAGE_WIDTH + 60, STAGE_HEIGHT + 60)
    ctx.closePath()
    ctx.fillStyle = waterGrad
    ctx.fill()

    // 手绘蜡笔波浪描边
    ctx.beginPath()
    for (let wx = startX; wx <= endX; wx += step) {
      const wy = WATER_SURFACE_Y + sampleWaveHeight(wx, elapsedSec, waveAmp)
      const pt = worldToScreen(cam, wx, wy)
      if (wx === startX) ctx.moveTo(pt.sx, pt.sy)
      else ctx.lineTo(pt.sx, pt.sy)
    }
    ctx.strokeStyle = world.palette.ink
    ctx.globalAlpha = 0.45
    ctx.lineWidth = Math.max(3, 4.5 * cam.zoom)
    ctx.lineCap = 'round'
    ctx.setLineDash([42, 4, 24, 3])
    ctx.stroke()
    ctx.restore()

    // 底部硬边界蜡笔警示床线（+750）
    const floorScreen = worldToScreen(cam, cam.x, WORLD_BOTTOM_Y)
    if (floorScreen.sy < STAGE_HEIGHT + 40) {
      ctx.save()
      ctx.fillStyle = 'rgba(54, 40, 32, 0.16)'
      ctx.fillRect(0, floorScreen.sy, STAGE_WIDTH, STAGE_HEIGHT - floorScreen.sy + 20)
      ctx.strokeStyle = world.palette.ink
      ctx.globalAlpha = 0.55
      ctx.lineWidth = 4
      ctx.setLineDash([28, 12])
      ctx.beginPath()
      ctx.moveTo(0, floorScreen.sy)
      ctx.lineTo(STAGE_WIDTH, floorScreen.sy)
      ctx.stroke()
      ctx.restore()
    }
  }

  private drawEntity(
    ctx: CanvasRenderingContext2D,
    entity: Entity,
    world: WorldConfig,
    cam: InterpolatedCamera,
    elapsedSec: number,
    reducedMotion: boolean,
  ) {
    const bob = reducedMotion ? 0 : Math.sin(elapsedSec * 3.2 + entity.phase) * 6
    const p = worldToScreen(cam, entity.x, entity.y + bob)
    const sizeScale = cam.zoom * (entity.visualScale ?? 1)
    const bgHex = entity.y >= WATER_SURFACE_Y ? world.palette.waveFront : world.palette.skyBottom

    if (entity.kind === 'coin' || entity.kind === 'golden_coin') {
      const spriteId = entity.kind === 'golden_coin' ? 'item-golden-bone' : 'item-bone-biscuit'
      const drawSize = (entity.kind === 'golden_coin' ? 68 : 48) * sizeScale
      const drew = this.atlas.drawSprite(ctx, spriteId, elapsedSec, p.sx, p.sy, drawSize, bgHex)
      if (!drew) {
        ctx.save()
        ctx.fillStyle = entity.kind === 'golden_coin' ? '#F5D47A' : '#FFFDF8'
        ctx.strokeStyle = world.palette.ink
        ctx.lineWidth = 3 * cam.zoom
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, entity.radius * cam.zoom, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
      return
    }

    if (entity.kind === 'partner_bubble') {
      const r = entity.radius * sizeScale
      ctx.save()
      ctx.fillStyle = 'rgba(255, 253, 248, 0.78)'
      ctx.strokeStyle =
        entity.partnerType === 'xiaohe'
          ? '#F08A4B'
          : entity.partnerType === 'zhangtianzhong'
            ? '#1E6B69'
            : '#E57A9E'
      ctx.lineWidth = 4 * cam.zoom
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()

      const spriteId =
        entity.partnerType === 'xiaohe'
          ? 'partner-xiaohe'
          : entity.partnerType === 'zhangtianzhong'
            ? 'partner-zhangtianzhong'
            : 'partner-xiuzhen'
      this.atlas.drawSprite(ctx, spriteId, elapsedSec, p.sx, p.sy, r * 1.48, '#FFFDF8')
      return
    }

    if (entity.kind === 'mechanic') {
      this.drawMechanic(ctx, entity, world, cam, p.sx, p.sy, elapsedSec)
      return
    }

    // 障碍物（空中 / 水下 / 表面巨障）
    const drawSize = Math.max(entity.width, entity.height) * sizeScale
    const spriteId = entity.spriteId ?? world.obstacleAirSprite
    const drew = this.atlas.drawSprite(ctx, spriteId, elapsedSec, p.sx, p.sy, drawSize, bgHex)
    if (!drew) {
      ctx.save()
      ctx.fillStyle = entity.kind === 'obstacle_surface' ? '#D96B43' : '#7B6655'
      ctx.strokeStyle = world.palette.ink
      ctx.lineWidth = 3.5 * cam.zoom
      ctx.beginPath()
      ctx.roundRect(
        p.sx - (entity.width * cam.zoom) / 2,
        p.sy - (entity.height * cam.zoom) / 2,
        entity.width * cam.zoom,
        entity.height * cam.zoom,
        14 * cam.zoom,
      )
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }

  private drawMechanic(
    ctx: CanvasRenderingContext2D,
    entity: Entity,
    world: WorldConfig,
    cam: InterpolatedCamera,
    sx: number,
    sy: number,
    elapsedSec: number,
  ) {
    const w = entity.width * cam.zoom
    const h = entity.height * cam.zoom
    ctx.save()

    switch (entity.mechanicType) {
      case 'bounce_pad': {
        ctx.fillStyle = world.palette.accent
        ctx.strokeStyle = world.palette.ink
        ctx.lineWidth = 4 * cam.zoom
        ctx.beginPath()
        ctx.ellipse(sx, sy, w * 0.52, h * 0.45, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        if (entity.spriteId) {
          this.atlas.drawSprite(ctx, entity.spriteId, elapsedSec, sx, sy - 6 * cam.zoom, w * 0.9, world.palette.waveFront)
        }
        break
      }
      case 'speed_boost': {
        ctx.fillStyle = '#6ECAC2'
        ctx.strokeStyle = world.palette.ink
        ctx.lineWidth = 3.5 * cam.zoom
        ctx.beginPath()
        ctx.roundRect(sx - w / 2, sy - h / 2, w, h, 14 * cam.zoom)
        ctx.fill()
        ctx.stroke()
        // 前进箭头
        ctx.strokeStyle = '#FFFDF8'
        ctx.lineWidth = 4 * cam.zoom
        for (let i = -1; i <= 1; i++) {
          const ax = sx + i * (w * 0.24) + ((elapsedSec * 40) % 18) - 9
          ctx.beginPath()
          ctx.moveTo(ax - 8 * cam.zoom, sy - 10 * cam.zoom)
          ctx.lineTo(ax + 6 * cam.zoom, sy)
          ctx.lineTo(ax - 8 * cam.zoom, sy + 10 * cam.zoom)
          ctx.stroke()
        }
        break
      }
      case 'updraft_column': {
        const grad = ctx.createLinearGradient(sx, sy + h / 2, sx, sy - h / 2)
        grad.addColorStop(0, 'rgba(255, 253, 248, 0.08)')
        grad.addColorStop(0.5, 'rgba(255, 253, 248, 0.36)')
        grad.addColorStop(1, 'rgba(255, 253, 248, 0.05)')
        ctx.fillStyle = grad
        ctx.fillRect(sx - w / 2, sy - h / 2, w, h)
        ctx.strokeStyle = 'rgba(255, 253, 248, 0.65)'
        ctx.lineWidth = 3 * cam.zoom
        ctx.setLineDash([18, 16])
        for (let i = -1; i <= 1; i++) {
          const lx = sx + i * (w * 0.26)
          const offset = (elapsedSec * 120) % 34
          ctx.beginPath()
          ctx.moveTo(lx, sy + h / 2 - offset)
          ctx.lineTo(lx, sy - h / 2)
          ctx.stroke()
        }
        break
      }
      case 'aerial_ring': {
        ctx.strokeStyle = '#F5D47A'
        ctx.lineWidth = 10 * cam.zoom
        ctx.beginPath()
        ctx.ellipse(sx, sy, w * 0.32, h * 0.48, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.strokeStyle = world.palette.ink
        ctx.lineWidth = 2.5 * cam.zoom
        ctx.stroke()
        break
      }
      case 'shockwave_ring': {
        ctx.fillStyle = '#F08A4B'
        ctx.strokeStyle = world.palette.ink
        ctx.lineWidth = 3.5 * cam.zoom
        ctx.beginPath()
        ctx.arc(sx, sy, entity.radius * 0.72 * cam.zoom, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        this.atlas.drawSprite(
          ctx,
          'item-werwer-megaphone',
          elapsedSec,
          sx,
          sy,
          entity.radius * 1.4 * cam.zoom,
          world.palette.skyBottom,
        )
        break
      }
      case 'buoyancy_zone': {
        ctx.fillStyle = 'rgba(110, 202, 194, 0.32)'
        ctx.strokeStyle = '#1E6B69'
        ctx.lineWidth = 3 * cam.zoom
        ctx.setLineDash([14, 10])
        ctx.beginPath()
        ctx.roundRect(sx - w / 2, sy - h / 2, w, h, 28 * cam.zoom)
        ctx.fill()
        ctx.stroke()
        break
      }
    }

    ctx.restore()
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    worldX: number,
    worldY: number,
    world: WorldConfig,
    cam: InterpolatedCamera,
    elapsedSec: number,
    reducedMotion: boolean,
  ) {
    const p = worldToScreen(cam, worldX, worldY)
    const bgHex = worldY >= WATER_SURFACE_Y ? world.palette.waveFront : world.palette.skyBottom

    // 无敌闪烁效果
    let alpha = 1
    if (player.invincibleTimer > 0 && !reducedMotion) {
      alpha = Math.floor(elapsedSec * 16) % 2 === 0 ? 0.45 : 1
    }

    // 蓄力环
    if (player.charge > 0.08 && player.activePartner === null) {
      ctx.save()
      ctx.strokeStyle = player.charge > 0.75 ? '#F08A4B' : '#F5D47A'
      ctx.globalAlpha = 0.75
      ctx.lineWidth = (4 + player.charge * 5) * cam.zoom
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, (44 + player.charge * 20) * cam.zoom, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * player.charge)
      ctx.stroke()
      ctx.restore()
    }

    // 小河吸金风场指示圈
    if (player.activePartner === 'xiaohe') {
      ctx.save()
      ctx.strokeStyle = 'rgba(245, 212, 122, 0.55)'
      ctx.lineWidth = 3 * cam.zoom
      ctx.setLineDash([16, 14])
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, XIAOHE_MAGNET_RADIUS * cam.zoom, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    const baseSize = 118 * cam.zoom
    const drawOpts = {
      rotation: player.rotation,
      scaleX: player.scaleX,
      scaleY: player.scaleY,
      alpha,
    }

    // 伙伴合体图层拼贴渲染
    if (player.activePartner === 'xiaohe') {
      this.atlas.drawSprite(ctx, 'partner-xiaohe', elapsedSec, p.sx, p.sy + 6 * cam.zoom, baseSize * 1.28, bgHex, drawOpts)
      this.atlas.drawSprite(ctx, 'duodong-launch', elapsedSec, p.sx + 6 * cam.zoom, p.sy - 20 * cam.zoom, baseSize * 0.78, bgHex, drawOpts)
      return
    }
    if (player.activePartner === 'zhangtianzhong') {
      this.atlas.drawSprite(ctx, 'partner-zhangtianzhong', elapsedSec, p.sx + 10 * cam.zoom, p.sy + 4 * cam.zoom, baseSize * 1.15, bgHex, {
        ...drawOpts,
        rotation: player.rotation + Math.PI * 0.42,
      })
      this.atlas.drawSprite(ctx, 'duodong-goggles-swim', elapsedSec, p.sx - 10 * cam.zoom, p.sy - 8 * cam.zoom, baseSize * 0.85, bgHex, drawOpts)
      return
    }
    if (player.activePartner === 'xiuzhen') {
      this.atlas.drawSprite(ctx, 'item-official-unicorn-float', elapsedSec, p.sx, p.sy + 18 * cam.zoom, baseSize * 1.22, bgHex, { alpha })
      this.atlas.drawSprite(ctx, 'duo-xiuzhen-duodong', elapsedSec, p.sx, p.sy - 6 * cam.zoom, baseSize * 1.15, bgHex, drawOpts)
      return
    }

    // 常态按六态绑定多栋官方精灵
    let spriteId = 'duodong-swim'
    if (player.hurtTimer > 0) {
      spriteId = 'duodong-hurt'
    } else if (player.motionState === 'diving_charge' || player.motionState === 'dive_momentum') {
      spriteId = 'duodong-goggles-swim'
    } else if (player.motionState === 'water_launch') {
      spriteId = 'duodong-launch'
    } else if (player.motionState === 'ear_glide') {
      spriteId = 'duodong-glide'
    }

    const drew = this.atlas.drawSprite(ctx, spriteId, elapsedSec, p.sx, p.sy, baseSize, bgHex, drawOpts)
    if (!drew) {
      // 精灵未就绪时的蜡笔圆头小狗占位
      ctx.save()
      ctx.translate(p.sx, p.sy)
      ctx.rotate(player.rotation)
      ctx.scale(player.scaleX, player.scaleY)
      ctx.globalAlpha = alpha
      ctx.fillStyle = '#E8B87D'
      ctx.strokeStyle = world.palette.ink
      ctx.lineWidth = 4 * cam.zoom
      ctx.beginPath()
      ctx.arc(0, 0, player.radius * cam.zoom, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    state: EngineState,
    cam: InterpolatedCamera,
  ) {
    ctx.save()
    for (const pt of state.particles) {
      const p = worldToScreen(cam, pt.x, pt.y)
      const ratio = Math.max(0, pt.life / pt.maxLife)
      ctx.globalAlpha = pt.alpha * ratio
      ctx.fillStyle = pt.color
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, pt.size * cam.zoom * (pt.kind === 'bubble' ? 1.15 - ratio * 0.25 : ratio + 0.35), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawFloatingTexts(
    ctx: CanvasRenderingContext2D,
    state: EngineState,
    cam: InterpolatedCamera,
  ) {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const ft of state.floatingTexts) {
      const p = worldToScreen(cam, ft.x, ft.y)
      const ratio = Math.max(0, ft.life / ft.maxLife)
      ctx.globalAlpha = Math.min(1, ratio * 1.4)
      ctx.font = `700 ${Math.round(30 * ft.scale * cam.zoom)}px "BeagleDisplay", "PingFang SC", sans-serif`
      ctx.lineWidth = 6
      ctx.strokeStyle = '#FFFDF8'
      ctx.strokeText(ft.text, p.sx, p.sy)
      ctx.fillStyle = ft.color
      ctx.fillText(ft.text, p.sx, p.sy)
    }
    ctx.restore()
  }

  private drawWaterIndicator(
    ctx: CanvasRenderingContext2D,
    playerY: number,
    world: WorldConfig,
    vy: number,
  ) {
    const meters = Math.max(0, Math.round(-playerY / 10))
    const label = vy > 120 ? `落回水面 ↓ ${meters}m` : `距水面 ${meters}m`
    ctx.save()
    const cx = STAGE_WIDTH * 0.5
    const cy = STAGE_HEIGHT - 36
    ctx.fillStyle = 'rgba(255, 253, 248, 0.88)'
    ctx.strokeStyle = world.palette.ink
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(cx - 108, cy - 20, 216, 40, 20)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = world.palette.ink
    ctx.font = '700 18px "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, cx, cy)
    ctx.restore()
  }
}
