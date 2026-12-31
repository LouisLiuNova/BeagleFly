import { describe, expect, it } from 'vitest'
import {
  isDarkHexColor,
  resolveSpriteVariantForBackdrop,
  resolveSpriteVariantForHex,
} from '@/utils/spriteVariant'

describe('spriteVariant', () => {
  it('maps light backdrops to raw-clean and dark backdrops to white-outline', () => {
    expect(resolveSpriteVariantForBackdrop('light')).toBe('raw-clean')
    expect(resolveSpriteVariantForBackdrop('dark')).toBe('white-outline')
  })

  it('classifies project light and dark backdrop hex colors accurately', () => {
    // 亮色：奶油手账底 / 海滩浅浪底 / 3 位缩写纯白
    expect(isDarkHexColor('#FAF6EE')).toBe(false)
    expect(isDarkHexColor('#DCEEE8')).toBe(false)
    expect(isDarkHexColor('#FFF')).toBe(false)
    expect(resolveSpriteVariantForHex('#FAF6EE')).toBe('raw-clean')
    expect(resolveSpriteVariantForHex('#DCEEE8')).toBe('raw-clean')

    // 暗色：绘本星夜底 / 霓虹夜市底 / 太空深蓝底
    expect(isDarkHexColor('#182032')).toBe(true)
    expect(isDarkHexColor('#1F1B38')).toBe(true)
    expect(isDarkHexColor('#0D1321')).toBe(true)
    expect(resolveSpriteVariantForHex('#182032')).toBe('white-outline')
    expect(resolveSpriteVariantForHex('#1F1B38')).toBe('white-outline')
    expect(resolveSpriteVariantForHex('#0D1321')).toBe('white-outline')
  })

  it('falls back safely to light tone on invalid hex input', () => {
    expect(isDarkHexColor('not-a-color')).toBe(false)
    expect(resolveSpriteVariantForHex('transparent')).toBe('raw-clean')
  })
})
