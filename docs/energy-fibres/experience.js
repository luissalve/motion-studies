'use strict'
const $ = selector => document.querySelector(selector)
const language = $('#language')
const motion = $('#motion')
const battery = $('#battery')
const hour = $('#hour')
const chapters = Array.from(document.querySelectorAll('main section'))
const links = Array.from(document.querySelectorAll('nav a'))
const copy = Array.from(document.querySelectorAll('[data-es], [data-label]'))
const bars = Array.from({length: 24}, () => $('#chart').appendChild(document.createElement('i')))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let paused = reduced.matches
let spanish = false

function model() {
  const time = Number(hour.value)
  const rows = Grid.dispatch(battery.checked ? 18 : 0)
  const row = rows[time]
  const format = n => String(n).padStart(2, '0') + ':00'
  $('#clock').textContent = format(time) + ' – ' + format(time + 1)
  hour.setAttribute('aria-valuetext', $('#clock').textContent)
  $('#generation').textContent = row.solar + ' kWh'
  for (const metric of ['demand', 'imports', 'exports']) {
    $('#' + metric).textContent = row[metric] + ' kWh'
  }
  bars.forEach((bar, i) => {
    bar.style.height = (100 * rows[i].imports / 12) + '%'
    bar.classList.toggle('selected', i === time)
  })
  const total = rows.reduce((sum, r) => sum + r.imports, 0)
  const level = battery.checked
    ? (spanish ? 'Carga al final de la hora' : 'Stored at the end of the hour') + ' · ' + row.level + ' kWh'
    : (spanish ? 'Sin batería' : 'Battery off')
  $('#summary').textContent = level + (spanish ? '. Consumo diario de la red · ' : '. Daily grid imports · ') + total + ' kWh.'
}

function setMotion() {
  document.documentElement.classList.toggle('paused', paused)
  const label = paused ? (spanish ? 'Reanudar movimiento' : 'Resume motion')
    : (spanish ? 'Pausar movimiento' : 'Pause motion')
  motion.title = label
  motion.setAttribute('aria-label', label)
  motion.querySelector('path').setAttribute('d', paused ? 'M4 3L15 9L4 15Z' : 'M6 3v12M12 3v12')
}

function translate() {
  document.documentElement.lang = spanish ? 'es' : 'en'
  language.textContent = spanish ? 'EN' : 'ES'
  language.lang = spanish ? 'en' : 'es'
  language.setAttribute('aria-label', spanish ? 'Switch to English' : 'Cambiar a español')
  copy.forEach(el => {
    if (el.dataset.label) {
      el.dataset.en ||= el.getAttribute('aria-label')
      el.setAttribute('aria-label', spanish ? el.dataset.label : el.dataset.en)
    } else {
      el.dataset.en ||= el.textContent
      el.textContent = spanish ? el.dataset.es.replace('|', '\n') : el.dataset.en
    }
  })
  setMotion()
  model()
}

language.addEventListener('click', () => {
  spanish = !spanish
  translate()
  measure()
})
hour.addEventListener('input', model)
battery.addEventListener('change', model)
translate()

// A light canvas renderer keeps the fibre illustration when WebGL is unavailable.
function fallback() {
  const cv = $('#fallback')
  $('#gl').hidden = true
  cv.hidden = false
  const ctx = cv.getContext('2d')
  function resize() {
    cv.width = innerWidth
    cv.height = innerHeight
  }
  resize()
  return {
    resize,
    draw(tau, elapsed, intro, progress) {
      const w = cv.width
      const h = cv.height
      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.translate(w * (0.96 - progress * 0.13), h * (w < h ? 0.24 : 0.49))
      ctx.rotate(-progress * 0.42)
      ctx.globalCompositeOperation = 'lighter'
      const gradient = ctx.createLinearGradient(0, 0, -w * .65, 0)
      gradient.addColorStop(0, '#fddf89b0')
      gradient.addColorStop(.54, '#e7a03e85')
      gradient.addColorStop(1, '#e7a03e00')
      ctx.strokeStyle = gradient
      for (let i = 0; i < 150; i++) {
        const a = (i - 75) / 75
        const angle = 5*a + elapsed*.4 + tau*.2
        const bend = h * (w < h ? .24 : .58)
        ctx.lineWidth = .5 + .5 * Math.cos(i)
        ctx.beginPath()
        ctx.moveTo(.5*w, 0)
        ctx.lineTo(0, a*3)
        ctx.bezierCurveTo(-.17*w, 0, -.35*w, Math.sin(angle)*bend, -.68*w, a*bend*1.85)
        ctx.stroke()
      }
      ctx.restore()
    }
  }
}

let fibres
try {
  fibres = createFibres($('#gl'))
} catch {
  // Unsupported framebuffer formats and shader compilation failures use canvas.
}
fibres ||= fallback()
$('#gl').addEventListener('webglcontextlost', () => {
  fibres = fallback()
  requestDraw()
})

let offsets = []
let pending = 0
let elapsed = 0
let lastTime
let activeChapter = -1
let intro = paused || scrollY > 0 ? 3 : 0.7
function requestDraw() {
  if (!pending && !document.hidden) pending = requestAnimationFrame(draw)
}

function measure() {
  offsets = chapters.map(section => section.offsetTop)
  requestDraw()
}

function progress() {
  const index = offsets.findLastIndex(top => top <= scrollY)
  if (index < 0) return 0
  if (index >= offsets.length - 1) return offsets.length - 1
  return index + (scrollY - offsets[index]) / (offsets[index+1] - offsets[index])
}

function draw(now) {
  pending = 0
  const step = lastTime === undefined ? 0 : (now - lastTime) / 1000
  if (!paused && lastTime !== undefined && step < 1/48) {
    requestDraw()
    return
  }
  const position = progress()
  const chapter = Math.round(position)
  if (chapter !== activeChapter) {
    activeChapter = chapter
    links.forEach((link, index) => {
      if (chapter === index + 1) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
  }
  if (!paused) {
    elapsed += Math.min(step, 0.1)
    intro = position > 0.1 ? 3 : Math.min(3, intro + step)
  }
  lastTime = now
  const scene = paused ? chapter : position
  fibres.draw(Grid.reel(scene), elapsed, intro, scene)
  if (!paused) requestDraw()
}

function togglePaused(value) {
  paused = value
  intro = 3
  lastTime = undefined
  setMotion()
  requestDraw()
}
motion.addEventListener('click', () => togglePaused(!paused))
reduced.addEventListener('change', e => togglePaused(e.matches))
document.addEventListener('visibilitychange', () => {
  lastTime = undefined
  requestDraw()
})
addEventListener('resize', () => {
  fibres.resize()
  measure()
})
addEventListener('scroll', requestDraw, {passive: true})
document.fonts.ready.then(measure)
measure()
