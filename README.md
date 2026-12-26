# Post Aloud

**Turn posts into audio.** Post Aloud is a desktop Chrome extension that reads English posts on X aloud. Start with any post and listen through the loaded timeline, list, or thread. Follow along with word-by-word highlighting and choose from five US and UK English voices.

![Post Aloud reading queue in light mode and voice settings in dark mode](docs/player.png)

## Install

Requires desktop Chrome 116 or later.

1. Download the ZIP from the [latest release](https://github.com/hqman/post-aloud/releases/latest) and unzip it. Keep the extracted `Post-Aloud` folder somewhere permanent. If you cloned this repository, use the repository folder instead.
2. In desktop Chrome, enter `chrome://extensions/` in the address bar. Turn on **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.
4. Open [X Home](https://x.com/home). If X is already open, refresh that tab.
5. Click **Post Aloud** near the bottom-right of the X page to read the first visible post. To start from another post, hover over it and click its play button.

The package includes the speech model, voices, and pronunciation data. The extension needs no separate model download or API key. Once posts have loaded on X, speech is generated on your device.

To update an unpacked copy, unpack the new release into the same folder, click **Reload** on the extension's card, and refresh X. Keeping the folder path preserves your extension preferences.

## Playback controls

- **Home and Lists** — Playback stops at the end of the loaded queue. Scroll down to add more posts.
- **Threads** — Open a post to hear it followed by the loaded replies. Choose **Author only** or **Post only** to narrow the queue.
- **Long posts** — The player opens inline **Show more** controls as it reaches each post. It reads the available text when X opens the full post on a separate page.
- **Player** — Click a word to jump to it, drag the top handle to move the player, or collapse it while it continues reading.

[Playback guide](docs/PLAYBACK.md) · [Privacy policy](PRIVACY.md)

## Development

Load the repository root in Chrome to run the extension directly. Run the tests with Node.js 20 or newer.

```sh
node --test tests/*.test.*
```

See [Contributing](CONTRIBUTING.md) for the source layout, browser checks and release packaging.

## License and credits

Post Aloud builds on [Lector](https://github.com/dena-sohrabi/lector). The extension is distributed under [GPL-3.0-only](LICENSE). The model, voice files and speech runtimes have their own [licenses and source notes](SOURCES.md).
