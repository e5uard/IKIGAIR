'use strict'
const kinds = ['Undertaking', 'Person', 'Organism', 'Place']
const typeOf = (p) => p.kind || 'Undertaking'
function directory() {
  const heads = new Map()
  for (const r of entries)
    if (r.branch === 'main' || !heads.has(r.project.id)) heads.set(r.project.id, r)
  return [...heads.values()]
}
const latest = (id) =>
  id &&
  (entries.findLast((r) => r.project.id === id && r.branch === 'main') ||
    entries.findLast((r) => r.project.id === id))
const myProfile = () => {
  try {
    const r = latest(localStorage.getItem('ikigair-person'))
    if (r?.project.kind === 'Person' && r.project.title === credit) return r
  } catch {}
}

const glyphs = {
  Undertaking: 'M12 2 22 7.5V17L12 22 2 17V7.5Z M2 7.5 12 13 22 7.5M12 13V22M7 5 17 10',
  Place: 'M12 22S4 14 4 9a8 8 0 1 1 16 0q0 5-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  Person: 'M5 21a7 7 0 0 1 14 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  Organism:
    'M18 8a6 6 0 1 1-12 0 6 6 0 1 1 12 0M14 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0M22 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0',
  network:
    'M9 5a3 3 0 1 1 6 0 3 3 0 1 1-6 0M2 18a3 3 0 1 1 6 0 3 3 0 1 1-6 0M16 18a3 3 0 1 1 6 0 3 3 0 1 1-6 0M6 15l5-7m2 0 5 7m-10 3h8',
  zoom: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  arrow: 'M5 19 19 5M6 5h13v13',
  Decision: 'M3 12l6 6L21 5',
  Question: 'M7 7a5 5 0 1 1 8 4q-3 2-3 4m0 4v1',
  Test: 'M8 3h8m-6 0v7L4 20h16l-6-10V3M8 14h8',
  journal: 'M4 5h16M4 12h16M4 19h11',
}
const symbol = (k) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  (Object.hasOwn(glyphs, k) ? glyphs[k] : glyphs.journal) +
  '"/></svg>'
const mark =
  '<svg class="bloom" viewBox="-16 -16 32 32" aria-hidden="true">' +
  Array.from(
    { length: 12 },
    (_, i) => '<ellipse rx="5" ry="14.8" transform="rotate(' + 15 * i + ')"/>',
  ).join('') +
  '</svg>'
const tabs = { journal: 'Journal', relations: 'Relationships', identity: 'Identity' }
function leaveHome() {
  $('home').hidden = true
  $('home').replaceChildren()
  document.body.classList.remove('overview')
}
function neighbors(p) {
  const outgoing = (p.links || []).map((l) => ({ ...l, target: latest(l.to) }))
  const incoming = directory().flatMap((r) =>
    (r.project.links || [])
      .filter((l) => l.to === p.id)
      .map((l) => ({ ...l, target: r, incoming: true })),
  )
  return [...outgoing, ...incoming]
}
const journal = () =>
  all()
    .filter((m) => m.kind)
    .reverse()
