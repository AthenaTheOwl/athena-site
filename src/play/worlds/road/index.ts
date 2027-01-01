import type { WorldModule } from "../../contracts";

const world: WorldModule = {
  id: "road",
  mount() {
    return { pause() {}, resume() {}, destroy() {} };
  },
};
export default world;
