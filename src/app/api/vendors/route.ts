import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authFromRequest, isDemoOtpMode } from "@/lib/auth";
import { haversineKm } from "@/lib/geo";
import {
  normalizeVendorInput,
  validateVendorPayload,
} from "@/lib/vendor-validation";
import { DEMO_VENDOR_PHONES, isSeededDemoVendor } from "@/lib/demo-vendors";

// A vendor who stops pinging (app closed, phone dead) is treated as
// closed after this long, even if dutyActive is still true in the DB.
const DUTY_STALE_MS = 5 * 60 * 1000;

function isFreshDuty(v: {
  phone: string;
  dutyActive: boolean;
  lastPingAt: Date | null;
}): boolean {
  // Seeded demo stalls have no phone pinging duty status; in demo mode
  // they are always treated as open. Real vendors (and demo stalls with
  // demo mode off) keep the stale-duty rule unchanged.
  if (isDemoOtpMode() && (isSeededDemoVendor(v.phone) || v.dutyActive)) return true;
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

  const demoExempt = isDemoOtpMode();
  const vendors = await prisma.vendor.findMany({
    where: {
      verificationStatus: "APPROVED",
      ...(category && category !== "ALL" ? { category } : {}),
      // AND-composed so the duty OR and the search OR cannot clobber
      // each other as duplicate keys.
      AND: [
        ...(dutyOnly
          ? [
              {
                OR: [
                  {
                    dutyActive: true,
                    lastPingAt: { gte: new Date(Date.now() - DUTY_STALE_MS) },
                  },
                  // Demo stalls stay discoverable in demo mode even
                  // though their seed-time ping goes stale.
                  ...(demoExempt
                    ? [
                        { phone: { in: [...DEMO_VENDOR_PHONES] } },
                        // Demo mode: vendors who registered and went on
                        // duty stay on the map (no phone pinging duty).
                        { dutyActive: true },
                      ]
                    : []),
                ],
              },
            ]
          : []),
        ...(q
          ? [
              {
                OR: [
                  { name: { contains: q, mode: "insensitive" as const } },
                  {
                    nameVernacular: {
                      contains: q,
                      mode: "insensitive" as const,
                    },
                  },
                  { category: { contains: q.toUpperCase() } },
                ],
              },
            ]
          : []),
      ],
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
      // Public business details only — ownerName and the exact stall
      // address stay private to the vendor/admin views.
      area: true,
      city: true,
      description: true,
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
      // Keep client-side stale checks consistent for exempt demo stalls.
      lastPingAt:
        demoExempt && (isSeededDemoVendor(v.phone) || v.dutyActive)
          ? new Date()
          : v.lastPingAt,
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
// Body: { name, category, ownerName?, nameVernacular?, upiId?, address?,
//         area?, city?, description?, lat?, lng?, zoneId? }
// name + category stay the only required fields (existing contract);
// every field that IS sent is trimmed and validated.
export async function POST(req: NextRequest) {
  const session = authFromRequest(req, "VENDOR");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { lat, lng, zoneId } = body;
  const input = normalizeVendorInput(body);

  const fieldErrors = validateVendorPayload(input);
  const firstError = Object.values(fieldErrors)[0];
  if (firstError) {
    return NextResponse.json({ error: firstError, fieldErrors }, { status: 400 });
  }

  // Coordinates must come as a finite pair — NaN previously slipped past
  // the range checks (all NaN comparisons are false) and crashed Prisma.
  const hasLat = lat !== undefined && lat !== null;
  const hasLng = lng !== undefined && lng !== null;
  if (
    hasLat !== hasLng ||
    (hasLat &&
      (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90 ||
        typeof lng !== "number" || !Number.isFinite(lng) || lng < -180 || lng > 180))
  ) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  if (zoneId !== undefined && zoneId !== null) {
    if (typeof zoneId !== "string" || !zoneId) {
      return NextResponse.json({ error: "Invalid zoneId" }, { status: 400 });
    }
    const zone = await prisma.vendingZone.findUnique({
      where: { id: zoneId },
      select: { id: true },
    });
    if (!zone) {
      return NextResponse.json({ error: "Unknown vending zone" }, { status: 400 });
    }
  }

  // Optional fields: absent from the body = leave unchanged on update
  // (undefined), present-but-empty = clear (null). This keeps older
  // clients from wiping fields they don't know about when re-registering.
  const optional = (key: string, value: string) =>
    key in body ? value || null : undefined;
  const data = {
    ownerName: optional("ownerName", input.ownerName),
    name: input.name,
    nameVernacular: optional("nameVernacular", input.nameVernacular),
    category: input.category,
    upiId: optional("upiId", input.upiId),
    address: optional("address", input.address),
    area: optional("area", input.area),
    city: optional("city", input.city),
    description: optional("description", input.description),
    lat: hasLat ? lat : undefined,
    lng: hasLng ? lng : undefined,
    zoneId: "zoneId" in body ? zoneId ?? null : undefined,
  };

  const existing = await prisma.vendor.findUnique({
    where: { phone: session.phone },
    select: { verificationStatus: true },
  });

  // Demo mode: registration is saved AND the stall goes live on the
  // customer map immediately (auto-approved, on duty at the pinned
  // location) so the full register → discover flow can be shown.
  // Real mode unchanged: PENDING until a municipal officer approves.
  const demoMode = isDemoOtpMode();
  const vendor = await prisma.vendor.upsert({
    where: { phone: session.phone },
    // Re-submitting an application sends it back for municipal review:
    // a REJECTED vendor previously stayed REJECTED with the old reason,
    // and an APPROVED vendor could change identity fields while keeping
    // the verified badge. Mirrors the document-replace rule.
    update: {
      ...data,
      ...(demoMode
        ? {
            verificationStatus: "APPROVED",
            rejectionReason: null,
            dutyActive: true,
            lastPingAt: new Date(),
          }
        : existing && existing.verificationStatus !== "PENDING"
          ? {
              verificationStatus: "PENDING",
              rejectionReason: null,
              dutyActive: false,
            }
          : {}),
    },
    create: {
      phone: session.phone,
      ...data,
      verificationStatus: demoMode ? "APPROVED" : "PENDING",
      ...(demoMode ? { dutyActive: true, lastPingAt: new Date() } : {}),
    },
  });
  return NextResponse.json(
    { vendor, liveOnMap: demoMode && vendor.verificationStatus === "APPROVED" },
    { status: 201 }
  );
}
