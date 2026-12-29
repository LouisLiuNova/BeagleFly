import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export type SpriteVariantMode = 'white-outline' | 'raw-clean' | 'both'

function normalizeSpriteVariant(value: string | undefined): SpriteVariantMode {
  if (value === 'white-outline' || value === 'raw-clean' || value === 'both') {
    return value
  }
  return 'both'
}

/**
 * 构建期裁剪未选中的精灵变体目录，使 dist/ 产物与 Workbox 预缓存一致。
 */
function spriteVariantPrunePlugin(variant: SpriteVariantMode): Plugin {
  let outDir = 'dist'
  return {
    name: 'beaglefly-sprite-variant-prune',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      if (variant === 'both') {
        return
      }
      const unusedVariant = variant === 'white-outline' ? 'raw-clean' : 'white-outline'
      const spritesRoot = path.join(outDir, 'sprites')
      if (!fs.existsSync(spritesRoot)) {
        return
      }
      for (const entry of fs.readdirSync(spritesRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) {
          continue
        }
        const target = path.join(spritesRoot, entry.name, unusedVariant)
        if (fs.existsSync(target)) {
          fs.rmSync(target, { recursive: true, force: true })
        }
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const spriteVariant = normalizeSpriteVariant(env.VITE_SPRITE_VARIANT)
  const devPort = Number(process.env.PORT) || 54173

  const workboxGlobIgnores: string[] = ['_headers', '_redirects']
  if (spriteVariant === 'white-outline') {
    workboxGlobIgnores.push('sprites/**/raw-clean/**')
  } else if (spriteVariant === 'raw-clean') {
    workboxGlobIgnores.push('sprites/**/white-outline/**')
  }

  return {
    plugins: [
      vue(),
      tailwindcss(),
      spriteVariantPrunePlugin(spriteVariant),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'fonts/*.woff2'],
        manifest: {
          name: '多栋快飞！BeagleFly',
          short_name: '多栋快飞',
          description: '深潜蓄力、破水高飞、大耳滑翔——非商业开源同人离线 Web/PWA 街机游戏。',
          lang: 'zh-CN',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'landscape',
          theme_color: '#FAF6EE',
          background_color: '#FAF6EE',
          icons: [
            {
              src: '/favicon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,json,ogg,webm}'],
          globIgnores: workboxGlobIgnores,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    define: {
      __BEAGLEFLY_SPRITE_VARIANT__: JSON.stringify(spriteVariant),
    },
    server: {
      host: '127.0.0.1',
      port: devPort,
      strictPort: false,
    },
    preview: {
      host: '127.0.0.1',
      port: 54174,
      strictPort: false,
    },
  }
})
