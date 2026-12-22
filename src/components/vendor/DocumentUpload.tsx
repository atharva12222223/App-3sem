"use client";

// KYC document upload: Aadhaar, FSSAI licence, municipal certificate.
// Camera-first (photo picker) since most vendors will photograph docs.
//
// Two modes:
//  - Server mode (dashboard): picking a file uploads it immediately.
//  - Staged mode (registration): files are held in the form and uploaded
//    only when the application is submitted, so Review happens before
//    anything is saved. Pass `stagedFiles` + `onStageFile` for this mode.
//
// Either way files go through POST /api/upload (magic-byte checked,
// stored privately) and are linked via POST /api/vendors/me/documents;
// they are only ever served through signed URLs.
import { useState } from "react";
import { api } from "@/lib/api-client";

export type DocRecord = {
  id: string;
  type: string;
  fileUrl: string;
  status: string;
  uploadedAt: string;
};

export type DocType = "AADHAAR" | "FSSAI" | "MUNICIPAL_CERT";

export const DOC_DEFS: {
  type: DocType;
  icon: string;
  en: string;
  hi: string;
  hint: string;
}[] = [
  {
    type: "AADHAAR",
    icon: "🪪",
    en: "Aadhaar Card",
    hi: "आधार कार्ड",
    hint: "Clear photo of the front side / सामने की साफ़ फोटो",
  },
  {
    type: "FSSAI",
    icon: "🍽️",
    en: "FSSAI Food License",
    hi: "एफएसएसएआई लाइसेंस",
    hint: "Needed for food & chaat vendors / खाद्य विक्रेताओं के लिए आवश्यक",
  },
  {
    type: "MUNICIPAL_CERT",
    icon: "🏛️",
    en: "Municipal Certificate",
    hi: "नगरपालिका प्रमाणपत्र",
    hint: "If you already have one / यदि आपके पास पहले से है",
  },
];

export const DOC_ACCEPT = "image/jpeg,image/png,application/pdf";
export const DOC_MAX_MB = 12;

