const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {test} = require("node:test");
const {runInNewContext} = require("node:vm");

const manifest = require("../manifest.json");
const background = readFileSync(require.resolve("../" + manifest.background.service_worker), "utf8");

function worker(storage, installType = "development") {
  const messages = new Set(), refreshed = [];
  let command, installed, reloads = 0;
  const chrome = {
    action: {onClicked: {addListener() {}}},
    commands: {onCommand: {addListener: fn => command = fn}},
    management: {getSelf: async () => ({installType})},
    runtime: {
      getURL: path => "chrome-extension://test/" + path,
      onMessage: {addListener: fn => messages.add(fn), removeListener: fn => messages.delete(fn)},
      onInstalled: {addListener: fn => installed = fn},
      reload: () => reloads++
    },
    storage: {local: {
      get: async key => ({[key]: storage[key]}),
      set: async data => Object.assign(storage, data),
      remove: async key => delete storage[key]
    }},
    tabs: {
      sendMessage: async (id, event) => id === 7 && event.type === "reloading",
      reload: async id => refreshed.push(id)
    }
  };
  runInNewContext(background, {chrome, setTimeout, clearTimeout});
  function ready(id) {
    let result;
    for (const listener of messages) listener({type: "sourceReady"}, {tab: {id}}, value => result = value);
    return result;
  }
  return {command, installed, ready, refreshed, reloads: () => reloads};
}

test("only the requesting tab gets a single confirmation after the new player starts", async () => {
  assert.equal(manifest.commands["reload-source"].suggested_key.mac, "Command+Shift+Y");
  const storage = {speed: 1.25};
  const before = worker(storage);
  const press = () => before.command("reload-source", {id: 7});
  await Promise.all([press(), press()]);
  assert.equal(before.reloads(), 1);

  const after = worker(storage);
  await after.installed({reason: "update"});
  assert.deepEqual(after.refreshed, [7]);
  assert.deepEqual(storage, {speed: 1.25});
  assert.equal(after.ready(8), undefined);
  assert.equal(after.ready(7), true);
  assert.equal(after.ready(7), undefined);
});

test("release installs, unrelated tabs and stale reloads leave the page alone", async () => {
  const storage = {};
  const released = worker(storage, "normal");
  await released.command("reload-source", {id: 7});
  assert.equal(released.reloads(), 0);
  const dev = worker(storage);
  await dev.command("reload-source", {id: 8});
  assert.equal(dev.reloads(), 0);
  storage.sourceReload = {tabId: 7, time: Date.now() - 60000};
  await dev.installed({reason: "update"});
  assert.deepEqual(storage, {});
  assert.deepEqual(dev.refreshed, []);
  assert.equal(dev.ready(7), undefined);
});
