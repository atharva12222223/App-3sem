"use client";

// Digital Vendor ID card with a scannable QR code. The QR encodes the
// vendor's public profile URL so customers can scan → view card → pay UPI.
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { categoryInfo } from "@/lib/categories";

export type DigitalIdVendor = {
  phone: string;
  name: string;
  nameVernacular?: string | null;
  category: string;
  verificationStatus: string;
  rating: number;
  ratingCount: number;
};

function StatusBadge({ status }: { status: string }) {
  if (status === "APPROVED") {
    return (
      <p className="inline-flex items-center gap-1 rounded-full bg-verified-500 px-3 py-1 text-xs font-extrabold">
        ✓ Municipality Verified / सत्यापित
      </p>
    );
  }
  if (status === "REJECTED") {
    return (
      <p className="inline-flex items-center gap-1 rounded-full bg-red-500 px-3 py-1 text-xs font-extrabold text-white">
        ✗ Verification Rejected / अस्वीकृत
      </p>
    );
  }
  return (
    <p className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-amber-950">
      ⏳ Verification Pending / लंबित
    </p>
  );
}

export function DigitalIdCard({ vendor }: { vendor: DigitalIdVendor }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [qrError, setQrError] = useState(false);
  const cat = categoryInfo(vendor.category);
  const digitalId = `SVY-${vendor.phone.slice(-8)}`;
  const profileUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/customer/vendor/${vendor.phone}`
      : `/customer/vendor/${vendor.phone}`;

  useEffect(() => {
    if (!canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, profileUrl, {
      width: 220,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
      errorCorrectionLevel: "H",
    }).catch(() => setQrError(true));
  }, [profileUrl]);

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-civic-900 via-civic-800 to-civic-600 p-5 text-white shadow-xl ring-1 ring-civic-900/20">
      <div aria-hidden className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-vendor-500/25 blur-2xl" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-vendor-500 via-amber-400 to-verified-500" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest opacity-80">
            🪪 Digital Vendor ID / डिजिटल विक्रेता पहचान
          </p>
          <p className="mt-1 break-all font-mono text-xl font-black tracking-wider">{digitalId}</p>
        </div>
        <span className="shrink-0 text-4xl" aria-hidden>{cat.icon}</span>
      </div>

      {/* Stacks vertically on very narrow phones so the QR never crushes
          the vendor details; side-by-side from ~400px up. */}
      <div className="relative mt-4 flex flex-col items-center gap-4 min-[400px]:flex-row min-[400px]:items-start">
        <div className="w-full min-w-0 flex-1 space-y-2 text-center min-[400px]:text-left">
          <div>
            <p className="break-words text-lg font-extrabold leading-tight">{vendor.name}</p>
            {vendor.nameVernacular && (
              <p className="break-words text-base opacity-90">{vendor.nameVernacular}</p>
            )}
          </div>
          <p className="text-sm font-semibold opacity-90">
            {cat.icon} {cat.en} · {cat.hi}
          </p>
          <StatusBadge status={vendor.verificationStatus} />
          <p className="text-sm opacity-90">
            {vendor.ratingCount > 0
              ? `⭐ ${vendor.rating.toFixed(1)} (${vendor.ratingCount} reviews)`
              : "⭐ New vendor — no reviews yet"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1">
          <div className="rounded-xl bg-white p-2">
            {qrError ? (
              <p className="w-[132px] p-4 text-center text-xs font-bold text-red-700">
                QR unavailable
              </p>
            ) : (
              <canvas ref={canvasRef} className="h-[132px] w-[132px]" aria-label={`QR code linking to ${vendor.name}'s public profile`} />
            )}
          </div>
          <div className="flex w-full flex-col gap-1.5">
            <button
              type="button"
              onClick={() => canvasRef.current?.toBlob((b) => {
                if (!b) return;
                const url = URL.createObjectURL(b);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${digitalId}-qr.png`;
                a.click();
                URL.revokeObjectURL(url);
              })}
              className="min-h-[44px] w-full rounded-lg bg-white/20 px-2 py-1.5 text-center text-[11px] font-bold backdrop-blur transition hover:bg-white/30 active:scale-95"
            >
              ⬇️ Save QR Code
            </button>
            <button
              type="button"
              onClick={() => {
                const shareData = {
                  title: `${vendor.name} — Street Vendor Profile`,
                  text: `Visit my street shop on Sadak Vyapar to view location, menu & pay via UPI!`,
                  url: profileUrl,
                };
                if (navigator.share) {
                  navigator.share(shareData).catch(() => {});
                } else {
                  window.open(
                    `https://api.whatsapp.com/send?text=${encodeURIComponent(
                      `Visit my shop ${vendor.name} on Sadak Vyapar: ${profileUrl}`
                    )}`,
                    "_blank"
                  );
                }
              }}
              className="min-h-[44px] w-full rounded-lg bg-green-500 px-2 py-1.5 text-center text-[11px] font-bold text-white shadow transition hover:bg-green-600 active:scale-95"
            >
              💬 Share on WhatsApp
            </button>
          </div>
        </div>
      </div>
      <p className="relative mt-4 border-t border-white/15 pt-3 text-center text-xs font-bold text-civic-100">
        📷 Customers scan the QR to view your profile, reviews &amp; pay via UPI · Sadak Vyapar
      </p>
    </div>
  );
}
