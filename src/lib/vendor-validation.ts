// Shared vendor-registration validation — used by BOTH the registration
// form (inline field errors) and the API routes (server-side enforcement),
// so the rules can never drift apart. Pure functions, no server imports.

import { CATEGORIES } from "@/lib/categories";
import { isValidUpiId } from "@/lib/upi";

export const VENDOR_LIMITS = {
  ownerName: { min: 3, max: 60 },
  name: { min: 3, max: 80 }, // shop / cart name
  nameVernacular: { max: 80 },
  upiId: { max: 64 },
  address: { max: 120 },
  area: { min: 2, max: 60 },
  city: { min: 2, max: 40 },
  description: { max: 240 },
} as const;

export type VendorRegistrationInput = {
  ownerName: string;
  name: string;
  nameVernacular: string;
  category: string;
  upiId: string;
  address: string;
  area: string;
  city: string;
  description: string;
};

export type VendorFieldErrors = Partial<
  Record<keyof VendorRegistrationInput, string>
>;

// Letters (any script), spaces and the punctuation real names contain.
// \p{M} covers Indic vowel signs / halant (e.g. the े in रमेश), and
// ZWJ/ZWNJ appear in correctly-typed Indic names — without them Hindi,
// Kannada and Marathi names would be wrongly rejected.
const PERSON_NAME_RE = /^[\p{L}][\p{L}\p{M}\s.'\u200C\u200D-]*$/u;

function trimmed(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** Normalise raw (form or JSON) input: strings only, trimmed. */
export function normalizeVendorInput(
  raw: Record<string, unknown>
): VendorRegistrationInput {
  return {
    ownerName: trimmed(raw.ownerName),
    name: trimmed(raw.name),
    nameVernacular: trimmed(raw.nameVernacular),
    category: trimmed(raw.category),
    upiId: trimmed(raw.upiId),
    address: trimmed(raw.address),
    area: trimmed(raw.area),
    city: trimmed(raw.city),
    description: trimmed(raw.description),
  };
}

export function validateOwnerName(value: string): string | undefined {
  const v = value.trim();
  if (!v) return "Please enter your full name. / कृपया अपना पूरा नाम लिखें।";
  if (v.length < VENDOR_LIMITS.ownerName.min)
    return "Name looks too short — please enter your full name.";
  if (v.length > VENDOR_LIMITS.ownerName.max)
    return `Name must be ${VENDOR_LIMITS.ownerName.max} characters or less.`;
  if (!PERSON_NAME_RE.test(v))
    return "Name should contain only letters, spaces, dots or hyphens.";
  return undefined;
}

/**
 * Step 2 (business details) + shop-name rules.
 * `requireLocation` is true in the form (area + city are mandatory there);
 * the API leaves it false so older clients that only send name + category
 * keep working — the contract is additive, never tightened under them.
 */
export function validateBusiness(
  input: VendorRegistrationInput,
  opts: { requireLocation?: boolean } = {}
): VendorFieldErrors {
  const errors: VendorFieldErrors = {};

  if (!input.name) {
    errors.name = "Please enter your shop / cart name. / दुकान का नाम लिखें।";
  } else if (input.name.length < VENDOR_LIMITS.name.min) {
    errors.name = "Shop name looks too short.";
  } else if (input.name.length > VENDOR_LIMITS.name.max) {
    errors.name = `Shop name must be ${VENDOR_LIMITS.name.max} characters or less.`;
  }

  if (input.nameVernacular.length > VENDOR_LIMITS.nameVernacular.max) {
    errors.nameVernacular = `Please keep this under ${VENDOR_LIMITS.nameVernacular.max} characters.`;
  }

  if (!input.category) {
    errors.category = "Please choose what you sell. / आप क्या बेचते हैं, चुनें।";
  } else if (!CATEGORIES.some((c) => c.id === input.category)) {
    errors.category = "Please choose a category from the list.";
  }

  if (input.upiId) {
    if (input.upiId.length > VENDOR_LIMITS.upiId.max || !isValidUpiId(input.upiId)) {
      errors.upiId =
        "This UPI ID doesn't look right. Example: 9876543210@ybl or yourname@okhdfcbank";
    }
  }

  if (input.address.length > VENDOR_LIMITS.address.max) {
    errors.address = `Please keep the address under ${VENDOR_LIMITS.address.max} characters.`;
  }

  if (!input.area && opts.requireLocation) {
    errors.area = "Please enter your area / locality. / अपना क्षेत्र लिखें।";
  } else if (input.area && input.area.length < VENDOR_LIMITS.area.min) {
    errors.area = "Area looks too short.";
  } else if (input.area.length > VENDOR_LIMITS.area.max) {
    errors.area = `Area must be ${VENDOR_LIMITS.area.max} characters or less.`;
  }

  if (!input.city && opts.requireLocation) {
    errors.city = "Please enter your city. / अपना शहर लिखें।";
  } else if (input.city && input.city.length < VENDOR_LIMITS.city.min) {
    errors.city = "City looks too short.";
  } else if (input.city.length > VENDOR_LIMITS.city.max) {
    errors.city = `City must be ${VENDOR_LIMITS.city.max} characters or less.`;
  }

  if (input.description.length > VENDOR_LIMITS.description.max) {
    errors.description = `Please keep the description under ${VENDOR_LIMITS.description.max} characters.`;
  }

  return errors;
}

/** Full registration validation (personal + business) — form rules. */
export function validateVendorRegistration(
  input: VendorRegistrationInput
): VendorFieldErrors {
  const errors = validateBusiness(input, { requireLocation: true });
  const ownerError = validateOwnerName(input.ownerName);
  if (ownerError) errors.ownerName = ownerError;
  return errors;
}

/**
 * Server-side payload validation for POST /api/vendors: name + category
 * required (as before), every other field validated when present.
 */
export function validateVendorPayload(
  input: VendorRegistrationInput
): VendorFieldErrors {
  const errors = validateBusiness(input);
  if (input.ownerName) {
    const ownerError = validateOwnerName(input.ownerName);
    if (ownerError) errors.ownerName = ownerError;
  }
  return errors;
}

/**
 * KYC documents that must be attached before an application can be
 * submitted. Aadhaar for every vendor; FSSAI additionally for vendors
 * selling food. The municipal certificate stays optional (many vendors
 * are applying precisely to get one).
 */
export function requiredDocTypes(category: string): string[] {
  return category === "FOOD" || category === "CHAAT"
    ? ["AADHAAR", "FSSAI"]
    : ["AADHAAR"];
}

/** "+91 98765 43210" from stored "919876543210"; falls back to "+<phone>". */
export function formatIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return `+${digits}`;
}
