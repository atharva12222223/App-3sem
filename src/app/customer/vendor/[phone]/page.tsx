"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, getSession } from "@/lib/api-client";
import { categoryInfo } from "@/lib/categories";
import { formatDistance, haversineKm } from "@/lib/geo";
import { VerifiedBadge } from "@/components/customer/VerifiedBadge";
import { StarRating } from "@/components/customer/StarRating";
import { UPIPayButton } from "@/components/customer/UPIPayButton";
import { ReviewSection, ReviewRecord } from "@/components/customer/ReviewSection";

const MapView = dynamic(
  () => import("@/components/customer/MapView").then((m) => m.MapView),
  { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-slate-200" /> }
);

type VendorDetail = {
  phone: string;
  name: string;
  nameVernacular?: string | null;
  category: string;
  verificationStatus: string;
  upiId?: string | null;
  lat?: number | null;
  lng?: number | null;
  rating: number;
  ratingCount: number;
  dutyActive: boolean;
  lastPingAt?: string | null;
  zone?: { name: string } | null;
};

export default function VendorDetailPage() {
  const { phone } = useParams<{ phone: string }>();
  const [vendor, setVendor] = useState<VendorDetail | null>(null);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favBusy, setFavBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [favError, setFavError] = useState("");
  const [isCustomer, setIsCustomer] = useState(false);

  const load = useCallback(async () => {
    setLoadError("");
    const [vRes, rRes] = await Promise.all([
      api<{ vendor: VendorDetail }>(`/api/vendors/${phone}`),
      api<{ reviews: ReviewRecord[] }>(`/api/vendors/${phone}/reviews`),
    ]);
    setVendor(vRes.vendor);
    setReviews(rRes.reviews);

    if (vRes.vendor.lat != null && vRes.vendor.lng != null && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          setDistanceKm(
            haversineKm(pos.coords.latitude, pos.coords.longitude, vRes.vendor.lat!, vRes.vendor.lng!)
          ),
        () => {}
      );
    }
  }, [phone]);

  useEffect(() => {
    load().catch(() =>
      setLoadError("Could not load this vendor. Check your connection and try again.")
    );
  }, [load]);

  // Favorite state
  useEffect(() => {
    setIsCustomer(getSession()?.role === "CUSTOMER");
    if (getSession()?.role !== "CUSTOMER") return;
    api<{ favorites: { vendorPhone: string }[] }>("/api/customers/me/favorites", { auth: true })
      .then((res) => setIsFavorite(res.favorites.some((f) => f.vendorPhone === phone)))
      .catch(() => {});
  }, [phone]);

  async function toggleFavorite() {
    setFavBusy(true);
    setFavError("");
    try {
      if (isFavorite) {
        await api(`/api/customers/me/favorites?vendorPhone=${phone}`, {
          method: "DELETE",
          auth: true,
        });
        setIsFavorite(false);
      } else {
        await api("/api/customers/me/favorites", {
          method: "POST",
          auth: true,
          body: { vendorPhone: phone },
        });
        setIsFavorite(true);
      }
    } catch {
      setFavError("Could not update your favourites. Please try again.");
    } finally {
      setFavBusy(false);
    }
  }

  if (!vendor) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        {loadError ? (
          <>
            <p role="alert" className="font-bold text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={() =>
                load().catch(() =>
                  setLoadError("Could not load this vendor. Check your connection and try again.")
                )
              }
              className="min-h-[48px] rounded-xl bg-civic-600 px-6 py-3 font-extrabold text-white shadow"
            >
              Try again
            </button>
            <Link href="/customer" className="text-sm font-bold text-civic-600 underline">
              ← Back to map
            </Link>
          </>
        ) : (
          <p className="animate-pulse font-bold text-slate-500">Loading vendor…</p>
        )}
      </main>
    );
  }

  const cat = categoryInfo(vendor.category);

  return (
    <main className="mx-auto min-h-screen w-full max-w-lg space-y-4 px-4 py-4 pb-nav pt-safe">
      <Link href="/customer" className="inline-block text-sm font-bold text-civic-600 underline">
        ← Back to map / नक्शे पर वापस
      </Link>

      {/* Vendor detail card */}
      <article className="rounded-3xl bg-white p-5 shadow-lg">
        <div className="flex items-start gap-4">
          <span
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-4xl"
            aria-hidden
          >
            {cat.icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900">{vendor.name}</h1>
              {vendor.verificationStatus === "APPROVED" && <VerifiedBadge />}
            </div>
            {vendor.nameVernacular && (
              <p className="text-slate-500">{vendor.nameVernacular}</p>
            )}
            <p className="mt-1 text-sm font-bold text-slate-600">
              {cat.en} · {cat.hi}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm font-bold">
          <div className="rounded-xl bg-amber-50 p-3">
            <StarRating value={vendor.rating} readOnly size="sm" />
            <p className="mt-1 text-amber-700">
              {vendor.rating > 0 ? `${vendor.rating.toFixed(1)} ★ (${vendor.ratingCount})` : "New"}
            </p>
          </div>
          <div className="rounded-xl bg-civic-50 p-3">
            <p className="text-2xl" aria-hidden>📍</p>
            <p className="mt-1 text-civic-700">
              {distanceKm != null ? formatDistance(distanceKm) : "—"}
            </p>
          </div>
          <div className={`rounded-xl p-3 ${vendor.dutyActive ? "bg-green-50" : "bg-slate-50"}`}>
            <p className="text-2xl" aria-hidden>{vendor.dutyActive ? "🟢" : "🔴"}</p>
            <p className={`mt-1 ${vendor.dutyActive ? "text-green-700" : "text-slate-500"}`}>
              {vendor.dutyActive ? "Open now" : "Closed"}
            </p>
          </div>
        </div>

        {vendor.zone && (
          <p className="mt-3 text-sm text-slate-500">
            🏛️ Authorized vending zone: <strong>{vendor.zone.name}</strong>
          </p>
        )}

        {/* Action bar: Directions, Call, Share */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {vendor.lat != null && vendor.lng != null ? (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${vendor.lat},${vendor.lng}`}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center justify-center rounded-xl bg-slate-100 p-2 text-xs font-bold text-slate-700 hover:bg-slate-200 active:scale-95 transition"
            >
              <span className="text-xl">🧭</span>
              Directions
            </a>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl bg-slate-50 p-2 text-xs font-bold text-slate-400 opacity-60">
              <span className="text-xl">🧭</span>
              No GPS
            </div>
          )}
          <a
            href={`tel:+${vendor.phone}`}
            className="flex flex-col items-center justify-center rounded-xl bg-slate-100 p-2 text-xs font-bold text-slate-700 hover:bg-slate-200 active:scale-95 transition"
          >
            <span className="text-xl">📞</span>
            Call
          </a>
          <button
            type="button"
            onClick={() => {
              const shareData = {
                title: `${vendor.name} — Street Vendor`,
                text: `Check out ${vendor.name} on Sadak Vyapar!`,
                url: window.location.href,
              };
              if (navigator.share) {
                navigator.share(shareData).catch(() => {});
              } else {
                window.open(
                  `https://api.whatsapp.com/send?text=${encodeURIComponent(
                    `Check out ${vendor.name} on Sadak Vyapar: ${window.location.href}`
                  )}`,
                  "_blank"
                );
              }
            }}
            className="flex flex-col items-center justify-center rounded-xl bg-green-50 p-2 text-xs font-bold text-green-700 hover:bg-green-100 active:scale-95 transition border border-green-200"
          >
            <span className="text-xl">💬</span>
            Share
          </button>
        </div>

        {!isCustomer ? (
          <Link
            href="/customer/login"
            className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-xl border-2 border-slate-200 bg-white py-3 font-extrabold text-slate-700 transition hover:border-amber-400"
          >
            ❤️ Login to save as favorite
          </Link>
        ) : (
          <button
            type="button"
            onClick={toggleFavorite}
            disabled={favBusy}
            className={`mt-3 min-h-[48px] w-full rounded-xl border-2 py-3 font-extrabold transition ${
              isFavorite
                ? "border-amber-400 bg-amber-50 text-amber-700"
                : "border-slate-200 bg-white text-slate-700 hover:border-amber-400"
            } disabled:opacity-50`}
          >
            {isFavorite ? "💛 Saved as favorite" : "🤍 Save as favorite"}
          </button>
        )}
        {favError && (
          <p role="alert" className="mt-2 rounded-lg bg-red-100 p-3 text-center text-sm font-semibold text-red-800">
            {favError}
          </p>
        )}
      </article>

      {/* Mini map */}
      {vendor.lat != null && vendor.lng != null && (
        <div className="h-48 overflow-hidden rounded-3xl shadow">
          <MapView
            vendors={[{
              phone: vendor.phone,
              name: vendor.name,
              category: vendor.category,
              lat: vendor.lat!,
              lng: vendor.lng!,
              rating: vendor.rating,
              distanceKm,
            }]}
            zones={[]}
            userPos={null}
            focusVendor={[vendor.lat, vendor.lng]}
          />
        </div>
      )}

      {/* UPI payment */}
      {vendor.upiId ? (
        <UPIPayButton upiId={vendor.upiId} payeeName={vendor.name} />
      ) : (
        <div className="rounded-2xl bg-white p-4 text-center text-sm font-semibold text-slate-500 shadow">
          💳 This vendor has not linked a UPI ID yet. Pay cash or ask them to add one.
        </div>
      )}

      {/* Reviews */}
      <ReviewSection vendorPhone={vendor.phone} reviews={reviews} onSubmitted={load} />
    </main>
  );
}
