"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, clearSession, getSession } from "@/lib/api-client";
import { OtpLogin } from "@/components/OtpLogin";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { PendingVendorsTable, PendingVendor } from "@/components/admin/PendingVendorsTable";

type AdminProfile = { id: string; name: string; department: string; region: string };
type Status = "PENDING" | "APPROVED" | "REJECTED";

const STATUS_META: Record<Status, { label: string; icon: string; hint: string; active: string; badge: string }> = {
  PENDING: { label: "Pending", icon: "⏳", hint: "Awaiting verification", active: "border-amber-500 bg-amber-50", badge: "bg-amber-500" },
  APPROVED: { label: "Approved", icon: "✓", hint: "Verified & discoverable", active: "border-verified-500 bg-verified-50", badge: "bg-verified-500" },
  REJECTED: { label: "Rejected", icon: "✗", hint: "Reason sent to vendor", active: "border-red-400 bg-red-50", badge: "bg-red-500" },
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const [authed, setAuthed] = useState(false);
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [vendors, setVendors] = useState<PendingVendor[]>([]);
  const [counts, setCounts] = useState<Record<Status, number> | null>(null);
  const [statusFilter, setStatusFilter] = useState<Status>("PENDING");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (getSession()?.role === "ADMIN") setAuthed(true);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      // Same endpoint, three status filters — gives the dashboard its
      // headline counts and the active queue in one round of requests.
      const [me, pending, approved, rejected] = await Promise.all([
        api<{ admin: AdminProfile }>("/api/admin/me", { auth: true }).catch(() => ({ admin: null })),
        api<{ vendors: PendingVendor[] }>("/api/admin/vendors?status=PENDING", { auth: true }),
        api<{ vendors: PendingVendor[] }>("/api/admin/vendors?status=APPROVED", { auth: true }),
        api<{ vendors: PendingVendor[] }>("/api/admin/vendors?status=REJECTED", { auth: true }),
      ]);
      if (me.admin) setAdmin(me.admin);
      const byStatus = { PENDING: pending.vendors, APPROVED: approved.vendors, REJECTED: rejected.vendors };
      setCounts({
        PENDING: pending.vendors.length,
        APPROVED: approved.vendors.length,
        REJECTED: rejected.vendors.length,
      });
      setVendors(byStatus[statusFilter]);
    } catch (e) {
      setLoadError((e as Error).message || "Could not load the registration queue.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (authed) load();
  }, [authed, load]);

  if (!mounted) return null;

  if (!authed) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center gap-5 px-4 py-8 pb-nav">
        <div className="text-center">
          <p className="sv-eyebrow text-vendor-600">Sadak Vyapar · सड़क व्यापार</p>
          <p className="mt-1 text-sm font-semibold text-slate-500">Town Vending Committee — officer access</p>
        </div>
        <OtpLogin
          role="ADMIN"
          icon="🏛️"
          title="Municipal Admin Login"
          subtitle="नगरपालिका लॉगिन — authorized officers only"
          onLoggedIn={() => setAuthed(true)}
        />
        <Link href="/" className="sv-btn-ghost">← Back to Home / मुख्य पृष्ठ</Link>
      </main>
    );
  }

  const total = counts ? counts.PENDING + counts.APPROVED + counts.REJECTED : null;

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-4 px-4 py-6 pb-nav pt-safe sm:px-6">
      <AdminHeader
        title="Town Vending Committee"
        subtitle={
          admin
            ? <>{admin.name} · {admin.department} · {admin.region}</>
            : "Vendor verification, zones & broadcasts"
        }
      >
        <button
          onClick={() => { clearSession(); router.replace("/admin"); setAuthed(false); }}
          className="inline-flex min-h-[44px] items-center rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-civic-900 shadow-sm transition hover:bg-civic-50"
        >
          Logout ↩
        </button>
      </AdminHeader>

      <AdminNav />

      {/* Headline stats — also act as the queue filter */}
      <section aria-label="Registration summary" className="grid grid-cols-3 gap-3">
        {(Object.keys(STATUS_META) as Status[]).map((s) => {
          const meta = STATUS_META[s];
          const active = statusFilter === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              aria-pressed={active}
              className={`rounded-2xl border-2 bg-white p-4 text-left shadow-sm transition hover:shadow-md active:scale-[0.99] ${active ? meta.active : "border-slate-200/70"}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="sv-eyebrow text-slate-500">{meta.icon} {meta.label}</span>
                {active && <span className={`h-2.5 w-2.5 rounded-full ${meta.badge}`} aria-hidden />}
              </span>
              <span className="mt-1 block text-3xl font-black tracking-tight text-civic-900">
                {counts ? counts[s] : "–"}
              </span>
              <span className="mt-0.5 hidden text-xs font-semibold text-slate-500 sm:block">{meta.hint}</span>
            </button>
          );
        })}
      </section>

      <section className="space-y-3" aria-label="Vendor registrations">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-black tracking-tight text-slate-900">
              {STATUS_META[statusFilter].icon} {STATUS_META[statusFilter].label} Registrations
              <span className={`ml-2 rounded-full px-2.5 py-0.5 align-middle text-sm font-extrabold text-white ${STATUS_META[statusFilter].badge}`}>
                {vendors.length}
              </span>
            </h2>
            <p className="text-sm font-medium text-slate-500">
              {statusFilter === "PENDING"
                ? "Review KYC documents, then approve or reject each application."
                : total != null
                  ? `${total} total registrations across all statuses.`
                  : STATUS_META[statusFilter].hint}
            </p>
          </div>
          <button type="button" onClick={load} disabled={loading} className="sv-btn-ghost disabled:opacity-50">
            {loading ? "Refreshing…" : "↻ Refresh"}
          </button>
        </div>

        {loadError ? (
          <div className="sv-card p-8 text-center" role="alert">
            <p className="text-4xl" aria-hidden>⚠️</p>
            <p className="mt-2 font-extrabold text-slate-800">Could not load the queue</p>
            <p className="mt-1 text-sm font-medium text-slate-500">{loadError}</p>
            <button type="button" onClick={load} className="sv-btn-primary mt-4">Try again</button>
          </div>
        ) : loading && vendors.length === 0 ? (
          <div className="space-y-3" aria-label="Loading registrations">
            {[0, 1, 2].map((i) => <div key={i} className="sv-skeleton h-24" />)}
            <p className="text-center text-sm font-bold text-slate-500">Loading queue…</p>
          </div>
        ) : (
          <PendingVendorsTable vendors={vendors} onDecided={load} status={statusFilter} />
        )}
      </section>
    </main>
  );
}
