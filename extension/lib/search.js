import { splitBar, flattenLinks } from "./tree.js";

// Entries for the quick search: unlinked open tabs, then favorites, then
// every pinned bookmark. A bookmark with a linked tab is listed once, as open.
export function buildEntries({ bar, tabs, links }) {
  const { favorites, pinned } = splitBar(bar);
  const bookmark = (section) => (b) => ({
    type: "bookmark",
    bookmarkId: b.id,
    section,
    title: b.title || b.url,
    url: b.url,
    open: links[b.id] !== undefined,
  });
  const marks = [
    ...favorites.map(bookmark("favorite")),
    ...flattenLinks(pinned).map(bookmark("pinned")),
  ];
  const shownTabs = new Set(marks.map((m) => links[m.bookmarkId]).filter((t) => t !== undefined));
  const tabEntries = tabs
    .filter((t) => !shownTabs.has(t.id))
    .map((t) => ({ type: "tab", tabId: t.id, title: t.title || t.url || "", url: t.url || "" }));
  return [...tabEntries, ...marks];
}

export function filterEntries(entries, query, limit = 50) {
  const words = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out = [];
  for (const e of entries) {
    if (out.length >= limit) break;
    const hay = (e.title + " " + e.url).toLowerCase();
    if (words.every((w) => hay.includes(w))) out.push(e);
  }
  return out;
}

// "https://www.figma.com/files" -> "figma.com"; non-web URLs keep scheme and host.
export function displayHost(url) {
  try {
    const u = new URL(url);
    if (u.protocol === "http:" || u.protocol === "https:") return u.hostname.replace(/^www\./, "");
    return u.protocol + "//" + u.host;
  } catch {
    return String(url || "");
  }
}

const SECTION_LABELS = { favorite: "Favorites", pinned: "Pinned" };

export function sectionLabel(entry) {
  return entry.type === "tab" ? "Open tabs" : SECTION_LABELS[entry.section];
}

const KEY_ACTIONS = { ArrowDown: "down", ArrowUp: "up", Enter: "choose", Escape: "close" };

// What a keydown does in the search window. Keys that belong to an IME
// composition (e.g. the Enter that confirms Japanese input) do nothing.
export function keyAction(ev) {
  if (ev.isComposing || ev.keyCode === 229) return null;
  return KEY_ACTIONS[ev.key] || null;
}

export function parseWindowId(search) {
  const raw = new URLSearchParams(search).get("windowId");
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}
