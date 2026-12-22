import { describe, expect, it } from "vitest";
import {
  DEMO_VENDOR_PHONES,
  SGBIT_DEMO_VENDOR_PHONES,
  isSeededDemoVendor,
} from "@/lib/demo-vendors";

describe("demo vendor allowlist", () => {
  it("has 8 SGBIT stalls with unique demo phones", () => {
    expect(SGBIT_DEMO_VENDOR_PHONES).toHaveLength(8);
    expect(new Set(DEMO_VENDOR_PHONES).size).toBe(DEMO_VENDOR_PHONES.length);
    for (const phone of SGBIT_DEMO_VENDOR_PHONES) {
      expect(phone).toMatch(/^91980000001[1-8]$/);
    }
  });

  it("recognises seeded demo vendors only", () => {
    expect(isSeededDemoVendor("919800000011")).toBe(true);
    expect(isSeededDemoVendor("919876543210")).toBe(false); // Ramesh demo removed
    expect(isSeededDemoVendor("919999999999")).toBe(false);
  });
});
