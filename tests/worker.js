// Feed the real Worker isolated requests from the two Playwright contexts.
import { createInterface } from 'node:readline'
process.env.TEST = 'true'
const { storage } = await import('../dev.js')
const { default: app } = await import('../dist/server/index.js')
const env = storage()
for await (const line of createInterface({ input: process.stdin })) {
  const { url, method, body, user, headers } = JSON.parse(line)
  const res = await app.fetch(
    new Request(url, {
      method,
      headers: { ...headers, 'oai-authenticated-user-id': user },
      body: body ? Buffer.from(body, 'base64') : undefined,
    }),
    env,
  )
  console.log(
    JSON.stringify({
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: Buffer.from(await res.arrayBuffer()).toString('base64'),
    }),
  )
}
