'use strict'
const Grid = (() => {
  // Synthetic hourly energy, in kWh. Start the day with an empty battery.
  const load = [4,4,3,3,3,4,6,8,8,7,7,7,8,8,8,8,9,10,12,11,10,8,6,5]
  const sun = [0,0,0,0,0,0,1,3,6,9,12,14,15,14,12,10,7,4,1,0,0,0,0,0]

  function dispatch(capacity) {
    let stored = 0
    return load.map((demand, hour) => {
      const solar = sun[hour]
      const surplus = Math.max(0, solar - demand)
      const deficit = Math.max(0, demand - solar)
      const charge = Math.min(surplus, capacity - stored, 6)
      const discharge = Math.min(deficit, stored, 6)
      stored += charge - discharge
      return {solar, demand, charge, discharge, level: stored,
        exports: surplus - charge, imports: deficit - discharge}
    })
  }

  function reel(position) {
    const keys = [3.2, 5.7, 14.5, 22.6]
    if (position <= 0) return keys[0]
    if (position >= 3) return keys[3]
    const i = Math.floor(position)
    return keys[i] + (keys[i+1] - keys[i]) * (position - i)
  }

  return {dispatch, reel}
})()
if (typeof module !== 'undefined') module.exports = Grid
