# Favorite Shortcuts, Quick Search and Panel Toggle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keyboard access to the Arc sidebar: Ctrl+1…9 opens the Nth favorite, a Spotlight-style search window finds any tab or bar bookmark, and Cmd+S opens/closes the side panel.

**Architecture:** Pure logic (favorite lookup by command name, search entries and filtering) lives in `extension/lib/` with no `chrome.*` calls, tested with `node --test`. The service worker registers `chrome.commands` and reuses its existing `open` handler (focus linked tab or open + link). The search UI is a separate extension page opened with `chrome.windows.create({ type: "popup" })`; it reads bookmarks/tabs/links itself and sends `open` messages to the worker, like the panel does.

**Tech Stack:** Plain JavaScript ES modules, HTML, CSS. No build, no dependencies. Tests: `npm test` (`node --test tests/*.test.mjs`).

**Spec:** `docs/design-shortcuts-search.md`

## Global Constraints

- Permissions stay exactly: `sidePanel`, `bookmarks`, `tabs`, `storage`, `favicon`. `commands` is a manifest key, not a permission. No network calls.
- At most 4 commands get a `suggested_key`: `_execute_action` (Cmd+S), `open-search` (Ctrl+Space), `open-favorite-1`, `open-favorite-2`. `open-favorite-3` … `open-favorite-9` are declared with a `description` and no `suggested_key`.
- On Mac favorites use the real Ctrl (`MacCtrl+N`), never Command.
- Favorites = URL children of the bar folder `Preferiti Arc`, in bookmark order (`splitBar` in `extension/lib/tree.js`). Pinned = every URL bookmark anywhere under the other bar children.
- Search never creates, moves or deletes bookmarks; the only side effect is the existing `open` message (which may create a tab and a link).
- Search window: about 560×380, centred on the browser window it was opened from; follows `prefers-color-scheme` using the same CSS variables as `panel.css`.
- Result order: open tabs (not linked to a shown bookmark), then favorites, then pinned. A bookmark with a linked open tab appears once, as the bookmark, marked open.
- UI copy is English, like the panel: placeholder `Search tabs and bookmarks`, empty state `No results`.
- Commits: plain messages, no `Co-Authored-By` trailer.

## Review Focus

- Ctrl+N when there are fewer than N favorites, or no `Preferiti Arc` folder → nothing happens, no error (Task 1 test `favoriteAt out of range`).
- Bookmark or tab with an empty title → still found by URL and shown with its URL as label (Task 2 test `untitled entries`).
- Query with nothing matching, then Enter → list shows `No results`, Enter does nothing, window stays open (Task 2 test `no match`; Task 3 step guards Enter on empty list).
- Search shortcut pressed while the search window is already open → the existing window closes, no second window (Task 3 step `toggle`).
- Tab closed between opening search and pressing Enter → no uncaught error, search window still closes (Task 3 step, `act()` around `tabs.update`).

---

### Task 1: Favorite shortcuts and Cmd+S panel toggle

**Files:**
- Create: `extension/lib/commands.js`, `tests/commands.test.mjs`
- Modify: `extension/manifest.json`, `extension/background.js`

**Interfaces:**
- Consumes: `splitBar(barNode, favoritesName)` from `extension/lib/tree.js`; `openOnce({ bookmarkId, windowId })` in `background.js`.
- Produces:
  - `favoriteIndex(command: string): number` — `"open-favorite-3"` → `2`; anything else → `-1`.
  - `favoriteAt(barNode, n: number, favoritesName = "Preferiti Arc"): BookmarkTreeNode | undefined` — the zero-based nth favorite.
  - In `background.js`, a single `chrome.commands.onCommand.addListener((command, tab) => …)` dispatcher that Task 3 extends with `open-search`.

- [ ] **Step 1: Write failing tests** in `tests/commands.test.mjs`:
  - `favoriteIndex parses`: `favoriteIndex("open-favorite-1") === 0`, `favoriteIndex("open-favorite-9") === 8`.
  - `favoriteIndex rejects`: `-1` for `"open-favorite-0"`, `"open-favorite-10"`, `"open-search"`, `""`.
  - `favoriteAt picks by position`: bar `[folder "Preferiti Arc" [A, folder X [Y], B], D]` → `favoriteAt(bar, 0) === A`, `favoriteAt(bar, 1) === B` (subfolders skipped).
  - `favoriteAt out of range`: same bar, `favoriteAt(bar, 2) === undefined`; bar `[D]` → `undefined`; `favoriteAt(null, 0) === undefined`.
