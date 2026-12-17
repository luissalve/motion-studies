'use strict'
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { progress, frame, target, next } = require('../pelagic/depth.js')

test('depth starts at the surface and clamps at the last scene', () => {
  assert.equal(progress(-80, 5000), 0)
  assert.equal(progress(450, 0), 0)
  assert.equal(progress(1500, 3000), 1.5)
  assert.equal(progress(4800, 3000), 3)
  assert.equal(frame(0).depth, 0)
  assert.equal(frame(3).depth, 1200)
})

test('a continuous, reversible descent passes all four chapters', () => {
  const frames = Array.from({ length: 301 }, (_, i) => frame(i / 100))
  assert.equal(frames[100].depth, 200)
  assert.equal(frames[200].depth, 600)
  for (let i = 1; i < frames.length; i++) {
    assert.ok(frames[i].depth >= frames[i - 1].depth)
    assert.ok(frames[i].depth - frames[i - 1].depth <= 6)
    assert.deepEqual(frame(i / 100), frames[i])
    assert.ok(frames[i].visibility >= 0 && frames[i].visibility <= 1)
    assert.equal(frames[i].index, Math.round(i / 100))
  }
})

test('reduced motion does not interpolate between scenes', () => {
  assert.deepEqual(frame(1.7,true),frame(2))
  assert.deepEqual(frame(2.45,true),frame(2))
})

test('navigation is bounded and the final action returns to the surface', () => {
  assert.equal(target('ArrowRight', 1), 2)
  assert.equal(target('ArrowLeft', 2), 1)
  assert.equal(target('ArrowUp', 0), 0)
  assert.equal(target('ArrowDown', 3), 3)
  assert.equal(target('PageDown', 0), 1)
  assert.equal(target('PageUp', 2), 1)
  assert.equal(target('Home', 3), 0)
  assert.equal(target('End', 1), 3)
  assert.equal(target('x', 2), null)
  assert.equal(next(0), 1)
  assert.equal(next(3), 0)
})
