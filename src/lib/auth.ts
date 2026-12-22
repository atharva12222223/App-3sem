// Minimal OTP + session helpers.
// SMS delivery via Fast2SMS (https://fast2sms.com) — set FAST2SMS_API_KEY in env.
// Demo OTP mode: set DEMO_OTP_MODE=true to skip SMS entirely and use a
// fixed demo OTP (123456), stored hashed like a normal OTP. Nothing in the
// API response or UI reveals demo mode — login looks completely normal,
// which matters when presenting. This is for college/demo deployments where
// SMS routes are blocked (Fast2SMS route=otp needs website verification,
// route=q needs a recharge, DLT is expensive). Anyone who knows the fixed
// code can log in as any number in demo mode, so NEVER enable it for a
// real public deployment.
// With demo mode off, production never returns the OTP and login fails
// closed if no SMS gateway is configured. Development without a key also
// falls back to returning devCode.
import crypto from "crypto";
import { prisma } from "./prisma";

const OTP_TTL_MINUTES = 10; // OTP valid for 10 minutes
const TOKEN_TTL_DAYS = 7; // session tokens expire after 7 days
const ROLES = ["VENDOR", "CUSTOMER", "ADMIN"] as const;

// Basic in-memory rate limits. These reset on server restart and are not
// shared across instances — move them to Redis/DB before scaling out, but
// they stop casual OTP spam and guessing on a single-instance deployment.
const OTP_REQUEST_LIMIT = 3; // max OTP requests per phone per window
const OTP_REQUEST_WINDOW_MS = 10 * 60 * 1000;
const OTP_VERIFY_LIMIT = 5; // max wrong guesses before the OTP is burned
const otpRequestLog = new Map<string, number[]>();
const otpVerifyAttempts = new Map<string, number>();

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

// Fixed OTP used only when DEMO_OTP_MODE=true. Works for any number so the
// presenter can log in/register with their own number during a demo.
export const DEMO_OTP_CODE = "123456";

export function isDemoOtpMode(): boolean {
  const v = (process.env.DEMO_OTP_MODE || "").trim().toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

/**
 * Signing secret for tokens and OTP hashes. In production this must be set
 * to a long random value (see .env.example); falling back to a known string
 * would let anyone forge a token for any phone/role.
 */
function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (isProduction()) {
    throw new Error(
      "AUTH_SECRET must be set to a random value of at least 32 characters in production"
    );
  }
  return "dev-only-secret-change-me";
}

