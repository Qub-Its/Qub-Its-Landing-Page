// Frame statistics over a whole run, without allocating per frame: histograms of 0.5 ms bins. Pure JS.
const BIN = 0.5, N = 1000;

export function createPerf() {
  const frame = new Uint32Array(N), script = new Uint32Array(N);
  let n = 0, total = 0, max = 0, sim = 0;
  const at = (h, share) => {
    let left = Math.ceil(n * share);
    for (let i = 0; i < N; i++) { left -= h[i]; if (left <= 0) return (i + 1) * BIN; }
    return N * BIN;
  };
  const bin = (ms) => Math.min(N - 1, Math.max(0, Math.floor(ms / BIN)));
  return {
    /** @param {number} frameMs @param {number} scriptMs whole callback @param {number} simMs input and simulation steps */
    add(frameMs, scriptMs, simMs) { frame[bin(frameMs)]++; script[bin(scriptMs)]++; n++; total += frameMs; sim += simMs; if (frameMs > max) max = frameMs; },
    reset() { frame.fill(0); script.fill(0); n = total = max = sim = 0; },
    read: () => (n ? { frames: n, seconds: total / 1000, fps: (1000 * n) / total, frameP50: at(frame, 0.5), frameP95: at(frame, 0.95), frameMax: max, scriptP95: at(script, 0.95), simMs: sim / n }
      : { frames: 0, seconds: 0, fps: 0, frameP50: 0, frameP95: 0, frameMax: 0, scriptP95: 0, simMs: 0 }),
  };
}
