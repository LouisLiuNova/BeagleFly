import { FIXED_DT, MAX_FRAME_DT } from '@/engine/constants'

export type StepCallback = (dt: number, nowMs: number) => void
export type RenderCallback = (alpha: number, fps: number) => void

/**
 * 固定步长主循环（60Hz Accumulator）：
 * - 单帧耗时截断 MAX_FRAME_DT = 0.1s 防止切后台雪崩
 * - 向渲染回调提供线性插值比例 alpha = accumulator / FIXED_DT
 */
export class FixedStepLoop {
  private rafId: number | null = null
  private running = false
  private lastTimestampMs: number | null = null
  private accumulator = 0
  private fpsSamples = 0
  private fpsElapsedSec = 0
  private currentFps = 60

  constructor(
    private readonly onStep: StepCallback,
    private readonly onRender: RenderCallback,
    private readonly fixedDt: number = FIXED_DT,
    private readonly maxFrameDt: number = MAX_FRAME_DT,
  ) {}

  start() {
    if (this.running) return
    this.running = true
    this.lastTimestampMs = null
    this.accumulator = 0
    this.fpsSamples = 0
    this.fpsElapsedSec = 0
    this.rafId = requestAnimationFrame(this.tick)
  }

  stop() {
    this.running = false
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    this.lastTimestampMs = null
  }

  isRunning(): boolean {
    return this.running
  }

  getFps(): number {
    return this.currentFps
  }

  /**
   * 同步推进一帧（可供单测直接驱动验证 accumulator 截断与 alpha 插值）。
   */
  advanceFrame(frameDtSec: number, nowMs: number): number {
    const safeDt = Math.max(0, Math.min(frameDtSec, this.maxFrameDt))
    this.accumulator += safeDt

    let steps = 0
    while (this.accumulator >= this.fixedDt) {
      this.onStep(this.fixedDt, nowMs)
      this.accumulator -= this.fixedDt
      steps += 1
    }

    if (safeDt > 0) {
      this.fpsSamples += 1
      this.fpsElapsedSec += safeDt
      if (this.fpsElapsedSec >= 0.4) {
        this.currentFps = Math.round(this.fpsSamples / this.fpsElapsedSec)
        this.fpsSamples = 0
        this.fpsElapsedSec = 0
      }
    }

    const alpha = this.accumulator / this.fixedDt
    this.onRender(alpha, this.currentFps)
    return steps
  }

  private tick = (timestampMs: number) => {
    if (!this.running) return
    if (this.lastTimestampMs === null) {
      this.lastTimestampMs = timestampMs
    }
    const rawDtSec = (timestampMs - this.lastTimestampMs) / 1000
    this.lastTimestampMs = timestampMs

    this.advanceFrame(rawDtSec, timestampMs)
    this.rafId = requestAnimationFrame(this.tick)
  }
}
