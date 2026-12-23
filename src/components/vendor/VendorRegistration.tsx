"use client";

// Vendor registration as a 4-step application:
//   1 Personal details   2 Business details   3 KYC documents   4 Review
// Nothing is saved until "Submit application" on the review step: the
// profile is created (status PENDING municipal approval), then the
// staged KYC files are uploaded. If an upload fails mid-submit the
// vendor stays on Review with a retry that resumes where it left off,
// instead of losing the whole form.
//
// Icon-first, big tap targets and bilingual labels throughout, so it
// works outdoors and with low literacy. Validation rules live in
// @/lib/vendor-validation and are shared with the API routes.
import { ReactNode, useEffect, useRef, useState } from "react";
import { CATEGORIES, CategoryId, categoryInfo } from "@/lib/categories";
import { api } from "@/lib/api-client";
import { isValidUpiId } from "@/lib/upi";
import {
  VendorFieldErrors,
  VendorRegistrationInput,
  VENDOR_LIMITS,
  formatIndianPhone,
  requiredDocTypes,
  validateBusiness,
  validateOwnerName,
  validateVendorRegistration,
} from "@/lib/vendor-validation";
import {
  DOC_DEFS,
  DocType,
  DocumentUpload,
  uploadVendorDocument,
} from "@/components/vendor/DocumentUpload";

const STEPS = [
  { n: 1, en: "Personal", hi: "व्यक्तिगत", icon: "👤" },
  { n: 2, en: "Business", hi: "व्यवसाय", icon: "🏪" },
  { n: 3, en: "Documents", hi: "दस्तावेज़", icon: "📄" },
  { n: 4, en: "Review", hi: "जाँच", icon: "✅" },
] as const;

type LocationState = "idle" | "locating" | "captured" | "denied" | "unsupported";

const EMPTY: VendorRegistrationInput = {
  ownerName: "",
  name: "",
  nameVernacular: "",
  category: "",
  upiId: "",
  address: "",
  area: "",
  city: "",
  description: "",
};

function inputCls(hasError: boolean): string {
  return `min-h-[52px] w-full rounded-xl border-2 bg-white px-4 py-3 text-base font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
    hasError
      ? "border-red-400 focus:border-red-500 focus:ring-red-100"
      : "border-slate-300 focus:border-vendor-600 focus:ring-vendor-100"
  }`;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm font-bold text-red-700">
      ⚠️ {message}
    </p>
  );
}

function Label({
  htmlFor,
  children,
  optional,
}: {
  htmlFor: string;
  children: ReactNode;
  optional?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-extrabold text-slate-800">
      {children}{" "}
      {optional ? (
        <span className="font-semibold text-slate-400">(optional / वैकल्पिक)</span>
      ) : (
        <span className="text-vendor-600" aria-hidden>*</span>
      )}
    </label>
  );
}

