'use strict'
const bindings = {
  ',': ['Settings', 'settings'],
  m: ['People involved', 'members'],
  '?': ['Keyboard shortcuts', 'keys'],
  '/': ['Search network', 'directory'],
  n: ['New identity', 'make'],
  h: ['Overview', 'overview'],
  s: ['Open studio', 'studio'],
  v: ['Checkpoints', 'history'],
  '[': ['Previous checkpoint', () => stepCheckpoint(-1)],
  ']': ['Next checkpoint', () => stepCheckpoint(1)],
  b: ['Branches', 'branches'],
  f: ['Fork', 'fork'],
  e: ['Edit identity', 'define'],
  a: ['Add entry', 'log'],
  c: ['Connect', 'connect'],
  u: ['My identity', 'profile'],
  x: ['Invite or export', 'share'],
  i: ['Index', () => indexView()],
  p: ['Place', () => choose()],
  r: ['Arrange', () => arrange()],
  o: ['Options', 'options'],
  1: ['Journal', 'tab:journal'],
  2: ['Relationships', 'tab:relations'],
  3: ['Identity', 'tab:identity'],
}
function shortcuts() {
  pop(
    'Keyboard shortcuts',
    '<p>J / K or arrows move through rows. Enter opens the focused row. Escape closes a sheet.</p><p>⌘ / Ctrl + K finds actions on this screen. ⌘ / Ctrl + Enter submits a form.</p>' +
      Object.entries(bindings)
        .map(
          ([key, [label]]) =>
            '<div class="keyRow">' + esc(label) + '<kbd>' + esc(key.toUpperCase()) + '</kbd></div>',
        )
        .join(''),
  )
}
function available(root) {
  return [...root.querySelectorAll('button:not(:disabled),a[href],input[type=checkbox]')].filter(
    (el) => el.getClientRects().length,
  )
}
function commands() {
  const controls = available(dialog.open ? dialog : document)
  const sheet = document.createElement('dialog')
  sheet.setAttribute('aria-label', 'Actions')
  sheet.innerHTML =
    '<input type="search" aria-label="Find action" placeholder="Find an action…"><div></div>'
  const input = sheet.firstChild,
    list = sheet.lastChild
  function render() {
    list.replaceChildren()
    for (const el of controls) {
      const label =
        el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.textContent || el.dataset.do
      if (!label || !label.toLowerCase().includes(input.value.toLowerCase())) continue
      const choice = document.createElement('button')
      choice.textContent = label
      choice.className = 'line'
      choice.onclick = () => {
        sheet.close()
        el.focus()
        el.click()
      }
      list.append(choice)
    }
    if (!list.children.length) list.textContent = 'No matching action'
  }
  input.oninput = render
  sheet.onclose = () => sheet.remove()
  sheet.onclick = (e) => {
    if (e.target === sheet) sheet.close()
  }
  render()
  document.body.append(sheet)
  sheet.showModal()
}
document.addEventListener('keydown', async (e) => {
  if (e.defaultPrevented || e.isComposing || e.altKey) return
  const el = e.target,
    key = e.key.length === 1 ? e.key.toLowerCase() : e.key
  const overlay = document.querySelector('dialog[open]:not(#sheet)')
  if (e.metaKey || e.ctrlKey) {
    if (key === 'k' && !overlay) {
      e.preventDefault()
      commands()
    }
    if (key === 'Enter' && el.form && !overlay) {
      e.preventDefault()
      el.form.requestSubmit()
    }
    return
  }
  const sheet = overlay || (dialog.open ? dialog : null)
  if (el.matches('input[type=search]') && ['ArrowDown', 'Enter'].includes(key)) {
    e.preventDefault()
    const first = sheet?.querySelector('button.line')
    if (key === 'Enter') first?.click()
    else first?.focus()
    return
  }
  if (el.isContentEditable || el.matches('input,textarea,select,video,audio,[role=slider]')) return
  if (el.matches('.pin') && key.startsWith('Arrow')) return
  if (!preferences.shortcuts && (key === 'j' || key === 'k')) return
  const next = ['j', 'ArrowDown', 'ArrowRight'].includes(key)
  if (next || ['k', 'ArrowUp', 'ArrowLeft'].includes(key) || (sheet && ['Home', 'End'].includes(key))) {
    const rows = sheet
      ? available(sheet).filter((b) => b.id !== 'close')
      : [
          ...document.querySelectorAll(
            visiting
              ? '#visit button'
              : $('home').hidden
                ? '.chap button:first-child,.tools button:last-child'
                : '.rows button',
          ),
        ]
    if (!rows.length) return
    e.preventDefault()
    const i = rows.indexOf(el)
    if (i === 0 && !next && sheet?.querySelector('input[type=search]') && key === 'ArrowUp') {
      sheet.querySelector('input[type=search]').focus()
      return
    }
    const j =
      key === 'Home'
        ? 0
        : key === 'End'
          ? rows.length - 1
          : i < 0
            ? next
              ? 0
              : rows.length - 1
            : Math.max(0, Math.min(rows.length - 1, i + (next ? 1 : -1)))
    rows[j].focus()
    rows[j].scrollIntoView({ block: 'nearest' })
    return
  }
  if (!preferences.shortcuts && key !== '?') return
  if (sheet || visiting || !Object.hasOwn(bindings, key) || e.repeat) return
  e.preventDefault()
  const action = bindings[key][1]
  try {
    if (typeof action === 'function') {
      if (['i', 'p', 'r'].includes(key) && !$('home').hidden) go(current(), active)
      action()
    } else await run(action)
  } catch (err) {
    fail(err)
  }
})

let traversedBranch
function stepCheckpoint(delta) {
  if (!traversedBranch?.includes(current())) traversedBranch = path(head())
  const lineage = traversedBranch
  const target = lineage[lineage.indexOf(current()) + delta]
  if (!target) return toast(delta < 0 ? 'First checkpoint' : 'Latest checkpoint')
  if ($('home').hidden)
    go(
      target,
      target.project.sections.some((c) => c.id === active) ? active : target.project.sections[0].id,
    )
  else overview(target)
  cue('fold')
  toast(pad(path(target).length) + ' · ' + target.label, 1600)
}
