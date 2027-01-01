import type { WorldModule } from "../../contracts";

const world: WorldModule = {
  id: "city",
  mount() {
    return { pause() {}, resume() {}, destroy() {} };
  },
};
export default world;
