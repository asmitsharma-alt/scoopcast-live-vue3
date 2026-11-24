export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (/^\/(?:api|ws)\//.test(pathname)) return env.ROOM_BACKEND.fetch(request)
    return env.ASSETS.fetch(request)
  },
}
