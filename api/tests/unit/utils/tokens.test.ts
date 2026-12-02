import {
  calculateSavingPercent,
  countImageTokens,
  countTextTokens,
  resizedDimensions,
} from "../../../src/utils/tokens";

describe("tokens", () => {
  it("keeps 1500x1000 and counts 1944 tokens (high resolution tier)", () => {
    expect(resizedDimensions(1500, 1000)).toEqual({ width: 1500, height: 1000 });
    expect(countImageTokens(1500, 1000)).toBe(1944);
  });

  it("reduces 3840x2160 to 2576x1449 with 4784 tokens", () => {
    const size = resizedDimensions(3840, 2160);
    expect(size).toEqual({ width: 2576, height: 1449 });
    expect(countImageTokens(size.width, size.height)).toBe(4784);
  });

  it("swaps axes for portrait images", () => {
    expect(resizedDimensions(2160, 3840)).toEqual({ width: 1449, height: 2576 });
  });

  it.each([
    [1920, 1080, 1456, 819],
    [1075, 1520, 924, 1307],
  ])("matches the standard tier reference for %ix%i", (w, h, rw, rh) => {
    expect(resizedDimensions(w, h, 1568, 1568)).toEqual({ width: rw, height: rh });
  });

  it("never returns a zero side for extreme proportions", () => {
    expect(resizedDimensions(100000, 1).height).toBe(1);
  });

  it("estimates text tokens", () => {
    expect(countTextTokens("")).toBe(0);
    expect(countTextTokens("Hello world")).toBe(2);
  });

  it("computes the saving percent, which may be zero or negative", () => {
    expect(calculateSavingPercent(1944, 590)).toBe(70);
    expect(calculateSavingPercent(100, 100)).toBe(0);
    expect(calculateSavingPercent(100, 150)).toBe(-50);
  });
});
