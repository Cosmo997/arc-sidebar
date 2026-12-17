# Arc-style sidebar extension for BrowserOS: design

## Intent
After moving from Arc to BrowserOS classic, the user wants Arc's sidebar back. In Arc, pinned items *are* bookmarks: clicking one opens it, closing the tab keeps the item, and folders of saved links sit above the open tabs. BrowserOS has vertical tabs and Chromium pinned tabs (which stay open all the time) plus a separate bookmarks panel. Nothing combines them. A native feature has been requested upstream; this extension is the stop-gap for daily use.

## Goals
- A side panel that shows, top to bottom:
  - **Favorites**: icon-only tiles, sourced from the bookmarks folder "Preferiti Arc" (created by the migration).
  - **Pinned**: every other folder and link in the bookmarks bar, as a collapsible tree. Expanded or collapsed state is remembered.
  - **Open tabs**: tabs in the current window that are not linked to a pinned item.
- Clicking a pinned item or favorite focuses its linked tab if one is open. Otherwise it opens a new tab and links it to the item.
- A pinned item with an open, linked tab is highlighted and has an X that closes the tab. The bookmark stays.
- The link survives navigation inside the tab, as in Arc. Opening the item again after its tab is closed loads the saved URL.
- Dragging an open tab into a folder (or onto Favorites) creates a bookmark there and links the tab to it.
- Follows the system light or dark theme. A toolbar icon opens and closes the panel.

## Non-goals
- Replacing or hiding the native tab strip. The extension API cannot do this; the user turns off native vertical tabs and keeps the panel on the left.
- Arc Spaces, Boosts, Little Arc, split view, or sync between devices.
- Editing bookmarks beyond creating them by drag. Rename, delete and reorder stay in BrowserOS's bookmark manager.

## Anti-goals
- Never delete or move bookmarks the user did not drag. All data lives in BrowserOS bookmarks, so uninstalling loses nothing.
- No network access, no accounts, no analytics.

## Constraints
- Manifest V3, Chromium side panel API. Permissions: sidePanel, bookmarks, tabs, storage, favicon.
- Must work in BrowserOS classic (Chromium-based). Must not need a browser build.
- The tab↔bookmark links live in `chrome.storage.session` and are rebuilt on browser start by matching open tab URLs to bookmark URLs.

## Approaches
1. **Side panel extension** (chosen): works today, no build, uses real bookmarks. Trade-off: it sits next to the native tab strip instead of replacing it.
2. **Patch BrowserOS (Chromium C++)**: a true native sidebar. Rejected for now: needs about 100 GB of disk (44 GB free), a full Xcode install, and hours of builds on an 8 GB M1. Requested upstream instead.
3. **New-tab page or web app**: rejected; it cannot manage tabs or stay visible beside pages.

## Left to the builder
Visual details (spacing, icons, hover states), drag-and-drop implementation, and folder-state storage format.
