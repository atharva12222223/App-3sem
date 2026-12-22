"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { OtpLogin } from "@/components/OtpLogin";
import { LanguageToggle } from "@/components/LanguageToggle";
import { getSession } from "@/lib/api-client";

export default function VendorLoginPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (getSession()?.role === "VENDOR") router.replace("/vendor/dashboard");
  }, [router]);

  if (!mounted) return null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-8">
      <Link href="/" className="text-sm font-bold text-slate-500 underline">
        ← Back / वापस
      </Link>
      <OtpLogin
        role="VENDOR"
        icon="🛒"
        title="Vendor Login"
        subtitle="विक्रेता लॉगिन — Registered vendors, enter your mobile number to login"
        onLoggedIn={({ isNewVendor }) =>
          // Login is for existing vendors only; unregistered numbers are
          // guided to the dedicated registration page (session is saved,
          // so the form opens straight away there).
          router.push(isNewVendor ? "/vendor/register" : "/vendor/dashboard")
        }
      />
      <div className="w-full max-w-md rounded-3xl border-2 border-dashed border-vendor-300 bg-vendor-50 p-5 text-center shadow">
        <h2 className="text-base font-extrabold text-civic-900">
          🆕 New vendor? Register your stall
          <span className="block text-xs font-semibold text-slate-500">
            नए विक्रेता? अपना ठेला पंजीकृत करें
          </span>
        </h2>
        <p className="mt-2 text-sm font-medium leading-relaxed text-slate-600">
          Registration is a separate page: verify mobile, stall details,
          documents — then your stall shows on the customer map.
        </p>
        <Link
          href="/vendor/register"
          className="mt-3 flex min-h-[56px] w-full items-center justify-center rounded-xl bg-vendor-600 py-4 text-lg font-extrabold text-white shadow transition hover:bg-vendor-700 active:scale-[0.98]"
        >
          📝 Register as a Vendor →
        </Link>
      </div>
      <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow">
        <LanguageToggle />
      </div>
    </main>
  );
}
