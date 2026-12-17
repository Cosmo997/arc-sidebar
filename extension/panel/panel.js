import { splitBar, unpinnedTabs } from "../lib/tree.js";
import { LinkMap } from "../lib/links.js";
import { droppedLink } from "../lib/drop.js";

const BAR_ID = "1";
const FAVORITES_NAME = "Preferiti Arc";
const TAB_MIME = "application/x-arc-sidebar-tab";

const $favorites = document.getElementById("favorites");
const $pinned = document.getElementById("pinned");
const $tabs = document.getElementById("tabs");

let windowId;
let expanded = new Set();

async function send(msg) {
  const res = await chrome.runtime.sendMessage(msg);
  if (res && res.error) throw new Error(res.error);
  return res;
}

function act(promise) {
  Promise.resolve(promise).catch((err) => console.error("[arc-sidebar]", err));
}

function faviconUrl(url) {
  return chrome.runtime.getURL("/_favicon/?pageUrl=" + encodeURIComponent(url || "") + "&size=32");
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function favicon(url) {
  const img = el("img", "favicon");
  img.src = faviconUrl(url);
  img.alt = "";
  img.draggable = false;
  return img;
}

function closeButton(onClick) {
  const btn = el("button", "close", "\u00d7");
  btn.title = "Close tab";
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

// Accepts tabs dragged from this panel and links dragged from a page or the
// address bar. getTarget is called at drop time and returns the message fields
// that say where the bookmark goes: { parentId } or { favorites: true }.
function makeDropTarget(node, getTarget) {
  node.addEventListener("dragover", (e) => {
    const types = e.dataTransfer.types;
    const isTab = types.includes(TAB_MIME);
    if (!isTab && !types.includes("text/uri-list")) return;
    e.preventDefault();
    e.stopPropagation();
    if (isTab) e.dataTransfer.dropEffect = "link";
    node.classList.add("drop");
  });
  node.addEventListener("dragleave", (e) => {
    if (!node.contains(e.relatedTarget)) node.classList.remove("drop");
  });
  node.addEventListener("drop", (e) => {
    node.classList.remove("drop");
    const dt = e.dataTransfer;
    const target = getTarget();
    const tabId = Number(dt.getData(TAB_MIME));
    if (tabId) {
      e.preventDefault();
      e.stopPropagation();
      act(send({ type: "pinTab", tabId, ...target }));
      return;
    }
    const link = droppedLink({
      uriList: dt.getData("text/uri-list"),
      html: dt.getData("text/html"),
      text: dt.getData("text/plain"),
    });
    if (!link) return;
    e.preventDefault();
    e.stopPropagation();
    act(send({ type: "pinUrl", ...link, ...target }));
  });
}

// A link dropped anywhere else would make Chromium load it in the panel itself.
// Drop zones stop propagation, so these only see drags over the rest of the panel.
document.addEventListener("dragover", (e) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = "none";
});
document.addEventListener("drop", (e) => e.preventDefault());

function openBookmark(bookmarkId) {
  act(send({ type: "open", bookmarkId, windowId }));
}

function closeBookmark(bookmarkId) {
  act(send({ type: "close", bookmarkId }));
}

function setExpanded(id, on) {
  if (on) expanded.add(id);
  else expanded.delete(id);
  act(chrome.storage.local.set({ expanded: [...expanded] }));
}

// state: { links: LinkMap, activeTabId }
function linkState(node, state) {
  const tabId = state.links.tabFor(node.id);
  const cls = [];
  if (tabId !== undefined) cls.push("open");
  if (tabId !== undefined && tabId === state.activeTabId) cls.push("active");
  return { tabId, cls };
}

function renderFavorites(favFolder, state) {
  // Always shown, so there is somewhere to drop the first favorite: the
  // worker creates the folder on that first drop.
  const frag = document.createDocumentFragment();
  const items = favFolder ? favFolder.children.filter((c) => c.url) : [];
  for (const node of items) {
    const { tabId, cls } = linkState(node, state);
    const tile = el("div", ["tile", ...cls].join(" "));
    tile.title = node.title || node.url;
    tile.appendChild(favicon(node.url));
    if (tabId !== undefined) tile.appendChild(closeButton(() => closeBookmark(node.id)));
    tile.addEventListener("click", () => openBookmark(node.id));
    frag.appendChild(tile);
  }
  if (items.length === 0) frag.appendChild(el("div", "hint", "Drop tabs or links here for Favorites"));
  $favorites.replaceChildren(frag);
  $favorites.hidden = false;
}

function renderNode(node, state) {
  if (node.url) {
    const { tabId, cls } = linkState(node, state);
    const row = el("div", ["row", "link", ...cls].join(" "));
    row.title = node.url;
    row.appendChild(favicon(node.url));
    row.appendChild(el("span", "title", node.title || node.url));
    if (tabId !== undefined) row.appendChild(closeButton(() => closeBookmark(node.id)));
    row.addEventListener("click", () => openBookmark(node.id));
    return row;
  }

  const isOpen = expanded.has(node.id);
  const wrap = el("div", "folder-wrap");
  const row = el("div", "row folder" + (isOpen ? " expanded" : ""));
  row.appendChild(el("span", "chevron"));
  row.appendChild(el("span", "title", node.title || "Untitled"));
  row.addEventListener("click", () => {
    setExpanded(node.id, !expanded.has(node.id));
    scheduleRender();
  });
  makeDropTarget(row, () => ({ parentId: node.id }));
  wrap.appendChild(row);

  if (isOpen) {
    const kids = el("div", "children");
    for (const child of node.children || []) kids.appendChild(renderNode(child, state));
    if (!node.children || node.children.length === 0) kids.appendChild(el("div", "empty", "Empty"));
    wrap.appendChild(kids);
  }
  return wrap;
}

function renderPinned(pinned, state) {
  const frag = document.createDocumentFragment();
  for (const node of pinned) frag.appendChild(renderNode(node, state));
  $pinned.replaceChildren(frag);
}

function renderTabs(tabs, state) {
  const frag = document.createDocumentFragment();
  for (const tab of tabs) {
    const row = el("div", "row tab" + (tab.active ? " active" : ""));
    row.draggable = true;
    row.title = tab.url || "";
    row.appendChild(favicon(tab.url || tab.pendingUrl));
    row.appendChild(el("span", "title", tab.title || tab.url || "New Tab"));
    row.appendChild(closeButton(() => act(chrome.tabs.remove(tab.id))));
    row.addEventListener("click", () => act(chrome.tabs.update(tab.id, { active: true })));
    row.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData(TAB_MIME, String(tab.id));
      e.dataTransfer.effectAllowed = "link";
    });
    frag.appendChild(row);
  }
  if (tabs.length === 0) frag.appendChild(el("div", "empty", "No other tabs"));
  $tabs.replaceChildren(frag);
}

