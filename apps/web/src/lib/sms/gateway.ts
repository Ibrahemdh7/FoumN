/**
 * SMS gateway abstraction for OTP delivery — better-auth's phone-number
 * plugin (see ../auth.ts) calls this, not a specific provider directly, so
 * swapping Unifonic <-> Msegat <-> dev console is a one-line change (spec:
 * "الرسائل لا تصل: بوابة SMS محلية باسم مرسل مسجّل").
 */

export interface SendOtpParams {
  /** E.164 phone number, e.g. "+966501234567". */
  toE164: string;
  /** The OTP code better-auth generated. */
  code: string;
}

export interface SmsGateway {
  sendOtp(params: SendOtpParams): Promise<void>;
}

/**
 * Picks the configured gateway from `SMS_PROVIDER` (.env.example), with a
 * dev-console fallback so local development never needs a real SMS
 * account. This is the single call site auth.ts should import.
 */
export function getSmsGateway(): SmsGateway {
  const provider = (process.env.SMS_PROVIDER ?? "console").toLowerCase();

  if (process.env.NODE_ENV !== "production" && provider === "console") {
    return new ConsoleSmsGateway();
  }

  switch (provider) {
    case "unifonic":
      return new UnifonicSmsGateway();
    case "msegat":
      return new MsegatSmsGateway();
    default:
      return new ConsoleSmsGateway();
  }
}

/**
 * Dev-only adapter: prints the OTP to the server console instead of
 * sending a real SMS. Used whenever `SMS_PROVIDER` is unset/`"console"`
 * outside production, so local dev and CI never need real SMS credentials.
 */
export class ConsoleSmsGateway implements SmsGateway {
  async sendOtp({ toE164, code }: SendOtpParams): Promise<void> {
    // Deliberately not `logger` (src/lib/logger would ship this to
    // Sentry/pino in prod) — this path only runs outside production.
    // eslint-disable-next-line no-console
    console.log(`[sms:dev-console] OTP for ${toE164}: ${code}`);
  }
}

/**
 * Unifonic (https://unifonic.com) REST API adapter — one of the two
 * candidate registered-sender-ID gateways named in FOUMN-SPEC.txt §09
 * ("تسجيل اسم مرسل SMS لدى بوابة محلية").
 *
 * TODO(M2): confirm the exact Unifonic REST endpoint/payload shape and
 * error-response format once the sender-ID registration (Week 0 gate) is
 * done, and add retry/backoff + delivery-status webhook handling.
 */
export class UnifonicSmsGateway implements SmsGateway {
  async sendOtp({ toE164, code }: SendOtpParams): Promise<void> {
    const appSid = requireEnv("SMS_API_KEY");
    const senderId = requireEnv("SMS_SENDER_ID");

    const res = await fetch("https://el.cloud.unifonic.com/rest/SMS/messages", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        AppSid: appSid,
        SenderID: senderId,
        Recipient: toE164.replace(/^\+/, ""),
        Body: `FoumN — رمز التحقق: ${code}`,
      }),
    });

    if (!res.ok) {
      throw new Error(`[sms:unifonic] send failed: ${res.status} ${await safeText(res)}`);
    }
  }
}

/**
 * Msegat (https://msegat.com) REST API adapter — the other candidate
 * local SMS gateway named in FOUMN-SPEC.txt §09.
 *
 * TODO(M2): same as UnifonicSmsGateway — confirm exact payload/response
 * shape against a registered Msegat account before go-live.
 */
export class MsegatSmsGateway implements SmsGateway {
  async sendOtp({ toE164, code }: SendOtpParams): Promise<void> {
    const userName = requireEnv("SMS_API_KEY"); // reused: provider-specific creds live in one env slot (see .env.example)
    const senderId = requireEnv("SMS_SENDER_ID");

    const res = await fetch("https://www.msegat.com/gw/sendsms.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userName,
        userSender: senderId,
        numbers: toE164.replace(/^\+/, ""),
        msg: `FoumN — رمز التحقق: ${code}`,
      }),
    });

    if (!res.ok) {
      throw new Error(`[sms:msegat] send failed: ${res.status} ${await safeText(res)}`);
    }
  }
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`[sms] missing required env var ${name}`);
  return value;
}

async function safeText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return "<no body>";
  }
}
