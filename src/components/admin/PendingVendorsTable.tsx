"use client";

// Vendor registration queue with KYC document review and Approve / Reject
// actions. Reject and Delete confirm inline (no window.prompt/confirm, which
// look broken in an installed PWA). Responsive: table on desktop, cards on
// small screens.
import { useState } from "react";
import { api } from "@/lib/api-client";
import { categoryInfo } from "@/lib/categories";

export type PendingVendor = {
  phone: string;
  name: string;
  category: string;
  upiId?: string | null;
  lat?: number | null;
  lng?: number | null;
  createdAt: string;
  zone?: { name: string } | null;
  documents: { id: string; type: string; fileUrl: string; status: string }[];
};

const DOC_LABELS: Record<string, string> = {
  AADHAAR: "🪪 Aadhaar",
  FSSAI: "🍽️ FSSAI",
  MUNICIPAL_CERT: "🏛️ Municipal Cert",
};

const REJECT_PRESETS = ["Documents unclear", "Document mismatch", "Incomplete application", "Duplicate registration"];

const EMPTY_COPY: Record<string, { title: string; hint: string }> = {
  PENDING: { title: "No pending applications", hint: "New vendor registrations awaiting verification will appear here." },
  APPROVED: { title: "No approved vendors yet", hint: "Vendors you approve will be listed here and become discoverable to customers." },
  REJECTED: { title: "No rejected applications", hint: "Applications you reject, with the reason sent to the vendor, will appear here." },
};

type PendingAction = { phone: string; name: string; kind: "REJECT" | "DELETE" };

