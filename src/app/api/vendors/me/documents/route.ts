import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authFromRequest, isDemoOtpMode } from "@/lib/auth";
import { isOwnedUploadUrl, signDocuments } from "@/lib/document-access";

const DOC_TYPES = ["AADHAAR", "FSSAI", "MUNICIPAL_CERT"];

// POST /api/vendors/me/documents
// Body: { type: AADHAAR|FSSAI|MUNICIPAL_CERT, fileUrl: string }
// fileUrl must be one issued to this vendor by POST /api/upload —
// arbitrary external URLs are rejected, so approval cannot be gamed
// with a fake document link.
export async function POST(req: NextRequest) {
  const session = authFromRequest(req, "VENDOR");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const { type, fileUrl } = body ?? {};
  if (!DOC_TYPES.includes(type) || !isOwnedUploadUrl(fileUrl, session.phone)) {
    return NextResponse.json(
      {
        error:
          "type must be one of " +
          DOC_TYPES.join(", ") +
          " and fileUrl must come from the upload endpoint",
      },
      { status: 400 }
    );
  }

  const vendor = await prisma.vendor.findUnique({
    where: { phone: session.phone },
    select: { verificationStatus: true },
  });
  if (!vendor) {
    return NextResponse.json(
      { error: "Register your vendor profile first" },
      { status: 404 }
    );
  }

  const [doc] = await prisma.$transaction([
    prisma.document.upsert({
      where: { vendorPhone_type: { vendorPhone: session.phone, type } },
      update: { fileUrl, status: "PENDING" },
      create: { vendorPhone: session.phone, type, fileUrl, status: "PENDING" },
    }),
    // Replacing a document after approval sends the vendor back for
    // review (and off duty) until an admin approves the new document.
    ...(vendor.verificationStatus === "APPROVED" && !isDemoOtpMode()
      ? [
          prisma.vendor.update({
            where: { phone: session.phone },
            data: { verificationStatus: "PENDING", dutyActive: false },
          }),
        ]
      : []),
  ]);
  return NextResponse.json({ document: doc }, { status: 201 });
}

// GET /api/vendors/me/documents — fileUrls are signed for 1 hour.
export async function GET(req: NextRequest) {
  const session = authFromRequest(req, "VENDOR");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const documents = await prisma.document.findMany({
    where: { vendorPhone: session.phone },
    orderBy: { uploadedAt: "desc" },
  });
  return NextResponse.json({ documents: signDocuments(documents) });
}
