import { splitBar } from "./tree.js";

const FAVORITE_RE = /^open-favorite-([1-9])$/;

// "open-favorite-3" -> 2; any other command -> -1.
export function favoriteIndex(command) {
  const m = FAVORITE_RE.exec(command || "");
  return m ? Number(m[1]) - 1 : -1;
}

export function favoriteAt(barNode, n, favoritesName = "Preferiti Arc") {
  return splitBar(barNode, favoritesName).favorites[n];
}

// Wraps an async fn so calls made while one is still running are dropped
// (they resolve with the running call's result).
export function singleFlight(fn) {
  let running = null;
  return (...args) => {
    if (!running) {
      // The async wrapper calls fn right away and turns a throw into a rejection.
      running = (async () => fn(...args))().finally(() => (running = null));
    }
    return running;
  };
}
