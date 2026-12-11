import { describe, expect, it } from "@jest/globals";
import { estimateWalkingCalories } from "../steps.utils";

describe("estimateWalkingCalories", () => {
  it("estimates ~0.04 kcal/step at 70kg reference weight", () => {
    expect(estimateWalkingCalories(5000, 70)).toBe(200);
    expect(estimateWalkingCalories(10000)).toBe(400);
  });

  it("scales proportionally with body weight", () => {
    expect(estimateWalkingCalories(5000, 87.5)).toBe(250);
  });

  it("returns 0 for non-positive or invalid step counts", () => {
    expect(estimateWalkingCalories(0, 70)).toBe(0);
    expect(estimateWalkingCalories(-100, 70)).toBe(0);
  });
});