/** Client-side mirror of the upload endpoint's rules, for instant feedback. */
export function validateDocFile(file: File): string | undefined {
  if (!DOC_ACCEPT.split(",").includes(file.type)) {
    return "Only a JPEG/PNG photo or PDF is allowed. / केवल फोटो या PDF चलेगा।";
  }
  if (file.size > DOC_MAX_MB * 1024 * 1024) {
    return `File is too large (max ${DOC_MAX_MB} MB). Please take a smaller photo.`;
  }
  if (file.size === 0) return "That file looks empty — please choose it again.";
  return undefined;
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    PENDING: { label: "⏳ Under Review", cls: "bg-amber-100 text-amber-900 border border-amber-300" },
    APPROVED: { label: "✓ Approved", cls: "bg-green-100 text-green-900 border border-green-300" },
    REJECTED: { label: "✗ Rejected", cls: "bg-red-100 text-red-900 border border-red-300" },
  };
  const s = map[status] ?? map.PENDING;
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${s.cls}`}>{s.label}</span>;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (e) => {
      img.onload = () => {
        const maxDimension = 1600;
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(file);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size < file.size) {
              resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
            } else {
              resolve(file);
            }
          },
          "image/jpeg",
          0.85
        );
      };
      img.onerror = () => resolve(file);
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

/**
 * Upload one KYC document and link it to the signed-in vendor.
 * Requires the vendor profile to exist (registration creates it first).
 */
export async function uploadVendorDocument(type: DocType, rawFile: File): Promise<void> {
  const file = await compressImageIfNeeded(rawFile);
  const form = new FormData();
  form.append("file", file);
  const { fileUrl } = await api<{ fileUrl: string }>("/api/upload", {
    method: "POST",
    auth: true,
    form,
  });
  await api("/api/vendors/me/documents", {
    method: "POST",
    auth: true,
    body: { type, fileUrl },
  });
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentUpload({
  documents = [],
  onUploaded,
  stagedFiles,
  onStageFile,
  requiredTypes = [],
  docErrors = {},
  disabled = false,
}: {
  /** Server mode: documents already on file. */
  documents?: DocRecord[];
  onUploaded?: () => void;
  /** Staged mode: files picked but not yet uploaded (registration). */
  stagedFiles?: Partial<Record<DocType, File>>;
  onStageFile?: (type: DocType, file: File | null) => void;
  /** Doc types that must be attached (shown as "Required"). */
  requiredTypes?: string[];
  /** Per-document inline errors (staged mode). */
  docErrors?: Partial<Record<DocType, string>>;
  disabled?: boolean;
}) {
  const staged = stagedFiles !== undefined;
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [fileErrors, setFileErrors] = useState<Partial<Record<DocType, string>>>({});

  async function handlePick(type: DocType, file: File) {
    const problem = validateDocFile(file);
    if (problem) {
      // Keep any previous selection; just explain under this card.
      setFileErrors((prev) => ({ ...prev, [type]: problem }));
      return;
    }
    setFileErrors((prev) => ({ ...prev, [type]: undefined }));
    setError("");
    if (staged) {
      onStageFile?.(type, file);
      return;
    }
    setUploading(type);
    try {
      await uploadVendorDocument(type, file);
      onUploaded?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-extrabold text-civic-900">
          📄 KYC Documents <span className="text-sm font-semibold text-slate-500">/ सत्यापन दस्तावेज़</span>
        </h2>
        <p className="mt-1 flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-slate-500">
          <span aria-hidden>🔒</span>
          <span>
            Your documents are private — only the municipal officer verifying
            your application can see them. Photo (JPEG/PNG) or PDF, up to{" "}
            {DOC_MAX_MB} MB each.
            <span className="block">
              आपके दस्तावेज़ निजी हैं — केवल नगरपालिका अधिकारी ही इन्हें देख सकते हैं।
            </span>
          </span>
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-100 p-3 text-xs font-bold text-red-800">
          ⚠️ {error}
        </p>
      )}
      {DOC_DEFS.map((def) => {
        const existing = documents.find((d) => d.type === def.type);
        const stagedFile = stagedFiles?.[def.type];
        const required = requiredTypes.includes(def.type);
        const docError = fileErrors[def.type] ?? docErrors[def.type];
        const busy = uploading === def.type;
        return (
          <div
            key={def.type}
            className={`rounded-2xl bg-white p-3.5 shadow-sm border ${
              docError ? "border-red-300" : stagedFile ? "border-verified-500/60" : "border-slate-100"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl shrink-0" aria-hidden>{def.icon}</span>
              <div className="flex-1 min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold leading-tight text-slate-900">
                  {def.en}
                  {required ? (
                    <span className="rounded-full bg-vendor-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-vendor-800">
                      Required
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                      Optional
                    </span>
                  )}
                </p>
                <p className="text-xs font-semibold text-slate-500">{def.hi}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{def.hint}</p>
                {existing && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <StatusPill status={existing.status} />
                    <a
                      href={existing.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-civic-600 underline hover:text-civic-800"
                    >
                      View Doc ↗
                    </a>
                  </div>
                )}
                {stagedFile && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-verified-700">
                    <span aria-hidden>✓</span>
                    <span className="min-w-0 truncate">{stagedFile.name}</span>
                    <span className="shrink-0 font-semibold text-slate-400">
                      ({formatSize(stagedFile.size)})
                    </span>
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-stretch gap-1.5">
                <label
                  className={`cursor-pointer rounded-xl px-3.5 py-2.5 text-center text-xs font-extrabold text-white shadow transition active:scale-95 ${
                    existing || stagedFile
                      ? "bg-slate-600 hover:bg-slate-700"
                      : "bg-civic-600 hover:bg-civic-700"
                  } ${busy || disabled ? "opacity-60 pointer-events-none" : ""}`}
                >
                  {busy
                    ? "⏳ Uploading…"
                    : existing || stagedFile
                      ? "🔄 Replace"
                      : "📸 Photo / Upload"}
                  <input
                    type="file"
                    accept={DOC_ACCEPT}
                    className="sr-only"
                    disabled={busy || disabled}
                    aria-label={`Upload ${def.en}`}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePick(def.type, f);
                      e.target.value = "";
                    }}
                  />
                </label>
                {staged && stagedFile && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onStageFile?.(def.type, null)}
                    className="rounded-xl px-3.5 py-1.5 text-[11px] font-bold text-red-700 underline disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            {docError && (
              <p role="alert" className="mt-2 text-xs font-bold text-red-700">
                ⚠️ {docError}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
