const paths = {
  hum: '/audio/doomsday-hum.mp3',
  ticks: '/audio/doomsday-ticks.mp3',
  reveal: '/audio/doomsday-reveal.mp3',
}

export function createDoomsdayAudio(sound, isLobby) {
  const buffers = new Map()
  let load
  let hum

  function startBuffer(cue, { volume = 1, loop = false, offset = 0, duration } = {}) {
    const buffer = buffers.get(cue)
    if (!buffer || sound.ctx?.state !== 'running') return
    const source = sound.ctx.createBufferSource()
    const gain = sound.ctx.createGain()
    source.buffer = buffer
    source.loop = loop
    gain.gain.value = volume
    source.connect(gain)
    gain.connect(sound.masterGain)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
    }
    source.start(0, offset, duration)
    return source
  }

  function syncLobby() {
    if (isLobby() && sound._ok('hum') && sound.ctx?.state === 'running') {
      hum ||= startBuffer('hum', { volume: .48, loop: true })
    } else if (hum) {
      hum.stop()
      hum = undefined
    }
  }

  function prepare() {
    if (!sound.ctx || sound.muted || load) return
    load = Promise.all(Object.entries(paths).map(async ([cue, path]) => {
      try {
        const response = await fetch(path)
        if (!response.ok) return
        buffers.set(cue, await sound.ctx.decodeAudioData(await response.arrayBuffer()))
        syncLobby()
      } catch {
        // Keep the existing synthesized effects if a cue fails to load.
      }
    }))
  }

  return {
    prepare,
    syncLobby,
    tick(seconds) {
      return startBuffer('ticks', { offset: 5 - seconds, duration: .35 })
    },
    reveal() {
      return startBuffer('reveal', { volume: .72 })
    },
  }
}
