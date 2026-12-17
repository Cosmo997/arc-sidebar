import test from "node:test";
import assert from "node:assert/strict";
import { buildEntries, filterEntries, displayHost, sectionLabel, keyAction, parseWindowId } from "../extension/lib/search.js";

const bm = (id, title = id, u = `https://${id.toLowerCase()}.com/`) => ({ id, title, url: u });
const folder = (id, children) => ({ id, title: id, children });
const F = bm("F"), P = bm("P");
const bar = { id: "1", children: [folder("Preferiti Arc", [F]), folder("W", [P])] };
const tabs = [
  { id: 1, title: "One", url: "https://one.com/" },
  { id: 2, title: "Two", url: "https://two.com/" },
];
const key = (e) => (e.type === "tab" ? `tab ${e.tabId}` : `${e.section} ${e.bookmarkId}`);

test("orders tabs, favorites, pinned", () => {
  const e = buildEntries({ bar, tabs, links: {} });
  assert.deepEqual(e.map(key), ["tab 1", "tab 2", "favorite F", "pinned P"]);
});

test("linked tab appears once", () => {
  const e = buildEntries({ bar, tabs, links: { P: 2 } });
  assert.deepEqual(e.map(key), ["tab 1", "favorite F", "pinned P"]);
  assert.equal(e.find((x) => x.bookmarkId === "P").open, true);
  assert.equal(e.find((x) => x.bookmarkId === "F").open, false);
});

test("stale link keeps the tab", () => {
  const e = buildEntries({ bar, tabs, links: { "999": 1 } });
  assert.ok(e.some((x) => x.type === "tab" && x.tabId === 1));
});

test("null bar gives only tabs", () => {
  assert.deepEqual(buildEntries({ bar: null, tabs, links: {} }).map(key), ["tab 1", "tab 2"]);
});

test("untitled entries", () => {
  const X = { id: "X", title: "", url: "https://x.com/" };
  const e = buildEntries({ bar: { id: "1", children: [X] }, tabs: [{ id: 3, title: "", url: "https://t.com/" }], links: {} });
  assert.equal(e.find((x) => x.bookmarkId === "X").title, "https://x.com/");
  assert.equal(e.find((x) => x.tabId === 3).title, "https://t.com/");
  assert.equal(filterEntries(e, "x.com").length, 1);
});

const named = (title, url = "https://example.com/") => ({ type: "tab", tabId: title, title, url });

test("matches all words, any case", () => {
  const e = [named("GitHub Pull Requests"), named("GitLab")];
  assert.deepEqual(filterEntries(e, "git pull").map((x) => x.title), ["GitHub Pull Requests"]);
  assert.deepEqual(filterEntries(e, "  GITLAB ").map((x) => x.title), ["GitLab"]);
});

test("matches url", () => {
  assert.equal(filterEntries([named("Docs", "https://developer.chrome.com/")], "chrome").length, 1);
});

test("no match", () => {
  assert.deepEqual(filterEntries([named("Docs")], "zzz"), []);
});

test("empty query and limit", () => {
  const e = Array.from({ length: 60 }, (_, i) => named("t" + i));
  assert.equal(filterEntries(e, "").length, 50);
  assert.deepEqual(filterEntries(e, "", 5), e.slice(0, 5));
});

test("displayHost shows the bare domain", () => {
  assert.equal(displayHost("https://www.figma.com/files/recent"), "figma.com");
  assert.equal(displayHost("https://mail.google.com/"), "mail.google.com");
  assert.equal(displayHost("chrome://extensions/"), "chrome://extensions");
  assert.equal(displayHost("not a url"), "not a url");
  assert.equal(displayHost(""), "");
});

test("sectionLabel names each group", () => {
  assert.equal(sectionLabel({ type: "tab" }), "Open tabs");
  assert.equal(sectionLabel({ type: "bookmark", section: "favorite" }), "Favorites");
  assert.equal(sectionLabel({ type: "bookmark", section: "pinned" }), "Pinned");
});

test("keyAction maps keys", async () => {
  assert.equal(keyAction({ key: "ArrowDown" }), "down");
  assert.equal(keyAction({ key: "ArrowUp" }), "up");
  assert.equal(keyAction({ key: "Enter" }), "choose");
  assert.equal(keyAction({ key: "Escape" }), "close");
  assert.equal(keyAction({ key: "a" }), null);
});

test("keyAction ignores keys during IME composition", async () => {
  assert.equal(keyAction({ key: "Enter", isComposing: true }), null);
  assert.equal(keyAction({ key: "Escape", isComposing: true }), null);
  assert.equal(keyAction({ key: "Process", keyCode: 229 }), null);
});

test("parseWindowId reads a valid id only", async () => {
  assert.equal(parseWindowId("?windowId=42"), 42);
  assert.equal(parseWindowId(""), undefined);
  assert.equal(parseWindowId("?windowId="), undefined);
  assert.equal(parseWindowId("?windowId=abc"), undefined);
  assert.equal(parseWindowId("?windowId=-1"), undefined);
});
