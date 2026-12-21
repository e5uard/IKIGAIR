'use strict'
const $ = (id) => document.getElementById(id),
  template = document.documentElement.cloneNode(true)
const seed = JSON.parse($('data').textContent),
  local = seed.local,
  assets = seed.assets,
  uid = () => crypto.randomUUID()
const esc = (x) => String(x ?? '').replace(/[<>"'&]/g, (c) => '&#' + c.charCodeAt(0) + ';')
const icons = {
  branch: 'M6 3v12m3 3c6 0 9-5 9-10 M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  down: 'm5 9 7 7 7-7',
  clock: 'M21 12a9 9 0 1 0-3 6.7M12 6v6l4 2m2-5 3 3 2-3',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 1 0 7 7l2-2',
  plus: 'M5 12h14M12 5v14',
  more: 'M3 12h.2M12 12h.2M21 12h.2',
}
const icon = (k) =>
  '<svg class="' +
  (k === 'down' ? 'chev' : '') +
  '" viewBox="0 0 24 24" aria-hidden="true"><path ' +
  (k === 'more' ? 'style="stroke-width:4"' : '') +
  ' d="' +
  icons[k] +
  '"/></svg>'
const btn = (action, body, cls = '', a11y = '') =>
  '<button type="button" class="' +
  cls +
  '" data-do="' +
  esc(action) +
  '" ' +
  (a11y ? 'aria-label="' + esc(a11y) + '"' : '') +
  '>' +
  body +
  '</button>'
const row = (a, title, sub = '', chosen = false) =>
  btn(
    a,
    '<span>' + esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>',
    'line' + (chosen ? ' chosen' : ''),
  )
const field = (key, label, val = '', max = 100, multi = false) =>
  '<label for="' +
  key +
  '">' +
  esc(label) +
  '</label>' +
  (multi
    ? '<textarea rows="4" id="' + key + '" maxlength="' + max + '">' + esc(val) + '</textarea>'
    : '<input id="' + key + '" maxlength="' + max + '" value="' + esc(val) + '">')
const val = (k) => $(k).value.trim()
const value = (k) => {
  const s = val(k)
  if (!s) throw Error('Fill in ' + $(k).previousElementSibling.textContent.toLowerCase() + '.')
  return s
}
let entries = seed.history,
  at = seed.at,
  active = seed.section || 'material',
  selected = {},
  cursor = 0,
  mode = '',
  timer,
  lastQuote,
  locked = false,
  ready = local
let reminded = false
let credit = 'Anonymous',
  waiting = null,
  external = false
try {
  credit = localStorage.getItem('studio-author') || localStorage.getItem('continuity-name') || credit
} catch {}
const edition = (id) => entries.find((r) => r.id === id),
  current = () => edition(at),
  project = () => current().project
const sections = () => project().sections,
  chapter = () => sections().find((c) => c.id === active) || sections().at(-1)
const all = (p = project()) => p.sections.flatMap((c) => c.items)
const item = (id, p = project()) => all(p).find((i) => i.id === id)
const revisions = () => entries.filter((e) => e.project.id === project().id)
const path = (r) => {
  let a = []
  while (r) {
    a.unshift(r)
    r = edition(r.parent)
  }
  return a
}
const head = (r = current()) =>
  entries.findLast((e) => e.project.id === r.project.id && e.branch === r.branch)
const pad = (n) => String(n).padStart(3, '0')
const source = (m) =>
  Object.hasOwn(assets, m.src) ? assets[m.src] : '/media/' + encodeURIComponent(m.src)
const note = (m) => m.notes.find((n) => n.id === selected[m.id]) || m.notes[0]
const media = (id) => $('av-' + id)
const time = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
function toast(t, ms = 3700) {
  $('toast').hidden = false
  $('toast').textContent = t
  clearTimeout(timer)
  timer = setTimeout(() => ($('toast').hidden = true), ms)
}
const dialog = $('sheet')
function pop(title, body, large = false) {
  dialog.classList.remove('drawer')
  const previous = dialog.offsetHeight
  const changing = dialog.open && $('heading').textContent !== title
  stopMotion(dialog)
  $('heading').textContent = title
  $('panel').innerHTML = body + '<div role="alert" id="notice"></div>'
  dialog.classList.toggle('large', large)
  if (!dialog.open) {
    const b = document.activeElement?.getBoundingClientRect()
    dialog.style.setProperty(
      '--origin',
      b && b.width < innerWidth
        ? (b.left < innerWidth / 3 ? 'left' : b.left > (2 * innerWidth) / 3 ? 'right' : 'center') +
            ' ' +
            (b.top < innerHeight / 2 ? 'top' : 'bottom')
        : 'center',
    )
    dialog.showModal()
  } else if (changing) {
    move(dialog, [{ height: previous + 'px' }, { height: dialog.offsetHeight + 'px' }], 260)
    move(
      $('panel'),
      [
        { opacity: 0, translate: '0 8px' },
        { opacity: 1, translate: '0 0' },
      ],
      225,
    )
    $('close').focus({ preventScroll: true })
  }
  dialog.scrollTop = 0
  dialog.querySelector('.line.chosen')?.focus()
}
function hideSheet() {
  dialog.close()
}
$('close').onclick = hideSheet
dialog.onclick = (e) => {
  if (e.target === dialog && e.clientX !== 0) {
    let b = dialog.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      hideSheet()
  }
}
function fail(err) {
  if (dialog.open) $('notice').textContent = err.message
  else toast(err.message, 6500)
}
function form(title, fields, save, label = 'Save', notice = '') {
  pop(
    title,
    '<form id="edit">' +
      fields +
      field('by', 'Credit or pseudonym', credit, 60) +
      '<p class="small">' +
      (notice
        ? esc(notice)
        : local
          ? 'In this copy only. Download a fresh copy to keep your changes.'
          : 'Private to your studio. Earlier versions remain available.') +
      '</p><button class="primary">' +
      label +
      '</button></form>',
  )
  $('edit').onsubmit = async (e) => {
    e.preventDefault()
    if (locked) return
    const submit = e.target.querySelector('button.primary')
    submit.disabled = true
    try {
      credit = value('by')
      try {
        localStorage.setItem('studio-author', credit)
      } catch {}
      await save()
    } catch (err) {
      fail(err)
    } finally {
      submit.disabled = false
    }
  }
}
function hash(id = '', pin = '') {
  return '#v/' + [at, active, id, pin].join('/')
}
function go(e, sec = '', id = '', pin = '', push = true) {
  leaveHome()
  hideSheet()
  if (visiting) {
    exitVisit()
    checkReplies()
  } else visitRequest++
  at = e.id
  try {
    localStorage.setItem('continuity-02', at)
  } catch {}
  active = sec || e.project.sections.find((c) => c.items.some((m) => m.id === id))?.id || chapter().id
  if (id && pin) selected[id] = pin
  if (push) history.pushState(null, '', hash(id, pin))
  draw()
  if (id && item(id) && media(id) && note(item(id))?.time != null)
    media(id).currentTime = note(item(id)).time
  if (id) $('m-' + id)?.scrollIntoView({ block: 'start' })
  else scrollTo(0, 0)
}
const identifierForRoute = (v) => (/^[a-zA-Z0-9_-]+$/.test(v || '') ? v : '')
function route() {
  if (!local && /^#invite\/[a-zA-Z0-9_-]+$/.test(location.hash))
    return visit(location.hash.slice(8), false)
  exitVisit()
  if (!location.hash) return overview(edition(seed.at), 'journal', false)
  if (location.hash.startsWith('#home/')) {
    const [, version, tab] = location.hash.split('/')
    return overview(edition(version) || current(), tab, false)
  }
  const [tag, v, s, i, n] = location.hash.slice(1).split('/')
  if (tag === 'v' && edition(v)) go(edition(v), s, identifierForRoute(i), identifierForRoute(n), false)
  else if (tag && tag !== 'v' && !local) location.replace('/001' + location.hash)
  else {
    if (tag === 'v') toast('This version belongs to a different studio or is unavailable.')
    at = seed.at
    active = seed.section || 'material'
    draw()
  }
}
window.onpopstate = route
function textBlock(m, n) {
  const plain = m.text.replace(/\*\*|__|~~/g, '')
  let html = esc(m.text)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/__(.+?)__/g, '<i>$1</i>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
  if (n?.quote) {
    const host = document.createElement('div')
    host.innerHTML = html
    const at =
      plain.slice(n.start, n.start + n.quote.length) === n.quote ? n.start : plain.indexOf(n.quote)
    if (at >= 0 && host.textContent === plain) {
      let pos = 0,
        walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT),
        node
      while ((node = walker.nextNode())) {
        let end = pos + node.length
        if (end > at && pos < at + n.quote.length) {
          const frag = document.createElement('span'),
            a = Math.max(0, at - pos),
            b = Math.min(node.length, at + n.quote.length - pos)
          frag.innerHTML =
            esc(node.data.slice(0, a)) +
            '<mark>' +
            esc(node.data.slice(a, b)) +
            '</mark>' +
            esc(node.data.slice(b))
          node._frag = frag
        }
        pos = end
      }
      const list = []
      walker.currentNode = host
      while ((node = walker.nextNode())) if (node._frag) list.push(node)
      list.forEach((node) => node.replaceWith(node._frag))
      html = host.innerHTML
    }
  }
  return '<div class="text"><h3>' + esc(m.name) + '</h3><p id="txt-' + m.id + '">' + html + '</p></div>'
}
function playerMarkup(m, src) {
  return (
    '<div class="player"><audio preload="metadata" id="av-' +
    m.id +
    '" src="' +
    src +
    '"></audio>' +
    '<div class="playback"><output>0:00</output><button aria-label="Play" class="orb"></button>' +
    '<button class="mute">Mute</button></div><input type="range" min="0" max="1" value="0" step="0.01" aria-label="Playback position"></div>'
  )
}
function bindPlayer(holder) {
  const audio = holder.querySelector('audio'),
    orb = holder.querySelector('.orb'),
    bar = holder.querySelector('input'),
    mute = holder.querySelector('.mute')
  function update() {
    const playing = !audio.paused
    holder.classList.toggle('playing', playing)
    orb.setAttribute('aria-label', playing ? 'Pause' : 'Play')
    orb.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
      (playing ? 'M6 5h4v14H6z M14 5h4v14h-4z' : 'M7 4l12 8-12 8Z') +
      '"/></svg>'
    mute.textContent = audio.muted ? 'Unmute' : 'Mute'
  }
  function position() {
    const t = audio.currentTime,
      d = audio.duration
    if (!Number.isFinite(d) || !d) return
    bar.max = d
    bar.value = t
    bar.style.setProperty('--progress', (t / d) * 100 + '%')
    const elapsed = time(t) + (d < 10 ? '.' + (Math.floor(t * 10) % 10) : '')
    holder.querySelector('output').textContent = elapsed
    bar.setAttribute('aria-valuetext', elapsed + ' of ' + time(d))
  }
  audio.onerror = () => holder.classList.add('failed')
  audio.onplay = audio.onpause = audio.onvolumechange = update
  audio.ontimeupdate = audio.onloadedmetadata = position
  orb.onclick = async () => {
    if (!audio.paused) return audio.pause()
    document.querySelectorAll('audio,video').forEach((el) => {
      if (el !== audio) el.pause()
    })
    try {
      await audio.play()
    } catch {
      holder.classList.add('failed')
    }
  }
  mute.onclick = () => (audio.muted = !audio.muted)
  bar.oninput = () => {
    audio.currentTime = +bar.value
    position()
  }
  update()
  position()
}
function dragSheet() {
  const handle = dialog.querySelector('.top')
  let origin = null,
    began = 0,
    dy = 0
  handle.onpointerdown = (e) => {
    if (e.target.closest('button') || innerWidth > 600 || dialog.scrollTop > 0) return
    began = performance.now()
    dy = 0
    stopMotion(dialog)
    origin = e.clientY
    handle.setPointerCapture(e.pointerId)
  }
  handle.onpointermove = (e) => {
    if (origin == null) return
    const delta = e.clientY - origin
    dy = delta < 0 ? -Math.sqrt(-delta) : delta
    dialog.style.translate = '0 ' + dy + 'px'
  }
  handle.onpointerup = (e) => {
    if (origin === null) return
    const velocity = dy / Math.max(1, performance.now() - began)
    if (dy > Math.min(110, dialog.offsetHeight * 0.26) || (dy > 24 && velocity > 0.62)) hideSheet()
    else
      move(
        dialog,
        [{ translate: '0 ' + dy + 'px' }, { translate: '0 0' }],
        310,
        'cubic-bezier(.15,1.35,.35,1)',
      )
    origin = null
    dialog.style.translate = ''
  }
  handle.onpointercancel = handle.onlostpointercapture = () => {
    origin = null
    dialog.style.translate = ''
  }
}
dragSheet()

function mediaBlock(m, n, invitation) {
  const src = esc(invitation && !m.src ? sharedFile(invitation) : source(m))
  const id = invitation ? 'shared' : m.id
  let content
  if (m.type === 'image') {
    const pins = m.notes.map((p, j) => {
      const action = invitation ? 'reveal' : 'point:' + id + ':' + p.id
      return (
        '<button class="pin ' +
        (p === n ? 'on' : '') +
        '" data-do="' +
        action +
        '" aria-label="' +
        esc(p.name) +
        '" aria-pressed="' +
        (p === n) +
        '" style="--x:' +
        Number(p.x) +
        '%;--y:' +
        Number(p.y) +
        '%"><i>' +
        (invitation?.ordinal || j + 1) +
        '</i></button>'
      )
    })
    content =
      '<img draggable="false" alt="' +
      esc(m.name) +
      '" ' +
      (invitation ? '' : 'data-pic="' + id + '"') +
      ' src="' +
      src +
      '">' +
      pins.join('')
  } else if (m.type === 'audio') content = playerMarkup({ id }, src)
  else if (m.type === 'video')
    content =
      '<video preload="metadata" playsinline controls src="' + src + '" id="av-' + id + '"></video>'
  else if (m.type === 'pdf')
    content =
      '<iframe title="' +
      esc(m.name) +
      '" src="' +
      src +
      '#page=' +
      (Number(n?.page) || 1) +
      '"></iframe>'
  else
    content =
      '<p style="text-align:center;padding:1em"><a href="' +
      src +
      '" download="' +
      esc(m.name) +
      '">Download file</a></p>'
  const name = invitation
    ? ''
    : btn('info:' + id, icon('link') + '<span>' + esc(m.name) + '</span>', 'filename')
  return (
    '<div class="frame">' +
    name +
    '<div class="stage ' +
    (m.src === 'book' ? 'book' : '') +
    '">' +
    content +
    '</div></div>'
  )
}
function block(m) {
  const n = note(m)
  const annotate = n
    ? '<div class="notes">' +
      btn(
        'notes:' + m.id,
        '<span class="circle">' +
          (m.notes.indexOf(n) + 1) +
          '</span>' +
          esc(n.name) +
          (n.time != null
            ? ' · ' +
              time(n.time) +
              (n.time % 1 ? '.' + String(Math.floor(n.time * 100) % 100).padStart(2, '0') : '')
            : n.page
              ? ' · p. ' + n.page
              : ''),
        'headnote',
      ) +
      btn('read:' + m.id, esc(n.text.length > 155 ? n.text.slice(0, 152) + '…' : n.text), 'excerpt') +
      '</div>'
    : ''
  const align = Number.isFinite(m.offset)
    ? '0 0 0 ' + Math.min(100 - m.width, Math.max(0, m.offset)) + '%'
    : { left: '0 auto 0 0', right: '0 0 0 auto', center: 'auto' }[m.align] || 'auto'
  return (
    '<div class="block" id="m-' +
    m.id +
    '"><div style="width:' +
    (Number(m.width) || 100) +
    '%;margin:' +
    align +
    '">' +
    annotate +
    (m.type === 'text' ? textBlock(m, n) : mediaBlock(m, n)) +
    '</div><div class="tools">' +
    (m.from
      ? btn('origin:' + m.id, 'From ' + esc(item(m.from.item)?.name || 'earlier version'), 'from')
      : '') +
    btn('info:' + m.id, icon('more'), 'more', 'Material options') +
    (m.kind ? btn('entry:' + m.id, esc(m.kind)) : '') +
    btn('annotate:' + m.id, 'Annotate') +
    btn('continue:' + m.id, 'Continue') +
    '</div></div>'
  )
}
function draw() {
  const r = current()
  document.title = r.project.title + ' · IKIGAIR'
  $('branch').innerHTML = icon('branch') + '<span>' + esc(r.branch) + '</span>' + icon('down')
  $('project').innerHTML =
    portrait(project()) + '<span>' + esc(project().title) + '</span>' + icon('more')
  projectLenses($('project'))
  $('versions').innerHTML = icon('clock') + pad(path(r).length) + icon('down')
  active = chapter().id
  $('canvas').innerHTML = sections()
    .map((c, j) => {
      let open = c.id === active
      return (
        '<section class="' +
        (open ? 'open' : '') +
        '"><div class="chap">' +
        btn(
          'section:' + c.id,
          '<span class="num">' + (j + 1) + '</span><span class="name">' + esc(c.name) + '</span>',
        ) +
        (open
          ? btn('chapter', '', 'face', 'Section details') +
            btn('place', icon('plus'), 'tool', 'Place material')
          : '') +
        '</div>' +
        (open
          ? c.items.map(block).join('') ||
            '<div class="notes">' + btn('place', 'Place a file or write here', 'pill') + '</div>'
          : '') +
        '</section>'
      )
    })
    .join('')
  document.querySelectorAll('.player').forEach(bindPlayer)
}
function selectPoint(m, id) {
  selected[m.id] = id
  const av = media(m.id),
    n = note(m)
  if (av) {
    av.currentTime = n.time || 0
    av.pause()
  }
  const el = $('m-' + m.id)
  if (av || m.type === 'image') {
    const temp = document.createElement('div')
    temp.innerHTML = block(m)
    el.querySelector('.notes').replaceWith(temp.querySelector('.notes'))
    el.querySelectorAll('.pin[data-do]').forEach((b) => {
      const on = b.dataset.do.endsWith(':' + id)
      b.classList.toggle('on', on)
      b.setAttribute('aria-pressed', String(on))
    })
  } else el.outerHTML = block(m)
  touchPoint($('m-' + m.id), n)
  const pinTop = $('m-' + m.id).getBoundingClientRect().top
  if (pinTop < document.querySelector('header').getBoundingClientRect().bottom)
    $('m-' + m.id).scrollIntoView({ block: 'start' })
  history.replaceState(null, '', hash(m.id, id))
}
async function refresh() {
  if (local) return
  let rows
  do {
    const res = await fetch('/editions?after=' + cursor, { cache: 'no-store' })
    if (!res.ok) throw Error('Could not load your studio. Sign in or reconnect and reload.')
    rows = await res.json()
    for (const r of rows) {
      cursor = Math.max(cursor, r.seq)
      if (!edition(r.id)) entries.push(r)
    }
  } while (rows.length === 8)
  ready = true
}
async function commit(label, mutate, { branch, create, focus, section, point } = {}) {
  if (locked) return
  locked = true
  try {
    if (!ready) await refresh()
    const p = create ? {} : structuredClone(project()),
      id = uid()
    if (create) {
      p.id = id
      p.title = create
      p.sections = [{ id: uid(), name: 'Material', items: [] }]
    }
    mutate?.(p)
    let name = branch || (create ? 'main' : current().branch)
    if (!create && !branch && head().id !== at)
      name = 'from ' + pad(path(current()).length) + ' · ' + id.slice(0, 4)
    let r = {
      id,
      parent: create ? '' : at,
      branch: name,
      project: p,
      label: label.slice(0, 500),
      author: credit,
      actor: myProfile()?.project.id,
      date: Date.now(),
    }
    if (!local) {
      let res
      for (let k = 0; k < 2; k++) {
        res = await fetch('/editions', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-studio': '03' },
          body: JSON.stringify(r),
        })
        if (res.status !== 409) break
        r.branch = name.slice(0, 48) + ' · ' + id.slice(0, 5)
      }
      if (!res.ok) throw Error(await res.json())
      r = await res.json()
    }
    if (!edition(r.id)) entries.push(r)
    const top = scrollY
    if (point && focus) selected[focus] = point
    go(r, create ? p.sections[0].id : section || active, focus, point)
    if (!create && !focus && !section) scrollTo(0, top)
    if (focus && item(focus)?.notes.length === 0) selected[focus] = null
    cue('save')
    move($('versions'), [{ scale: 0.91 }, { scale: 1.04 }, { scale: 1 }])
    if (local) dirtyProjects.add(p.id)
    if (local && !reminded) {
      reminded = true
      toast('Download a copy before closing this tab', 2700)
    } else if (r.branch !== name || name.startsWith('from '))
      toast('Saved on a separate branch · ' + r.branch)
  } finally {
    locked = false
  }
}
function projects() {
  const list = directory().filter((r) => typeOf(r.project) === 'Undertaking')
  pop(
    'Undertakings',
    '<div class="group">' +
      list
        .map((r) => row('switch:' + r.id, r.project.title, '', r.project.id === project().id))
        .join('') +
      row('new', 'New undertaking') +
      (!local ? row('discover', 'Discover') : '') +
      '</div><div class="group">' +
      row('settings', 'Identity and settings') +
      row('overview', 'Overview & relationships') +
      row('rename', 'Rename this undertaking') +
      row('share', local ? 'Take a copy' : 'Invite & take a copy') +
      '</div><div class="group">' +
      preference('sound', 'Interface sounds') +
      (navigator.vibrate ? preference('touch', 'Haptics') : '') +
      row('keys', 'Keyboard shortcuts · ?') +
      row('help', 'How to use the studio') +
      (!local ? '<a class="line" href="/001">Open the 0.1 archive</a>' : '') +
      '</div>',
  )
}
function versions() {
  pop(
    'History',
    '<div class="timeline">' +
      revisions()
        .reverse()
        .map((r) =>
          row(
            'switch:' + r.id,
            pad(path(r).length) + '   ' + r.label,
            r.branch +
              ' · ' +
              r.author +
              (r.date ? ' · ' + new Date(r.date).toLocaleString() : ' · study'),
            r.id === at,
          ),
        )
        .join('') +
      '</div><p class="small">↑ ↓ Select · Enter to open · Esc to cancel. Editing an earlier state starts another branch.</p>',
  )
}
function branches() {
  pop(
    'Branches',
    [...new Map(revisions().map((r) => [r.branch, r])).values()]
      .map((r) => row('switch:' + r.id, r.branch, r.label, r.branch === current().branch))
      .join('') + row('fork', 'New branch from here'),
  )
}
function indexView(cols = 0) {
  const items = all()
  const buttons = [0, 1, 2, 4]
    .map((i) => btn('grid:' + i, i ? i + '×' : 'List', cols === i ? 'pill' : ''))
    .join('')
  const group = items
    .map((m, i) => {
      const a = 'jump:' + m.id
      if (cols)
        return btn(
          a,
          (m.type === 'image' ? '<img alt="" src="' + esc(source(m)) + '">' : '') +
            '<small>' +
            esc(m.type) +
            '</small>' +
            esc(m.name),
        )
      const chapter = sections().find((c) => c.items.includes(m)).name
      return btn(
        a,
        '<small>' +
          String(i + 1).padStart(2, '0') +
          '</small><span>' +
          esc(m.name) +
          '</span><small>' +
          esc(chapter) +
          '</small>',
        'line',
      )
    })
    .join('')
  let content = cols
    ? '<div class="gallery" style="--cols:' + cols + '">' + group + '</div>'
    : '<div class="catalog"><div id="previewItem"></div><div id="catalogRows">' + group + '</div></div>'
  pop(
    'Index',
    '<div class="hrow density">' +
      buttons +
      '</div>' +
      (items.length ? content : '<p>Place material to see it here.</p>'),
    true,
  )
  if (cols || !items.length) return
  const rows = [...$('catalogRows').children]
  function preview(i) {
    const m = items[i]
    rows.forEach((b, j) => b.classList.toggle('current', j === i))
    const media = m.type === 'image' ? '<img src="' + esc(source(m)) + '" alt="">' : ''
    const detail = m.type === 'text' ? m.text : m.notes[0]?.text
    $('previewItem').innerHTML =
      media +
      '<div>' +
      (detail ? '<p>' + esc(detail.length > 125 ? detail.slice(0, 122) + '…' : detail) + '</p>' : '') +
      '<small>' +
      esc(m.author) +
      '</small></div>'
  }
  rows.forEach((b, i) => {
    b.onfocus = () => preview(i)
    b.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') preview(i)
    }
  })
  preview(Math.max(0, items.indexOf(chapter().items[0])))
}
function choose(m, n) {
  waiting = { section: active, item: m?.id, note: n?.id }
  pop(
    m ? 'Continue from ' + (n?.name || m.name) : 'Place',
    (n ? '<p class="small">This response will stay linked to the selected annotation.</p>' : '') +
      (m
        ? row(
            'log:' + m.id + ':' + (n?.id || ''),
            'Journal entry',
            'Decision, question, test or consequence',
          )
        : '') +
      row('pick', 'Files', 'Images, sound, video, documents or other material') +
      row('write', 'Text', 'Write or paste a passage') +
      (!m
        ? row('newsec', 'New section')
        : local
          ? ''
          : row(
              'invite:' + m.id + ':' + (n?.id || ''),
              'Invite someone',
              'Open a question at this point',
            )),
  )
}
function insert(p, items) {
  let c = p.sections.find((c) => c.id === waiting.section)
  const ix = c.items.findIndex((m) => m.id === waiting.item)
  if (ix >= 0) items.forEach((m) => (m.from = { item: waiting.item, note: waiting.note, version: at }))
  c.items.splice(ix < 0 ? c.items.length : ix + 1, 0, ...items)
}
function write(m) {
  form(
    m ? 'Edit text' : 'Write',
    field('name', 'Title', m?.name || '', 160) +
      '<div class="hrow">' +
      btn('bold', 'Bold', 'pill') +
      btn('italic', 'Italic', 'pill') +
      btn('strike', 'Strike', 'pill') +
      '</div>' +
      field('text', 'Passage', m?.text || '', 80000, true),
    async () => {
      const obj = {
        ...(m || { id: uid(), type: 'text', notes: [] }),
        name: value('name'),
        text: value('text'),
        author: credit,
      }
      await commit(
        (m ? 'Edit ' : 'Place ') + obj.name,
        (p) => (m ? Object.assign(item(m.id, p), obj) : insert(p, [obj])),
        { focus: obj.id },
      )
    },
    m ? 'Save revision' : 'Place',
  )
}
function format(k) {
  const t = $('text'),
    a = t.selectionStart,
    b = t.selectionEnd
  const token = { bold: '**', italic: '__', strike: '~~' }[k]
  t.setRangeText(token + t.value.slice(a, b) + token, a, b)
  t.focus()
  t.setSelectionRange(a + 2, b + 2)
}
const dataURL = (file) =>
  new Promise((resolve, reject) => {
    let r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = () => reject(Error('Unreadable file'))
    r.readAsDataURL(file)
  })
