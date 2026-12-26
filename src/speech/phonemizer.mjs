import {initialize, setVoice, getPhonemes} from "../../ai/espeak/src/espeak.mjs"
import vocabulary from "../../ai/vocab.mjs"

const ready = initialize(new URL("../../ai/espeak/dist", import.meta.url).href)
const words = new Intl.Segmenter("en", {granularity: "word"})

function pronounce(text) {
  const clauses = getPhonemes(text.replaceAll("’", "'").replace(/\bAI\b/g, "A I"))
  return clauses.map(({phonemes, terminator}) => phonemes + terminator)
    .join(" ").replaceAll("r", "ɹ").replaceAll("ʲ", "j").replaceAll("x", "k")
    .replaceAll("ɬ", "l").replace(/\s+/g, " ").trim()
}

export async function tokenize(text, voice) {
  await ready
  await setVoice(voice.startsWith("b") ? "en-gb-x-rp" : "en-us")
  const tokens = Array.from(words.segment(text)).filter(part => part.isWordLike)
  const sounds = pronounce(text).split(" ")
  const ids = [0]
  const marks = []

  // Use sentence stress when possible. Numbers, acronyms and handles can
  // expand into multiple spoken words. Keep those attached to one DOM offset.
  const expanded = tokens.length !== sounds.length
  for (const [i, word] of tokens.entries()) {
    const next = tokens[i + 1]?.index ?? text.length
    const suffix = text.slice(word.index + word.segment.length, next).match(/[.!?,;:…—]/)?.[0]
    const ipa = expanded ? pronounce(word.segment) + (suffix ?? "") : sounds[i]
    const phones = Array.from(ipa, ch => vocabulary[ch]).filter(Number.isInteger)
    if (!phones.length) continue
    if (marks.length) ids.push(vocabulary[" "])
    marks.push({index: ids.length, offset: word.index})
    ids.push(...phones)
  }
  ids.push(0)
  return {ids, marks}
}
