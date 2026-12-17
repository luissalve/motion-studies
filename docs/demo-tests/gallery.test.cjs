const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const {frame, destination} = require('../sequence.js')

test('every chapter can be reached in both directions', () => {
  for (const index of [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0]) {
    const view = frame(index * 624, 624, 8, false)
    assert.equal(view.index, index)
    assert.equal(view.reveal, 0)
    assert.ok(view.next >= 0 && view.next < 8)
  }
})

test('fractional mobile chapter offsets do not leave a visible wipe line at rest', () => {
  for (const step of [548.59375, 415.875]) {
    for (let index = 0; index < 8; index++) {
      const view = frame(Math.round(index * step), step, 8, false)
      assert.equal(view.base, index)
      assert.equal(view.reveal, 0)
    }
  }
})

test('a reveal is reversible, with a single cover under reduced motion', () => {
  const partial = frame(225, 100, 8, false)
  assert.deepEqual(partial, {index: 2, base: 2, next: 3, reveal: 0.25})
  assert.deepEqual(frame(275, 100, 8, false), {...partial, index: 3, reveal: 0.75})
  assert.deepEqual(frame(275, 100, 8, true), {index: 3, base: 3, next: 4, reveal: 0})
})

test('mobile overscroll, resize and empty ranges never exceed the boundaries', () => {
  assert.equal(frame(-200, 100, 8, false).index, 0)
  assert.equal(frame(990, 100, 8, false).index, 7)
  assert.equal(frame(100, 0, 8, false).index, 0)
  assert.equal(frame(0, 100, 1, false).next, 0)
  assert.equal(frame(100, 100, 8, false).index, frame(200, 200, 8, false).index)
})

test('navigation respects limits and leaves unrelated keys alone', () => {
  for (const key of ['ArrowLeft', 'ArrowUp', 'PageUp']) {
    assert.equal(destination(key, 3, 8), 2)
    assert.equal(destination(key, 0, 8), 0)
  }
  for (const key of ['ArrowRight', 'ArrowDown', 'PageDown']) {
    assert.equal(destination(key, 3, 8), 4)
    assert.equal(destination(key, 7, 8), 7)
  }
  assert.equal(destination('Home', 3, 8), 0)
  assert.equal(destination('End', 2, 8), 7)
  assert.equal(destination('Tab', 5, 8), null)
})

test('the six demos and four motion studies have their own links and art', () => {
  const source = readFileSync(resolve(__dirname,'..','index.html'), 'utf8')
  for (const project of ['multi-agent-mcp','ai-engineering-cookbook','voice-handoff-lab',
      'quote-revision-lab','cargo-receiving-lab','invoice-match-lab']) {
    assert.ok(source.includes('href="https://luissalve.github.io/'+project+'/"'))
    assert.ok(source.includes('href="https://github.com/luissalve/'+project+'"'))
    assert.ok(source.includes('src="assets/'+project+'.webp"'))
  }
  assert.ok(source.includes('href="./halden-peaks/index.html"'))
  assert.ok(source.includes('src="assets/halden.webp"'))
  assert.ok(source.includes('href="./pelagic/index.html"'))
  assert.ok(source.includes('src="assets/pelagic.png"'))
  const projects = [...source.matchAll(/<article aria-label="([^"]+)"/g)].map(match => match[1])
  assert.equal(new Set(projects).size, 10)
  assert.deepEqual(projects.slice(0,4), ['Halden Peaks', 'Pelagic', 'Synthora', 'Ambrel Grid'])
  const controls = [...source.matchAll(/<button aria-label="([^"]+)" type="button"><span>(\d+)<\/span>/g)]
  assert.deepEqual(controls.map(match => match[1]), projects)
  assert.deepEqual(controls.map(match => Number(match[2])), projects.map((_, i) => i + 1))
  assert.ok(source.includes('id="current">01</span> / 10'))
  for (const slug of ['synthora', 'energy-fibres']) {
    assert.ok(source.includes('href="./' + slug + '/index.html"'))
    const preview = 'assets/' + slug + '.webp'
    assert.ok(source.includes('src="' + preview + '"'))
    const image = readFileSync(resolve(__dirname, '..', preview))
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    assert.ok(image.length < 300000)
    assert.ok(readFileSync(resolve(__dirname, '..', slug, 'index.html'), 'utf8').includes('href="../"'))
  }
})

test('shared gallery links use the published Motion Studies cover', () => {
  const docs = resolve(__dirname, '..')
  const html = readFileSync(resolve(docs, 'index.html'), 'utf8')
  const gallery = 'https://luissalve.github.io/motion-studies/'
  const cover = 'assets/motion-studies.png'
  for (const [property, value] of [['og:url', gallery], ['og:image', gallery + cover]]) {
    assert.ok(html.includes(`property="${property}" content="${value}"`), property)
  }
  assert.match(html, /property="og:title" content="Motion Studies/)
  assert.match(html, /property="og:image:alt" content="[^"]+"/)
  const png = readFileSync(resolve(docs, cover))
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  assert.ok(png.length < 5_000_000)
})
