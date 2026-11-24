import { copyFile, cp, mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'

const output = await mkdtemp('.cloudflare/pages-staging-')
await cp('.cloudflare/output/v1/workers/default/assets', output, { recursive: true })
for (const file of ['_worker.js', '_routes.json']) {
  await copyFile(join('pages', file), join(output, file))
}
console.log(output)
