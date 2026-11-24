import { bindings, defineConfig, exports } from 'cf/config'

export default defineConfig(({ mode }) => {
  const name = mode === 'staging' ? 'scoopcast-staging' : 'scoopcast'
  return {
    worker: {
      name,
      entrypoint: './server/index.ts',
      compatibilityDate: '2026-11-20',
      workersDev: true,
      observability: { enabled: true, headSamplingRate: mode === 'staging' ? 1 : 0.1 },
      assets: { runWorkerFirst: ['/api/*', '/ws/*'] },
      exports: { GameRoom: exports.durableObject({ storage: 'sqlite' }) },
      env: {
        ROOMS: bindings.durableObject({ worker: name, exportName: 'GameRoom' }),
        SESSION_SECRET: bindings.secret(),
      },
    },
  }
})
