'use strict'
const quietMotion = matchMedia('(prefers-reduced-motion: reduce)')
let audioEngine,
  lastTap = -Infinity
const preferences = { sound: false, touch: false, shortcuts: true }
for (const key of Object.keys(preferences)) {
  try {
    const stored = localStorage.getItem('continuity-' + key)
    if (stored) preferences[key] = stored === 'on'
  } catch {}
}
function preference(key, title) {
  const fallback = 'switch' in HTMLInputElement.prototype ? '' : 'fallback'
  return (
    '<label class="line setting">' +
    title +
    '<input type="checkbox" switch role="switch" data-setting="' +
    key +
    '" class="' +
    fallback +
    '" ' +
    (preferences[key] ? 'checked' : '') +
    '></label>'
  )
}
document.addEventListener('change', ({ target }) => {
  const key = target.dataset.setting
  if (!Object.hasOwn(preferences, key)) return
  preferences[key] = target.checked
  try {
    localStorage.setItem('continuity-' + key, target.checked ? 'on' : 'off')
  } catch {}
  if (key === 'sound') cue('pin')
  if (key === 'touch' && target.checked) navigator.vibrate?.(9)
})

// Short damped modes. The higher partials disappear first, as in a struck solid.
function cue(kind, position = 0.5) {
  if (document.hidden) return
  if (preferences.touch && kind === 'save') navigator.vibrate?.(9)
  if (!preferences.sound || [...document.querySelectorAll('audio,video')].some((a) => !a.paused)) return
  const now = performance.now()
  if (now - lastTap < 65 && kind !== 'save') return
  lastTap = now
  try {
    const ctx = (audioEngine ??= new AudioContext())
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const hit = (f, decay, gain, delay = 0) => {
      const start = ctx.currentTime + delay
      for (const [ratio, level] of [
        [1, 1],
        [2.68, 0.22],
        [4.07, 0.08],
      ]) {
        const osc = ctx.createOscillator(),
          amp = ctx.createGain(),
          end = start + decay / Math.sqrt(ratio)
        osc.frequency.value = f * ratio
        amp.gain.setValueAtTime(0, start)
        amp.gain.linearRampToValueAtTime(level * gain, start + 0.003)
        amp.gain.exponentialRampToValueAtTime(0.00001, end)
        osc.connect(amp).connect(ctx.destination)
        osc.start(start)
        osc.stop(end + 0.008)
      }
    }
    if (kind === 'pin') hit(590 - position * 225, 0.22 - position * 0.1, 0.03)
    if (kind === 'fold') hit(305, 0.1, 0.025)
    if (kind === 'save') {
      hit(392, 0.18, 0.029)
      hit(587, 0.28, 0.018, 0.052)
    }
  } catch {
    /* Every cue also has a visible change. */
  }
}
function stopMotion(el) {
  el.getAnimations()
    .filter((a) => a.id === 'touch')
    .forEach((a) => a.cancel())
}
function move(el, frames, duration = 320, easing = 'cubic-bezier(.2,.8,.2,1)') {
  if (!el || quietMotion.matches || !el.animate) return
  stopMotion(el)
  el.animate(frames, { duration, easing, id: 'touch' })
}
function touchPoint(el, n) {
  cue('pin', (n?.y ?? 50) / 100)
  move(
    el?.querySelector('.pin.on i'),
    [{ scale: 0.76 }, { scale: 1.13, offset: 0.46 }, { scale: 1 }],
    330,
  )
  move(
    el?.querySelector('.excerpt'),
    [
      { opacity: 0.25, translate: '0 5px' },
      { opacity: 1, translate: '0 0' },
    ],
    240,
  )
}

// FLIP keyed controls after the DOM update. Only their paint position moves.
function track(selector, limit = 120) {
  const measure = () =>
    [...document.querySelectorAll(selector)].map((el) => [el, el.getBoundingClientRect()])
  const key = (el) => el.dataset.do || el.dataset.key
  if (quietMotion.matches) return () => {}
  const old = new Map(measure().map(([el, box]) => [key(el), box]))
  return () => {
    for (const [el, box] of measure()) {
      const from = old.get(key(el))
      if (!from || !from.width || box.bottom < 0 || box.top > innerHeight) continue
      const x = from.left - box.left,
        y = from.top - box.top
      if (!x && !y) continue
      const fraction = Math.min(1, limit / Math.hypot(x, y))
      move(el, [{ translate: x * fraction + 'px ' + y * fraction + 'px' }, { translate: '0 0' }])
    }
  }
}

// Let only the inner mark yield to a nearby pointer. The anchor stays exact.
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || quietMotion.matches) return
  const pin = e.target.closest('.pin[data-do]')
  if (!pin) return
  const b = pin.getBoundingClientRect()
  pin.firstElementChild.style.translate =
    (e.clientX - b.x - b.width / 2) * 0.15 + 'px ' + (e.clientY - b.y - b.height / 2) * 0.15 + 'px'
})
document.addEventListener('pointerout', (e) => {
  const pin = e.target.closest('.pin[data-do]')
  if (pin && !pin.contains(e.relatedTarget)) pin.firstElementChild.style.translate = ''
})
