const reply = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const kinds = ['Revision', 'Alternative', 'Experience', 'Decision', 'Question', 'Note', 'Proposal']
function valid(x) {
  const ok = (v, n) => typeof v === 'string' && v.length <= n
  return (
    x &&
    ok(x.id, 36) &&
    /^[0-9a-f-]{36}$/.test(x.id) &&
    kinds.includes(x.kind) &&
    ok(x.title, 110) &&
    x.title.trim() &&
    ok(x.text, 8000) &&
    x.text.trim() &&
    ok(x.why, 3000) &&
    ok(x.author, 60) &&
    x.author.trim() &&
    ok(x.parent, 40) &&
    ok(x.other, 40) &&
    ok(x.url, 700) &&
    (!x.url || /^https:\/\/[^\s]+$/i.test(x.url)) &&
    ['Numbers', 'Words'].includes(x.labels) &&
    ['Oxide', 'Cobalt', 'Charcoal'].includes(x.ink)
  )
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (url.pathname === '/editions' || url.pathname.startsWith('/media')) return art(req, env, url)
    if (url.pathname === '/' || url.pathname === '/001')
      return new Response(url.pathname === '/' ? studio : html, {
        headers: {
          'content-type': 'text/html;charset=utf-8',
          'Cache-Control': 'no-cache',
          'Referrer-Policy': 'no-referrer',
        },
      })
    if (url.pathname != '/entries') return new Response('', { status: 404 })
    const db = env.DB
    if (req.method === 'GET') {
      const cursor = Math.max(0, Number(url.searchParams.get('after')) || 0)
      const { results } = await db
        .prepare('SELECT seq,content FROM entries WHERE seq > ? ORDER BY seq LIMIT 80')
        .bind(cursor)
        .all()
      return reply(results.map((row) => ({ seq: row.seq, ...JSON.parse(row.content) })))
    }
    if (
      req.method !== 'POST' ||
      req.headers.get('content-type') !== 'application/json' ||
      (req.headers.get('origin') && req.headers.get('origin') !== url.origin)
    )
      return reply('Invalid request', 403)
    const data = await req.text()
    if (data.length > 30000) return reply('Entry too long', 413)
    let x
    try {
      x = JSON.parse(data)
    } catch {
      return reply('Invalid record', 400)
    }
    if (!valid(x)) return reply('Check the fields and use an HTTPS address for links.', 400)
    const lookup = async (id) =>
      initial.base.find((r) => r.id === id) ||
      (await db.prepare('SELECT id FROM entries WHERE id = ?').bind(id).first())
    if (!(await lookup(x.parent)) || (x.other && !(await lookup(x.other))))
      return reply('Add the earlier contribution first.', 409)
    const { id, parent, kind, author, text, title, why, url: link, other, ink, labels } = x
    const record = {
      id,
      parent,
      kind,
      author,
      text,
      title,
      why,
      url: link,
      other,
      ink,
      labels,
      stage: 2,
      time: new Date().toISOString(),
    }
    const res = await db
      .prepare('INSERT OR IGNORE INTO entries(id,content) VALUES (?,?)')
      .bind(id, JSON.stringify(record))
      .run()
    return reply({ added: !!res.meta.changes })
  },
}
