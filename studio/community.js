let visiting = null,
  visitRequest = 0
async function exchange(path = '', post) {
  const res = await fetch(
    '/invitations' + path,
    post
      ? {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-studio': '03' },
          body: JSON.stringify(post),
        }
      : { cache: 'no-store' },
  )
  const result = await res.json()
  if (!res.ok) throw Error(result)
  return result
}
function unread(q) {
  if (!q.mine || !q.latest) return false
  try {
    return q.latest > Number(localStorage.getItem('seen-' + q.id))
  } catch {
    return false
  }
}
async function checkReplies() {
  if (local || visiting || document.hidden) return
  try {
    const inbox = (await exchange()).filter(unread)
    const control = document.querySelector('.find')
    control.classList.toggle('unread', !!inbox.length)
    control.setAttribute('aria-label', inbox.length ? 'Discover, new replies' : 'Discover')
  } catch {}
}
function discovery(tab = 'all') {
  pop(
    'Discover',
    '<div class="hrow">' +
      btn('discover:all', 'All', 'pill') +
      btn('discover:mine', 'My invitations', 'pill') +
      '</div><div id="questions" aria-live="polite">Looking for invitations…</div>',
  )
  const box = $('questions')
  document.querySelector('[data-do="discover:' + tab + '"]').setAttribute('aria-pressed', 'true')
  exchange()
    .then((list) => {
      box.innerHTML =
        list
          .filter((x) => tab !== 'mine' || x.mine)
          .map((x) => {
            const subtitle = [
              x.title,
              x.mine ? 'You' : x.author,
              x.listed ? '' : 'By link',
              unread(x)
                ? 'New replies'
                : x.writable
                  ? x.total
                    ? countText(x.total)
                    : 'Open for replies'
                  : 'View only',
            ]
              .filter(Boolean)
              .join(' · ')
            return row('visit:' + x.id, x.question, subtitle)
          })
          .join('') || '<p class="small">Choose Continue below a material to open a question here.</p>'
    })
    .catch((err) => (box.textContent = err.message))
}
function invite(m, n) {
  const label = n?.name || m.name
  form(
    'Invite to this point',
    '<div class="anchor">' +
      esc(project().title) +
      ' / ' +
      esc(label) +
      '</div>' +
      field('question', 'What would you like someone to consider?', '', 500, true) +
      '<label for="audience">Who can find this?</label><select id="audience"><option value="link">Site members with the link</option><option value="listed">Everyone here in Discover</option></select>' +
      '<label for="permission">Participation</label><select id="permission"><option value="reply">View and reply</option><option value="read">View only</option></select>',
    async () => {
      const res = await exchange('', {
        version: at,
        material: m.id,
        point: n?.id || '',
        question: value('question'),
        author: credit,
        listed: val('audience') === 'listed',
        writable: val('permission') === 'reply',
      })
      await visit(res.id)
      cue('save')
      if (visiting?.id === res.id) inviteLink()
    },
    'Create invitation',
    'Shares the entire ' +
      (m.type === 'text' ? 'passage' : 'file') +
      ' “' +
      m.name +
      '”' +
      (n ? ', this annotation' : '') +
      ', titles and credits. Others can keep copies. Grant site access separately.',
  )
}
function inviteLink() {
  const v = visiting
  pop(
    'Invitation link',
    '<p>' +
      esc(v.question) +
      '</p><p class="small">' +
      (v.listed ? 'Listed in Discover.' : 'Anyone with site access and this link can open it.') +
      ' ' +
      (v.writable ? 'Replies are visible to everyone here.' : 'View only.') +
      ' Grant site access separately.</p><input aria-label="Invitation link" id="link" readonly value="' +
      esc(location.href) +
      '"><div class="hrow">' +
      btn('copy', 'Copy link', 'primary') +
      '</div>' +
      (v.mine ? row('closeInvite', 'Close invitation') : ''),
  )
}
function exitVisit() {
  visitRequest++
  visiting = null
  $('visit').hidden = true
  $('visit').replaceChildren()
  document.body.classList.remove('visiting')
}
async function visit(id, push = true, focus = '') {
  const request = ++visitRequest
  let v
  try {
    v = await exchange('/' + encodeURIComponent(id))
  } catch (err) {
    if (request === visitRequest) {
      exitVisit()
      pop(
        'Invitation unavailable',
        '<p>' + esc(err.message) + '</p>' + row('discover', 'Discover other invitations'),
      )
      history.replaceState(null, '', hash())
    }
    return
  }
  if (request !== visitRequest) return
  if (v.mine) {
    const latest = Math.max(0, ...v.responses.filter((a) => !a.mine).map((a) => a.created))
    try {
      localStorage.setItem('seen-' + v.id, latest)
    } catch {}
  }
  hideSheet()
  document.querySelectorAll('audio,video').forEach((el) => el.pause())
  visiting = v
  if (push) history.pushState(null, '', '#invite/' + v.id)
  const host = $('visit'),
    m = v.material,
    n = m.notes[0]
  document.title = v.title + ' · Invitation'
  document.body.classList.add('visiting')
  host.hidden = false
  const by = esc(v.author) + (v.listed ? ' · Discover' : ' · By link')
  host.innerHTML =
    '<div class="visitBar">' +
    btn('return', '‹ Studio', 'pill') +
    '<span>' +
    esc(v.title) +
    '</span>' +
    btn('link', 'Share ' + icon('link'), 'pill') +
    '</div>' +
    '<div class="spread"><div class="sample"><div class="by">' +
    esc(v.section) +
    ' / ' +
    esc(m.name) +
    '</div>' +
    (m.type === 'text' ? textBlock({ ...m, id: 'shared' }, n) : mediaBlock(m, n, v)) +
    '<div class="by">' +
    esc(m.author) +
    '</div>' +
    (n
      ? '<div class="annotation"><small>' +
        esc(n.name) +
        ' · ' +
        esc(n.author) +
        (n.time != null ? ' · ' + time(n.time) : n.page ? ' · p. ' + Number(n.page) : '') +
        '</small><p>' +
        esc(n.text) +
        '</p></div>'
      : '') +
    '</div><div class="conversation"><small>' +
    by +
    '</small><h1 tabindex="-1">' +
    esc(v.question) +
    '</h1>' +
    '<div class="visitActions">' +
    (v.writable ? btn('respond', 'Reply', 'primary') : '<small>View only</small>') +
    btn('keep', v.mine ? 'Open original' : 'Keep a copy', 'pill') +
    '</div>' +
    '<div class="answers"><div class="by" id="replyCount">' +
    countText(v.responses.length) +
    btn('reload', 'Refresh') +
    '</div>' +
    v.responses
      .map(
        (a) =>
          '<div class="answer" id="r-' +
          a.id +
          '"><small>' +
          esc(a.author) +
          ' · ' +
          esc(new Date(a.created).toLocaleDateString()) +
          '</small><p>' +
          esc(a.body) +
          '</p>' +
          '<div class="hrow">' +
          btn('keep:' + a.id, 'Continue privately', 'pill') +
          (a.mine ? btn('withdraw:' + a.id, 'Withdraw') : '') +
          '</div></div>',
      )
      .join('') +
    '</div></div></div>'
  host.querySelectorAll('.player').forEach(bindPlayer)
  const media = host.querySelector('audio,video')
  if (media && n?.time != null) media.currentTime = n.time
  if (focus) {
    const target = $('r-' + focus) || $('replyCount')
    target.scrollIntoView({ block: 'center' })
    move(target, [{ backgroundColor: '#edf0df' }, { backgroundColor: 'transparent' }], 1000)
  } else {
    scrollTo(0, 0)
    host.querySelector('h1').focus({ preventScroll: true })
    move(host.querySelector('.sample'), [
      { opacity: 0.25, translate: '0 8px' },
      { opacity: 1, translate: '0 0' },
    ])
    move(
      host.querySelector('.conversation'),
      [
        { opacity: 0, translate: '0 14px' },
        { opacity: 1, translate: '0 0' },
      ],
      400,
    )
  }
}
function countText(n) {
  return n === 1 ? '1 reply' : n + ' replies'
}
const sharedFile = (v) => '/invitations/' + v.id + '/file'
async function copyInvitation() {
  const button = document.querySelector('[data-do="copy"]'),
    link = $('link')
  try {
    await navigator.clipboard.writeText(link.value)
    if (!button.isConnected) return
    button.textContent = '✓ Copied'
    cue('save')
    move(button, [{ scale: 0.93 }, { scale: 1.04 }, { scale: 1 }])
    setTimeout(() => (button.textContent = 'Copy link'), 1800)
  } catch {
    link.select()
    $('notice').textContent = 'Copy the selected link.'
  }
}
function respond() {
  const v = visiting
  form(
    'Reply',
    '<p>' + esc(v.question) + '</p>' + field('reply', 'Your contribution', '', 4000, true),
    async () => {
      const res = await exchange('/' + v.id + '/respond', { author: credit, body: value('reply') })
      if (visiting === v) await visit(v.id, false, res.id)
      cue('save')
    },
    'Post reply',
    'Anyone with this invitation can see and copy your reply. You can withdraw it here.',
  )
}
async function keep(response) {
  const v = visiting
  const m = structuredClone(v.material),
    n = m.notes[0]
  const original = v.mine && edition(v.version)
  if (original && !response) return go(original, '', m.id, n?.id)
  const answer = v.responses.find((a) => a.id === response)
  const origin = {
    invitation: v.id,
    question: v.question,
    askedBy: v.author,
    material: m.id,
    point: n?.id,
    response,
  }
  const addition = answer && {
    id: uid(),
    type: 'text',
    name: v.question.slice(0, 150),
    author: answer.author,
    text: answer.body,
    notes: [],
    origin,
    from: { item: m.id, note: n?.id, version: original?.id },
  }
  if (!original && !m.src && m.type !== 'text') {
    const result = await fetch(sharedFile(v))
    if (!result.ok) throw Error('The original file is unavailable.')
    m.src = (await send(await result.blob())).src
  }
  if (visiting !== v) return
  if (original) go(original, '', m.id, n?.id)
  await commit(
    answer ? 'Keep a reply by ' + answer.author : 'Continue from ' + v.author,
    (p) => {
      if (original) {
        const list = p.sections.find((c) => c.items.some((a) => a.id === m.id)).items
        list.splice(list.findIndex((a) => a.id === m.id) + 1, 0, addition)
      } else {
        p.sections[0].name = v.section
        m.origin = origin
        p.sections[0].items = addition ? [m, addition] : [m]
      }
    },
    {
      create: original ? undefined : v.title.slice(0, 89) + ' · copy',
      focus: addition?.id || m.id,
      point: answer ? undefined : n?.id,
    },
  )
  toast('Kept in your studio')
}
async function removeShared(response) {
  const id = visiting.id
  await exchange('/' + id + (response ? '/withdraw' : '/close'), { response })
  if (visiting?.id !== id) return
  if (response) await visit(id, false, 'withdrawn')
  else go(current(), active)
  toast(response ? 'Reply withdrawn' : 'Invitation closed')
}
