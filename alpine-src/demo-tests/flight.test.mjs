import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { setImmediate as settle } from 'node:timers/promises'

const source = readFileSync(new URL('../flight.js', import.meta.url), 'utf8')
const urls = Array.from({ length: 5 }, (_, i) => 'blob:clip-' + i)

function stage(enabled = true) {
  const draws = [], closed = [], workers = [], requested = []
  let pending = 0, peak = 0, invalidations = 0
  const canvas = {
    style: {},
    getContext: () => ({ drawImage: (frame, ...bounds) => draws.push([frame.id, ...bounds]) })
  }
  class Worker {
    constructor(url) { this.url = url; workers.push(this) }
    postMessage() {}
    terminate() { this.stopped = true }
  }
  const window = {
    document: { getElementById: () => ({ textContent: '' }), documentElement: { scrollHeight: 10960 } },
    innerHeight: 960, scrollY: 0, devicePixelRatio: 1,
    addEventListener() {}, removeEventListener() {}, Blob, URL,
    Worker: enabled ? Worker : undefined, VideoDecoder: class {}, OffscreenCanvas: class {},
    async createImageBitmap({ id }) {
      requested.push(id)
      peak = Math.max(peak, ++pending)
      await settle()
      pending--
      return { id, width: 1600, height: 900, close: () => closed.push(id) }
    }
  }
  window.window = window
  runInNewContext(source, window, { filename: 'flight.js' })
  const render = window.createFlight(canvas, urls, () => { invalidations++ })
  function paint(time, width = 1440, height = 900, reduce = false) {
    window.scrollY = time * 960
    return render(time, width, height, reduce)
  }
  function send(clip, index) {
    workers[0].onmessage({ data: { clip, index, count: 106, blob: { id: clip + ':' + index } } })
  }
  return { paint, send, draws, closed, workers, canvas, requested, render,
    get peak() { return peak }, get invalidations() { return invalidations } }
}

test('the opening, finale, unsupported devices and reduced motion show stills', () => {
  const fallback = stage(false)
  assert.equal(fallback.paint(4.5), false)
  const s = stage()
  assert.equal(s.paint(2, 390, 844, true), false)
  assert.equal(s.workers.length, 0)
  assert.equal(s.paint(0), false)
  assert.equal(s.paint(1.19), false)
  assert.equal(s.paint(9.3), false)
  assert.equal(Number(s.canvas.style.opacity), 0)
  assert.equal(s.draws.length, 0)
  s.render.dispose()
})

test('scrubbing selects exact frames and holds the last frame, also in reverse', async () => {
  const s = stage()
  s.paint(0)
  for (let clip = 0; clip < 5; clip++) {
    for (let i = 105; i >= 0; i--) s.send(clip, i)
  }
  for (const [time, id] of [[1.2,'0:0'], [2.35,'0:105'], [2.45,'1:0'], [4.2,'1:105'],
    [5.9,'2:105'], [6.45,'3:0'], [7.8,'3:105'], [8.1,'4:15'], [9,'4:105'],
    [6.1,'2:105'], [3.7,'1:105'], [1.2,'0:0']]) {
    s.paint(time)
    await settle()
    assert.equal(s.paint(time), true)
    assert.equal(s.draws.at(-1)[0], id)
    const count = s.draws.length
    s.paint(time)
    assert.equal(s.draws.length, count)
    await settle()
  }
  assert.ok(s.peak <= 6)
  assert.ok(s.invalidations > 0)
  assert.ok(s.closed.length > 0)
  s.render.dispose()
  await settle()
  assert.equal(s.closed.length, s.requested.length)
  assert.ok(s.workers[0].stopped)
})

test('nearby frames bridge missing samples, crop centered and fade to night', async () => {
  const s = stage()
  s.paint(0)
  s.send(4, 103)
  s.paint(8.7)
  await settle()
  assert.equal(s.paint(8.7), true)
  assert.deepEqual(s.draws.at(-1), ['4:103', -80, 0, 1600, 900])
  s.send(4, 105)
  s.paint(8.7)
  await settle()
  assert.equal(s.paint(9.15, 390, 900), false)
  assert.ok(Math.abs(Number(s.canvas.style.opacity) - .5) < 1e-6)
  assert.deepEqual(s.draws.at(-1), ['4:105', -605, 0, 1600, 900])
  assert.equal(s.paint(9.4), false)
  assert.equal(Number(s.canvas.style.opacity), 0)
  s.render.dispose()
})

