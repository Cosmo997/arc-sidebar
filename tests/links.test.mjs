import test from "node:test";
import assert from "node:assert/strict";
import { LinkMap } from "../extension/lib/links.js";

test("link and lookup", () => {
  const m = new LinkMap();
  m.link("b1", 5);
  assert.equal(m.tabFor("b1"), 5);
  assert.equal(m.bookmarkFor(5), "b1");
  assert.deepEqual([...m.linkedTabIds()], [5]);
});

test("relinking a tab drops old link", () => {
  const m = new LinkMap();
  m.link("b1", 5);
  m.link("b2", 5);
  assert.equal(m.tabFor("b1"), undefined);
  assert.equal(m.tabFor("b2"), 5);
});

test("unlinkTab", () => {
  const m = new LinkMap();
  m.link("b1", 5);
  m.unlinkTab(5);
  assert.equal(m.tabFor("b1"), undefined);
  assert.equal(m.bookmarkFor(5), undefined);
});

test("replaceTab", () => {
  const m = new LinkMap();
  m.link("b1", 5);
  m.replaceTab(5, 9);
  assert.equal(m.tabFor("b1"), 9);
  assert.equal(m.bookmarkFor(5), undefined);
});

test("roundtrip toJSON", () => {
  const m = new LinkMap();
  m.link("b1", 5);
  m.link("b2", 6);
  const copy = new LinkMap(JSON.parse(JSON.stringify(m)));
  assert.deepEqual(copy.toJSON(), { b1: 5, b2: 6 });
});

test("rebuild normalizes urls", () => {
  const m = LinkMap.rebuild(
    [{ id: 1, url: "https://Example.com/a/#x" }],
    [{ id: "b1", url: "https://example.com/a" }]
  );
  assert.equal(m.tabFor("b1"), 1);
});

test("duplicate urls", () => {
  const bms = [{ id: "b1", url: "https://x.com/" }, { id: "b2", url: "https://x.com" }];
  const one = LinkMap.rebuild([{ id: 1, url: "https://x.com/" }], bms);
  assert.equal(one.tabFor("b1"), 1);
  assert.equal(one.tabFor("b2"), undefined);
  const two = LinkMap.rebuild([{ id: 1, url: "https://x.com/" }, { id: 2, url: "https://x.com/#y" }], bms);
  assert.equal(two.tabFor("b1"), 1);
  assert.equal(two.tabFor("b2"), 2);
});

test("linkByUrl links a restored tab to the first unlinked matching bookmark", () => {
  const bms = [{ id: "b1", url: "https://x.com" }, { id: "b2", url: "https://x.com/" }, { id: "b3", url: "https://y.com" }];
  const m = new LinkMap({ b1: 5 });
  assert.equal(m.linkByUrl({ id: 7, url: "https://X.com/#z" }, bms), "b2");
  assert.equal(m.tabFor("b2"), 7);
  assert.equal(m.tabFor("b1"), 5);
  assert.equal(m.linkByUrl({ id: 8, url: "https://x.com" }, bms), undefined);
  assert.equal(m.linkByUrl({ id: 5, url: "https://y.com" }, bms), undefined, "already linked tab stays");
  assert.equal(m.tabFor("b1"), 5);
  assert.equal(m.linkByUrl({ id: 9, url: "" }, bms), undefined);
});
