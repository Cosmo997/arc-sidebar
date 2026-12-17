import test from "node:test";
import assert from "node:assert/strict";
import { droppedLink } from "../extension/lib/drop.js";

test("reads the url from text/uri-list", () => {
  assert.deepEqual(droppedLink({ uriList: "https://figma.com/files\r\n" }), { url: "https://figma.com/files", title: "" });
});

test("skips uri-list comments and takes the first url", () => {
  const uriList = "# comment\r\nhttps://a.com/\r\nhttps://b.com/";
  assert.equal(droppedLink({ uriList }).url, "https://a.com/");
});

test("falls back to text/plain when it is a url", () => {
  assert.equal(droppedLink({ text: "  https://x.com/page " }).url, "https://x.com/page");
  assert.equal(droppedLink({ text: "just some words" }), undefined);
});

test("takes the title from the dragged link's text", () => {
  const html = '<meta charset="utf-8"><a href="https://x.com/">Tom &amp; <b>Jerry</b></a>';
  assert.equal(droppedLink({ uriList: "https://x.com/", html }).title, "Tom & Jerry");
});

test("rejects non-web urls", () => {
  for (const url of ["javascript:alert(1)", "chrome-extension://abc/_favicon/?x", "data:text/plain,hi", "file:///etc/passwd"]) {
    assert.equal(droppedLink({ uriList: url }), undefined, url);
  }
});

test("nothing dropped", () => {
  assert.equal(droppedLink({}), undefined);
});
