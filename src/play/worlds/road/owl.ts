// SPDX-License-Identifier: MIT
import { BEAT, sceneClock } from "../../clock";
import type { Motion, Running } from "../../contracts";

export interface OwlPose { x: number; y: number; scale?: number; face?: -1 | 1; time: number; flying?: boolean; speaking?: boolean; still?: boolean }

/** A small living owl. Its feet stand on (x, y) when it is not flying. */
export function drawOwl(g: CanvasRenderingContext2D, pose: OwlPose): void {
  const { x, y, scale = 1, face = 1, time, flying = false, speaking = false, still = false } = pose;
  const blink = !still && time % 4.3 < 0.13;
  const flap = flying ? Math.sin(time * 14) : 0;
  const tilt = still ? 0 : speaking ? 0.16 * Math.sin(time * 3) : flying ? 0 : Math.sin(time * 0.9) * 0.12;
  const oval = (colour: string, cx: number, cy: number, rx: number, ry: number, turn = 0) => {
    g.fillStyle = colour; g.beginPath(); g.ellipse(cx, cy, rx, ry, turn, 0, 7); g.fill();
  };
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.lineCap = "round";
  if (!flying) {
    g.strokeStyle = "#ff9a1c"; g.lineWidth = 2.6;
    for (const q of [-6, 6]) { g.beginPath(); g.moveTo(q, -5); g.lineTo(q, -1); g.moveTo(q - 3, 0); g.lineTo(q + 3, 0); g.stroke(); }
  } else {
    g.fillStyle = "#8a5230";
    for (const q of [-1, 1]) {
      g.beginPath(); g.moveTo(q * 12, -28);
      g.quadraticCurveTo(q * 38, -44 - flap * 14, q * 44, -24 - flap * 20);
      g.quadraticCurveTo(q * 30, -14 - flap * 6, q * 13, -14); g.fill();
    }
  }
  g.fillStyle = "#a8683c"; g.beginPath(); g.moveTo(-17, -32);
  g.quadraticCurveTo(-23, -4, 0, -3); g.quadraticCurveTo(23, -4, 17, -32); g.quadraticCurveTo(0, -50, -17, -32); g.fill();
  oval("#fff1d8", face * 1.5, -15, 11, 11);
  g.strokeStyle = "#c98a55"; g.lineWidth = 1.8;
  for (const [a, b] of [[-4, -19], [4, -19], [0, -14], [-4, -9], [4, -9]]) { g.beginPath(); g.arc(a + face * 1.5, b, 2.4, 0.2, 2.9); g.stroke(); }
  if (!flying) { oval("#8a5230", -16, -20, 5, 12, 0.2); oval("#8a5230", 16, -20, 5, 12, -0.2); }
  g.translate(0, -36);
  g.rotate(tilt);
  oval("#a8683c", 0, 0, 19, 15.5);
  g.beginPath(); g.moveTo(-17, -6); g.lineTo(-18, -20); g.lineTo(-6, -13); g.moveTo(17, -6); g.lineTo(18, -20); g.lineTo(6, -13); g.fill();
  oval("#fff1d8", -7.5, 1, 9, 9.5);
  oval("#fff1d8", 7.5, 1, 9, 9.5);
  for (const q of [-7, 7]) {
    if (blink) {
      g.strokeStyle = "#2a1160"; g.lineWidth = 2; g.beginPath(); g.moveTo(q - 4, 1); g.lineTo(q + 4, 1); g.stroke();
    } else {
      oval("#ffb31a", q, 0, 6.4, 6.4); oval("#1a0a40", q + face, 0, 4.3, 4.3); oval("#fff", q + face + 1.5, -1.7, 1.5, 1.5);
    }
  }
  g.fillStyle = "#ff9a1c"; g.beginPath(); g.moveTo(-3.5, 4); g.lineTo(3.5, 4); g.lineTo(0, speaking ? 12 : 10); g.fill();
  g.restore();
}

/** An owl on a page rather than in a scene. Ten frames a second is enough to look alive. */
export function perchOwl(motion: Motion, sound: { readonly beat: number | null }): Running & { element: HTMLCanvasElement } {
  const element = document.createElement("canvas");
  element.width = 144; element.height = 168;
  element.setAttribute("aria-hidden", "true");
  element.className = "owl";
  const g = element.getContext("2d");
  const clock = sceneClock(sound);
  const still = motion === "reduced";
  const paint = () => {
    if (!g) return;
    g.clearRect(0, 0, element.width, element.height);
    drawOwl(g, { x: 72, y: 160, scale: 2.5, time: clock.seconds(), still });
  };
  let timer = 0;
  const pause = () => { clock.pause(); clearInterval(timer); timer = 0; };
  const resume = () => { clock.resume(); if (!still && !timer) timer = window.setInterval(paint, 1000 * BEAT / 6); };
  paint();
  resume();
  return { element, pause, resume, destroy: pause };
}
