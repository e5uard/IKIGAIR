import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import fs from 'node:fs'
import './build.js'
const { default: app } = await import('./dist/server/index.js')
export function storage(file = ':memory:') {
  const sql = new DatabaseSync(file)
  if (!sql.prepare("SELECT name FROM sqlite_master WHERE name='entries'").get())
    sql.exec(fs.readFileSync('drizzle/0000_entries.sql', 'utf8'))
  if (!sql.prepare("SELECT name FROM sqlite_master WHERE name='editions'").get())
    sql.exec(fs.readFileSync('drizzle/0001_editions.sql', 'utf8'))
  sql.exec('PRAGMA foreign_keys=ON')
  if (!sql.prepare("SELECT name FROM sqlite_master WHERE name='invitations'").get())
    sql.exec(fs.readFileSync('drizzle/0002_invitations.sql', 'utf8'))
  const files = new Map()
  const BUCKET = {
    async put(id, body, meta) {
      const bytes = Buffer.from(await new Response(body).arrayBuffer())
      if (file === ':memory:') files.set(id, { body: bytes, size: bytes.length, ...meta })
      else {
        fs.mkdirSync('files', { recursive: true })
        fs.writeFileSync('files/' + encodeURIComponent(id), bytes)
        fs.writeFileSync('files/' + encodeURIComponent(id) + '.json', JSON.stringify(meta))
      }
    },
    async get(id) {
      if (file === ':memory:') return files.get(id)
      if (!fs.existsSync('files/' + encodeURIComponent(id))) return null
      const body = fs.readFileSync('files/' + encodeURIComponent(id))
      return {
        body,
        size: body.length,
        ...JSON.parse(fs.readFileSync('files/' + encodeURIComponent(id) + '.json')),
      }
    },
  }
  return {
    BUCKET,
    DB: {
      prepare(q) {
        return {
          bind(...values) {
            let st = sql.prepare(q)
            return {
              first: () => st.get(...values),
              all: () => ({ results: st.all(...values) }),
              run: () => ({ meta: st.run(...values) }),
            }
          },
        }
      },
    },
  }
}
if (!process.env.TEST) {
  const env = storage('local.sqlite')
  createServer(async (req, res) => {
    try {
      // Loopback only. Sites injects a verified identity in production.
      req.headers['oai-authenticated-user-id'] = 'developer'
      const parts = []
      for await (const p of req) parts.push(p)
      const response = await app.fetch(
        new Request('http://' + req.headers.host + req.url, {
          headers: req.headers,
          method: req.method,
          body: parts.length ? Buffer.concat(parts) : undefined,
        }),
        env,
      )
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (e) {
      res.writeHead(500)
      res.end('Server error')
    }
  }).listen(
    Number(process.argv[process.argv.indexOf('--port') + 1]) || Number(process.env.PORT) || 5173,
    '127.0.0.1',
  )
}
