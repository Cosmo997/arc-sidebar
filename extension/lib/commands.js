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
