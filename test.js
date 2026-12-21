import assert from 'node:assert/strict'
process.env.TEST = 'true'
const { storage } = await import('./dev.js')
const { default: app } = await import('./dist/server/index.js')
const db = storage()
const read = async (n) => (await app.fetch(new Request('https://studio/entries?after=' + n), db)).json()
const post = (record) =>
  app.fetch(
    new Request('https://studio/entries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(record),
    }),
    db,
  )
const a = {
  id: crypto.randomUUID(),
  parent: 'studio',
  author: 'A',
  text: 'Try another',
  title: 'Caller',
  kind: 'Alternative',
  why: 'space',
  labels: 'Words',
  ink: 'Cobalt',
  url: '',
  other: '',
}
const b = { ...a, id: crypto.randomUUID(), author: 'B', labels: 'Numbers' }
await Promise.all([post(a), post(b)])
assert.equal((await read(0)).length, 2)
assert.equal((await read(1)).length, 1)
assert.equal((await post({ ...a, title: 'overwritten' })).status, 200)
assert.equal((await read(0))[0].title, 'Caller')
assert.equal((await post({ ...b, url: 'javascript:abc' })).status, 400)
assert.equal((await post({ ...b, parent: 'missing' })).status, 409)
const report = { ...a, id: crypto.randomUUID(), parent: a.id, kind: 'Experience', author: 'B' }
await post(report)
await post({ ...a, id: crypto.randomUUID(), kind: 'Decision', parent: report.id, other: b.id })
const rows = await read(2)
assert.equal(rows[1].other, b.id)
assert.equal(rows[0].parent, a.id)
assert.equal(rows[1].parent, rows[0].id)
console.log('SQLite two writers, history, validation, deduplication and response passed')
const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
const send = (name, payload, type = 'application/json') =>
  app.fetch(
    new Request('https://studio/' + name, {
      method: 'POST',
      headers: {
        'x-studio': '03',
        'oai-authenticated-user-id': 'alice',
        'content-type': type,
        'content-length': String(payload.length),
      },
      body: payload,
    }),
    db,
  )
const file = await (await send('media', bytes, 'image/png')).json()
const download = await app.fetch(
  new Request('https://studio/media/' + file.id, { headers: { 'oai-authenticated-user-id': 'alice' } }),
  db,
)
assert.deepEqual(new Uint8Array(await download.arrayBuffer()), bytes)
assert.equal(download.headers.get('content-type'), 'image/png')
const study = {
  id: crypto.randomUUID(),
  parent: 'b3',
  author: 'A',
  label: 'Place file',
  branch: 'main',
  project: {
    id: 'book',
    title: 'book computer',
    sections: [
      {
        id: 'material',
        name: 'Material',
        items: [
          {
            id: 'sample',
            name: 'sample.png',
            author: 'A',
            type: 'image',
            src: file.id,
            notes: [{ id: 'n', x: 10, y: 15, name: 'corner', author: 'A', text: 'Here' }],
          },
        ],
      },
    ],
  },
}
assert.equal((await send('editions', JSON.stringify(study))).status, 200)
assert.equal((await send('editions', JSON.stringify({ ...study, id: crypto.randomUUID() }))).status, 409)
assert.equal(
  (await send('editions', JSON.stringify({ ...study, id: crypto.randomUUID(), branch: 'other' })))
    .status,
  200,
)
const history = await (
  await app.fetch(
    new Request('https://studio/editions', { headers: { 'oai-authenticated-user-id': 'alice' } }),
    db,
  )
).json()
assert.equal(history.length, 2)
assert.deepEqual(history[0].project, study.project)
console.log('Media round trip, version history, pin coordinates and competing branch writes passed')
const call = (user, path, body) =>
  app.fetch(
    new Request('https://studio/' + path, {
      headers: { ...(user ? { 'oai-authenticated-user-id': user } : {}), 'x-studio': '03' },
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    }),
    db,
  )
const get = async (user, path) => (await call(user, path)).json()
assert.equal((await call(null, 'editions')).status, 401)
assert.deepEqual(await get('bob', 'editions'), [])
assert.equal((await call('bob', 'media/' + file.id)).status, 404)
const prompt = {
  version: study.id,
  material: 'sample',
  point: 'n',
  question: 'Touch?',
  author: 'A',
  listed: false,
  writable: true,
}
assert.equal((await call('bob', 'invitations', prompt)).status, 404)
const create = async (props) =>
  'invitations/' + (await (await call('alice', 'invitations', { ...prompt, ...props })).json()).id
const link = await create({})
assert.equal((await get('bob', 'invitations')).length, 1)
const context = await get('bob', link)
assert.equal(context.material.notes[0].id, 'n')
assert.equal(context.version, undefined)
assert.equal(context.material.src, undefined)
assert.equal(context.owner, undefined)
assert.deepEqual(new Uint8Array(await (await call('bob', link + '/file')).arrayBuffer()), bytes)
const other = await create({
  version: 'b3',
  material: 'shell',
  point: 'grain',
  listed: true,
  writable: false,
})
assert.equal((await get('bob', other)).material.notes.length, 1)
assert.equal((await get('bob', 'invitations')).length, 2)
const answer = { author: 'B', body: 'Try oak.' }
assert.equal((await call('bob', other + '/respond', answer)).status, 403)
const response = (await (await call('bob', link + '/respond', answer)).json()).id
assert.equal((await get('alice', link)).responses[0].body, answer.body)
assert.equal((await call('alice', link + '/withdraw', { response })).status, 403)
assert.equal((await call('bob', link + '/withdraw', { response })).status, 200)
assert.equal((await get('alice', link)).responses.length, 0)
assert.equal((await call('bob', link + '/close', {})).status, 403)
await call('bob', link + '/respond', answer)
assert.equal((await call('alice', link + '/close', {})).status, 200)
assert.equal((await call('bob', link + '/file')).status, 404)
assert.equal((await call('bob', link)).status, 404)
assert.equal((await get('alice', 'editions')).length, 2)
console.log(
  'Account isolation, discovery, invitation permissions, attribution, withdrawal and closure passed',
)
