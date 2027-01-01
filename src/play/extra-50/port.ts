// SPDX-License-Identifier: MIT
import type { Deal } from "./case";

type Place = "deck" | "city" | "road";
const base = "/play/extra-50/media/";
const beat = .625;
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
  const music = new Audio();
  music.preload = "none";
  const layers = new Map<string, HTMLImageElement>();
  let reserved: HTMLCanvasElement | undefined;
  let place: Place = "deck", deal: Deal | undefined;
  let quiet = true, still = false, frame = 0, playing = false, paused = false;
  let anchor = performance.now(), offset = 0, last = 0;
  let w = 0, h = 0;
  let failure = () => {};

  function clock() {
    if (paused) return offset;
    return playing && !music.paused && !music.ended ? music.currentTime
      : offset + (performance.now() - anchor) / 1000;
  }
  function stop() {
    offset = clock();
    playing = false;
    music.pause();
    anchor = performance.now();
  }
  function sync() {
    if (quiet || paused) return;
    if (!music.src) music.src = base + "clockwork.m4a";
    music.currentTime = clock() % 20;
    void music.play().then(() => { playing = true; }).catch(error => {
      if (error.name !== "AbortError") { quiet = true; stop(); failure(); }
    });
  }
  music.onended = () => { offset = 20; anchor = performance.now(); playing = false; };
  function fetchLayer(id: string) {
    const img = new Image();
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
    const c = ctx;
    const city = place === "city", road = place === "road";
    const phone = w / h > 1.45;
    const s = Math.min(w / (phone ? 1020 : 880), h / (phone ? 685 : 828));
    const t = still ? (city ? 14 : road ? 16 : 0) : clock();
    const ticks = t / beat;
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
    const x = w * (road ? .7 : city ? .28 : .52);
    const y = h * (road ? .36 : city ? .28 : .32);
    const rim = (road ? 286 : city ? 725 : 470) * s;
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
    const motion = ease((t-5)/3.75);
    const truck = city ? 1.35 : road ? .4 : .96;
    const size = s * truck;
    const tx = road ? w*.72 : city ? w*.51 + (keep ? -.037*w : .5*w+size*325)*motion : w*.51;
    const ty = (road ? .57 : city ? .26 : .49)*h - .057*(tx - .5*w);
    const rail = (u: number) => ty - size*71 - .057*(u-tx);
    for (const [dy, ink, width] of [[0,"#0a1b2c",8],[4,"#9ac6cb",1.4]] as const) {
      c.strokeStyle = ink;
      c.lineWidth = Math.max(1,width*size);
      c.beginPath(); c.moveTo(0,rail(0)+dy*size); c.lineTo(w,rail(w)+dy*size); c.stroke();
    }
    const floor = h * (phone ? .85 : .84);
    const drop = city && keep ? ease((t-5)/5) : 0;
    const ly = ty+size*178 + (floor-61*size-ty-size*178)*drop;
    if (!road) {
      for (const sign of [-1,1]) {
        const dx = 135 * size * sign;
        const top = ty+76*size-.057*dx;
        const bottom = city && !keep ? top + 12*size : ly-47*size-.057*dx;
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
    const platform = (road ? 1480 : city ? 1180 : 965)*s;
    layer("landing",w*.64,floor+.053*platform,platform);
    if (city && keep) layer("load",tx,ly,385*size,drop*.055);
    if (place==="deck" && reserved) {
      c.drawImage(reserved,tx-192.5*size,ly-81*size,385*size,162*size);
    }
    const owl = (road ? 505 : city ? 230 : 279)*s;
    const ax = w*(road ? .38 : city ? .85 : .828);
    c.fillStyle="#071625b0"; c.beginPath(); c.ellipse(ax,floor+3,.27*owl,.034*owl,0,0,turn); c.fill();
    const pose = city && layers.has("look-5") && t >= 5.65 ? "look-5" : "clerk";
    layer(pose,ax,floor-owl*.45,owl);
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
    paint();
  }).observe(canvas);
  for (const name of ["harbour","pier","clock","tram","load","landing","clerk"]) fetchLayer(name);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { stop(); paused=true; }
    else { paused=false; anchor=performance.now(); if (offset<20) sync(); }
    redraw();
  });
  return {
    show(next: Place, choice?: Deal) {
      place=next; deal=choice;
      host.dataset.place=place;
      cargo.hidden=place!=="city";
      cargo.textContent=choice==="keep" ? "50 extra parts shipped" : "50 fees · No spares made";
      if (place==="city" && !layers.has("look-5")) fetchLayer("look-5");
      offset = place==="deck" ? 0 : place==="city" ? 5 : 15;
      anchor=performance.now();
      if (!quiet) { music.currentTime=offset; sync(); }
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
      host.dataset.motion=still ? "reduced" : "full";
      redraw();
    },
  };
}
