import { describe, expect, it } from "vitest";
import {
  formatIndianPhone,
  normalizeVendorInput,
  requiredDocTypes,
  validateOwnerName,
  validateVendorPayload,
  validateVendorRegistration,
} from "@/lib/vendor-validation";

const valid = {
  ownerName: "Ramesh Kumar",
  name: "Ramesh Chaat Bhandar",
  nameVernacular: "रमेश चाट भंडार",
  category: "CHAAT",
  upiId: "9876543210@ybl",
  address: "Near bus stand",
  area: "Shivajinagar",
  city: "Belagavi",
  description: "Fresh chaat made to order",
};

describe("validateVendorRegistration (form rules)", () => {
  it("accepts a complete application", () => {
    expect(validateVendorRegistration(valid)).toEqual({});
  });

  it("requires owner name, area and city", () => {
    const errors = validateVendorRegistration({
      ...valid,
      ownerName: " ",
      area: "",
      city: "",
    });
    expect(errors.ownerName).toBeTruthy();
    expect(errors.area).toBeTruthy();
    expect(errors.city).toBeTruthy();
  });

  it("rejects unknown categories and malformed UPI IDs", () => {
    const errors = validateVendorRegistration({
      ...valid,
      category: "SPACESHIPS",
      upiId: "not a upi id",
    });
    expect(errors.category).toBeTruthy();
    expect(errors.upiId).toBeTruthy();
  });

  it("allows optional fields to be empty", () => {
    expect(
      validateVendorRegistration({
        ...valid,
        nameVernacular: "",
        upiId: "",
        address: "",
        description: "",
      })
    ).toEqual({});
  });

  it("enforces length limits", () => {
    const errors = validateVendorRegistration({
      ...valid,
      name: "x".repeat(81),
      description: "y".repeat(241),
    });
    expect(errors.name).toBeTruthy();
    expect(errors.description).toBeTruthy();
  });
});

describe("validateVendorPayload (API contract)", () => {
  it("still accepts the legacy name + category only payload", () => {
    const input = normalizeVendorInput({ name: "Old Client Stall", category: "FOOD" });
    expect(validateVendorPayload(input)).toEqual({});
  });

  it("validates new fields when they are sent", () => {
    const input = normalizeVendorInput({
      name: "Stall",
      category: "FOOD",
      ownerName: "R2D2",
      upiId: "bad@@upi",
    });
    const errors = validateVendorPayload(input);
    expect(errors.ownerName).toBeTruthy();
    expect(errors.upiId).toBeTruthy();
  });

  it("normalizes non-strings and trims whitespace", () => {
    const input = normalizeVendorInput({
      name: "  Padded Stall  ",
      category: "FOOD",
      nameVernacular: 42,
      upiId: null,
    });
    expect(input.name).toBe("Padded Stall");
    expect(input.nameVernacular).toBe("");
    expect(input.upiId).toBe("");
  });
});

describe("validateOwnerName", () => {
  it("accepts Indian names with dots and hyphens", () => {
    expect(validateOwnerName("A. R. Rahman")).toBeUndefined();
    expect(validateOwnerName("Mary-Anne D'Souza")).toBeUndefined();
    expect(validateOwnerName("रमेश कुमार")).toBeUndefined();
  });

  it("rejects digits and too-short names", () => {
    expect(validateOwnerName("Ramesh123")).toBeTruthy();
    expect(validateOwnerName("Ra")).toBeTruthy();
    expect(validateOwnerName("")).toBeTruthy();
  });
});

describe("requiredDocTypes", () => {
  it("requires FSSAI only for food categories", () => {
    expect(requiredDocTypes("FOOD")).toEqual(["AADHAAR", "FSSAI"]);
    expect(requiredDocTypes("CHAAT")).toEqual(["AADHAAR", "FSSAI"]);
    expect(requiredDocTypes("VEGETABLES")).toEqual(["AADHAAR"]);
    expect(requiredDocTypes("")).toEqual(["AADHAAR"]);
  });
});

describe("formatIndianPhone", () => {
  it("formats stored E.164-without-plus numbers", () => {
    expect(formatIndianPhone("919876543210")).toBe("+91 98765 43210");
    expect(formatIndianPhone("12345")).toBe("+12345");
  });
});
