import { describe, expect, it } from "vitest";
import { formatDistance, haversineKm, pointInPolygon } from "@/lib/geo";

describe("haversineKm", () => {
  it("returns 0 for the same point", () => {
    expect(haversineKm(12.9716, 77.5946, 12.9716, 77.5946)).toBe(0);
  });

  it("computes a known distance (Bengaluru to Chennai, ~290 km)", () => {
    const km = haversineKm(12.9716, 77.5946, 13.0827, 80.2707);
    expect(km).toBeGreaterThan(280);
    expect(km).toBeLessThan(300);
  });

  it("is symmetric", () => {
    const a = haversineKm(28.6139, 77.209, 19.076, 72.8777);
    const b = haversineKm(19.076, 72.8777, 28.6139, 77.209);
    expect(a).toBeCloseTo(b, 10);
  });
});

describe("formatDistance", () => {
  it("formats sub-kilometre distances in metres", () => {
    expect(formatDistance(0.25)).toBe("250 m");
    expect(formatDistance(0)).toBe("0 m");
  });

  it("formats kilometre distances with one decimal", () => {
    expect(formatDistance(1)).toBe("1.0 km");
    expect(formatDistance(12.34)).toBe("12.3 km");
  });
});

describe("pointInPolygon", () => {
  // Square around a Bengaluru neighbourhood: [lat, lng] corners.
  const square: [number, number][] = [
    [12.97, 77.59],
    [12.97, 77.6],
    [12.98, 77.6],
    [12.98, 77.59],
  ];

  it("detects a point inside the polygon", () => {
    expect(pointInPolygon([12.975, 77.595], square)).toBe(true);
  });

  it("detects points outside the polygon", () => {
    expect(pointInPolygon([12.96, 77.595], square)).toBe(false);
    expect(pointInPolygon([12.975, 77.61], square)).toBe(false);
    expect(pointInPolygon([13.5, 78.5], square)).toBe(false);
  });

  it("handles a triangle", () => {
    const triangle: [number, number][] = [
      [0, 0],
      [0, 10],
      [10, 0],
    ];
    expect(pointInPolygon([2, 2], triangle)).toBe(true);
    expect(pointInPolygon([8, 8], triangle)).toBe(false);
  });
});
