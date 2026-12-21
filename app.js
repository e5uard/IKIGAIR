const $ = (id) => document.getElementById(id)
const template = document.documentElement.cloneNode(true)
const seed = JSON.parse($('data').textContent),
  local = seed.local
const key = 'continuity-studio-' + (seed.copy || '001')
const uid = () => crypto.randomUUID()
const safe = (v) => String(v ?? '').replace(/[<>"'&]/g, (c) => '&#' + c.charCodeAt(0) + ';')
let records = [...seed.base, ...seed.extra],
  mode = 'Work',
  at = seed.at,
  then = false,
  filter = '',
  cursor = 0,
  connected = false,
  fromID = '',
  timer,
  incoming = [],
  busy = false
const find = (id) => records.find((x) => x.id === id)
const num = (x) => String(records.indexOf(x) + 1).padStart(2, '0')
const when = (x) =>
  x.time
    ? new Date(x.time).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : ['Conversation', 'First study', 'First build'][x.stage]
const children = (id) => records.filter((r) => r.parent === id)
const relation = {
  Alternative: 'Alternative to',
  Experience: 'Reports on',
  Decision: 'Decided from',
  Revision: 'Revises',
  Question: 'Asks about',
  Proposal: 'Proposes a response to',
}
const reference = (x, label) =>
  '<button class="row" data-id="' +
  safe(x.id) +
  '" aria-current="' +
  (x.id === at) +
  '"><span><small>' +
  safe(label) +
  '</small>' +
  safe(x.title) +
  '</span></button>'
function message(s) {
  $('toast').hidden = false
  $('toast').textContent = s
  clearTimeout(timer)
  timer = setTimeout(() => ($('toast').hidden = true), 3600)
}
const words = ['Why this?', 'How it works', 'Your experience']
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
$('rings').innerHTML = seq(
  39,
  (i) =>
    '<circle cx="158" cy="231" r="' +
    (30 + 2.68 * i) +
    '" fill="none" stroke="#1b1916" stroke-width="' +
    (2.3 - i * 0.036) +
    '"/>',
)
$('paths').innerHTML = seq(
  45,
  (i) =>
    '<path d="M0 ' +
    (195 + i * 1.72) +
    ' C85 ' +
    (60 + i * 6) +
    ' 215 ' +
    (436 - i * 9) +
    ' 316 ' +
    (108 + i * 5.7) +
    '" fill="none" stroke="#fff4dd" stroke-width="1.05"/>',
)
$('dots').innerHTML = seq(620, (i) => {
  let t = i * 2.39996,
    r = 5.1 * Math.sqrt(i)
  return (
    '<circle cx="' +
    (158 + r * Math.cos(t)) +
    '" cy="' +
    (232 + r * Math.sin(t)) +
    '" r="' +
    (1 + (2.2 * (1 + Math.cos(t + r / 32))) / 2) +
    '"/>'
  )
})
function go(id, screen = 'Work') {
  if (!find(id)) return
  at = id
  mode = screen
  then = false
  if (location.hash !== '#' + at) history.pushState(null, '', '#' + at)
  draw()
  if (innerWidth <= 800 && screen !== 'Work') $('read').scrollIntoView({ block: 'start' })
  else window.scrollTo(0, 0)
}
window.onpopstate = () => {
  at = find(location.hash.slice(1))?.id || seed.at
  mode = 'Work'
  then = false
  draw()
}
function view(next) {
  mode = next
  then = false
  filter = ''
  draw()
  scrollTo(0, 0)
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-id]')
  if (btn) {
    if ($('comparison').open) $('comparison').close()
    go(btn.dataset.id, btn.closest('#rows') ? mode : 'Work')
  }
})
function paint(x) {
  const named = x.labels === 'Words'
  $('paper').classList.toggle('words', named)
  const colors = {
    Oxide: ['581e17', '77241a', 'a5412d', 'b95642'],
    Cobalt: ['122140', '203464', '314a94', '516cb6'],
    Charcoal: ['161615', '262622', '41413e', '585853'],
  }[x.ink || 'Oxide']
  document.querySelectorAll('#m stop').forEach((el, i) => el.setAttribute('stop-color', '#' + colors[i]))
  document.querySelectorAll('.pin').forEach((b, i) => {
    b.firstChild.textContent = named ? words[i] : i + 1
    b.setAttribute('aria-label', i + 1 + ' · ' + words[i])
    b.setAttribute(
      'aria-current',
      i === (x.id === 'origin' ? 0 : x.id === 'encounter' || x.kind === 'Experience' ? 2 : 1),
    )
  })
  document
    .querySelectorAll('#variants button')
    .forEach((b, i) => b.setAttribute('aria-current', i === Number(named)))
  $('edition').textContent = x.stage === 0 ? 'Origin' : x.stage === 1 ? 'A way in' : 'The paper study'
  $('sub').textContent = x.stage === 0 ? 'Later illustration' : (x.ink || 'Oxide') + ' on paper'
}
function lineage(x) {
  let path = [x]
  while (x.parent) {
    x = find(x.parent)
    path.unshift(x)
  }
  return path
}
function rows() {
  const selected = find(at)
  const list =
    mode === 'Journey'
      ? records.slice().reverse()
      : records.filter((x) =>
          [x.kind, x.title, x.text, x.why, x.author]
            .join(' ')
            .toLowerCase()
            .includes(filter.toLowerCase()),
        )
  $('rows').innerHTML =
    list
      .map((x) =>
        reference(
          x,
          num(x) + '   /   ' + x.kind + '   ·   ' + (mode === 'Journey' ? when(x) : x.author),
        ),
      )
      .join('') || '<p>No matching entries</p>'
  if (mode === 'Journey')
    $('rows').prepend(
      Object.assign(document.createElement('p'), {
        className: 'muted',
        textContent: 'Newest first · ' + lineage(selected).length + ' entries on this path',
      }),
    )
}
function draw() {
  const x = find(at)
  document
    .querySelectorAll('#views button')
    .forEach((b) => b.setAttribute('aria-current', b.textContent === mode))
  $('work').hidden = mode !== 'Work'
  $('browse').hidden = mode === 'Work'
  if (mode === 'Work') paint(x)
  else {
    $('browseHead').innerHTML =
      mode === 'Journey'
        ? '<h2>Journey</h2><p>Select an entry to revisit it. Then shows the context available at that point. Now includes later responses.</p>'
        : '<h2>Index</h2><input id="search" type="search" placeholder="Search work, questions or people" aria-label="Search entries">'
    if (mode === 'Index') {
      $('search').value = filter
      $('search').oninput = (e) => {
        filter = e.target.value
        rows()
      }
    }
    rows()
  }
  detail()
}
function compare() {
  const x = find(at),
    others = records.filter((y) => y.id !== at)
  $('options').innerHTML =
    '<select aria-label="Compare with" id="versus">' +
    others.map((y) => '<option value="' + safe(y.id) + '">' + safe(y.title) + '</option>').join('') +
    '</select><div id="side"></div>'
  $('versus').value =
    x.kind === 'Alternative'
      ? others.find((y) => y.kind === 'Alternative' && y.parent === x.parent)?.id || x.parent
      : x.parent || 'studio'
  function refresh() {
    const y = find($('versus').value)
    const common = lineage(x)
      .filter((p) => lineage(y).includes(p))
      .pop()
    $('shared').textContent = 'Shared origin · ' + common.title
    $('side').innerHTML = [x, y]
      .map(
        (n) =>
          '<section><small>' +
          safe(n.kind) +
          ' · ' +
          safe(n.author) +
          '</small><h3>' +
          safe(n.title) +
          '</h3><div class="swatch" style="background:' +
          ({ Cobalt: '#334a94', Oxide: '#983b28', Charcoal: '#333' }[n.ink] || '#ecece9') +
          '"></div><small>' +
          safe(n.labels || 'Source text') +
          ' ' +
          safe(n.ink) +
          '</small><p>' +
          safe(n.text) +
          '</p><p class="muted">' +
          safe(n.why) +
          '</p><button class="outline" data-id="' +
          safe(n.id) +
          '">Open this path</button></section>',
      )
      .join('')
  }
  $('versus').onchange = refresh
  refresh()
  $('comparison').showModal()
}
function detail() {
  const x = find(at),
    historyView = mode === 'Journey',
    earlier = historyView && then
  const links = earlier ? [] : records.filter((y) => y.parent === at || y.other === at).reverse()
  const pending = links.filter(
    (y) =>
      y.kind === 'Experience' &&
      !records.some((z) => z.kind === 'Decision' && (z.parent === y.id || z.other === y.id)),
  )
  let article =
    '<div class="line"><span class="tag">' +
    safe(x.kind) +
    '</span><small>' +
    safe(x.author) +
    '</small></div>'
  if (historyView)
    article +=
      '<div class="line" style="margin-top:14px"><small>' +
      safe(when(x)) +
      '</small><div class="switch"><button aria-current="' +
      then +
      '" onclick="then=true;detail()">Then</button><button aria-current="' +
      !then +
      '" onclick="then=false;detail()">Now</button></div></div>'
  article += '<h1>' + safe(x.title) + '</h1><p class="copy">' + safe(x.text) + '</p>'
  if (x.why) article += '<p class="copy" style="font-size:16px;color:#585853">' + safe(x.why) + '</p>'
  if (x.url)
    article +=
      '<p><a target="_blank" rel="noopener noreferrer" href="' +
      safe(x.url) +
      '">Open linked material</a></p>'
  if (x.time || mode !== 'Work')
    article +=
      '<p class="muted">' +
      (x.time ? safe(new Date(x.time).toLocaleString()) + ' · ' : '') +
      safe(x.labels || 'Original text') +
      (x.ink ? ' · ' + safe(x.ink) : '') +
      '</p>'
  if (pending.length)
    article +=
      '<p class="alert">Open for review · ' +
      pending.length +
      ' experience report' +
      (pending.length === 1 ? '' : 's') +
      '</p>'
  if (earlier)
    article +=
      '<p class="muted">Later responses hidden. A new contribution will start a path from here.</p>'
  article +=
    '<div class="actions"><button class="dark" onclick="compose()">Continue from here <span aria-hidden="true">＋</span></button>' +
    (mode === 'Work'
      ? '<button class="outline" onclick="compose(\'Experience\')">Report experience</button>'
      : '<button class="outline" onclick="view(\'Work\')">View work</button>') +
    '</div>'
  if (!earlier)
    article +=
      '<div class="line" style="margin-bottom:14px"><button class="muted" onclick="compare()">Compare paths</button><button class="muted" onclick="invite()">Share this entry</button></div>'
  if (x.parent) article += reference(find(x.parent), relation[x.kind] || 'Builds on')
  if (x.other) article += reference(find(x.other), 'Also draws on')
  if (links.length) article += links.map((y) => reference(y, y.kind + ' · ' + y.author)).join('')
  if (!x.parent && !links.length) article += '<small>Original point of departure</small>'
  $('read').innerHTML = article
  let picks = earlier
    ? lineage(x).slice(0, -1).reverse()
    : [find('origin'), find('words'), find('encounter')]
  if (!earlier && at !== 'studio')
    picks = [...new Set([...children(at).reverse(), find('studio'), find('risk'), find('pilot')])]
      .filter((y) => y.id !== at)
      .slice(0, 3)
  $('below').innerHTML =
    '<div class="line"><h3>' +
    (earlier ? 'Earlier on this path' : 'Explore the undertaking') +
    '</h3><button onclick="view(\'Index\')" class="muted">All entries (' +
    records.length +
    ')</button></div><div class="grid">' +
    picks
      .map(
        (y) =>
          '<button data-id="' +
          safe(y.id) +
          '"><small>' +
          safe(y.kind) +
          '</small><h3>' +
          safe(y.title) +
          '</h3><p>' +
          safe(y.text.length > 104 ? y.text.slice(0, 100) + '…' : y.text) +
          '</p></button>',
      )
      .join('') +
    '</div>'
}
function status(s, bad = false) {
  $('status').textContent = s
  $('status').classList.toggle('off', bad)
}
async function sync() {
  if (local || busy) return
  busy = true
  try {
    let changed = false,
      part
    do {
      const response = await fetch('/entries?after=' + cursor, { cache: 'no-store' })
      if (!response.ok) throw Error()
      part = await response.json()
      for (const { seq, ...x } of part) {
        cursor = seq
        if (!find(x.id)) {
          records.push(x)
          changed = true
        }
      }
    } while (part.length === 80)
    connected = true
    status('Shared edition')
    if (changed) {
      if (find(location.hash.slice(1)) && at !== location.hash.slice(1)) {
        at = location.hash.slice(1)
        draw()
      } else {
        detail()
        if (mode !== 'Work') rows()
      }
    }
  } catch {
    connected = false
    status('Offline · Retry', true)
  } finally {
    busy = false
  }
}
function kindChange() {
  const k = $('kind').value
  $('design').hidden = !['Revision', 'Alternative', 'Decision', 'Proposal'].includes(k)
  $('prompt').textContent =
    {
      Experience: 'What happened when you tried it?',
      Decision: 'What have you chosen for this path?',
      Alternative: 'What would you try instead?',
      Revision: 'What changes in this version?',
      Question: 'What remains unresolved?',
    }[k] || 'What would you like to add?'
}
function compose(k) {
  const x = find(at)
  fromID = at
  $('form').reset()
  $('kind').value = k || (x.kind === 'Experience' ? 'Decision' : 'Note')
  $('labels').value = x.labels || 'Numbers'
  $('ink').value = x.ink || 'Oxide'
  $('from').textContent = 'From “' + x.title + '”'
  $('notice').textContent = local
    ? 'Saved to this browser. Download a fresh copy for safekeeping.'
    : 'All site viewers can read and export your contribution. This pilot has no delete control. Keep private details out.'
  $('other').innerHTML =
    '<option value="">No additional entry</option>' +
    records
      .filter((y) => y.id !== at)
      .map((y) => '<option value="' + safe(y.id) + '">' + safe(y.title) + '</option>')
      .join('')
  try {
    $('author').value = localStorage.getItem('continuity-name') || ''
  } catch {}
  $('error').textContent = ''
  kindChange()
  $('editor').showModal()
}
async function publish(record) {
  if (local) {
    const more = [...records.slice(seed.base.length), record]
    try {
      localStorage.setItem(key, JSON.stringify(more))
      status('Local copy')
    } catch {
      status('Session only', true)
      message('Browser storage unavailable. Download a fresh copy now.')
    }
    records.push(record)
    return
  }
  let resp
  try {
    resp = await fetch('/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    })
  } catch {}
  if (!resp?.ok) throw Error('Could not save. Check the connection and fields, then retry.')
  const result = await resp.json()
  if (!result.added && !find(record.id)) throw Error('This entry already exists. Refresh the edition.')
  while (busy) await new Promise((r) => setTimeout(r, 80))
  await sync()
  if (!find(record.id)) throw Error('Saved but not yet refreshed. Reload the edition.')
}
$('form').onsubmit = async (e) => {
  e.preventDefault()
  const raw = Object.fromEntries(
    ['title', 'text', 'why', 'url', 'author', 'other', 'labels', 'ink', 'kind'].map((k) => [
      k,
      $(k === 'text' ? 'body' : k).value.trim(),
    ]),
  )
  if (!raw.text || !raw.author || !raw.title) {
    $('error').textContent = 'Add a title, text and credit.'
    return
  }
  $('submit').disabled = true
  const record = { ...raw, parent: fromID, stage: 2, time: new Date().toISOString(), id: uid() }
  try {
    await publish(record)
    try {
      localStorage.setItem('continuity-name', record.author)
    } catch {}
    $('editor').close()
    go(record.id)
    message(local ? 'Added to this copy' : 'Added to the shared edition')
  } catch (e) {
    $('error').textContent = e.message
  } finally {
    $('submit').disabled = false
  }
}
function invite() {
  $('shareTitle').textContent = local ? 'Pass on this copy' : 'Invite someone'
  $('online').hidden = local
  $('link').value = location.origin + location.pathname + '#' + at
  $('copy').textContent = 'Copy link'
  $('count').textContent =
    (connected || local ? '' : 'Shared records unavailable. This export may be incomplete. ') +
    records.length +
    ' entries, including every name and link. Share only with permission. The HTML works independently and opens at “' +
    find(at).title +
    '”. External links still need access.'
  $('exchange').replaceChildren()
  $('file').value = ''
  $('share').showModal()
}
async function copyLink() {
  try {
    await navigator.clipboard.writeText($('link').value)
    $('copy').textContent = 'Copied'
  } catch {
    $('link').select()
    $('copy').textContent = 'Select and copy the link above'
  }
}
function save(html) {
  const data = JSON.stringify(
    { base: seed.base, extra: records.slice(seed.base.length), at, local: true, copy: uid() },
    null,
    2,
  ).replaceAll('<', '\\u003c')
  template.querySelector('#data').textContent = data
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([html ? '<!doctype html>' + template.outerHTML : data], {
      type: html ? 'text/html' : 'application/json',
    }),
  )
  a.download = 'Continuity-001-' + num(find(at)) + (html ? '.html' : '.json')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 6000)
}
function review() {
  const open = incoming.filter((x) => !find(x.id))
  $('exchange').innerHTML = open.length
    ? '<p>' +
      open.length +
      ' new. Credits are self-reported. ' +
      (local ? 'Add to this copy.' : 'Adding makes the entry visible to everyone with access.') +
      '</p>' +
      open
        .map(
          (x) =>
            '<hr><p>' +
            safe(x.author) +
            ' · ' +
            safe(x.kind) +
            '<br>From ' +
            safe(find(x.parent)?.title || 'a missing entry') +
            '</p><strong>' +
            safe(x.title) +
            '</strong><p>' +
            safe(x.text) +
            '</p><p>' +
            safe(x.why) +
            '</p><p>' +
            safe(x.ink) +
            ' · ' +
            safe(x.labels) +
            ' ' +
            safe(x.url) +
            ' ' +
            safe(find(x.other)?.title) +
            '</p>' +
            (find(x.parent) && (!x.other || find(x.other))
              ? '<button class="outline" onclick="accept(' +
                incoming.indexOf(x) +
                ',this)">Add this entry</button>'
              : 'Add earlier entries first'),
        )
        .join('')
    : '<p>No new entries.</p>'
}
async function accept(i, b) {
  b.disabled = true
  try {
    await publish(incoming[i])
    draw()
    review()
  } catch (e) {
    b.textContent = e.message
    b.disabled = false
  }
}
async function loadFile(input) {
  try {
    const data = JSON.parse(await input.files[0].text())
    let list = data.extra
    if (!list && data.entries?.[0]?.id === 'vision' && data.entries?.[1]?.id === 'form') {
      const aliases = { vision: 'origin', form: 'paper', encounter: 'encounter' }
      list = data.entries
        .slice(3)
        .map((y) => ({
          id: y.id,
          parent: aliases[y.parent] || y.parent,
          title: y.title,
          author: y.author,
          text: y.text,
          kind: y.type === 'Contribution' ? 'Note' : y.type,
          labels: y.labels || 'Numbers',
          ink: 'Oxide',
          other: '',
          url: '',
          why: 'From the first paper study · ' + y.recorded,
        }))
    }
    if (!Array.isArray(list) || !list.every(valid)) throw Error()
    incoming = list.map(({ id, parent, author, text, title, kind, other, why, url, labels, ink }) => ({
      id,
      parent,
      author,
      text,
      title,
      kind,
      other,
      why,
      url,
      labels,
      ink,
      stage: 2,
      time: new Date().toISOString(),
    }))
    review()
  } catch {
    $('exchange').textContent = 'Choose a valid JSON export from this edition or the first study.'
  }
}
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
if (local) {
  $('inviteLabel').textContent = 'Pass on'
  status('Local copy')
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved?.every(valid) && saved.length >= seed.extra.length) records = [...seed.base, ...saved]
  } catch {
    status('Session only', true)
  }
}
at = find(location.hash.slice(1))?.id || seed.at
draw()
if (!local) {
  sync()
  setInterval(() => {
    if (!document.hidden) sync()
  }, 12000)
  window.addEventListener('focus', sync)
}
