import { NextRequest, NextResponse } from "next/server";
import { issueToken, verifyOtp } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const PHONE_RE = /^91[6-9][0-9]{9}$/;
const ROLES = ["VENDOR", "CUSTOMER", "ADMIN"];

// POST /api/auth/verify — verify OTP, get bearer token
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const { phone, code, role } = body ?? {};

  if (
    typeof phone !== "string" ||
    !PHONE_RE.test(phone) ||
    typeof code !== "string" ||
    !/^[0-9]{6}$/.test(code) ||
    !ROLES.includes(role)
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const ok = await verifyOtp(phone, code, role);
  if (!ok) {
    return NextResponse.json({ error: "Invalid or expired OTP" }, { status: 401 });
  }

  // An OTP proves control of a phone number, not that the person is a
  // municipal admin. Admin tokens are only issued to numbers that exist
  // in the Admin table.
  if (role === "ADMIN") {
    const admin = await prisma.admin.findUnique({ where: { phone } });
    if (!admin) {
      return NextResponse.json(
        { error: "This number is not authorised for the admin portal" },
        { status: 403 }
      );
    }
  }

  // Auto-provision customer accounts on first login.
  if (role === "CUSTOMER") {
    await prisma.customer.upsert({
      where: { phone },
      update: {},
      create: { phone },
    });
  }

  const token = issueToken(phone, role);
  const vendor =
    role === "VENDOR"
      ? await prisma.vendor.findUnique({ where: { phone } })
      : null;

  return NextResponse.json({
    token,
    role,
    isNewVendor: role === "VENDOR" && !vendor,
  });
}
