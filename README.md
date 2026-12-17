# Arc Sidebar

An Arc-style sidebar for [BrowserOS](https://github.com/browseros-ai/BrowserOS) and other Chromium browsers. Your saved sites and your open tabs live together in one side panel. Pinned items are real bookmarks: close the tab and the item stays.

<p>
  <img src="docs/images/panel.png" alt="The side panel: favorite tiles at the top, pinned bookmark folders, then open tabs" width="320">
  &nbsp;
  <img src="docs/images/search.png" alt="The quick search window, grouping open tabs, favorites and pinned items" width="480">
</p>

## Features

- **Favorites**: icon tiles at the top, from the bookmark folder `Preferiti Arc`.
- **Pinned**: every other folder and link in your bookmarks bar, as a collapsible tree.
- **Open tabs**: the tabs in this window that are not linked to a pinned item.
- **Pinned items behave like Arc's.** Click one to open it, or to jump to its tab if it is already open. An open item is highlighted and has an × that closes the tab but keeps the bookmark. The link survives navigation inside the tab.
- **Drag to save.** Drop a tab from the panel, or a link from a page or the address bar, onto a folder or onto the Favorites row at the top.
- **Quick search** (Ctrl+Space): a small command bar that finds any open tab, favorite or pinned item by name or address.
- **Keyboard shortcuts** for the panel and your first nine favorites.
- Light and dark theme, following the system.

## Install

The extension is not in a store yet. Install it from source:

1. Download this repository (**Code → Download ZIP**, then unzip it) or `git clone` it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.
4. Click the extension's toolbar icon to open the sidebar.

To update, pull or download again and press the reload button on the extension's card.

### Setup

- **Favorites**: drag a tab or a link onto the row at the top of the panel. The first drop creates the bookmark folder `Preferiti Arc` at the top of your bookmarks bar; reorder or remove favorites there in the bookmark manager.
- **Pinned**: everything else in the bookmarks bar shows up as pinned.
- **Left side**: Chromium decides which side the panel opens on. In BrowserOS or Chrome, go to *Settings → Appearance → Side panel* and pick *Show on left*.
- Turn off the native vertical tabs if you use them, so the sidebar replaces them.

## Keyboard shortcuts

| Shortcut (Mac) | Shortcut (Windows/Linux) | Action |
| --- | --- | --- |
| ⌘S | Ctrl+S | Open or close the sidebar |
| ⌃Space | Ctrl+Space | Quick search |
| ⌃1, ⌃2 | Ctrl+1, Ctrl+2 | Open favorite 1 or 2 |
| ⌃3 … ⌃9 | Ctrl+3 … Ctrl+9 | Open favorite 3 … 9 (assign them yourself) |

Chromium lets an extension set at most four default shortcuts. Assign the rest, or change any of them, in `chrome://extensions/shortcuts`.

In quick search: ↑ ↓ to move, ↵ to open, Esc to close. Clicking outside also closes it.

## Limitations

These come from the browser's extension API, not from this extension:

- The native tab strip stays. An extension cannot replace or hide it.
- The side panel keeps the browser's header (title, pin and close buttons) and its minimum width.
- The quick search window has a normal window title bar.

## Privacy

No network requests, no accounts, no analytics. Everything lives in your own bookmarks, so uninstalling loses nothing. The only bookmarks the extension writes are the ones you create by dragging (plus the `Preferiti Arc` folder on your first favorite). It never moves, renames or deletes existing ones.

Permissions: `sidePanel`, `bookmarks`, `tabs`, `storage` (remembers expanded folders and tab links) and `favicon` (shows site icons).

## Development

Plain JavaScript modules, no build step and no dependencies. The logic that does not touch browser APIs lives in `extension/lib/` and is tested with Node's built-in test runner:

```sh
npm test
```

```
extension/
  manifest.json
  background.js     service worker: tab ↔ bookmark links, shortcuts
  panel/            the side panel
  search/           the quick search window
  lib/              pure logic (tested)
tests/              node --test suites
docs/               design notes and plans
```

## Credits

Inspired by the sidebar of [Arc](https://arc.net). Not affiliated with or endorsed by The Browser Company or BrowserOS.

## License

[MIT](LICENSE)