export function VendorRegistration({
  phone,
  onRegistered,
}: {
  phone: string;
  onRegistered: () => void;
}) {
  const [step, setStep] = useState(1);
  const [fields, setFields] = useState<VendorRegistrationInput>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<keyof VendorRegistrationInput, boolean>>>({});
  const [attempted, setAttempted] = useState<Record<number, boolean>>({});
  const [stagedFiles, setStagedFiles] = useState<Partial<Record<DocType, File>>>({});
  const [docErrors, setDocErrors] = useState<Partial<Record<DocType, string>>>({});
  const [declaration, setDeclaration] = useState(false);
  const [declarationError, setDeclarationError] = useState("");
  const [locationState, setLocationState] = useState<LocationState>("idle");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>({ lat: 15.8155, lng: 74.492 }); // default pin: SGBIT, Belagavi
  const [locationNote, setLocationNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitPhase, setSubmitPhase] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [liveOnMap, setLiveOnMap] = useState(false);
  // Resume state for a partially-completed submit.
  const profileCreated = useRef(false);
  const uploadedDocs = useRef<Set<DocType>>(new Set());
  const formRef = useRef<HTMLFormElement | null>(null);
  const firstRender = useRef(true);

  const errors: VendorFieldErrors = validateVendorRegistration(fields);
  const requiredDocs = requiredDocTypes(fields.category);
  const cat = fields.category ? categoryInfo(fields.category) : null;

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step, submitted]);

  function setField(key: keyof VendorRegistrationInput, value: string) {
    setFields((prev) => ({ ...prev, [key]: value }));
    // Editing after a partial submit means the saved profile is stale;
    // re-send it on retry (the API upserts while still PENDING).
    if (profileCreated.current) profileCreated.current = false;
  }

  function showError(key: keyof VendorRegistrationInput, forStep: number): string | undefined {
    return touched[key] || attempted[forStep] ? errors[key] : undefined;
  }

  function focusFirstError(keys: (keyof VendorRegistrationInput)[]) {
    const key = keys.find((k) => errors[k]);
    if (key) document.getElementById(`field-${key}`)?.focus();
  }

  function stepIsValid(n: number): boolean {
    if (n === 1) return !validateOwnerName(fields.ownerName);
    if (n === 2)
      return Object.keys(validateBusiness(fields, { requireLocation: true })).length === 0;
    if (n === 3) return requiredDocs.every((t) => stagedFiles[t as DocType]);
    return true;
  }

  function goNext() {
    setAttempted((prev) => ({ ...prev, [step]: true }));
    if (step === 1 && !stepIsValid(1)) return focusFirstError(["ownerName"]);
    if (step === 2 && !stepIsValid(2))
      return focusFirstError([
        "name", "nameVernacular", "category", "upiId",
        "address", "area", "city", "description",
      ]);
    if (step === 3 && !stepIsValid(3)) {
      const missing: Partial<Record<DocType, string>> = {};
      for (const t of requiredDocs) {
        if (!stagedFiles[t as DocType]) {
          const def = DOC_DEFS.find((d) => d.type === t);
          missing[t as DocType] =
            t === "FSSAI"
              ? "Food vendors must attach their FSSAI licence. / FSSAI लाइसेंस आवश्यक है।"
              : `Please attach your ${def?.en ?? "document"} to continue. / आगे बढ़ने के लिए दस्तावेज़ जोड़ें।`;
        }
      }
      setDocErrors(missing);
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  }

  function captureLocation() {
    if (!navigator.geolocation) {
      setLocationState("unsupported");
      return;
    }
    setLocationState("locating");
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
          // Far/inaccurate PC location: keep the SGBIT Belagavi pin.
          setCoords({ lat: 15.8155, lng: 74.492 });
          setLocationNote("Device location looks far from Belagavi — pin kept at SGBIT, Belagavi.");
        } else {
          setCoords({ lat, lng });
          setLocationNote("");
        }
        setLocationState("captured");
        if (profileCreated.current) profileCreated.current = false;
      },
      () => {
        setCoords({ lat: 15.8155, lng: 74.492 });
        setLocationState("denied");
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }

  async function submit() {
    setAttempted({ 1: true, 2: true, 3: true, 4: true });
    if (!stepIsValid(1)) return setStep(1);
    if (!stepIsValid(2)) return setStep(2);
    if (!stepIsValid(3)) return setStep(3);
    if (!declaration) {
      setDeclarationError(
        "Please tick the declaration to submit. / जमा करने के लिए घोषणा पर टिक करें।"
      );
      return;
    }
    setDeclarationError("");
    setSubmitError("");
    setBusy(true);
    try {
      if (!profileCreated.current) {
        setSubmitPhase("Submitting your application… / आवेदन जमा हो रहा है…");
        const res = await api<{ liveOnMap?: boolean }>("/api/vendors", {
          method: "POST",
          auth: true,
          body: {
            ownerName: fields.ownerName.trim(),
            name: fields.name.trim(),
            nameVernacular: fields.nameVernacular.trim(),
            category: fields.category,
            upiId: fields.upiId.trim(),
            address: fields.address.trim(),
            area: fields.area.trim(),
            city: fields.city.trim(),
            description: fields.description.trim(),
            ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
          },
        });
        setLiveOnMap(!!res.liveOnMap);
        profileCreated.current = true;
      }

      const pending = DOC_DEFS.filter(
        (d) => stagedFiles[d.type] && !uploadedDocs.current.has(d.type)
      );
      for (let i = 0; i < pending.length; i++) {
        const def = pending[i];
        setSubmitPhase(
          `Uploading ${def.en} (${i + 1} of ${pending.length})… / दस्तावेज़ अपलोड हो रहा है…`
        );
        await uploadVendorDocument(def.type, stagedFiles[def.type] as File);
        uploadedDocs.current.add(def.type);
      }

      setSubmitted(true);
    } catch (e) {
      setSubmitError(
        profileCreated.current
          ? `Your application is saved, but a document could not be uploaded: ${(e as Error).message} Please check your connection and tap “Retry upload”.`
          : `Could not submit: ${(e as Error).message} Please check your connection and try again — nothing you entered is lost.`
      );
    } finally {
      setBusy(false);
      setSubmitPhase("");
    }
  }

  // ───────────────────────── Success ─────────────────────────
  if (submitted) {
    const applicationId = `SVY-${phone.slice(-8)}`;
    return (
      <div className="space-y-5 text-center">
        <div
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-verified-100 text-4xl"
          aria-hidden
        >
          ✅
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-civic-900">
            {liveOnMap ? "Registration complete — you are live! 🎉" : "Application submitted!"}
          </h2>
          <p className="mt-1 font-semibold text-slate-500">
            {liveOnMap ? "पंजीकरण पूरा — आपका ठेला मैप पर लाइव है 🙏" : "आवेदन जमा हो गया है 🙏"}
          </p>
          {liveOnMap ? (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-verified-300 bg-verified-50 px-3.5 py-1.5 text-sm font-extrabold text-verified-800">
              📍 Your stall is now live on the map / आपका ठेला मैप पर लाइव है
            </p>
          ) : (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-sm font-extrabold text-amber-900">
              ⏳ Municipal approval pending / नगरपालिका स्वीकृति लंबित
            </p>
          )}
          <p className="mt-3 text-sm font-semibold text-slate-600">
            {fields.name} · Application ID{" "}
            <span className="font-mono font-extrabold text-civic-900">{applicationId}</span>
          </p>
        </div>

        <div className="space-y-3 rounded-2xl bg-slate-50 p-4 text-left">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-civic-900">
            What happens next? / आगे क्या होगा?
          </h3>
          {[
            liveOnMap
              ? {
                  icon: "📍",
                  en: "Your stall is saved and showing on the customer map as Open Now.",
                  hi: "आपका ठेला ग्राहक मैप पर Open Now दिख रहा है।",
                }
              : {
                  icon: "🏛️",
                  en: "A municipal officer verifies your documents and details.",
                  hi: "नगरपालिका अधिकारी आपके दस्तावेज़ और जानकारी जाँचेंगे।",
                },
            {
              icon: "🪪",
              en: "Once approved, your Digital Vendor ID with QR code is activated on your dashboard.",
              hi: "स्वीकृति के बाद आपका QR कोड वाला डिजिटल विक्रेता ID सक्रिय हो जाएगा।",
            },
            {
              icon: "📍",
              en: "Then switch on “On Duty” so nearby customers can find you and pay by UPI.",
              hi: "फिर “On Duty” चालू करें ताकि ग्राहक आपको ढूँढ सकें और UPI से भुगतान कर सकें।",
            },
          ].map((row, i) => (
            <div key={row.en} className="flex gap-3">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-base shadow-sm"
                aria-hidden
              >
                {row.icon}
              </span>
              <p className="text-sm font-semibold leading-relaxed text-slate-700">
                <span className="font-extrabold text-civic-900">{i + 1}. </span>
                {row.en}
                <span className="block text-xs font-medium text-slate-500">{row.hi}</span>
              </p>
            </div>
          ))}
          <p className="border-t border-slate-200 pt-3 text-xs font-semibold leading-relaxed text-slate-500">
            📱 Keep {formatIndianPhone(phone)} reachable — the officer may call
            you. You can check your status anytime on your dashboard.
          </p>
        </div>

        {liveOnMap && (
          <a
            href="/customer"
            className="flex min-h-[56px] w-full items-center justify-center rounded-xl bg-civic-600 py-4 text-lg font-extrabold text-white shadow-lg transition hover:bg-civic-700 active:scale-[0.98]"
          >
            📍 View my stall on the map →
          </a>
        )}
        <button
          type="button"
          onClick={onRegistered}
          className="min-h-[56px] w-full rounded-xl bg-vendor-600 py-4 text-lg font-extrabold text-white shadow-lg transition hover:bg-vendor-700 active:scale-[0.98]"
        >
          Go to my dashboard →
        </button>
      </div>
    );
  }

  // ───────────────────────── Form ─────────────────────────
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (step < 4) goNext();
        else submit();
      }}
      className="scroll-mt-4 space-y-6"
    >
      {/* Stepper */}
      <div>
        <ol className="flex items-start" aria-label="Registration progress">
          {STEPS.map((s, i) => {
            const done = s.n < step;
            const current = s.n === step;
            return (
              <li key={s.n} className={`flex items-start ${i < STEPS.length - 1 ? "flex-1" : ""}`}>
                <button
                  type="button"
                  disabled={busy || s.n >= step}
                  onClick={() => setStep(s.n)}
                  aria-current={current ? "step" : undefined}
                  aria-label={`Step ${s.n}: ${s.en}${done ? " (completed)" : ""}`}
                  className="flex flex-col items-center gap-1 disabled:cursor-default"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-base font-extrabold transition ${
                      done
                        ? "border-verified-600 bg-verified-600 text-white"
                        : current
                          ? "border-vendor-600 bg-vendor-600 text-white shadow-md"
                          : "border-slate-300 bg-white text-slate-400"
                    }`}
                    aria-hidden
                  >
                    {done ? "✓" : s.n}
                  </span>
                  <span
                    className={`text-[11px] font-extrabold leading-tight ${
                      current ? "text-vendor-700" : done ? "text-verified-700" : "text-slate-400"
                    }`}
                  >
                    {s.en}
                    <span className="block text-[10px] font-semibold">{s.hi}</span>
                  </span>
                </button>
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden
                    className={`mx-1.5 mt-5 h-1 flex-1 rounded-full ${
                      done ? "bg-verified-500" : "bg-slate-200"
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={step}
          aria-label={`Step ${step} of 4`}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className="h-full rounded-full bg-vendor-500 transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>
        {step === 1 && (
          <p className="mt-3 rounded-xl bg-civic-50 px-3.5 py-2.5 text-center text-xs font-bold leading-relaxed text-civic-800">
            4 easy steps · about 3 minutes · keep your Aadhaar card ready
            <span className="block font-semibold text-civic-600">
              4 आसान चरण · लगभग 3 मिनट · आधार कार्ड तैयार रखें
            </span>
          </p>
        )}
      </div>

      {/* ── Step 1: Personal ── */}
      {step === 1 && (
        <fieldset className="space-y-5">
          <legend className="mb-1 text-base font-extrabold text-civic-900">
            👤 Personal details{" "}
            <span className="text-sm font-semibold text-slate-500">/ व्यक्तिगत जानकारी</span>
          </legend>

          <div>
            <Label htmlFor="field-ownerName">
              Your full name <span className="font-semibold text-slate-500">/ आपका पूरा नाम</span>
            </Label>
            <input
              id="field-ownerName"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={VENDOR_LIMITS.ownerName.max}
              value={fields.ownerName}
              onChange={(e) => setField("ownerName", e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, ownerName: true }))}
              placeholder="e.g. Suresh Patil"
              aria-invalid={!!showError("ownerName", 1)}
              aria-describedby={showError("ownerName", 1) ? "err-ownerName" : undefined}
              className={inputCls(!!showError("ownerName", 1))}
            />
            <FieldError id="err-ownerName" message={showError("ownerName", 1)} />
            <p className="mt-1.5 text-xs font-medium text-slate-500">
              As printed on your Aadhaar card. / जैसा आधार कार्ड पर लिखा है।
            </p>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-extrabold text-slate-800">
              Mobile number <span className="font-semibold text-slate-500">/ मोबाइल नंबर</span>
            </span>
            <div className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-3">
              <span className="text-base font-extrabold tracking-wide text-slate-900">
                📱 {formatIndianPhone(phone)}
              </span>
              <span className="shrink-0 rounded-full bg-verified-100 px-2.5 py-1 text-[11px] font-extrabold text-verified-700">
                ✓ OTP verified
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-500">
              This is your login and your Digital Vendor ID number — it cannot
              be changed here.
              <span className="block">यही नंबर आपका लॉगिन और डिजिटल ID होगा।</span>
            </p>
          </div>
        </fieldset>
      )}

      {/* ── Step 2: Business ── */}
      {step === 2 && (
        <fieldset className="space-y-5">
          <legend className="mb-1 text-base font-extrabold text-civic-900">
            🏪 Business details{" "}
            <span className="text-sm font-semibold text-slate-500">/ व्यवसाय की जानकारी</span>
          </legend>

          <div>
            <Label htmlFor="field-name">
              Shop / cart name <span className="font-semibold text-slate-500">/ दुकान का नाम</span>
            </Label>
            <input
              id="field-name"
              autoCapitalize="words"
              maxLength={VENDOR_LIMITS.name.max}
              value={fields.name}
              onChange={(e) => setField("name", e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              placeholder="e.g. Patil Chaat Corner"
              aria-invalid={!!showError("name", 2)}
              aria-describedby={showError("name", 2) ? "err-name" : undefined}
              className={inputCls(!!showError("name", 2))}
            />
            <FieldError id="err-name" message={showError("name", 2)} />
            <p className="mt-1.5 text-xs font-medium text-slate-500">
              This is the name customers will see. / ग्राहकों को यही नाम दिखेगा।
            </p>
          </div>

          <div>
            <Label htmlFor="field-nameVernacular" optional>
              Shop name in your language{" "}
              <span className="font-semibold text-slate-500">/ आपकी भाषा में नाम</span>
            </Label>
            <input
              id="field-nameVernacular"
              maxLength={VENDOR_LIMITS.nameVernacular.max}
              value={fields.nameVernacular}
              onChange={(e) => setField("nameVernacular", e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, nameVernacular: true }))}
              placeholder="रमेश चाट भंडार / ರಮೇಶ್ ಚಾಟ್ ಭಂಡಾರ"
              aria-invalid={!!showError("nameVernacular", 2)}
              aria-describedby={
                showError("nameVernacular", 2) ? "err-nameVernacular" : undefined
              }
              className={inputCls(!!showError("nameVernacular", 2))}
            />
            <FieldError id="err-nameVernacular" message={showError("nameVernacular", 2)} />
          </div>

          <div>
            <span id="category-label" className="mb-1.5 block text-sm font-extrabold text-slate-800">
              What do you sell?{" "}
              <span className="font-semibold text-slate-500">/ आप क्या बेचते हैं?</span>{" "}
              <span className="text-vendor-600" aria-hidden>*</span>
            </span>
            <div
              id="field-category"
              tabIndex={-1}
              role="group"
              aria-labelledby="category-label"
              aria-invalid={!!showError("category", 2)}
              className="grid grid-cols-3 gap-2.5 focus:outline-none"
            >
              {CATEGORIES.map((c) => {
                const selected = fields.category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setField("category", c.id as CategoryId);
                      setTouched((t) => ({ ...t, category: true }));
                    }}
                    aria-pressed={selected}
                    className={`relative flex min-h-[84px] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 p-2.5 transition active:scale-[0.97] ${
                      selected
                        ? "border-vendor-600 bg-vendor-50 shadow-md"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    {selected && (
                      <span
                        className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-vendor-600 text-[11px] font-extrabold text-white"
                        aria-hidden
                      >
                        ✓
                      </span>
                    )}
                    <span className="text-3xl" aria-hidden>{c.icon}</span>
                    <span className="text-center text-xs font-extrabold leading-tight text-slate-900">
                      {c.en}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">{c.hi}</span>
                  </button>
                );
              })}
            </div>
            <FieldError id="err-category" message={showError("category", 2)} />
            {(fields.category === "FOOD" || fields.category === "CHAAT") && (
              <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold leading-relaxed text-amber-900">
                🍽️ Food vendors also need an FSSAI licence — keep it ready for
                the next step.
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="field-upiId" optional>
              UPI ID <span className="font-semibold text-slate-500">/ भुगतान के लिए</span>
            </Label>
            <input
              id="field-upiId"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={VENDOR_LIMITS.upiId.max}
              value={fields.upiId}
              onChange={(e) => setField("upiId", e.target.value.replace(/\s/g, ""))}
              onBlur={() => setTouched((t) => ({ ...t, upiId: true }))}
              placeholder="9876543210@ybl"
              aria-invalid={!!showError("upiId", 2)}
              aria-describedby={showError("upiId", 2) ? "err-upiId" : "hint-upiId"}
              className={inputCls(!!showError("upiId", 2))}
            />
            <FieldError id="err-upiId" message={showError("upiId", 2)} />
            {fields.upiId && isValidUpiId(fields.upiId.trim()) ? (
              <p className="mt-1.5 text-xs font-extrabold text-verified-700">
                ✓ Looks valid — customers can pay you directly on this ID.
              </p>
            ) : (
              <p id="hint-upiId" className="mt-1.5 text-xs font-medium leading-relaxed text-slate-500">
                From Google Pay / PhonePe / Paytm. Customers pay you directly —
                no commission. You can also add it later.
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="field-address" optional>
              Stall address / landmark{" "}
              <span className="font-semibold text-slate-500">/ ठेले का पता</span>
            </Label>
            <input
              id="field-address"
              autoComplete="street-address"
              maxLength={VENDOR_LIMITS.address.max}
              value={fields.address}
              onChange={(e) => setField("address", e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, address: true }))}
              placeholder="e.g. Near bus stand, MG Road corner"
              aria-invalid={!!showError("address", 2)}
              aria-describedby={showError("address", 2) ? "err-address" : undefined}
              className={inputCls(!!showError("address", 2))}
            />
            <FieldError id="err-address" message={showError("address", 2)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="field-area">
                Area <span className="font-semibold text-slate-500">/ क्षेत्र</span>
              </Label>
              <input
                id="field-area"
                autoCapitalize="words"
                maxLength={VENDOR_LIMITS.area.max}
                value={fields.area}
                onChange={(e) => setField("area", e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, area: true }))}
                placeholder="Shivajinagar"
                aria-invalid={!!showError("area", 2)}
                aria-describedby={showError("area", 2) ? "err-area" : undefined}
                className={inputCls(!!showError("area", 2))}
              />
              <FieldError id="err-area" message={showError("area", 2)} />
            </div>
            <div>
              <Label htmlFor="field-city">
                City <span className="font-semibold text-slate-500">/ शहर</span>
              </Label>
              <input
                id="field-city"
                autoComplete="address-level2"
                autoCapitalize="words"
                maxLength={VENDOR_LIMITS.city.max}
                value={fields.city}
                onChange={(e) => setField("city", e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, city: true }))}
                placeholder="Belagavi"
                aria-invalid={!!showError("city", 2)}
                aria-describedby={showError("city", 2) ? "err-city" : undefined}
                className={inputCls(!!showError("city", 2))}
              />
              <FieldError id="err-city" message={showError("city", 2)} />
            </div>
          </div>

          <div>
            <Label htmlFor="field-description" optional>
              What do you sell? (short description){" "}
              <span className="font-semibold text-slate-500">/ संक्षिप्त विवरण</span>
            </Label>
            <textarea
              id="field-description"
              rows={3}
              maxLength={VENDOR_LIMITS.description.max}
              value={fields.description}
              onChange={(e) => setField("description", e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, description: true }))}
              placeholder="e.g. Fresh pani puri, bhel and sev puri made to order. Open 4–10 pm."
              aria-invalid={!!showError("description", 2)}
              aria-describedby={
                showError("description", 2) ? "err-description" : "count-description"
              }
              className={`${inputCls(!!showError("description", 2))} resize-none leading-relaxed`}
            />
            <div className="mt-1 flex items-start justify-between gap-3">
              <FieldError id="err-description" message={showError("description", 2)} />
              <span
                id="count-description"
                className="ml-auto shrink-0 text-[11px] font-semibold text-slate-400"
              >
                {fields.description.length}/{VENDOR_LIMITS.description.max}
              </span>
            </div>
          </div>

          <div
            className={`rounded-2xl border-2 p-4 ${
              locationState === "captured"
                ? "border-verified-500/50 bg-verified-50"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="text-2xl" aria-hidden>📍</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-slate-900">
                  Pin my stall location{" "}
                  <span className="font-semibold text-slate-500">(optional)</span>
                </p>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-500">
                  Helps nearby customers find you on the map. You can update it
                  anytime from your dashboard.
                  <span className="block">ग्राहकों को नक्शे पर आपको ढूँढने में मदद मिलेगी।</span>
                </p>
                {locationState === "captured" && (
                  <p className="mt-2 text-xs font-extrabold text-verified-700">
                    ✓ Location captured — customers will see your stall here.
                  </p>
                )}
                {locationNote && (
                  <p className="mt-2 text-xs font-bold leading-relaxed text-amber-800">{locationNote}</p>
                )}
                {locationState === "idle" && (
                  <p className="mt-2 text-xs font-bold text-slate-600">
                    Default pin: SGBIT, Belagavi. Tap below to use your current location.
                  </p>
                )}
                {locationState === "denied" && (
                  <p className="mt-2 text-xs font-bold leading-relaxed text-amber-800">
                    Location permission was denied — no problem, you can
                    continue and add it later from your dashboard.
                  </p>
                )}
                {locationState === "unsupported" && (
                  <p className="mt-2 text-xs font-bold text-amber-800">
                    This device doesn&apos;t support location — you can continue
                    without it.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={captureLocation}
              disabled={locationState === "locating"}
              className="mt-3 min-h-[48px] w-full rounded-xl bg-civic-600 px-4 py-3 text-sm font-extrabold text-white shadow transition hover:bg-civic-700 active:scale-[0.98] disabled:opacity-60"
            >
              {locationState === "locating"
                ? "⏳ Finding your location…"
                : locationState === "captured"
                  ? "🔄 Update my location"
                  : "📍 Use my current location / मेरा स्थान उपयोग करें"}
            </button>
          </div>
        </fieldset>
      )}

      {/* ── Step 3: Documents ── */}
      {step === 3 && (
        <div className="space-y-4">
          <DocumentUpload
            stagedFiles={stagedFiles}
            requiredTypes={requiredDocs}
            docErrors={docErrors}
            disabled={busy}
            onStageFile={(type, file) => {
              setStagedFiles((prev) => {
                const next = { ...prev };
                if (file) next[type] = file;
                else delete next[type];
                return next;
              });
              setDocErrors((prev) => ({ ...prev, [type]: undefined }));
              // A replaced file must be uploaded again on (re)submit.
              uploadedDocs.current.delete(type);
            }}
          />
          <p className="rounded-xl bg-civic-50 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-civic-800">
            💡 Tip: place the card flat, avoid glare, and make sure all text is
            readable — blurry photos are the most common reason for rejection.
            <span className="block">
              कार्ड को समतल रखें और सुनिश्चित करें कि सारा लिखा हुआ पढ़ा जा सके।
            </span>
          </p>
        </div>
      )}

      {/* ── Step 4: Review ── */}
      {step === 4 && (
        <div className="space-y-4">
          <h2 className="text-base font-extrabold text-civic-900">
            ✅ Review your application{" "}
            <span className="text-sm font-semibold text-slate-500">
              / आवेदन की जाँच करें
            </span>
          </h2>
          <p className="-mt-2 text-xs font-medium leading-relaxed text-slate-500">
            Please check everything once. After submission, a municipal
            officer will verify your details.
          </p>

          {[
            {
              title: "👤 Personal / व्यक्तिगत",
              editStep: 1,
              rows: [
                ["Full name", fields.ownerName],
                ["Mobile", formatIndianPhone(phone)],
              ] as [string, string][],
            },
            {
              title: "🏪 Business / व्यवसाय",
              editStep: 2,
              rows: [
                ["Shop name", fields.name],
                ...(fields.nameVernacular
                  ? [["Local name", fields.nameVernacular] as [string, string]]
                  : []),
                ["Category", cat ? `${cat.icon} ${cat.en} · ${cat.hi}` : "—"],
                ["UPI ID", fields.upiId.trim() || "Not added (can add later)"],
                [
                  "Location",
                  [fields.address.trim(), fields.area.trim(), fields.city.trim()]
                    .filter(Boolean)
                    .join(", ") || "—",
                ],
                [
                  "Map pin",
                  locationState === "captured"
                    ? "📍 Current location pinned"
                    : "Not pinned (can add from dashboard)",
                ],
                ...(fields.description.trim()
                  ? [["Description", fields.description.trim()] as [string, string]]
                  : []),
              ] as [string, string][],
            },
          ].map((section) => (
            <section
              key={section.title}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              <div className="flex items-center justify-between gap-3 bg-slate-50 px-4 py-2.5">
                <h3 className="text-sm font-extrabold text-civic-900">{section.title}</h3>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep(section.editStep)}
                  className="shrink-0 rounded-lg px-2 py-1 text-xs font-extrabold text-civic-600 underline disabled:opacity-50"
                >
                  ✏️ Edit
                </button>
              </div>
              <dl className="divide-y divide-slate-100 px-4">
                {section.rows.map(([label, value]) => (
                  <div key={label} className="flex gap-3 py-2.5">
                    <dt className="w-28 shrink-0 text-xs font-extrabold uppercase tracking-wide text-slate-400">
                      {label}
                    </dt>
                    <dd className="min-w-0 break-words text-sm font-semibold text-slate-800">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-3 bg-slate-50 px-4 py-2.5">
              <h3 className="text-sm font-extrabold text-civic-900">
                📄 Documents / दस्तावेज़
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => setStep(3)}
                className="shrink-0 rounded-lg px-2 py-1 text-xs font-extrabold text-civic-600 underline disabled:opacity-50"
              >
                ✏️ Edit
              </button>
            </div>
            <ul className="divide-y divide-slate-100 px-4">
              {DOC_DEFS.map((def) => {
                const file = stagedFiles[def.type];
                const required = requiredDocs.includes(def.type);
                return (
                  <li key={def.type} className="flex items-center gap-3 py-2.5">
                    <span aria-hidden>{def.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-slate-800">
                        {def.en}
                      </span>
                      <span className="block truncate text-xs font-medium text-slate-500">
                        {file
                          ? file.name
                          : required
                            ? "Missing — required"
                            : "Not attached (optional)"}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-sm font-extrabold ${
                        file
                          ? "text-verified-600"
                          : required
                            ? "text-red-600"
                            : "text-slate-400"
                      }`}
                      aria-hidden
                    >
                      {file ? "✓" : required ? "✗" : "—"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition ${
              declarationError
                ? "border-red-300 bg-red-50"
                : declaration
                  ? "border-verified-500/60 bg-verified-50"
                  : "border-slate-200 bg-slate-50"
            }`}
          >
            <input
              type="checkbox"
              checked={declaration}
              disabled={busy}
              onChange={(e) => {
                setDeclaration(e.target.checked);
                if (e.target.checked) setDeclarationError("");
              }}
              aria-invalid={!!declarationError}
              className="mt-0.5 h-6 w-6 shrink-0 accent-verified-600"
            />
            <span className="text-sm font-semibold leading-relaxed text-slate-800">
              I confirm that the details above are correct and the documents
              belong to me. I understand my application will be verified by
              the municipality.
              <span className="mt-0.5 block text-xs font-medium text-slate-500">
                मैं पुष्टि करता/करती हूँ कि उपरोक्त जानकारी सही है और दस्तावेज़ मेरे हैं।
              </span>
            </span>
          </label>
          <FieldError id="err-declaration" message={declarationError} />
        </div>
      )}

      {submitError && step === 4 && (
        <p role="alert" className="rounded-xl bg-red-100 p-3.5 text-sm font-bold leading-relaxed text-red-800">
          ⚠️ {submitError}
        </p>
      )}

      {/* Navigation */}
      <div className="flex gap-3">
        {step > 1 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="min-h-[56px] shrink-0 rounded-xl border-2 border-slate-300 bg-white px-5 py-4 text-base font-extrabold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
          >
            ← Back
          </button>
        )}
        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          className={`flex min-h-[56px] flex-1 items-center justify-center gap-2.5 rounded-xl py-4 text-lg font-extrabold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-70 ${
            step === 4
              ? "bg-verified-600 hover:bg-verified-700"
              : "bg-vendor-600 hover:bg-vendor-700"
          }`}
        >
          {busy && (
            <span
              className="h-5 w-5 shrink-0 animate-spin rounded-full border-[3px] border-white/40 border-t-white"
              aria-hidden
            />
          )}
          {busy
            ? submitPhase || "Submitting…"
            : step < 4
              ? "Continue → आगे बढ़ें"
              : submitError && profileCreated.current
                ? "🔄 Retry upload"
                : "✅ Submit application / आवेदन जमा करें"}
        </button>
      </div>
      {step < 4 && (
        <p className="text-center text-xs font-medium text-slate-400">
          Step {step} of 4 · Nothing is submitted until the final review step.
        </p>
      )}
    </form>
  );
}
