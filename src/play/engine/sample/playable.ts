import type { PlayableModule } from "../../contracts";

const playable: PlayableModule = {
  mount(host, ctx) {
    const button = document.createElement("button");
    button.textContent = "Finish the sample";
    button.addEventListener("click", () => ctx.emit({ k: "playable.done", figures: { place: ctx.place } }));
    host.append(button);
    return { pause() {}, resume() {}, destroy() { host.replaceChildren(); } };
  },
};
export default playable;
