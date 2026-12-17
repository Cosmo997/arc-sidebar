const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

function webUrl(s) {
  try {
    const u = new URL(String(s || "").trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : undefined;
  } catch {
    return undefined;
  }
}

function anchorText(html) {
  const m = /<a\b[^>]*>([\s\S]*?)<\/a>/i.exec(html || "");
  if (!m) return "";
  return m[1]
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, k) => ENTITIES[k])
    .replace(/\s+/g, " ")
    .trim();
}

// A link dragged in from a page or the address bar: { url, title } with a
// http(s) url, or undefined. title is the link's text, or "" if unknown.
export function droppedLink({ uriList, html, text } = {}) {
  const first = String(uriList || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith("#"));
  const url = webUrl(first) || (first ? undefined : webUrl(text));
  if (!url) return undefined;
  return { url, title: anchorText(html) };
}
