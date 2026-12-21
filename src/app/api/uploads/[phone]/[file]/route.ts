import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { verifyDocumentSignature } from "@/lib/document-access";

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
};

// GET /api/uploads/<phone>/<file>?exp=...&sig=...
// Serves a private KYC document only with a valid, unexpired signature
// (minted by the vendor/admin list endpoints for the owning vendor or an
// admin). No signature, no file — the URL alone is not enough.
export async function GET(
  req: NextRequest,
  { params }: { params: { phone: string; file: string } }
) {
  const { phone, file } = params;

  // Strict shape checks double as path-traversal protection: no slashes,
  // no dotfiles, only the extensions /api/upload can create.
  if (!/^91[6-9][0-9]{9}$/.test(phone)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const match = /^([A-Za-z0-9][A-Za-z0-9._-]*)\.(jpg|png|pdf)$/.exec(file);
  if (!match || file.includes("..")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const urlPath = `/api/uploads/${phone}/${file}`;
  const ok = verifyDocumentSignature(
    urlPath,
    req.nextUrl.searchParams.get("exp"),
    req.nextUrl.searchParams.get("sig")
  );
  if (!ok) {
    return NextResponse.json({ error: "Link expired or invalid" }, { status: 403 });
  }

  const baseDir = path.join(process.cwd(), "uploads-private", "vendor", phone);
  const filePath = path.join(baseDir, file);
  if (!filePath.startsWith(baseDir + path.sep)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let data: Buffer;
  try {
    data = await readFile(filePath);
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": CONTENT_TYPES[match[2]],
      "Content-Disposition": `inline; filename="${file}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
