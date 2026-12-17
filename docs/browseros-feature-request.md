What problem does this solve? (describe the problem you're experiencing)
* Users coming from Arc keep their whole set of saved sites in the sidebar and open or close them without losing them. Today BrowserOS has two separate concepts: vertical tabs with Chromium pinned tabs, which stay open all the time, and a separate bookmarks side panel. There is no place where your saved links and your open tabs live together. Arc is in maintenance mode, so many of its users are looking for an alternative.

How are you working around this today? (your current solution or workaround)
* Pinning a few tabs, which stay open permanently, and opening the bookmarks side panel separately for everything else.

What's your proposed solution? (how should BrowserOS address this?)
* Add an Arc-style "pinned" section to the vertical tab sidebar, where pinned items are persistent bookmarks rather than open tabs:
  * **Favorites row** at the top: icon-only tiles for a handful of sites.
  * **Pinned section** below it: a folder tree that is backed by bookmarks (for example, the bookmarks bar folder). Folders can be expanded and collapsed.
    * Clicking a pinned item opens it in a tab, or focuses its tab if it is already open.
    * Pinned items that are open are highlighted.
    * Closing the tab of a pinned item keeps the item in the sidebar. It goes back to its saved URL when you open it again.
    * Dragging a tab into the pinned section creates a bookmark there. Dragging it out removes the bookmark.
  * **Today section** at the bottom: regular open tabs, as the vertical tab strip shows them now.

Additional context (optional - add screenshots, examples, or other helpful details)
* Related: #1703 (Arc-style interface theme, which is about the visual theme; this request is about the pinned and bookmarks behavior) and #1493 (icon-only bookmarks and hover-to-expand vertical tabs).

---
Thanks for sharing your idea! We love hearing how we can make BrowserOS better. ✨
