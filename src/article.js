// A scan is a snapshot of the mounted X timeline. The player owns reading order.
const XPosts = (() => {
  const tweet = 'article[data-testid="tweet"]';
  const headline = '[data-testid="twitter-article-title"],[data-testid="twitterArticleTitle"]';
  const articleBody = '[data-testid="twitterArticleRichTextView"],[data-testid="twitterArticleRichText"]';
  const tweetText = '[data-testid="tweetText"]';
  const showMore = '[data-testid="tweet-text-show-more-link"]';
  const content = [headline, articleBody, tweetText].join(',');
  const heading = 'h1,h2,h3,h4,h5,h6,[role="heading"],' + headline;
  const embedded = '[data-testid="simpleTweet"],[data-testid="quoteTweet"],[role="link"]:not(a)';
  const excluded = [
    embedded, 'button', '[role="button"]', 'script', 'style', 'svg', 'time',
    '[hidden]', '[aria-hidden="true"]', '[data-testid="markdown-code-block"]',
    showMore, '[data-testid="placementTracking"]'
  ].join(',');

  function statusId() {
    return location.pathname.match(/\/(?:status|i\/article)\/(\d+)/)?.[1] ?? null;
  }

  function identity(el) {
    // Timestamps belong to the post. Other links can point to a quoted status or media.
    for (const time of el.querySelectorAll('time')) {
      if (time.closest(tweet) !== el || time.closest(embedded)) continue;
      const path = time.closest('a[href]')?.pathname;
      const match = path?.match(/^\/(?:i\/web|(\w+))\/status\/(\d+)/);
      if (match) return {author: match[1]?.toLowerCase(), id: match[2]};
    }
    return null;
  }

  function read(el, {id, author}) {
    // Preserve UTF-16 positions across inline markup without editing React's text nodes.
    const spans = [], headings = [];
    let text = '';
    let newline = false, titleEnd = 0;
    function collect(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const value = node.data;
        if (!value || (newline && !value.trim())) return;
        if (newline && text) text += '\n';
        newline = false;
        spans.push({node, value, start: text.length, end: text.length + value.length});
        text += value;
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || node.matches(excluded + ',' + tweet)) return;
      if (node.style.display === 'none' || node.style.visibility === 'hidden') return;
      const title = !text && node.matches(headline + ",h1");
      const block = node.matches('div,br,p,li,blockquote,[data-block],' + heading);
      if (block) newline = true;
      if (node.matches(heading)) {
        const start = text.length ? text.length + 1 : 0;
        if (headings.at(-1) !== start) headings.push(start);
      }
      for (const child of node.childNodes) collect(child);
      if (title) titleEnd = text.length;
      if (block) newline = true;
    }

    let longform = false;
    const owner = el.matches(tweet) ? el : null;
    for (const body of el.querySelectorAll(content)) {
      if (body.closest(tweet) !== owner || body.closest(excluded)) continue;
      if (body.parentElement.closest(content)) continue;
      if (body.matches(articleBody)) longform = true;
      newline = true;
      collect(body);
    }
    const expandButton = [...el.querySelectorAll(`${showMore}, ${tweetText} button, ${tweetText} [role="button"]`)].find(button =>
      button.closest(tweet) === owner && !button.parentElement.closest(embedded) &&
      !button.closest('a[href],[hidden],[aria-hidden="true"]') && !button.matches(':disabled,[aria-disabled="true"]') &&
      (button.matches(showMore) || /^(show more|顯示更多|显示更多|展开全文)$/i.test(button.textContent.trim())) &&
      button.getClientRects().length
    );
    if (!/[A-Za-z0-9]/.test(text) && !expandButton) return null;

    function range(start = 0, end = text.length) {
      if (start < 0 || end > text.length || start >= end) return null;
      const first = spans.find(span => span.end > start);
      const last = spans.findLast(span => span.start < end);
      if (!first || !last || first.start > last.start) return null;
      for (const span of [first, last]) {
        if (!el.contains(span.node) || !span.node.isConnected || span.node.data !== span.value) return null;
      }
      const selection = new Range();
      selection.setStart(first.node, Math.max(0, start - first.start));
      selection.setEnd(last.node, Math.min(last.value.length, end - last.start));
      return selection;
    }

    function offset(node, index) {
      const span = spans.find(part => part.node === node);
      if (!span || !el.contains(node) || node.data !== span.value || index < 0 || index > node.length) return -1;
      return span.start + index;
    }
    return {id, author, text, el, range, offset, longform, titleEnd, headings, expandButton};
  }

  function scan() {
    const column = document.querySelector('[data-testid="primaryColumn"]') || document.querySelector('main');
    if (!column) return [];
    if (location.pathname.startsWith('/i/article/') && statusId()) {
      const body = column.querySelector(articleBody);
      if (!body) return [];
      const root = body.closest(tweet) || column;
      const post = read(root, {id: statusId(), author: identity(root)?.author});
      return post ? [post] : [];
    }

    const posts = new Map();
    for (const el of column.querySelectorAll(tweet)) {
      if (el.parentElement.closest(tweet) || el.closest(excluded) || el.querySelector('[data-testid="promotedIndicator"]')) continue;
      const info = identity(el);
      if (!info || posts.has(info.id)) continue;
      const post = read(el, info);
      if (post) posts.set(post.id, post);
    }
    return [...posts.values()];
  }
  return {scan, statusId};
})();
