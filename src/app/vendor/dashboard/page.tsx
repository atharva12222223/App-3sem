"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, clearSession, getSession } from "@/lib/api-client";
import { VendorRegistration } from "@/components/vendor/VendorRegistration";
import { DutyStatusToggle } from "@/components/vendor/DutyStatusToggle";
import { DigitalIdCard } from "@/components/vendor/DigitalIdCard";
import { DocumentUpload, DocRecord } from "@/components/vendor/DocumentUpload";
import { LanguageToggle } from "@/components/LanguageToggle";

type MeVendor = {
  phone: string;
  name: string;
  nameVernacular?: string | null;
  category: string;
  verificationStatus: string;
  rejectionReason?: string | null;
  rating: number;
  ratingCount: number;
  dutyActive: boolean;
  documents: DocRecord[];
};

function DashboardInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [vendor, setVendor] = useState<MeVendor | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sessionPhone, setSessionPhone] = useState("");

  const load = useCallback(async () => {
    const session = getSession();
    if (!session || session.role !== "VENDOR") {
      router.replace("/vendor");
      return;
    }
    setSessionPhone(session.phone);
    setLoadError("");
    try {
      const res = await api<{ vendor: MeVendor | null }>("/api/vendors/me", { auth: true });
      setVendor(res.vendor);
    } catch {
      // Do not fall through to the registration form on a network/API
      // error: a registered vendor would think their account is gone.
      setLoadError("Could not load your dashboard. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-md space-y-4 px-4 py-8 pb-nav" aria-label="Loading dashboard">
        <div className="sv-skeleton h-24" />
        <div className="sv-skeleton h-56" />
        <div className="sv-skeleton h-64" />
        <p className="text-center font-bold text-slate-500">Loading your dashboard… / लोड हो रहा है…</p>
      </main>
    );
  }

  if (!vendor && loadError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 pb-24 text-center">
        <p role="alert" className="font-bold text-red-700">{loadError}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            load();
          }}
          className="min-h-[48px] rounded-xl bg-civic-600 px-6 py-3 font-extrabold text-white shadow"
        >
          Try again
        </button>
      </main>
    );
  }

  // New vendor (or ?register=1) → registration flow
  if (!vendor) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-md px-4 py-8 pb-nav">
        <div className="rounded-3xl bg-white p-5 shadow-xl sm:p-6">
          <p className="text-center text-[11px] font-extrabold uppercase tracking-widest text-vendor-600">
            Sadak Vyapar · Street Vendor Registry
          </p>
          <h1 className="mb-1 mt-1 text-center text-2xl font-extrabold text-civic-900">
            🛒 Vendor Registration
          </h1>
          <p className="mb-1 text-center font-semibold text-slate-500">
            विक्रेता पंजीकरण
          </p>
          <p className="mb-6 text-center text-sm font-medium leading-relaxed text-slate-500">
            Register your stall, get verified by the municipality, and receive
            your Digital Vendor ID.
          </p>
          <VendorRegistration phone={sessionPhone} onRegistered={load} />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-md space-y-4 px-4 py-6 pb-nav pt-safe">
      <div className="flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 shadow-sm border border-slate-200 hover:bg-slate-50">
          ← Back to Home / मुख्य पृष्ठ
        </Link>
        <button
          onClick={() => {
            clearSession();
            router.replace("/vendor");
          }}
          className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm border border-slate-200 hover:bg-slate-50"
        >
          Logout ↩
        </button>
      </div>

      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-vendor-600 to-vendor-800 px-5 py-5 text-white shadow-lg">
        <div aria-hidden className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-white/15 blur-2xl" />
        <div className="relative">
          <p className="sv-eyebrow text-vendor-100">🛒 Vendor Dashboard · विक्रेता डैशबोर्ड</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight">Namaste, {vendor.name.split(" ")[0]} 🙏</h1>
          <p className="text-sm font-semibold text-vendor-100">+{vendor.phone}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-extrabold">
            <span className="rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/30">
              {vendor.verificationStatus === "APPROVED" ? "✓ Municipality Verified" : vendor.verificationStatus === "REJECTED" ? "✗ Verification Rejected" : "⏳ Verification Pending"}
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/30">
              {vendor.dutyActive ? "🟢 Open — visible to customers" : "🔴 Closed — not visible"}
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/30">
              {vendor.ratingCount > 0 ? `⭐ ${vendor.rating.toFixed(1)} (${vendor.ratingCount})` : "⭐ No reviews yet"}
            </span>
          </div>
        </div>
      </header>

      {vendor.verificationStatus === "PENDING" && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-center">
          <p className="font-extrabold text-amber-900">⏳ Verification Pending</p>
          <p className="text-sm font-semibold text-amber-800">
            Municipal officer will check your documents soon.
            <br />नगरपालिका अधिकारी जल्द ही आपके दस्तावेज़ जाँचेंगे।
          </p>
        </div>
      )}
      {vendor.verificationStatus === "REJECTED" && (
        <div className="rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-center">
          <p className="font-extrabold text-red-900">✗ Verification Rejected</p>
          <p className="text-sm font-semibold text-red-800">
            {vendor.rejectionReason ?? "Please re-upload clear documents."}
          </p>
        </div>
      )}

      {vendor.verificationStatus === "APPROVED" && (
        <div className="rounded-2xl border-2 border-verified-500/30 bg-verified-50 p-4 text-center">
          <p className="font-extrabold text-verified-700">✓ Municipality Verified / सत्यापित</p>
          <p className="text-sm font-semibold text-verified-700/80">
            Customers can find you on the map and scan your Digital ID QR.
          </p>
        </div>
      )}

      <DutyStatusToggle initial={vendor.dutyActive} />

      <DigitalIdCard vendor={vendor} />

      <DocumentUpload documents={vendor.documents} onUploaded={load} />

      <section className="sv-card p-5">
        <h2 className="mb-2 text-sm font-extrabold text-civic-900">🌐 भाषा / Language</h2>
        <LanguageToggle />
      </section>

      <nav className="flex gap-2">
        <Link href="/customer" className="sv-btn-ghost flex-1">📍 See public map</Link>
        <Link href="/" className="sv-btn-ghost flex-1">← Home / होम</Link>
      </nav>
    </main>
  );
}

export default function VendorDashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="animate-pulse font-bold text-slate-500">Loading…</p>
        </main>
      }
    >
      <DashboardInner />
    </Suspense>
  );
}
