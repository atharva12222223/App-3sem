import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authFromRequest } from "@/lib/auth";
import { signDocuments } from "@/lib/document-access";
import {
  normalizeVendorInput,
  validateVendorPayload,
  VendorRegistrationInput,
} from "@/lib/vendor-validation";

// GET /api/vendors/me — own profile incl. documents & verification state
export async function GET(req: NextRequest) {
  const session = authFromRequest(req, "VENDOR");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const vendor = await prisma.vendor.findUnique({
    where: { phone: session.phone },
    include: { documents: true, zone: true },
  });
  if (vendor) vendor.documents = signDocuments(vendor.documents);
  return NextResponse.json({ vendor });
}

// PATCH /api/vendors/me — update own editable fields (partial).
// Only fields present in the body change; each is validated with the
// same rules as registration (previously anything was written verbatim,
// e.g. an empty name or a malformed UPI ID, and bad JSON crashed with 500).
const EDITABLE_FIELDS = [
  "ownerName",
  "name",
  "nameVernacular",
  "category",
  "upiId",
  "address",
  "area",
  "city",
  "description",
] as const;

export async function PATCH(req: NextRequest) {
  const session = authFromRequest(req, "VENDOR");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const present = EDITABLE_FIELDS.filter((key) => key in body);
  const hasZone = "zoneId" in body;
  if (present.length === 0 && !hasZone) {
    return NextResponse.json({ error: "No editable fields provided" }, { status: 400 });
  }
  for (const key of present) {
    if (body[key] !== null && typeof body[key] !== "string") {
      return NextResponse.json({ error: `${key} must be a string` }, { status: 400 });
    }
  }

  // Validate the merged shape: required-field rules apply to name/category
  // only when they are being changed, format rules to everything sent.
  const input = normalizeVendorInput(body);
  const probe: VendorRegistrationInput = {
    ...input,
    name: present.includes("name") ? input.name : "unchanged",
    category: present.includes("category") ? input.category : "OTHER",
  };
  const fieldErrors = validateVendorPayload(probe);
  for (const key of Object.keys(fieldErrors) as (keyof VendorRegistrationInput)[]) {
    if (!present.includes(key as (typeof EDITABLE_FIELDS)[number])) {
      delete fieldErrors[key];
    }
  }
  const firstError = Object.values(fieldErrors)[0];
  if (firstError) {
    return NextResponse.json({ error: firstError, fieldErrors }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  for (const key of present) {
    // Optional fields may be cleared with ""/null; name/category may not
    // (validation above already rejects empty values for those).
    data[key] = input[key] || null;
  }
  if (hasZone) {
    if (body.zoneId !== null && typeof body.zoneId !== "string") {
      return NextResponse.json({ error: "Invalid zoneId" }, { status: 400 });
    }
    if (body.zoneId) {
      const zone = await prisma.vendingZone.findUnique({
        where: { id: body.zoneId },
        select: { id: true },
      });
      if (!zone) {
        return NextResponse.json({ error: "Unknown vending zone" }, { status: 400 });
      }
    }
    data.zoneId = body.zoneId || null;
  }

  const existing = await prisma.vendor.findUnique({
    where: { phone: session.phone },
    select: { phone: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Register your vendor profile first" },
      { status: 404 }
    );
  }

  const vendor = await prisma.vendor.update({
    where: { phone: session.phone },
    data,
  });
  return NextResponse.json({ vendor });
}
