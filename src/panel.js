function createPanel(act) {
  const name = "Post Aloud";
  const host = document.createElement("post-aloud-player");
  const root = host.attachShadow({mode: "closed"});
  const get = id => root.getElementById(id);
  const icon = paths => `<svg aria-hidden="true" viewBox="0 0 24 24">${paths}</svg>`;
  const glyph = {
    listen: icon('<path d="M2 15v-4a10 10 0 0 1 20 0v4"/><g fill="currentColor" stroke="none"><rect x="1" y="11" width="4" height="9" rx="1.6"/><rect x="19" y="11" width="4" height="9" rx="1.6"/></g><path d="m8 8 8 12M16 8 8 20" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="butt"/>'),
    prev: icon('<path d="M5 5v14"/><path stroke="none" fill="currentColor" d="M18 5Q20 4 20 6v12q0 2-2 1L7 12z"/>'),
    play: icon('<path stroke="none" fill="currentColor" d="M6 5q0-2.5 2.3-1.3l12 7q2 1.3 0 2.6l-12 7Q6 21.5 6 19z"/>'),
    pause: icon('<path d="M8 6v12m8-12v12" stroke-width="4"/>'),
    queue: icon('<path d="M3 5h18M3 12h9M3 19h9"/><path fill="currentColor" stroke="none" d="M16 10v11l7-5.5z"/>'),
    settings: icon('<path d="M3 8h3m5 0h10M3 16h10m5 0h3"/><circle cx="8.5" cy="8" r="2.5"/><circle cx="15.5" cy="16" r="2.5"/>'),
    collapse: icon('<path d="m6 9 6 6 6-6"/>'),
    expand: icon('<path d="m6 15 6-6 6 6"/>'),
    stop: icon('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>'),
    return: icon('<path d="M5 12h14m-6-6 6 6-6 6"/>')
  };
  const button = (id, title, contents = glyph[id]) =>
    `<button type="button" id="${id}" title="${title}" aria-label="${title}">${contents}</button>`;
  const options = entries => entries.map(([value, name]) => `<option value="${value}">${name}</option>`).join("");
  // The template contains only extension-owned strings. Post data stays in text nodes.
  root.innerHTML = `
    <style>
      :host {
        all:initial; position:fixed; z-index:2147483646; right:32px; bottom:48px; width:max-content;
        direction:ltr; text-align:left; font:14px/1.4 "TwitterChirp",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
        --surface:#fff; --ink:#0f1419; --secondary:#536471; --line:#eff3f4;
        --wash:#eff3f4; --tint:#e8f5fe; --blue:#087bc4; color-scheme:light;
        --shadow:0 6px 28px #0f14191a,0 1px 4px #0f14190d;
      }
      #reader { color:var(--ink) }
      #reader.dark {
        color-scheme:dark; --surface:#000; --ink:#e7e9ea; --secondary:#71767b; --line:#2f3336;
        --wash:#181818; --tint:#031e30; --blue:#1d9bf0; --shadow:0 6px 28px #0007;
      }
      #reader.dim { --surface:#16212c; --line:#38444d; --secondary:#8e99a4; --wash:#1e2d3d; --tint:#163249 }
      * { box-sizing:border-box }
      [hidden] { display:none !important }
      button,select,input { font:inherit; color:inherit; cursor:pointer; margin:0; padding:0; border:0; background:none; accent-color:#1d9bf0 }
      button { display:inline-flex; align-items:center; justify-content:center; gap:6px; height:34px; min-width:32px; border-radius:20px; font-weight:600 }
      button:hover,select:hover { background:var(--wash) }
      button:disabled { opacity:.35; cursor:default; background:none }
      :focus-visible { outline:2px solid #1d9bf0; outline-offset:-2px }
      svg { width:19px; height:19px; fill:none; stroke:currentColor; stroke-linecap:round; stroke-linejoin:round; stroke-width:1.9 }
      #listen,#deck { background:var(--surface); border:1px solid var(--line); box-shadow:var(--shadow) }
      #listen { padding:0 14px; height:42px; gap:8px; border-radius:26px; white-space:nowrap }
      #listen-icon { position:relative; display:grid; place-items:center; color:var(--blue) }
      #listen-icon > svg + svg { position:absolute; top:-9px; width:15px; height:15px; opacity:0; transform:translateY(3px) }
      #listen:is(:hover,:focus-visible) { background:var(--tint) }
      #listen:is(:hover,:focus-visible) #listen-icon > svg:first-child { transform:translateY(4px) }
      #listen:is(:hover,:focus-visible) #listen-icon > svg + svg { opacity:1; transform:translateY(0) }
      #deck { width:min(334px,100vw - 24px); border-radius:20px; overflow:hidden }
      #grip,#listen,#controls,#context { touch-action:none; user-select:none }
      #grip,#controls,#context { cursor:grab }
      #deck-top { position:relative }
      #grip { display:grid; place-items:center; height:36px }
      #grip::before { content:""; width:34px; height:4px; border-radius:2px; background:var(--secondary); opacity:.55 }
      #grip:hover::before,#grip:active::before { background:var(--blue); opacity:1 }
      #grip:active,#listen:active,#controls:active,#context:active { cursor:grabbing }
      #collapse { position:absolute; top:2px; right:8px; height:32px }
      #controls,.row { display:flex; align-items:center; justify-content:space-between }
      #controls { padding:0 9px 2px; gap:2px }
      #next svg { transform:scaleX(-1) }
      #toggle { width:38px; height:38px; background:#1d9bf0; color:white }
      #toggle:hover { background:#087bc4 }
      #toggle:focus-visible { outline-color:white; outline-offset:-4px }
      #toggle.busy { box-shadow:inset 0 0 0 2px #8cd3ff }
      #speed { appearance:none; text-align:center; font-size:13px; font-weight:650; width:48px; height:32px; border-radius:10px }
      #queue { padding:0 8px; font-size:12px; font-variant-numeric:tabular-nums; gap:5px }
      #queue svg { width:17px }
      #controls [aria-expanded=true],#collapse:hover,#stop:hover { background:var(--wash); color:var(--blue) }
      #collapse,#stop { color:var(--secondary) }
      #seek { display:block; appearance:none; width:calc(100% - 38px); margin:0 auto 4px; height:14px;
        background:linear-gradient(to right,#1d9bf0 var(--at),var(--line) var(--at)) center / 100% 3px no-repeat }
      #seek::-webkit-slider-thumb { appearance:none; width:9px; height:9px; border-radius:50%; background:#1d9bf0 }
      #article-nav { display:flex; align-items:center; justify-content:space-between; gap:4px; padding:0 14px 6px;
        font-size:12px; font-weight:600; font-variant-numeric:tabular-nums; flex-wrap:wrap }
      #sections { display:flex; align-items:center; background:var(--tint); color:var(--blue); border-radius:18px }
      #sections button { height:32px }
      #sections button:hover:enabled { background:rgb(29 155 240 / 16%) }
      #sections svg { width:17px }
      #paragraph { padding-inline:4px }
      #context { display:flex; align-items:center; padding:0 12px 4px; gap:4px; flex-wrap:wrap }
      #context button { height:27px; font-size:12px; color:var(--blue); padding:0 7px }
      #context svg { width:15px }
      #status { font-size:13px; overflow-wrap:anywhere; color:var(--ink); padding:0 6px; flex:1 1 auto }
      section { padding:14px 16px; border-bottom:1px solid var(--line); max-height:min(46vh,340px,100vh - 170px); overflow:auto; overscroll-behavior:contain }
      #posts { display:flex; flex-direction:column }
      #list { overflow:auto; overscroll-behavior:contain }
      h2 { margin:0 0 10px; font-size:15px; letter-spacing:-.2px }
      .row { min-height:38px; gap:6px; font-size:13px; font-weight:500 }
      #voice { padding:6px 8px; background:var(--wash); border-radius:9px; max-width:66% }
      #follow { width:16px; height:16px; margin-right:4px }
      #mode,#appearance { display:flex; padding:3px; border-radius:12px; background:var(--wash); margin:6px 0 }
      [data-value] { flex:1; height:29px; border-radius:9px; color:var(--secondary); font-size:13px; font-weight:500 }
      [aria-pressed=true] { background:var(--surface); color:var(--ink); box-shadow:0 1px 4px #0002; font-weight:600 }
      #list button { display:block; width:100%; text-align:left; height:auto; border-radius:10px; font-size:13px; padding:9px 10px; font-weight:400 }
      #list strong { display:block; margin-bottom:2px; font-size:12px; color:var(--secondary) }
      #list span { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; overflow-wrap:anywhere }
      #list [aria-current=true] { background:var(--tint) }
      #list [aria-current=true] strong { color:var(--blue) }
      @media(max-width:700px) { :host { right:16px; bottom:calc(84px + env(safe-area-inset-bottom)) } }
      @media(max-width:350px) { #controls { padding-inline:3px } #queue svg { display:none } }
      @media(prefers-reduced-motion:no-preference) {
        button { transition:background .15s,transform .15s }
        button:active { transform:scale(.95) }
        #listen-icon > svg { transition:opacity .15s,transform .15s }
        section,#deck { animation:rise .16s ease-out }
        @keyframes rise { from { opacity:.4; transform:translateY(4px) } }
      }
    </style>
    <div lang="en" id="reader" role="region" aria-label="${name}">
      <button type="button" id="listen" aria-label="${name}, listen to posts" aria-controls="deck" aria-expanded="false">
        <span id="listen-icon">${glyph.listen}${glyph.expand}</span><span>${name}</span>
      </button>
      <div id="deck" hidden>
        <div id="deck-top">
          <div id="grip" title="Drag to move"></div>
          <button type="button" id="collapse" aria-label="Collapse player" aria-controls="deck">${glyph.collapse}</button>
        </div>
        <section id="options" hidden>
          <h2>${name} settings</h2>
          <label class="row">Voice<select id="voice">${options([
            ["af_heart","Heart · US"],["af_bella","Bella · US"],["am_michael","Michael · US"],
            ["bf_emma","Emma · UK"],["bm_george","George · UK"]
          ])}</select></label>
          <label class="row">Follow playback<input type="checkbox" id="follow"></label>
          <div role="group" aria-label="Theme" id="appearance">
            <button data-value="auto">Follow X</button><button data-value="light">Light</button><button data-value="dark">Dark</button>
          </div>
        </section>
        <section id="posts" hidden>
          <h2>Reading queue</h2>
          <div role="group" aria-label="Posts to read" id="mode">
            <button data-value="main">Post only</button><button data-value="author">Author only</button><button data-value="all">All</button>
          </div>
          <div id="list"></div>
        </section>
        <div id="context" hidden>
          <span role="status" id="status"></span>
          ${button("return","Return to current post",glyph.return + "Return to post")}
        </div>
        <div id="article-nav" hidden>
          <span id="paragraph"></span>
          <div id="sections" role="group" aria-label="Article headings">
            ${button("prevHeading","Previous heading",glyph.expand)}
            <span id="section-count"></span>
            ${button("nextHeading","Next heading",glyph.collapse)}
          </div>
        </div>
        <div id="controls">
          ${button("prev","Previous post")}
          ${button("toggle","Play",glyph.play)}
          ${button("next","Next post",glyph.prev)}
          <select id="speed" aria-label="Reading speed" title="Reading speed">${options([0.75,1,1.15,1.25,1.5,1.75,2].map(n => [n,n + "×"]))}</select>
          ${button("queue","Reading queue",glyph.queue + '<span id="count"></span>')}
          ${button("settings","Reading settings")}
          ${button("stop","Stop playback")}
        </div>
        <input id="seek" type="range" min="0" max="1000" aria-label="Post progress">
      </div>
    </div>`;
  document.body.append(host);

  // Save a horizontal fraction so the compact button stays near the same edge
  // as the player. Anchor vertically from below when the queue opens.
  const storage = globalThis.chrome?.storage?.local;
  let position, drag, moved = false;
  function place() {
    if (!position) return;
    const width = document.documentElement.clientWidth - host.offsetWidth;
    const height = document.documentElement.clientHeight - host.offsetHeight;
    host.style.right = 12 + Math.max(0, width - 24) * position.x + "px";
    host.style.bottom = Math.max(12, Math.min(position.bottom, height - 12)) + "px";
  }
  storage?.get("playerPosition").then(({playerPosition}) => {
    if (!position && !drag) {
      position = playerPosition;
      place();
    }
  });
  const sizes = new ResizeObserver(place);
  sizes.observe(host);
  window.addEventListener("resize", place);
  root.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    moved = false;
    const target = e.target.closest("#grip,#listen,#controls,#context");
    if (!target || (target !== get("listen") && e.target.closest("button,select,input"))) return;
    const rect = host.getBoundingClientRect();
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, right:rect.right, bottom:rect.bottom};
    target.setPointerCapture(e.pointerId);
  });
  root.addEventListener("pointermove", e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    const width = document.documentElement.clientWidth;
    const space = Math.max(1, width - host.offsetWidth - 24);
    position = {
      x:Math.max(0, Math.min(1, (width - drag.right - dx - 12) / space)),
      bottom:document.documentElement.clientHeight - drag.bottom - dy
    };
    place();
  });
  root.addEventListener("lostpointercapture", e => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    if (moved) storage?.set({playerPosition:position});
  });
  root.addEventListener("click", e => {
    if (moved && e.detail) e.stopPropagation();
  }, true);

  let state, open, displayed, selected, collapsed = false;
  function syncList() {
    const {items, index} = state;
    if (items !== displayed || items.length !== get("list").childElementCount) {
      const rows = items.map(({author, text}, i) => {
        const row = document.createElement("button");
        const byline = document.createElement("strong");
        const copy = document.createElement("span");
        byline.textContent = (i + 1) + (author ? " · @" + author : "");
        copy.textContent = text.slice(0, 180);
        copy.dir = "auto";
        row.append(byline, copy);
        row.onclick = () => { show(); act("select", i); };
        return row;
      });
      get("list").replaceChildren(...rows);
      displayed = items;
      selected = null;
    }
    const active = get("list").children[index];
    if (active !== selected) {
      selected?.removeAttribute("aria-current");
      active?.setAttribute("aria-current", "true");
      if (active) {
        const container = get("list");
        const top = active.getBoundingClientRect().top - container.getBoundingClientRect().top;
        if (top < 0 || top + active.offsetHeight > container.clientHeight)
          container.scrollTop += top - (container.clientHeight - active.offsetHeight) / 2;
      }
      selected = active;
    }
  }
  function show(name) {
    open = name;
    get("options").hidden = name !== "settings";
    get("posts").hidden = name !== "queue";
    for (const id of ["queue", "settings"]) get(id).setAttribute("aria-expanded", String(id === name));
    if (name === "queue") {
      selected = null;
      syncList();
    }
  }

  function syncVisibility() {
    const idle = state.phase === "idle";
    if (idle) collapsed = false;
    const expanded = !idle && !collapsed;
    const listen = get("listen");
    listen.hidden = expanded;
    listen.setAttribute("aria-expanded", String(expanded));
    get("deck").hidden = !expanded;
    listen.setAttribute("aria-label", name + (idle ? ", listen to posts" : ", expand player"));
  }

  function update(next) {
    state = next;
    const {phase, items, index, progress = 0, message} = state;
    get("reader").classList.toggle("dark", state.theme === "dark");
    get("reader").classList.toggle("dim", state.appearance === "auto" && state.dim === true);
    syncVisibility();
    if (phase === "idle") {
      if (open) show();
      return;
    }
    const playing = phase === "playing" || phase === "loading";
    const toggle = get("toggle");
    const label = playing ? "Pause" : phase === "ended" ? "Replay" : "Play";
    if (toggle.title !== label) {
      toggle.title = label;
      toggle.setAttribute("aria-label", label);
      toggle.innerHTML = playing ? glyph.pause : glyph.play;
    }
    toggle.classList.toggle("busy", phase === "loading");
    const toTitle = state.hasTitle && state.paragraph === 0;
    const previous = state.paragraph > 0 || toTitle;
    const nextParagraph = state.paragraph + 1 < state.paragraphs;
    for (const [id, label, paragraph] of [["prev", "Previous", previous], ["next", "Next", nextParagraph]]) {
      const control = get(id);
      control.title = id === "prev" && toTitle ? "Return to article title" : label + (paragraph ? " paragraph" : " post");
      control.setAttribute("aria-label", control.title);
      control.disabled = !paragraph && (id === "prev" ? index <= 0 : index >= items.length - 1);
    }
    const count = items.length ? (index + 1) + "/" + items.length : "0";
    if (get("count").textContent !== count) get("count").textContent = count;
    const status = message || ({loading:"Preparing audio…",ended:"Queue finished",error:"Could not play this post"}[phase] || "");
    if (get("status").textContent !== status) get("status").textContent = status;
    get("article-nav").hidden = !state.hasTitle && state.paragraphs < 2 && !state.headings;
    let paragraph = state.onTitle ? "Title" : "";
    if (state.paragraph >= 0) paragraph = "Paragraph " + (state.paragraph + 1) + "/" + state.paragraphs;
    if (get("paragraph").textContent !== paragraph) get("paragraph").textContent = paragraph;
    get("sections").hidden = !state.headings;
    const heading = state.heading < 0 ? "Intro" : "Heading " + (state.heading + 1) + "/" + state.headings;
    if (get("section-count").textContent !== heading) get("section-count").textContent = heading;
    const up = get("prevHeading");
    up.disabled = state.prevHeading == null;
    const upLabel = state.heading <= 0 ? "Go to article start" : "Previous heading";
    if (up.title !== upLabel) {
      up.title = upLabel;
      up.setAttribute("aria-label", upLabel);
    }
    get("nextHeading").disabled = state.nextHeading == null;
    get("return").hidden = (state.follow && !state.browsing) || !items.length;
    get("context").hidden = !get("status").textContent && get("return").hidden;
    const seek = get("seek");
    if (!seek.matches(":active")) {
      seek.value = Math.round(progress * 1000);
      updateTrack();
    }
    get("speed").value = state.speed;
    get("voice").value = state.voice;
    get("follow").checked = state.follow;
    get("mode").hidden = !state.detail;
    for (const choice of root.querySelectorAll("[data-value]"))
      choice.setAttribute("aria-pressed", String(choice.dataset.value === state[choice.parentElement.id]));
    if (open === "queue") syncList();
  }

  get("listen").onclick = () => {
    if (state.phase === "idle") act("toggle");
    else {
      collapsed = false;
      syncVisibility();
    }
    if (!get("deck").hidden) get("toggle").focus({preventScroll: true});
  };
  get("collapse").onclick = () => {
    collapsed = true;
    show();
    syncVisibility();
    get("listen").focus({preventScroll: true});
  };
  get("stop").onclick = () => {
    act("stop");
    get("listen").focus({preventScroll: true});
  };
  for (const id of ["toggle","prev","next","return","prevHeading","nextHeading"]) {
    get(id).onclick = () => { show(); act(id); };
  }
  for (const id of ["settings","queue"]) get(id).onclick = () => show(open === id ? null : id);
  for (const choice of root.querySelectorAll("[data-value]"))
    choice.onclick = () => act(choice.parentElement.id, choice.dataset.value);
  get("voice").onchange = e => act("voice", e.target.value);
  get("follow").onchange = e => act("follow", e.target.checked);
  get("speed").onchange = e => act("speed", Number(e.target.value));
  function updateTrack() {
    const seek = get("seek");
    seek.style.setProperty("--at", seek.value / 10 + "%");
    seek.setAttribute("aria-valuetext", Math.round(seek.value / 10) + "%");
  }
  get("seek").oninput = updateTrack;
  get("seek").onchange = e => act("seek", e.target.valueAsNumber / 1000);
  root.addEventListener("keydown", e => {
    e.stopPropagation();
    if (open && e.key === "Escape") {
      get(open).focus();
      show();
    }
  });
  function outside(e) {
    if (open && !e.composedPath().includes(host)) show();
  }
  document.addEventListener("pointerdown", outside, true);
  return {
    update,
    destroy() {
      sizes.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", outside, true);
      host.remove();
    }
  };
}
