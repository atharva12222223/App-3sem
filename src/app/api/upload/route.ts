import { NextRequest, NextResponse } from "next/server";
import { authFromRequest } from "@/lib/auth";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const MAX_SIZE_MB = 12;

// Extension is derived from the verified type, never from the filename,
// and the file's magic bytes must match the claimed type. This stops a
// renamed HTML/SVG file being stored and later served as a document.
const TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  "image/jpeg": {
    ext: "jpg",
    magic: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  "image/png": {
    ext: "png",
    magic: (b) =>
      b.length > 8 &&
      b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
      b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  },
  "application/pdf": {
    ext: "pdf",
    magic: (b) => b.length > 5 && b.subarray(0, 5).toString("latin1") === "%PDF-",
  },
};

// POST /api/upload — multipart KYC document upload (vendors only).
// Files are stored OUTSIDE public/ in ./uploads-private/vendor/<phone>/
// and served only via signed URLs (see src/lib/document-access.ts).
// Swap the local disk for S3/MinIO + AV scanning in production; keep the
// same URL shape so stored Document rows keep working.
export async function POST(req: NextRequest) {
  const session = authFromRequest(req, "VENDOR");
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file field required" }, { status: 400 });
  }

  const type = TYPES[file.type];
  if (!type) {
    return NextResponse.json(
      { error: "Only JPEG, PNG or PDF allowed" },
      { status: 415 }
    );
  }
  if (file.size > MAX_SIZE_MB * 1024 * 1024) {
    return NextResponse.json(
      { error: `File too large (max ${MAX_SIZE_MB} MB)` },
      { status: 413 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!type.magic(buffer)) {
    return NextResponse.json(
      { error: "File contents do not match its type" },
      { status: 415 }
    );
  }

  const safeName = `${randomUUID()}.${type.ext}`;
  const dir = path.join(
    process.cwd(),
    "uploads-private",
    "vendor",
    session.phone
  );
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, safeName), buffer);

  // Canonical unsigned URL; list endpoints sign it before returning it.
  return NextResponse.json({
    fileUrl: `/api/uploads/${session.phone}/${safeName}`,
  });
}
