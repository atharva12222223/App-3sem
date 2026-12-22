import Link from "next/link";
import Image from "next/image";
import { LanguageToggle } from "@/components/LanguageToggle";
import { AppInstallBanner } from "@/components/AppInstallBanner";

const portals = [
  {
    href: "/customer",
    icon: "📍",
    eyebrow: "For Customers · ग्राहक",
    title: "Find Vendors Near You",
    subtitle: "Discover verified street vendors on a live map — ratings, directions, UPI payment.",
    cta: "Explore vendors",
    bg: "bg-civic-600 hover:bg-civic-700",
  },
  {
    href: "/vendor",
    icon: "🛒",
    eyebrow: "For Vendors · विक्रेता",
    title: "I am a Vendor",
    subtitle: "Register once, get a Digital ID with QR, and go live for customers nearby.",
    cta: "Vendor login / register",
    bg: "bg-vendor-600 hover:bg-vendor-700",
  },
  {
    href: "/admin",
    icon: "🏛️",
    eyebrow: "For Municipal Officers · नगरपालिका",
    title: "Municipal Admin",
    subtitle: "Verify vendor applications, demarcate vending zones, send broadcasts.",
    cta: "Admin login",
    bg: "bg-slate-800 hover:bg-slate-900",
  },
];

const stats = [
  { value: "3", label: "Portals — customer, vendor & municipal" },
  { value: "10", label: "Vendor categories, food to footwear" },
  { value: "QR + UPI", label: "Digital ID customers can scan & pay" },
  { value: "OTP", label: "Password-free login on any phone" },
];

const features = [
  { icon: "✅", title: "Municipality-verified registry", text: "Every vendor is checked against KYC documents by the Town Vending Committee before the verified badge appears." },
  { icon: "🗺️", title: "Live discovery map", text: "Customers see who is open right now, how far away they are, and the vending zones demarcated by the municipality." },
  { icon: "🪪", title: "Digital ID & QR", text: "Approved vendors get a digital identity card with a scannable QR linking to their profile, reviews and UPI payment." },
  { icon: "📢", title: "Zones & broadcasts", text: "Officers draw vending / no-vending zones on the map and alert vendors about diversions, weather and meetings." },
];

const steps = [
  { n: "1", title: "Vendor registers", text: "Phone OTP login, shop details and KYC documents — in minutes, in Hindi or English." },
  { n: "2", title: "Municipality verifies", text: "An officer reviews the application and approves it from the admin dashboard." },
  { n: "3", title: "Customers discover", text: "The vendor goes on duty, appears on the map, and customers find, rate and pay them." },
];

