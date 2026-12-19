import { describe, expect, it } from "vitest";
import { createStabilityState, observeFrame, resetStability } from "./stability";

describe("hands-free stability", () => {
  it("captures a static cover once", () => {
    let state = createStabilityState();
    const hash = 1n;
    let captures = 0;
    for (let t = 0; t <= 2000; t += 100) {
      const result = observeFrame(state, { at: t, hash });
      state = result.state;
      if (result.shouldCapture) captures += 1;
    }
    expect(captures).toBe(1);
  });

  it("rearms after a meaningful cover change", () => {
    let state = createStabilityState();
    for (let t = 0; t <= 1000; t += 100) {
      state = observeFrame(state, { at: t, hash: 1n }).state;
    }
    let captures = 0;
    for (let t = 1100; t <= 2200; t += 100) {
      const result = observeFrame(state, { at: t, hash: 0xffffn });
      state = result.state;
      if (result.shouldCapture) captures += 1;
    }
    expect(captures).toBe(1);
  });

  it("can be reset for an intentional second copy", () => {
    let state = createStabilityState();
    for (let t = 0; t <= 1000; t += 100) {
      state = observeFrame(state, { at: t, hash: 1n }).state;
    }
    state = resetStability(state);
    let captures = 0;
    for (let t = 1100; t <= 2200; t += 100) {
      const result = observeFrame(state, { at: t, hash: 1n });
      state = result.state;
      if (result.shouldCapture) captures += 1;
    }
    expect(captures).toBe(1);
  });
});
