# Contributing to Post Aloud

For a bug report, include the Chrome version, the type of X page, how you started playback and what happened. Use a public example or a short invented post. Remove account details and private text from screenshots.

## Run a local copy

Select the repository root in **Load unpacked** at `chrome://extensions`. After adding the shortcut for the first time, reload the extension there and refresh any open X tabs once.

Save your changes and press **Command+Shift+Y** on macOS or **Ctrl+Shift+Y** on Windows and Linux in an X tab. Post Aloud shows **Reloading…**, reloads the unpacked extension, and refreshes that tab. **Reloaded** and the local time appear when the new player starts. Chrome keeps your login and saved preferences. Reloading the extension interrupts playback across tabs.

If the shortcut is missing or already assigned, open `chrome://extensions/shortcuts` and assign **Reload unpacked Post Aloud and refresh this X tab**. Refresh other open X tabs manually to load the new scripts.

| Path | Responsibility |
| --- | --- |
| `manifest.json` | Chrome permissions, service worker and content script order |
| `src/article.js` | Read the mounted X column and map speech offsets to text ranges |
| `src/position.js` | Keep a stable queue as X mounts and removes posts |
| `src/player.js`, `src/panel.js`, `src/highlights.js`, `src/reading.css` | Playback controls, page events and highlighting |
| `src/speech/` | Background messaging, offscreen audio and the local inference worker |
| `ai/` | Offline runtime, model, English voices and third-party notices |

Keep post text in text nodes and local extension messages. When updating a bundled dependency, record the source revision and any local changes in [SOURCES.md](SOURCES.md).

## Test a change

Run `node --test tests/*.test.*` from the root with Node.js 20 or later. The tests cover queue ordering, reply filters, expanded text, extension entry points, and offline pronunciation.

For browser changes, check these paths in Chrome.

1. Start from the middle of Home or a List. Confirm that playback advances one post at a time, opens inline **Show more**, and stops at the loaded end. Scroll to add posts and check for duplicates.
2. Open a thread with replies from several accounts. Confirm the original plays first, then switch between **All**, **Author only** and **Post only**.
3. Pause, change voice, resume and click a word. Confirm the highlight follows the audio. Verify that a second tab takes over playback.
4. Collapse and reopen the player while it reads. Drag it, reload the tab, and check that it remembers its position. Check both themes at a narrow window width.

## Package a local build

Commit the files you want to distribute. Run these commands from the repository root to package the committed revision without the development shortcut.

```sh
build=$(mktemp -d)
version=$(git show HEAD:manifest.json | node -e '
  const fs = require("node:fs");
  const manifest = JSON.parse(fs.readFileSync(0, "utf8"));
  delete manifest.commands;
  fs.writeFileSync(process.argv[1], JSON.stringify(manifest, null, 2) + "\n");
  console.log(manifest.version);
' "$build/manifest.json")
mkdir -p dist
git archive --format=zip --prefix=Post-Aloud/ --add-file="$build/manifest.json" \
  --output="dist/Post-Aloud-$version.zip" HEAD -- . ':!manifest.json'
rm "$build/manifest.json"
rmdir "$build"
```

Unzip the archive and follow the [installation steps](README.md#install). Play a post from the unpacked copy. The archive includes the extension source, license notices, speech model, voices, and offline runtime. Publish the archive alongside its matching source revision and retain the upstream source links in [SOURCES.md](SOURCES.md).
