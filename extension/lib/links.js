import { normalizeUrl } from "./tree.js";

export class LinkMap {
  constructor(obj = {}) {
    this.map = new Map(Object.entries(obj).map(([k, v]) => [k, v]));
  }

  link(bookmarkId, tabId) {
    this.unlinkTab(tabId);
    this.map.set(bookmarkId, tabId);
  }

  unlinkTab(tabId) {
    for (const [b, t] of this.map) if (t === tabId) this.map.delete(b);
  }

  replaceTab(oldId, newId) {
    for (const [b, t] of this.map) if (t === oldId) this.map.set(b, newId);
  }

  tabFor(bookmarkId) {
    return this.map.get(bookmarkId);
  }

  bookmarkFor(tabId) {
    for (const [b, t] of this.map) if (t === tabId) return b;
    return undefined;
  }

  linkedTabIds() {
    return new Set(this.map.values());
  }

  toJSON() {
    return Object.fromEntries(this.map);
  }

  // Links a tab (e.g. one restored with Cmd+Shift+T) to the first unlinked
  // bookmark with the same normalized URL. Returns the bookmark id, if any.
  linkByUrl(tab, bookmarks) {
    if (!tab.url || this.bookmarkFor(tab.id) !== undefined) return undefined;
    const nu = normalizeUrl(tab.url);
    const b = bookmarks.find((b) => this.tabFor(b.id) === undefined && normalizeUrl(b.url) === nu);
    if (!b) return undefined;
    this.link(b.id, tab.id);
    return b.id;
  }

  static rebuild(tabs, bookmarks) {
    const m = new LinkMap();
    const used = new Set();
    for (const b of bookmarks) {
      const nb = normalizeUrl(b.url);
      const tab = tabs.find((t) => !used.has(t.id) && normalizeUrl(t.url ?? "") === nb);
      if (tab) {
        used.add(tab.id);
        m.link(b.id, tab.id);
      }
    }
    return m;
  }
}
