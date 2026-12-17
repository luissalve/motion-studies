'use strict'

;(() => {
  const articles = [...document.querySelectorAll('article')]
  const buttons = [...document.querySelectorAll('nav button')]
  const prev = document.querySelector('#prev')
  const next = document.querySelector('#next')
  const current = document.querySelector('#current')
  const chapter = document.querySelector('#chapter')
  const hint = document.querySelector('.scroll-hint span')
  const progress = document.querySelector('.progress i')
  const status = document.querySelector('[role="status"]')
  const track = document.querySelector('.scroll-track')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const count = articles.length
  const markers = articles.map(() => track.appendChild(document.createElement('div')))
  let active = -1
  let step = 0
  let request = 0

  function select(index) {
    const previous = articles[active]
    const title = articles[index].getAttribute('aria-label')
    const buttonHasFocus = buttons.includes(document.activeElement)
    const linkHasFocus = previous?.contains(document.activeElement)
    const direction = index > active ? 1 : -1
    active = index
    for (const [i, article] of articles.entries()) {
      article.inert = index !== i
      article.classList.toggle('active', index === i)
      if (i === index) buttons[i].setAttribute('aria-current', 'true')
      else buttons[i].removeAttribute('aria-current')
    }
    current.textContent = String(index + 1).padStart(2,'0')
    chapter.textContent = articles[index].querySelector('.source') ? 'Interactive demos' : 'Motion studies'
    prev.setAttribute('aria-disabled', String(index === 0))
    next.setAttribute('aria-disabled', String(index === count - 1))
    hint.textContent = index === count - 1 ? 'Scroll back' : 'Scroll to explore'
    hint.parentElement.classList.toggle('return', index === count - 1)
    status.textContent = (index + 1) + ' of ' + count + '. ' + title + '.'
    if (buttonHasFocus) buttons[index].focus({preventScroll: true})
    if (linkHasFocus) articles[index].querySelector('.demo').focus({preventScroll: true})
    if (previous && !motion.matches) {
      articles[index].querySelector('.copy').animate([
        {opacity: 0.35, transform: 'translateY(' + direction * 15 + 'px)'},
        {opacity: 1, transform: 'none'}
      ], {duration: 320, easing: 'cubic-bezier(.16,.82,.17,1)'})
    }
  }

  // The incoming cover wipes over the outgoing one at the actual scroll position.
  function render() {
    request = 0
    const view = frame(scrollY, step, count, motion.matches)
    const {index, base, next: incoming, reveal} = view
    for (const [i, article] of articles.entries()) {
      const entering = i === incoming && reveal > 0
      article.classList.toggle('visible', i === base || entering)
      article.classList.toggle('revealing', entering)
      if (entering) article.style.setProperty('--edge-x', (100 - 100 * reveal) + '%')
    }
    progress.style.transform = 'scaleX(' + ((base + reveal + 1) / count) + ')'
    if (index !== active) select(index)
  }

  function schedule() {
    if (!request) request = requestAnimationFrame(render)
  }

  function go(index) {
    if (index < 0 || index >= count) return
    // Jump directly on long index selections. Adjacent steps get a continuous wipe.
    const smooth = !motion.matches && Math.abs(index - active) === 1
    scrollTo({top: markers[index].offsetTop, behavior: smooth ? 'smooth' : 'instant'})
    if (!smooth) render()
  }

  function resize() {
    const updated = markers[0].getBoundingClientRect().height
    if (step && Math.abs(step - updated) > 0.5) {
      scrollTo({top: markers[active].offsetTop, behavior: 'instant'})
    }
    step = updated
    schedule()
  }

  for (const [index, button] of buttons.entries()) {
    button.addEventListener('click', () => go(index))
    const figure = articles[index].querySelector('figure')
    const link = articles[index].querySelector('.demo')
    const image = figure.querySelector('img')
    function showTitle() {
      if (figure.querySelector('figcaption')) return
      figure.appendChild(document.createElement('figcaption')).textContent = button.getAttribute('aria-label')
    }
    image.addEventListener('error', showTitle)
    if (image.complete && !image.naturalWidth) showTitle()
    figure.addEventListener('click', () => link.click())
  }
  prev.addEventListener('click', () => go(active - 1))
  next.addEventListener('click', () => go(active + 1))
  addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return
    const target = destination(event.key, active, count)
    if (target === null) return
    event.preventDefault()
    go(target)
  })
  addEventListener('resize', resize)
  addEventListener('scroll', schedule, {passive: true})
  motion.addEventListener('change', schedule)
  document.querySelector('aside').hidden = false
  document.querySelector('footer').hidden = false
  document.documentElement.classList.add('sequence')
  step = markers[0].getBoundingClientRect().height
  render()
})()
