const voices = new Set(["af_heart", "af_bella", "am_michael", "bf_emma", "bm_george"])
const sentences = new Intl.Segmenter("en", {granularity: "sentence"})
let worker
let current
let synthesizing = false

function notify(job, type, data) {
  const {tabId, documentId, token} = job
  chrome.runtime.sendMessage({
    route: "reader", tabId, documentId, event: {type, token, ...data}
  }).then(reply => {
    if (reply?.error && current === job) finish()
  }).catch(() => {
    if (current === job) finish()
  })
}

function release(job) {
  clearInterval(job.timer)
  if (job.audio) {
    job.audio.pause()
    URL.revokeObjectURL(job.audio.src)
    job.audio = null
  }
}

function finish(type, error) {
  if (!current) return
  const job = current
  current = null
  release(job)
  if (type) notify(job, type, {error})
}

function fail(error) {
  worker?.terminate()
  worker = null
  synthesizing = false
  finish("error", error)
}

// A WAV blob lets Chromium stretch speech without changing its pitch.
function wav(samples) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const header = new DataView(buffer)
  header.setUint32(0, 0x52494646) // RIFF
  header.setUint32(4, buffer.byteLength - 8, true)
  header.setUint32(8, 0x57415645) // WAVE
  header.setUint32(12, 0x666d7420)
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, 24000, true)
  header.setUint32(28, 48000, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  header.setUint32(36, 0x64617461)
  header.setUint32(40, samples.length * 2, true)
  const pcm = new Int16Array(buffer, 44)
  for (let i = 0; i < samples.length; i++) {
    pcm[i] = Math.max(-1, Math.min(1, samples[i])) * 32767
  }
  return new Blob([buffer], {type: "audio/wav"})
}

function listen(job) {
  const audio = job.audio
  audio.play().catch(error => {
    if (current === job && job.audio === audio && !job.paused) finish("error", error.message)
  })
}

function startClip(job, {samples, times}) {
  const audio = job.audio = new Audio(URL.createObjectURL(wav(samples)))
  audio.playbackRate = job.speed / job.modelSpeed
  audio.onended = () => {
    if (job !== current) return
    release(job)
    pump(job)
  }
  audio.onerror = () => {
    if (job === current) finish("error", "Could not play local audio")
  }
  let index = -1
  job.timer = setInterval(() => {
    if (audio.paused) return
    const previous = index
    while (index + 1 < times.length && times[index + 1].seconds <= audio.currentTime) index++
    if (index > previous) notify(job, "progress", {offset: times[index].offset})
  }, 40)
  if (!job.paused) listen(job)
}

function divide(job, limit) {
  const chunk = job.text.slice(job.offset, job.offset + limit)
  if (chunk.length < limit || job.offset + limit === job.text.length) return chunk
  let end = 0
  for (const sentence of sentences.segment(chunk)) {
    if (sentence.index) end = sentence.index
  }
  if (!end) end = chunk.lastIndexOf(" ")
  return end > 0 ? chunk.slice(0, end) : chunk
}

// Keep one upcoming clip for long posts. Never request another post here.
function pump(job, limit = 200) {
  if (!job.audio && job.ready) {
    startClip(job, job.ready)
    job.ready = null
  }
  if (synthesizing || job.ready) return
  if (job.offset >= job.text.length) {
    if (!job.audio) finish("ended")
    return
  }
  const text = divide(job, limit)
  synthesizing = true
  job.pending = text.length
  worker.postMessage({
    token: job.token, text, voice: job.voice, speed: job.modelSpeed, offset: job.offset
  })
}

function receive({data}) {
  synthesizing = false
  const job = current
  if (!job) return
  // Rapid skips supersede earlier requests. Only synthesize the latest one.
  if (data.token !== job.token) return pump(job)
  if (data.error) return fail(data.error)
  const length = job.pending
  job.pending = 0
  if (data.split && length > 1) return pump(job, Math.floor(length / 2))
  job.offset += length
  if (data.samples) job.ready = data
  pump(job)
}

function dispatch({tabId, documentId, command}) {
  const {type, token, text, voice, speed, offset} = command
  if (type === "play") {
    if (!voices.has(voice) || typeof text !== "string" || !token) return {error: "Invalid narration"}
    finish("interrupted")
    if (!worker) {
      worker = new Worker("engine.mjs", {type: "module"})
      worker.onmessage = receive
      worker.onerror = event => fail(event.message || "Speech worker failed")
    }
    const rate = Number.isFinite(speed) ? Math.min(2, Math.max(0.5, speed)) : 1
    current = {
      tabId, documentId, token, text, voice, speed: rate,
      modelSpeed: Math.max(0.75, Math.min(1.35, rate)),
      offset: Number.isInteger(offset) ? Math.max(0, offset) : 0
    }
    pump(current)
  } else {
    if (!current || current.token !== token || current.documentId !== documentId) return {error: "expired"}
    if (type === "stop") finish()
    if (type === "pause") {
      current.paused = true
      current.audio?.pause()
    }
    if (type === "resume") {
      current.paused = false
      if (current.audio) listen(current)
    }
  }
  return {ok: true}
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.route === "studio") reply(dispatch(message))
})
