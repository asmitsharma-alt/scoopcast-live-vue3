import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { pipeline } from 'node:stream'

const [root, port] = process.argv.slice(2)
const base = path.resolve(root)
const contentTypes = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png',
  '.webp':'image/webp', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.woff2':'font/woff2',
  '.txt':'text/plain; charset=utf-8',
}
const server = http.createServer((req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = path.resolve(base, '.' + (pathname === '/' ? '/index.html' : pathname))
    if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end()
      return
    }
    res.setHeader('Content-Type', contentTypes[path.extname(file)] || 'application/octet-stream')
    res.setHeader('Content-Length', fs.statSync(file).size)
    pipeline(fs.createReadStream(file), res, () => {})
  } catch {
    res.writeHead(400).end()
  }
})
server.listen(Number(port), '127.0.0.1', () => console.log('Serving ' + base + ' on ' + port))

