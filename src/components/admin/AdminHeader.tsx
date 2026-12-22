"use client";

// Shared header for the three admin pages so Approvals / Zones / Broadcast
// look and navigate identically.
import Link from "next/link";
import type { ReactNode } from "react";

export function AdminHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-civic-900 to-civic-600 px-5 py-5 text-white shadow-lg sm:px-6">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-vendor-500/25 blur-2xl" />
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="sv-eyebrow text-civic-200">🏛️ Municipal Admin · नगरपालिका</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight">{title}</h1>
          {subtitle && <div className="mt-1 text-sm font-semibold text-civic-100">{subtitle}</div>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link href="/" className="inline-flex min-h-[44px] items-center rounded-xl bg-white/10 px-3.5 py-2 text-xs font-extrabold ring-1 ring-white/35 transition hover:bg-white/20">
            ← Home
          </Link>
          {children}
        </div>
      </div>
    </header>
  );
}
