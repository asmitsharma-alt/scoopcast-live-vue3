import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cloudflare } from '@cloudflare/vite-plugin'

const offlineShell = {
  name: 'guess-the-frame-offline-shell',
  apply: 'build',
  writeBundle({ dir }) {
    if (this.environment.name !== 'client') return
    const dist = path.resolve(dir)
    const assets = fs.readdirSync(path.join(dist, 'assets')).filter(file => !/^browser-/.test(file))
      .map(file => '/assets/' + file)
    const shell = ['/', '/audio/doomsday-hum.mp3', '/audio/doomsday-ticks.mp3', '/audio/doomsday-reveal.mp3', '/css/game.css?v=borderless', '/css/tailwind.min.css',
      '/bg/doomsday-home-logo.svg', '/bg/marvel-portraits.svg', '/bg/comic-icons.svg', '/bg/art-credits.txt', '/bg/doom-clock.svg', '/bg/eclipse.svg', '/bg/cinema_bg-fast.webp', '/bg/fast/cinema_bg-mobile.webp',
      ...['default-unshadowed', 'pointer', 'text'].flatMap(name => ['/cursors/' + name + '.png', '/cursors/' + name + '-2x.png']),
      ...['aman', 'amish', 'aziz', 'vish'].map(name => '/avvtar/' + name + '-hero.svg'), ...assets]
    const version = createHash('sha256')
    for (const url of shell) version.update(fs.readFileSync(path.join(dist, url.split('?')[0].slice(1) || 'index.html')))
    const workerSource = fs.readFileSync('src/service-worker.js', 'utf8')
    version.update(workerSource)
    const worker = workerSource
      .replace('__CACHE_VERSION__', version.digest('hex').slice(0, 12))
      .replace('__SHELL_ASSETS__', JSON.stringify(shell))
    fs.writeFileSync(path.join(dist, 'sw.js'), worker)
  },
}

export default defineConfig({
  plugins: [cloudflare(), vue({ template: { transformAssetUrls: false, compilerOptions: { whitespace: 'preserve' } } }), offlineShell],
  build: { target: 'esnext' },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
})

