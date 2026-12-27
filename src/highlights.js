function createReadingMarks(beforeScroll) {
  const sentence = new Highlight();
  const word = new Highlight();
  word.priority = 1;
  const segmenter = new Intl.Segmenter("en", {granularity: "sentence"});
  let lastText, sentences, activeLine;

  function theme(name) {
    for (const prefix of ["post-aloud-", "post-aloud-night-"]) {
      CSS.highlights.delete(prefix + "sentence");
      CSS.highlights.delete(prefix + "word");
    }
    const prefix = name === "dark" ? "post-aloud-night-" : "post-aloud-";
    CSS.highlights.set(prefix + "sentence", sentence);
    CSS.highlights.set(prefix + "word", word);
  }

  function clear() {
    word.clear();
    sentence.clear();
    activeLine = null;
  }

  function draw(post, offset, follow, force = false) {
    if (!post?.el.isConnected) return clear();
    const {text, range} = post;
    if (lastText !== text) {
      sentences = segmenter.segment(text);
      lastText = text;
    }
    const line = sentences.containing(offset);
    const length = text.slice(offset).match(/^[\p{L}\p{M}\p{N}'’-]+/u)?.[0].length || 1;
    const current = range(offset, offset + length);
    if (!line || !current) return clear();
    if (line.index !== activeLine || !sentence.size || force) {
      sentence.clear();
      const fragment = range(line.index, line.index + line.segment.trimEnd().length);
      if (fragment) sentence.add(fragment);
      activeLine = line.index;
    }
    word.clear();
    word.add(current);
    if (!follow) return;
    const rect = current.getBoundingClientRect();
    if (!rect.height) return;
    // Leave room for the next lines and the floating controls.
    const player = document.querySelector("post-aloud-player")?.getBoundingClientRect();
    const aligned = player && rect.right > player.left && rect.left < player.right;
    const overlaps = aligned && rect.bottom > player.top - 16 && rect.top < player.bottom + 16;
    if (!force && !overlaps && rect.top > 88 && rect.bottom < innerHeight * 0.72) return;
    let anchor = innerHeight * 0.38;
    if (aligned && anchor + rect.height > player.top - 16 && anchor < player.bottom + 16) {
      anchor = player.top > 120 + rect.height ? player.top - rect.height - 24 : player.bottom + 24;
    }
    beforeScroll();
    window.scrollBy({top: rect.top - anchor, behavior: "instant"});
  }

  return {draw, clear, theme};
}

// Put one accessible action in each native post toolbar, including remounted cells.
function addListenAction(post, start) {
  const group = post.el.querySelector('[data-testid="reply"]')?.closest('[role="group"]') ||
    post.el.querySelector('[role="group"]');
  if (!group) return;
  let host = group.querySelector("post-aloud-action");
  if (!host) {
    host = document.createElement("post-aloud-action");
    const root = host.attachShadow({mode: "closed"});
    root.innerHTML = `
      <style>
        button { display:grid; place-items:center; border:0; background:transparent; padding:0;
          color:var(--muted); width:34px; height:34px; border-radius:50%; cursor:pointer;
          transition:background-color .15s, color .15s }
        button:hover, button:focus-visible { background:rgb(29 155 240 / 10%) }
        :host([data-active]) button, button:hover, button:focus-visible { color:#1d9bf0 }
        :host(:not([data-active])) .pause, :host([data-active]) .play { display:none }
      </style>
      <button type="button" aria-label="Listen to this post">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path class="play" d="M6.5 4.8a.8.8 0 0 1 1.2-.7l11.5 7.2a.8.8 0 0 1 0 1.4L7.7 19.9a.8.8 0 0 1-1.2-.7Z"/>
          <path class="pause" d="M8 5v14m8-14v14" stroke-width="3"/>
        </svg>
      </button>`;
    const button = root.querySelector("button");
    host.setPlaying = active => {
      host.toggleAttribute("data-active", active);
      button.title = active ? "Pause reading" : "Listen to this post";
      button.setAttribute("aria-label", button.title);
    };
    button.onclick = event => {
      event.stopPropagation();
      start(host.dataset.id);
    };
    group.append(host);
  }
  if (host.dataset.id !== post.id) host.dataset.id = post.id;
  return host;
}
