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

let reloading = false
chrome.commands?.onCommand.addListener(async (command, tab) => {
  if (command !== "reload-source" || tab?.id == null || reloading) return
  reloading = true
  try {
    if ((await chrome.management.getSelf()).installType !== "development") return
    // Only an X tab running our content script can acknowledge the shortcut.
    const ready = await chrome.tabs.sendMessage(tab.id, {type: "reloading"}).catch(() => false)
    if (ready !== true) return
    // Session storage is cleared when the extension reloads.
    await chrome.storage.local.set({sourceReload: {tabId: tab.id, time: Date.now()}})
    chrome.runtime.reload()
  } finally {
    reloading = false
  }
})

chrome.runtime.onInstalled.addListener(async ({reason}) => {
  const {sourceReload} = await chrome.storage.local.get("sourceReload")
  if (!sourceReload) return
  await chrome.storage.local.remove("sourceReload")
  const {tabId, time} = sourceReload
  if (reason !== "update" || Date.now() - time > 15000) return
  if ((await chrome.management.getSelf()).installType !== "development") return

  // Wait for the new player, independent of slow images or videos on X.
  function ready(message, sender, reply) {
    if (message.type !== "sourceReady" || sender.tab?.id !== tabId) return
    unsubscribe()
    reply(true)
  }
  function unsubscribe() {
    clearTimeout(timeout)
    chrome.runtime.onMessage.removeListener(ready)
  }
  const timeout = setTimeout(unsubscribe, 30000)
  chrome.runtime.onMessage.addListener(ready)
  await chrome.tabs.reload(tabId).catch(unsubscribe)
})
