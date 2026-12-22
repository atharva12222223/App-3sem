"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", icon: "📋", label: "Approvals" },
  { href: "/admin/zones", icon: "🗺️", label: "Zones" },
  { href: "/admin/broadcast", icon: "📢", label: "Broadcast" },
  { href: "/customer", icon: "📍", label: "Public Map" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="sv-card scrollbar-hide sticky top-2 z-20 flex gap-1 overflow-x-auto p-1.5" aria-label="Admin sections">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[48px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-extrabold transition ${
              active ? "bg-civic-900 text-white shadow" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span aria-hidden>{t.icon}</span> {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
