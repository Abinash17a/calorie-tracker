import { describe, expect, it } from "@jest/globals";

import { getLocalDateString } from "../daily-goal.repository";

describe("getLocalDateString", () => {
  it("zero-pads single-digit months and days", () => {
    expect(getLocalDateString(new Date(2026, 0, 5, 23, 59, 59))).toBe(
      "2026-01-05",
    );
  });

  it("formats double-digit months and days accurately", () => {
    expect(getLocalDateString(new Date(2026, 11, 11, 0, 0, 0))).toBe(
      "2026-12-11",
    );
  });

  it("preserves local calendar date near midnight boundaries", () => {
    const startOfDay = new Date(2026, 5, 1, 0, 0, 1);
    const endOfDay = new Date(2026, 5, 1, 23, 59, 59);
    expect(getLocalDateString(startOfDay)).toBe("2026-06-01");
    expect(getLocalDateString(endOfDay)).toBe("2026-06-01");
  });
});
