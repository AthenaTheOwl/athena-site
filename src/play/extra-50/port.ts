// SPDX-License-Identifier: MIT
import type { Deal } from "./case";
import { BEAT as beat, LOOP as duration, createClock } from "../clock";

type Place = "deck" | "city" | "road";
const base = "/play/extra-50/media/";
const turn = 2 * Math.PI;
const ease = (n: number) => {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
};

// The clock, hoist and score share a timeline. The soundtrack is optional.
// Reading and deciding never run on a timer.
export function makePort(host: HTMLElement) {
  const canvas = host.querySelector("canvas")!;
  const cargo = host.querySelector<HTMLElement>(".cargo")!;
  const ctx = canvas.getContext("2d", { alpha: false });
  const transport = createClock();
  const soft = document.createElement("canvas").getContext("2d", { alpha: false });
  const music = new Audio();
  music.preload = "none";
  const layers = new Map<string, HTMLImageElement>();
  const requested = new Set<string>();
  let reserved: HTMLCanvasElement | undefined;
  let place: Place = "deck", deal: Deal | undefined;
  let quiet = true, still = false, frame = 0, paused = document.hidden;
  let request = 0, startBeat = 0, last = 0, resumeMusic = false, returning = false;
  let w = 0, h = 0;
  let failure = () => {};

  if (paused) transport.pause();
  function stop() {
    ++request;
    transport.follow(null);
    music.pause();
  }
  function sync() {
    if (quiet || paused) { resumeMusic = !quiet; return; }
    if (!music.src) music.src = base + "clockwork.m4a";
    const id = ++request;
    const elapsed = transport.seconds();
    // A late unmute can start the score again without rewinding the shipment.
    const epoch = elapsed - (elapsed % duration);
    music.currentTime = elapsed - epoch;
    void music.play().then(() => {
      if (request === id) transport.follow(() => epoch + music.currentTime);
    }).catch(error => {
      if (request === id && error.name !== "AbortError") { quiet = true; stop(); failure(); }
    });
  }
  music.onended = () => { if (music.ended) transport.follow(null); };
  function fetchLayer(id: string) {
    if (requested.has(id)) return;
    requested.add(id);
    const img = new Image();
    img.onerror = () => { requested.delete(id); };
    img.onload = () => {
      layers.set(id,img);
      if (id==="load") {
        // WebKit does not implement canvas filter on every device. Tint the
        // unsigned reservation once, without touching the signed layer.
        const copy=document.createElement("canvas");
        copy.width=img.width; copy.height=img.height;
        const brush=copy.getContext("2d");
        if (brush) {
          brush.drawImage(img,0,0);
          const pixels=brush.getImageData(0,0,img.width,img.height);
          const rgb=pixels.data;
          for (let n=0; n<rgb.length; n+=4) {
            const l=rgb[n]*.24+rgb[n+1]*.65+rgb[n+2]*.11;
            rgb[n]=l*.78; rgb[n+1]=l*.94; rgb[n+2]=l;
          }
          brush.putImageData(pixels,0,0);
          reserved=copy;
        }
      }
      paint();
    };
    img.src = base + id + ".webp";
  }
  function paint() {
    if (!ctx || !w || !h) return;
    const city = place === "city", road = place === "road";
    // On the receipt the distant rail is deliberately out of focus. Draw it
    // small and upsample once, leaving the foreground at device resolution.
    let c = road && soft ? soft : ctx;
    const phone = w / h > 1.45;
    const s = Math.min(w / (phone ? 1020 : 880), h / (phone ? 685 : 828));
    const ticks = still ? startBeat + 6 : transport.seconds() / beat;
    const local = road && !returning ? 6 : ticks - startBeat;
    const phase = ticks % 1;
    const angle = (Math.floor(ticks) + .52 * phase + .48 * ease(phase * 3)) * turn / 60;
    function layer(id: string, x: number, y: number, width: number, rotation = 0, alpha = 1) {
      const img = layers.get(id);
      if (!img) return;
      const height = width * img.naturalHeight / img.naturalWidth;
      c.save();
      c.translate(x,y);
      c.globalAlpha = alpha;
      if (rotation) c.rotate(rotation);
      c.drawImage(img,-width/2,-height/2,width,height);
      c.restore();
    }
    c.fillStyle = "#081625";
    c.fillRect(0,0,w,h);
    const sky = layers.get("harbour");
    if (sky) c.drawImage(sky, 565,0,1035,900,0,0,w,h);
    // The city is seen from under the lift. The road faces back across the water.
    const x = w * (road ? .3 : city ? .28 : .52);
    const y = h * (road ? .38 : city ? .28 : .32);
    const rim = (road ? 404 : city ? 725 : 470) * s;
    const haze = c.createRadialGradient(x,y,0,x,y,rim*.89);
    haze.addColorStop(0,road ? "#c5eced82" : city ? "#cee4d743" : "#67eaf12a");
    haze.addColorStop(1,road ? "#1234575a" : city ? "#031123b0" : "#08162744");
    c.fillStyle = haze;
    c.fillRect(0,0,w,h);
    layer("pier",x,y+rim*.289,rim*.97,0,city ? .4 : .9);
    layer("clock",x,y,rim,angle,city ? .56 : .94);
    const tri = Math.max(5,8*s);
    c.fillStyle = "#f6f4e8";
    c.beginPath();
    c.moveTo(x-tri,y-rim*.51-tri);
    c.lineTo(x+tri,y-rim*.51-tri);
    c.lineTo(x,y-rim*.51+tri);
    c.fill();

    const keep = deal === "keep";
    if (city) {
      const waiting = local < (keep ? 5 : 2);
      if (cargo.hidden !== waiting) cargo.hidden = waiting;
    }
    // Keep the direction of travel across the cut. Only the disputed fifty
    // hang below the cab. The ordinary order travels on either contract.
    const truck = city ? 1.35 : road ? .58 : .96;
    const size = s * truck;
    const travel = .54*w + size*295;
    const dispatch = deal ? ease((local-.7)/3.3) : 0;
    const tx = road ? w*.36 - travel*ease(local/2.4)
      : city ? w*.49 + travel*(1-ease((local+.8)/2.8))
      : w*.49 - travel*dispatch;
    const ty = (road ? .44 : city ? .26 : .46)*h - .057*(tx - .5*w);
    const rail = (u: number) => ty - size*71 - .057*(u-tx);
    for (const [dy, ink, width] of [[0,"#0a1b2c",8],[4,"#9ac6cb",1.4]] as const) {
      c.strokeStyle = ink;
      c.lineWidth = Math.max(1,width*size);
      c.beginPath(); c.moveTo(0,rail(0)+dy*size); c.lineTo(w,rail(w)+dy*size); c.stroke();
    }
    const floor = h * (phone ? .85 : .84);
    const drop = city && keep ? ease((local-2)/3.5) : 0;
    const ly = ty+size*178 + (floor-61*size-ty-size*178)*drop;
    if (!road) {
      for (const sign of [-1,1]) {
        const dx = 135 * size * sign;
        const top = ty+76*size-.057*dx;
        const bottom = deal && !keep ? top + 12*size : ly-47*size-.057*dx;
        c.beginPath(); c.moveTo(tx+dx,top); c.lineTo(tx+dx,bottom);
        c.strokeStyle="#071423"; c.lineWidth=4*size; c.stroke();
        c.strokeStyle="#97b5b8"; c.lineWidth=size; c.stroke();
      }
    }
    if (road || city) {
      const light = c.createLinearGradient(0,0,0,h);
      light.addColorStop(0,road ? "#08162525" : "#0412228f");
      light.addColorStop(.69,road ? "#9acfd12a" : "#03152398");
      light.addColorStop(1,"#07111cbd");
      c.fillStyle=light; c.fillRect(0,0,w,h);
    }
    layer("tram",tx,ty,583*size);
    if (road) {
      if (soft) {
        ctx.drawImage(soft.canvas,0,0,w,h);
        c=ctx;
      }
      const owl = Math.min(w*.965,h*1.18);
      const step = 1 + Math.round(4*ease(local-1));
      const pose = layers.has("look-"+step) ? step : layers.has("look-5") ? 5 : 1;
      layer("look-"+pose, w*(phone ? .69 : .653), h*.45 + owl*.175, owl);
    } else {
      const platform = (city ? 1180 : 965)*s;
      layer("landing",w*.59,floor+.053*platform,platform);
      if (keep) layer("load",tx,ly,385*size,drop*.055);
      if (!deal && reserved) {
        c.drawImage(reserved,tx-192.5*size,ly-81*size,385*size,162*size);
      }
      if (!city) {
        const owl=249*s, ax=w*.838;
        c.fillStyle="#071625b0";
        c.beginPath(); c.ellipse(ax,floor,.27*owl,.034*owl,0,0,turn); c.fill();
        layer("clerk",ax,floor-owl*.666,owl);
      }
    }
    const foot = c.createLinearGradient(0,h*.88,0,h);
    foot.addColorStop(0,"#08162500"); foot.addColorStop(1,"#081625de");
    c.fillStyle=foot; c.fillRect(0,0,w,h);
  }
  function loop(now: number) {
    if (still || paused || !ctx) { frame = 0; return; }
    if (now - last >= 1000/60-1) { paint(); last=now; }
    frame = requestAnimationFrame(loop);
  }
  function redraw() {
    cancelAnimationFrame(frame);
    paint();
    if (!still && !paused) frame=requestAnimationFrame(loop);
  }
  new ResizeObserver(() => {
    w=canvas.clientWidth; h=canvas.clientHeight;
    const dpr=Math.min(devicePixelRatio || 1,1.75);
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    ctx?.setTransform(dpr,0,0,dpr,0,0);
    if (soft && w && h) {
      soft.canvas.width=Math.ceil(w*.42); soft.canvas.height=Math.ceil(h*.42);
      soft.setTransform(soft.canvas.width/w,0,0,soft.canvas.height/h,0,0);
    }
    paint();
  }).observe(canvas);
  for (const name of ["harbour","pier","clock","tram"]) fetchLayer(name);
  function poses() {
    fetchLayer("look-5");
    if (!still && (place==="city" || returning)) for (let i=1;i<5;i++) fetchLayer("look-"+i);
  }
  document.addEventListener("visibilitychange", () => {
    paused=document.hidden;
    if (paused) {
      resumeMusic=!quiet && !music.paused;
      stop();
      transport.pause();
    } else {
      transport.resume();
      if (resumeMusic) sync();
    }
    redraw();
  });
  return {
    mark: transport.mark,
    show(next: Place, choice?: Deal) {
      // On a direct visit there is no departing freight to look back at.
      returning = next==="road" && place==="city";
      place=next; deal=choice;
      host.dataset.place=place;
      cargo.hidden=place!=="city";
      cargo.textContent=choice==="keep" ? "50 extra parts shipped" : "50 fees · No spares made";
      if (place!=="road") {
        for (const name of ["load","landing","clerk"]) fetchLayer(name);
      }
      if (place==="city" || place==="road") poses();
      stop();
      startBeat = place==="deck" ? (choice ? 8 : 0) : place==="city" ? 16 : 24;
      transport.seek(startBeat*beat);
      if (!quiet) sync();
      redraw();
    },
    sound(on: boolean, volume: number, onError: () => void) {
      failure=onError;
      quiet=!on;
      music.volume=volume;
      if (on) sync(); else stop();
    },
    motion(reduced: boolean) {
      still=reduced;
      if (place==="road") poses();
      host.dataset.motion=still ? "reduced" : "full";
      redraw();
    },
  };
}