export function PendingVendorsTable({
  vendors,
  onDecided,
  status = "PENDING",
}: {
  vendors: PendingVendor[];
  onDecided: () => void;
  status?: string;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState(REJECT_PRESETS[0]);

  async function approve(v: PendingVendor) {
    setBusy(v.phone);
    setError("");
    setNotice("");
    try {
      await api(`/api/admin/vendors/${v.phone}`, { method: "POST", auth: true, body: { action: "APPROVE" } });
      setNotice(`✓ ${v.name} approved — they are now municipality-verified and discoverable to customers.`);
      onDecided();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function confirmPending() {
    if (!pending) return;
    setBusy(pending.phone);
    setError("");
    setNotice("");
    try {
      if (pending.kind === "REJECT") {
        await api(`/api/admin/vendors/${pending.phone}`, {
          method: "POST",
          auth: true,
          body: { action: "REJECT", reason: reason.trim() || REJECT_PRESETS[0] },
        });
        setNotice(`✗ ${pending.name} rejected — reason sent to the vendor.`);
      } else {
        await api(`/api/admin/vendors/${pending.phone}`, { method: "DELETE", auth: true });
        setNotice(`🗑️ Registration for ${pending.name} deleted permanently.`);
      }
      setPending(null);
      onDecided();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const filtered = vendors.filter(
    (v) =>
      v.name.toLowerCase().includes(search.toLowerCase()) ||
      v.phone.includes(search) ||
      v.category.toLowerCase().includes(search.toLowerCase())
  );
  const empty = EMPTY_COPY[status] ?? EMPTY_COPY.PENDING;

  return (
    <div className="space-y-3">
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400" aria-hidden>🔍</span>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter queue by name, phone, category…"
          aria-label="Filter vendor queue"
          className="sv-input py-3 pl-10 pr-16 text-base shadow-sm"
        />
        {search && (
          <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-1/2 min-h-[40px] -translate-y-1/2 rounded-lg px-2.5 text-xs font-extrabold text-civic-700 hover:bg-civic-50">
            Clear
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-verified-500/30 bg-verified-50 p-3.5 text-sm font-bold text-verified-700">{notice}</p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-bold text-red-800">⚠️ {error}</p>
      )}

      {/* Inline confirm panel for Reject / Delete */}
      {pending && (
        <div role="alertdialog" aria-label={pending.kind === "REJECT" ? `Reject ${pending.name}` : `Delete ${pending.name}`}
          className={`rounded-2xl border-2 p-4 shadow-sm ${pending.kind === "REJECT" ? "border-amber-300 bg-amber-50" : "border-red-300 bg-red-50"}`}>
          <p className="font-extrabold text-slate-900">
            {pending.kind === "REJECT" ? `✗ Reject ${pending.name}?` : `🗑️ Delete ${pending.name}'s registration?`}
          </p>
          {pending.kind === "REJECT" ? (
            <>
              <p className="mt-1 text-sm font-semibold text-slate-600">The reason below is sent to the vendor. Pick one or write your own:</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {REJECT_PRESETS.map((p) => (
                  <button key={p} type="button" onClick={() => setReason(p)} aria-pressed={reason === p}
                    className={`min-h-[44px] rounded-full border-2 px-3.5 py-2 text-xs font-extrabold transition ${reason === p ? "border-amber-600 bg-amber-600 text-white" : "border-amber-300 bg-white text-amber-900 hover:border-amber-500"}`}>
                    {p}
                  </button>
                ))}
              </div>
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200}
                aria-label="Rejection reason sent to vendor" placeholder="Rejection reason…"
                className="sv-input mt-3 border-amber-300 text-base" />
            </>
          ) : (
            <p className="mt-1 text-sm font-semibold text-slate-600">
              This permanently removes the registration and its documents. This cannot be undone.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={confirmPending} disabled={busy === pending.phone}
              className={`min-h-[48px] flex-1 rounded-xl px-5 py-3 font-extrabold text-white shadow transition active:scale-[0.98] disabled:opacity-50 sm:flex-none ${pending.kind === "REJECT" ? "bg-amber-600 hover:bg-amber-700" : "bg-red-600 hover:bg-red-700"}`}>
              {busy === pending.phone ? "Working…" : pending.kind === "REJECT" ? "✗ Confirm rejection" : "🗑️ Yes, delete permanently"}
            </button>
            <button type="button" onClick={() => setPending(null)} disabled={busy === pending.phone}
              className="sv-btn-ghost min-h-[48px] flex-1 sm:flex-none">
              Cancel
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="sv-card p-10 text-center">
          <p className="text-4xl" aria-hidden>{search ? "🔍" : "📋"}</p>
          <p className="mt-3 text-lg font-extrabold text-slate-800">{search ? "No vendors match your search" : empty.title}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm font-medium text-slate-500">
            {search ? `Nothing matches “${search}” in this queue. Try a name, phone number or category.` : empty.hint}
          </p>
          {search && (
            <button type="button" onClick={() => setSearch("")} className="sv-btn-primary mt-4">Show full queue</button>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs font-bold text-slate-500" role="status">
            Showing {filtered.length} of {vendors.length} {vendors.length === 1 ? "registration" : "registrations"}
          </p>

          {/* Desktop table */}
          <div className="sv-card hidden overflow-hidden lg:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-civic-900 text-white">
                <tr>
                  <th className="px-4 py-3.5 font-extrabold">Vendor</th>
                  <th className="px-4 py-3.5 font-extrabold">Category</th>
                  <th className="px-4 py-3.5 font-extrabold">Zone</th>
                  <th className="px-4 py-3.5 font-extrabold">KYC Documents</th>
                  <th className="px-4 py-3.5 font-extrabold">Applied</th>
                  <th className="px-4 py-3.5 text-right font-extrabold">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((v) => (
                  <tr key={v.phone} className="transition hover:bg-civic-50/60">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={v.name} />
                        <div className="min-w-0">
                          <p className="truncate font-extrabold text-slate-900">{v.name}</p>
                          <p className="text-xs font-semibold text-slate-500">+{v.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-semibold">{categoryInfo(v.category).icon} {categoryInfo(v.category).en}</td>
                    <td className="px-4 py-3.5 font-medium text-slate-600">{v.zone?.name ?? "—"}</td>
                    <td className="px-4 py-3.5"><DocChips vendor={v} /></td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-500">
                      {new Date(v.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-2">
                        <DecisionButtons vendor={v} busy={busy} onApprove={approve}
                          onReject={(x) => { setReason(REJECT_PRESETS[0]); setPending({ phone: x.phone, name: x.name, kind: "REJECT" }); }}
                          onDelete={(x) => setPending({ phone: x.phone, name: x.name, kind: "DELETE" })} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 lg:hidden">
            {filtered.map((v) => (
              <article key={v.phone} className="sv-card p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={v.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold text-slate-900">{v.name}</p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500">
                      {categoryInfo(v.category).icon} {categoryInfo(v.category).en} · +{v.phone}
                    </p>
                    <p className="text-xs font-medium text-slate-400">
                      {v.zone?.name ?? "No zone assigned"} · Applied {new Date(v.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                  <a href={`tel:+${v.phone}`} title="Call applicant" aria-label={`Call ${v.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-base transition hover:bg-slate-200">📞</a>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                  <span className="mr-1 text-xs font-bold text-slate-500">KYC Docs:</span>
                  <DocChips vendor={v} />
                </div>
                <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                  <DecisionButtons vendor={v} busy={busy} full onApprove={approve}
                    onReject={(x) => { setReason(REJECT_PRESETS[0]); setPending({ phone: x.phone, name: x.name, kind: "REJECT" }); }}
                    onDelete={(x) => setPending({ phone: x.phone, name: x.name, kind: "DELETE" })} />
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return (
    <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-civic-100 text-sm font-black text-civic-800">
      {initials}
    </span>
  );
}

function DocChips({ vendor }: { vendor: PendingVendor }) {
  if (vendor.documents.length === 0) {
    return <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-extrabold text-red-800">✗ None uploaded</span>;
  }
  return (
    <span className="flex flex-wrap gap-1.5">
      {vendor.documents.map((d) => (
        <a key={d.id} href={d.fileUrl} target="_blank" rel="noreferrer"
          className="rounded-full bg-civic-50 px-2.5 py-1.5 text-xs font-extrabold text-civic-700 underline-offset-2 transition hover:bg-civic-600 hover:text-white">
          {DOC_LABELS[d.type] ?? d.type} ↗
        </a>
      ))}
    </span>
  );
}

function DecisionButtons({
  vendor, busy, onApprove, onReject, onDelete, full = false,
}: {
  vendor: PendingVendor;
  busy: string | null;
  onApprove: (v: PendingVendor) => void;
  onReject: (v: PendingVendor) => void;
  onDelete: (v: PendingVendor) => void;
  full?: boolean;
}) {
  const disabled = busy === vendor.phone;
  return (
    <>
      <button type="button" onClick={() => onApprove(vendor)} disabled={disabled}
        className={`${full ? "flex-1" : ""} min-h-[48px] rounded-xl bg-verified-500 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-verified-600 active:scale-95 disabled:opacity-50`}>
        {disabled ? "…" : "✓ Approve"}
      </button>
      <button type="button" onClick={() => onReject(vendor)} disabled={disabled}
        className={`${full ? "flex-1" : ""} min-h-[48px] rounded-xl border-2 border-amber-500 bg-white px-4 py-2.5 text-sm font-extrabold text-amber-700 transition hover:bg-amber-50 active:scale-95 disabled:opacity-50`}>
        ✗ Reject
      </button>
      <button type="button" onClick={() => onDelete(vendor)} disabled={disabled}
        title="Delete registration permanently" aria-label={`Delete ${vendor.name}'s registration`}
        className="min-h-[48px] rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-extrabold text-red-600 transition hover:bg-red-100 active:scale-95 disabled:opacity-50">
        🗑️
      </button>
    </>
  );
}
