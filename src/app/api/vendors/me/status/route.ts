import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authFromRequest } from "@/lib/auth";
import { pointInPolygon } from "@/lib/geo";

function isValidLat(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= -90 && v <= 90;
}
function isValidLng(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= -180 && v <= 180;
}

// POST /api/vendors/me/status
// Body: { dutyActive: boolean, lat?: number, lng?: number }
// Turning duty ON requires valid coordinates so the no-vending-zone
// check can never be bypassed by omitting GPS.
export async function POST(req: NextRequest) {
  const session = authFromRequest(req, "VENDOR");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const { dutyActive, lat, lng } = body ?? {};
  if (typeof dutyActive !== "boolean") {
    return NextResponse.json({ error: "dutyActive (boolean) required" }, { status: 400 });
  }

  const hasCoords = lat !== undefined || lng !== undefined;
  if (hasCoords && (!isValidLat(lat) || !isValidLng(lng))) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }
  if (dutyActive && !hasCoords) {
    return NextResponse.json(
      { error: "Location is required to go on duty. Please allow GPS access." },
      { status: 400 }
    );
  }

  if (dutyActive && hasCoords) {
    const noVendingZones = await prisma.vendingZone.findMany({
      where: { type: "NO_VENDING" },
    });
    for (const zone of noVendingZones) {
      let polygon: [number, number][];
      try {
        const parsed = JSON.parse(zone.polygon);
        if (
          !Array.isArray(parsed) ||
          parsed.length < 3 ||
          !parsed.every(
            (p) =>
              Array.isArray(p) && p.length === 2 &&
              isValidLat(p[0]) && isValidLng(p[1])
          )
        ) {
          continue; // skip malformed zone rows instead of crashing
        }
        polygon = parsed as [number, number][];
      } catch {
        continue;
      }
      if (pointInPolygon([lat, lng], polygon)) {
        return NextResponse.json(
          { error: `You are inside a No-Vending Zone: ${zone.name}. Vending is not permitted here.` },
          { status: 403 }
        );
      }
    }
  }

  const vendor = await prisma.vendor.update({
    where: { phone: session.phone },
    data: {
      dutyActive,
      ...(hasCoords ? { lat, lng } : {}),
      ...(dutyActive ? { lastPingAt: new Date() } : {}),
    },
    select: { phone: true, dutyActive: true, lat: true, lng: true, lastPingAt: true },
  });
  return NextResponse.json({ vendor });
}
