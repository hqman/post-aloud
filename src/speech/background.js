// The offscreen document owns playback even while this service worker sleeps.
const studio = chrome.runtime.getURL("src/speech/studio.html")
let opening

async function connect() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"], documentUrls: [studio]
  })
  if (!contexts.length) {
    await chrome.offscreen.createDocument({
      url: studio,
      reasons: ["AUDIO_PLAYBACK", "WORKERS"],
      justification: "Read X posts aloud with a local speech model."
    })
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.url === studio && message.route === "reader") {
    const {tabId, documentId, event} = message
    chrome.tabs.sendMessage(tabId, event, {documentId})
      .then(() => reply({ok: true}), () => reply({error: "expired"}))
    return true
  }
  if (!sender.tab || !["play", "pause", "resume", "stop"].includes(message.type)) return
  opening ??= connect().finally(() => { opening = null })
  opening.then(() => chrome.runtime.sendMessage({
    route: "studio",
    tabId: sender.tab.id,
    documentId: sender.documentId,
    command: message
  })).then(reply, error => reply({error: error.message}))
  return true
})

chrome.action.onClicked.addListener(tab => {
  chrome.tabs.sendMessage(tab.id, {type: "togglePanel"}).catch(() => {})
})
