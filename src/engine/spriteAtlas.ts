import { resolveSpriteVariantForHex, type SpriteVariant } from '@/utils/spriteVariant'

export interface SpriteAssetMeta {
  id: string
  name: string
  category: string
  isDemoFixture?: boolean
  frameCount: number
  fps: number
  frameWidth: number
  frameHeight: number
  cols: number
  sheetWidth: number
  sheetHeight: number
  variants: {
    'white-outline'?: { path: string }
    'raw-clean'?: { path: string }
  }
}

interface ManifestPayload {
  assets?: SpriteAssetMeta[]
}

export interface DrawSpriteOptions {
  variant?: SpriteVariant
  flipX?: boolean
  rotation?: number
  scaleX?: number
  scaleY?: number
  alpha?: number
}

/**
 * 官方双版本 WebP Sprite Sheet 管理器：
 * - 依据当前背景十六进制色自动挑选 raw-clean（亮底）或 white-outline（暗底）
 * - 未加载完成时静默降级至蜡笔几何占位，绝不阻塞主循环
 */
export class SpriteAtlasManager {
  private assets = new Map<string, SpriteAssetMeta>()
  private images = new Map<string, HTMLImageElement>()
  private loading = new Map<string, Promise<HTMLImageElement | null>>()
  private manifestLoaded = false
  private manifestPromise: Promise<void> | null = null

  async loadManifest(): Promise<void> {
    if (this.manifestLoaded) return
    if (this.manifestPromise) return this.manifestPromise

    this.manifestPromise = (async () => {
      try {
        const resp = await fetch('/sprites/official/manifest.json', { cache: 'no-cache' })
        if (!resp.ok) return
        const data = (await resp.json()) as ManifestPayload
        const list = data.assets ?? []
        for (const item of list) {
          this.assets.set(item.id, item)
        }
        this.manifestLoaded = true
      } catch {
        // 离线或资源暂不可用时保持占位渲染
      }
    })()

    return this.manifestPromise
  }

  getMeta(id: string): SpriteAssetMeta | undefined {
    return this.assets.get(id)
  }

  resolveVariant(bgHex: string): SpriteVariant {
    return resolveSpriteVariantForHex(bgHex)
  }

  /**
   * 预热常用精灵（如多栋、三大伙伴与骨头道具），避免首帧闪烁
   */
  preload(ids: string[], variants: SpriteVariant[] = ['raw-clean', 'white-outline']) {
    for (const id of ids) {
      const meta = this.assets.get(id)
      if (!meta) continue
      for (const variant of variants) {
        const path = meta.variants[variant]?.path
        if (path) {
          void this.ensureImage(path)
        }
      }
    }
  }

  private ensureImage(path: string): Promise<HTMLImageElement | null> {
    const cached = this.images.get(path)
    if (cached && cached.complete && cached.naturalWidth > 0) {
      return Promise.resolve(cached)
    }
    const pending = this.loading.get(path)
    if (pending) return pending

    const p = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        this.images.set(path, img)
        this.loading.delete(path)
        resolve(img)
      }
      img.onerror = () => {
        this.loading.delete(path)
        resolve(null)
      }
      img.src = path
    })
    this.loading.set(path, p)
    return p
  }

  /**
   * 以中心锚点 (cx, cy) 绘制精灵当前帧；若贴图尚未就绪返回 false 供调用方绘制占位
   */
  drawSprite(
    ctx: CanvasRenderingContext2D,
    id: string,
    elapsedSec: number,
    cx: number,
    cy: number,
    targetMaxSize: number,
    bgHex: string,
    options: DrawSpriteOptions = {},
  ): boolean {
    const meta = this.assets.get(id)
    if (!meta) return false

    const preferred: SpriteVariant = options.variant ?? this.resolveVariant(bgHex)
    const fallback: SpriteVariant = preferred === 'white-outline' ? 'raw-clean' : 'white-outline'
    const path = meta.variants[preferred]?.path ?? meta.variants[fallback]?.path
    if (!path) return false

    const img = this.images.get(path)
    if (!img || !img.complete || img.naturalWidth === 0) {
      void this.ensureImage(path)
      return false
    }

    const frameIndex =
      meta.frameCount > 1 && meta.fps > 0
        ? Math.floor(elapsedSec * meta.fps) % meta.frameCount
        : 0
    const col = frameIndex % meta.cols
    const row = Math.floor(frameIndex / meta.cols)
    const sx = col * meta.frameWidth
    const sy = row * meta.frameHeight

    const maxDim = Math.max(meta.frameWidth, meta.frameHeight, 1)
    const drawScale = targetMaxSize / maxDim
    const drawW = meta.frameWidth * drawScale
    const drawH = meta.frameHeight * drawScale

    ctx.save()
    ctx.translate(cx, cy)
    if (options.rotation) {
      ctx.rotate(options.rotation)
    }
    const sxScale = (options.flipX ? -1 : 1) * (options.scaleX ?? 1)
    const syScale = options.scaleY ?? 1
    ctx.scale(sxScale, syScale)
    if (options.alpha !== undefined) {
      ctx.globalAlpha *= options.alpha
    }
    ctx.drawImage(
      img,
      sx,
      sy,
      meta.frameWidth,
      meta.frameHeight,
      -drawW / 2,
      -drawH / 2,
      drawW,
      drawH,
    )
    ctx.restore()
    return true
  }
}
