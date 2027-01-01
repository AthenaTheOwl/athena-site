import type { WorldModule } from "../../contracts";
import { askCall } from "../askCall";
import { createStage } from "../index";

// A plain scene that exercises every part of the engine. Used by tests and by local development only.
declare global { interface Window { __sample?: { frames: number; x: number } } }

const world: WorldModule = {
  id: "deck",
  mount(host, ctx) {
    const probe = (window.__sample = { frames: 0, x: 0 });
    const stage = createStage(host, {
      width: 2400,
      start: 300,
      groundAt: () => 720,
      update() { probe.frames += 1; probe.x = stage.walker.x; },
      layers: [
        { id: "sky", depth: 0, draw(g, view) { g.fillStyle = "#1b2340"; g.fillRect(0, 0, view.width, 900); } },
        { id: "hills", depth: 0.4, draw(g) {
          g.fillStyle = "#2c3a5e";
          for (let i = 0; i < 8; i += 1) { g.beginPath(); g.arc(i * 320, 760, 220, Math.PI, 0); g.fill(); }
        } },
        { id: "ground", depth: 1, draw(g) {
          g.fillStyle = "#3d3a33"; g.fillRect(0, 720, 2400, 180);
          g.fillStyle = "#ffd479";
          for (const x of [700, 1500]) g.fillRect(x - 30, 560, 60, 160);
        } },
        { id: "rain", depth: 1.2, effect: true, draw(g, view) {
          g.strokeStyle = "#9fb4d655";
          g.beginPath();
          for (let i = 0; i < 60; i += 1) {
            const x = view.x + ((i * 97) % view.width), y = (i * 53 + view.time * 700) % 900;
            g.moveTo(x, y); g.lineTo(x - 4, y + 22);
          }
          g.stroke();
        } },
      ],
      drawWalker(g, walker) { g.fillStyle = "#f2eee4"; g.fillRect(walker.x - 18, walker.y - 110, 36, 110); },
      owl: {
        name: "the owl",
        draw(g, at) { g.fillStyle = at.speaking ? "#ffd479" : "#b9a88a"; g.beginPath(); g.arc(at.x, at.y, 20, 0, 7); g.fill(); },
        hint: () => "The second post asks you a question.",
      },
      spots: [
        { id: "sign", x: 700, label: "Read the sign", use: async () => { await stage.ask({ speaker: "Sign", text: "This is a sample scene." }); } },
        { id: "call", x: 1500, label: "Make a call", use: async () => {
          const confirmed = await askCall(stage, {
            speaker: "Question", text: "Is this scene a sample?", confidence: true,
            choices: [{ id: "yes", label: "Yes, it is" }, { id: "no", label: "No, it is not" }],
          });
          if (!confirmed) return;
          const { choice, confidence } = confirmed;
          const outcome = choice === "yes" ? "right" : "wrong";
          ctx.state.record("page", { k: "call.made", subject: "job:sample", call: choice, confidence, outcome, figures: {}, doors: [] });
          ctx.sound.cue("call");
          stage.announce(outcome === "right" ? "Right. It is a sample." : "Wrong. It is a sample.");
        } },
      ],
    }, ctx);
    return stage;
  },
};
export default world;