function collectIds(nodes, out = new Set()) {
  for (const n of nodes) {
    out.add(n.id);
    if (n.children) collectIds(n.children, out);
  }
  return out;
}

let renderSeq = 0;

async function render() {
  const seq = ++renderSeq;
  let bar = null;
  try {
    [bar] = await chrome.bookmarks.getSubTree(BAR_ID);
  } catch {
    bar = null;
  }
  const [linksObj, tabs] = await Promise.all([
    send({ type: "getLinks" }),
    chrome.tabs.query({ windowId }),
  ]);
  if (seq !== renderSeq) return; // a newer render is in flight

  const { pinned } = splitBar(bar, FAVORITES_NAME);
  const favFolder = ((bar && bar.children) || []).find(
    (c) => c.children && c.title === FAVORITES_NAME
  );

  // Ignore links whose bookmark is no longer in the bar (deleted or moved out).
  const barIds = collectIds((bar && bar.children) || []);
  const links = new LinkMap(
    Object.fromEntries(Object.entries(linksObj || {}).filter(([b]) => barIds.has(b)))
  );
  const activeTab = tabs.find((t) => t.active);
  const state = { links, activeTabId: activeTab && activeTab.id };

  renderFavorites(favFolder, state);
  renderPinned(pinned, state);
  renderTabs(unpinnedTabs(tabs, links.linkedTabIds()), state);
}

// Re-rendering replaces the DOM: never do it mid-click or mid-drag, or the
// mouseup/drop lands on a detached node. Defer until the pointer is released.
let timer = null;
let pointerDown = false;
let dragging = false;
let pending = false;
function scheduleRender() {
  if (pointerDown || dragging) {
    pending = true;
    return;
  }
  clearTimeout(timer);
  timer = setTimeout(() => act(render()), 50);
}
function release() {
  if (!pointerDown && !dragging && pending) {
    pending = false;
    scheduleRender();
  }
}
const later = (fn) => () => setTimeout(fn, 0); // let click/drop handlers run first
document.addEventListener("pointerdown", () => (pointerDown = true), true);
document.addEventListener("pointerup", later(() => { pointerDown = false; release(); }), true);
document.addEventListener("pointercancel", () => { pointerDown = false; release(); }, true);
document.addEventListener("dragstart", () => (dragging = true), true);
document.addEventListener("dragend", later(() => { dragging = false; release(); }), true);

const VISIBLE_TAB_FIELDS = ["title", "url", "favIconUrl", "pinned"];
function onTabUpdated(_tabId, changeInfo, tab) {
  if (tab.windowId !== windowId) return;
  if (VISIBLE_TAB_FIELDS.some((k) => k in changeInfo)) scheduleRender();
}

async function init() {
  windowId = (await chrome.windows.getCurrent()).id;
  const { expanded: stored } = await chrome.storage.local.get("expanded");
  expanded = new Set(Array.isArray(stored) ? stored : []);

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "linksChanged") scheduleRender();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.expanded) {
      expanded = new Set(changes.expanded.newValue || []);
      scheduleRender();
    }
  });
  for (const ev of ["onCreated", "onRemoved", "onActivated", "onMoved", "onAttached", "onDetached"]) {
    chrome.tabs[ev].addListener(scheduleRender);
  }
  chrome.tabs.onUpdated.addListener(onTabUpdated);
  for (const ev of ["onCreated", "onRemoved", "onChanged", "onMoved", "onChildrenReordered", "onImportEnded"]) {
    chrome.bookmarks[ev].addListener(scheduleRender);
  }
  makeDropTarget($favorites, () => ({ favorites: true }));
  await render();
}

act(init());
