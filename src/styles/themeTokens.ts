export type ResolvedTheme = 'light' | 'dark'
export type ThemeMode = 'light' | 'dark' | 'system'

export interface ThemeTokenSet {
  bg: string
  surface: string
  'surface-muted': string
  'surface-elevated': string
  'surface-sheet': string
  fg: string
  'fg-muted': string
  'fg-subtle': string
  border: string
  'border-subtle': string
  'crayon-ink': string
  'crayon-shadow': string
  ring: string
  primary: string
  'primary-hover': string
  'primary-fg': string
  secondary: string
  'secondary-hover': string
  'secondary-fg': string
  accent: string
  'accent-fg': string
  success: string
  'success-fg': string
  info: string
  'info-fg': string
  warning: string
  'warning-fg': string
  destructive: string
  'destructive-fg': string
}

/**
 * 亮色：低饱和奶油手账纸底 (#FAF6EE)，搭配暖陶橘与薄荷青蜡笔主色。
 */
export const LIGHT_TOKENS: ThemeTokenSet = {
  bg: '#FAF6EE',
  surface: '#FFFDF8',
  'surface-muted': '#F2ECE0',
  'surface-elevated': '#FFFFFF',
  'surface-sheet': '#FFFDF7',
  fg: '#2B211A',
  'fg-muted': '#57483D',
  'fg-subtle': '#6B5B4E',
  border: '#7B6655',
  'border-subtle': '#D8CCBA',
  'crayon-ink': '#362820',
  'crayon-shadow': '#362820',
  ring: '#B0441B',
  primary: '#B8481F',
  'primary-hover': '#9E3C18',
  'primary-fg': '#FFFFFF',
  secondary: '#1E6B69',
  'secondary-hover': '#175654',
  'secondary-fg': '#FFFFFF',
  accent: '#F0C65A',
  'accent-fg': '#2B211A',
  success: '#1E6A45',
  'success-fg': '#FFFFFF',
  info: '#1E5C8A',
  'info-fg': '#FFFFFF',
  warning: '#8F5200',
  'warning-fg': '#FFFFFF',
  destructive: '#A82727',
  'destructive-fg': '#FFFFFF',
}

/**
 * 暗色：非纯黑绘本星夜底 (#182032)，独立校准低眩光柔和粉彩主色与高对比奶油墨线。
 */
export const DARK_TOKENS: ThemeTokenSet = {
  bg: '#182032',
  surface: '#202A40',
  'surface-muted': '#28344E',
  'surface-elevated': '#2E3B59',
  'surface-sheet': '#202A40',
  fg: '#F3EFE6',
  'fg-muted': '#C8C2B8',
  'fg-subtle': '#AFA89D',
  border: '#7B89A6',
  'border-subtle': '#3D4B69',
  'crayon-ink': '#E6DFD3',
  'crayon-shadow': '#0D121E',
  ring: '#FFAC6B',
  primary: '#F08A4B',
  'primary-hover': '#F6A068',
  'primary-fg': '#1A1410',
  secondary: '#6ECAC2',
  'secondary-hover': '#88D8D1',
  'secondary-fg': '#112224',
  accent: '#F5D47A',
  'accent-fg': '#241C0A',
  success: '#6AD29B',
  'success-fg': '#0E261A',
  info: '#7DC2F5',
  'info-fg': '#0E2133',
  warning: '#F5BE62',
  'warning-fg': '#291B05',
  destructive: '#FF8F8F',
  'destructive-fg': '#330D0D',
}

export const THEME_TOKENS: Record<ResolvedTheme, ThemeTokenSet> = {
  light: LIGHT_TOKENS,
  dark: DARK_TOKENS,
}
