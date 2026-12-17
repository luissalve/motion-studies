'use strict'
const Descent = (() => {
  const depths = [0, 200, 600, 1200]
  const end = depths.length - 1
  const clamp = p => Math.min(end, Math.max(0, p))
  const progress = (offset, range) => range > 0 ? clamp(end * offset / range) : 0
  function frame(position, reduced = false) {
    const p = clamp(reduced ? Math.round(position) : position)
    const base = Math.min(end - 1, Math.floor(p))
    const index = Math.round(p)
    const depth = Math.round(depths[base] + (depths[base + 1] - depths[base]) * (p - base))
    const fade = Math.min(1, 5 * (.5 - Math.abs(index - p)))
    return { p, depth, index, visibility: fade * fade * (3 - 2 * fade) }
  }

  function target(key, current) {
    if (key === 'Home') return 0
    if (key === 'End') return end
    if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(key)) return clamp(current + 1)
    if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(key)) return clamp(current - 1)
    return null
  }
  const next = index => index === end ? 0 : index + 1
  return { progress, frame, target, next }
})()

if (typeof module !== 'undefined') module.exports = Descent
