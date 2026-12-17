export function normalizeUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("non-http");
    u.hash = "";
    let s = u.href;
    if (u.pathname.length > 0 && u.pathname.endsWith("/") && !u.search) s = s.slice(0, -1);
    else if (u.pathname.endsWith("/")) s = s.replace(/\/(\?)/, "$1");
    return s;
  } catch {
    return String(url).split("#")[0];
  }
}

export function splitBar(barNode, favoritesName = "Preferiti Arc") {
  const children = (barNode && barNode.children) || [];
  const favFolder = children.find((c) => c.children && c.title === favoritesName);
  const favorites = favFolder ? favFolder.children.filter((c) => c.url) : [];
  const pinned = children.filter((c) => c !== favFolder);
  return { favorites, pinned };
}

export function unpinnedTabs(tabs, linkedTabIds) {
  return tabs.filter((t) => !linkedTabIds.has(t.id));
}

// Every URL node under `nodes`, depth-first, in bookmark order.
export function flattenLinks(nodes) {
  const out = [];
  const walk = (n) => {
    if (n.url) out.push(n);
    for (const c of n.children || []) walk(c);
  };
  (nodes || []).forEach(walk);
  return out;
}
