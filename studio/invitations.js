// Invitations resolve one immutable edition server-side. Never serialize the
// rest of that edition, account identifiers, or a private bucket key.
function fragment(r, material, point) {
  const section = r?.project.sections.find((c) => c.items.some((m) => m.id === material))
  const m = section?.items.find((i) => i.id === material)
  const n = m?.notes.find((p) => p.id === point)
  if (!m || (point && !n)) return
  const { id, name, type, author, text } = m
  const notes = []
  if (n) {
    const { id, name, author, text, x, y, page, time, quote, start } = n
    notes.push({ id, name, author, text, x, y, page, time, quote, start })
  }
  return {
    title: r.project.title,
    section: section.name,
    ordinal: n ? m.notes.indexOf(n) + 1 : 0,
    material: {
      id,
      name,
      type,
      author,
      text,
      notes,
      src: ['tone', 'paper', 'book'].includes(m.src) ? m.src : undefined,
    },
    file: m.src,
  }
}

async function invitations(req, env, url, user) {
  const db = env.DB
  const [, , id, action, extra] = url.pathname.split('/')
  const write = req.method === 'POST'
  const missing = () => reply('This invitation is closed or unavailable.', 404)
  if (extra != null || (id && !identifier(id))) return missing()
  let input
  if (write) {
    const raw = await req.text()
    if (raw.length > 32000) return reply('Too long.', 413)
    try {
      input = JSON.parse(raw)
    } catch {
      return reply('Invalid request.', 400)
    }
  }
  const filled = (s, max) => typeof s === 'string' && s.trim() && s.length <= max
  if (!id) {
    if (!write) {
      const { results } = await db
        .prepare(
          `SELECT i.id,version,question,author,listed,writable,created,i.owner=? AS mine,
        (SELECT MAX(created) FROM responses WHERE invitation=i.id AND owner<>?) AS latest,
        (SELECT json_extract(content,'$.project.title') FROM editions WHERE id=i.version) AS title,
        (SELECT COUNT(*) FROM responses WHERE invitation=i.id) AS total
        FROM invitations i WHERE listed=1 OR owner=? OR EXISTS
        (SELECT 1 FROM responses WHERE invitation=i.id AND owner=?)
        ORDER BY created DESC`,
        )
        .bind(user, user, user, user)
        .all()
      return reply(
        results.map(({ version, ...row }) => ({
          ...row,
          title: row.title || starting.find((e) => e.id === version)?.project.title,
        })),
      )
    }
    const { version, material, point, question, author, listed, writable } = input || {}
    if (
      !identifier(version) ||
      !identifier(material) ||
      (point !== '' && !identifier(point)) ||
      !filled(question, 500) ||
      !filled(author, 60) ||
      typeof listed !== 'boolean' ||
      typeof writable !== 'boolean'
    )
      return reply('Check your question and credit.', 400)
    const source = await findEdition(db, user, version)
    if (!fragment(source, material, point)) return missing()
    const key = crypto.randomUUID()
    await db
      .prepare('INSERT INTO invitations VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(
        key,
        user,
        version,
        material,
        point,
        question.trim(),
        author.trim(),
        +listed,
        +writable,
        Date.now(),
      )
      .run()
    return reply({ id: key })
  }
  const invite = await db.prepare('SELECT * FROM invitations WHERE id=?').bind(id).first()
  if (!invite) return missing()
  const { owner, version, material, point, question, author, listed, writable, created } = invite
  const mine = user === owner
  if (!write) {
    const r = await findEdition(db, owner, version)
    const part = fragment(r, material, point)
    if (!part) return missing()
    const { file, ...shared } = part
    if (action === 'file' && identifier(file) && !part.material.src)
      return readMedia(req, env, mediaKey(file, owner))
    if (action) return missing()
    const { results } = await db
      .prepare(
        'SELECT id,author,body,created,owner=? AS mine FROM responses WHERE invitation=? ORDER BY created,rowid',
      )
      .bind(user, id)
      .all()
    return reply({
      id,
      mine,
      question,
      author,
      listed,
      writable,
      created,
      version: mine ? version : undefined,
      ...shared,
      responses: results,
    })
  }
  if (action === 'respond' && writable) {
    if (!filled(input?.author, 60) || !filled(input?.body, 4000))
      return reply('Check your reply and credit.', 400)
    const response = crypto.randomUUID()
    const result = await db
      .prepare('INSERT INTO responses SELECT ?,id,?,?,?,? FROM invitations WHERE id=? AND writable=1')
      .bind(response, user, input.author.trim(), input.body.trim(), Date.now(), id)
      .run()
    return result.meta.changes ? reply({ id: response }) : missing()
  }
  if (action === 'withdraw' && identifier(input?.response)) {
    const result = await db
      .prepare('DELETE FROM responses WHERE id=? AND invitation=? AND owner=?')
      .bind(input.response, id, user)
      .run()
    if (result.meta.changes) return reply(true)
  }
  if (action === 'close' && mine) {
    await db.prepare('DELETE FROM invitations WHERE id=? AND owner=?').bind(id, user).run()
    return reply(true)
  }
  return reply('This action is unavailable.', 403)
}
