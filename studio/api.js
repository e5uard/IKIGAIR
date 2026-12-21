const types = [
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/png',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
  'audio/mp4',
  'audio/flac',
  'application/pdf',
  'text/plain',
  'application/octet-stream',
]
const identifier = (x) => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(x)
function shape(r) {
  const s = (v, n) => typeof v === 'string' && v.length <= n
  const p = r?.project
  const ok = (a) => s(a.author, 150) && identifier(a.id) && s(a.name, 350)
  return (
    identifier(r?.id) &&
    s(r.branch, 60) &&
    r.branch.trim() &&
    s(r.author, 120) &&
    s(r.label, 500) &&
    identifier(p?.id) &&
    s(p.title, 100) &&
    Array.isArray(p.sections) &&
    p.sections.length &&
    p.sections.every(
      (c) =>
        identifier(c.id) &&
        s(c.name, 120) &&
        Array.isArray(c.items) &&
        c.items.every(
          (m) =>
            ok(m) &&
            ['text', 'image', 'audio', 'video', 'pdf', 'file'].includes(m.type) &&
            (m.type === 'text' ? s(m.text, 100000) : identifier(m.src)) &&
            Array.isArray(m.notes) &&
            m.notes.every(
              (n) =>
                ok(n) &&
                s(n.text, 16000) &&
                ['x', 'y', 'time', 'page'].every((k) => n[k] == null || Number.isFinite(n[k])),
            ),
        ),
    )
  )
}
async function art(req, env, url) {
  const db = env.DB
  const write = req.method === 'POST'
  if (
    write &&
    (req.headers.get('x-studio') !== '02' ||
      (req.headers.has('origin') && req.headers.get('origin') !== url.origin))
  )
    return reply('Invalid origin', 403)
  if (url.pathname === '/editions') {
    if (!write) {
      const { results } = await db
        .prepare('SELECT seq,content FROM editions WHERE seq > ? ORDER BY seq LIMIT 8')
        .bind(Number(url.searchParams.get('after')) || 0)
        .all()
      return reply(results.map((row) => ({ seq: row.seq, ...JSON.parse(row.content) })))
    }
    const raw = await req.text()
    if (raw.length > 380000)
      return reply('This edition has too much text. Start another undertaking.', 413)
    let r
    try {
      r = JSON.parse(raw)
      if (!shape(r)) return reply('Check the title or material.', 400)
    } catch {
      return reply('Invalid edition.', 400)
    }
    if (r.parent) {
      if (!identifier(r.parent)) return reply('Invalid parent', 400)
      const prev =
        starting.find((a) => a.id === r.parent) ||
        JSON.parse(
          (await db.prepare('SELECT content FROM editions WHERE id=?').bind(r.parent).first())
            ?.content || 'null',
        )
      if (prev?.project?.id !== r.project.id) return reply('Unknown starting point', 400)
    } else if (r.project.id !== r.id) return reply('Missing origin', 400)
    r.date = Date.now()
    delete r.seq
    const result = await db
      .prepare('INSERT OR IGNORE INTO editions(id,lineage,content) VALUES (?,?,?)')
      .bind(r.id, JSON.stringify([r.parent || r.id, r.branch]), JSON.stringify(r))
      .run()
    return result.meta.changes
      ? reply(r)
      : reply('Another edit arrived first. Try again on a new branch.', 409)
  }
  if (write && url.pathname === '/media') {
    const type = req.headers.get('content-type')
    const size = Number(req.headers.get('content-length'))
    if (!types.includes(type) || !size || size > 32 * 1024 * 1024)
      return reply('Choose a file up to 32 MB.', 400)
    const id = crypto.randomUUID()
    await env.BUCKET.put(id, req.body, { httpMetadata: { contentType: type } })
    return reply({ id })
  }
  const id = url.pathname.slice(7)
  if (!identifier(id) || write) return reply('Unknown file', 404)
  const range = req.headers.get('range')
  const obj = await env.BUCKET.get(id, range ? { range: req.headers } : undefined)
  if (!obj) return reply('File unavailable', 404)
  const type = obj.httpMetadata?.contentType || 'application/octet-stream'
  const headers = {
    'content-type': type,
    'accept-ranges': 'bytes',
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, max-age=3600',
    'content-security-policy': "default-src 'none'; sandbox",
    'content-length': String(obj.size),
  }
  if (type === 'application/octet-stream') headers['content-disposition'] = 'attachment'
  if (range && obj.range) {
    const { offset, length } = obj.range
    headers['content-range'] = 'bytes ' + offset + '-' + (offset + length - 1) + '/' + obj.size
    headers['content-length'] = String(length)
    return new Response(obj.body, { status: 206, headers })
  }
  return new Response(obj.body, { headers })
}
