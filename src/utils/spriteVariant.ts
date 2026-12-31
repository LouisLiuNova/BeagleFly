export type SpriteVariant = 'white-outline' | 'raw-clean'
export type BackdropTone = 'light' | 'dark'

/**
 * 门禁 1 已拍板规则：
 * - 亮色背景使用紧贴深色蜡笔黑线的纯透明版（raw-clean）
 * - 暗色/深色背景使用圆润奶油微白边贴纸版（white-outline）
 */
export function resolveSpriteVariantForBackdrop(tone: BackdropTone): SpriteVariant {
  return tone === 'dark' ? 'white-outline' : 'raw-clean'
}

function srgbToLinear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function parseHexColor(hex: string): [number, number, number] | null {
  const trimmed = hex.trim().replace(/^#/, '')
  if (trimmed.length === 3) {
    const r = Number.parseInt(trimmed[0]! + trimmed[0]!, 16)
    const g = Number.parseInt(trimmed[1]! + trimmed[1]!, 16)
    const b = Number.parseInt(trimmed[2]! + trimmed[2]!, 16)
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
    return [r, g, b]
  }
  if (trimmed.length === 6) {
    const r = Number.parseInt(trimmed.slice(0, 2), 16)
    const g = Number.parseInt(trimmed.slice(2, 4), 16)
    const b = Number.parseInt(trimmed.slice(4, 6), 16)
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
    return [r, g, b]
  }
  return null
}

/**
 * 按 WCAG sRGB 相对亮度判定背景是否为深色（阈值 0.35，供 20 世界背景色自动选变体复用）。
 */
export function isDarkHexColor(hex: string, threshold = 0.35): boolean {
  const rgb = parseHexColor(hex)
  if (!rgb) return false
  const [r, g, b] = rgb
  const luminance = 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b)
  return luminance < threshold
}

export function resolveSpriteVariantForHex(hex: string, threshold = 0.35): SpriteVariant {
  return resolveSpriteVariantForBackdrop(isDarkHexColor(hex, threshold) ? 'dark' : 'light')
}
