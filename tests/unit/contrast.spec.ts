import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DARK_TOKENS, LIGHT_TOKENS, type ThemeTokenSet } from '@/styles/themeTokens'

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) {
    throw new Error(`Invalid hex color: ${hex}`)
  }
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return [r, g, b]
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA)
  const l2 = relativeLuminance(hexB)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

function channelSpan(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255
}

function parseCssThemeBlock(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\}`))
  if (!match || !match[1]) {
    throw new Error(`CSS block not found for selector: ${selector}`)
  }
  const result: Record<string, string> = {}
  for (const line of match[1].split('\n')) {
    const m = line.match(/^\s*--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\s*;/)
    if (m && m[1] && m[2]) {
      result[m[1]] = m[2].toUpperCase()
    }
  }
  return result
}

function assertThemeContrast(name: string, tokens: ThemeTokenSet): void {
  // 核心正文（高可读性 >= 7.0）
  expect(contrastRatio(tokens.fg, tokens.bg), `${name} fg vs bg`).toBeGreaterThanOrEqual(7.0)
  expect(contrastRatio(tokens.fg, tokens.surface), `${name} fg vs surface`).toBeGreaterThanOrEqual(7.0)
  expect(contrastRatio(tokens.fg, tokens['surface-muted']), `${name} fg vs surface-muted`).toBeGreaterThanOrEqual(7.0)

  // 次级正文（WCAG AA >= 4.5）
  expect(contrastRatio(tokens['fg-muted'], tokens.bg), `${name} fg-muted vs bg`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['fg-muted'], tokens.surface), `${name} fg-muted vs surface`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['fg-muted'], tokens['surface-muted']), `${name} fg-muted vs surface-muted`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['fg-subtle'], tokens.bg), `${name} fg-subtle vs bg`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['fg-subtle'], tokens['surface-muted']), `${name} fg-subtle vs surface-muted`).toBeGreaterThanOrEqual(4.5)

  // 按钮文字与品牌主色（WCAG AA >= 4.5）
  expect(contrastRatio(tokens['primary-fg'], tokens.primary), `${name} primary-fg vs primary`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['primary-fg'], tokens['primary-hover']), `${name} primary-fg vs primary-hover`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['secondary-fg'], tokens.secondary), `${name} secondary-fg vs secondary`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['secondary-fg'], tokens['secondary-hover']), `${name} secondary-fg vs secondary-hover`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['accent-fg'], tokens.accent), `${name} accent-fg vs accent`).toBeGreaterThanOrEqual(4.5)

  // 语义色（作为文本与填充按钮均 >= 4.5）
  expect(contrastRatio(tokens.success, tokens.surface), `${name} success vs surface`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['success-fg'], tokens.success), `${name} success-fg vs success`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens.info, tokens.surface), `${name} info vs surface`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['info-fg'], tokens.info), `${name} info-fg vs info`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens.warning, tokens.surface), `${name} warning vs surface`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['warning-fg'], tokens.warning), `${name} warning-fg vs warning`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens.destructive, tokens.surface), `${name} destructive vs surface`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens['destructive-fg'], tokens.destructive), `${name} destructive-fg vs destructive`).toBeGreaterThanOrEqual(4.5)

  // 控件边界、手账墨线与焦点环（WCAG 1.4.11 >= 3.0）
  expect(contrastRatio(tokens.border, tokens.bg), `${name} border vs bg`).toBeGreaterThanOrEqual(3.0)
  expect(contrastRatio(tokens.border, tokens.surface), `${name} border vs surface`).toBeGreaterThanOrEqual(3.0)
  expect(contrastRatio(tokens['crayon-ink'], tokens.bg), `${name} crayon-ink vs bg`).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(tokens.ring, tokens.bg), `${name} ring vs bg`).toBeGreaterThanOrEqual(3.0)
  expect(contrastRatio(tokens.ring, tokens.surface), `${name} ring vs surface`).toBeGreaterThanOrEqual(3.0)
}

describe('themeTokens & tokens.css WCAG AA 护栏', () => {
  it('tokens.css 与 themeTokens.ts 100% 同步', () => {
    const cssPath = path.resolve(process.cwd(), 'src/styles/tokens.css')
    const css = fs.readFileSync(cssPath, 'utf-8')

    const lightCss = parseCssThemeBlock(css, '[data-theme="light"]')
    const darkCss = parseCssThemeBlock(css, '[data-theme="dark"]')

    for (const [key, value] of Object.entries(LIGHT_TOKENS)) {
      expect(lightCss[key], `light CSS token --${key}`).toBe(value.toUpperCase())
    }
    for (const [key, value] of Object.entries(DARK_TOKENS)) {
      expect(darkCss[key], `dark CSS token --${key}`).toBe(value.toUpperCase())
    }
  })

  it('亮色奶油手账主题满足 WCAG AA 与低饱和纸底约束', () => {
    assertThemeContrast('light', LIGHT_TOKENS)
    expect(channelSpan(LIGHT_TOKENS.bg), 'light bg low saturation').toBeLessThanOrEqual(0.06)
  })

  it('暗色绘本星夜主题满足 WCAG AA 与非纯黑约束', () => {
    assertThemeContrast('dark', DARK_TOKENS)
    expect(DARK_TOKENS.bg.toUpperCase()).not.toBe('#000000')
    expect(relativeLuminance(DARK_TOKENS.bg)).toBeGreaterThan(0.01)
  })

  it('主菜单水面前景底色与文字满足 WCAG AA 对比度', () => {
    const cssPath = path.resolve(process.cwd(), 'src/styles/tokens.css')
    const css = fs.readFileSync(cssPath, 'utf-8')
    const lightCss = parseCssThemeBlock(css, '[data-theme="light"]')
    const darkCss = parseCssThemeBlock(css, '[data-theme="dark"]')

    expect(lightCss['stage-wave-front']).toBeDefined()
    expect(darkCss['stage-wave-front']).toBeDefined()
    expect(
      contrastRatio(LIGHT_TOKENS.fg, lightCss['stage-wave-front']!),
      'light fg vs stage-wave-front',
    ).toBeGreaterThanOrEqual(4.5)
    expect(
      contrastRatio(DARK_TOKENS.fg, darkCss['stage-wave-front']!),
      'dark fg vs stage-wave-front',
    ).toBeGreaterThanOrEqual(4.5)
  })
})
