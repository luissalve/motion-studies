'use strict'

/** @param {number} offset @param {number} step @param {number} count @param {boolean} reduced */
function frame(offset, step, count, reduced) {
  const last = count - 1
  const position = step > 0 ? Math.min(last, Math.max(0, offset / step)) : 0
  const index = Math.round(position)
  // scrollY may be pixel-rounded while the measured marker is fractional.
  const settled = reduced || Math.abs(index * step - offset) <= 1
  const base = settled ? index : Math.floor(position)
  return {index, base, next: Math.min(last, base + 1), reveal: settled ? 0 : position - base}
}

/** @param {string} key @param {number} index @param {number} count @returns {number | null} */
function destination(key, index, count) {
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(key)) return Math.max(0, index - 1)
  if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(key)) return Math.min(count - 1, index + 1)
  return null
}

if (typeof module !== 'undefined') module.exports = {frame, destination}
