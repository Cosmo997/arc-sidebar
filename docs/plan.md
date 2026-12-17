# Arc Sidebar Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Manifest V3 side-panel extension for BrowserOS that shows Favorites, Pinned bookmark folders and unpinned open tabs, with Arc-style pinned-item ↔ tab linking.

**Architecture:** Pure logic (bookmark tree splitting, tab↔bookmark link map) lives in `lib/` as ES modules with no `chrome.*` calls, tested with `node --test`. The service worker owns the link map (persisted in `chrome.storage.session`) and reacts to tab events. The panel page reads bookmarks, tabs and links, renders, and sends actions to the worker via `chrome.runtime.sendMessage`.

**Tech Stack:** Plain JavaScript ES modules, HTML, CSS. No build step, no dependencies. Node ≥ 18 for tests (`node --test`).

**Spec:** `docs/design.md`

## Global Constraints

- Manifest V3; permissions exactly: `sidePanel`, `bookmarks`, `tabs`, `storage`, `favicon`. No host permissions, no network calls.
- Favorites folder name: `Preferiti Arc` (a direct child of the bookmarks bar). If it is missing, the Favorites row is hidden.
- Pinned = every other child of the bookmarks bar (id `"1"`), in bookmark order.
- Never remove, move or rename an existing bookmark. The only write is `chrome.bookmarks.create` on drag-drop.
- Light/dark via `prefers-color-scheme`.
- Project root: this folder (`~/Projects/arc-sidebar`, its own git repo). Extension files under `extension/`, tests under `tests/`.

## Review Focus

- Bookmark URL and open tab URL differ only by trailing slash or `#fragment` → rebuild still links them (Task 1 test `normalizes urls`).
- Two bookmarks with the same URL → each click opens/focuses its own tab; rebuild links one tab to at most one bookmark (Task 1 test `duplicate urls`).
- Tab replaced by prerender (`tabs.onReplaced`) → link moves to the new tab id (Task 2 test `replaceTab`).
- `Preferiti Arc` missing, or bookmarks bar empty → panel renders without errors (Task 1 test `missing favorites`).
- Bookmarks edited in BrowserOS's manager while the panel is open → panel re-renders (Task 4 step: listeners on `bookmarks.onCreated/onRemoved/onChanged/onMoved`).

---

### Task 1: Bookmark tree model

**Files:**
- Create: `extension/lib/tree.js`, `tests/tree.test.mjs`, `package.json` (`{"type":"module","scripts":{"test":"node --test tests/"}}`)

**Interfaces:**
- Produces:
  - `normalizeUrl(url: string): string` — lowercases scheme+host, drops `#fragment` and a single trailing `/` on the path.
  - `splitBar(barNode: BookmarkTreeNode, favoritesName = "Preferiti Arc"): { favorites: BookmarkTreeNode[], pinned: BookmarkTreeNode[] }` — favorites = URL children of that folder (flattened one level); pinned = all other bar children.
  - `unpinnedTabs(tabs: Tab[], linkedTabIds: Set<number>): Tab[]` — tabs not in the set, in tab order.

- [ ] **Step 1: Write failing tests** in `tests/tree.test.mjs`:
  - `normalizes urls`: `normalizeUrl("HTTPS://Example.com/a/#x") === "https://example.com/a"`; `normalizeUrl("https://x.com/") === "https://x.com"`.
  - `splits favorites`: bar with children `[folder "Preferiti Arc" [url A, url B], folder "Work" [url C], url D]` → favorites `[A,B]`, pinned `[Work, D]`.
  - `missing favorites`: bar `[url D]` → favorites `[]`, pinned `[D]`; empty bar → both `[]`.
  - `unpinned tabs`: tabs ids `[1,2,3]`, linked `{2}` → ids `[1,3]`.
- [ ] **Step 2:** `npm test` → FAIL (module not found).
- [ ] **Step 3:** Implement the three functions in `extension/lib/tree.js`.
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5:** `git init` (first task only), commit `tree model`.

### Task 2: Tab ↔ bookmark link map

**Files:**
- Create: `extension/lib/links.js`, `tests/links.test.mjs`

**Interfaces:**
- Consumes: `normalizeUrl` from Task 1.
- Produces: class `LinkMap` with a plain-object form for storage:
  - `constructor(obj?: Record<string, number>)` — keys are bookmark ids, values tab ids.
  - `link(bookmarkId: string, tabId: number): void` — also removes any previous link of that tab.
  - `unlinkTab(tabId: number): void`
  - `replaceTab(oldId: number, newId: number): void`
  - `tabFor(bookmarkId: string): number | undefined`
  - `bookmarkFor(tabId: number): string | undefined`
  - `linkedTabIds(): Set<number>`
  - `toJSON(): Record<string, number>`
  - static `rebuild(tabs: {id:number,url:string}[], bookmarks: {id:string,url:string}[]): LinkMap` — each bookmark matched to the first not-yet-linked tab with equal `normalizeUrl`.

