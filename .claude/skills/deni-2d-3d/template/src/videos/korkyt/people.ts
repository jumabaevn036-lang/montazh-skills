// KORKYT cast outfits (Oghuz steppe, IX-X c.): felt, wool, leather; no metal ornaments, no modern items.
import { Outfit, SKINS } from "./toon";

export const KORKYT: Outfit = {
  jacket: "#9c4f2c", dress: "#9c4f2c", trim: "#3a2a3a", belt: "#d9b25a", pants: "#4a3a30", boots: "#3a2a22",
  hat: "kalpak", beard: "#f2efe8", moustache: undefined, skin: "#e8c29a",
};
/** four grave diggers, one per side of the world: different felt caps and coats, same deadpan */
export const DIGGERS: Outfit[] = [
  { jacket: "#5b6b3a", pants: "#4a3a30", boots: "#3a2a22", hat: "borik", cap: "#7a2f2f", trim: "#6b4a2e", skin: SKINS[3], moustache: "#2a201a" },
  { jacket: "#7a5a3a", pants: "#3e3a44", boots: "#3a2a22", hat: "borik", cap: "#2f4f6a", trim: "#8a6a4a", skin: SKINS[1] },
  { jacket: "#4a5a7a", pants: "#3a3030", boots: "#2a2222", hat: "borik", cap: "#5a3a2a", trim: "#e8e0d0", skin: SKINS[2], moustache: "#3a2a1a" },
  { jacket: "#8a3b2e", pants: "#4a4030", boots: "#3a2a22", hat: "borik", cap: "#3a5a3a", trim: "#7a5a3a", skin: SKINS[3] },
];