async function send(file) {
  const type = file.type.toLowerCase(),
    mime =
      /^(image\/(jpeg|webp|avif|gif|png)|video\/(mp4|webm|quicktime)|audio\/(mpeg|wav|x-wav|ogg|webm|mp4|flac)|application\/pdf|text\/plain)$/.test(
        type,
      )
        ? type
        : 'application/octet-stream'
  const kind =
    mime === 'application/pdf'
      ? 'pdf'
      : mime === 'text/plain' || mime.startsWith('application')
        ? 'file'
        : mime.split('/')[0]
  let src = uid()
  if (local) assets[src] = await dataURL(file.slice(0, file.size, mime))
  else {
    const res = await fetch('/media', {
      method: 'POST',
      headers: { 'content-type': mime, 'x-studio': '03' },
      body: file,
    })
    if (!res.ok) throw Error('Could not upload ' + file.name)
    src = (await res.json()).id
  }
  return { id: uid(), name: file.name, type: kind, author: credit, src, notes: [] }
}
function files(list) {
  if (!list.length) return
  const replace = waiting?.replace
  if (replace) list = list.slice(0, 1)
  form(
    replace ? 'Replace file' : 'Place material',
    list
      .map(
        (f) =>
          '<p style="overflow-wrap:anywhere">' +
          esc(f.name) +
          ' · ' +
          (f.size / 1048576).toFixed(2) +
          ' MB</p>',
      )
      .join('') +
      (replace ? '<p>Points stay on the original version. The replacement links back to it.</p>' : ''),
    async () => {
      if (list.some((f) => !f.size || f.size > 33554432))
        throw Error('Choose nonempty files up to 32 MB each.')
      let added = []
      for (const file of list) {
        $('notice').textContent = 'Saving ' + file.name + '…'
        added.push(await send(file))
      }
      await commit(
        (replace ? 'Replace ' : 'Place ') + added.map((m) => m.name).join(', '),
        (p) => {
          if (replace) {
            const a = p.sections.find((c) => c.id === active).items
            added[0].from = { item: replace, version: at }
            a.splice(
              a.findIndex((x) => x.id === replace),
              1,
              added[0],
            )
          } else insert(p, added)
        },
        { focus: added[0].id },
      )
    },
    replace ? 'Replace' : 'Place',
  )
}
$('picker').onchange = (e) => {
  files(Array.from(e.target.files))
  e.target.value = ''
}
function pick() {
  $('picker').multiple = !waiting?.replace
  $('picker').click()
}
function target(e) {
  const el = e.target.closest('.block')
  waiting = { section: active, item: el?.id.slice(2) }
}
window.addEventListener('dragover', (e) => {
  if (e.dataTransfer.types.includes('Files')) {
    e.preventDefault()
    if (!dialog.open) $('drop').hidden = false
  }
})
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('drop').hidden = true
})
window.addEventListener('drop', (e) => {
  if (!e.dataTransfer.files.length) return
  e.preventDefault()
  $('drop').hidden = true
  if (dialog.open || visiting) return
  target(e)
  files([...e.dataTransfer.files])
})
window.addEventListener('paste', (e) => {
  if (dialog.open || visiting) return
  waiting = { section: active }
  if (e.clipboardData.files.length) {
    e.preventDefault()
    files([...e.clipboardData.files])
  } else if (e.clipboardData.getData('text/plain')) {
    e.preventDefault()
    write()
    $('text').value = e.clipboardData.getData('text/plain')
  }
})
function annotation(m, where = {}, n) {
  let extra = ''
  if (m.type === 'audio' || m.type === 'video') {
    media(m.id).pause()
    extra = field('stamp', 'Time in seconds', (n?.time ?? media(m.id).currentTime).toFixed(2))
  }
  if (m.type === 'pdf') extra = field('page', 'Page', n?.page || 1)
  if (m.type === 'text' && where.quote) extra = '<p>“' + esc(where.quote) + '”</p>'
  form(
    n ? 'Edit annotation' : 'Annotate',
    extra +
      field('name', 'Short label', n?.name || '', 100) +
      field('text', 'Note', n?.text || '', 16000, true),
    async () => {
      let entry = {
        ...(n || { id: uid() }),
        ...where,
        name: value('name'),
        text: value('text'),
        author: credit,
      }
      if ($('stamp')) {
        const t = Number(value('stamp'))
        if (!Number.isFinite(t) || t < 0 || t > media(m.id).duration)
          throw Error('Choose a time within this recording.')
        entry.time = t
      }
      if ($('page')) {
        entry.page = Number(value('page'))
        if (!Number.isInteger(entry.page) || entry.page < 1) throw Error('Choose a page number.')
      }
      await commit(
        'Annotate ' + m.name,
        (p) => {
          const list = item(m.id, p).notes
          if (n)
            list.splice(
              list.findIndex((a) => a.id === n.id),
              1,
              entry,
            )
          else list.push(entry)
        },
        { focus: m.id, point: entry.id },
      )
    },
    n ? 'Save revision' : 'Place note',
  )
}
document.addEventListener('selectionchange', () => {
  let s = getSelection()
  if (!s.rangeCount || s.isCollapsed || dialog.open) return
  let range = s.getRangeAt(0),
    el = range.startContainer.parentElement?.closest('.text p')
  if (el && el.contains(range.endContainer)) {
    let pre = range.cloneRange()
    pre.selectNodeContents(el)
    pre.setEnd(range.startContainer, range.startOffset)
    lastQuote = {
      id: el.id.slice(4),
      quote: range.toString().slice(0, 4000),
      start: pre.toString().length,
    }
  }
})
function annotate(m) {
  if (m.type === 'image') {
    const host = $('m-' + m.id).querySelector('.stage')
    const target = document.createElement('button')
    target.className = 'pin target'
    target.textContent = '+'
    target.setAttribute('aria-label', 'Use arrow keys to position. Enter to place.')
    let x = 50,
      y = 50
    function move() {
      target.style.setProperty('--x', x + '%')
      target.style.setProperty('--y', y + '%')
    }
    move()
    host.querySelector('.target')?.remove()
    host.append(target)
    target.focus()
    target.onkeydown = (e) => {
      if (e.key === 'Escape') {
        target.remove()
        return
      }
      if (!e.key.startsWith('Arrow')) return
      e.preventDefault()
      const step = e.shiftKey ? 5 : 1
      x = Math.max(0, Math.min(100, x + step * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'))))
      y = Math.max(0, Math.min(100, y + step * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp'))))
      move()
    }
    target.onclick = () => {
      target.remove()
      annotation(m, { x, y })
    }
    toast('Choose a point on the image')
    host.scrollIntoView({ block: 'center' })
    return
  }
  let where = {}
  if (m.type === 'text' && lastQuote?.id === m.id) {
    where = { quote: lastQuote.quote, start: lastQuote.start }
    lastQuote = null
  }
  annotation(m, where)
}
function info(m) {
  let isText = m.type === 'text'
  pop(
    m.name,
    '<div class="by">' +
      esc(m.author) +
      '</div>' +
      (m.origin
        ? '<p>' +
          esc(m.origin.question) +
          '<br><small>' +
          esc(m.origin.askedBy) +
          '</small></p>' +
          (!local && identifierForRoute(m.origin.invitation)
            ? row('visit:' + m.origin.invitation, 'View invitation')
            : '')
        : '') +
      linkedWork(m.id) +
      row('whole:' + m.id, 'Continue from this material') +
      row('annotate:' + m.id, 'Annotate') +
      row('notes:' + m.id, 'Annotations · ' + m.notes.length) +
      row('edit:' + m.id, isText ? 'Edit passage' : 'Replace file') +
      (!isText
        ? '<a class="line" download="' +
          esc(m.name) +
          '" href="' +
          esc(source(m)) +
          '">Download original</a>'
        : '') +
      row('layout:' + m.id, 'Size & position') +
      row('arrange', 'Arrange') +
      row('share:' + m.id, local ? 'Take a copy' : 'Share this point') +
      row('remove:' + m.id, 'Remove from this version'),
  )
}
function readNote(m, n) {
  let prev = n.quote ? '<p>“' + esc(n.quote) + '”</p>' : ''
  if (n.quote && !m.text.replace(/\*\*|__|~~/g, '').includes(n.quote))
    prev += '<p class="small">This passage changed. The original quotation is preserved.</p>'
  pop(
    n.name,
    '<small>' +
      esc(n.author) +
      '</small>' +
      prev +
      '<p style="white-space:pre-wrap;overflow-wrap:anywhere">' +
      esc(n.text) +
      '</p>' +
      row('reply:' + m.id, 'Continue from this note') +
      row('editnote:' + m.id, 'Edit annotation') +
      (m.type === 'image' ? row('move:' + m.id, 'Move point') : '') +
      row('share:' + m.id, local ? 'Take a copy' : 'Share this point') +
      row('delnote:' + m.id, 'Remove from this version'),
  )
}
function arrange() {
  const p = structuredClone(project())
  let source
  pop(
    'Arrange',
    '<p class="small">Drag a row or use the controls to move it. Drop material on a section to place it there.</p><div id="list" class="list"></div><button class="primary" id="done">Save arrangement</button>',
  )
  const groups = p.sections
  function relocate(a, b) {
    const settle = track('#list .cell')
    if (!a || a === b) return
    const c = groups.find((c) => c.id === a),
      dest = groups.find((c) => c.id === b || c.items.some((m) => m.id === b))
    if (!dest) return
    if (c) {
      let pos = groups.indexOf(dest)
      groups.splice(groups.indexOf(c), 1)
      groups.splice(pos, 0, c)
    } else {
      const src = groups.find((c) => c.items.some((m) => m.id === a))
      if (!src) return
      let pos = dest.items.findIndex((m) => m.id === b)
      const [entry] = src.items.splice(
        src.items.findIndex((m) => m.id === a),
        1,
      )
      dest.items.splice(pos < 0 ? dest.items.length : pos, 0, entry)
    }
    paint()
    cue('fold')
    settle()
  }
  function paint() {
    $('list').replaceChildren()
    function cell(a, list, j, isChap = false) {
      let el = document.createElement('div')
      el.className = 'cell'
      el.dataset.key = a.id
      el.draggable = true
      el.style.paddingLeft = isChap ? 0 : '16px'
      el.innerHTML = '⠿ <span>' + esc(a.name) + '</span>'
      for (const [delta, text] of [
        [-1, 'Up'],
        [1, 'Down'],
      ]) {
        if (!list[j + delta]) continue
        let b = document.createElement('button')
        b.textContent = text
        b.onclick = () => relocate(a.id, list[j + delta].id)
        el.append(b)
      }
      if (!isChap && groups.length > 1) {
        const select = document.createElement('select')
        select.style.width = '85px'
        select.setAttribute('aria-label', 'Move to section')
        select.innerHTML = groups
          .map(
            (c) =>
              '<option value="' +
              c.id +
              '" ' +
              (c.items === list ? 'selected' : '') +
              '>' +
              esc(c.name) +
              '</option>',
          )
          .join('')
        select.onchange = () => relocate(a.id, select.value)
        el.append(select)
      }
      el.ondragstart = (e) => {
        source = a.id
        e.dataTransfer.setData('text/plain', source)
      }
      el.ondragover = (e) => {
        e.preventDefault()
        el.classList.add('over')
      }
      el.ondragleave = () => el.classList.remove('over')
      el.ondrop = (e) => {
        e.preventDefault()
        relocate(source, a.id)
      }
      $('list').append(el)
    }
    groups.forEach((c, j) => {
      cell(c, groups, j, true)
      c.items.forEach((m, i) => cell(m, c.items, i))
    })
  }
  paint()
  $('done').onclick = () => commit('Arrange material', (draft) => (draft.sections = groups)).catch(fail)
}
function layout(m) {
  let width = m.width || 100,
    offset = m.offset ?? (100 - width) / 2
  const preview =
    m.type === 'image' ? '<img draggable="false" alt="" src="' + esc(source(m)) + '">' : esc(m.name)
  form(
    'Size & position',
    '<div id="layoutbox"><div id="preview">' +
      preview +
      '</div></div><label for="width">Width <span id="widthval"></span></label><input id="width" type="range" min="25" max="100" step="1" value="' +
      width +
      '"><label for="offset">Left margin</label><input id="offset" type="range" min="0" max="100" step="1">',
    () =>
      commit('Position ' + m.name, (p) => Object.assign(item(m.id, p), { width, offset }), {
        focus: m.id,
      }),
  )
  function update() {
    offset = Math.max(0, Math.min(100 - width, offset))
    $('width').style.setProperty('--progress', ((width - 25) / 75) * 100 + '%')
    $('offset').style.setProperty(
      '--progress',
      (width === 100 ? 0 : offset / (100 - width)) * 100 + '%',
    )
    $('widthval').textContent = width + '%'
    $('offset').max = 100 - width
    $('offset').value = offset
    $('preview').style.width = width + '%'
    $('preview').style.marginLeft = offset + '%'
  }
  $('width').oninput = () => {
    const old = width
    width = +val('width')
    offset += (old - width) / 2
    update()
  }
  $('offset').oninput = () => {
    offset = +val('offset')
    update()
  }
  const node = $('preview')
  node.onpointerdown = (e) => {
    node.setPointerCapture(e.pointerId)
    const initial = offset
    node.onpointermove = (event) => {
      offset = initial + (100 * (event.clientX - e.clientX)) / $('layoutbox').clientWidth
      update()
    }
  }
  node.onlostpointercapture = () => (node.onpointermove = null)
  update()
}
function share(m) {
  pop(
    local ? 'Take a copy' : 'Invite & take a copy',
    (!local
      ? (m
          ? row(
              'invite:' + m.id + ':' + (note(m)?.id || ''),
              'Invite to this point',
              note(m)?.name || m.name,
            )
          : all().length
            ? row('selectInvite', 'Choose a point to share', 'One material and its selected annotation')
            : '') + row('discover:mine', 'My invitations')
      : '') +
      '<p>Download this undertaking with its branches, earlier versions, names and media. Only share it with permission.</p>' +
      row('download', 'Working copy · HTML') +
      row('json', 'Archive · JSON') +
      row(
        'backup',
        'Entire workspace · HTML',
        'All identities, connections, private histories and media. Keep this copy private.',
      ) +
      row('dataset', 'Entire workspace · JSON'),
  )
}
const dirtyProjects = new Set()
window.addEventListener('beforeunload', (event) => {
  if (dirtyProjects.size) {
    event.preventDefault()
    event.returnValue = true
  }
})
async function download(json, everything = false) {
  await refresh()
  const list = everything ? entries : revisions(),
    data = { local: true, assets: {}, at, section: active, history: list }
  for (const r of list) {
    for (const m of [...all(r.project), { src: r.project.avatar, name: r.project.title }]) {
      if (!m.src || data.assets[m.src]) continue
      if (assets[m.src]) data.assets[m.src] = assets[m.src]
      else {
        $('notice').textContent = 'Packing ' + m.name
        let res = await fetch('/media/' + m.src)
        if (!res.ok) throw Error('Missing file · ' + m.name)
        data.assets[m.src] = await dataURL(await res.blob())
      }
    }
  }
  const encoded = JSON.stringify(data).replaceAll('<', '\\u003c')
  template.querySelector('#data').textContent = encoded
  let a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([json ? encoded : '<!doctype html>' + template.outerHTML], {
      type: json ? 'application/json' : 'text/html',
    }),
  )
  a.download = (everything ? 'IKIGAIR' : project().title) + (json ? '.json' : '.html')
  a.click()
  if (!json) for (const r of list) dirtyProjects.delete(r.project.id)
  setTimeout(() => URL.revokeObjectURL(a.href), 8000)
  hideSheet()
}
async function run(action) {
  const [k, id, pin] = action.split(':'),
    m = item(id),
    n = m && note(m)
  if (Object.hasOwn(homeActions, k)) return homeActions[k](id, pin)
  switch (k) {
    case 'reveal': {
      const detail = document.querySelector('#visit .annotation')
      detail.scrollIntoView({ block: 'nearest', behavior: quietMotion.matches ? 'instant' : 'smooth' })
      touchPoint($('visit'), visiting.material.notes[0])
      move(
        detail,
        [
          { borderColor: '#bd490f', backgroundColor: '#fcf1e9' },
          { borderColor: '#dededc', backgroundColor: 'transparent' },
        ],
        850,
      )
      return
    }
    case 'discover':
      return discovery(id || 'all')
    case 'selectInvite':
      return pop(
        'Choose material',
        all()
          .map((a) => row('invite:' + a.id + ':' + (note(a)?.id || ''), a.name, note(a)?.name))
          .join(''),
      )
    case 'invite':
      return invite(
        m,
        m.notes.find((a) => a.id === pin),
      )
    case 'visit':
      return visit(id)
    case 'return':
      return go(current(), active)
    case 'reload':
      return visit(visiting.id, false, 'count')
    case 'respond':
      return respond()
    case 'link':
      return inviteLink()
    case 'keep': {
      if (locked) return
      const control = document.querySelector('[data-do="' + action + '"]')
      control.disabled = true
      try {
        await keep(id)
      } finally {
        control.disabled = false
      }
      return
    }
    case 'withdraw':
    case 'closeInvite':
      return pop(
        id ? 'Withdraw your reply?' : 'Close this invitation?',
        '<p>' +
          (id
            ? 'Your reply will disappear from this invitation.'
            : 'The link will stop working and all its replies will be removed.') +
          ' Copies already kept will remain.</p>' +
          btn('removeShared:' + (id || ''), id ? 'Withdraw reply' : 'Close invitation', 'primary'),
      )
    case 'removeShared':
      return removeShared(id)
    case 'help':
      return pop(
        'Continuity 0.3',
        '<p>Drop files into the work or use ＋ to write or upload. Tap an image to pin a note. Choose a number or a note title to browse annotations.</p><p>Select words before Annotate, or pause a recording at the moment you want to discuss. Choose Continue to place a response.</p><p>Use Arrange to move material and the file menu to resize it. Choose the top left branch to try an alternative, or the clock to revisit a version.</p><p>Book computer is an illustrative study based on your sketch. The rendering is generated, the audio synthesized and the numbered starting states reconstructed. Use the title menu to open Continuity.</p><p class="small">' +
          (local
            ? 'Local changes live in this tab. Save a working copy before closing.'
            : 'New versions are private to you. Choose Continue to share a single material and question. Discover lists open invitations. Credits are self-reported. The 0.1 archive and earlier shared versions remain visible to site members.') +
          '</p>',
      )
    case 'section': {
      if (id === active) return run('chapter')
      const settle = track('.chap button:first-child', 80)
      active = id
      draw()
      history.replaceState(null, '', hash())
      const el = document.querySelector('section.open')
      if (
        el.getBoundingClientRect().top < document.querySelector('header').offsetHeight ||
        el.getBoundingClientRect().top > innerHeight * 0.6
      )
        el.scrollIntoView({ block: 'start' })
      settle()
      cue('fold')
      move(el.querySelector('.block'), [
        { opacity: 0, translate: '0 -9px' },
        { opacity: 1, translate: '0 0' },
      ])
      el.querySelector('button').focus({ preventScroll: true })
      return
    }
    case 'switch': {
      const checkpoint = !!dialog.querySelector('.timeline')
      if ($('home').hidden) go(edition(id))
      else overview(edition(id))
      if (checkpoint)
        ($('home').hidden ? $('versions') : $('home').querySelector('[data-do=history]')).focus({
          preventScroll: true,
        })
      return
    }
    case 'grid': {
      const settle = track('#panel [data-do^="jump:"]', 260)
      indexView(+id)
      settle()
      document.querySelector('[data-do="grid:' + id + '"]').focus({ preventScroll: true })
      return
    }
    case 'jump':
      return go(current(), '', id)
    case 'place':
      return choose()
    case 'continue':
      return choose(m, n)
    case 'reply':
      return choose(m, n)
    case 'whole':
      return choose(m)
    case 'origin': {
      const from = m.from
      const r = edition(from.version) || current()
      if (!item(from.item, r.project)) return toast('Open an earlier version to find this material.')
      return go(r, '', from.item, from.note)
    }
    case 'pick':
      return pick()
    case 'write':
      return write()
    case 'new':
      return editIdentity('Undertaking')
    case 'fork':
      return form(
        'New branch',
        field('name', 'Branch name', '', 60),
        () => {
          let branch = value('name')
          if (revisions().some((r) => r.branch === branch)) throw Error('Choose a different name.')
          return commit('Branch from ' + current().branch, null, { branch })
        },
        'Create',
      )
    case 'rename':
      return form('Rename undertaking', field('name', 'Name', project().title), () =>
        commit('Rename undertaking', (p) => (p.title = value('name'))),
      )
    case 'newsec':
      return form('New section', field('name', 'Name'), () => {
        const cid = uid()
        return commit(
          'Add ' + value('name'),
          (p) => p.sections.push({ id: cid, name: val('name'), items: [] }),
          { section: cid },
        )
      })
    case 'chapter':
      return pop(
        chapter().name,
        '<p class="small">' +
          esc([...new Set(chapter().items.map((i) => i.author))].join(' · ') || credit) +
          '</p>' +
          row('place', 'Place material') +
          row('renameSec', 'Rename section') +
          row('arrange', 'Arrange') +
          row('newsec', 'New section') +
          (sections().length > 1 ? row('removeSec', 'Remove section') : ''),
      )
    case 'renameSec':
      return form('Rename section', field('name', 'Name', chapter().name), () =>
        commit('Rename section', (p) => (p.sections.find((c) => c.id === active).name = value('name'))),
      )
    case 'removeSec':
      return pop(
        'Remove section?',
        '<p>Earlier versions keep this section and all its material.</p>' +
          row('confirmSec', 'Remove section'),
      )
    case 'confirmSec':
      return commit('Remove section', (p) => (p.sections = p.sections.filter((c) => c.id !== active)))
    case 'info':
      return info(m)
    case 'arrange':
      return arrange()
    case 'layout':
      return layout(m)
    case 'point':
      if (n?.id === pin) return readNote(m, n)
      return selectPoint(m, pin)
    case 'notes':
      return pop(
        m.name,
        m.notes
          .map((a, j) =>
            row(
              'select:' + id + ':' + a.id,
              j + 1 + '   ' + a.name,
              a.text.slice(0, 70),
              a.id === n?.id,
            ),
          )
          .join('') + row('annotate:' + id, 'Add a note'),
      )
    case 'select':
      hideSheet()
      selectPoint(m, pin)
      return
    case 'read':
      return readNote(m, n)
    case 'editnote':
      return annotation(m, {}, n)
    case 'move':
      hideSheet()
      $('m-' + id)
        .querySelector('img')
        .scrollIntoView({ block: 'center' })
      mode = 'move:' + id
      toast('Choose the new position')
      return
    case 'annotate':
      hideSheet()
      return annotate(m)
    case 'delnote':
      return commit(
        'Remove annotation',
        (p) => {
          let b = item(id, p)
          b.notes = b.notes.filter((v) => v.id !== n.id)
        },
        { focus: id },
      )
    case 'edit':
      if (m.type === 'text') return write(m)
      waiting = { replace: m.id }
      return pick()
    case 'remove':
      return pop(
        'Remove this material?',
        '<p>You can still find it in previous versions.</p>' +
          row('confirm:' + id, 'Remove from current version'),
      )
    case 'confirm':
      return commit('Remove ' + m.name, (p) => {
        for (let c of p.sections) c.items = c.items.filter((a) => a.id !== id)
      })
    case 'bold':
    case 'strike':
    case 'italic':
      return format(k)
    case 'share':
      return share(m)
    case 'copy':
      return copyInvitation()
    case 'download':
    case 'json':
      return download(k === 'json')
  }
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-do]'),
    pic = e.target.closest('[data-pic]')
  try {
    if (el) await run(el.dataset.do)
    else if (pic) {
      let id = pic.dataset.pic,
        m = item(id),
        b = pic.getBoundingClientRect()
      pic.parentElement.querySelector('.target')?.remove()
      const pos = {
        x: (100 * (e.clientX - b.left)) / b.width,
        y: (100 * (e.clientY - b.top)) / b.height,
      }
      $('toast').hidden = true
      if (mode === 'move:' + id) {
        let n = note(m)
        await commit(
          'Move ' + n.name,
          (p) =>
            Object.assign(
              item(id, p).notes.find((a) => a.id === n.id),
              pos,
            ),
          { focus: id, point: n.id },
        )
      } else annotation(m, pos)
      mode = ''
    }
  } catch (err) {
    fail(err)
  }
})
$('branch').onclick = branches
$('versions').onclick = versions
$('project').onclick = projects
$('index').onclick = () => indexView()
$('arrange').onclick = arrange
$('place').onclick = () => choose()
async function start() {
  if (!local) $('foot').insertAdjacentHTML('beforeend', btn('discover', 'Discover', 'find'))
  const arriving = !local && location.hash.startsWith('#invite/')
  if (arriving) document.body.classList.add('visiting')
  draw()
  try {
    await refresh()
  } catch (e) {
    fail(e)
  }
  if (!arriving) checkReplies()
  if (location.hash) route()
  else if (!local) {
    let r = head()
    try {
      let last = localStorage.getItem('continuity-02')
      if (edition(last)) r = head(edition(last))
    } catch {}
    at = r.id
    draw()
  }
  if (!location.hash) overview(current(), 'journal', false)
}
start()
window.addEventListener('keydown', (e) => {
  const pin = e.target.closest?.('[data-do^="point:"]')
  if (pin && ['ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
    e.preventDefault()
    const pins = [...pin.parentElement.querySelectorAll('.pin[data-do]')]
    const step = ['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1
    const next = pins[(pins.indexOf(pin) + step + pins.length) % pins.length]
    next.focus({ preventScroll: true })
    if (!next.classList.contains('on')) next.click()
  }
  if (e.key === 'Escape') {
    mode = ''
    document.querySelectorAll('.target').forEach((t) => t.remove())
  }
})
if (!local)
  setInterval(async () => {
    try {
      const before = head()
      await refresh()
      checkReplies()
      if (visiting && !dialog.open && !document.hidden) {
        const prev = visiting
        try {
          const update = await exchange('/' + prev.id)
          if (
            visiting === prev &&
            update.responses.map((a) => a.id).join() !== prev.responses.map((a) => a.id).join()
          )
            $('replyCount').innerHTML = btn('reload', 'Replies changed · Refresh', 'pill')
        } catch {}
      }
      if (head() !== before && head().id !== at) toast('New work available in History')
    } catch {}
  }, 15000)
