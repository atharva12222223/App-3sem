"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getSession } from "@/lib/api-client";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { BroadcastPanel, BroadcastRecord } from "@/components/admin/BroadcastPanel";

type Zone = { id: string; name: string };

export default function AdminBroadcastPage() {
  const router = useRouter();
  const [zones, setZones] = useState<Zone[]>([]);
  const [history, setHistory] = useState<BroadcastRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (getSession()?.role !== "ADMIN") router.replace("/admin");
  }, [router]);

  const load = useCallback(async () => {
    setError("");
    try {
      const [zRes, bRes] = await Promise.all([
        api<{ zones: Zone[] }>("/api/admin/zones"),
        api<{ broadcasts: BroadcastRecord[] }>("/api/admin/broadcast", { auth: true }),
      ]);
      setZones(zRes.zones);
      setHistory(bRes.broadcasts);
    } catch (e) {
      setError((e as Error).message || "Could not load broadcasts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-4 px-4 py-6 pb-nav pt-safe sm:px-6">
      <AdminHeader
        title="📢 Vendor Broadcast"
        subtitle="सूचना प्रसारण — push notifications & SMS for diversions, health guidelines, weather alerts and meeting notices."
      />
      <AdminNav />
      {error ? (
        <div className="sv-card p-8 text-center" role="alert">
          <p className="text-4xl" aria-hidden>⚠️</p>
          <p className="mt-2 font-extrabold text-slate-800">Could not load broadcasts</p>
          <p className="mt-1 text-sm font-medium text-slate-500">{error}</p>
          <button type="button" onClick={load} className="sv-btn-primary mt-4">Try again</button>
        </div>
      ) : loading ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-label="Loading broadcasts">
          <div className="sv-skeleton h-96" />
          <div className="sv-skeleton h-96" />
        </div>
      ) : (
        <BroadcastPanel zones={zones} history={history} onSent={load} />
      )}
    </main>
  );
}
