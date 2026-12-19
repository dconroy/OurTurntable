export type FrameSample = {
  at: number;
  hash: bigint;
};

export type StabilityState = {
  armed: boolean;
  lastCaptureHash: bigint | null;
  stableSince: number | null;
  lastHash: bigint | null;
};

export function createStabilityState(): StabilityState {
  return { armed: true, lastCaptureHash: null, stableSince: null, lastHash: null };
}

export function observeFrame(
  state: StabilityState,
  sample: FrameSample,
  options?: { stableMs?: number; changeDistance?: number },
): { state: StabilityState; shouldCapture: boolean } {
  const stableMs = options?.stableMs ?? 800;
  const changeDistance = options?.changeDistance ?? 10;
  const next = { ...state };

  if (next.lastHash != null) {
    const moved = hamming(next.lastHash, sample.hash) > 6;
    if (moved) {
      next.stableSince = sample.at;
    } else if (next.stableSince == null) {
      next.stableSince = sample.at;
    }
  } else {
    next.stableSince = sample.at;
  }
  next.lastHash = sample.hash;

  const stableFor = next.stableSince == null ? 0 : sample.at - next.stableSince;
  const changedFromLastCapture =
    next.lastCaptureHash == null || hamming(next.lastCaptureHash, sample.hash) >= changeDistance;

  if (!next.armed && changedFromLastCapture) {
    next.armed = true;
  }

  const shouldCapture = next.armed && stableFor >= stableMs && changedFromLastCapture;
  if (shouldCapture) {
    next.armed = false;
    next.lastCaptureHash = sample.hash;
  }
  return { state: next, shouldCapture };
}

export function resetStability(state: StabilityState): StabilityState {
  return { ...state, armed: true, lastCaptureHash: null };
}

function hamming(a: bigint, b: bigint): number {
  let x = a ^ b;
  let count = 0;
  while (x > 0n) {
    count += Number(x & 1n);
    x >>= 1n;
  }
  return count;
}