function overview(r = current(), tab = 'journal', push = true) {
  if (visiting) exitVisit()
  hideSheet()
  document.querySelectorAll('audio,video').forEach((el) => el.pause())
  const same = at === r.id && !$('home').hidden
  if (at !== r.id)
    active = (r.project.sections.find((c) => c.id === 'material') || r.project.sections[0]).id
  at = r.id
  if (!Object.hasOwn(tabs, tab)) tab = 'journal'
  if (push) history.pushState(null, '', '#home/' + at + '/' + tab)
  const p = project(),
    kind = typeOf(p),
    links = neighbors(p),
    records = journal()
  const profile = myProfile()
  const people = peopleHere(links, records)
  document.title = p.title + ' · IKIGAIR'
  document.body.classList.add('overview')
  const host = $('home')
  host.hidden = false
  const meta = (k) => {
    const connected =
      k === 'Person' ? people : links.filter((l) => l.target && typeOf(l.target.project) === k)
    if (!connected.length) return ''
    return (
      '<div><dt>' +
      esc(k === 'Person' ? 'People' : k) +
      '</dt><dd>' +
      connected
        .slice(0, 4)
        .map(({ target }) =>
          btn(
            'identity:' + target.id,
            (k === 'Person' || target.project.avatar ? portrait(target.project) : '') +
              esc(target.project.title),
          ),
        )
        .join('') +
      (connected.length > 4
        ? btn(k === 'Person' ? 'members' : 'relations', '+' + (connected.length - 4))
        : '') +
      '</dd></div>'
    )
  }
  const action = (a, label) => btn(a, icon('plus') + label, '', label)
  host.innerHTML =
    '<div class="mast">' +
    btn('directory', mark + '<span>IKIGAIR</span>', 'wordmark', 'Network') +
    breadcrumb(p, links, profile) +
    '<div class="commands">' +
    btn('directory', symbol('network') + '<span>Network</span>', 'network', 'Search network') +
    action('make', 'New') +
    memberStack(people) +
    '</div></div>' +
    '<div class="frontispiece"><div class="intro"><div class="kicker">' +
    btn('define', portrait(p), 'emblem', 'Edit identity image') +
    kind +
    (p.status ? '<span class="state">' + esc(p.status) + '</span>' : '') +
    '</div>' +
    '<h1>' +
    esc(p.title) +
    '</h1><p>' +
    (esc(p.purpose) || btn('define', 'Describe the purpose ' + icon('plus'))) +
    '</p>' +
    '<dl>' +
    ['Organism', 'Place', 'Person', 'Undertaking'].map(meta).join('') +
    '</dl>' +
    '<div class="launch">' +
    btn('studio', 'Open studio ' + symbol('arrow'), 'enter') +
    btn('options', icon('more'), 'round', 'Options') +
    '</div></div>' +
    '<div id="plate"></div></div>' +
    '<div class="ledger"><div class="rail">' +
    Object.entries(tabs)
      .map(([k, label]) =>
        btn(
          'tab:' + k,
          label +
            (k === 'identity' ? '' : '<sup>' + (k === 'journal' ? records : links).length + '</sup>'),
          k === tab ? 'active' : '',
        ),
      )
      .join('') +
    (tab === 'journal'
      ? action('log', 'Add entry')
      : tab === 'relations'
        ? action('connect', 'Connect')
        : btn('define', 'Edit identity')) +
    '</div>' +
    '<div class="rows">' +
    content(tab, p, links, records) +
    '</div></div>' +
    '<div class="base">' +
    btn('branches', icon('branch') + esc(r.branch)) +
    btn('history', icon('clock') + 'History · ' + pad(path(r).length)) +
    btn('keys', '?', 'keyHelp', 'Keyboard shortcuts') +
    btn('share', icon('link') + (local ? 'Take a copy' : 'Invite & export')) +
    '</div>'
  plate(0)
  projectLenses(host)
  if (push) host.querySelector(same ? '.rail .active' : '.there').focus({ preventScroll: true })
  if (!same) scrollTo(0, 0)
  if (push && same && host.querySelector('.rail').getBoundingClientRect().top > innerHeight - 115)
    host
      .querySelector('.rail')
      .scrollIntoView({ block: 'start', behavior: quietMotion.matches ? 'instant' : 'smooth' })
  move(
    host.querySelector(same ? '.rows' : '.frontispiece'),
    [
      { opacity: 0.4, translate: '0 4px' },
      { opacity: 1, translate: '0 0' },
    ],
    220,
  )
}
function plate(index) {
  const images = all()
    .filter((m) => ['image', 'audio', 'video'].includes(m.type))
    .sort((a, b) => Number(b.type === 'image') - Number(a.type === 'image'))
  const m = images[index],
    p = project()
  let image
  if (m?.type === 'image') {
    image =
      btn('jump:' + m.id, '<img alt="' + esc(m.name) + '" src="' + esc(source(m)) + '">', 'print') +
      m.notes
        .map((n, j) =>
          Number.isFinite(n.x) && Number.isFinite(n.y)
            ? '<div class="dot" style="left:' +
              n.x +
              '%;top:' +
              n.y +
              '%">' +
              btn('spot:' + m.id + ':' + n.id, j + 1, '', n.name) +
              '<span>' +
              esc(n.name) +
              '</span></div>'
            : '',
        )
        .join('')
  } else if (m) {
    image = '<' + m.type + ' controls src="' + esc(source(m)) + '"></' + m.type + '>'
  } else image = btn('relations', portrait(p), 'seal', 'Explore relationships')
  $('plate').innerHTML =
    '<div class="proof"><div class="object">' +
    image +
    '</div>' +
    btn(m ? 'jump:' + m.id : 'studio', symbol('zoom'), 'expand', 'View in studio') +
    '</div>' +
    '<div class="legend"><span>Fig. ' +
    String(index + 1).padStart(2, '0') +
    '</span>' +
    esc(m?.name || p.title) +
    (images.length > 1
      ? '<div>' +
        btn('plate:' + ((index + images.length - 1) % images.length), '←', '', 'Previous material') +
        btn('plate:' + ((index + 1) % images.length), '→', '', 'Next material') +
        '</div>'
      : '') +
    '</div>'
  if (index) projectLenses($('plate'))
  move($('plate').firstChild, [{ opacity: 0.55 }, { opacity: 1 }], 220)
}
function content(tab, p, links, records) {
  if (tab === 'identity')
    return [
      ['Purpose', p.purpose],
      ['Direction', p.direction],
      ['How we decide', p.rules],
      ['Who is affected', p.affected],
    ]
      .map(
        ([key, v]) =>
          '<div class="statement"><span>' +
          key +
          '</span><div>' +
          (esc(v) || btn('define', 'Add ' + icon('plus'))) +
          '</div></div>',
      )
      .join('')
  if (tab === 'relations')
    return (
      links
        .map((l) => {
          const title = l.target?.project.title || 'Outside this copy'
          return btn(
            'edge:' + (l.incoming ? l.target.id : 'out') + ':' + l.id,
            '<span>' +
              symbol(l.target && typeOf(l.target.project)) +
              esc(l.target ? typeOf(l.target.project) : 'Link') +
              '</span><strong>' +
              esc(title) +
              '</strong><small>' +
              (l.incoming ? '← ' : '→ ') +
              esc(l.role) +
              '</small>' +
              symbol('arrow'),
            'entry',
          )
        })
        .join('') || row('connect', 'Connect a person, place, organism or undertaking')
    )
  const work =
    p.kind === 'Person'
      ? directory()
          .flatMap((r) =>
            all(r.project)
              .filter((m) => m.kind && m.responsible === p.id && !m.completed)
              .map((m) => row('task:' + r.id + ':' + m.id, m.name, 'Follow-up · ' + r.project.title)),
          )
          .join('')
      : ''
  return (
    work +
    (records
      .map((m) =>
        btn(
          'entry:' + m.id,
          '<span>' +
            symbol(m.kind) +
            esc(m.kind) +
            '</span><strong>' +
            esc(m.name) +
            '</strong><small>' +
            esc(m.author) +
            '</small>' +
            symbol('arrow'),
          'entry',
        ),
      )
      .join('') || row('log', 'Start the journal', 'Record an intention, decision or question.'))
  )
}
function directoryView() {
  pop(
    'Network',
    '<input type="search" id="findIdentity" placeholder="Find a person, place or undertaking" aria-label="Search network"><div id="directory"></div>' +
      row('make', '＋ New identity'),
  )
  const render = () => {
    const list = directory().filter((r) =>
      r.project.title.toLowerCase().includes(val('findIdentity').toLowerCase()),
    )
    $('directory').innerHTML =
      kinds
        .map((k) => {
          const group = list.filter((r) => typeOf(r.project) === k)
          return group.length
            ? '<div class="group"><small>' +
                esc(k === 'Person' ? 'People' : k + 's') +
                '</small>' +
                group
                  .map((r) =>
                    btn(
                      'identity:' + r.id,
                      portrait(r.project) + esc(r.project.title),
                      'line personRow' + (project().id === r.project.id ? ' chosen' : ''),
                    ),
                  )
                  .join('') +
                '</div>'
            : ''
        })
        .join('') || '<p>No matches</p>'
    projectLenses($('directory'))
  }
  $('findIdentity').oninput = render
  render()
  $('findIdentity').focus()
}
function editIdentity(kind, personal = false) {
  const p = kind ? {} : project(),
    type = kind || typeOf(p)
  form(
    kind ? 'New ' + type.toLowerCase() : 'Edit identity',
    pictureField(p, type) +
      field('name', 'Name', p.title) +
      field('purpose', type === 'Person' ? 'About' : 'Purpose', p.purpose, 900, true) +
      field('status', 'Current state', p.status, 48) +
      field('direction', 'Direction', p.direction, 450) +
      field('rules', 'How we decide', p.rules, 900, true) +
      field('affected', 'Who is affected', p.affected, 450),
    async () => {
      const title = value('name'),
        file = $('picture').files[0]
      if (file && !/^image\/(jpeg|png|avif|webp)$/.test(file.type))
        throw Error('Choose a JPEG, PNG, AVIF or WebP image.')
      const avatar = $('removePicture')?.checked ? undefined : file ? (await send(file)).src : p.avatar
      if (personal) credit = title
      const mine = personal || (!kind && myProfile()?.project.id === p.id)
      await commit(
        (kind ? 'Start ' : 'Redefine ') + title,
        (target) =>
          Object.assign(target, {
            kind: type,
            title,
            avatar,
            ...Object.fromEntries(
              ['purpose', 'status', 'direction', 'rules', 'affected'].map((k) => [k, val(k)]),
            ),
          }),
        kind ? { create: title } : {},
      )
      if (mine) useProfile(current())
      overview(current(), 'identity')
    },
    kind ? 'Create' : 'Save',
  )
  projectLenses(dialog)
  $('picture').onchange = () => previewPicture(p, type)
}
function useProfile(r) {
  credit = r.project.title
  try {
    localStorage.setItem('ikigair-person', r.project.id)
    localStorage.setItem('studio-author', credit)
  } catch {}
}
function optionsFor(list) {
  return list
    .map(
      (r) =>
        '<option value="' +
        esc(r.id) +
        '">' +
        esc(typeOf(r.project) + ' · ' + r.project.title) +
        '</option>',
    )
    .join('')
}
function connect(peopleOnly = false) {
  const others = directory().filter(
    (r) => r.project.id !== project().id && (!peopleOnly || r.project.kind === 'Person'),
  )
  if (!others.length) return homeActions.make()
  form(
    'Connect ' + project().title,
    '<label for="other">To</label><select id="other">' +
      optionsFor(others) +
      '</select>' +
      field('role', 'Relationship or role') +
      field('why', 'What does this connection make possible?', '', 800, true),
    async () => {
      const r = edition(value('other')),
        role = value('role'),
        why = val('why')
      if (project().links?.some((l) => l.to === r.project.id && l.role === role))
        throw Error('This relationship already exists.')
      await commit(role + ' · ' + r.project.title, (p) =>
        (p.links ??= []).push({ id: uid(), to: r.project.id, version: r.id, role, why }),
      )
      overview(current(), 'relations')
    },
    'Connect',
  )
}
function edge(side, id) {
  const l = neighbors(project()).find((l) => l.id === id && (l.incoming ? l.target.id : 'out') === side)
  if (!l) return
  const a = l.incoming ? l.target : current(),
    b = l.incoming ? current() : l.target
  pop(
    l.role,
    '<p>' +
      esc(a.project.title) +
      ' → ' +
      esc(b?.project.title || 'Outside this copy') +
      '</p><p>' +
      esc(l.why) +
      '</p>' +
      (l.target ? row('identity:' + l.target.id, 'Open ' + l.target.project.title) : '') +
      (edition(l.version) ? row('identity:' + l.version, 'View destination as linked') : '') +
      (!l.incoming
        ? row('unlink:' + id, 'End connection', 'Earlier versions retain this relationship.')
        : ''),
  )
}
function linkedWork(id) {
  const currentItem = item(id)
  return all()
    .filter(
      (other) =>
        other.id !== id &&
        (other.from?.item === id || other.related === id || currentItem.related === other.id),
    )
    .map((other) =>
      row((other.kind ? 'entry:' : 'jump:') + other.id, other.name, other.kind || 'Material'),
    )
    .join('')
}
function relatedField(id) {
  const choices = all().filter((m) => m.id !== id)
  return choices.length
    ? '<label for="related">Related work</label><select id="related"><option value="">None selected</option>' +
        choices.map((m) => '<option value="' + esc(m.id) + '">' + esc(m.name) + '</option>').join('') +
        '</select>'
    : ''
}
function logEntry(id, pin) {
  const source = item(id),
    people = directory().filter((r) => typeOf(r.project) === 'Person')
  const labels = [
    'Decision',
    'Question',
    'Observation',
    'Test',
    'Consequence',
    'Alternative',
    'Objection',
    'Tool',
    'Part',
    'Agreement',
    'Commitment',
  ]
  form(
    source
      ? 'Continue from ' + (source.notes.find((n) => n.id === pin)?.name || source.name)
      : 'Add journal entry',
    '<label for="relation">Kind or relationship</label><input id="relation" list="verbs" maxlength="60" placeholder="Decision, question, consequence…"><datalist id="verbs">' +
      labels.map((l) => '<option>' + l + '</option>').join('') +
      '</datalist>' +
      field('subject', 'Title', '', 150) +
      field('body', 'What changed, and why?', '', 4000, true) +
      relatedField(id) +
      field('review', 'What would change your mind?', '', 500) +
      '<label for="responsible">Follow-up</label><select id="responsible"><option value="">Unassigned</option>' +
      optionsFor(people) +
      '</select>' +
      '<label for="occurred">When it happened</label><input id="occurred" type="date">',
    async () => {
      const kind = value('relation'),
        name = value('subject'),
        text = value('body')
      const record = {
        id: uid(),
        type: 'text',
        name,
        text,
        kind,
        author: credit,
        actor: myProfile()?.project.id,
        notes: [],
        related: $('related')?.value || undefined,
        review: val('review'),
        responsible: edition(val('responsible'))?.project.id,
        occurred: val('occurred'),
        from: source ? { item: id, note: pin, version: at } : undefined,
      }
      await commit(kind + ' · ' + name, (p) => {
        let section = p.sections.find(
          (c) => c.id === p.journal || (p.id === 'book' && c.id === 'record'),
        )
        if (!section) {
          section = { id: uid(), name: 'Journal', items: [] }
          p.sections.push(section)
        }
        p.journal = section.id
        section.items.push(record)
      })
      overview()
      entry(record.id)
    },
    'Record',
  )
}
function entry(id) {
  const m = item(id),
    from = m.from,
    r = edition(from?.version),
    original = r && item(from.item, r.project)
  const persona = latest(m.actor),
    assigned = latest(m.responsible)
  const first = path(current()).find((e) => item(id, e.project))
  const previous = item(from?.item)
  pop(
    m.kind,
    '<h2>' +
      esc(m.name) +
      '</h2><p class="prose">' +
      esc(m.text) +
      '</p><p class="small">' +
      esc(m.author) +
      (m.occurred ? ' · Happened ' + esc(m.occurred) : '') +
      (first.date ? ' · Recorded ' + new Date(first.date).toLocaleDateString() : ' · Example') +
      '</p>' +
      (persona ? row('identity:' + persona.id, 'By ' + persona.project.title) : '') +
      (assigned
        ? row(
            'identity:' + assigned.id,
            (m.completed ? 'Completed' : 'Follow-up') + ' · ' + assigned.project.title,
          ) + row('complete:' + id, m.completed ? 'Reopen follow-up' : 'Complete follow-up')
        : '') +
      (m.review ? '<p>Revisit if · ' + esc(m.review) + '</p>' : '') +
      (original
        ? row(
            'origin:' + id,
            'Source at the time',
            original.notes.find((n) => n.id === from.note)?.name || original.name,
          )
        : '') +
      (previous?.kind ? row('entry:' + previous.id, 'From · ' + previous.name) : '') +
      linkedWork(id) +
      row('jump:' + id, 'View in studio') +
      row('log:' + id, 'Continue from here', 'Question, test or report a consequence'),
  )
}
const homeActions = {
  overview: () => overview(),
  identity: (id) => overview(edition(id)),
  tab: (key) => overview(current(), key),
  relations: () => overview(current(), 'relations'),
  directory: directoryView,
  make: () => pop('New identity', kinds.map((k) => row('makeKind:' + k, k)).join('')),
  makeKind: (k) => editIdentity(k),
  define: () => editIdentity(),
  profile: () =>
    pop(
      'My identity',
      '<p class="small">Choose a local credit for future work. This does not grant account access.</p>' +
        directory()
          .filter((r) => typeOf(r.project) === 'Person')
          .map((r) => row('as:' + r.id, r.project.title, '', myProfile()?.id === r.id))
          .join('') +
        row('personal', 'Create my profile') +
        row('settings', 'Settings'),
    ),
  personal: () => editIdentity('Person', true),
  as: (id) => {
    useProfile(edition(id))
    overview()
  },
  keys: shortcuts,
  options: projects,
  branches,
  history: versions,
  studio: () => go(current(), active),
  spot: (id, n) => go(current(), '', id, n),
  plate: (i) => {
    cue('fold')
    plate(Number(i))
  },
  log: logEntry,
  entry,
  connect: () => connect(),
  connectPerson: () => connect(true),
  edge,
  settings,
  members: roster,
  unlink: async (id) => {
    await commit('End connection', (p) => (p.links = p.links.filter((l) => l.id !== id)))
    overview(current(), 'relations')
  },
  task: (version, id) => {
    overview(edition(version))
    entry(id)
  },
  complete: async (id) => {
    const done = !item(id).completed
    await commit(
      (done ? 'Completed · ' : 'Reopened · ') + item(id).name,
      (p) => (item(id, p).completed = done),
    )
    overview()
    entry(id)
  },
  backup: () => download(false, true),
  dataset: () => download(true, true),
}

