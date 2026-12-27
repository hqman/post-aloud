(() => {
  const settings = {voice: "af_heart", speed: 1, appearance: "auto", follow: true};
  const marks = createReadingMarks(() => timeline.followingScroll());
  let panel, timeline, route, token, spokenPost, expansion, items, buttons = [];
  let phase = "idle", index = 0, offset = 0, message = "";
  let theme, dim, browsing = false, hidden = false;

  function appearance() {
    const color = getComputedStyle(document.body).backgroundColor;
    const [r, g, b, alpha] = color.match(/[\d.]+/g).map(Number);
    const dark = alpha === 0 ? matchMedia("(prefers-color-scheme: dark)").matches : r + g + b < 380;
    theme = settings.appearance === "auto" ? (dark ? "dark" : "light") : settings.appearance;
    dim = settings.appearance === "auto" && dark && b > r + 10;
    marks.theme(theme);
    for (const button of buttons) {
      button.style.setProperty("--muted", dim ? "#8e99a4" : theme === "dark" ? "#71767b" : "#536471");
    }
  }

  function paragraphAt(at) {
    return items[index]?.paragraphs.findLastIndex(start => start <= at) ?? -1;
  }

  function headingNavigation() {
    const headings = items[index]?.headings ?? [];
    const heading = headings.findLastIndex(at => at <= offset);
    // The title and opening paragraphs precede the first numbered section.
    const prevHeading = heading <= 0 && offset > 0 ? 0 : headings[heading - 1];
    return {heading, headings: headings.length, prevHeading, nextHeading: headings[heading + 1]};
  }

  function render() {
    if (!panel) return;
    const post = items[index];
    const progress = phase === "ended" ? 1 : offset / (post?.text.length || 1);
    panel.update({
      ...settings, theme, dim, phase, items, index, progress, message,
      mode: timeline.mode, detail: !!XPosts.statusId(), browsing,
      ...headingNavigation(),
      onTitle: offset < post?.titleEnd,
      hasTitle: !!post?.titleEnd,
      paragraph: paragraphAt(offset),
      paragraphs: post?.paragraphs.length ?? 0
    });
    for (const button of buttons) {
      const active = button.dataset.id === post?.id && ["playing", "loading"].includes(phase);
      button.setPlaying(active);
    }
  }

  function draw(force = false) {
    const item = items[index];
    const post = timeline.get(item?.id);
    if (!token || post?.text !== item?.text) {
      marks.clear();
      if (force && item?.top != null) {
        timeline.followingScroll();
        window.scrollTo({top: item.top - innerHeight * 0.38, behavior: "instant"});
      }
      return;
    }
    marks.draw(post, offset, force || (settings.follow && !browsing && phase !== "paused"), force);
  }

  async function send(type, data = {}) {
    const key = token;
    try {
      const result = await chrome.runtime.sendMessage({type, token: key, ...data});
      if (token !== key || type === "stop") return;
      if (type === "resume" && result?.error === "expired") return play(index, offset);
      if (result?.error) throw Error(result.error);
    } catch {
      if (token !== key || type === "stop") return;
      token = null;
      marks.clear();
      phase = "error";
      message = "Voice unavailable. Press play to retry.";
      render();
    }
  }

  function clearExpansion() {
    clearTimeout(expansion?.timer);
    expansion = null;
  }

  function stop() {
    clearExpansion();
    if (token) send("stop");
    token = null;
    marks.clear();
    phase = "idle";
    message = "";
    index = offset = 0;
    spokenPost = null;
    browsing = false;
  }

  function startSpeech(jump = expansion?.jump) {
    clearExpansion();
    message = "";
    if (phase === "paused") return render();
    const {text} = items[index];
    if (!/[A-Za-z0-9]/.test(text)) {
      if (token) send("stop");
      token = null;
      if (items[index + 1]) return play(index + 1);
      phase = "error";
      message = "No readable text in this post.";
      return render();
    }
    offset = Math.max(0, Math.min(offset, text.length - 1));
    const changedPost = spokenPost?.id !== items[index].id;
    if (changedPost || jump) browsing = false;
    spokenPost = items[index];
    token = crypto.randomUUID();
    marks.clear();
    draw((changedPost || jump) && settings.follow);
    render();
    send("play", {text, voice: settings.voice, speed: settings.speed, offset});
  }

  function play(i, at = 0, jump = false) {
    const post = items[i];
    if (!post) return;
    index = i;
    offset = Math.max(0, at);
    phase = "loading";
    if (expansion?.id === post.id) {
      expansion.jump ||= jump;
      return render();
    }
    clearExpansion();
    const mounted = timeline.get(post.id);
    if (!mounted?.expandButton) return startSpeech(jump);

    if (token) send("stop");
    token = null;
    message = "Expanding post…";
    marks.clear();
    const pending = {id: post.id, text: mounted.text, jump};
    expansion = pending;
    pending.timer = setTimeout(() => {
      refresh();
      if (expansion === pending) startSpeech();
    }, 1800);
    mounted.expandButton.click();
    render();
  }

  function begin(id) {
    refresh(true);
    if (!panel) return;
    const first = items.findIndex(item => {
      if (id) return item.id === id;
      if (XPosts.statusId()) return true;
      const post = timeline.get(item.id);
      const rect = post.range()?.getBoundingClientRect() ?? post.expandButton?.getBoundingClientRect();
      return rect?.bottom > 60 && rect.top < innerHeight - 60;
    });
    if (first < 0) {
      stop();
      message = "Scroll to a readable post and press play.";
      phase = "error";
      render();
      return;
    }
    browsing = false;
    play(first);
    // Expand queued inline previews while the first post is being read.
    for (const item of items.slice(first + 1)) {
      const button = timeline.get(item.id)?.expandButton;
      if (button?.isConnected) button.click();
    }
  }

  function act(action, value) {
    switch (action) {
      case "toggle":
        if (phase === "playing" || phase === "loading") {
          phase = "paused";
          if (token) send("pause");
        } else if (phase === "paused" && expansion) {
          phase = "loading";
        } else if (phase === "paused" && token) {
          phase = "playing";
          send("resume");
        } else if (phase === "idle" || !items.length || (message && !items[index])) {
          return begin();
        } else if (phase === "ended") {
          return play(items[index + 1] ? index + 1 : 0);
        } else return play(index, offset);
        break;
      case "stop":
        stop();
        timeline.mode = "all";
        return refresh(true);
      case "prev": case "next": {
        const delta = action === "prev" ? -1 : 1;
        const breaks = items[index]?.paragraphs ?? [];
        const target = paragraphAt(offset) + delta;
        if (breaks[target] != null) return play(index, breaks[target], true);
        if (target === -1 && items[index]?.titleEnd) return play(index, 0, true);
        return play(index + delta);
      }
      case "select":
        browsing = false;
        return play(value);
      case "prevHeading": case "nextHeading": {
        const target = headingNavigation()[action];
        if (target != null) return play(index, target, true);
        return;
      }
      case "seek": {
        const text = items[index]?.text;
        if (!text) return;
        const at = Math.floor(value * (text.length - 1));
        return play(index, text.slice(0, at).search(/\S*$/), true);
      }
      case "mode": {
        const id = items[index]?.id;
        timeline.mode = value;
        items = timeline.items;
        index = items.findIndex(item => item.id === id);
        if (index < 0) {
          index = offset = 0;
          if (items.length && (phase === "playing" || phase === "loading")) return play(0);
          clearExpansion();
          if (token) send("stop");
          token = null;
          phase = "paused";
          marks.clear();
        }
        break;
      }
      case "return":
        browsing = false;
        draw(true);
        break;
      case "appearance": case "voice": case "speed": case "follow":
        settings[action] = value;
        chrome.storage.local.set({[action]: value});
        if (action === "appearance") appearance();
        if (action === "follow") { browsing = false; draw(); }
        if (["voice", "speed"].includes(action) && token) {
          if (phase !== "paused") return play(index, offset);
          send("stop");
          token = null;
        }
        break;
    }
    render();
  }

  function reloadNotice(done) {
    const notice = document.createElement("post-aloud-notice");
    notice.setAttribute("role", "status");
    notice.style.cssText = `position:fixed; top:20px; left:50%; transform:translateX(-50%);
      z-index:2147483647; pointer-events:none; white-space:nowrap; border-radius:24px;
      background:#16212c; color:#f7f9f9; border:1px solid #297cb1; box-shadow:0 6px 24px #0003;
      padding:10px 16px; font:600 13px/18px system-ui; font-variant-numeric:tabular-nums`;
    const status = document.createElement("span");
    status.style.color = "#69c6ff";
    status.textContent = done ? "✓  Reloaded" : "Reloading…";
    notice.append("Post Aloud  ·  ", status);
    if (done) notice.append("  ·  " + new Date().toTimeString().slice(0, 8));
    document.body.append(notice);
    setTimeout(() => notice.remove(), 3000);
  }

  chrome.runtime.onMessage.addListener((event, sender, reply) => {
    if (event.type === "reloading") {
      reloadNotice(false);
      // Give Chrome time to paint the notice before the extension unloads.
      setTimeout(() => reply(true), 200);
      return true;
    }
    if (event.type === "togglePanel") {
      hidden = !hidden;
      refresh();
      return;
    }
    if (!token || event.token !== token) return;
    if (event.type === "progress") {
      if (phase === "paused") return;
      phase = "playing";
      if (browsing && paragraphAt(event.offset) !== paragraphAt(offset)) browsing = false;
      offset = event.offset;
      draw();
    } else if (event.type === "ended") {
      const paused = phase === "paused";
      token = null;
      refresh();
      if (phase === "idle") return;
      // The full text can arrive after speech has already started on a preview.
      const text = items[index].text;
      if (text.length > spokenPost.text.length) {
        let at = 0;
        while (at < spokenPost.text.length && text[at] === spokenPost.text[at]) at++;
        // A preview can end in the middle of a word.
        if (/\w/.test(text[at])) at = text.slice(0, at).search(/\S*$/);
        offset = at;
        if (!paused) return play(index, offset);
        marks.clear();
        return render();
      }
      if (paused && items[index + 1]) {
        index++;
        offset = 0;
        marks.clear();
        return render();
      }
      if (items[index + 1]) return play(index + 1);
      phase = "ended";
      marks.clear();
    } else if (event.type === "interrupted") {
      token = null;
      phase = "paused";
      marks.clear();
    } else if (event.type === "error") {
      token = null;
      marks.clear();
      phase = "error";
      message = "Could not read this post. Try another voice.";
    }
    render();
  });

  function listen(id) {
    if (!panel) { hidden = false; refresh(); }
    if (items[index]?.id === id && (token || expansion)) return act("toggle");
    if (XPosts.statusId() && id !== XPosts.statusId()) timeline.mode = "all";
    begin(id);
  }

  function refresh(reset = false) {
    const path = location.pathname;
    const detail = XPosts.statusId();
    const supported = detail || /^\/(home|i\/lists\/\d+)\/?$/.test(path);
    const tab = document.querySelector('[data-testid="primaryColumn"] [role="tab"][aria-selected="true"]');
    const key = path + (detail ? "" : "|" + (tab?.textContent || ""));
    if (route !== key || (hidden && panel)) {
      stop();
      panel?.destroy();
      panel = null;
      for (const button of buttons) button.remove();
      buttons = [];
      timeline = createTimeline(detail);
      route = key;
    }
    if (hidden || !supported) return;
    const posts = XPosts.scan();
    timeline.refresh(posts, reset || phase === "idle");
    items = timeline.items;
    if (!panel && !items.length) return;
    panel ??= createPanel(act);
    buttons = posts.map(post => addListenAction(post, listen)).filter(Boolean);
    appearance();
    const expanded = expansion && timeline.get(expansion.id);
    if (expanded && expanded.text.length > expansion.text.length) return startSpeech();
    render();
    if (token) draw();
  }

  function browse() {
    timeline?.userScroll();
    if (!token || browsing || !settings.follow) return;
    browsing = true;
    render();
  }
  for (const type of ["wheel", "touchmove"]) {
    window.addEventListener(type, event => {
      if (!event.target.closest?.("post-aloud-player")) browse();
    }, {passive: true});
  }
  window.addEventListener("keydown", event => {
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(event.key) &&
        !event.target.closest("input,textarea,[contenteditable=true],post-aloud-player")) browse();
  });
  document.addEventListener("click", event => {
    if (!token || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        !getSelection().isCollapsed || event.target.closest("a,button,[role=button],[role=link],post-aloud-action")) return;
    const point = document.caretRangeFromPoint(event.clientX, event.clientY);
    if (!point) return;
    const i = items.findIndex(item => timeline.get(item.id)?.el.contains(event.target));
    if (i < 0) return;
    const post = timeline.get(items[i].id);
    const at = post.offset(point.startContainer, point.startOffset);
    if (at < 0 || !post.range(at, at + 1)?.getClientRects().length) return;
    event.preventDefault();
    event.stopPropagation();
    play(i, post.text.slice(0, at).search(/\S*$/), true);
  }, true);

  let timer;
  function schedule() {
    timer ??= setTimeout(() => { timer = null; refresh(); }, 150);
  }
  chrome.storage.local.get(settings).then(async saved => {
    Object.assign(settings, saved);
    refresh();
    const changes = new MutationObserver(records => {
      if (records.some(record => record.target.closest?.("main") || record.target.parentElement?.closest("main") ||
          [...record.addedNodes, ...record.removedNodes].some(node =>
            node.nodeType === 1 && (node.matches("main") || node.querySelector("main"))))) schedule();
    });
    changes.observe(document.body, {subtree: true, childList: true, characterData: true});
    const colors = new MutationObserver(schedule);
    for (const el of [document.body, document.documentElement])
      colors.observe(el, {attributes: true, attributeFilter: ["style", "class"]});
    window.navigation?.addEventListener("currententrychange", schedule);
    window.addEventListener("pageshow", schedule);
    window.addEventListener("pagehide", stop);
    if (chrome.runtime.getManifest?.().commands?.["reload-source"]) {
      const reloaded = await chrome.runtime.sendMessage({type: "sourceReady"}).catch(() => false);
      if (reloaded === true) reloadNotice(true);
    }
  });
})();
