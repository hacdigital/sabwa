/** Jeda percobaan ulang eksponensial (ms) dengan batas atas dan jitter ±10%. attempt dimulai dari 1. */
export function backoffDelayMs(attempt: number, baseMs = 60_000, capMs = 3_600_000, rng: () => number = Math.random): number {
  const raw = Math.min(capMs, baseMs * 2 ** Math.max(0, attempt - 1));
  const jitter = 1 + (rng() * 0.2 - 0.1);
  return Math.round(raw * jitter);
}