- [ ] **Step 2:** `npm test` → FAIL (module not found).
- [ ] **Step 3:** Implement both functions in `extension/lib/commands.js`; `favoriteAt` is `splitBar(...).favorites[n]`.
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5: Manifest.** Add `"commands"`:
  - `_execute_action`: `suggested_key { "default": "Ctrl+S", "mac": "Command+S" }`.
  - `open-favorite-1`, `open-favorite-2`: `suggested_key { "default": "Ctrl+1"/"Ctrl+2", "mac": "MacCtrl+1"/"MacCtrl+2" }`, description `Open favorite 1` / `2`.
  - `open-favorite-3` … `open-favorite-9`: description only.
  - `open-search` is added in Task 3.
- [ ] **Step 6: Worker.** Add the `onCommand` dispatcher: if `favoriteIndex(command) >= 0`, get the `BAR_ID` subtree, `favoriteAt`, and if found call `openOnce({ bookmarkId, windowId: tab?.windowId ?? (await chrome.windows.getLastFocused()).id })`. Errors go to `console.error("[arc-sidebar]", …)`, never thrown.
- [ ] **Step 7:** `npm test` passes; commit `favorite shortcuts and panel toggle`.

### Task 2: Search entries and filtering

**Files:**
- Create: `extension/lib/search.js`, `tests/search.test.mjs`
- Modify: `extension/lib/tree.js`, `tests/tree.test.mjs`

**Interfaces:**
- Consumes: `splitBar` from `tree.js`.
- Produces:
  - `flattenLinks(nodes: BookmarkTreeNode[]): BookmarkTreeNode[]` (in `tree.js`): every URL node in depth-first bookmark order, including those in nested folders.
  - `buildEntries({ bar, tabs, links }): Entry[]` (in `search.js`): `bar` is the bar subtree root or `null`; `tabs` is `{ id, title, url }[]`; `links` is the plain `{ [bookmarkId]: tabId }` object from the worker's `getLinks`.
  - `Entry` = `{ type: "tab", tabId, title, url }` or `{ type: "bookmark", bookmarkId, section: "favorite" | "pinned", title, url, open: boolean }`. An empty `title` is replaced by `url`.
  - `filterEntries(entries: Entry[], query: string, limit = 50): Entry[]`: the query is trimmed, lowercased and split on whitespace; an entry matches when every word occurs in its lowercased `title + " " + url`. An empty query returns the first `limit` entries. Order is preserved.

- [ ] **Step 1: Write failing tests.**
  - `tests/tree.test.mjs` → `flattenLinks walks folders`: `[A, folder W [C, folder Z [E]], D]` → `[A, C, E, D]`; `flattenLinks([])` → `[]`.
  - `tests/search.test.mjs`:
    - `orders tabs, favorites, pinned`: bar `[folder "Preferiti Arc" [F], folder W [P]]`, tabs `[{id:1}, {id:2}]`, links `{}` → types/ids in order `tab 1, tab 2, bookmark F (favorite), bookmark P (pinned)`.
    - `linked tab appears once`: links `{ [P.id]: 2 }` → no `tab 2` entry, P has `open: true`, F has `open: false`.
    - `stale link keeps the tab`: links `{ "999": 1 }` (bookmark not in bar) → `tab 1` still listed.
    - `untitled entries`: bookmark `{ title: "", url: "https://x.com/" }` → entry title `"https://x.com/"`; `filterEntries(entries, "x.com")` finds it.
    - `matches all words, any case`: entries titled `"GitHub Pull Requests"` and `"GitLab"` → query `"git pull"` returns only the first; query `"  GITLAB "` returns only the second.
    - `matches url`: title `"Docs"`, url `https://developer.chrome.com/` → query `"chrome"` matches.
    - `no match`: query `"zzz"` → `[]`.
    - `empty query and limit`: 60 entries, `filterEntries(e, "")` → length 50; `filterEntries(e, "", 5)` → first 5.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `flattenLinks` in `tree.js`, then `buildEntries` and `filterEntries` in `search.js` (favorites from `splitBar(bar).favorites`, pinned from `flattenLinks(splitBar(bar).pinned)`).
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5:** Commit `search entries and filtering`.

