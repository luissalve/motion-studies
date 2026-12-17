const {test} = require('node:test')
const assert = require('node:assert/strict')
const {dispatch, reel} = require('../energy-fibres/grid.js')

test('one-hour energy flows balance with and without a battery', () => {
  for (const capacity of [0, 18]) {
    const rows = dispatch(capacity)
    assert.equal(rows.length, 24)
    let stored = 0
    for (const row of rows) {
      const {solar, demand, imports, exports, charge, discharge, level} = row
      assert.equal(solar + imports + discharge, demand + charge + exports)
      assert.equal(level, stored + charge - discharge)
      assert.ok(level >= 0 && level <= capacity)
      assert.ok([solar, demand, imports, exports, charge, discharge].every(x => x >= 0))
      assert.equal(charge * discharge, 0)
      assert.equal(imports * exports, 0)
      assert.ok(Math.max(charge, discharge) <= 6)
      stored = level
    }
  }
})

test('solar surplus fills storage and reduces evening imports without changing load', () => {
  const storage = dispatch(18)
  const direct = dispatch(0)
  assert.equal(storage[0].level, 0)
  assert.equal(storage[14].level, 18)
  assert.ok(storage[18].imports < direct[18].imports)
  assert.equal(storage[18].demand, direct[18].demand)
  assert.ok(direct.every(r => !r.level && !r.charge && !r.discharge))
})

test('the fibre reel runs both ways and stops at its endpoints', () => {
  assert.equal(reel(-1), 3.2)
  assert.equal(reel(0), 3.2)
  assert.equal(reel(1), 5.7)
  assert.equal(reel(2), 14.5)
  assert.equal(reel(3), 22.6)
  assert.equal(reel(5), 22.6)
  for (let i=0; i<300; i++) assert.ok(reel(i/100) < reel((i+1)/100))
})