test('a failed clip does not strand the worker pool, reorder output or leak handles', async () => {
  const s = stage()
  s.paint(0)
  const emitted = [], fetched = []
  let active = 0, peak = 0, closedFrames = 0, closedBitmaps = 0, workers = 0
  let encoders = 0, maxQueued = 0, queued = 0
  class Canvas {
    getContext() { return { drawImage() {} } }
    async convertToBlob({ type, quality }) {
      await settle()
      return { type, quality }
    }
  }
  class Worker {
    constructor(url) {
      workers++
      encoders++
      this.scope = {
        OffscreenCanvas: Canvas, postMessage: data => this.onmessage({ data })
      }
      this.scope.self = this.scope
      this.ready = fetch(url).then(response => response.text())
        .then(code => runInNewContext(code, this.scope))
    }
    async postMessage(data) {
      await this.ready
      this.scope.onmessage({ data })
    }
    terminate() { workers-- }
  }
  class Decoder {
    decodeQueueSize = 0
    constructor({ output }) { this.output = output }
    configure({ description }) { assert.equal(description.byteLength, 3) }
    decode() {
      this.decodeQueueSize++
      maxQueued = Math.max(maxQueued, ++queued)
      peak = Math.max(peak, ++active)
      setImmediate(() => {
        this.output({ close() { closedFrames++ } })
        queued--
        this.decodeQueueSize--
        this.ondequeue()
      })
    }
    async flush() { await settle() }
    close() {}
  }
  const sample = { cts: 0, timescale: 25, is_sync: true, data: new Uint8Array(1) }
  const file = () => ({
    appendBuffer() { this.onReady({ videoTracks: [{ id: 1, video: { width: 1920, height: 1080 } }] }) },
    getTrackById: () => ({ mdia: { minf: { stbl: { stsd: { entries: [{ avcC: { write() {} } }] } } } } }),
    setExtractionOptions() {},
    start() { this.onSamples(1, null, Array(20).fill(sample)) },
    flush() {}
  })
  const scope = {
    Worker, Blob, URL, AbortSignal, VideoDecoder: Decoder, EncodedVideoChunk: class {},
    MP4Box: { createFile: file }, DataStream: class { buffer = new ArrayBuffer(11) },
    async fetch(url) {
      fetched.push([url, active])
      return { ok: url !== urls[2], arrayBuffer: () => new ArrayBuffer(0) }
    },
    createImageBitmap: async () => ({ close() { closedBitmaps++ } }),
    postMessage(packet) { if (packet.blob) active--; emitted.push(packet) }
  }
  scope.self = scope
  const controller = await fetch(s.workers[0].url).then(r => r.text())
  runInNewContext(controller, scope)
  await scope.onmessage({ data: { urls, width: 1280 } })
  assert.equal(workers, 0)
  assert.equal(encoders, 3)
  assert.equal(peak, 16)
  assert.equal(maxQueued, 6)
  assert.equal(closedFrames, 80)
  assert.equal(closedBitmaps, 80)
  assert.deepEqual(fetched, urls.map(url => [url, 0]))
  assert.equal(emitted.filter(packet => packet.failed)[0].clip, 2)
  assert.equal(emitted.at(-1).done, true)
  assert.equal(emitted.at(-1).failed, false)
  for (const clip of [0, 1, 3, 4]) {
    const frames = emitted.filter(packet => packet.clip === clip)
    assert.deepEqual(frames.map(packet => packet.index).sort((a,b) => a-b), Array.from({ length: 20 }, (_,i) => i))
    assert.ok(frames.every(({ blob }) => blob.type === 'image/jpeg' && blob.quality === .88))
  }
  s.render.dispose()
})
