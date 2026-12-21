import { describe, expect, it } from "vitest";
import { CATEGORIES, categoryInfo } from "@/lib/categories";

describe("CATEGORIES", () => {
  it("has unique ids", () => {
    const ids = CATEGORIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every category has an icon and English/Hindi labels", () => {
    for (const c of CATEGORIES) {
      expect(c.icon.length).toBeGreaterThan(0);
      expect(c.en.length).toBeGreaterThan(0);
      expect(c.hi.length).toBeGreaterThan(0);
    }
  });
});

describe("categoryInfo", () => {
  it("returns the matching category", () => {
    expect(categoryInfo("CHAAT").en).toBe("Chaat");
    expect(categoryInfo("VEGETABLES").hi).toBe("सब्ज़ी");
  });

  it("falls back gracefully for unknown ids", () => {
    const info = categoryInfo("ELECTRONICS");
    expect(info.id).toBe("OTHER");
    expect(info.en).toBe("ELECTRONICS");
  });
});
