import { describe, expect, it } from "vitest";
import { buildUpiLink, isValidUpiId } from "@/lib/upi";

describe("isValidUpiId", () => {
  it("accepts typical UPI ids", () => {
    expect(isValidUpiId("9876543210@ybl")).toBe(true);
    expect(isValidUpiId("ramesh.chaat@okhdfcbank")).toBe(true);
    expect(isValidUpiId("shop-name@paytm")).toBe(true);
  });

  it("rejects malformed ids", () => {
    expect(isValidUpiId("")).toBe(false);
    expect(isValidUpiId("no-at-sign")).toBe(false);
    expect(isValidUpiId("@ybl")).toBe(false);
    expect(isValidUpiId("a@ybl")).toBe(false);
    expect(isValidUpiId("name@")).toBe(false);
    expect(isValidUpiId("name@y")).toBe(false);
    expect(isValidUpiId("name with spaces@ybl")).toBe(false);
  });
});

describe("buildUpiLink", () => {
  it("builds a generic upi:// link with payee and currency", () => {
    const link = buildUpiLink("generic", "9876543210@ybl", "Ramesh Chaat");
    expect(link.startsWith("upi://pay?")).toBe(true);
    const params = new URLSearchParams(link.split("?")[1]);
    expect(params.get("pa")).toBe("9876543210@ybl");
    expect(params.get("pn")).toBe("Ramesh Chaat");
    expect(params.get("cu")).toBe("INR");
    expect(params.get("am")).toBeNull();
  });

  it("uses app-specific schemes", () => {
    expect(buildUpiLink("gpay", "a@okaxis", "Shop")).toMatch(/^gpay:\/\/upi\/pay\?/);
    expect(buildUpiLink("phonepe", "a@ybl", "Shop")).toMatch(/^phonepe:\/\/pay\?/);
    expect(buildUpiLink("paytm", "a@paytm", "Shop")).toMatch(/^paytmmp:\/\/pay\?/);
  });

  it("includes a formatted amount only when positive", () => {
    const withAmount = buildUpiLink("generic", "a@ybl", "Shop", 50);
    expect(new URLSearchParams(withAmount.split("?")[1]).get("am")).toBe("50.00");

    const zero = buildUpiLink("generic", "a@ybl", "Shop", 0);
    expect(new URLSearchParams(zero.split("?")[1]).get("am")).toBeNull();
  });

  it("truncates long payee names and notes", () => {
    const link = buildUpiLink(
      "generic",
      "a@ybl",
      "A".repeat(40),
      undefined,
      "N".repeat(80)
    );
    const params = new URLSearchParams(link.split("?")[1]);
    expect(params.get("pn")).toHaveLength(25);
    expect(params.get("tn")).toHaveLength(50);
  });
});
