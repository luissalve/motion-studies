const Workflow = (() => {
  const calls = [
    { asset: 'P-204', days: ['thu', 'fri'] },
    { asset: 'AC-12', days: ['thu'] },
  ]
  const slots = { thu: ['09', '13'], fri: ['10', '14'] }
  function details(index) {
    const record = calls[index]
    return { ...record, day: record.days.at(-1) }
  }
  function start(call = 0) {
    return { call, day: details(call).day, slot: null, step: 0, done: false }
  }
  function change(state, action) {
    if (action === 'reset') return start()
    if (state.done) return state
    const { call, step, day, slot } = state
    const [type, value] = action.split(':')
    if (step === 0 && type === 'call' && ['0', '1'].includes(value) && +value !== call) {
      return start(+value)
    }
    if (step === 1 && type === 'day' && ['thu', 'fri'].includes(value) && value !== day) {
      return { ...state, day: value, slot: null }
    }
    if (step === 2 && type === 'slot' && slots[day].includes(value)) {
      return { ...state, slot: value }
    }
    if (action === 'back' && step > 0) return { ...state, step: step - 1 }
    if (action === 'next' && step < 3 && (step !== 2 || slot)) return { ...state, step: step + 1 }
    if (action === 'confirm' && step === 3 && slots[day].includes(slot)) {
      return { ...state, done: true }
    }
    return state
  }
  return { start, details, slots, change }
})()
if (typeof module !== 'undefined') module.exports = Workflow
