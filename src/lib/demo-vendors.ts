// Seeded demo stalls (prisma/seed.js). Keep this list in sync with the
// vendor phones in prisma/seed.js — the seed is plain CommonJS and cannot
// import this module.
//
// In DEMO_OTP_MODE these stalls are treated as always open by the vendor
// APIs: they have no real phone pinging duty status, so the normal
// 5-minute stale-duty expiry would hide them minutes after seeding.
// Real vendors keep the stale rule in every mode, and demo stalls keep
// it too when demo mode is off.

/** SGBIT (Shivabasav Nagar, Belagavi) demo stalls. */
export const SGBIT_DEMO_VENDOR_PHONES = [
  "919800000011", // Belagavi Kunda & Chaat Corner
  "919800000012", // Nehru Nagar Tea Stall
  "919800000013", // Fresh Sugarcane & Juice
  "919800000014", // Shivabasav Nagar Momos
  "919800000015", // SGBIT Gate Dosa & Idli
  "919800000016", // Nehru Nagar Bakery
  "919800000017", // Vidyarthi Stationery & Xerox
  "919800000018", // Fresh Fruit Cart — Shivabasav Nagar
] as const;

/** Original Bengaluru demo vendors from the first seed. */
export const LEGACY_DEMO_VENDOR_PHONES = [
  "919876543210", // Ramesh Chaat Bhandar
  "919812345678", // Sunita Fresh Vegetables
] as const;

export const DEMO_VENDOR_PHONES: readonly string[] = [
  ...SGBIT_DEMO_VENDOR_PHONES,
  ...LEGACY_DEMO_VENDOR_PHONES,
];

export function isSeededDemoVendor(phone: string): boolean {
  return DEMO_VENDOR_PHONES.includes(phone);
}
