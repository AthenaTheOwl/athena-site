import type { WorldId } from "../../contracts";
import { city } from "./city";
import { deck } from "./deck";
import { road } from "./road";
import type { Score } from "./shared";

export const SCORES: Record<WorldId, Score> = { deck, city, road };
export { LAYERS, type LayerName, type LayerScore } from "./shared";
