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

    // 2. 视差太阳、背景层与官方动态背景小物件
    this.drawSkyBackdrop(ctx, world, cam, elapsedSec)
    this.drawBackdropProps(ctx, world, cam, elapsedSec, reducedMotion, 'sky')
    this.drawBackdropProps(ctx, world, cam, elapsedSec, reducedMotion, 'horizon')

    // 3. 介质层（后浪、主介质填充、前浪手绘蜡笔波浪线）
    this.drawWaterLayers(ctx, world, cam, bounds, elapsedSec, reducedMotion)
    this.drawBackdropProps(ctx, world, cam, elapsedSec, reducedMotion, 'water')

    // 4. 实体渲染（机关、骨头币、障碍、伙伴气泡）
    for (const entity of state.entities) {
      if (entity.consumed) continue
      if (entity.x + entity.width < bounds.left - 120 || entity.x - entity.width > bounds.right + 120) {
        continue
      }
      this.drawEntity(ctx, entity, world, cam, elapsedSec, reducedMotion)
    }

    // 5. 扩音声波特效（双环 + 橙金光晕 + WER! 短撇）
    for (const wave of state.shockwaves) {
      const p = worldToScreen(cam, wave.x, wave.y)
      const ratio = 1 - wave.life / wave.maxLife
      const fade = Math.max(0, 1 - ratio)
      ctx.save()
      ctx.fillStyle = wave.color
      ctx.globalAlpha = fade * 0.12
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, wave.radius * cam.zoom, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = wave.color
      ctx.globalAlpha = fade * 0.9
      ctx.lineWidth = Math.max(4, 10 * cam.zoom * fade + 3)
      ctx.setLineDash([24, 10])
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, wave.radius * cam.zoom, 0, Math.PI * 2)
      ctx.stroke()

      if (ratio < 0.72) {
        ctx.setLineDash([])
        ctx.font = `700 ${Math.round(28 * cam.zoom)}px "BeagleDisplay", "PingFang SC", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.lineWidth = 5
        ctx.strokeStyle = '#FFFDF8'
        ctx.strokeText('WER!', p.sx + wave.radius * cam.zoom * 0.65, p.sy - wave.radius * cam.zoom * 0.35)
        ctx.fillStyle = '#B8481F'
        ctx.fillText('WER!', p.sx + wave.radius * cam.zoom * 0.65, p.sy - wave.radius * cam.zoom * 0.35)
      }
      ctx.restore()
    }

    // 6. 落水前借势连潜靶圈提示 + 玩家角色（含三伙伴官方原图图层拼贴）
    const px = lerp(player.prevX, player.x, alpha)
    const py = lerp(player.prevY, player.y, alpha)
    if (
      player.activePartner === null &&
      py < WATER_SURFACE_Y - 12 &&
      py > WATER_SURFACE_Y - 260 &&
      player.vy >= 225
    ) {
      this.drawDiveMomentumTarget(ctx, px, py, world, cam)
    }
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
    if (world.themeKind === 'living_room') {
      this.drawLivingRoomBackdrop(ctx, world, cam, elapsedSec)
      return
    }
    if (world.themeKind === 'bathroom') {
      this.drawBathroomBackdrop(ctx, world, cam, elapsedSec)
      return
    }
    this.drawBeachBackdrop(ctx, world, cam, elapsedSec)
  }

  private drawBeachBackdrop(
    ctx: CanvasRenderingContext2D,
    _world: WorldConfig,
    cam: InterpolatedCamera,
    elapsedSec: number,
  ) {
    // 视差纸云（太阳等官方小物件由 backdropProps 统一驱动动效）
    ctx.save()
    ctx.fillStyle = 'rgba(255, 253, 248, 0.86)'
    for (let i = 0; i < 6; i++) {
      const span = STAGE_WIDTH + 460
      const baseX = ((i * 340 - cam.x * 0.08) % span + span) % span - 230
      const baseY = 95 + (i % 3) * 85 - Math.max(-140, Math.min(80, cam.y * 0.08))
      ctx.globalAlpha = 0.78
      ctx.beginPath()
      ctx.ellipse(baseX, baseY, 74, 28, 0, 0, Math.PI * 2)
      ctx.ellipse(baseX - 36, baseY + 6, 40, 22, 0, 0, Math.PI * 2)
      ctx.ellipse(baseX + 38, baseY + 8, 42, 20, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // 远景椰子小岛与手绘海鸥剪影
    const waterLine = worldToScreen(cam, cam.x, WATER_SURFACE_Y).sy
    ctx.save()
    for (let i = 0; i < 3; i++) {
      const span = STAGE_WIDTH + 720
      const ix = ((i * 680 - cam.x * 0.14) % span + span) % span - 260
      const iy = waterLine - 8
      // 沙岛丘
      ctx.fillStyle = 'rgba(240, 214, 152, 0.62)'
      ctx.beginPath()
      ctx.ellipse(ix, iy, 120, 34, 0, Math.PI, Math.PI * 2)
      ctx.fill()
      // 椰树干
      ctx.strokeStyle = 'rgba(130, 96, 68, 0.42)'
      ctx.lineWidth = 10
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(ix - 18, iy - 12)
      ctx.quadraticCurveTo(ix - 2, iy - 76, ix + 16, iy - 118)
      ctx.stroke()
      // 椰叶
      ctx.strokeStyle = 'rgba(65, 138, 108, 0.48)'
      ctx.lineWidth = 7
      for (const ang of [-2.5, -1.9, -1.1, -0.5, 0.1]) {
        ctx.beginPath()
        ctx.moveTo(ix + 16, iy - 118)
        ctx.quadraticCurveTo(
          ix + 16 + Math.cos(ang) * 34,
          iy - 134 + Math.sin(ang) * 14,
          ix + 16 + Math.cos(ang) * 62,
          iy - 110 + Math.sin(ang) * 30,
        )
        ctx.stroke()
      }
    }

    // 折线海鸥
    ctx.strokeStyle = 'rgba(54, 40, 32, 0.34)'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    for (let i = 0; i < 4; i++) {
      const span = STAGE_WIDTH + 300
      const gx = ((i * 390 - cam.x * 0.18 + elapsedSec * 18) % span + span) % span - 150
      const gy = 140 + (i % 2) * 90 + Math.sin(elapsedSec * 2 + i) * 10
      const flap = Math.sin(elapsedSec * 5 + i * 1.6) * 6
      ctx.beginPath()
      ctx.moveTo(gx - 16, gy - 4 - flap)
      ctx.quadraticCurveTo(gx - 7, gy - 14 - flap * 0.5, gx, gy)
      ctx.quadraticCurveTo(gx + 7, gy - 14 - flap * 0.5, gx + 16, gy - 4 - flap)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawLivingRoomBackdrop(
    ctx: CanvasRenderingContext2D,
    _world: WorldConfig,
    cam: InterpolatedCamera,
    elapsedSec: number,
  ) {
    // 墙纸低饱和竖条纹
    ctx.save()
    const stripeW = 84
    const offset = ((-cam.x * 0.06) % stripeW + stripeW) % stripeW
    ctx.fillStyle = 'rgba(208, 174, 138, 0.12)'
    for (let x = offset - stripeW; x < STAGE_WIDTH + stripeW; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, STAGE_HEIGHT)
    }

    // 吊灯连线（由官方 ee-luxury-chandelier 精灵接管主体）
    for (let i = 0; i < 3; i++) {
      const span = 720
      const lx = ((i * span - cam.x * 0.08) % (STAGE_WIDTH + span) + (STAGE_WIDTH + span)) % (STAGE_WIDTH + span) - 240
      ctx.strokeStyle = 'rgba(58, 42, 32, 0.2)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(lx, 0)
      ctx.lineTo(lx, 54)
      ctx.stroke()
    }

    // 远景墙上歪挂画框
    const waterLine = worldToScreen(cam, cam.x, WATER_SURFACE_Y).sy
    for (let i = 0; i < 2; i++) {
      const span = STAGE_WIDTH + 600
      const fx = ((i * 980 - cam.x * 0.12) % span + span) % span - 220
      ctx.save()
      ctx.translate(fx, Math.min(260, waterLine - 180))
      ctx.rotate(i === 0 ? -0.08 : 0.06)
      ctx.fillStyle = 'rgba(255, 250, 240, 0.72)'
      ctx.strokeStyle = 'rgba(130, 96, 68, 0.36)'
      ctx.lineWidth = 6
      ctx.fillRect(-52, -40, 104, 80)
      ctx.strokeRect(-52, -40, 104, 80)
      ctx.fillStyle = 'rgba(232, 155, 108, 0.38)'
      ctx.beginPath()
      ctx.arc(0, 4, 20, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 空中慢飘白棉絮
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)'
    for (let i = 0; i < 16; i++) {
      const span = STAGE_WIDTH + 200
      const cx = ((i * 150 - cam.x * 0.22 + elapsedSec * (12 + (i % 3) * 6)) % span + span) % span - 100
      const cy = ((i * 97 + Math.sin(elapsedSec * 1.4 + i) * 32) % 520) + 40
      ctx.beginPath()
      ctx.arc(cx, cy, 5 + (i % 4) * 3, 0, Math.PI * 2)
      ctx.arc(cx + 6, cy + 2, 4 + (i % 3) * 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawBathroomBackdrop(
    ctx: CanvasRenderingContext2D,
    _world: WorldConfig,
    cam: InterpolatedCamera,
    elapsedSec: number,
  ) {
    // 淡蓝瓷砖方格淡纹
    ctx.save()
    const tile = 92
    const offX = ((-cam.x * 0.08) % tile + tile) % tile
    const offY = ((-cam.y * 0.08) % tile + tile) % tile
    ctx.strokeStyle = 'rgba(92, 152, 184, 0.14)'
    ctx.lineWidth = 2
    for (let x = offX - tile; x < STAGE_WIDTH + tile; x += tile) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, STAGE_HEIGHT)
      ctx.stroke()
    }
    for (let y = offY - tile; y < STAGE_HEIGHT + tile; y += tile) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(STAGE_WIDTH, y)
      ctx.stroke()
    }

    // 远景淋浴花洒与喷水弧线
    for (let i = 0; i < 2; i++) {
      const span = STAGE_WIDTH + 600
      const sx = ((i * 940 - cam.x * 0.1) % span + span) % span - 180
      ctx.strokeStyle = 'rgba(41, 50, 61, 0.24)'
      ctx.lineWidth = 8
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(sx, 0)
      ctx.lineTo(sx, 78)
      ctx.lineTo(sx + 48, 96)
      ctx.stroke()
      ctx.fillStyle = 'rgba(130, 178, 204, 0.48)'
      ctx.beginPath()
      ctx.ellipse(sx + 56, 102, 26, 12, 0.4, 0, Math.PI * 2)
      ctx.fill()
      // 喷水虚线弧
      ctx.strokeStyle = 'rgba(104, 174, 214, 0.35)'
      ctx.lineWidth = 3
      ctx.setLineDash([8, 12])
      for (let j = -1; j <= 1; j++) {
        ctx.beginPath()
        ctx.moveTo(sx + 56 + j * 12, 114)
        ctx.quadraticCurveTo(sx + 92 + j * 22, 190, sx + 120 + j * 34, 340)
        ctx.stroke()
      }
      ctx.setLineDash([])
    }

    // 空中漂浮彩色肥皂泡
    for (let i = 0; i < 14; i++) {
      const span = STAGE_WIDTH + 240
      const bx = ((i * 168 - cam.x * 0.2 + Math.sin(elapsedSec + i) * 26) % span + span) % span - 120
      const by = ((i * 113 - elapsedSec * (18 + (i % 4) * 6)) % 560 + 560) % 560 + 20
      const br = 14 + (i % 4) * 10
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(160, 210, 240, 0.65)' : 'rgba(245, 212, 122, 0.55)'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(bx, by, br, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      // 高光点
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.beginPath()
      ctx.arc(bx - br * 0.32, by - br * 0.32, Math.max(3, br * 0.18), 0, Math.PI * 2)
      ctx.fill()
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

    // 世界专属分界线与介质内纹理
    this.drawMediumDecor(ctx, world, cam, bounds, elapsedSec)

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

  private drawBackdropProps(
    ctx: CanvasRenderingContext2D,
    world: WorldConfig,
    cam: InterpolatedCamera,
    elapsedSec: number,
    reducedMotion: boolean,
    targetLayer: 'sky' | 'horizon' | 'water',
  ) {
    const waterLine = worldToScreen(cam, cam.x, WATER_SURFACE_Y).sy
    for (const prop of world.backdropProps) {
      if (prop.layer !== targetLayer) continue
      const speed = prop.speed ?? 1
      const basePhase = prop.phase ?? 0
      const count = Math.ceil((STAGE_WIDTH + prop.spacing * 2) / prop.spacing)
      const totalSpan = count * prop.spacing
      const bgHex =
        targetLayer === 'water'
          ? world.palette.waveFront
          : world.palette.skyTop

      for (let i = 0; i < count; i++) {
        const rawX = i * prop.spacing - cam.x * prop.parallax
        const sx = ((rawX % totalSpan) + totalSpan) % totalSpan - prop.spacing * 0.5
        if (sx < -prop.size || sx > STAGE_WIDTH + prop.size) continue

        const syBase =
          targetLayer === 'sky'
            ? prop.yOffset - Math.max(-110, Math.min(90, cam.y * prop.parallax * 1.4))
            : waterLine + prop.yOffset

        const t = elapsedSec * speed + basePhase + i * 1.37
        let dx = 0
        let dy = 0
        let rotation = 0
        let scaleX = 1
        let scaleY = 1

        if (!reducedMotion) {
          switch (prop.motion) {
            case 'pulse':
              scaleX = 1 + Math.sin(t * 1.8) * 0.06
              scaleY = scaleX
              rotation = Math.sin(t * 0.6) * 0.04
              break
            case 'flutter':
              dx = Math.sin(t * 1.4) * 28
              dy = Math.sin(t * 2.8) * 18
              rotation = Math.cos(t * 1.8) * 0.16
              scaleX = 0.86 + Math.abs(Math.sin(t * 5.6)) * 0.2
              break
            case 'bob':
              dy = Math.sin(t * 2.0) * 10
              rotation = Math.sin(t * 1.4) * 0.09
              break
            case 'sway':
              dy = Math.sin(t * 1.3) * 6
              rotation = Math.sin(t * 1.6) * 0.11
              break
            case 'spin':
              dy = Math.sin(t * 1.2) * 14
              rotation = t * 0.55
              break
          }
        }

        const drawSize = prop.size * (targetLayer === 'sky' ? 1 : Math.max(0.75, cam.zoom))
        this.atlas.drawSprite(
          ctx,
          prop.spriteId,
          elapsedSec,
          sx + dx,
          syBase + dy,
          drawSize,
          bgHex,
          {
            alpha: prop.alpha,
            rotation,
            scaleX,
            scaleY,
          },
        )
      }
    }
  }

  private drawMediumDecor(
    ctx: CanvasRenderingContext2D,
    world: WorldConfig,
    cam: InterpolatedCamera,
    bounds: { left: number; right: number; top: number; bottom: number },
    elapsedSec: number,
  ) {
    ctx.save()
    if (world.themeKind === 'living_room') {
      // 客厅棉花海：分界线连续蓬松棉团圆弧 + 介质内棉絮团与缝线
      const spacing = 110
      const startX = Math.floor(bounds.left / spacing) * spacing - spacing
      const endX = bounds.right + spacing
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)'
      for (let wx = startX; wx <= endX; wx += spacing) {
        const pt = worldToScreen(cam, wx, WATER_SURFACE_Y + 4 + Math.sin(wx * 0.015 + elapsedSec) * 6)
        const r = 38 * cam.zoom
        ctx.beginPath()
        ctx.arc(pt.sx, pt.sy, r, Math.PI * 0.9, Math.PI * 2.1)
        ctx.fill()
      }
      ctx.strokeStyle = 'rgba(58, 42, 32, 0.16)'
      ctx.lineWidth = 3
      ctx.setLineDash([16, 14])
      for (let row = 1; row <= 3; row++) {
        const pt = worldToScreen(cam, bounds.left, WATER_SURFACE_Y + row * 170)
        ctx.beginPath()
        ctx.moveTo(0, pt.sy)
        ctx.lineTo(STAGE_WIDTH, pt.sy)
        ctx.stroke()
      }
    } else if (world.themeKind === 'bathroom') {
      // 浴室泡泡海：层叠绵密泡沫圆球轮廓 + 半透明泡泡光晕
      const spacing = 74
      const startX = Math.floor(bounds.left / spacing) * spacing - spacing
      const endX = bounds.right + spacing
      for (let wx = startX; wx <= endX; wx += spacing) {
        const pt = worldToScreen(cam, wx, WATER_SURFACE_Y + Math.sin(wx * 0.02 + elapsedSec * 1.8) * 5)
        const r = (24 + ((Math.abs(wx) * 13) % 16)) * cam.zoom
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
        ctx.strokeStyle = 'rgba(92, 152, 184, 0.35)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(pt.sx, pt.sy, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
    } else {
      // 海滩水下珊瑚剪影
      const spacing = 420
      const startX = Math.floor(bounds.left / spacing) * spacing - spacing
      const endX = bounds.right + spacing
      for (let wx = startX; wx <= endX; wx += spacing) {
        const pt = worldToScreen(cam, wx, WORLD_BOTTOM_Y - 12)
        ctx.fillStyle = 'rgba(232, 142, 118, 0.28)'
        ctx.beginPath()
        ctx.arc(pt.sx - 24 * cam.zoom, pt.sy - 38 * cam.zoom, 26 * cam.zoom, 0, Math.PI * 2)
        ctx.arc(pt.sx + 6 * cam.zoom, pt.sy - 56 * cam.zoom, 30 * cam.zoom, 0, Math.PI * 2)
        ctx.arc(pt.sx + 34 * cam.zoom, pt.sy - 32 * cam.zoom, 22 * cam.zoom, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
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
      const isGolden = entity.kind === 'golden_coin'
      const spriteId = isGolden ? 'item-golden-bone' : 'item-bone-biscuit'
      const drawSize = (isGolden ? 72 : 50) * sizeScale
      // 暖金色柔光底晕 + 旋转星芒（明确“可拾取奖励”）
      ctx.save()
      const glowR = (isGolden ? 44 : 28) * sizeScale
      ctx.fillStyle = isGolden ? 'rgba(245, 212, 122, 0.42)' : 'rgba(255, 232, 166, 0.34)'
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, glowR, 0, Math.PI * 2)
      ctx.fill()
      if (isGolden) {
        ctx.strokeStyle = 'rgba(240, 138, 75, 0.72)'
        ctx.lineWidth = 3 * cam.zoom
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, glowR + 6 * cam.zoom, 0, Math.PI * 2)
        ctx.stroke()
      }
      // 小星芒
      const sparkAngle = reducedMotion ? 0 : elapsedSec * 2.4 + entity.phase
      ctx.fillStyle = isGolden ? '#FFF7D1' : '#FFFFFF'
      const spX = p.sx + Math.cos(sparkAngle) * (glowR * 0.78)
      const spY = p.sy + Math.sin(sparkAngle) * (glowR * 0.78)
      ctx.beginPath()
      ctx.arc(spX, spY, (isGolden ? 6 : 4) * cam.zoom, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      const drew = this.atlas.drawSprite(ctx, spriteId, elapsedSec, p.sx, p.sy, drawSize, bgHex)
      if (!drew) {
        ctx.save()
        ctx.fillStyle = isGolden ? '#F5D47A' : '#FFFDF8'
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
      const ringColor =
        entity.partnerType === 'xiaohe'
          ? '#F08A4B'
          : entity.partnerType === 'zhangtianzhong'
            ? '#1E6B69'
            : '#E57A9E'
      ctx.save()
      ctx.fillStyle = 'rgba(255, 253, 248, 0.88)'
      ctx.strokeStyle = ringColor
      ctx.lineWidth = 4.5 * cam.zoom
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

      // 伙伴中文名牌
      const partnerName =
        entity.partnerType === 'xiaohe'
          ? '小河'
          : entity.partnerType === 'zhangtianzhong'
            ? '张田中'
            : '秀珍'
      this.drawMiniBadge(ctx, p.sx, p.sy + r + 14 * cam.zoom, partnerName, ringColor, '#FFFFFF', cam.zoom)
      return
    }

    if (entity.kind === 'mechanic') {
      this.drawMechanic(ctx, entity, world, cam, p.sx, p.sy, elapsedSec)
      return
    }

    // 危险障碍物（珊瑚红虚线危险底圈 + 表面警戒底托 + 右上角红三角 ! 警示角标）
    const drawSize = Math.max(entity.width, entity.height) * sizeScale
    const hazardR = (Math.max(entity.width, entity.height) * 0.56) * sizeScale
    ctx.save()
    ctx.fillStyle = entity.kind === 'obstacle_surface' ? 'rgba(184, 52, 52, 0.16)' : 'rgba(208, 68, 56, 0.14)'
    ctx.strokeStyle = 'rgba(196, 52, 45, 0.72)'
    ctx.lineWidth = 3 * cam.zoom
    ctx.setLineDash([10, 7])
    ctx.beginPath()
    ctx.arc(p.sx, p.sy, hazardR, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.setLineDash([])

    if (entity.kind === 'obstacle_surface') {
      // 表面巨障红白斜纹警戒底托
      const barW = entity.width * 1.05 * cam.zoom
      const barH = 14 * cam.zoom
      const barY = p.sy + (entity.height * 0.42) * cam.zoom
      ctx.fillStyle = '#C63832'
      ctx.beginPath()
      ctx.roundRect(p.sx - barW / 2, barY, barW, barH, 6 * cam.zoom)
      ctx.fill()
      ctx.strokeStyle = '#FFFDF8'
      ctx.lineWidth = 3 * cam.zoom
      ctx.setLineDash([10 * cam.zoom, 10 * cam.zoom])
      ctx.beginPath()
      ctx.moveTo(p.sx - barW / 2 + 8 * cam.zoom, barY + barH / 2)
      ctx.lineTo(p.sx + barW / 2 - 8 * cam.zoom, barY + barH / 2)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.restore()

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

    // 右上角手绘红三角 ! 警示角标
    const badgeX = p.sx + hazardR * 0.68
    const badgeY = p.sy - hazardR * 0.68
    const tr = 13 * cam.zoom
    ctx.save()
    ctx.fillStyle = '#C63832'
    ctx.strokeStyle = '#FFFDF8'
    ctx.lineWidth = 2.5 * cam.zoom
    ctx.beginPath()
    ctx.moveTo(badgeX, badgeY - tr)
    ctx.lineTo(badgeX + tr * 0.95, badgeY + tr * 0.78)
    ctx.lineTo(badgeX - tr * 0.95, badgeY + tr * 0.78)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `800 ${Math.round(14 * cam.zoom)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('!', badgeX, badgeY + tr * 0.22)
    ctx.restore()
  }

  private drawMiniBadge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    label: string,
    bgColor: string,
    fgColor: string,
    zoom: number,
  ) {
    ctx.save()
    ctx.font = `700 ${Math.max(11, Math.round(14 * zoom))}px "PingFang SC", sans-serif`
    const padX = 9 * zoom
    const textW = ctx.measureText(label).width
    const bw = textW + padX * 2
    const bh = 22 * zoom
    ctx.fillStyle = bgColor
    ctx.strokeStyle = '#FFFDF8'
    ctx.lineWidth = 2 * zoom
    ctx.beginPath()
    ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, bh / 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = fgColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, cx, cy + 0.5)
    ctx.restore()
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
        this.drawMiniBadge(ctx, sx, sy + h * 0.72, '弹射!', '#B8481F', '#FFFFFF', cam.zoom)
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
        this.drawMiniBadge(ctx, sx, sy + h * 0.85, '加速>>', '#1E6B69', '#FFFFFF', cam.zoom)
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
        ctx.setLineDash([])
        this.drawMiniBadge(ctx, sx, sy + h * 0.42, '上升气流', '#1E6B69', '#FFFFFF', cam.zoom)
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
        this.drawMiniBadge(ctx, sx, sy + h * 0.62, '穿环+5', '#B8481F', '#FFFFFF', cam.zoom)
        break
      }
      case 'shockwave_ring': {
        // 呼吸感暖金增益外环
        const pulse = 1 + Math.sin(elapsedSec * 6) * 0.08
        ctx.strokeStyle = 'rgba(245, 212, 122, 0.85)'
        ctx.lineWidth = 4 * cam.zoom
        ctx.beginPath()
        ctx.arc(sx, sy, entity.radius * 0.92 * cam.zoom * pulse, 0, Math.PI * 2)
        ctx.stroke()

        ctx.fillStyle = '#F08A4B'
        ctx.strokeStyle = '#FFFDF8'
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
        this.drawMiniBadge(ctx, sx, sy + entity.radius * 0.98 * cam.zoom, '大喇叭清障!', '#B8481F', '#FFFFFF', cam.zoom)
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
        ctx.setLineDash([])
        this.drawMiniBadge(ctx, sx, sy - h * 0.42, '高浮力', '#1E6B69', '#FFFFFF', cam.zoom)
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

    // 蓄力环（仅在水下/深潜态展示）
    if (
      (player.motionState === 'diving_charge' || player.motionState === 'dive_momentum') &&
      player.charge > 0.08 &&
      player.activePartner === null
    ) {
      ctx.save()
      ctx.strokeStyle = player.charge > 0.75 ? '#F08A4B' : '#F5D47A'
      ctx.globalAlpha = 0.75
      ctx.lineWidth = (4 + player.charge * 5) * cam.zoom
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, (44 + player.charge * 20) * cam.zoom, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * player.charge)
      ctx.stroke()
      ctx.restore()
    }

    // 大耳滑翔风流托举弧线
    if (player.activePartner === null && player.motionState === 'ear_glide') {
      ctx.save()
      ctx.strokeStyle = 'rgba(255, 253, 248, 0.85)'
      ctx.lineWidth = Math.max(2.5, 4 * cam.zoom)
      ctx.lineCap = 'round'
      for (let i = 0; i < 3; i++) {
        const offsetY = (14 + i * 16) * cam.zoom
        const span = (48 - i * 8) * cam.zoom
        ctx.globalAlpha = 0.85 - i * 0.22
        ctx.strokeStyle = i === 1 ? '#F5D47A' : '#FFFDF8'
        ctx.beginPath()
        ctx.moveTo(p.sx - span, p.sy + offsetY)
        ctx.quadraticCurveTo(p.sx, p.sy + offsetY + 14 * cam.zoom, p.sx + span, p.sy + offsetY - 4 * cam.zoom)
        ctx.stroke()
      }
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
      const halfW = ctx.measureText(ft.text).width * 0.5
      const sx = Math.max(halfW + 24, Math.min(STAGE_WIDTH - halfW - 24, p.sx))
      const maxSy = sx < 480 ? STAGE_HEIGHT - 165 : STAGE_HEIGHT - 75
      const sy = Math.max(110, Math.min(maxSy, p.sy))
      ctx.lineWidth = 6
      ctx.strokeStyle = '#FFFDF8'
      ctx.strokeText(ft.text, sx, sy)
      ctx.fillStyle = ft.color
      ctx.fillText(ft.text, sx, sy)
    }
    ctx.restore()
  }

  private drawDiveMomentumTarget(
    ctx: CanvasRenderingContext2D,
    playerX: number,
    playerY: number,
    _world: WorldConfig,
    cam: InterpolatedCamera,
  ) {
    const surfacePt = worldToScreen(cam, playerX, WATER_SURFACE_Y)
    if (surfacePt.sy < 80 || surfacePt.sy > STAGE_HEIGHT + 24) return
    const distRatio = Math.max(0, Math.min(1, (WATER_SURFACE_Y - playerY) / 260))
    const rx = (34 + distRatio * 48) * cam.zoom
    const ry = (11 + distRatio * 14) * cam.zoom
    ctx.save()
    ctx.strokeStyle = distRatio < 0.45 ? '#F5D47A' : '#6ECAC2'
    ctx.lineWidth = Math.max(2.5, 4 * cam.zoom)
    ctx.globalAlpha = 0.45 + (1 - distRatio) * 0.5
    ctx.setLineDash([12 * cam.zoom, 8 * cam.zoom])
    ctx.beginPath()
    ctx.ellipse(surfacePt.sx, surfacePt.sy, rx, ry, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
    this.drawMiniBadge(
      ctx,
      surfacePt.sx,
      Math.min(STAGE_HEIGHT - 48, surfacePt.sy + ry + 18 * cam.zoom),
      '↓ 按住连潜',
      '#1E6B69',
      '#FFFFFF',
      cam.zoom,
    )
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
