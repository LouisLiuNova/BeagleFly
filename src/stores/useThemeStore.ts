import { computed, nextTick, ref } from 'vue'
import { THEME_TOKENS, type ResolvedTheme, type ThemeMode } from '@/styles/themeTokens'

export type { ResolvedTheme, ThemeMode }

export const THEME_STORAGE_KEY = 'beaglefly.theme.v1'

export function normalizeThemeMode(value: unknown): ThemeMode {
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value
  }
  return 'system'
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readStoredMode(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'system'
  }
  try {
    return normalizeThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'system'
  }
}

function buildFaviconDataUri(theme: ResolvedTheme): string {
  const t = THEME_TOKENS[theme]
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">`,
    `<rect x="4" y="4" width="56" height="56" rx="16" fill="${t.bg}" stroke="${t['crayon-ink']}" stroke-width="4"/>`,
    `<circle cx="22" cy="24" r="6" fill="${t.primary}" stroke="${t['crayon-ink']}" stroke-width="2.5"/>`,
    `<circle cx="42" cy="24" r="6" fill="${t.primary}" stroke="${t['crayon-ink']}" stroke-width="2.5"/>`,
    `<ellipse cx="32" cy="40" rx="14" ry="11" fill="${t.primary}" stroke="${t['crayon-ink']}" stroke-width="2.5"/>`,
    `<path d="M16 32c-5 4-6 11-2 15" fill="none" stroke="${t['crayon-ink']}" stroke-width="3.5" stroke-linecap="round"/>`,
    `<path d="M48 32c5 4 6 11 2 15" fill="none" stroke="${t['crayon-ink']}" stroke-width="3.5" stroke-linecap="round"/>`,
    `</svg>`,
  ].join('')
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function syncBrowserChrome(theme: ResolvedTheme): void {
  if (typeof document === 'undefined') {
    return
  }
  const tokens = THEME_TOKENS[theme]
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme

  // 清理带 media 属性的静态占位标签，避免与动态 theme-color 冲突
  const mediaThemeMetas = document.querySelectorAll('meta[name="theme-color"][media]')
  mediaThemeMetas.forEach((node) => node.remove())

  let themeMeta = document.querySelector('meta[name="theme-color"]')
  if (!themeMeta) {
    themeMeta = document.createElement('meta')
    themeMeta.setAttribute('name', 'theme-color')
    document.head.appendChild(themeMeta)
  }
  themeMeta.setAttribute('content', tokens.bg)

  let statusMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
  if (!statusMeta) {
    statusMeta = document.createElement('meta')
    statusMeta.setAttribute('name', 'apple-mobile-web-app-status-bar-style')
    document.head.appendChild(statusMeta)
  }
  statusMeta.setAttribute('content', theme === 'dark' ? 'black-translucent' : 'default')

  let iconLink = document.querySelector('link[rel="icon"]')
  if (!iconLink) {
    iconLink = document.createElement('link')
    iconLink.setAttribute('rel', 'icon')
    iconLink.setAttribute('type', 'image/svg+xml')
    document.head.appendChild(iconLink)
  }
  iconLink.setAttribute('type', 'image/svg+xml')
  iconLink.setAttribute('href', buildFaviconDataUri(theme))
}

const mode = ref<ThemeMode>('system')
const systemDark = ref(false)
let initialized = false
let mediaQuery: MediaQueryList | null = null
let mediaListener: ((event: MediaQueryListEvent) => void) | null = null

const resolvedTheme = computed<ResolvedTheme>(() => {
  if (mode.value === 'system') {
    return systemDark.value ? 'dark' : 'light'
  }
  return mode.value
})

function applyWithZeroGhosting(
  nextMode: ThemeMode,
  useTransition: boolean,
): void {
  const prevResolved = resolvedTheme.value
  const willChangeTheme =
    (nextMode === 'system' ? (systemDark.value ? 'dark' : 'light') : nextMode) !== prevResolved

  const commit = () => {
    mode.value = nextMode
    syncBrowserChrome(resolvedTheme.value)
  }

  if (typeof document === 'undefined') {
    mode.value = nextMode
    return
  }

  const root = document.documentElement
  const docWithVT = document as Document & {
    startViewTransition?: (callback: () => void | Promise<void>) => { finished: Promise<void> }
  }

  const cleanupClass = () => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          root.classList.remove('theme-switching')
        })
      })
    } else {
      root.classList.remove('theme-switching')
    }
  }

  root.classList.add('theme-switching')

  if (
    useTransition &&
    willChangeTheme &&
    !prefersReducedMotion() &&
    typeof docWithVT.startViewTransition === 'function'
  ) {
    try {
      const transition = docWithVT.startViewTransition(async () => {
        commit()
        await nextTick()
      })
      transition.finished.catch(() => undefined).finally(cleanupClass)
      return
    } catch {
      // View Transition 不可用或被打断时回退为瞬切
    }
  }

  commit()
  cleanupClass()
}

export function initThemeStore(): void {
  if (typeof window === 'undefined') {
    return
  }
  mode.value = readStoredMode()
  systemDark.value = getSystemPrefersDark()
  syncBrowserChrome(resolvedTheme.value)

  if (!initialized && typeof window.matchMedia === 'function') {
    initialized = true
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    mediaListener = (event: MediaQueryListEvent) => {
      systemDark.value = event.matches
      if (mode.value === 'system') {
        applyWithZeroGhosting('system', true)
      }
    }
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', mediaListener)
    }
  }
}

export function setThemeMode(nextMode: ThemeMode, options?: { animate?: boolean }): void {
  const normalized = normalizeThemeMode(nextMode)

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized)
    } catch {
      // 隐私模式或存储受限时仍保持运行时生效
    }
  }

  applyWithZeroGhosting(normalized, options?.animate !== false)
}

export function cycleThemeMode(): void {
  const order: ThemeMode[] = ['light', 'dark', 'system']
  const idx = order.indexOf(mode.value)
  const next = order[(idx + 1) % order.length] ?? 'system'
  setThemeMode(next)
}

export function resetThemeStoreForTest(): void {
  if (mediaQuery && mediaListener && typeof mediaQuery.removeEventListener === 'function') {
    mediaQuery.removeEventListener('change', mediaListener)
  }
  mediaQuery = null
  mediaListener = null
  initialized = false
  mode.value = 'system'
  systemDark.value = false
}

export function useThemeStore() {
  return {
    mode,
    resolvedTheme,
    initThemeStore,
    setThemeMode,
    cycleThemeMode,
    normalizeThemeMode,
  }
}
