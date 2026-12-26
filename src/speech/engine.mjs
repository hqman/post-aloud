import {tokenize} from "./phonemizer.mjs"
import {env, InferenceSession, Tensor} from "../../ai/ort.wasm.min.mjs"

const assets = new URL("../../ai/", import.meta.url)
env.wasm.wasmPaths = assets.href
env.wasm.numThreads = self.crossOriginIsolated
  ? Math.min(4, Math.ceil(navigator.hardwareConcurrency / 4)) : 1
env.logLevel = "error"

const embeddings = new Map()
let session

async function getStyle(voice, length) {
  if (!embeddings.has(voice)) {
    const data = await fetch(new URL(voice + ".bin", assets))
    if (!data.ok) throw Error("Missing voice data")
    embeddings.set(voice, new Float32Array(await data.arrayBuffer()))
  }
  const vectors = embeddings.get(voice)
  const row = Math.min(length, vectors.length / 256 - 1)
  return new Tensor("float32", vectors.subarray(row * 256, (row + 1) * 256), [1, 256])
}

async function render({text, voice, speed, offset}) {
  const {ids, marks} = await tokenize(text, voice)
  if (ids.length > 510) return {split: true}
  if (!marks.length) return {skip: true}

  session ??= InferenceSession.create(new URL("reader.onnx", assets).href, {
    executionProviders: ["wasm"]
  })
  const style = await getStyle(voice, ids.length - 2)
  const model = await session
  const outputs = await model.run({
    style,
    speed: new Tensor("float32", Float32Array.of(speed), [1]),
    input_ids: new Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length])
  })
  const [samples, durations] = model.outputNames.map(name => outputs[name].data)

  // The extra ONNX output assigns a duration (in frames) to every input ID.
  let frame = 0
  let at = 0
  for (const word of marks) {
    while (at < word.index) frame += Number(durations[at++])
    word.frame = frame
  }
  while (at < durations.length) frame += Number(durations[at++])
  const times = marks.map(word => ({
    offset: word.offset + offset, seconds: word.frame * samples.length / (frame * 24000)
  }))
  return {samples, times}
}

self.onmessage = async ({data}) => {
  const {token} = data
  try {
    const clip = await render(data)
    self.postMessage({...clip, token}, clip.samples ? [clip.samples.buffer] : [])
  } catch (error) {
    self.postMessage({token, error: error.message})
  }
}
