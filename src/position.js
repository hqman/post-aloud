// Keep plain text when X recycles a cell. Never retain detached React subtrees.
function createTimeline(detailId) {
  const order = new Map();
  let mounted = new Map();
  let mode = "all";
  let items = [];
  let acceptMore = true;

  function filter() {
    const original = order.get(detailId);
    items = [...order.values()].filter(post =>
      mode === "all" || post === original ||
      (mode === "author" && original?.author && original.author === post.author)
    );
  }

  function remember({id, text, author, headings, longform, titleEnd = 0}) {
    if (!longform) titleEnd = 0;
    const paragraphs = longform
      ? [...text.matchAll(/^[^\S\n]*\S/gm)].map(match => match.index).filter(at => at >= titleEnd)
      : [];
    if (titleEnd) headings = headings.filter(at => at >= titleEnd);
    order.set(id, {id, titleEnd, text, author, headings, paragraphs, top: order.get(id)?.top});
  }

  function refresh(posts, reset = false) {
    mounted = new Map(posts.map(post => [post.id, post]));
    if (reset) {
      order.clear();
      acceptMore = true;
    }
    if (detailId && !order.has(detailId) && !mounted.has(detailId)) return;
    let changed = reset;
    // Ignore insertions above the last known post. A scroll can replace an entire window.
    const anchor = posts.findLastIndex(post => order.has(post.id));
    let start = anchor + 1;
    if (!order.size && detailId) start = posts.findIndex(post => post.id === detailId);
    if (acceptMore) {
      for (const post of posts.slice(start)) {
        remember(post);
        changed = true;
      }
    }
    // Save the last layout position for "Return to post" after virtualization.
    for (const post of posts) {
      const {id, el} = post;
      const item = order.get(id);
      if (!item) continue;
      item.top = el.getBoundingClientRect().top + scrollY;
      // Keep expanded text even when X later recycles the cell into a preview.
      if (post.text.length > item.text.length) {
        remember(post);
        changed = true;
      }
    }
    if (changed) filter();
  }

  return {
    refresh,
    get items() { return items; },
    get mode() { return mode; },
    set mode(value) { mode = value; filter(); },
    get(id) { return mounted.get(id); },
    // Following speech must never turn a finite listening session into infinite playback.
    followingScroll() { acceptMore = false; },
    userScroll() { acceptMore = true; }
  };
}
