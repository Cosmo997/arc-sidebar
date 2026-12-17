import test from "node:test";
import assert from "node:assert/strict";
import { favoriteIndex, favoriteAt, singleFlight } from "../extension/lib/commands.js";

const url = (id) => ({ id, title: id, url: `https://${id}.com/` });
const folder = (id, children) => ({ id, title: id, children });

test("favoriteIndex parses", () => {
  assert.equal(favoriteIndex("open-favorite-1"), 0);
  assert.equal(favoriteIndex("open-favorite-9"), 8);
});

test("favoriteIndex rejects", () => {
  for (const c of ["open-favorite-0", "open-favorite-10", "open-search", "", undefined]) {
    assert.equal(favoriteIndex(c), -1, String(c));
  }
});

const A = url("A"), B = url("B"), D = url("D");
const bar = { id: "1", children: [folder("Preferiti Arc", [A, folder("X", [url("Y")]), B]), D] };

test("favoriteAt picks by position", () => {
  assert.equal(favoriteAt(bar, 0), A);
  assert.equal(favoriteAt(bar, 1), B);
});

test("favoriteAt out of range", () => {
  assert.equal(favoriteAt(bar, 2), undefined);
  assert.equal(favoriteAt({ id: "1", children: [D] }, 0), undefined);
  assert.equal(favoriteAt(null, 0), undefined);
});

test("singleFlight ignores calls while one is running", async () => {
  let calls = 0;
  let release;
  const f = singleFlight(() => { calls++; return new Promise((r) => (release = r)); });
  const first = f();
  const second = f();
  assert.equal(calls, 1);
  release();
  await first;
  await second;
  const third = f();
  assert.equal(calls, 2);
  release();
  await third;
});

test("singleFlight recovers after a rejection", async () => {
  let calls = 0;
  const f = singleFlight(async () => { calls++; throw new Error("boom"); });
  await assert.rejects(f());
  await assert.rejects(f());
  assert.equal(calls, 2);
});
