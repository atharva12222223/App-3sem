"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import { CategoryId } from "@/lib/categories";
import { SearchFilterBar } from "@/components/customer/SearchFilterBar";
import { VendorCard, VendorCardData } from "@/components/customer/VendorCard";
import type { MapVendor, MapZone } from "@/components/customer/MapView";

// Leaflet must not run during SSR
const MapView = dynamic(
  () => import("@/components/customer/MapView").then((m) => m.MapView),
  { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-slate-200" /> }
);

type View = "map" | "list";

const PRESET_LOCATIONS = [
  // SGBIT, Shivabasav Nagar, Belagavi — default discovery centre.
  { name: "Belagavi (SGBIT)", coords: [15.8155, 74.492] as [number, number] },
  { name: "Bengaluru", coords: [12.9822, 77.6055] as [number, number] },
  { name: "Delhi", coords: [28.6139, 77.2090] as [number, number] },
  { name: "Mumbai", coords: [19.0760, 72.8777] as [number, number] },
  { name: "Pune", coords: [18.5204, 73.8567] as [number, number] },
  { name: "Hyderabad", coords: [17.3850, 78.4867] as [number, number] },
];

export default function CustomerHomePage() {
  const [vendors, setVendors] = useState<VendorCardData[]>([]);
  const [zones, setZones] = useState<MapZone[]>([]);
  const [userPos, setUserPos] = useState<[number, number] | null>([15.8155, 74.492]); // SGBIT Belagavi default — never auto-jump to device GPS
  const [selectedCity, setSelectedCity] = useState<string>("Belagavi (SGBIT)");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "ALL">("ALL");
  const [dutyOnly, setDutyOnly] = useState(true);
  const [view, setView] = useState<View>("map");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [locState, setLocState] = useState<"idle" | "granted" | "denied" | "far">("idle");

  // Once the user picks a city manually, GPS must not override it.
  const manualCityRef = useRef(false);
  const locationRequestedRef = useRef(false);

  // Live GPS is ONLY used when the user explicitly taps "Use my location".
  // PC browsers often report a far-away inaccurate location (e.g. Mangaluru
  // during a Belagavi demo), so auto-requesting on load hijacked the map.
  const requestLiveLocation = useCallback(() => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setLocState("denied");
      return;
    }
    setLocState("idle");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const dLat = ((lat - 15.8155) * Math.PI) / 180;
        const dLng = ((lng - 74.492) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos((15.8155 * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
        const distKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        if (distKm > 25) {
          // Far/inaccurate fix: stay on SGBIT Belagavi.
          manualCityRef.current = true;
          setUserPos([15.8155, 74.492]);
          setSelectedCity("Belagavi (SGBIT)");
          setLocState("far");
          return;
        }
        manualCityRef.current = false;
        setUserPos([lat, lng]);
        setSelectedCity("Live GPS");
        setLocState("granted");
      },
      () => {
        setLocState("denied");
        setUserPos((prev) => prev ?? [15.8155, 74.492]);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  const fetchVendors = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const sp = new URLSearchParams({ dutyOnly: String(dutyOnly) });
      if (userPos) {
        sp.set("lat", String(userPos[0]));
        sp.set("lng", String(userPos[1]));
        sp.set("radiusKm", "10");
      }
      if (category !== "ALL") sp.set("category", category);
      if (query) sp.set("q", query);
      const res = await api<{ vendors: VendorCardData[] }>(`/api/vendors?${sp}`);
      setVendors(res.vendors);
    } catch (e) {
      setLoadError((e as Error).message || "Could not load vendors. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [userPos, category, query, dutyOnly]);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  useEffect(() => {
    api<{ zones: { id: string; name: string; type: MapZone["type"]; polygon: string }[] }>(
      "/api/admin/zones"
    )
      .then((res) =>
        setZones(
          res.zones.map((z) => ({ ...z, polygon: JSON.parse(z.polygon) }))
        )
      )
      .catch(() => {});
  }, []);

  const mapVendors: MapVendor[] = vendors
    .filter((v): v is VendorCardData & { lat: number; lng: number } => v.lat != null && v.lng != null)
    .map((v) => ({
      phone: v.phone,
      name: v.name,
      category: v.category,
      lat: v.lat,
      lng: v.lng,
      rating: v.rating,
      distanceKm: v.distanceKm,
      upiId: v.upiId,
    }));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col pb-nav">
      <header className="sticky top-0 z-10 space-y-3 border-b border-slate-200/70 bg-white/95 px-4 pb-3 pt-safe shadow-sm backdrop-blur-md">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-xs font-extrabold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
            ← Home
          </Link>
          <h1 className="text-center leading-tight">
            <span className="block text-base font-black tracking-tight text-civic-900">📍 Street Vendors</span>
            <span className="block text-[11px] font-bold text-slate-400">Sadak Vyapar · verified &amp; nearby</span>
          </h1>
          <div className="flex overflow-hidden rounded-xl border border-civic-600 text-xs font-extrabold shadow-sm">
            <button
              onClick={() => setView("map")}
              aria-pressed={view === "map"}
              className={`min-h-[44px] px-3 py-1.5 transition ${view === "map" ? "bg-civic-600 text-white" : "bg-white text-civic-600"}`}
            >
              🗺️ Map
            </button>
            <button
              onClick={() => setView("list")}
              aria-pressed={view === "list"}
              className={`min-h-[44px] px-3 py-1.5 transition ${view === "list" ? "bg-civic-600 text-white" : "bg-white text-civic-600"}`}
            >
              ☰ List
            </button>
          </div>
        </div>

        <SearchFilterBar
          query={query}
          onQueryChange={setQuery}
          category={category}
          onCategoryChange={setCategory}
          dutyOnly={dutyOnly}
          onDutyOnlyChange={setDutyOnly}
        />

        {/* Location status & City selector */}
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
          {locState === "granted" && userPos ? (
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-bold text-blue-700 border border-blue-200">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                </span>
                Live GPS active
              </span>
              <button
                type="button"
                onClick={() => requestLiveLocation()}
                className="text-[11px] font-bold text-blue-600 underline hover:text-blue-800"
              >
                🔄 Refresh
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => requestLiveLocation()}
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
              >
                📍 Use my location
              </button>
            </div>
          )}

          {/* Quick city switcher */}
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <span>City:</span>
            <select
              value={selectedCity}
              onChange={(e) => {
                const sel = PRESET_LOCATIONS.find((p) => p.name === e.target.value);
                if (sel) {
                  manualCityRef.current = true;
                  setUserPos(sel.coords);
                  setSelectedCity(sel.name);
                  setLocState("idle");
                }
              }}
              className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-base font-bold text-slate-700 focus:outline-none"
            >
              <option value="Live GPS">Live GPS / Current</option>
              {PRESET_LOCATIONS.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {locState === "far" && (
          <p className="rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800" role="status">
            Your device location looks far from Belagavi, so we are showing stalls near SGBIT. Pick a city above if needed.
          </p>
        )}
      </header>

      {view === "map" && (
        <div className="relative h-[38vh] w-full border-b border-slate-200">
          <MapView
            vendors={mapVendors}
            zones={zones}
            userPos={userPos}
            onVendorSelect={(phone) => (window.location.href = `/customer/vendor/${phone}`)}
          />
        </div>
      )}

      <section className="flex-1 space-y-3 px-4 py-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-800" role="status">
            {dutyOnly ? "🟢 Open now" : "All registered vendors"}
            <span className="ml-2 rounded-full bg-civic-900 px-2 py-0.5 text-xs font-extrabold text-white">{vendors.length}</span>
            <span className="ml-2 font-semibold text-slate-400">near {selectedCity}</span>
          </h2>
          {category !== "ALL" && (
            <button
              onClick={() => setCategory("ALL")}
              className="text-xs font-bold text-civic-600 underline"
            >
              Clear filter
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-3" aria-label="Loading vendors">
            {[0, 1, 2].map((i) => <div key={i} className="sv-skeleton h-36" />)}
            <p className="text-center text-sm font-bold text-slate-500">Finding vendors nearby… / विक्रेता खोजे जा रहे हैं…</p>
          </div>
        ) : loadError ? (
          <div className="sv-card p-8 text-center" role="alert">
            <p className="text-4xl" aria-hidden>⚠️</p>
            <p className="mt-2 font-extrabold text-slate-800">Could not load vendors</p>
            <p className="mt-1 text-sm font-medium text-slate-500">{loadError}</p>
            <button type="button" onClick={fetchVendors} className="sv-btn-primary mt-4">Try again</button>
          </div>
        ) : vendors.length === 0 ? (
          <div className="sv-card p-8 text-center">
            <p className="text-4xl" aria-hidden>🔍</p>
            <p className="mt-2 text-lg font-extrabold text-slate-800">No vendors found</p>
            <p className="mt-1 text-xs text-slate-500">
              No verified vendors match here yet. Try switching “Open now” off, clearing the search, or choosing another city.
            </p>
            <button
              onClick={() => {
                setDutyOnly(false);
                setCategory("ALL");
                setQuery("");
              }}
              className="sv-btn-primary mt-4"
            >
              Show all vendors
            </button>
          </div>
        ) : (
          vendors.map((v) => <VendorCard key={v.phone} vendor={v} />)
        )}
      </section>
    </main>
  );
}
