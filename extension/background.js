import { LinkMap } from "./lib/links.js";
import { favoriteIndex, favoriteAt, singleFlight } from "./lib/commands.js";
import { normalizeUrl } from "./lib/tree.js";
import { displayHost } from "./lib/search.js";

const BAR_ID = "1";
const FAVORITES_NAME = "Preferiti Arc";

// The worker can be killed at any time: state lives in storage.session and is
// loaded lazily (once per worker lifetime) by every handler before use.
let linksPromise = null;

function getLinks() {
  if (!linksPromise) {
    linksPromise = loadLinks().catch((err) => {
      linksPromise = null;
      throw err;
    });
  }
  return linksPromise;
}

async function loadLinks() {
  const { links } = await chrome.storage.session.get("links");
  if (links) return new LinkMap(links);
  const [tabs, bookmarks] = await Promise.all([chrome.tabs.query({}), barBookmarks()]);
  const map = LinkMap.rebuild(
    tabs.map((t) => ({ id: t.id, url: t.url || t.pendingUrl || "" })),
    bookmarks
  );
  await chrome.storage.session.set({ links: map.toJSON() });
  return map;
}

async function barBookmarks() {
  let roots;
  try {
    roots = await chrome.bookmarks.getSubTree(BAR_ID);
  } catch {
    return [];
  }
  const out = [];
  const walk = (node) => {
    if (node.url) out.push({ id: node.id, url: node.url });
    for (const c of node.children || []) walk(c);
  };
  roots.forEach(walk);
  return out;
}

async function commit(map) {
  await chrome.storage.session.set({ links: map.toJSON() });
  // No panel open => "Receiving end does not exist"; that is fine.
  chrome.runtime.sendMessage({ type: "linksChanged" }).catch(() => {});
}

async function tabExists(tabId) {
  try {
    return await chrome.tabs.get(tabId);
  } catch {
    return null;
  }
}

async function open({ bookmarkId, windowId }) {
  const map = await getLinks();
  const linked = map.tabFor(bookmarkId);
  if (linked !== undefined) {
    const tab = await tabExists(linked);
    if (tab) {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      return { tabId: tab.id };
    }
    map.unlinkTab(linked);
  }
  const [bookmark] = await chrome.bookmarks.get(bookmarkId);
  if (!bookmark || !bookmark.url) throw new Error("bookmark has no url");
  const createProps = { url: bookmark.url, active: true };
  if (windowId !== undefined) createProps.windowId = windowId;
  const tab = await chrome.tabs.create(createProps);
  map.link(bookmarkId, tab.id);
  await commit(map);
  if (windowId !== undefined) await chrome.windows.update(windowId, { focused: true });
  return { tabId: tab.id };
}

async function close({ bookmarkId }) {
  const map = await getLinks();
  const tabId = map.tabFor(bookmarkId);
  if (tabId === undefined) return {};
  map.unlinkTab(tabId);
  await commit(map);
  try {
    await chrome.tabs.remove(tabId);
  } catch {
    // Tab already gone.
  }
  return {};
}

// The favorites folder, created at the top of the bookmarks bar on first use.
// getChildren nodes have no `children` array: a folder is a node without url.
async function favoritesFolder() {
  const children = await chrome.bookmarks.getChildren(BAR_ID);
  const found = children.find((c) => !c.url && c.title === FAVORITES_NAME);
  if (found) return found.id;
  const folder = await chrome.bookmarks.create({ parentId: BAR_ID, title: FAVORITES_NAME, index: 0 });
  return folder.id;
}
// Two quick drops must not create two folders.
const favoritesFolderOnce = singleFlight(favoritesFolder);

async function dropParent({ parentId, favorites }) {
  return favorites ? favoritesFolderOnce() : parentId;
}

// A link dragged in from a page or the address bar. It is not linked to a tab.
async function pinUrl({ url, title, index, ...target }) {
  const parentId = await dropParent(target);
  if (!title) {
    const nu = normalizeUrl(url);
    const tab = (await chrome.tabs.query({})).find((t) => t.title && normalizeUrl(t.url || "") === nu);
    title = tab ? tab.title : displayHost(url);
  }
  const props = { parentId, title, url };
  if (index !== undefined) props.index = index;
  const bookmark = await chrome.bookmarks.create(props);
  return { bookmarkId: bookmark.id };
}

async function pinTab({ tabId, index, ...target }) {
  const parentId = await dropParent(target);
  const tab = await chrome.tabs.get(tabId);
  const url = tab.url || tab.pendingUrl;
  if (!url) throw new Error("tab has no url yet");
  const props = { parentId, title: tab.title || url, url };
  if (index !== undefined) props.index = index;
  const bookmark = await chrome.bookmarks.create(props);
  const map = await getLinks();
  map.link(bookmark.id, tabId);
  await commit(map);
  return { bookmarkId: bookmark.id };
}

