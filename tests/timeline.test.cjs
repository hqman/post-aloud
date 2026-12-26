const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {test} = require("node:test");
const {runInNewContext} = require("node:vm");

// Load the Chrome content script without changing its browser-facing API.
const source = readFileSync(require.resolve("../src/position.js"), "utf8");
const createTimeline = runInNewContext(source + "\ncreateTimeline", {scrollY: 0});

function post(id, author) {
  return {id, author, text: id, el: {getBoundingClientRect: () => ({top: 0})}};
}

function ids(queue) {
  return Array.from(queue.items, post => post.id);
}

test("a post starts at the linked status and includes loaded replies by default", () => {
  const queue = createTimeline("2");
  queue.refresh([post("1"), post("2", "sam"), post("3", "lee"), post("4", "sam")]);
  assert.deepEqual(ids(queue), ["2", "3", "4"]);

  queue.mode = "author";
  assert.deepEqual(ids(queue), ["2", "4"]);
  queue.mode = "main";
  assert.deepEqual(ids(queue), ["2"]);
  queue.mode = "all";
  assert.deepEqual(ids(queue), ["2", "3", "4"]);
});

test("recycled cells keep their queue position and new posts at the top stay out", () => {
  const queue = createTimeline();
  queue.refresh([post("1"), post("2")]);
  queue.refresh([post("new"), post("2"), post("3"), post("3")]);
  assert.deepEqual(ids(queue), ["1", "2", "3"]);
  assert.equal(queue.get("1"), undefined);
});

test("only manual scrolling extends the queue after playback scrolls the page", () => {
  const queue = createTimeline();
  queue.refresh([post("1"), post("2")]);
  queue.followingScroll();
  queue.refresh([post("2"), post("3")]);
  assert.deepEqual(ids(queue), ["1", "2"]);

  queue.userScroll();
  queue.refresh([post("2"), post("3"), post("4")]);
  assert.deepEqual(ids(queue), ["1", "2", "3", "4"]);
});

test("expanding a queued post replaces its preview in place", () => {
  const queue = createTimeline();
  queue.refresh([post("1"), post("2"), post("3")]);
  const preview = queue.items[1];
  const expanded = {...post("2"), text: "Full post\nNew paragraph", longform: true};
  queue.refresh([expanded]);
  queue.refresh([post("2")]);
  queue.refresh([post("3")]);

  assert.deepEqual(ids(queue), ["1", "2", "3"]);
  assert.notEqual(queue.items[1], preview);
  assert.equal(queue.items[1].text, expanded.text);
  assert.deepEqual(Array.from(queue.items[1].paragraphs), [0, 10]);
  assert.equal(queue.items[1].top, preview.top);
});
