const { test } = require('node:test')
const assert = require('node:assert/strict')
const { start, change, details, slots } = require('../synthora/workflow.js')

function walk(state, ...actions) {
  return actions.reduce((current, action) => change(current, action), state)
}

test('the final date in each conversation overrides an earlier request', () => {
  assert.deepEqual(details(0), { asset: 'P-204', days: ['thu', 'fri'], day: 'fri' })
  assert.deepEqual(details(1), { asset: 'AC-12', days: ['thu'], day: 'thu' })
})

test('only available times can be selected and a new day clears the time', () => {
  let state = walk(start(), 'next', 'next')
  assert.equal(state.slot, null)
  assert.equal(change(state, 'next').step, 2)
  assert.equal(change(state, 'slot:13').slot, null)
  assert.ok(slots.fri.includes('10'))
  state = walk(state, 'slot:10', 'next', 'back', 'back', 'day:thu', 'next')
  assert.equal(state.day, 'thu')
  assert.equal(state.slot, null)
  assert.equal(change(state, 'slot:10').slot, null)
})

test('changing the sample replaces the draft and a confirmation is final until reset', () => {
  const first = walk(start(), 'next', 'next', 'slot:10', 'next')
  const other = walk(first, 'back', 'back', 'back', 'call:1')
  assert.deepEqual(other, start(1))
  assert.equal(change(other, 'confirm').done, false)
  const done = walk(other, 'next', 'next', 'slot:13', 'next', 'confirm')
  assert.equal(done.done, true)
  assert.equal(done.call, 1)
  assert.equal(done.slot, '13')
  assert.equal(walk(done, 'back', 'confirm', 'call:0'), done)
  assert.deepEqual(change(done, 'reset'), start())
})

test('workflow navigation is bounded and invalid events have no effect', () => {
  const initial = start()
  assert.equal(walk(initial, 'back', 'day:sun', 'slot:10', 'call:8', 'unknown'), initial)
  const review = walk(initial, 'next', 'next', 'slot:10', 'next', 'next')
  assert.equal(review.step, 3)
  assert.equal(change(review, 'back').slot, '10')
  assert.equal(change(review, 'day:thu'), review)
})
