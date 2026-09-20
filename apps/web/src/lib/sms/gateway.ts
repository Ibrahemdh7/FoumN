/**
 * SMS gateway abstraction for OTP delivery. The one caller is the Send SMS
 * Hook route GoTrue posts to — `app/api/auth/hooks/send-sms/route.ts` (the
 * sign-in flow it belongs to is described in ../auth.ts). It resolves a
 * gateway through `getSmsGateway()` rather than naming a provider, so
 * swapping Unifonic <-> Msegat is a one-line change (spec:
 * "الرسائل لا تصل: بوابة SMS محلية باسم مرسل مسجّل").
 *
 * The third adapter here, `ConsoleSmsGateway`, is **not** a third deployment
 * option: it prints the one-time code instead of sending it, and is reachable
 * only when NODE_ENV is exactly `development` or `test`. Anywhere else, a
 * missing or unknown `SMS_PROVIDER` throws — see `getSmsGateway()`.
 */

export interface SendOtpParams {
  /** E.164 phone number, e.g. "+966501234567". */
  toE164: string;
  /** The OTP code GoTrue generated. */
  code: string;
}

export interface SmsGateway {
  sendOtp(params: SendOtpParams): Promise<void>;
}

/** The only values of `SMS_PROVIDER` that deliver a message to a real phone. */
const ACCEPTED_PROVIDERS = ["unifonic", "msegat"] as const;

/**
 * Thrown when `SMS_PROVIDER` names no real gateway and the process is not a
 * developer's machine.
 *
 * Sign-in then fails as unavailable — which is the specified behaviour, not a
 * regression: `openspec/changes/0003-runtime-integrity/specs/access-security/spec.md`
 * ("A phone number becomes an identity only after a delivered one-time code is
 * verified") says that with no delivery channel configured, "sign-in fails as
 * unavailable, no confirmed identity is created, and no session is issued".
 * The send-sms hook (app/api/auth/hooks/send-sms/route.ts) catches this and
 * answers 502, so GoTrue reports a failed send instead of telling the caller a
 * code is on its way.
 *
 * Its message never carries the phone number or the code: this error is
 * expected to end up in a log, and those two values are exactly what must not
 * be there.
 *
 * TODO(M2): the same spec scenario also wants the condition "raised as an
 * outage to `ops`". The hook currently only answers non-2xx and writes a
 * server-side line — there is no ops alerting path in the repo yet; wire this
 * error into it once there is.
 */
export class SmsGatewayNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SmsGatewayNotConfiguredError";
  }
}

/**
 * True only on a developer machine or in a test run.
 *
 * Deliberately an allow-list of two exact values rather than
 * `NODE_ENV !== "production"`. The bug this replaces was a guard that covered a
 * single shape of the environment: a container started with `NODE_ENV` unset,
 * or set to something like `staging`, is not a laptop, and must not be handed
 * an adapter that prints one-time codes. `Dockerfile.web` sets
 * `NODE_ENV=production`, `next dev` sets `development`, vitest sets `test` —
 * so nothing that legitimately needs the console adapter loses it.
 */
function isDeveloperEnvironment(): boolean {
  const nodeEnv = process.env.NODE_ENV;
  return nodeEnv === "development" || nodeEnv === "test";
}

/**
 * Echoes the configured value back so a typo is fixable from the error alone,
 * but only when it still looks like a provider name. If someone pastes an API
 * key into `SMS_PROVIDER`, the error that reports the misconfiguration must not
 * be the thing that copies that key into a log line.
 */
function describeConfiguredValue(raw: string | undefined): string {
  if (raw === undefined) return "unset";
  const trimmed = raw.trim();
  if (trimmed === "") return "empty";
  return /^[A-Za-z0-9._-]{1,32}$/.test(trimmed) ? `"${trimmed}"` : "<redacted>";
}

/**
 * Picks the configured gateway from `SMS_PROVIDER` (.env.example).
 *
 * Outside development and test, an unset, unknown or `"console"` value is a
 * **fatal misconfiguration**, not a fallback: it throws
 * `SmsGatewayNotConfiguredError`. Returning `ConsoleSmsGateway` there would
 * print a live phone number and a valid sign-in code to the container log, and
 * would resolve successfully — so the user would be told a code was sent while
 * waiting for a message that never comes, and whoever reads the log could sign
 * in as them.
 *
 * This is the single entry point callers import; no caller should construct a
 * provider adapter directly.
 */
export function getSmsGateway(): SmsGateway {
  const configured = process.env.SMS_PROVIDER;
  const provider = (configured ?? "").trim().toLowerCase();

  switch (provider) {
    case "unifonic":
      return new UnifonicSmsGateway();
    case "msegat":
      return new MsegatSmsGateway();
  }

  // Everything below here is "no real gateway selected" — including the
  // explicit "console" value and the empty/unset case.
  if (!isDeveloperEnvironment()) {
    throw new SmsGatewayNotConfiguredError(
      `[sms] no SMS gateway is configured: SMS_PROVIDER is ${describeConfiguredValue(configured)}, ` +
        `and outside development it must be one of: ${ACCEPTED_PROVIDERS.join(", ")}. ` +
        `Refusing to fall back to the dev console adapter, which would print one-time codes to the server log.`,
    );
  }

  return new ConsoleSmsGateway();
}

/**
 * Dev-only adapter: prints the OTP to the server console instead of sending a
 * real SMS, so local dev and CI never need real SMS credentials.
 *
 * "Dev-only" is enforced here as well as in `getSmsGateway()`, not merely
 * documented — constructing this class directly in a deployed environment
 * throws rather than printing. Two independent checks, because the previous
 * version of this file only *claimed* the path could not run in production.
 */
export class ConsoleSmsGateway implements SmsGateway {
  async sendOtp({ toE164, code }: SendOtpParams): Promise<void> {
    if (!isDeveloperEnvironment()) {
      // Refuse before touching `toE164` or `code` in any string: nothing about
      // this call may reach a log here.
      throw new SmsGatewayNotConfiguredError(
        `[sms] the dev console adapter refuses to run outside development: printing a one-time code ` +
          `to the server log is a credential leak. Set SMS_PROVIDER to one of: ${ACCEPTED_PROVIDERS.join(", ")}.`,
      );
    }

    // Deliberately a bare `console.log` and not a structured logger: a logger
    // ships records off-box, and this line intentionally contains a phone
    // number and a live code. It is reachable only when NODE_ENV is exactly
    // `development` or `test` — see the guard above. (If `no-console` is ever
    // enabled for this workspace, this line is the one deliberate exception;
    // the repo has no such rule today, so a disable directive here would only
    // register as an unused one.)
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
