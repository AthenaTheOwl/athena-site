// SPDX-License-Identifier: MIT
// Four-times oversampling, using a 24-tap Blackman-windowed sinc for each
// fractional phase. Include the original samples as the fourth phase.
export const phases = [0.25, 0.5, 0.75].map((phase) => {
  const taps = Array.from({ length: 24 }, (_, i) => {
    const t = Math.PI * (i - 11 - phase);
    return Math.sin(t) / t * (0.42 + 0.5 * Math.cos(t / 12) + 0.08 * Math.cos(t / 6));
  });
  const sum = taps.reduce((a, b) => a + b);
  return taps.map((x) => x / sum);
});

export function truePeak(buffer: Pick<AudioBuffer, "length" | "numberOfChannels" | "getChannelData">): number {
  let max = 0;
  const padded = new Float32Array(buffer.length + 24);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    padded.set(buffer.getChannelData(c), 12);
    for (let i = 0; i <= buffer.length; i++) {
      max = Math.max(max, Math.abs(padded[i + 11]));
      for (let p = 0; p < phases.length; p++) {
        const filter = phases[p];
        let sample = 0;
        for (let k = 0; k < filter.length; k++) sample += padded[i + k] * filter[k];
        max = Math.max(max, Math.abs(sample));
      }
    }
  }
  return 20 * Math.log10(max);
}
