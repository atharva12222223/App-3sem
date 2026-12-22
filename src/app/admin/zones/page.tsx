"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getSession } from "@/lib/api-client";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminHeader } from "@/components/admin/AdminHeader";

const ZoneEditor = dynamic(
  () => import("@/components/admin/ZoneEditor").then((m) => m.ZoneEditor),
  { ssr: false, loading: () => <div className="sv-skeleton h-[55vh] w-full" aria-label="Loading map" /> }
);

type Zone = { id: string; name: string; type: string; region: string; polygon: string };

export default function AdminZonesPage() {
  const router = useRouter();
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (getSession()?.role !== "ADMIN") router.replace("/admin");
  }, [router]);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await api<{ zones: Zone[] }>("/api/admin/zones");
      setZones(res.zones);
    } catch (e) {
      setError((e as Error).message || "Could not load zones.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const vending = zones.filter((z) => z.type === "VENDING").length;
  const noVending = zones.length - vending;

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-4 px-4 py-6 pb-nav pt-safe sm:px-6">
      <AdminHeader
        title="🗺️ Vending Zone Demarcation"
        subtitle={
          <>
            Draw <span className="font-extrabold text-green-300">green vending zones</span> and{" "}
            <span className="font-extrabold text-red-300">red no-vending zones</span> per the Street Vendors Act survey.
            {!loading && <> · {vending} vending · {noVending} no-vending</>}
          </>
        }
      />
      <AdminNav />
      {error ? (
        <div className="sv-card p-8 text-center" role="alert">
          <p className="text-4xl" aria-hidden>⚠️</p>
          <p className="mt-2 font-extrabold text-slate-800">Could not load zones</p>
          <p className="mt-1 text-sm font-medium text-slate-500">{error}</p>
          <button type="button" onClick={load} className="sv-btn-primary mt-4">Try again</button>
        </div>
      ) : loading ? (
        <div className="space-y-3">
          <div className="sv-skeleton h-[55vh]" />
          <p className="text-center text-sm font-bold text-slate-500">Loading zones…</p>
        </div>
      ) : (
        <ZoneEditor zones={zones} onSaved={load} />
      )}
    </main>
  );
}
