import { buildEntries, filterEntries, displayHost, sectionLabel, keyAction, parseWindowId } from "../lib/search.js";

const BAR_ID = "1";
const $q = document.getElementById("q");
const $results = document.getElementById("results");
// Set in init(): from the URL, or the last normal window if the page was opened by hand.
let windowId = parseWindowId(location.search);

let entries = [];
let shown = [];
let selected = -1;
let done = false;

function log(err) {
  console.error("[arc-sidebar]", err);
}

function faviconUrl(url) {
  return chrome.runtime.getURL("/_favicon/?pageUrl=" + encodeURIComponent(url || "") + "&size=32");
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function actionLabel(e) {
  if (e.type === "tab" || e.open) return "Switch to tab ↵";
  return "Open ↵";
}

function render() {
  const frag = document.createDocumentFragment();
  if (shown.length === 0) frag.appendChild(el("li", "empty", "No results"));
  let lastSection = null;
  shown.forEach((e, i) => {
    const label = sectionLabel(e);
    if (label !== lastSection) {
      frag.appendChild(el("li", "section", label));
      lastSection = label;
    }
    const li = el("li", i === selected ? "result selected" : "result");
    const icon = el("span", "icon");
    const img = el("img");
    img.src = faviconUrl(e.url);
    img.alt = "";
    icon.appendChild(img);
    li.append(icon, el("span", "title", e.title));
    if (e.type === "bookmark" && e.open) li.appendChild(el("span", "dot"));
    li.append(el("span", "host", displayHost(e.url)), el("span", "action", actionLabel(e)));
    li.title = e.url;
    li.addEventListener("mousedown", (ev) => ev.preventDefault()); // keep focus in the input
    li.addEventListener("mousemove", () => {
      if (selected !== i) {
        selected = i;
        render();
      }
    });
    li.addEventListener("click", () => {
      selected = i;
      choose();
    });
    frag.appendChild(li);
  });
  $results.replaceChildren(frag);
  $results.querySelector(".result.selected")?.scrollIntoView({ block: "nearest" });
}

function update() {
  shown = filterEntries(entries, $q.value);
  selected = shown.length ? 0 : -1;
  render();
}

function move(delta) {
  if (selected < 0) return;
  selected = Math.max(0, Math.min(shown.length - 1, selected + delta));
  render();
}

async function choose() {
  const e = shown[selected];
  if (!e || done) return;
  done = true;
  try {
    if (e.type === "tab") {
      await chrome.tabs.update(e.tabId, { active: true });
      await chrome.windows.update(windowId, { focused: true });
    } else {
      const res = await chrome.runtime.sendMessage({ type: "open", bookmarkId: e.bookmarkId, windowId });
      if (res && res.error) throw new Error(res.error);
    }
  } catch (err) {
    log(err);
  }
  window.close();
}

$q.addEventListener("input", update);
const KEY_HANDLERS = {
  down: () => move(1),
  up: () => move(-1),
  choose: () => choose(),
  close: () => window.close(),
};

document.addEventListener("keydown", (ev) => {
  const action = keyAction(ev);
  if (!action) return;
  ev.preventDefault();
  KEY_HANDLERS[action]();
});
window.addEventListener("blur", () => {
  if (!done) window.close();
});

async function init() {
  $q.focus();
  if (windowId === undefined) {
    windowId = (await chrome.windows.getLastFocused({ windowTypes: ["normal"] })).id;
  }
  let bar = null;
  try {
    [bar] = await chrome.bookmarks.getSubTree(BAR_ID);
  } catch {
    bar = null;
  }
  const [tabs, links] = await Promise.all([
    chrome.tabs.query({ windowId }),
    chrome.runtime.sendMessage({ type: "getLinks" }),
  ]);
  entries = buildEntries({
    bar,
    tabs: tabs.map((t) => ({ id: t.id, title: t.title, url: t.url || t.pendingUrl || "" })),
    links: links && !links.error ? links : {},
  });
  update();
}

init().catch((err) => {
  log(err);
  update(); // show "No results" rather than an empty window
});
