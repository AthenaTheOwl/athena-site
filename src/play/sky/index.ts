import type { PanelModule } from "../contracts";

const panel: PanelModule = {
  mount() {
    return { pause() {}, resume() {}, destroy() {} };
  },
};
export default panel;
