import test from "node:test";
import assert from "node:assert/strict";
import { favoriteIndex, favoriteAt } from "../extension/lib/commands.js";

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