### Task 3: Search window

**Files:**
- Create: `extension/search/search.html`, `extension/search/search.css`, `extension/search/search.js`
- Modify: `extension/manifest.json`, `extension/background.js`

**Interfaces:**
- Consumes: `buildEntries`, `filterEntries` (Task 2); `onCommand` dispatcher (Task 1); worker messages `getLinks` and `open { bookmarkId, windowId }`.
- Produces: command `open-search`; page `search/search.html?windowId=<id>`.

- [ ] **Step 1: Manifest.** Add `open-search` with `suggested_key { "default": "Ctrl+Space", "mac": "MacCtrl+Space" }`, description `Quick search`.
- [ ] **Step 2: Worker, `toggleSearch(windowId)`.** Called from the dispatcher for `open-search`. Toggle: if `searchWindowId` (kept in `chrome.storage.session`) names an existing window, remove it and stop. Otherwise read the source window's bounds and `chrome.windows.create({ url: "search/search.html?windowId=" + windowId, type: "popup", width: 560, height: 380, left, top, focused: true })`, centred (`left = w.left + (w.width - 560) / 2`, rounded, same for `top` with 380), and store its id. Clear the stored id in `chrome.windows.onRemoved`.
- [ ] **Step 3: Page.** `search.html`: an `<input id="q" autofocus placeholder="Search tabs and bookmarks">` and a `<ul id="results">`. `search.css`: copy the `:root` variables and dark-mode block from `panel.css`; rows with a 16px favicon (`/_favicon/?pageUrl=…&size=32`, as in `panel.js` `faviconUrl`), a title, a muted URL, an accent dot when `open`, and a highlighted selected row.
- [ ] **Step 4: Page behaviour, `search.js`.**
  - On load: read `windowId` from the query string, fetch the bar subtree (`"1"`), `chrome.tabs.query({ windowId })` and `getLinks`, then `buildEntries` and render `filterEntries(entries, "")`.
  - On `input`: re-filter, select index 0. Empty result → a single `No results` row, nothing selected.
  - ArrowDown/ArrowUp move the selection (clamped) and scroll it into view; mouse click on a row = select + Enter.
  - Enter with a selection: tab → `chrome.tabs.update(tabId, { active: true })` and `chrome.windows.update(windowId, { focused: true })`; bookmark → `chrome.runtime.sendMessage({ type: "open", bookmarkId, windowId })`. Each call wrapped so a rejection is logged, not thrown; then `window.close()`. Enter with no selection does nothing.
  - Escape and `window` `blur` → `window.close()`.
- [ ] **Step 5:** `npm test` still passes; commit `quick search window`.

### Task 4: Verify in BrowserOS

**Files:** none unless a check fails.

- [ ] **Step 1:** In `chrome://extensions`, reload the unpacked extension. In `chrome://extensions/shortcuts`, confirm the four defaults appear and assign Ctrl+3…9.
- [ ] **Step 2: Favorites.** With at least 3 favorites: Ctrl+1 opens the first; pressing it again focuses the same tab (no duplicate); Ctrl+N beyond the last favorite does nothing; works with the panel closed.
- [ ] **Step 3: Cmd+S.** Press on a web page: the panel opens; press again: it closes; the browser's "Save page" dialog never appears.
  - **If the panel only opens, or Save page appears,** switch to the fallback: replace `_execute_action` with a `toggle-panel` command (same keys). The panel connects on load with `chrome.runtime.connect({ name: "panel:" + windowId })` and reconnects on disconnect; the worker keeps the ports by window id. On `toggle-panel`: if a port exists for the window, post `{ type: "close" }` and the panel calls `window.close()`; else call `chrome.sidePanel.open({ windowId })` synchronously in the listener (no `await` before it, or the user gesture is lost). Re-run this step.
- [ ] **Step 4: Search.** Ctrl+Space opens the window centred and typing works immediately; arrows and Enter switch to a tab and close the window; picking a closed pinned item opens and links it (the panel shows it open); Esc and clicking outside close it; pressing Ctrl+Space while it is open closes it. If Ctrl+Space is taken by macOS input switching, change both `suggested_key` values to `Alt+Space`, reload, and note it in the design doc.
- [ ] **Step 5:** Commit any fixes; mark tasks done in this plan.
