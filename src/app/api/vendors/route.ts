import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authFromRequest } from "@/lib/auth";
import { haversineKm } from "@/lib/geo";
import { isValidUpiId } from "@/lib/upi";

// A vendor who stops pinging (app closed, phone dead) is treated as
// closed after this long, even if dutyActive is still true in the DB.
const DUTY_STALE_MS = 5 * 60 * 1000;

function isFreshDuty(v: { dutyActive: boolean; lastPingAt: Date | null }): boolean {
  return (
    v.dutyActive &&
    v.lastPingAt != null &&
    Date.now() - v.lastPingAt.getTime() < DUTY_STALE_MS
  );
}

// GET /api/vendors?lat=&lng=&radiusKm=&category=&q=&dutyOnly=true
// Public discovery: APPROVED vendors only. When coordinates are given,
// only vendors inside radiusKm are returned — no silent fallback to
// vendors in another city.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const latRaw = sp.get("lat");
  const lngRaw = sp.get("lng");
  const radiusRaw = sp.get("radiusKm");
  const category = sp.get("category");
  const q = sp.get("q")?.trim();
  const dutyOnly = sp.get("dutyOnly") !== "false";

  const hasCoords = latRaw !== null || lngRaw !== null;
  const lat = latRaw === null ? NaN : Number(latRaw);
  const lng = lngRaw === null ? NaN : Number(lngRaw);
  if (
    hasCoords &&
    (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lng) || lng < -180 || lng > 180)
  ) {
    return NextResponse.json({ error: "Invalid lat/lng" }, { status: 400 });
  }
  const radiusKm = radiusRaw === null ? 5 : Number(radiusRaw);
  if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 50) {
    return NextResponse.json(
      { error: "radiusKm must be between 0 and 50" },
      { status: 400 }
    );
  }

  const vendors = await prisma.vendor.findMany({
    where: {
      verificationStatus: "APPROVED",
      ...(dutyOnly
        ? {
            dutyActive: true,
            lastPingAt: { gte: new Date(Date.now() - DUTY_STALE_MS) },
          }
        : {}),
      ...(category && category !== "ALL" ? { category } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { nameVernacular: { contains: q, mode: "insensitive" as const } },
              { category: { contains: q.toUpperCase() } },
            ],
          }
        : {}),
    },
    // Explicit public fields only. phone stays because cards/map use it
    // as the profile link and call target; it is a business contact the
    // vendor publishes by registering. Nothing else internal leaks.
    select: {
      phone: true,
      name: true,
      nameVernacular: true,
      category: true,
      verificationStatus: true,
      upiId: true,
      lat: true,
      lng: true,
      rating: true,
      ratingCount: true,
      dutyActive: true,
      lastPingAt: true,
      zone: { select: { name: true, type: true } },
    },
  });

  const results = vendors
    .filter((v) => !hasCoords || (v.lat != null && v.lng != null))
    .map((v) => ({
      ...v,
      dutyActive: isFreshDuty(v),
      distanceKm:
        hasCoords && v.lat != null && v.lng != null
          ? haversineKm(lat, lng, v.lat, v.lng)
          : null,
    }))
    .filter((v) => !hasCoords || (v.distanceKm != null && v.distanceKm <= radiusKm))
    .sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));

  return NextResponse.json({ count: results.length, vendors: results });
}

// POST /api/vendors — register a new vendor profile (requires VENDOR token)
export async function POST(req: NextRequest) {
  const session = authFromRequest(req, "VENDOR");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const { name, nameVernacular, category, upiId, lat, lng, zoneId } = body ?? {};
  if (typeof name !== "string" || !name.trim() || typeof category !== "string" || !category) {
    return NextResponse.json({ error: "name and category are required" }, { status: 400 });
  }
  if (
    (lat !== undefined && lat !== null &&
      (typeof lat !== "number" || lat < -90 || lat > 90)) ||
    (lng !== undefined && lng !== null &&
      (typeof lng !== "number" || lng < -180 || lng > 180))
  ) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }
  if (upiId && (typeof upiId !== "string" || !isValidUpiId(upiId))) {
    return NextResponse.json({ error: "Invalid UPI ID" }, { status: 400 });
  }

  const vendor = await prisma.vendor.upsert({
    where: { phone: session.phone },
    update: { name, nameVernacular, category, upiId, lat, lng, zoneId },
    create: {
      phone: session.phone,
      name,
      nameVernacular,
      category,
      upiId,
      lat,
      lng,
      zoneId,
      verificationStatus: "PENDING",
    },
  });
  return NextResponse.json({ vendor }, { status: 201 });
}