function peopleHere(links = neighbors(project()), records = journal()) {
  const people = new Map()
  for (const { target, role } of links) {
    if (target?.project.kind !== 'Person') continue
    const person = people.get(target.project.id) || { target, roles: [] }
    person.roles.push(role)
    people.set(target.project.id, person)
  }
  for (const m of records) {
    const target = latest(m.responsible)
    if (target && !m.completed && !people.has(m.responsible))
      people.set(m.responsible, { target, roles: ['Follow-up'] })
  }
  return [...people.values()]
}
function memberStack(members) {
  if (!members.length) return btn('members', symbol('Person'), 'stack', 'People involved')
  return btn(
    'members',
    members
      .slice(0, 3)
      .map(({ target }) => portrait(target.project))
      .join('') + (members.length > 3 ? '<span>+' + (members.length - 3) + '</span>' : ''),
    'stack',
    'People involved · ' + members.length,
  )
}
function roster() {
  pop(
    'People involved',
    peopleHere()
      .map(
        ({ target, roles }) =>
          '<div class="participant">' +
          btn(
            'identity:' + target.id,
            portrait(target.project) + esc(target.project.title) + symbol('arrow'),
          ) +
          '<div>' +
          roles.map((role) => '<span>' + esc(role) + '</span>').join('') +
          '</div>' +
          journal()
            .filter((m) => m.responsible === target.project.id && !m.completed)
            .map((m) => row('entry:' + m.id, m.name, 'Follow-up'))
            .join('') +
          '</div>',
      )
      .join('') +
      row('connectPerson', '＋ Connect a person', 'Describe their role in this work') +
      row('makeKind:Person', 'New person') +
      (!local ? row('share', 'Invite to a specific point') : '') +
      '<p class="small">Roles are part of this record. Adding a person does not send an invitation or grant access.</p>',
  )
  dialog.classList.add('drawer')
}
function settings() {
  const person = myProfile()
  pop(
    'Settings',
    '<div class="profileCard">' +
      btn(
        'profile',
        portrait(person?.project || { kind: 'Person' }) +
          '<strong>' +
          esc(person?.project.title || credit) +
          '</strong>' +
          icon('down'),
      ) +
      '</div>' +
      (person ? row('identity:' + person.id, 'My page') : '') +
      row('profile', 'Choose identity') +
      '<div class="group">' +
      row('define', 'Edit ' + project().title, typeOf(project()) + ' · Identity and agreements') +
      row('members', 'People involved', peopleHere().length + ' connected') +
      row('share', local ? 'Take a copy' : 'Invitations and export') +
      '</div>' +
      preference('sound', 'Interface sounds') +
      (navigator.vibrate ? preference('touch', 'Haptics') : '') +
      preference('shortcuts', 'Single-key shortcuts') +
      row('keys', 'Keyboard shortcuts'),
  )
}
function breadcrumb(p, links, profile) {
  const parent = links.find((l) => !l.incoming && l.target?.project.kind === 'Organism')?.target
  return (
    '<div class="trail">' +
    btn(
      'settings',
      portrait(profile?.project || { kind: 'Person' }),
      'account',
      'Identity and settings',
    ) +
    (parent
      ? btn('identity:' + parent.id, esc(parent.project.title), 'ancestor') + '<span>/</span>'
      : '') +
    btn('options', '<span>' + esc(p.title) + '</span>' + icon('down'), 'there') +
    '</div>'
  )
}