// A double click must not open two tabs for one bookmark.
const opening = new Map();
function openOnce(msg) {
  const key = msg.bookmarkId;
  if (!opening.has(key)) opening.set(key, open(msg).finally(() => opening.delete(key)));
  return opening.get(key);
}

const handlers = {
  open: openOnce,
  close,
  pinTab,
  pinUrl,
  getLinks: async () => (await getLinks()).toJSON(),
};

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  const handler = msg && handlers[msg.type];
  if (!handler) return false;
  handler(msg)
    .then((res) => sendResponse(res))
    .catch((err) => sendResponse({ error: String((err && err.message) || err) }));
  return true;
});

// The browser window a shortcut was pressed in. A shortcut pressed in the
// search popup (or another non-normal window) targets the last normal window.
async function sourceWindow(tab) {
  if (tab?.windowId !== undefined) {
    try {
      const w = await chrome.windows.get(tab.windowId);
      if (w.type === "normal") return w;
    } catch {
      // Window gone: fall through.
    }
  }
  return chrome.windows.getLastFocused({ windowTypes: ["normal"] });
}

async function openFavorite(n, tab) {
  let bar = null;
  try {
    [bar] = await chrome.bookmarks.getSubTree(BAR_ID);
  } catch {
    return; // No bookmarks bar: nothing to open.
  }
  const fav = favoriteAt(bar, n);
  if (!fav) return;
  const { id: windowId } = await sourceWindow(tab);
  await openOnce({ bookmarkId: fav.id, windowId });
}

const SEARCH_W = 560;
const SEARCH_H = 380;

// The search shortcut opens the search window, or closes it if it is open.
async function toggleSearch(tab) {
  const { searchWindowId } = await chrome.storage.session.get("searchWindowId");
  if (searchWindowId !== undefined) {
    try {
      await chrome.windows.remove(searchWindowId);
      return;
    } catch {
      // Already gone: open a new one.
    }
  }
  const src = await sourceWindow(tab);
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL("search/search.html?windowId=" + src.id),
    type: "popup",
    width: SEARCH_W,
    height: SEARCH_H,
    left: Math.round((src.left ?? 0) + ((src.width ?? SEARCH_W) - SEARCH_W) / 2),
    top: Math.round((src.top ?? 0) + ((src.height ?? SEARCH_H) - SEARCH_H) / 2),
    focused: true,
  });
  await chrome.storage.session.set({ searchWindowId: win.id });
}

chrome.windows.onRemoved.addListener(async (windowId) => {
  const { searchWindowId } = await chrome.storage.session.get("searchWindowId");
  if (searchWindowId === windowId) await chrome.storage.session.remove("searchWindowId");
});

// A second press while the window is still being opened or closed is dropped,
// so a fast double press never opens two search windows.
const toggleSearchOnce = singleFlight(toggleSearch);

const commands = { "open-search": (tab) => toggleSearchOnce(tab) };

chrome.commands.onCommand.addListener((command, tab) => {
  const n = favoriteIndex(command);
  const handler = commands[command];
  const run = n >= 0 ? () => openFavorite(n, tab) : handler && (() => handler(tab));
  if (!run) return;
  Promise.resolve()
    .then(run)
    .catch((err) => console.error("[arc-sidebar]", err));
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const map = await getLinks();
  if (map.bookmarkFor(tabId) === undefined) return;
  map.unlinkTab(tabId);
  await commit(map);
});

// Tabs restored with Cmd+Shift+T or "reopen window" get new ids: relink them.
chrome.tabs.onCreated.addListener(async (tab) => {
  const url = tab.url || tab.pendingUrl;
  if (!url) return;
  const [map, bookmarks] = await Promise.all([getLinks(), barBookmarks()]);
  if (map.linkByUrl({ id: tab.id, url }, bookmarks) !== undefined) await commit(map);
});

chrome.tabs.onReplaced.addListener(async (addedTabId, removedTabId) => {
  const map = await getLinks();
  if (map.bookmarkFor(removedTabId) === undefined) return;
  map.replaceTab(removedTabId, addedTabId);
  await commit(map);
});

// A bookmark deleted in the bookmark manager must not keep its tab hidden.
chrome.bookmarks.onRemoved.addListener(async (_id, removeInfo) => {
  const map = await getLinks();
  const ids = [];
  const walk = (node) => {
    ids.push(node.id);
    for (const c of node.children || []) walk(c);
  };
  walk(removeInfo.node);
  let changed = false;
  for (const id of ids) {
    const tabId = map.tabFor(id);
    if (tabId !== undefined) {
      map.unlinkTab(tabId);
      changed = true;
    }
  }
  if (changed) await commit(map);
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
