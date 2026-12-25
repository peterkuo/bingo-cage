# Bingo Cage

[Open Bingo Cage](https://peterkuo.github.io/bingo-cage/) · [Browse all apps](https://peterkuo.github.io/webApps/)

An offline, zero-server dual-mode party and banquet bingo tool for iPhone, iPad, Android phones and tablets, and desktop browsers.

- **Cage Host mode:** Drag the brushed-brass crank handle (or tap **Draw Ball** / press **Space**) to tumble 75 balls inside a wire cage with synthesized metallic clatter and ball drop audio. Tracks the current ball, recent 5 balls, and a full 1–75 B–I–N–G–O light board. Includes **Undo** and two-tap **New Game** reset protection.
- **Bingo Card mode:** Generates a unique 5×5 card (B 1–15, I 16–30, N 31–45 with FREE center, G 46–60, O 61–75). Tap any square to press or lift a translucent red ink seal. Automatically detects and marks all 12 winning lines (horizontal, vertical, diagonal) and reach (`1 away`) states, with Undo, two-tap Clear / New Card, and Share link / win summary.

## Privacy & page views

All drawn balls, cards, ink stamps, sound settings, and language preferences stay strictly in your browser storage. Nothing is uploaded.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page views under the fixed path `/bingo-cage/`. The request uses a fixed title and a random cache buster, excluding URL parameters, fragments, user input, and game actions. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs and directory launches check for a new release when opened or reloaded. An installed Home Screen app keeps a separate copy and updates only when you choose **? → Check for updates and install**. Both modes run completely offline after the first online load.

Press **Ctrl+S** / **⌘S** or open **? → Download offline HTML** to save a self-contained single-file HTML copy. Downloaded files stay fixed at their version even when online; download again after updating.

- **iPhone / iPad:** Open in Safari → Share → Add to Home Screen → Add.
- **Android:** Open in Chrome → ⋮ menu → Install or Add to Home screen.

Supports 18 languages (Automatic uses the browser's primary language, falling back to English if unsupported).

## Shortcuts

- **Space** — Draw next ball in Cage Host mode
- **?** — Open Help & settings
- **Esc** — Close dialog
- **Ctrl+S / ⌘S** — Download offline single-file HTML

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root.

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Current release: `v001 · Beta` (pending Beta → stable Persona QA before removing the Beta label).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
