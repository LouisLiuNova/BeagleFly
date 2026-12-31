import {
  PLAYER_SCREEN_ANCHOR_X,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  WATER_SURFACE_Y,
  WORLD_BOTTOM_Y,
  WORLD_SKY_CEILING_Y,
} from '@/engine/constants'
import type { CameraState, PhysicsParams } from '@/engine/types'

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1)
}

export function createCameraState(playerX = 0, playerY = 0): CameraState {
  return {
    x: playerX,
    y: playerY,
    prevX: playerX,
    prevY: playerY,
    zoom: 1,
    prevZoom: 1,
    shakeTimer: 0,
    shakeIntensity: 0,
  }
}

export function triggerCameraShake(camera: CameraState, intensity = 8, duration = 0.22) {
  camera.shakeIntensity = Math.max(camera.shakeIntensity, intensity)
  camera.shakeTimer = Math.max(camera.shakeTimer, duration)
}

/**
 * 多屏纵向平滑跟随与自适应缩放（1.0x ↔ 0.68x）：
 * - 水平：角色锚定左侧 23% 位置
 * - 垂直：指数阻尼追踪角色 y，高飞 (y < -360) 或深潜 (y > 320) 自动拉远视野
 */
export function updateCamera(
  camera: CameraState,
  playerX: number,
  playerY: number,
  params: PhysicsParams,
  dt: number,
) {
  camera.prevX = camera.x
  camera.prevY = camera.y
  camera.prevZoom = camera.zoom

  const targetX = playerX
  // 根据离水面距离计算目标缩放倍率
  let zoomFactor = 0
  if (playerY < -360) {
    zoomFactor = clamp((-360 - playerY) / 760, 0, 1)
  } else if (playerY > 320) {
    zoomFactor = clamp((playerY - 320) / 380, 0, 1) * 0.72
  }
  const targetZoom = lerp(params.cameraMaxZoom, params.cameraMinZoom, zoomFactor)

  const zoomRate = 1 - Math.exp(-3.4 * dt)
  camera.zoom = lerp(camera.zoom, targetZoom, zoomRate)

  // 计算纵向追踪目标，确保近水面时海面位于视口中偏下舒适区
  const halfViewH = STAGE_HEIGHT / (2 * camera.zoom)
  let targetY = playerY
  if (Math.abs(playerY - WATER_SURFACE_Y) < 180) {
    targetY = lerp(-40, playerY * 0.65, clamp(Math.abs(playerY) / 180, 0, 1))
  }
  // 限制镜头不越出世界上下过多留白
  const minCamY = WORLD_SKY_CEILING_Y + halfViewH * 0.55
  const maxCamY = WORLD_BOTTOM_Y - halfViewH * 0.48
  targetY = clamp(targetY, minCamY, maxCamY)

  const followRateY = 1 - Math.exp(-6.2 * dt)
  camera.x = targetX
  camera.y = lerp(camera.y, targetY, followRateY)

  if (camera.shakeTimer > 0) {
    camera.shakeTimer = Math.max(0, camera.shakeTimer - dt)
    if (camera.shakeTimer === 0) {
      camera.shakeIntensity = 0
    }
  }
}

export interface InterpolatedCamera {
  x: number
  y: number
  zoom: number
  shakeX: number
  shakeY: number
}

export function getInterpolatedCamera(
  camera: CameraState,
  alpha: number,
  reducedMotion: boolean,
): InterpolatedCamera {
  const t = clamp(alpha, 0, 1)
  let shakeX = 0
  let shakeY = 0
  if (!reducedMotion && camera.shakeTimer > 0 && camera.shakeIntensity > 0) {
    const decay = Math.min(1, camera.shakeTimer * 4)
    shakeX = (Math.random() - 0.5) * 2 * camera.shakeIntensity * decay
    shakeY = (Math.random() - 0.5) * 2 * camera.shakeIntensity * decay
  }
  return {
    x: lerp(camera.prevX, camera.x, t),
    y: lerp(camera.prevY, camera.y, t),
    zoom: lerp(camera.prevZoom, camera.zoom, t),
    shakeX,
    shakeY,
  }
}

/**
 * 世界坐标 → 逻辑屏幕坐标（1600×900）
 */
export function worldToScreen(
  cam: InterpolatedCamera,
  worldX: number,
  worldY: number,
): { sx: number; sy: number } {
  const anchorScreenX = STAGE_WIDTH * PLAYER_SCREEN_ANCHOR_X
  const sx = anchorScreenX + (worldX - cam.x) * cam.zoom + cam.shakeX
  const sy = STAGE_HEIGHT * 0.5 + (worldY - cam.y) * cam.zoom + cam.shakeY
  return { sx, sy }
}

/**
 * 获取当前视口覆盖的世界矩形范围
 */
export function getCameraWorldBounds(cam: InterpolatedCamera): {
  left: number
  right: number
  top: number
  bottom: number
} {
  const anchorScreenX = STAGE_WIDTH * PLAYER_SCREEN_ANCHOR_X
  const left = cam.x - anchorScreenX / cam.zoom
  const right = cam.x + (STAGE_WIDTH - anchorScreenX) / cam.zoom
  const top = cam.y - (STAGE_HEIGHT * 0.5) / cam.zoom
  const bottom = cam.y + (STAGE_HEIGHT * 0.5) / cam.zoom
  return { left, right, top, bottom }
}
