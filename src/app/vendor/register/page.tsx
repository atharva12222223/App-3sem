"use client";

// Dedicated vendor registration page — deliberately separate from the
// vendor login page (/vendor). Flow:
//   1. Verify mobile number with OTP (registration step 1)
//   2. 4-step registration form (personal → business → KYC → review)
//   3. Success screen; in demo mode the stall is live on the map at once
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { OtpLogin } from "@/components/OtpLogin";
import { VendorRegistration } from "@/components/vendor/VendorRegistration";
import { LanguageToggle } from "@/components/LanguageToggle";
import { api, getSession } from "@/lib/api-client";

type Phase = "checking" | "verify" | "form" | "already";

export default function VendorRegisterPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("checking");
  const [phone, setPhone] = useState("");

  const checkExisting = useCallback(async () => {
    const session = getSession();
    if (!session || session.role !== "VENDOR") {
      setPhase("verify");
      return;
    }
    setPhone(session.phone);
    try {
      const res = await api<{ vendor: { phone: string } | null }>(
        "/api/vendors/me",
        { auth: true }
      );
      setPhase(res.vendor ? "already" : "form");
    } catch {
      setPhase("form");
    }
  }, []);

  useEffect(() => {
    checkExisting();
  }, [checkExisting]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center gap-5 px-4 py-8 pb-nav">
      <div className="flex w-full items-center justify-between">
        <Link href="/" className="text-sm font-bold text-slate-500 underline">
          ← Back / वापस
        </Link>
        <Link
          href="/vendor"
          className="text-sm font-extrabold text-civic-700 underline"
        >
          Already registered? Login →
        </Link>
      </div>

      <header className="w-full text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-vendor-600">
          Sadak Vyapar · Street Vendor Registry
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-civic-900">
          🛒 Register Your Stall
        </h1>
        <p className="mt-1 font-semibold text-slate-500">
          अपना ठेला पंजीकृत करें
        </p>
        <p className="mx-auto mt-2 max-w-sm text-sm font-medium leading-relaxed text-slate-500">
          New vendor registration — verify your mobile, fill your stall
          details, and your stall appears on the customer map. No fees, no
          commission on UPI payments.
        </p>
        <ol className="mx-auto mt-4 flex max-w-sm items-center justify-between text-[11px] font-extrabold text-slate-500">
          <li>📱 Verify mobile</li>
          <li aria-hidden>→</li>
          <li>🏪 Stall details</li>
          <li aria-hidden>→</li>
          <li>🪪 Documents</li>
          <li aria-hidden>→</li>
          <li>📍 Live on map</li>
        </ol>
      </header>

      {phase === "checking" && (
        <p className="font-bold text-slate-500">Loading… / लोड हो रहा है…</p>
      )}

      {phase === "verify" && (
        <>
          <p className="w-full max-w-md rounded-2xl bg-vendor-50 px-4 py-3 text-center text-sm font-bold text-vendor-800 ring-1 ring-vendor-100">
            Step 1 of registration: verify your mobile number
            <span className="block text-xs font-semibold text-vendor-600">
              पंजीकरण चरण 1: अपना मोबाइल नंबर सत्यापित करें
            </span>
          </p>
          <OtpLogin
            role="VENDOR"
            icon="📝"
            title="Vendor Registration"
            subtitle="विक्रेता पंजीकरण — Enter your mobile number to start registration"
            onLoggedIn={({ phone: p, isNewVendor }) => {
              setPhone(p);
              setPhase(isNewVendor ? "form" : "already");
            }}
          />
        </>
      )}

      {phase === "already" && (
        <div className="sv-card w-full max-w-md space-y-4 rounded-3xl p-6 text-center shadow-xl">
          <div className="text-5xl" aria-hidden>✅</div>
          <h2 className="text-xl font-extrabold text-civic-900">
            You are already registered!
          </h2>
          <p className="text-sm font-semibold leading-relaxed text-slate-500">
            This mobile number already has a stall on Sadak Vyapar. Login to
            open your dashboard, Digital ID and duty controls.
          </p>
          <button
            type="button"
            onClick={() => router.push("/vendor/dashboard")}
            className="min-h-[56px] w-full rounded-xl bg-vendor-600 py-4 text-lg font-extrabold text-white shadow transition hover:bg-vendor-700 active:scale-[0.98]"
          >
            Go to my dashboard →
          </button>
          <Link
            href="/customer"
            className="block py-1 text-sm font-extrabold text-civic-700 underline"
          >
            📍 See stalls on the customer map
          </Link>
        </div>
      )}

      {phase === "form" && (
        <div className="w-full rounded-3xl bg-white p-5 shadow-xl sm:p-6">
          <h2 className="mb-1 text-center text-xl font-extrabold text-civic-900">
            Registration Form
          </h2>
          <p className="mb-6 text-center text-sm font-medium leading-relaxed text-slate-500">
            Mobile verified ✓ — now tell us about you and your stall.
            <span className="block text-xs font-semibold">
              मोबाइल सत्यापित ✓ — अब अपने ठेले की जानकारी भरें
            </span>
          </p>
          <VendorRegistration
            phone={phone}
            onRegistered={() => router.push("/vendor/dashboard")}
          />
        </div>
      )}

      <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow">
        <LanguageToggle />
      </div>
    </main>
  );
}
