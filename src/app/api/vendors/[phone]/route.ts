import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DUTY_STALE_MS = 5 * 60 * 1000;

// GET /api/vendors/[phone] — public vendor card.
// Only APPROVED vendors are public. Exact coordinates are only shared
// while the vendor is on duty and recently pinged; a closed vendor's
// last location is not broadcast.
export async function GET(
  _req: NextRequest,
  { params }: { params: { phone: string } }
) {
  const vendor = await prisma.vendor.findUnique({
    where: { phone: params.phone },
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
      zone: { select: { name: true } },
    },
  });
  if (!vendor || vendor.verificationStatus !== "APPROVED") {
    return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
  }

  const onDuty =
    vendor.dutyActive &&
    vendor.lastPingAt != null &&
    Date.now() - vendor.lastPingAt.getTime() < DUTY_STALE_MS;

  return NextResponse.json({
    vendor: {
      ...vendor,
      dutyActive: onDuty,
      lat: onDuty ? vendor.lat : null,
      lng: onDuty ? vendor.lng : null,
    },
  });
}
