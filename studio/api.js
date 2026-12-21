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
  const optional = (v, n) => v == null || s(v, n)
  const ref = (v) => v == null || identifier(v)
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
    ref(r.actor) &&
    ref(p.avatar) &&
    ref(p.journal) &&
    (!p.kind || ['Person', 'Undertaking', 'Organism', 'Place'].includes(p.kind)) &&
    optional(p.purpose, 900) &&
    optional(p.rules, 900) &&
    optional(p.direction, 450) &&
    optional(p.affected, 450) &&
    optional(p.status, 48) &&
    (p.links == null ||
      (Array.isArray(p.links) &&
        p.links.every(
          (l) =>
            identifier(l.id) &&
            identifier(l.to) &&
            l.to !== p.id &&
            identifier(l.version) &&
            s(l.role, 100) &&
            optional(l.why, 800),
        ))) &&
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
            ref(m.related) &&
            ref(m.actor) &&
            (m.completed == null || typeof m.completed === 'boolean') &&
            ref(m.responsible) &&
            optional(m.review, 500) &&
            optional(m.kind, 60) &&
            optional(m.occurred, 10) &&
            (!m.from || (identifier(m.from.item) && ref(m.from.note) && ref(m.from.version))) &&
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
async function findEdition(db, owner, id) {
  const base = starting.find((r) => r.id === id)
  if (base) return base
  const row = await db
    .prepare('SELECT content FROM editions WHERE id=? AND (owner IS NULL OR owner=?)')
    .bind(id, owner)
    .first()
  return row && JSON.parse(row.content)
}
const mediaKey = (id, owner) =>
  id.startsWith('p-') ? 'private/' + encodeURIComponent(owner) + '/' + id : id
async function art(req, env, url) {
  const db = env.DB
  const owner = req.headers.get('oai-authenticated-user-id')
  if (!owner) return reply('Sign in to this site to use the studio.', 401)
  if (!['GET', 'POST'].includes(req.method)) return reply('Invalid method', 405)
  const write = req.method === 'POST'
  if (
    write &&
    (req.headers.get('x-studio') !== '03' ||
      (req.headers.has('origin') && req.headers.get('origin') !== url.origin))
  )
    return reply('Invalid origin', 403)
  if (url.pathname.startsWith('/invitations')) return invitations(req, env, url, owner)
  if (url.pathname === '/editions') {
    if (!write) {
      const { results } = await db
        .prepare(
          'SELECT seq,content FROM editions WHERE (owner IS NULL OR owner=?) AND seq > ? ORDER BY seq LIMIT 8',
        )
        .bind(owner, Number(url.searchParams.get('after')) || 0)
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
      const prev = await findEdition(db, owner, r.parent)
      if (prev?.project?.id !== r.project.id) return reply('Unknown starting point', 400)
    } else if (r.project.id !== r.id) return reply('Missing origin', 400)
    if (starting.some((e) => e.id === r.id)) return reply('Reserved edition', 400)
    r.date = Date.now()
    delete r.seq
    const result = await db
      .prepare('INSERT OR IGNORE INTO editions(id,lineage,content,owner) VALUES (?,?,?,?)')
      .bind(r.id, JSON.stringify([owner, r.parent || r.id, r.branch]), JSON.stringify(r), owner)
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
    const id = 'p-' + crypto.randomUUID()
    await env.BUCKET.put(mediaKey(id, owner), req.body, { httpMetadata: { contentType: type } })
    return reply({ id })
  }
  const id = url.pathname.slice(7)
  if (!identifier(id) || write) return reply('Unknown file', 404)
  return readMedia(req, env, mediaKey(id, owner))
}
async function readMedia(req, env, key) {
  const range = req.headers.get('range')
  const obj = await env.BUCKET.get(key, range ? { range: req.headers } : undefined)
  if (!obj) return reply('File unavailable', 404)
  const type = obj.httpMetadata?.contentType || 'application/octet-stream'
  const headers = {
    'content-type': type,
    'accept-ranges': 'bytes',
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, no-store',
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