- [ ] **Step 1: Write failing tests**: `link and lookup`; `relinking a tab drops old link` (link b1→5 then b2→5 ⇒ `tabFor("b1")` undefined); `unlinkTab`; `replaceTab` (b1→5, replace 5→9 ⇒ `tabFor("b1") === 9`); `roundtrip toJSON`; `rebuild normalizes urls`; `duplicate urls` (two bookmarks same URL, one tab ⇒ only first bookmark linked; two tabs ⇒ each linked to a different bookmark).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `LinkMap`.
- [ ] **Step 4:** `npm test` → pass.
- [ ] **Step 5:** Commit `link map`.

### Task 3: Manifest and service worker

**Files:**
- Create: `extension/manifest.json`, `extension/background.js`, `extension/icons/icon-{16,48,128}.png` (simple generated glyph)

**Interfaces:**
- Consumes: `LinkMap` (Task 2), `normalizeUrl` (Task 1).
- Produces (message API, `chrome.runtime.sendMessage({type, ...})` → response):
  - `{type:"open", bookmarkId}` → focuses linked tab if it exists, else `tabs.create({url: bookmark.url})` in the panel's window and links it. Returns `{tabId}`.
  - `{type:"close", bookmarkId}` → `tabs.remove(linked tab)`; link removed. Returns `{}`.
  - `{type:"pinTab", tabId, parentId, index?}` → `bookmarks.create({parentId, index, title: tab.title, url: tab.url})`, links tab. Returns `{bookmarkId}`.
  - `{type:"getLinks"}` → `LinkMap.toJSON()`.
  - Broadcasts `{type:"linksChanged"}` after every change.
- Manifest: `side_panel.default_path: "panel/panel.html"`, `background.service_worker: "background.js"`, `"type": "module"`, action with icons; `sidePanel.setPanelBehavior({openPanelOnActionClick: true})` on install.
- Worker loads the map from `storage.session` key `links` on startup; if absent, `LinkMap.rebuild` from all tabs and all URL bookmarks under the bar. Saves after every change. Listens to `tabs.onRemoved` (unlink), `tabs.onReplaced` (replaceTab).

- [ ] **Step 1:** Write manifest and worker.
- [ ] **Step 2:** Verify: `python3 -c "import json;json.load(open('extension/manifest.json'))"` succeeds; `node --check extension/background.js` succeeds; `npm test` still passes.
- [ ] **Step 3:** Commit `manifest and worker`.

### Task 4: Side panel UI

**Files:**
- Create: `extension/panel/panel.html`, `panel.css`, `panel.js`

**Interfaces:**
- Consumes: `splitBar`, `unpinnedTabs` (Task 1); `LinkMap` (Task 2); message API (Task 3).
- Layout top→bottom: Favorites grid (32px favicon tiles, 4–5 per row, title on hover), Pinned tree (folder rows with chevron; link rows with favicon + title), divider, Open tabs list for the panel's own window only (`tabs.query({windowId})`; favicon + title, X to close, click to focus). Navigating inside a linked tab never unlinks it.
- Favicons: `chrome.runtime.getURL("/_favicon/?pageUrl=" + encodeURIComponent(url) + "&size=32")`.
- Open state: a pinned row/tile whose bookmark has a linked tab gets class `open` (highlight) and shows an X (sends `close`). Active tab's row gets class `active`.
- Folder expanded state: `chrome.storage.local` key `expanded` = array of folder ids; default collapsed.
- Drag: open-tab rows are `draggable`; folder rows and the Favorites area are drop targets → `pinTab` with that folder id (Favorites → the `Preferiti Arc` folder id).
- Re-render on: `linksChanged` message, `tabs.onCreated/onRemoved/onUpdated/onActivated`, `bookmarks.onCreated/onRemoved/onChanged/onMoved`. Debounce 50 ms.

- [ ] **Step 1:** Build panel files.
- [ ] **Step 2:** `node --check extension/panel/panel.js`; `npm test` passes.
- [ ] **Step 3:** Commit `side panel ui`.

### Task 5: Install and verify in BrowserOS classic

- [ ] **Step 1:** User loads `extension/` via `chrome://extensions` → Developer mode → Load unpacked (Claude cannot click permission prompts).
- [ ] **Step 2:** Verify by hand with the user: panel opens from toolbar icon; Favorites show the `Preferiti Arc` sites; folders expand and stay expanded after reopening the panel; click a pinned link → tab opens and row is highlighted; click again → same tab focused; navigate inside it → still highlighted; X → tab closes, link stays; drag an open tab onto a folder → bookmark appears there.
- [ ] **Step 3:** Fix anything found; commit.