export default function LandingPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-4 pb-nav pt-safe sm:px-6">
      <header className="flex items-center justify-between gap-3 pt-3">
        <Link href="/" className="flex items-center gap-3" aria-label="Sadak Vyapar home">
          <span className="relative block h-11 w-11 overflow-hidden rounded-[22%] shadow-md ring-1 ring-slate-900/10">
            <Image src="/apple-touch-icon.png" alt="" width={44} height={44} priority className="h-full w-full object-cover" />
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-black tracking-tight text-civic-900">Sadak Vyapar</span>
            <span className="block text-xs font-semibold text-slate-500">सड़क व्यापार · Street Vendor Registry</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <LanguageToggle compact />
          <Link href="/admin" className="sv-btn-ghost hidden sm:inline-flex">🏛️ Admin Login</Link>
        </div>
      </header>

      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-civic-900 via-civic-800 to-civic-600 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-vendor-500/25 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-verified-500/20 blur-2xl" />
        <div className="relative max-w-2xl">
          <p className="sv-eyebrow text-civic-200">Digital registry · Customer discovery · Municipal governance</p>
          <h1 className="mt-3 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl">
            Every street vendor,<br />
            <span className="text-vendor-200">verified &amp; discoverable.</span>
          </h1>
          <p className="mt-4 max-w-xl text-base font-medium leading-relaxed text-civic-100 sm:text-lg">
            Sadak Vyapar brings India&apos;s street vendors onto one trusted platform — digital
            identity for vendors, live discovery for customers, and zone management for municipalities.
          </p>
          <p className="mt-2 text-sm font-semibold text-civic-200">
            स्ट्रीट वेंडर डिजिटल रजिस्ट्री — विक्रेता, ग्राहक और नगरपालिका, एक ही मंच पर।
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/customer" className="inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-vendor-500 px-6 py-3 font-extrabold text-white shadow-lg transition hover:bg-vendor-600 active:scale-[0.98]">
              📍 Find vendors near me
            </Link>
            <Link href="/vendor" className="inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-white/10 px-6 py-3 font-extrabold text-white ring-1 ring-white/40 backdrop-blur transition hover:bg-white/20 active:scale-[0.98]">
              🛒 Register as a vendor
            </Link>
          </div>
        </div>
      </section>

      <AppInstallBanner />

      <nav aria-label="Choose your portal" className="grid gap-4 md:grid-cols-3">
        {portals.map((p) => (
          <Link key={p.href} href={p.href} className={`${p.bg} group flex flex-col gap-3 rounded-3xl p-6 text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.99]`}>
            <span className="flex items-start justify-between">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-3xl ring-1 ring-white/25" aria-hidden>{p.icon}</span>
              <span aria-hidden className="text-2xl opacity-70 transition group-hover:translate-x-1 group-hover:opacity-100">→</span>
            </span>
            <span>
              <span className="sv-eyebrow block opacity-80">{p.eyebrow}</span>
              <span className="mt-1 block text-xl font-extrabold">{p.title}</span>
              <span className="mt-1 block text-sm font-medium leading-relaxed opacity-90">{p.subtitle}</span>
            </span>
            <span className="mt-auto pt-1 text-sm font-extrabold underline-offset-4 group-hover:underline">{p.cta} →</span>
          </Link>
        ))}
      </nav>

      <section aria-label="Sadak Vyapar at a glance" className="sv-card grid grid-cols-2 gap-x-4 gap-y-6 px-6 py-6 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="text-center sm:text-left">
            <p className="text-2xl font-black tracking-tight text-civic-900 sm:text-3xl">{s.value}</p>
            <p className="mt-1 text-sm font-semibold leading-snug text-slate-500">{s.label}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="features-heading" className="space-y-4">
        <div>
          <p className="sv-eyebrow text-vendor-600">Why Sadak Vyapar</p>
          <h2 id="features-heading" className="mt-1 text-2xl font-black tracking-tight text-civic-900">Built for the street, trusted by the city</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <article key={f.title} className="sv-card p-5 transition hover:shadow-md">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-civic-50 text-2xl" aria-hidden>{f.icon}</span>
              <h3 className="mt-3 font-extrabold text-slate-900">{f.title}</h3>
              <p className="mt-1 text-sm font-medium leading-relaxed text-slate-500">{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="how-heading" className="sv-card px-6 py-6">
        <p className="sv-eyebrow text-vendor-600">How it works</p>
        <h2 id="how-heading" className="mt-1 text-2xl font-black tracking-tight text-civic-900">From registration to recognition</h2>
        <ol className="mt-5 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-civic-900 text-base font-black text-white" aria-hidden>{s.n}</span>
              <span>
                <span className="block font-extrabold text-slate-900">{s.title}</span>
                <span className="mt-0.5 block text-sm font-medium leading-relaxed text-slate-500">{s.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-auto space-y-5 rounded-3xl bg-civic-900 px-6 py-7 text-civic-100 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-sm">
            <p className="text-lg font-black text-white">Sadak Vyapar</p>
            <p className="mt-1 text-sm font-medium leading-relaxed text-civic-200">
              An initiative aligned with the Street Vendors (Protection of Livelihood and
              Regulation of Street Vending) Act, 2014 · PM SVANidhi.
            </p>
          </div>
          <nav aria-label="Portals" className="flex flex-col gap-2 text-sm font-bold">
            <Link href="/customer" className="hover:text-white hover:underline">📍 Customer — Explore Vendors</Link>
            <Link href="/vendor" className="hover:text-white hover:underline">🛒 Vendor Login / Register</Link>
            <Link href="/admin" className="hover:text-white hover:underline">🏛️ Municipal Admin Login</Link>
          </nav>
          <div className="rounded-2xl bg-white p-3"><LanguageToggle /></div>
        </div>
        <p className="border-t border-white/15 pt-4 text-center text-xs font-semibold text-civic-200">
          Verified vendors · Live map · Digital ID with QR &amp; UPI — installable as an app on your phone.
        </p>
      </footer>
    </main>
  );
}
