// Where things stand on the street. Shared by the painter and the scene.
export const WIDTH = 4200, GROUND = 606, WALK = 672, QUAY = 722;
export type District = 0 | 1 | 2 | 3;
export interface Building { door: string; x: number; w: number; h: number; sign: string; wall: [string, string]; roof: string; machine?: string; district: District }
export const STREET: Building[] = [
  { door: "17", x: 560, w: 470, h: 335, sign: "The fee house", wall: ["#c8765b", "#e09a72"], roof: "#2f6f6b", machine: "shortfall-fee", district: 0 },
  { door: "10", x: 1080, w: 330, h: 300, sign: "The exchange", wall: ["#d9b27a", "#f0cf98"], roof: "#7d3550", district: 0 },
  { door: "04", x: 1620, w: 480, h: 220, sign: "The granary", wall: ["#8fae8c", "#bdd0a2"], roof: "#b0533f", machine: "delivery-plan", district: 1 },
  { door: "06", x: 2150, w: 330, h: 310, sign: "The depots", wall: ["#7f6a9c", "#a98fb8"], roof: "#2f5a72", machine: "warehouses", district: 2 },
  { door: "05", x: 2670, w: 440, h: 345, sign: "The wafer works", wall: ["#b75a4b", "#d67d60"], roof: "#3f3357", district: 2 },
  { door: "03", x: 3240, w: 460, h: 362, sign: "The mint", wall: ["#dcc08c", "#f3dcae"], roof: "#2f6f6b", machine: "two-fits", district: 3 },
  { door: "21", x: 3770, w: 360, h: 240, sign: "The stadium", wall: ["#d98d86", "#efb3a2"], roof: "#8a5a1f", district: 3 },
];
export const LAMPS = [270, 850, 1310, 1910, 2390, 2950, 3520, 4010];
