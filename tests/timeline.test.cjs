const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {test} = require("node:test");
const {runInNewContext} = require("node:vm");

// Load the Chrome content script without changing its browser-facing API.
const source = readFileSync(require.resolve("../src/position.js"), "utf8");
const createTimeline = runInNewContext(source + "\ncreateTimeline", {scrollY: 0});

function post(id, author) {
  return {id, author, headings: [], text: id, el: {getBoundingClientRect: () => ({top: 0})}};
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

async function loadPlayer(posts) {
  const jobs = [], draws = [], events = {};
  let act, receive, state;
  const player = readFileSync(require.resolve("../src/player.js"), "utf8");
  const noop = () => {};
  const addEventListener = (type, handler) => events[type] = handler;
  runInNewContext(player, {
    createTimeline, crypto, clearTimeout, setTimeout, innerHeight: 800,
    XPosts: {statusId: () => "1", scan: () => posts},
    location: {pathname: "/sam/status/1"},
    document: {querySelector: noop, querySelectorAll: () => [], addEventListener},
    window: {addEventListener},
    MutationObserver: class { observe() {} },
    getComputedStyle: () => ({backgroundColor: "rgb(255, 255, 255)"}),
    createPanel: handler => { act = handler; return {update: view => state = view, destroy: noop}; },
    createReadingMarks: () => ({theme: noop, clear: noop, draw: (post, offset, follow, force) => draws.push([post.id, follow, force])}),
    addListenAction: noop,
    chrome: {
      storage: {local: {get: async () => ({}), set: noop}},
      runtime: {onMessage: {addListener: handler => receive = handler}, sendMessage: job => jobs.push(job)}
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  const report = (type, offset) => receive({type, offset, token: jobs.findLast(job => job.type === "play").token});
  const scroll = () => events.wheel({target: {closest: noop}});
  return {act, jobs, draws, scroll, report, view: () => state};
}

test("the title plays before paragraph one and stays reachable from it", async () => {
  const article = {...post("1"), longform: true, text: "Title\nIntro\nSection\nBody", titleEnd: 5, headings: [0, 12]};
  const {act, jobs, report, view} = await loadPlayer([article]);
  act("toggle");
  assert.equal(jobs.at(-1).offset, 0);
  assert.equal(jobs.at(-1).text, article.text);
  assert.equal(view().onTitle, true);
  assert.equal(view().paragraphs, 3);
  assert.equal(view().headings, 1);
  report("progress", 6);
  assert.equal(view().onTitle, false);
  assert.equal(view().paragraph, 0);
  act("prev");
  assert.equal(jobs.at(-1).offset, 0);
  act("next");
  assert.equal(jobs.at(-1).offset, 6);
  act("nextHeading");
  assert.equal(jobs.at(-1).offset, 12);
  assert.equal(view().prevHeading, 0);
  act("prevHeading");
  assert.equal(jobs.at(-1).offset, 0);
  assert.equal(view().onTitle, true);
  assert.equal(view().prevHeading, undefined);
});

test("the up arrow returns to an unheaded introduction from the first section", async () => {
  const article = {...post("1"), longform: true, text: "Intro\nMore\nOne\nBody", headings: [11]};
  const {act, jobs, report, view} = await loadPlayer([article]);
  act("toggle");
  report("progress", 6);
  assert.equal(view().prevHeading, 0);
  act("nextHeading");
  assert.equal(jobs.at(-1).offset, 11);
  act("prevHeading");
  assert.equal(jobs.at(-1).offset, 0);
  assert.equal(view().paragraph, 0);
});

test("article navigation follows paragraph and heading jumps in both directions", async () => {
  const article = {...post("1"), longform: true, text: "One\nBody\nTwo\nEnd", headings: [0, 9]};
  const {act, jobs, draws, scroll, view} = await loadPlayer([article]);
  act("toggle");
  scroll();
  act("nextHeading");
  assert.equal(jobs.at(-1).offset, 9);
  assert.equal(view().paragraph, 2);
  assert.equal(view().browsing, false);
  assert.deepEqual(draws.at(-1), ["1", true, true]);
  act("nextHeading");
  assert.equal(jobs.at(-1).offset, 9);
  act("prevHeading");
  assert.equal(jobs.at(-1).offset, 0);
  act("next");
  assert.equal(jobs.at(-1).offset, 4);
  act("prev");
  assert.equal(jobs.at(-1).offset, 0);
});

test("article following resumes at the next paragraph unless disabled", async () => {
  const article = {...post("1"), longform: true, text: "First\nSecond\nThird"};
  const {act, draws, scroll, report, view} = await loadPlayer([article]);
  act("toggle");
  scroll();
  report("progress", 2);
  assert.equal(view().browsing, true);
  report("progress", 6);
  assert.equal(view().browsing, false);
  assert.deepEqual(draws.at(-1), ["1", true, false]);
  act("follow", false);
  act("next");
  assert.deepEqual(draws.at(-1), ["1", false, false]);
});
