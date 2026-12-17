import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl, splitBar, unpinnedTabs } from "../extension/lib/tree.js";

const url = (id, u = `https://${id}.com/`) => ({ id, title: id, url: u });
const folder = (id, children) => ({ id, title: id, children });

test("normalizes urls", () => {
  assert.equal(normalizeUrl("HTTPS://Example.com/a/#x"), "https://example.com/a");
  assert.equal(normalizeUrl("https://x.com/"), "https://x.com");
});

test("normalizeUrl does not throw on odd input", () => {
  assert.equal(normalizeUrl(""), "");
  assert.equal(normalizeUrl("not a url#frag"), "not a url");
  assert.equal(typeof normalizeUrl("chrome://newtab"), "string");
  assert.equal(normalizeUrl("chrome://newtab#x"), "chrome://newtab");
});

test("splits favorites", () => {
  const A = url("A"), B = url("B"), C = url("C"), D = url("D");
  const work = folder("Work", [C]);
  const bar = { id: "1", children: [folder("Preferiti Arc", [A, B]), work, D] };
  const r = splitBar(bar);
  assert.deepEqual(r.favorites, [A, B]);
  assert.deepEqual(r.pinned, [work, D]);
});

test("missing favorites", () => {
  const D = url("D");
  assert.deepEqual(splitBar({ id: "1", children: [D] }), { favorites: [], pinned: [D] });
  assert.deepEqual(splitBar({ id: "1", children: [] }), { favorites: [], pinned: [] });
  assert.deepEqual(splitBar({ id: "1" }), { favorites: [], pinned: [] });
});

test("unpinned tabs", () => {
  const tabs = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(unpinnedTabs(tabs, new Set([2])).map((t) => t.id), [1, 3]);
});

test("flattenLinks walks folders", async () => {
  const { flattenLinks } = await import("../extension/lib/tree.js");
  const A = url("A"), C = url("C"), E = url("E"), D = url("D");
  const tree = [A, folder("W", [C, folder("Z", [E])]), D];
  assert.deepEqual(flattenLinks(tree), [A, C, E, D]);
  assert.deepEqual(flattenLinks([]), []);
});
