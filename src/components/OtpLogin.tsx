"use client";

// Shared phone + OTP login used by all three portals.
// Big inputs, big buttons, numeric keypad — designed for one-thumb outdoor use.
import { useState } from "react";
import { api, saveSession } from "@/lib/api-client";

type Props = {
  role: "VENDOR" | "CUSTOMER" | "ADMIN";
  icon: string;
  title: string;
  subtitle: string;
  onLoggedIn: (res: { token: string; phone: string; isNewVendor?: boolean }) => void;
};

export function OtpLogin({ role, icon, title, subtitle, onLoggedIn }: Props) {
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [devCode, setDevCode] = useState("");

  async function sendOtp() {
    setError("");
    setBusy(true);
    try {
      const res = await api<{ sent: boolean; devCode?: string }>("/api/auth/otp", {
        method: "POST",
        body: { phone: `91${phone}`, role },
      });
      setDevCode(res.devCode ?? "");
      setStep("otp");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setError("");
    setBusy(true);
    try {
      const res = await api<{ token: string; isNewVendor?: boolean }>(
        "/api/auth/verify",
        { method: "POST", body: { phone: `91${phone}`, code: otp, role } }
      );
      saveSession(res.token, role, `91${phone}`);
      onLoggedIn({ token: res.token, phone: `91${phone}`, isNewVendor: res.isNewVendor });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sv-card mx-auto w-full max-w-md rounded-3xl p-6 shadow-xl sm:p-8">
      <div className="mb-4 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-civic-50 text-5xl ring-1 ring-civic-100" aria-hidden>{icon}</div>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-civic-900">{title}</h1>
        <p className="mt-1 text-slate-600">{subtitle}</p>
      </div>

      {step === "phone" ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            sendOtp();
          }}
        >
          <label className="block text-sm font-bold text-slate-700" htmlFor="phone">
            📱 Mobile Number / मोबाइल नंबर
          </label>
          <div className="flex items-center gap-2">
            <span className="rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-3 text-lg font-bold">
              +91
            </span>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={10}
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
              placeholder="98765 43210"
              className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg font-semibold tracking-wide focus:border-civic-600 focus:outline-none"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-red-100 p-3 font-semibold text-red-800">
              ⚠️ {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || phone.length !== 10}
            className="min-h-[56px] w-full rounded-xl bg-civic-600 py-4 text-lg font-extrabold text-white shadow transition hover:bg-civic-700 disabled:opacity-50 active:scale-[0.98]"
          >
            {busy ? "Sending…" : "Send OTP →"}
          </button>

          {/* Quick Demo Autofill */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                if (role === "VENDOR") setPhone("9800000015");
                else if (role === "ADMIN") setPhone("9900011122");
                else setPhone("9600012345");
              }}
              className="w-full rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200 active:scale-98 transition"
            >
              ⚡ Fill Demo {role === "VENDOR" ? "Vendor (SGBIT Dosa)" : role === "ADMIN" ? "Admin (Kavya)" : "Customer"}
            </button>
          </div>
        </form>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
          <label className="block text-sm font-bold text-slate-700" htmlFor="otp">
            🔑 Enter 6-digit OTP / OTP दर्ज करें
          </label>
          <input
            id="otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            required
            autoFocus
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            placeholder="••••••"
            className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] focus:border-civic-600 focus:outline-none"
          />
          {devCode && (
            <button
              type="button"
              onClick={() => setOtp(devCode)}
              className="min-h-[48px] w-full rounded-xl bg-amber-50 p-3 text-center text-xs font-bold text-amber-900 border border-amber-300 hover:bg-amber-100 active:scale-98 transition"
            >
              ⚡ Tap to autofill demo code: <strong>{devCode}</strong>
            </button>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-red-100 p-3 font-semibold text-red-800">
              ⚠️ {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || otp.length !== 6}
            className="min-h-[56px] w-full rounded-xl bg-verified-500 py-4 text-lg font-extrabold text-white shadow transition hover:bg-verified-600 disabled:opacity-50 active:scale-[0.98]"
          >
            {busy ? "Verifying…" : "✓ Verify & Continue"}
          </button>
          <button
            type="button"
            onClick={() => setStep("phone")}
            className="w-full py-2 text-sm font-semibold text-slate-500 underline"
          >
            ← Change number
          </button>
        </form>
      )}
    </div>
  );
}
