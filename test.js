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
      headers: { 'x-studio': '02', 'content-type': type, 'content-length': String(payload.length) },
      body: payload,
    }),
    db,
  )
const file = await (await send('media', bytes, 'image/png')).json()
const download = await app.fetch(new Request('https://studio/media/' + file.id), db)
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
const history = await (await app.fetch(new Request('https://studio/editions'), db)).json()
assert.equal(history.length, 2)
assert.deepEqual(history[0].project, study.project)
console.log('Media round trip, version history, pin coordinates and competing branch writes passed')
