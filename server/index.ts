import { GameRoom } from './room'
import { fields } from './room-state'

export { GameRoom }

type Env = { ROOMS: DurableObjectNamespace<GameRoom>; SESSION_SECRET: string }
const cookieName = 'scoopcast_session'
const maxAge = 86_400
const encoder = new TextEncoder()
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const attempts = new Map<string, { until: number; count: number }>()
let keyCache: { secret: string; key: Promise<CryptoKey> } | undefined

function response(body: object, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } })
}

function signingKey(secret: string) {
  if (!keyCache || keyCache.secret !== secret) keyCache = { secret, key: crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']) }
  return keyCache.key
}

function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
}

async function identity(request: Request, key: CryptoKey) {
  const cookie = request.headers.get('Cookie')?.split(';').map(item => item.trim()).find(item => item.startsWith(`${cookieName}=`))
  const token = cookie?.slice(cookieName.length + 1) || ''
  const match = /^(p_[a-f0-9]{32})\.(\d{10})\.([a-f0-9]{64})$/.exec(token)
  if (!match || Number(match[2]) <= Math.floor(Date.now() / 1000)) return null
  const signature = Uint8Array.from(match[3].match(/../g)!, value => parseInt(value, 16))
  return await crypto.subtle.verify('HMAC', key, signature, encoder.encode(`${match[1]}.${match[2]}`)) ? match[1] : null
}

function limited(request: Request, type: string, limit: number) {
  const now = Date.now()
  const key = `${type}:${request.headers.get('CF-Connecting-IP') || 'local'}`
  const existing = attempts.get(key)
  if (existing && existing.until > now) return ++existing.count > limit
  if (attempts.size >= 2048) {
    for (const [key, item] of attempts) if (item.until <= now) attempts.delete(key)
    if (attempts.size >= 2048 && !attempts.has(key)) return true
  }
  attempts.set(key, { until: now + 60_000, count: 1 })
  return false
}

function newCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), byte => alphabet[byte % alphabet.length]).join('')
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api/healthz' && request.method === 'GET') {
      return env.SESSION_SECRET?.length >= 32 ? response({ ok: true }) : response({ ok: false }, 503)
    }
    if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) return response({ error: 'Multiplayer is temporarily unavailable.' }, 503)
    if (request.headers.get('Origin') !== url.origin) return response({ error: 'Invalid request origin.' }, 403)

    const key = await signingKey(env.SESSION_SECRET)
    const id = await identity(request, key)
    if (url.pathname === '/api/session' && request.method === 'POST') {
      if (id) return response({ playerId: id })
      if (limited(request, 'session', 30)) return response({ error: 'Too many requests. Try again shortly.' }, 429)
      const playerId = `p_${crypto.randomUUID().replaceAll('-', '')}`
      const token = `${playerId}.${Math.floor(Date.now() / 1000) + maxAge}`
      const signature = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(token)))
      const secure = url.protocol === 'https:' ? '; Secure' : ''
      return response({ playerId }, 200, { 'Set-Cookie': `${cookieName}=${token}.${signature}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}` })
    }

    if (!id) return response({ error: 'Start a browser session first.' }, 401)
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      if (limited(request, 'create', 20)) return response({ error: 'Too many rooms created. Try again shortly.' }, 429)
      const raw = await request.text()
      if (raw.length > 512) return response({ error: 'Invalid room profile.' }, 400)
      let profile
      try { profile = fields(JSON.parse(raw)) } catch { return response({ error: 'Invalid room profile.' }, 400) }
      try {
        for (let attempt = 0; attempt < 8; attempt++) {
          const code = newCode()
          if (await env.ROOMS.getByName(code).create(code, id, profile)) return response({ roomCode: code }, 201)
        }
      } catch (error) {
        console.error('Room creation failed', error)
      }
      return response({ error: 'Could not create a room. Try again shortly.' }, 503)
    }
    const code = /^\/ws\/([A-Z0-9]{4})$/.exec(url.pathname)?.[1]
    if (code && request.method === 'GET') {
      if (limited(request, 'connect', 120)) return response({ error: 'Too many connection attempts.' }, 429)
      const headers = new Headers(request.headers)
      headers.set('X-Room-Member', id)
      headers.delete('Cookie')
      return env.ROOMS.getByName(code).fetch(new Request(request, { headers }))
    }
    return response({ error: 'Route not found.' }, 404)
  },
} satisfies ExportedHandler<Env>
