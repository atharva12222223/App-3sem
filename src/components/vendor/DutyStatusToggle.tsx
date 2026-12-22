"use client";

// Giant accessible ON/OFF duty toggle. Green = open & sharing live location,
// Red = closed. Designed to be operated at a glance under direct sunlight.
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";

export function DutyStatusToggle({ initial }: { initial: boolean }) {
  const [active, setActive] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lastPing, setLastPing] = useState<Date | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function ping(lat?: number, lng?: number) {
    try {
      const res = await api<{ vendor: { lastPingAt: string } }>(
        "/api/vendors/me/status",
        { method: "POST", auth: true, body: { dutyActive: true, lat, lng } }
      );
      if (lat != null && lng != null) setCoords({ lat, lng });
      setLastPing(new Date(res.vendor.lastPingAt));
      setError("");
    } catch (e) {
      const message = (e as Error).message;
      if (message.includes("No-Vending Zone")) {
        // Moved into a no-vending zone: duty is no longer valid here.
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        setActive(false);
        setError(message);
      } else {
        setError("Location update failed — check your connection. Retrying…");
      }
    }
  }

  function startPingInterval() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => ping(pos.coords.latitude, pos.coords.longitude),
          () => setError("GPS unavailable — location not updated. Retrying…")
        );
      } else {
        setError("GPS unavailable on this device.");
      }
    }, 2 * 60 * 1000);
  }

  // If the dashboard loads with duty already ON, resume pinging;
  // otherwise lastPingAt goes stale and customers stop seeing the vendor.
  useEffect(() => {
    if (initial) startPingInterval();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggle() {
    const next = !active;
    setError("");
    setBusy(true);
    try {
      if (next) {
        // Going on duty requires a real GPS fix so the no-vending-zone
        // check can run. No GPS, no duty — with a clear message.
        if (typeof window === "undefined" || !navigator.geolocation) {
          setError("GPS is not available on this device, so duty status cannot be turned on.");
          setBusy(false);
          return;
        }
        const pos = await new Promise<GeolocationPosition | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (p) => resolve(p),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 8000 }
          );
        });
        if (!pos) {
          setError("Location permission is needed to go on duty. Please allow GPS access and try again.");
          setBusy(false);
          return;
        }
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        await api("/api/vendors/me/status", {
          method: "POST",
          auth: true,
          body: { dutyActive: true, lat: pos.coords.latitude, lng: pos.coords.longitude },
        });
        setLastPing(new Date());
        startPingInterval();
      } else {
        await api("/api/vendors/me/status", {
          method: "POST",
          auth: true,
          body: { dutyActive: false },
        });
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        setLastPing(null);
        setCoords(null);
      }
      setActive(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`rounded-3xl border-2 bg-white p-5 shadow-sm transition ${active ? "border-verified-500/40" : "border-slate-200/70"}`}>
      <p className="sv-eyebrow text-center text-slate-400">Duty Status · ड्यूटी स्थिति</p>
      <h2 className="mb-3 mt-1 text-center text-xl font-black tracking-tight text-civic-900">
        {active ? "🟢 You are OPEN" : "🔴 You are CLOSED"}
        <span className="block text-sm font-medium text-slate-500">
          {active ? "आप खुले हैं — ग्राहकों को दिख रहे हैं" : "आप बंद हैं — ग्राहकों को नहीं दिख रहे"}
        </span>
      </h2>

      <button
        type="button"
        role="switch"
        aria-checked={active}
        aria-label={active ? "Turn duty status off" : "Turn duty status on"}
        onClick={toggle}
        disabled={busy}
        className={`relative mx-auto flex h-32 w-full max-w-[16rem] items-center rounded-full border-4 shadow-inner transition-colors duration-300 ${
          active
            ? "border-verified-600 bg-verified-500 justify-end"
            : "border-red-700 bg-red-600 justify-start"
        } ${busy ? "opacity-60" : ""}`}
      >
        <span
          className={`flex h-24 w-24 items-center justify-center rounded-full bg-white text-4xl shadow-lg transition-transform`}
          aria-hidden
        >
          {active ? "👍" : "✋"}
        </span>
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className={`text-2xl font-black text-white text-contrast ${active ? "mr-24" : "ml-24"}`}>
            {active ? "ON" : "OFF"}
          </span>
        </span>
      </button>

      <p className="mt-3 text-center text-sm font-semibold text-slate-600">
        {active
          ? `📍 Sharing live location${lastPing ? ` · updated ${lastPing.toLocaleTimeString()}` : ""}`
          : "Tap to start sharing your live location"}
      </p>
      {active && coords && (
        <p className="mt-1 text-center font-mono text-xs font-bold text-verified-700 bg-verified-50 py-1 px-3 rounded-full mx-auto w-fit">
          🛰️ Live GPS: {coords.lat.toFixed(4)}° N, {coords.lng.toFixed(4)}° E
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-red-100 p-3 text-center font-semibold text-red-800">
          ⚠️ {error}
        </p>
      )}
    </div>
  );
}
