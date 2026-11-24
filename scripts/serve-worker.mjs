import { randomBytes } from 'node:crypto'

process.env.CLOUDFLARE_INCLUDE_PROCESS_ENV = 'true'
process.env.SESSION_SECRET ||= randomBytes(32).toString('hex')

const { createServer, preview } = await import('vite')
const development = process.argv[2] === '--dev'
const port = Number(process.argv[development ? 3 : 2] || (development ? 5174 : 4181))
const listen = { host: '127.0.0.1', port, strictPort: true }
const server = development ? await createServer({ server: listen }) : await preview({ preview: listen })
if (development) await server.listen()
server.printUrls()