function hashOtp(phone: string, code: string): string {
  // HMAC (keyed) rather than a plain hash: a leaked OtpSession table cannot
  // be brute-forced over the 1,000,000 possible 6-digit codes without the
  // server secret.
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(`${phone}:${code}`)
    .digest("hex");
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ─────────────────────────── OTP Generation ────────────────────────────────

export function generateOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

// ─────────────────────────── SMS via Fast2SMS ──────────────────────────────

/**
 * Sends an OTP SMS using Fast2SMS DLT/Quick SMS API.
 * Docs: https://docs.fast2sms.com
 *
 * Throws on failure.
 */
async function sendSmsViaFast2Sms(phone: string, otp: string): Promise<void> {
  const apiKey = process.env.FAST2SMS_API_KEY;
  if (!apiKey) throw new Error("FAST2SMS_API_KEY not configured");

  // Strip country code for Fast2SMS — it expects 10-digit Indian numbers
  const mobileNumber = phone.startsWith("91") ? phone.slice(2) : phone;

  const url = "https://www.fast2sms.com/dev/bulkV2";

  // Route is configurable because Fast2SMS gates each route differently:
  // - "otp" (default): needs website verification in the Fast2SMS panel
  //   (OTP Message menu), otherwise error 996.
  // - "q" (Quick SMS, no DLT): needs Quick API Access on + one recharge
  //   of Rs.100 or more, otherwise errors 428/999.
  // - "dlt": needs DLT registration; set FAST2SMS_SENDER_ID and
  //   FAST2SMS_TEMPLATE_ID (the template Message ID from DLT Manager).
  const route = (process.env.FAST2SMS_ROUTE || "otp").trim().toLowerCase();
  let body: URLSearchParams;
  if (route === "q") {
    body = new URLSearchParams({
      route: "q",
      message: `Your Sadak Vyapar OTP is ${otp}. It is valid for 10 minutes. Do not share it with anyone.`,
      numbers: mobileNumber,
    });
  } else if (route === "dlt") {
    const senderId = process.env.FAST2SMS_SENDER_ID;
    const templateId = process.env.FAST2SMS_TEMPLATE_ID;
    if (!senderId || !templateId) {
      throw new Error(
        "FAST2SMS_ROUTE=dlt needs FAST2SMS_SENDER_ID and FAST2SMS_TEMPLATE_ID"
      );
    }
    body = new URLSearchParams({
      route: "dlt",
      sender_id: senderId,
      message: templateId,
      variables_values: otp,
      numbers: mobileNumber,
    });
  } else {
    body = new URLSearchParams({
      route: "otp",
      variables_values: otp, // The OTP digits
      numbers: mobileNumber,
      flash: "0",
    });
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: apiKey,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.return === false) {
    const msg = data.message?.[0] ?? data.message ?? "Fast2SMS API error";
    console.error("[Fast2SMS] Error:", data);
    throw new Error(`SMS failed: ${msg}`);
  }
}

// ─────────────────────────── Public helpers ────────────────────────────────

export async function createOtpSession(phone: string, role: string) {
  // Rate limit OTP requests per phone (SMS cost + spam protection).
  const now = Date.now();
  const recent = (otpRequestLog.get(phone) ?? []).filter(
    (t) => now - t < OTP_REQUEST_WINDOW_MS
  );
  if (recent.length >= OTP_REQUEST_LIMIT) {
    throw new Error("Too many OTP requests. Please wait a few minutes and try again.");
  }
  recent.push(now);
  otpRequestLog.set(phone, recent);

  const demoMode = isDemoOtpMode();
  const hasGateway = !!process.env.FAST2SMS_API_KEY;
  if (isProduction() && !hasGateway && !demoMode) {
    // Fail closed: never hand the OTP back to the caller in production.
    throw new Error("SMS gateway is not configured");
  }

  const code = demoMode ? DEMO_OTP_CODE : generateOtp();
  const codeHash = hashOtp(phone, code);

  await prisma.otpSession.upsert({
    where: { phone },
    update: {
      codeHash,
      role,
      expiresAt: new Date(now + OTP_TTL_MINUTES * 60 * 1000),
    },
    create: {
      phone,
      codeHash,
      role,
      expiresAt: new Date(now + OTP_TTL_MINUTES * 60 * 1000),
    },
  });
  otpVerifyAttempts.delete(phone);

  if (demoMode) {
    // Demo mode: no SMS sent, fixed code already stored hashed above.
    // Response is identical to a real SMS send — nothing reveals demo mode.
    // Rate limits, expiry and attempt limits still apply.
    return { sent: true };
  }

  if (hasGateway) {
    try {
      await sendSmsViaFast2Sms(phone, code);
    } catch (err) {
      // Don't leave a live OTP behind for an SMS that never arrived.
      await prisma.otpSession.delete({ where: { phone } }).catch(() => {});
      throw err;
    }
    return { sent: true };
  }

  // Development-only demo fallback.
  console.log(`[OTP-DEMO] code for ${phone}: ${code}`);
  return { sent: true, devCode: code };
}

export async function verifyOtp(phone: string, code: string, role: string) {
  const session = await prisma.otpSession.findUnique({ where: { phone } });
  if (!session || session.role !== role) return false;
  if (session.expiresAt < new Date()) return false;

  const validCode = timingSafeEqualHex(hashOtp(phone, code), session.codeHash);

  if (!validCode) {
    const attempts = (otpVerifyAttempts.get(phone) ?? 0) + 1;
    if (attempts >= OTP_VERIFY_LIMIT) {
      // Burn the OTP after too many wrong guesses; user must request a new one.
      otpVerifyAttempts.delete(phone);
      await prisma.otpSession.delete({ where: { phone } }).catch(() => {});
    } else {
      otpVerifyAttempts.set(phone, attempts);
    }
    return false;
  }

  // Delete the OTP session so it can't be reused.
  otpVerifyAttempts.delete(phone);
  await prisma.otpSession.delete({ where: { phone } }).catch(() => {});
  return true;
}

// ─────────────────────────── Token helpers ─────────────────────────────────

// Bearer token = base64url(role:phone:expiryUnixSeconds:hmac).
// Tokens issued before expiry was added are rejected, so existing users
// simply log in again once.
export function issueToken(phone: string, role: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + TOKEN_TTL_DAYS * 24 * 60 * 60;
  const payload = `${role}:${phone}:${expiresAt}`;
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("hex");
  return Buffer.from(`${payload}:${sig}`).toString("base64url");
}

export function parseToken(token: string | null): { phone: string; role: string } | null {
  if (!token) return null;
  try {
    const parts = Buffer.from(token, "base64url").toString().split(":");
    if (parts.length !== 4) return null;
    const [role, phone, expiresAtRaw, sig] = parts;
    if (!ROLES.includes(role as (typeof ROLES)[number]) || !phone) return null;

    const expiresAt = Number(expiresAtRaw);
    if (!Number.isFinite(expiresAt) || expiresAt * 1000 < Date.now()) return null;

    const expected = crypto
      .createHmac("sha256", getAuthSecret())
      .update(`${role}:${phone}:${expiresAtRaw}`)
      .digest("hex");
    if (!timingSafeEqualHex(sig, expected)) return null;
    return { phone, role };
  } catch {
    return null;
  }
}

export function authFromRequest(req: Request, requiredRole?: string) {
  const header = req.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const session = parseToken(token);
  if (!session) return null;
  if (requiredRole && session.role !== requiredRole) return null;
  return session;
}
