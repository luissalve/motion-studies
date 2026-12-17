(() => {
  'use strict'

  // This function and the JPEG encoder run in separate classic workers.
  function decodeFlights() {
    function encodeJPEG() {
      let canvas, context
      let queue = Promise.resolve()
      async function encode({ bitmap, clip, index, count, width }) {
        try {
          if (!canvas) {
            canvas = new OffscreenCanvas(width, width * 9 / 16)
            context = canvas.getContext('2d', { alpha: false })
          }
          context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        } finally {
          bitmap.close()
        }
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: .88 })
        self.postMessage({ blob, clip, index, count })
      }
      self.onmessage = ({ data }) => {
        queue = queue.then(() => encode(data)).catch(() => self.postMessage({ failed: true }))
      }
    }

    function demux(bytes) {
      const file = MP4Box.createFile()
      let config
      const samples = []
      file.onError = () => { throw new Error('Invalid media container') }
      file.onReady = ({ videoTracks }) => {
        const track = videoTracks[0]
        const entry = file.getTrackById(track.id).mdia.minf.stbl.stsd.entries[0]
        const stream = new DataStream(undefined, 0, DataStream.BIG_ENDIAN)
        entry.avcC.write(stream)
        config = {
          codec: track.codec, description: stream.buffer.slice(8),
          codedWidth: track.video.width, codedHeight: track.video.height,
          optimizeForLatency: true
        }
        file.setExtractionOptions(track.id, null, { nbSamples: 100000 })
        file.start()
      }
      file.onSamples = (_, __, batch) => samples.push(...batch)
      bytes.fileStart = 0
      file.appendBuffer(bytes)
      file.flush()
      if (!config || !samples.length) throw new Error('Empty video track')
      return { config, samples }
    }

    const decoders = new Set()
    const waiting = new Set()
    let pending = 0, nextEncoder = 0, failure
    let encoders
    function wake() {
      for (const resolve of waiting) resolve()
      waiting.clear()
    }
    function fail() {
      failure = new Error('Frame conversion failed')
      wake()
    }
    function queued() {
      let size = 0
      for (const decoder of decoders) size += decoder.decodeQueueSize
      return size
    }
    function wait() {
      return new Promise(resolve => waiting.add(resolve))
    }

    function encoder(url) {
      const thread = new Worker(url)
      thread.onerror = event => { event.preventDefault(); fail() }
      thread.onmessage = ({ data }) => {
        if (data.failed) return fail()
        self.postMessage(data)
        pending--
        wake()
      }
      return thread
    }

    async function dispatch(frame, clip, index, count, width) {
      let bitmap
      try {
        bitmap = await createImageBitmap(frame)
        const target = encoders[nextEncoder++ % encoders.length]
        target.postMessage({ bitmap, clip, index, count, width }, [bitmap])
      } catch {
        bitmap?.close()
        fail()
      } finally {
        frame.close()
      }
    }

    async function load(url, clip, width) {
      let media
      try {
        const response = await fetch(url, { mode: 'cors', signal: AbortSignal.timeout(45000) })
        if (!response.ok) throw new Error('Clip unavailable')
        media = demux(await response.arrayBuffer())
      } catch {
        self.postMessage({ clip, failed: true })
        return
      }
      const { config, samples } = media
      let index = 0
      const decoder = new VideoDecoder({
        output: frame => dispatch(frame, clip, index++, samples.length, width),
        error: fail
      })
      decoders.add(decoder)
      decoder.ondequeue = wake
      try {
        decoder.configure(config)
        for (const sample of samples) {
          while (!failure && (pending >= 16 || queued() >= 6)) await wait()
          if (failure) throw failure
          const timestamp = Math.round(sample.cts * 1e6 / sample.timescale)
          const type = sample.is_sync ? 'key' : 'delta'
          decoder.decode(new EncodedVideoChunk({ type, timestamp, data: sample.data }))
          pending++
        }
        await decoder.flush()
        if (index !== samples.length) fail()
      } finally {
        decoders.delete(decoder)
        if (decoder.state !== 'closed') decoder.close()
        wake()
      }
    }

    self.onmessage = async ({ data: { urls, width } }) => {
      const script = new Blob(['(', encodeJPEG.toString(), ')()'], { type: 'text/javascript' })
      const encoderURL = URL.createObjectURL(script)
      encoders = []
      try {
        if (typeof MP4Box === 'undefined') {
          importScripts('https://unpkg.com/mp4box@0.5.2/dist/mp4box.all.min.js')
        }
        for (let i = 0; i < 3; i++) encoders.push(encoder(encoderURL))
        for (let start = 0; start < urls.length; start += 2) {
          const pair = urls.slice(start, start + 2)
          await Promise.all(pair.map((url, i) => load(url, start + i, width)))
          while (!failure && pending) await wait()
          if (failure) break
        }
      } catch {
        fail()
      } finally {
        encoders.forEach(thread => thread.terminate())
        URL.revokeObjectURL(encoderURL)
        self.postMessage({ done: true, failed: Boolean(failure) })
      }
    }
  }

  const spans = [[1.2, 2.3], [2.45, 3.7], [4.3, 5.75], [6.45, 7.5], [8, 8.7]]

  function locate(time, clips) {
    let clip = spans.length - 1
    while (clip > 0 && time < spans[clip][0]) clip--
    const [start, end] = spans[clip]
    const fraction = Math.max(0, Math.min(1, (time - start) / (end - start)))
    return { clip, index: Math.round(fraction * (clips[clip].count - 1)) }
  }

  function targetTime(time) {
    const range = document.documentElement.scrollHeight - window.innerHeight
    return range > 0 ? window.scrollY / (range * .96) * 10 : time
  }

  function priorities(current, target, direction, clips, limit) {
    const { clip, index } = current
    const next = clip + direction
    const upcoming = target.clip !== clip && clips[next]
    const result = new Map()
    function add(c, frame) {
      const blob = clips[c].frames[frame]
      if (blob) result.set(c + ':' + frame, blob)
    }
    // Prefer the exact frame and close alternates over speculative reads.
    add(clip, index)
    if (!clips[clip].frames[index]) {
      for (let i = 1; i <= 5; i++) {
        add(clip, index + i * direction)
        add(clip, index - i * direction)
      }
    }
    const edge = direction > 0 ? clips[clip].count - 1 : 0
    const goal = target.clip === clip ? target.index : edge
    const reach = Math.min(Math.abs(goal - index) + 12, Math.abs(edge - index))
    const cap = limit - (upcoming ? 8 : 0)
    for (let i = 1; i <= reach && result.size < cap; i++) add(clip, index + i * direction)
    if (upcoming) {
      for (let i = 0; i < 8; i++) add(next, direction > 0 ? i : upcoming.count - 1 - i)
    }
    return result
  }

  function readNearest(cache, { clip, index }, direction) {
    for (let i = 0; i <= 5; i++) {
      for (const sign of [direction, -direction]) {
        const id = clip + ':' + (index + i * sign)
        const frame = cache.get(id)
        if (!frame) continue
        cache.delete(id)
        cache.set(id, frame)
        return frame
      }
    }
    return null
  }

  function draw(context, canvas, bitmap, width, height, previous) {
    const scale = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(width, height))
    const w = Math.max(1, Math.round(width * scale))
    const h = Math.max(1, Math.round(height * scale))
    const resized = canvas.width !== w || canvas.height !== h
    if (!resized && bitmap === previous) return
    if (resized) {
      canvas.width = w
      canvas.height = h
    }
    const fit = Math.max(w / bitmap.width, h / bitmap.height)
    const dw = fit * bitmap.width, dh = fit * bitmap.height
    context.drawImage(bitmap, (w - dw) / 2, (h - dh) / 2, dw, dh)
  }

  /** Returns a synchronous paint(time, width, height, reduceMotion) function. */
  window.createFlight = (canvas, urls, invalidate) => {
    const context = canvas.getContext('2d', { alpha: false })
    const clips = spans.map(() => ({ count: 106, avail: 0, frames: [] }))
    const cache = new Map(), pending = new Set()
    const capable = context && window.Worker && window.createImageBitmap &&
      window.VideoDecoder && window.OffscreenCanvas
    let worker, sourceURL, started = false, disposed = false, limit
    let previous, shownClip, lastTime = 0, direction = 1, requestedClip = -1

    function stopWorker() {
      worker?.terminate()
      worker = undefined
      if (sourceURL) URL.revokeObjectURL(sourceURL)
      sourceURL = undefined
    }

    function start(small) {
      started = true
      limit = small ? 40 : 70
      try {
        const library = document.getElementById('mp4box')?.textContent || ''
        const script = new Blob([library, '\n;(', decodeFlights.toString(), ')()'], { type: 'text/javascript' })
        sourceURL = URL.createObjectURL(script)
        worker = new Worker(sourceURL)
        worker.onerror = event => { event.preventDefault(); stopWorker() }
        worker.onmessage = ({ data }) => {
          if (data.done) return stopWorker()
          if (data.failed || disposed) return
          const { clip, index, blob, count } = data
          const record = clips[clip]
          record.count = count
          record.frames[index] = blob
          while (record.frames[record.avail]) record.avail++
          if (clip === requestedClip) invalidate()
        }
        worker.postMessage({ urls, width: small ? 1280 : 1600 })
      } catch {
        stopWorker()
      }
    }

    async function materialize(id, blob) {
      pending.add(id)
      try {
        const frame = await createImageBitmap(blob)
        if (disposed) return frame.close()
        cache.set(id, frame)
        if (cache.size > limit) {
          const oldest = cache.keys().next().value
          cache.get(oldest).close()
          cache.delete(oldest)
        }
      } catch {
        const [clip, index] = id.split(':').map(Number)
        delete clips[clip].frames[index]
      } finally {
        pending.delete(id)
        if (!disposed && requestedClip >= 0) invalidate()
      }
    }

    function paint(time, width, height, reduceMotion = false) {
      if (!started && !disposed && capable && !reduceMotion) start(Math.min(width, height) < 820)
      if (disposed || !capable || reduceMotion || time < 1.2 || time >= 9.3) {
        requestedClip = -1
        canvas.style.opacity = '0'
        return false
      }
      const current = locate(time, clips)
      const target = targetTime(time)
      direction = Math.sign(target - time) || Math.sign(time - lastTime) || direction
      lastTime = time
      requestedClip = current.clip
      const wanted = priorities(current, locate(target, clips), direction, clips, limit - 6)
      for (const [id, blob] of wanted) {
        if (pending.size >= 6) break
        if (!cache.has(id) && !pending.has(id)) materialize(id, blob)
      }
      const frame = readNearest(cache, current, direction)
      if (frame) {
        draw(context, canvas, frame, width, height, previous)
        previous = frame
        shownClip = current.clip
      }
      // Hold the last good canvas only within its own flight. On a cache
      // miss after a chapter jump, the matching still is closer than old video.
      const opacity = current.clip !== shownClip ? 0 : time <= 9 ? 1 : (9.3 - time) / .3
      canvas.style.opacity = String(opacity)
      return opacity === 1
    }

    function onHide(event) {
      if (!event.persisted) paint.dispose()
    }
    paint.dispose = () => {
      disposed = true
      stopWorker()
      window.removeEventListener('pagehide', onHide)
      cache.forEach(bitmap => bitmap.close())
      cache.clear()
      clips.forEach(clip => { clip.frames.length = 0 })
      previous = undefined
      canvas.style.opacity = '0'
    }
    window.addEventListener('pagehide', onHide)
    return paint
  }
})()
