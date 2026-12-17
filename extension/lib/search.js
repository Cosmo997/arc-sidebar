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
