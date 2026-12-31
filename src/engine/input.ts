import type { InputSnapshot } from '@/engine/types'

const SUPPORTED_KEYS = new Set(['Space', 'ArrowDown', 'ArrowUp'])

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

/**
 * 统一归一化触屏 / 鼠标左键 / 键盘（Space / ArrowDown / ArrowUp）为单指按压输入，
 * 并维护固定步长可消费的边沿事件与按压时间戳（用于 120ms 借势扎水预输入窗口）。
 */
export class InputController {
  private pointerDown = false
  private activePointerId: number | null = null
  private keysDown = new Set<string>()
  private wasPressing = false
  private pendingJustPressed = false
  private pendingJustReleased = false
  private lastPressAtMs = -Infinity

  private targetEl: HTMLElement | null = null
  private attached = false

  private handlePointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return
    const target = ev.target as Element | null
    if (target?.closest('button, input, select, textarea, a, aside, [role="dialog"]')) {
      return
    }
    if (this.activePointerId !== null && this.activePointerId !== ev.pointerId) return
    ev.preventDefault()
    this.activePointerId = ev.pointerId
    this.pointerDown = true
    try {
      this.targetEl?.setPointerCapture(ev.pointerId)
    } catch {
      // 某些测试环境或合成事件不支持 pointer capture
    }
    this.syncPressState()
  }

  private handlePointerUp = (ev: PointerEvent) => {
    if (this.activePointerId !== null && this.activePointerId !== ev.pointerId) return
    this.activePointerId = null
    this.pointerDown = false
    this.syncPressState()
  }

  private handleKeyDown = (ev: KeyboardEvent) => {
    if (!SUPPORTED_KEYS.has(ev.code)) return
    const target = ev.target as HTMLElement | null
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return
    }
    ev.preventDefault()
    if (ev.repeat) return
    this.keysDown.add(ev.code)
    this.syncPressState()
  }

  private handleKeyUp = (ev: KeyboardEvent) => {
    if (!SUPPORTED_KEYS.has(ev.code)) return
    this.keysDown.delete(ev.code)
    this.syncPressState()
  }

  private handleWindowBlur = () => {
    this.reset()
  }

  private syncPressState() {
    const pressing = this.isPressingNow()
    if (pressing && !this.wasPressing) {
      this.pendingJustPressed = true
      this.lastPressAtMs = nowMs()
    } else if (!pressing && this.wasPressing) {
      this.pendingJustReleased = true
    }
    this.wasPressing = pressing
  }

  private isPressingNow(): boolean {
    return this.pointerDown || this.keysDown.size > 0
  }

  attach(target: HTMLElement) {
    if (this.attached) this.detach()
    this.targetEl = target
    target.addEventListener('pointerdown', this.handlePointerDown)
    target.addEventListener('pointerup', this.handlePointerUp)
    target.addEventListener('pointercancel', this.handlePointerUp)
    target.addEventListener('lostpointercapture', this.handlePointerUp)
    window.addEventListener('keydown', this.handleKeyDown, { passive: false })
    window.addEventListener('keyup', this.handleKeyUp)
    window.addEventListener('blur', this.handleWindowBlur)
    this.attached = true
  }

  detach() {
    if (this.targetEl) {
      this.targetEl.removeEventListener('pointerdown', this.handlePointerDown)
      this.targetEl.removeEventListener('pointerup', this.handlePointerUp)
      this.targetEl.removeEventListener('pointercancel', this.handlePointerUp)
      this.targetEl.removeEventListener('lostpointercapture', this.handlePointerUp)
      this.targetEl = null
    }
    if (this.attached) {
      window.removeEventListener('keydown', this.handleKeyDown)
      window.removeEventListener('keyup', this.handleKeyUp)
      window.removeEventListener('blur', this.handleWindowBlur)
      this.attached = false
    }
    this.reset()
  }

  reset() {
    this.pointerDown = false
    this.activePointerId = null
    this.keysDown.clear()
    this.wasPressing = false
    this.pendingJustPressed = false
    this.pendingJustReleased = false
  }

  /** 读取当前快照并消费边沿事件，供每个固定步长 tick 精确调用一次 */
  consumeStepSnapshot(): InputSnapshot {
    const snapshot: InputSnapshot = {
      isPressing: this.isPressingNow(),
      justPressed: this.pendingJustPressed,
      justReleased: this.pendingJustReleased,
      lastPressAtMs: this.lastPressAtMs,
    }
    this.pendingJustPressed = false
    this.pendingJustReleased = false
    return snapshot
  }

  /** 仅读取当前状态不消费边沿 */
  peek(): InputSnapshot {
    return {
      isPressing: this.isPressingNow(),
      justPressed: this.pendingJustPressed,
      justReleased: this.pendingJustReleased,
      lastPressAtMs: this.lastPressAtMs,
    }
  }
}
