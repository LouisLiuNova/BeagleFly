import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  THEME_STORAGE_KEY,
  initThemeStore,
  normalizeThemeMode,
  resetThemeStoreForTest,
  setThemeMode,
  useThemeStore,
} from '@/stores/useThemeStore'
import { DARK_TOKENS, LIGHT_TOKENS } from '@/styles/themeTokens'

function mockMatchMedia(prefersDark: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const mql = {
    matches: prefersDark,
    media: '(prefers-color-scheme: dark)',
    addEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) => {
      listeners.add(cb)
    }),
    removeEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) => {
      listeners.delete(cb)
    }),
  }
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn(() => mql),
  })
  return {
    emit(nextDark: boolean) {
      mql.matches = nextDark
      for (const listener of listeners) {
        listener({ matches: nextDark } as MediaQueryListEvent)
      }
    },
  }
}

describe('useThemeStore 三态外观与外壳同步', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.head.innerHTML =
      '<meta name="theme-color" content="#FAF6EE" media="(prefers-color-scheme: light)"><link rel="icon" type="image/svg+xml" href="/favicon.svg">'
    document.documentElement.dataset.theme = 'light'
    document.documentElement.className = ''
    resetThemeStoreForTest()
  })

  afterEach(() => {
    resetThemeStoreForTest()
  })

  it('非法值通过 normalizeThemeMode 平滑回退到 system', () => {
    expect(normalizeThemeMode('light')).toBe('light')
    expect(normalizeThemeMode('dark')).toBe('dark')
    expect(normalizeThemeMode('system')).toBe('system')
    expect(normalizeThemeMode('neon')).toBe('system')
    expect(normalizeThemeMode(null)).toBe('system')
    expect(normalizeThemeMode(undefined)).toBe('system')
  })

  it('初始化时清除带 media 的静态 theme-color 并同步 Favicon', () => {
    mockMatchMedia(true)
    initThemeStore()
    const store = useThemeStore()

    expect(store.mode.value).toBe('system')
    expect(store.resolvedTheme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.querySelectorAll('meta[name="theme-color"][media]').length).toBe(0)
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      DARK_TOKENS.bg,
    )
    expect(document.querySelector('link[rel="icon"]')?.getAttribute('href')).toContain(
      'data:image/svg+xml,',
    )
  })

  it('显式切换后不被系统主题变化覆盖，并持久化到 localStorage', () => {
    const media = mockMatchMedia(false)
    initThemeStore()
    const store = useThemeStore()

    setThemeMode('light', { animate: false })
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      LIGHT_TOKENS.bg,
    )

    media.emit(true)
    expect(store.resolvedTheme.value).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')

    setThemeMode('system', { animate: false })
    expect(store.resolvedTheme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('在 startViewTransition 可用时同步更新 mode、resolvedTheme 与 dataset.theme', async () => {
    mockMatchMedia(false)
    const startViewTransition = vi.fn((cb: () => void | Promise<void>) => {
      const result = Promise.resolve(cb())
      return { finished: result }
    })
    Object.defineProperty(document, 'startViewTransition', {
      writable: true,
      configurable: true,
      value: startViewTransition,
    })

    initThemeStore()
    const store = useThemeStore()
    setThemeMode('dark')
    await Promise.resolve()

    expect(startViewTransition).toHaveBeenCalledTimes(1)
    expect(store.mode.value).toBe('dark')
    expect(store.resolvedTheme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
