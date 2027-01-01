import type { WorldModule } from "../../contracts";

const world: WorldModule = {
  id: "deck",
  mount() {
    return { pause() {}, resume() {}, destroy() {} };
  },
};
export default world;
